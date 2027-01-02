// Read-only independent check of the published receipts. No .env, private
// RPC, wallet, order DB or server is needed, and no transaction is submitted.
import assert from 'node:assert/strict'
import { Connection, PublicKey } from '@solana/web3.js'
import { Contract, JsonRpcProvider, id, sha256 } from 'ethers'
import { SCUPH_PROOF } from '../src/data/scuphProof.js'
import { matchesDelivery, matchesScuphCredit } from './checkoutReceipts.mjs'
import { matchDeposit } from './depositOrders.mjs'
import proof from './phantom-canary-proof.json' with { type: 'json' }

assert.equal(proof.state, 'passed')
assert.equal(proof.lamports, 1000000)
assert.equal(proof.treasuryDelta, '45000000000')
assert.equal(proof.mint, SCUPH_PROOF.fakeScuphMint)
assert.equal(proof.treasury, SCUPH_PROOF.treasuryAta)
const sol = new Connection('https://api.devnet.solana.com', { commitment: 'finalized', disableRetryOnRateLimit: true })
const evm = new JsonRpcProvider('https://sepolia.drpc.org', 11155111, { staticNetwork: true, batchMaxCount: 1 })
try {
  assert.equal(await evm.send('eth_chainId', []), '0xaa36a7')
  assert.equal(await sol.getGenesisHash(), 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  const parsed = signature => sol.getParsedTransaction(signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
  const [payment, sweep, settlement] = await Promise.all([proof.payment, proof.sweep, proof.scuphSig].map(parsed))
  assert.ok(payment && sweep && settlement, 'Devnet transaction history unavailable')
  assert.ok(payment.slot < sweep.slot && sweep.slot < settlement.slot)
  const deposit = payment.transaction.message.instructions.find(ix => ix.parsed?.type === 'transfer')?.parsed.info.destination
  assert.ok(deposit)
  assert.ok(matchDeposit(payment, { payer: proof.payer, deposit, paymentSig: proof.payment, amount: proof.lamports,
    created: Date.parse(proof.startedAt), expires: Date.parse(proof.finishedAt) }))
  assert.equal(sweep.meta.err, null)
  assert.equal(sweep.transaction.signatures[0], proof.sweep)
  assert.ok(sweep.transaction.message.instructions.some(ix => ix.parsed?.type === 'transfer' &&
    ix.parsed.info.source === deposit && ix.parsed.info.lamports === proof.lamports - sweep.meta.fee))
  const history = await sol.getSignaturesForAddress(new PublicKey(deposit), { limit: 5 }, 'finalized')
  assert.deepEqual(history.filter(s => !s.err).map(s => s.signature).sort(), [proof.payment, proof.sweep].sort())
  assert.ok(matchesScuphCredit(settlement, proof, { mint: proof.mint,
    treasuryTokenAccount: proof.treasury, sourceTokenAccount: SCUPH_PROOF.sourceAta }))
  console.log('Verified: finalized devnet payer, one deposit, sweep, order memo and 45,000 test SCUPH treasury credit')

  const nft = new Contract(proof.contract, [
    'function ownerOf(uint256) view returns(address)', 'function metadataRecord(uint256) view returns(address)',
    'function tokenURI(uint256) view returns(string)',
  ], evm)
  const atMint = { blockTag: proof.block }
  const [receipt, owner, pointer, uri, code] = await Promise.all([
    evm.getTransactionReceipt(proof.hash), nft.ownerOf(proof.pet, atMint), nft.metadataRecord(proof.pet),
    nft.tokenURI(proof.pet), evm.getCode(proof.record),
  ])
  assert.ok(matchesDelivery(receipt, proof, proof.contract))
  assert.equal(receipt.blockNumber, proof.block)
  assert.equal(receipt.from, proof.sponsor)
  assert.equal(owner, proof.recipient)
  assert.equal(pointer, proof.record)
  assert.ok(code.startsWith('0x00'))
  const bytes = Buffer.from(code.slice(4), 'hex')
  assert.equal(sha256(bytes), '0x' + proof.recordSha256)
  assert.equal(bytes.length, proof.recordBytes)
  assert.equal(uri, 'data:application/json;base64,' + bytes.toString('base64'))
  const metadata = JSON.parse(bytes)
  assert.ok(metadata.image.startsWith('data:image/gif;base64,') && metadata.field_log)
  const esip3 = receipt.logs.some(log => log.topics[0] === id('ethscriptions_protocol_CreateEthscription(address,string)'))
  assert.equal(esip3, proof.esip3Event)
  console.log(`Verified: Sepolia #${proof.pet} sponsor, recipient at mint and ${bytes.length} immutable bytes, GIF and Field Log. ESIP-3 event: ${esip3}.`)
} finally {
  evm.destroy()
}
