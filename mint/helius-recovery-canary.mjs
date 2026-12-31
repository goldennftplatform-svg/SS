import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { Connection, Keypair, PublicKey, Transaction, SystemProgram, sendAndConfirmTransaction } from '@solana/web3.js'
import { getAccount } from '@solana/spl-token'
import { Wallet, Contract, JsonRpcProvider } from 'ethers'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const env = Object.fromEntries(fs.readFileSync('.env.testnet', 'utf8').split(/\r?\n/)
  .filter(l => /^[A-Z0-9_]+=/.test(l)).map(l => {
    const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]
  }))
const finalSmoke = process.argv.includes('--final-smoke')
const prefix = finalSmoke ? 'final-smoke-recovery' : 'helius-recovery-canary'
const petStart = finalSmoke ? 1202 : 1200
const file = `${prefix}-proof.json`
const database = `${prefix}.sqlite`
if (fs.existsSync(file) || fs.existsSync(database)) throw Error('Existing canary evidence found; do not repeat payments')
const sol = new Connection(env.SOLANA_RPC_URL, 'confirmed')
const evm = new JsonRpcProvider(env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL)
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(env.DEVNET_SCUPH_SOURCE_KEY)))
const wallets = JSON.parse(fs.readFileSync('loadtest-200-wallets.json', 'utf8')).slice(0, 2)
const fixture = JSON.parse(fs.readFileSync('devnet-scuph.json', 'utf8'))
const nft = new Contract(env.SEPOLIA_CONTRACT, [
  'function ownerOf(uint256) view returns(address)', 'function tokenURI(uint256) view returns(string)',
], evm)
const report = { startedAt: new Date().toISOString(), state: 'running', rpc: 'Helius devnet',
  contract: env.SEPOLIA_CONTRACT, mint: fixture.mint, plannedMints: 2, orders: [] }
