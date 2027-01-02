// Independent, read-only. No environment file, signer, SQLite or Helius access.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { Connection, PublicKey } from '@solana/web3.js'
import { AbiCoder, Contract, JsonRpcProvider, id, keccak256, sha256, formatEther, parseEther } from 'ethers'
import { matchDeposit } from './depositOrders.mjs'
import { matchesDelivery, matchesScuphCredit } from './checkoutReceipts.mjs'
import { recordIntent } from './record.mjs'
import prior from './phantom-canary-proof.json' with { type: 'json' }
import { SCUPH_PROOF } from '../src/data/scuphProof.js'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const selection = process.argv[2]
if (selection && !['1', '2'].includes(selection)) throw Error('Select batch 1 or 2, or omit for both')
const batches = (selection ? [Number(selection)] : [1, 2]).map(n => {
  const run = JSON.parse(fs.readFileSync(`phantom-20-batch-${n}.json`, 'utf8'))
  assert.equal(run.state, 'delivered')
  assert.equal(run.batch, n)
  assert.equal(run.contract, prior.contract)
  assert.equal(run.sponsor, prior.sponsor)
  assert.equal(run.mint, SCUPH_PROOF.fakeScuphMint)
  assert.equal(run.treasury, SCUPH_PROOF.treasuryAta)
  assert.equal(run.lamports, 1000000)
  assert.equal(run.orders.length, 10)
  assert.equal(BigInt(run.treasuryAfter) - BigInt(run.treasuryBefore), 450000000000n)
  if (n === 2) {
    assert.equal(run.workerRestarted, true)
    assert.equal(run.orders[0].lostAcknowledgement, true)
    assert.equal(run.orders[0].approvalPosts, 2)
    assert.equal(run.orders[0].sameApprovalRetried, true)
    assert.ok(run.orders.every(order => order.savedApprovalMatched && order.recoveredAfterReload))
  }
  return run
})
if (batches.length === 2) assert.equal(batches[0].treasuryAfter, batches[1].treasuryBefore)
const all = batches.flatMap(b => b.orders)
for (const key of ['pet','recipient','payer','id','deposit','payment','sweep','scuphSig','hash','nonce']) {
  assert.ok(all.every(order => order[key] != null))
  assert.equal(new Set(all.map(order => order[key])).size, all.length, `Duplicate ${key}`)
}
const sol = new Connection('https://api.devnet.solana.com', { commitment: 'finalized', disableRetryOnRateLimit: true })
const evm = new JsonRpcProvider('https://sepolia.drpc.org', 11155111, { staticNetwork: true, batchMaxCount: 1 })
const nft = new Contract(prior.contract, [
  'function ownerOf(uint256) view returns(address)', 'function metadataRecord(uint256) view returns(address)',
  'function tokenURI(uint256) view returns(string)', 'function usedNonce(uint256) view returns(bool)',
  'function deliveryRecord(bytes32) view returns(bytes32)',
], evm)
// The public devnet endpoint applies a separate limit to getTransaction.
// Space out this fixed set of historical reads. Never query pending state.
let nextRead = 0
async function parsed(sig) {
  const at = Math.max(nextRead, Date.now())
  nextRead = at + 1200
  if (at > Date.now()) await delay(at - Date.now())
  const read = () => sol.getParsedTransaction(sig, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
  try { return await read() } catch (error) {
    if (!/^429\b/.test(error.message)) throw error
    await delay(11000)
    return read()
  }
}
const eventTopic = id('ethscriptions_protocol_CreateEthscription(address,string)')
const times = new Map()
async function mintTime(receipt) {
  if (!times.has(receipt.blockHash)) times.set(receipt.blockHash, (await receipt.getBlock()).timestamp)
  return times.get(receipt.blockHash)
}
async function verifyOrder(run, entry, index) {
  assert.equal(entry.pet, 1205 + (run.batch - 1) * 10 + index)
  assert.equal(entry.state, 'confirmed')
  assert.equal(entry.approvals, 1)
  assert.equal(entry.reservations, 1)
  assert.equal(entry.buyerEthereumCalls, 0)
  assert.equal(entry.latencyMs, Date.parse(entry.deliveredAt) - Date.parse(entry.approvedAt))
  assert.ok(entry.latencyMs > 0)
  const [payment, sweep, settlement, history, receipt] = await Promise.all([
    parsed(entry.payment), parsed(entry.sweep), parsed(entry.scuphSig),
    sol.getSignaturesForAddress(new PublicKey(entry.deposit), { limit: 5 }, 'finalized'),
    evm.getTransactionReceipt(entry.hash),
  ])
  assert.ok(payment && sweep && settlement && receipt, 'Historical receipt unavailable')
  assert.ok(payment.slot < sweep.slot && sweep.slot < settlement.slot)
  assert.equal(payment.transaction.message.instructions.length, 1)
  assert.ok(matchDeposit(payment, { ...entry, paymentSig: entry.payment, amount: run.lamports,
    created: Date.parse(run.startedAt), expires: Date.parse(run.finishedAt) }))
  assert.deepEqual(history.filter(h => !h.err).map(h => h.signature).sort(), [entry.payment, entry.sweep].sort())
  assert.equal(sweep.meta.err, null)
  assert.equal(sweep.transaction.signatures[0], entry.sweep)
  assert.equal(sweep.transaction.message.instructions.length, 1)
  const transfer = sweep.transaction.message.instructions.find(ix => ix.parsed?.type === 'transfer')?.parsed.info
  assert.equal(transfer.source, entry.deposit)
  assert.equal(transfer.destination, 'DSJyRZxAacibfzBjkDYx1oufVrBvsoVfkd6gtEPdduj')
  assert.equal(transfer.lamports, run.lamports - sweep.meta.fee)
  assert.ok(matchesScuphCredit(settlement, entry, { mint: run.mint,
    sourceTokenAccount: SCUPH_PROOF.sourceAta, treasuryTokenAccount: run.treasury }))
  const treasuryIndex = settlement.transaction.message.accountKeys.findIndex(k => String(k.pubkey) === run.treasury)
  const treasuryBefore = settlement.meta.preTokenBalances.find(b => b.accountIndex === treasuryIndex).uiTokenAmount.amount
  assert.ok(matchesDelivery(receipt, entry, run.contract))
  assert.equal(receipt.from, run.sponsor)
  const [owner, pointer, uri, used, delivery, mintedAt] = await Promise.all([
    nft.ownerOf(entry.pet, { blockTag: receipt.blockNumber }), nft.metadataRecord(entry.pet),
    nft.tokenURI(entry.pet), nft.usedNonce(entry.pet), nft.deliveryRecord(id(entry.id)), mintTime(receipt),
  ])
  assert.equal(owner, entry.recipient)
  assert.equal(used, true)
  assert.equal(delivery, keccak256(AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [owner, entry.pet])))
  assert.ok(Number.isInteger(settlement.blockTime) && settlement.blockTime < mintedAt)
  const bytes = recordIntent({ chainId: 11155111, contract: run.contract, orderId: entry.id,
    recipient: entry.recipient, tokenId: entry.pet, nonce: entry.pet }).args[4]
  assert.equal(uri, 'data:application/json;base64,' + bytes.toString('base64'))
  assert.equal(await evm.getCode(pointer), '0x00' + bytes.toString('hex'))
  const data = JSON.parse(bytes)
  assert.ok(data.image.startsWith('data:image/gif;base64,') && data.field_log)
  return { pet: entry.pet, orderId: entry.id, owner, paymentSlot: payment.slot, sweepSlot: sweep.slot,
    sweepTo: transfer.destination, settlementSlot: settlement.slot, treasuryBefore, scuphBaseUnits: '45000000000',
    settlementUnix: settlement.blockTime, mintUnix: mintedAt,
    hash: receipt.hash, block: receipt.blockNumber, gasUsed: String(receipt.gasUsed), feeWei: String(receipt.fee),
    pointer, recordBytes: bytes.length, recordSha256: sha256(bytes), gifAndFieldLog: true,
    esip3Event: receipt.logs.some(log => log.topics[0] === eventTopic) }
}

