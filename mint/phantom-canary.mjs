// Explicit one-order testnet run. Never part of CI. No automatic new order
// after a timeout, no signer access in the browser, and no mainnet mode.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { Connection, Keypair, PublicKey } from '@solana/web3.js'
import { getAccount } from '@solana/spl-token'
import { Contract, JsonRpcProvider, Wallet, ZeroAddress, id } from 'ethers'
import { chromium } from 'playwright'
import { checkoutPreview, installTestWallet } from '../tests/phantomDriver.mjs'
import { matchDeposit } from './depositOrders.mjs'
import { matchesDelivery, matchesScuphCredit } from './checkoutReceipts.mjs'
import { recordIntent } from './record.mjs'

const run = process.argv[2] === '--one-devnet-order'
const resume = process.argv[2] === '--resume-signed-order'
if (!run && !resume) throw Error('Requires --one-devnet-order or --resume-signed-order')
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const file = 'phantom-canary-proof.json', database = 'phantom-canary.sqlite'
const read = name => JSON.parse(fs.readFileSync(name, 'utf8'))
if (run && [file, file + '.tmp', database].some(name => fs.existsSync(name))) {
  throw Error('Evidence exists. Never repeat a payment.')
}
const env = parseEnv(fs.readFileSync('.env.testnet', 'utf8'))
const contract = '0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591'
const fixture = read('devnet-scuph.json')
const pet = 1204, lamports = 1000000
const buyer = read('loadtest-200-wallets.json')[0]
const wallet = Keypair.fromSecretKey(Uint8Array.from(buyer.solana.secretKey))
const recipient = buyer.ethereum.address
const payer = wallet.publicKey.toBase58()
const origin = 'http://127.0.0.1:5194'
const api = 'http://127.0.0.1:8794'
if (new URL(env.SOLANA_RPC_URL).hostname !== 'devnet.helius-rpc.com' ||
    env.SEPOLIA_CONTRACT !== contract || Number(env.SOL_PRICE_LAMPORTS) !== lamports ||
    env.SEPOLIA_MINT_MODE !== 'erc721' || fixture.mint !== '4Bfty8NtC2UgUAoxAh1KBH3BxbFd4JJbE1TUJziLCMao' ||
    fixture.treasuryTokenAccount !== 'HsXwEGJrbRaUyWYaQe6VqrnjRP2KMdo5ayuD39wi76Wr') throw Error('Unexpected test configuration')