const save = () => {
  fs.writeFileSync(file + '.tmp', JSON.stringify(report, null, 2) + '\n')
  fs.renameSync(file + '.tmp', file)
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
let service, db
async function stop() {
  if (service && service.exitCode === null && service.signalCode === null) {
    const exited = once(service, 'exit')
    service.kill()
    await exited
  }
  service = null
}
async function start() {
  service = spawn(process.execPath, ['depositServer.mjs'], {
    env: { ...process.env, ...env, PORT: '8790', HOST: '127.0.0.1',
      CHECKOUT_DB: database, ORDER_LIMIT: '2', TEST_ORDER_LIMIT: '2',
      REQUIRE_ORDER_INTENT: '1', MIN_GAS_RESERVE_ETH: '0.02' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Checkout startup timeout')), 60000)
    service.once('error', () => { clearTimeout(timer); reject(Error('Checkout spawn failed')) })
    service.once('exit', code => { clearTimeout(timer); reject(Error(`Checkout exited ${code}`)) })
    service.stdout.on('data', data => {
      if (String(data).includes('Test checkout port')) { clearTimeout(timer); resolve() }
    })
    service.stderr.on('data', data => {
      // Errors can contain endpoint credentials; only report sanitized categories.
      if (/Order queued|Checkout request failed/.test(String(data))) console.log('Checkout retry/error; inspect local order state')
    })
  })
}
async function api(path, body) {
  const res = await fetch('http://127.0.0.1:8790/api/test-orders' + path, {
    method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(60000),
  })
  const json = await res.json()
  if (!res.ok) throw Error(`Checkout ${res.status}: ${json.error}`)
  return json
}
try {
  if (new URL(env.SOLANA_RPC_URL).hostname !== 'devnet.helius-rpc.com' ||
      await sol.getGenesisHash() !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG' ||
      (await evm.getNetwork()).chainId !== 11155111n) throw Error('Expected Helius devnet and Sepolia')
  for (const pet of [petStart, petStart + 1]) {
    try { await nft.ownerOf(pet) }
    catch (error) {
      if (error.code === 'CALL_EXCEPTION' && error.data && error.data !== '0x') continue
      throw error
    }
    throw Error(`Token ${pet} already minted`)
  }
  const treasury = new PublicKey(fixture.treasuryTokenAccount)
  report.treasuryBefore = String((await getAccount(sol, treasury, 'finalized')).amount)
  save()
  await start()
  db = new DatabaseSync(database)
  db.exec('PRAGMA busy_timeout=5000')
  for (let i = 0; i < 2; i++) {
    const wallet = new Wallet(wallets[i].ethereum.privateKey)
    const id = randomUUID(), pet = petStart + i, recipient = wallet.address
    const intentExpires = Date.now() + 600000
    const signature = await wallet.signTypedData({
      name: 'Olympus Checkout', version: '1', chainId: 11155111, verifyingContract: env.SEPOLIA_CONTRACT,
    }, { OrderIntent: [
      { name: 'orderId', type: 'string' }, { name: 'pet', type: 'uint256' },
      { name: 'recipient', type: 'address' }, { name: 'expiresAt', type: 'uint256' },
    ] }, { orderId: id, pet, recipient, expiresAt: intentExpires })
    const request = { id, pet, recipient, signature, intentExpires }
    const order = await api('', request)
    const entry = { id, pet, recipient, scenario: i === 0 ? 'restart-before-broadcast' : 'restart-after-broadcast-before-state-update' }
    report.orders.push(entry); save()
    const repeat = await api('', request)
    if (repeat.deposit !== order.deposit) throw Error('Idempotency mismatch')
    entry.payment = await sendAndConfirmTransaction(sol, new Transaction().add(SystemProgram.transfer({
      fromPubkey: payer.publicKey, toPubkey: new PublicKey(order.deposit), lamports: order.lamports,
    })), [payer], { commitment: 'confirmed' })
    save()
    const get = () => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
    const deadline = Date.now() + 15 * 60 * 1000
    // Local SQLite inspection only: no RPC calls in this wait loop.
    while (get().state !== 'settling') {
      if (Date.now() > deadline || ['needs_review', 'expired', 'settled', 'submitted', 'confirmed'].includes(get().state))
        throw Error('Could not intercept persisted settlement safely')
      await delay(250)
    }
    await stop()
    db.close()
    db = new DatabaseSync(database)
    db.exec('PRAGMA busy_timeout=5000')
    const persisted = get()
    if (persisted.state !== 'settling' || !persisted.scuphRaw) throw Error('Saved settlement missing')
    entry.scuphSig = persisted.scuphSig
    entry.persistedBeforeRestart = true
    if (i === 1) {
      // Broadcast persisted bytes while the checkout is stopped. Its database
      // deliberately remains unchanged, reproducing lost-response recovery.
      const sent = await sol.sendRawTransaction(Buffer.from(persisted.scuphRaw, 'base64'), { maxRetries: 2 })
      if (sent !== persisted.scuphSig) throw Error('Broadcast signature mismatch')
      entry.broadcastBeforeRestart = true
    }
    save()
    await start()
    while (get().state !== 'confirmed') {
      if (Date.now() > deadline || ['needs_review', 'expired'].includes(get().state))
        throw Error('Confirmation deadline or review state reached')
      await delay(2000)
    }
    const final = get()
    if (final.scuphSig !== persisted.scuphSig || final.scuphRaw !== persisted.scuphRaw)
      throw Error('Restart replaced saved SPL transaction')
    const receipt = await evm.getTransactionReceipt(final.hash)
    const owner = await nft.ownerOf(pet)
    const metadata = JSON.parse(Buffer.from((await nft.tokenURI(pet)).split(',')[1], 'base64').toString())
    const settlement = await sol.getParsedTransaction(final.scuphSig, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
    const instructions = settlement?.transaction.message.instructions || []
    const transfer = instructions.find(ix => ix.parsed?.type === 'transferChecked' &&
      ix.parsed.info.mint === fixture.mint && ix.parsed.info.source === fixture.sourceTokenAccount &&
      ix.parsed.info.destination === fixture.treasuryTokenAccount &&
      ix.parsed.info.tokenAmount.amount === '45000000000' && ix.parsed.info.tokenAmount.decimals === 6)
    const memo = instructions.some(ix => ix.program === 'spl-memo' && ix.parsed === `scuph:settlement:${id}`)
    if (!transfer || !memo || settlement.meta.err !== null || receipt?.status !== 1 ||
        owner.toLowerCase() !== recipient.toLowerCase() || !metadata.field_log ||
        !String(metadata.image).startsWith('data:image/gif;base64,')) throw Error('On-chain verification failed')
    Object.assign(entry, { verified: true, hash: final.hash, owner, memoVerified: true,
      savedBytesUnchanged: true, scuphBaseUnits: '45000000000', hasGif: true, hasFieldLog: true })
    save()
    console.log('VERIFIED', JSON.stringify(entry))
  }
  report.treasuryAfter = String((await getAccount(sol, new PublicKey(fixture.treasuryTokenAccount), 'finalized')).amount)
  report.treasuryDelta = String(BigInt(report.treasuryAfter) - BigInt(report.treasuryBefore))
  if (report.treasuryDelta !== '90000000000') throw Error('Treasury delta differs from two settlements')
  report.state = 'passed'
} catch (error) {
  report.state = 'stopped'
  report.error = String(error.message).replaceAll(env.SOLANA_RPC_URL, '[RPC]').replace(/api-key=[^&\s"']+/g, 'api-key=[redacted]')
  process.exitCode = 1
} finally {
  await stop()
  db?.close()
  evm.destroy()
  report.finishedAt = new Date().toISOString()
  save()
  console.log('RESULT', JSON.stringify({ state: report.state, verified: report.orders.filter(o => o.verified).length,
    treasuryDelta: report.treasuryDelta, error: report.error }))
}
// web3 confirmation subscriptions may retain an idle socket after all work ends.
process.exit(process.exitCode || 0)