let checking = 'network'
try {
  const [chain, genesis] = await Promise.all([evm.send('eth_chainId', []), sol.getGenesisHash()])
  assert.equal(chain, '0xaa36a7')
  assert.equal(genesis, 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  for (const run of batches) {
    const results = []
    const funding = await parsed(run.funding)
    assert.equal(funding.meta.err, null)
    const funded = funding.transaction.message.instructions.filter(ix => ix.parsed?.type === 'transfer')
    assert.equal(funded.length, run.orders.length)
    for (const [i, entry] of run.orders.entries()) {
      checking = entry.pet
      assert.ok(funded.some(ix => ix.parsed.info.destination === entry.payer && ix.parsed.info.lamports === 2000000))
      const result = await verifyOrder(run, entry, i)
      assert.ok(funding.slot < result.paymentSlot)
      results.push(result)
    }
    checking = 'totals'
    assert.equal(new Set(results.map(r => r.sweepTo)).size, 1)
    assert.equal(new Set(results.map(r => r.pointer)).size, 10)
    // Transactions in one slot can be ordered differently from the browser
    // requests. Reconstruct every step of the treasury balance from receipts.
    const observed = new Set(results.map(r => r.treasuryBefore))
    for (let i = 0n; i < BigInt(results.length); i++) {
      assert.ok(observed.has(String(BigInt(run.treasuryBefore) + i * 45000000000n)))
    }
    const feeWei = results.reduce((sum, r) => sum + BigInt(r.feeWei), 0n)
    assert.equal(feeWei, parseEther(run.ethBefore) - parseEther(run.ethAfter))
    const evidence = { batch: run.batch, verifiedAt: new Date().toISOString(), verified: results.length,
      rpc: ['api.devnet.solana.com', 'sepolia.drpc.org'], sponsorTestETH: formatEther(feeWei), results }
    const path = `phantom-20-verified-${run.batch}.json`
    if (fs.existsSync(path)) {
      const original = JSON.parse(fs.readFileSync(path, 'utf8'))
      assert.deepEqual(evidence, { ...original, verifiedAt: evidence.verifiedAt })
    } else {
      fs.writeFileSync(path + '.tmp', JSON.stringify(evidence, null, 2) + '\n')
      fs.renameSync(path + '.tmp', path)
    }
    console.log(JSON.stringify({ batch: run.batch, independentlyVerified: results.length,
      sponsorTestETH: evidence.sponsorTestETH, scuph: 450000, esip3Events: results.filter(r => r.esip3Event).length }))
  }
} catch (error) {
  console.error('Verification stopped at', checking, error.code || error.name,
    error.stack?.match(/verify-phantom-20\.mjs:\d+/)?.[0], error.shortMessage || error.message.slice(0, 120))
  process.exitCode = 1
} finally {
  evm.destroy()
}