const sol = new Connection(env.SOLANA_RPC_URL, 'finalized')
const evm = new JsonRpcProvider(env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL)
const nft = new Contract(contract, [
  'function metadataRecord(uint256) view returns(address)', 'function tokenURI(uint256) view returns(string)',
  'function ownerOf(uint256) view returns(address)', 'function attestor() view returns(address)',
], evm)
const treasury = new PublicKey(fixture.treasuryTokenAccount)
const report = resume ? read(file) : {
  startedAt: new Date().toISOString(), state: 'running', pet, recipient, payer, lamports, contract,
  frontend: 'local Vite production build, mobile-sized Chromium', service: 'local SQLite payment worker',
  wallet: 'injected test signer using Phantom Solana methods; no extension',
  networks: ['Solana devnet', 'Ethereum Sepolia'], mint: fixture.mint, treasury: fixture.treasuryTokenAccount,
  settlement: 'test SPL transfer from fixture; no swap', stages: [],
}
if (resume && (report.state !== 'stopped' || !report.payment || !fs.existsSync(database))) throw Error('No stopped signed order')
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify(report, null, 2) + '\n')
  fs.renameSync(file + '.tmp', file)
}
let service, browser, db, stopPreview, stage = 'network preflight'
async function start() {
  service = spawn(process.execPath, ['depositServer.mjs'], {
    env: { ...process.env, ...env, SEPOLIA_RPC_URL: env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL,
      CHECKOUT_ORIGIN: origin, PORT: '8794', HOST: '127.0.0.1', REQUIRE_ORDER_INTENT: '1',
      CHECKOUT_DB: database, DEVNET_SCUPH_CONFIG: 'devnet-scuph.json', ORDER_LIMIT: '1',
      MIN_GAS_RESERVE_ETH: '0.02', MAX_GAS_GWEI: '5' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('startup timeout')), 45000)
    service.once('exit', () => { clearTimeout(timer); reject(Error('worker exited')) })
    service.once('error', () => { clearTimeout(timer); reject(Error('spawn failed')) })
    service.stdout.on('data', data => {
      if (String(data).includes('Test checkout port')) { clearTimeout(timer); resolve() }
    })
    service.stderr.on('data', data => {
      if (/Order queued|Checkout request failed/.test(String(data))) report.retries = (report.retries || 0) + 1
    })
  })
}
async function stop() {
  if (service && service.exitCode === null && service.signalCode === null) {
    const exited = once(service, 'exit')
    service.kill()
    await exited
  }
  service = null
}
const getRow = orderId => db.prepare('SELECT * FROM orders WHERE id=?').get(orderId)
const parsed = signature => sol.getParsedTransaction(signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
try {
  assert.equal(await sol.getGenesisHash(), 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  assert.equal((await evm.getNetwork()).chainId, 11155111n)
  assert.equal(await nft.attestor(), new Wallet(env.SEPOLIA_ATTESTOR_KEY).address)
  if (run) {
    stage = 'test balances and token availability'
    assert.equal(await nft.metadataRecord(pet), ZeroAddress)
    const [balance, rent, source, before] = await Promise.all([
      sol.getBalance(wallet.publicKey), sol.getMinimumBalanceForRentExemption(0),
      getAccount(sol, new PublicKey(fixture.sourceTokenAccount), 'finalized'), getAccount(sol, treasury, 'finalized'),
    ])
    assert.ok(balance >= lamports + rent + 5000 && source.amount >= 45000000000n)
    report.treasuryBefore = String(before.amount)
    save()
  } else {
    db = new DatabaseSync(database, { readOnly: true })
    const prior = getRow(report.id)
    assert.ok(prior.paymentRaw && prior.paymentSig === report.payment && prior.payer === payer &&
      prior.pet === pet && prior.recipient === recipient && prior.amount === lamports)
    assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 1)
    report.state = 'resuming'
    delete report.stoppedAt
  }
  stage = 'start checkout and production bundle'
  stopPreview = await checkoutPreview({ api, contract, port: 5194 })
  await start()
  db ||= new DatabaseSync(database, { readOnly: true })
  db.exec('PRAGMA busy_timeout=5000')
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const calls = await installTestWallet(page, { wallet, recipient, getRow, pet, contract, origin, lamports })
  await page.route('**/*', route => [origin, api].includes(new URL(route.request().url()).origin)
    ? route.continue() : route.abort())
  page.on('response', async response => {
    if (response.url().startsWith(api + '/api/test-orders') && response.ok()) {
      try {
        const result = await response.json()
        const state = (result.order || result).state
        if (state && state !== report.stages.at(-1)?.state) report.stages.push({ state, at: new Date().toISOString() })
      } catch { /* page reload may interrupt a status request */ }
    }
  })
  const url = `${origin}/?testmint=1&pet=${pet}`
  if (run) {
    stage = 'reservation'
    await page.goto(url)
    await page.getByPlaceholder('0x...').fill(recipient)
    await page.getByRole('button', { name: /Connect Phantom · reserve/i }).click()
    const pay = page.getByRole('button', { name: /Pay 0\.001 devnet SOL in Phantom/i })
    await pay.waitFor()
    report.id = calls.id
    save()
    stage = 'payment approval'
    await pay.click()
    await page.getByText('Waiting for finalized devnet SOL', { exact: true }).waitFor()
    const signed = getRow(report.id)
    assert.equal(signed.paymentRaw, calls.signed)
    assert.ok(signed.paymentSig)
    report.payment = signed.paymentSig
    report.approvals = calls.payments
    report.reservations = calls.reservations
    report.approvedAt = new Date().toISOString()
    save()
    stage = 'restart after payment persistence'
    await stop()
    db.close()
    db = new DatabaseSync(database, { readOnly: true })
    assert.equal(getRow(report.id).paymentRaw, calls.signed)
    await start()
    report.workerRestarted = true
    await page.reload()
  } else {
    await page.addInitScript(({ pet, id, recipient, payer }) => {
      localStorage.setItem(`scuph.devnet.deposit-order.v1:${pet}`, JSON.stringify({ pet, id, recipient, payer }))
    }, { pet, id: report.id, recipient, payer })
    await page.goto(url)
  }
  stage = 'browser recovery and automatic delivery'
  await page.getByRole('link', { name: /View devnet SOL payment/ }).waitFor()
  assert.equal(await page.getByRole('button', { name: /Pay .* in Phantom/i }).count(), 0)
  report.recoveredInBrowser = true
  save()
  await page.getByText(/ERC-721 delivered to your Ethereum address|Operator review needed|Order expired/).waitFor({ timeout: 360000 })
  const row = getRow(report.id)
  assert.equal(row.state, 'confirmed')
  assert.equal(row.payment, report.payment)
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 1)
  assert.equal(row.simulatedScuph, 45000)
  assert.equal(calls.ethereum, 0)
  assert.equal(calls.payments, run ? 1 : 0)
  assert.equal(calls.errors.length, 0)
  if (run) assert.equal(row.paymentRaw, calls.signed)
  Object.assign(report, { sweep: row.sweepSig, scuphSig: row.scuphSig, hash: row.hash,
    buyerEthereumCalls: calls.ethereum, deliveredAt: new Date().toISOString() })
  save()
  await stop()
  stage = 'independent finalized Solana receipts'
  const [payment, sweep, settlement, history, after] = await Promise.all([
    parsed(row.payment), parsed(row.sweepSig), parsed(row.scuphSig),
    sol.getSignaturesForAddress(new PublicKey(row.deposit), { limit: 5 }, 'finalized'),
    getAccount(sol, treasury, 'finalized'),
  ])
  assert.ok(matchDeposit(payment, row))
  assert.deepEqual(history.filter(entry => !entry.err).map(e => e.signature).sort(), [row.payment, row.sweepSig].sort())
  assert.equal(sweep.meta.err, null)
  assert.ok(sweep.transaction.message.instructions.some(ix => ix.parsed?.type === 'transfer' &&
    ix.parsed.info.source === row.deposit && ix.parsed.info.destination === env.SOL_DEVNET_TREASURY &&
    ix.parsed.info.lamports === lamports - sweep.meta.fee))
  assert.ok(matchesScuphCredit(settlement, row, fixture))
  report.treasuryAfter = String(after.amount)
  report.treasuryDelta = String(after.amount - BigInt(report.treasuryBefore))
  assert.equal(report.treasuryDelta, '45000000000')
  Object.assign(report, { paymentSlot: payment.slot, sweepSlot: sweep.slot, settlementSlot: settlement.slot,
    matchedPayer: true, finalizedCreditAndMemo: true })
  save()
  stage = 'independent Sepolia ownership and record bytes'
  const [receipt, owner, uri, pointer] = await Promise.all([
    evm.getTransactionReceipt(row.hash), nft.ownerOf(pet), nft.tokenURI(pet), nft.metadataRecord(pet),
  ])
  assert.ok(matchesDelivery(receipt, row, contract))
  assert.equal(receipt.from, new Wallet(env.SEPOLIA_SPONSOR_KEY).address)
  assert.equal(owner, recipient)
  const record = recordIntent({ chainId: 11155111, contract, orderId: row.id, recipient, tokenId: pet, nonce: pet }).args[4]
  assert.equal(uri, 'data:application/json;base64,' + record.toString('base64'))
  assert.equal(await evm.getCode(pointer), '0x00' + record.toString('hex'))
  const metadata = JSON.parse(record)
  assert.ok(metadata.image.startsWith('data:image/gif;base64,') && metadata.field_log)
  Object.assign(report, { owner, sponsor: receipt.from, block: receipt.blockNumber, gasUsed: String(receipt.gasUsed),
    record: pointer, recordBytes: record.length, recordSha256: createHash('sha256').update(record).digest('hex'),
    matchedGifAndFieldLog: true, esip3Event: receipt.logs.some(log =>
      log.topics[0] === id('ethscriptions_protocol_CreateEthscription(address,string)')), state: 'passed' })
} catch (error) {
  report.state = 'stopped'
  report.stoppedAt = stage
  // Do not log exception messages or raw requests: they can contain RPC keys.
  console.error('Canary stopped:', stage, error.code || error.name, 'order state:', db?.isOpen && report.id ? getRow(report.id)?.state : 'unknown')
  process.exitCode = 1
} finally {
  await stop()
  db?.close()
  await browser?.close()
  await stopPreview?.()
  evm.destroy()
  report.finishedAt = new Date().toISOString()
  save()
  console.log(JSON.stringify({ state: report.state, pet, payment: report.payment, scuphSig: report.scuphSig,
    treasuryDelta: report.treasuryDelta, hash: report.hash, esip3Event: report.esip3Event }))
}
