// Two explicit testnet runs of ten buyers. Use the actual checkout service
// and minified browser client. No order or funding transaction is auto-replaced.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { Contract, JsonRpcProvider, Wallet, ZeroAddress, encodeBase58, formatEther, parseEther } from 'ethers'
import { chromium } from 'playwright'
import { checkoutPreview, installTestWallet } from '../tests/phantomDriver.mjs'
import { DEVNET_SCUPH_AMOUNT } from './devnetScuph.mjs'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const mode = /^--(batch|recover)=([12])$/.exec(process.argv[2])
if (!mode) throw Error('Specify --batch=1 or --batch=2. Recovery of signed orders only: --recover=N.')
const recover = mode[1] === 'recover'
const batch = Number(mode[2])
const size = 10, start = 1205 + size * (batch - 1)
const file = `phantom-20-batch-${batch}.json`
const keys = `phantom-20-wallets-${batch}.json`
const database = 'phantom-20.sqlite'
const json = path => JSON.parse(fs.readFileSync(path, 'utf8'))
const now = () => new Date().toISOString()
if (!recover && ([file, file + '.tmp', keys].some(p => fs.existsSync(p)) ||
    (batch === 1 && fs.existsSync(database)))) throw Error('Prior evidence exists. Do not create new payments.')
if (batch === 2) {
  assert.ok(fs.existsSync(database))
  assert.equal(json('phantom-20-batch-1.json').state, 'delivered')
}
const env = parseEnv(fs.readFileSync('.env.testnet', 'utf8'))
const fixture = json('devnet-scuph.json')
const contract = '0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591'
const origin = 'http://127.0.0.1:5195', api = 'http://127.0.0.1:8795'
const lamports = 1_000_000, fundingPerWallet = 2_000_000
if (new URL(env.SOLANA_RPC_URL).origin !== 'https://devnet.helius-rpc.com' ||
    env.SEPOLIA_CONTRACT !== contract || env.SEPOLIA_MINT_MODE !== 'erc721' ||
    Number(env.SOL_PRICE_LAMPORTS) !== lamports ||
    env.SOL_DEVNET_TREASURY !== 'DSJyRZxAacibfzBjkDYx1oufVrBvsoVfkd6gtEPdduj' ||
    fixture.mint !== '4Bfty8NtC2UgUAoxAh1KBH3BxbFd4JJbE1TUJziLCMao' ||
    fixture.treasuryTokenAccount !== 'HsXwEGJrbRaUyWYaQe6VqrnjRP2KMdo5ayuD39wi76Wr' ||
    fixture.sourceTokenAccount !== '5dVY3usSbQQXvnAqHf4trEjS5XKiLuKavnyPQKKb6mH5') throw Error('Wrong fixture or network')
const source = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(env.DEVNET_SCUPH_SOURCE_KEY)))
const mint = new PublicKey(fixture.mint)
const sourceAta = getAssociatedTokenAddressSync(mint, source.publicKey)
assert.equal(sourceAta.toBase58(), fixture.sourceTokenAccount)
const treasury = new PublicKey(fixture.treasuryTokenAccount)
const sponsor = new Wallet(env.SEPOLIA_SPONSOR_KEY).address
assert.equal(sponsor, '0x4C37793E784571cAfc3d188406F29b2aEc0D8ECb')
const report = recover ? json(file) : {
  batch, state: 'preflight', startedAt: now(), network: 'Solana devnet / Ethereum Sepolia',
  contract, sponsor, mint: fixture.mint, treasury: fixture.treasuryTokenAccount, lamports,
  service: 'loopback worker with SQLite', frontend: 'local Vite production build, Chromium',
  wallet: 'injected Phantom-compatible test signer, fresh Solana and Ethereum addresses',
  settlement: 'fixture SPL transfer', workerHeliusRequests: 0, workerHelius429: 0,
  workerRetries: 0, checkoutHttp429: 0, orders: [],
}
if (recover) {
  assert.ok(fs.existsSync(database) && report.state === 'stopped' && report.orders.length === size)
  assert.equal(report.contract, contract)
  assert.equal(report.batch, batch)
}
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify(report, null, 2) + '\n')
  fs.renameSync(file + '.tmp', file)
}
const sol = new Connection(env.SOLANA_RPC_URL, 'finalized')
const evm = new JsonRpcProvider(env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL)
const nft = new Contract(contract, ['function paused() view returns(bool)', 'function attestor() view returns(address)',
  'function metadataRecord(uint256) view returns(address)'], evm)
const amount = async address => (await getAccount(sol, address, 'finalized')).amount
const getRow = orderId => db.prepare('SELECT * FROM orders WHERE id=?').get(orderId)
let browser, worker, db, closePreview, stage = 'network preflight'
async function startWorker() {
  worker = fork('./depositServer.mjs', [], {
    silent: true, execArgv: ['--import', './testnet-rpc-counts.mjs'],
    env: { ...process.env, ...env, SEPOLIA_RPC_URL: env.SEPOLIA_RPC_URL || env.TRIX_SEPOLIA_RPC_URL,
      DEVNET_SCUPH_CONFIG: 'devnet-scuph.json', PORT: '8795', HOST: '127.0.0.1',
      CHECKOUT_ORIGIN: origin, CHECKOUT_DB: database, REQUIRE_ORDER_INTENT: '1',
      ORDER_LIMIT: String(batch * size), MAX_GAS_GWEI: '1', MIN_GAS_RESERVE_ETH: '0.02' },
  })
  worker.on('message', msg => {
    if (msg.rpc === 'request') report.workerHeliusRequests++
    if (msg.rpc === 'rateLimit') report.workerHelius429++
  })
  worker.stderr.on('data', chunk => { report.workerRetries += String(chunk).match(/Order queued:/g)?.length || 0 })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Startup timeout')), 45000)
    worker.once('error', () => { clearTimeout(timer); reject(Error('Worker failed to start')) })
    worker.once('exit', () => { clearTimeout(timer); reject(Error('Worker exited')) })
    worker.stdout.on('data', data => {
      if (String(data).includes('Test checkout port')) { clearTimeout(timer); resolve() }
    })
  })
}
async function stopWorker() {
  if (worker && worker.exitCode === null && worker.signalCode === null) {
    const exit = once(worker, 'exit')
    worker.kill()
    await exit
  }
  worker = null
}
async function openBuyer(entry, wallet) {
  const { pet, recipient } = entry
  const mobile = entry.view === 'mobile'
  const page = await browser.newPage({ serviceWorkers: 'block', isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 800 } })
  const calls = recover ? null : await installTestWallet(page, { wallet, pet, contract, recipient, getRow, origin, lamports })
  if (recover) {
    await page.addInitScript(({ pet, id, recipient, payer }) => {
      localStorage.setItem(`scuph.devnet.deposit-order.v1:${pet}`, JSON.stringify({ pet, id, recipient, payer }))
    }, entry)
  }
  await page.route('**/*', route => [origin, api].includes(new URL(route.request().url()).origin)
    ? route.continue() : route.abort())
  page.on('response', response => {
    if (response.url().startsWith(api) && response.status() === 429) report.checkoutHttp429++
  })
  if (!recover && batch === 2 && pet === start) {
    // Discard one successful acknowledgement. The client must retry the
    // identical approval without asking the wallet for a second signature.
    let firstBody
    entry.approvalPosts = 0
    await page.route(`${api}/api/test-orders/*/payment`, async route => {
      const request = route.request()
      if (request.method() !== 'POST' || request.postDataJSON()?.action !== 'approve') return route.continue()
      entry.approvalPosts++
      if (entry.lostAcknowledgement) {
        entry.sameApprovalRetried = firstBody === request.postData()
        return route.continue()
      }
      firstBody = request.postData()
      const result = await route.fetch()
      if (!result.ok()) return route.fulfill({ response: result })
      entry.lostAcknowledgement = true
      return route.abort()
    })
  }
  await page.goto(`${origin}/?testmint=1&pet=${pet}${mobile ? '&mode=scuph' : ''}`)
  if (!recover) await page.getByPlaceholder('0x...').fill(recipient)
  const pay = page.getByRole('button', { name: /Pay 0\.001 devnet SOL in Phantom/i })
  const tap = button => mobile ? button.tap() : button.click()
  return { page, entry, calls, pay, tap }
}
function snapshot(entry) {
  const row = getRow(entry.id)
  assert.equal(row.payer, entry.payer)
  assert.equal(row.recipient, entry.recipient)
  assert.equal(row.pet, entry.pet)
  assert.equal(row.amount, lamports)
  Object.assign(entry, { state: row.state, deposit: row.deposit, payment: row.paymentSig,
    sweep: row.sweepSig, scuphSig: row.scuphSig, hash: row.hash, nonce: row.nonce })
  return row
}
try {
  const [genesis, network] = await Promise.all([sol.getGenesisHash(), evm.getNetwork()])
  assert.equal(genesis, 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  assert.equal(network.chainId, 11155111n)
  const [paused, signer, eth, latest, pending, fees] = await Promise.all([nft.paused(), nft.attestor(),
    evm.getBalance(sponsor), evm.getTransactionCount(sponsor), evm.getTransactionCount(sponsor, 'pending'), evm.getFeeData()])
  assert.equal(paused, false)
  assert.equal(signer, new Wallet(env.SEPOLIA_ATTESTOR_KEY).address)
  if (recover) {
    stage = 'validate signed recovery'
    db = new DatabaseSync(database, { readOnly: true })
    assert.equal(db.prepare('SELECT count(*) AS count FROM orders').get().count, size * batch)
    for (const entry of report.orders) {
      const original = entry.payment
      const row = snapshot(entry)
      assert.ok(row.paymentRaw && row.paymentSig && row.paymentSig === original)
    }
    report.recoveryStarted = now()
  } else {
    stage = 'balances and availability'
    assert.equal(latest, pending)
    assert.ok(fees.maxFeePerGas && fees.maxFeePerGas <= 1_000_000_000n)
    assert.ok(eth > parseEther('0.02') + 80_000_000n * fees.maxFeePerGas)
    const [balance, rent, available, before] = await Promise.all([sol.getBalance(source.publicKey),
      sol.getMinimumBalanceForRentExemption(0), amount(sourceAta), amount(treasury)])
    assert.ok(available >= DEVNET_SCUPH_AMOUNT * BigInt(size) && balance > size * fundingPerWallet + 1_000_000)
    assert.ok(fundingPerWallet >= lamports + rent + 5000)
    report.treasuryBefore = String(before)
    report.ethBefore = formatEther(eth)
    if (batch === 2) assert.equal(report.treasuryBefore, json('phantom-20-batch-1.json').treasuryAfter)
    for (let i = 0; i < size; i += 5) {
      const slots = await Promise.all(Array.from({ length: 5 }, (_, j) => nft.metadataRecord(start + i + j)))
      assert.ok(slots.every(address => address === ZeroAddress))
    }
  }
  stage = 'local build and checkout'
  closePreview = await checkoutPreview({ api, contract, port: 5195 })
  await startWorker()
  db ||= new DatabaseSync(database, { readOnly: true })
  db.exec('PRAGMA busy_timeout=5000')
  browser = await chromium.launch()
  let wallets = []
  if (!recover) {
    assert.equal(db.prepare('SELECT count(*) AS count FROM orders').get().count, size * (batch - 1))
    wallets = Array.from({ length: size }, () => ({ solana: Keypair.generate(), eth: Wallet.createRandom() }))
    fs.writeFileSync(keys, JSON.stringify(wallets.map(w => ({
      solana: Array.from(w.solana.secretKey), ethereum: w.eth.privateKey,
    }))), { flag: 'wx', mode: 0o600 })
    report.orders = wallets.map(({ solana, eth }, i) => ({ pet: start + i, view: i % 2 ? 'desktop' : 'mobile',
      recipient: eth.address, payer: solana.publicKey.toBase58() }))
    report.state = 'reserving'
    save()
  }
  const buyers = await Promise.all(report.orders.map((entry, i) => openBuyer(entry, wallets[i]?.solana)))
  if (!recover) {
    stage = 'concurrent reservations'
    await Promise.all(buyers.map(async ({ page, calls, entry, pay, tap }) => {
      await tap(page.getByRole('button', { name: /Connect Phantom · reserve/i }))
      await pay.waitFor({ timeout: 45000 })
      entry.id = calls.id
      entry.reservations = calls.reservations
      assert.equal(entry.reservations, 1)
      const row = snapshot(entry)
      assert.ok(row.phantomOnly && row.state === 'awaiting_sol' && !row.paymentSig)
    }))
    stage = 'fund fresh devnet wallets'
    const lifetime = await sol.getLatestBlockhash('finalized')
    const funding = new Transaction({ feePayer: source.publicKey, ...lifetime })
    for (const { solana } of wallets) funding.add(SystemProgram.transfer({
      fromPubkey: source.publicKey, toPubkey: solana.publicKey, lamports: fundingPerWallet,
    }))
    funding.sign(source)
    report.funding = encodeBase58(funding.signature)
    report.state = 'funding'
    save()
    assert.equal(await sol.sendRawTransaction(funding.serialize(), { maxRetries: 2 }), report.funding)
    const funded = await sol.confirmTransaction({ ...lifetime, signature: report.funding,
      abortSignal: AbortSignal.timeout(60000) }, 'confirmed')
    assert.equal(funded.value.err, null)
    stage = 'concurrent approvals'
    report.state = 'approving'
    save()
    const approvals = await Promise.allSettled(buyers.map(async ({ page, entry, pay, calls, tap }) => {
      await tap(pay)
      await page.getByRole('link', { name: /View devnet SOL payment/ }).waitFor({ timeout: 35000 })
      const row = snapshot(entry)
      assert.ok(row.paymentSig && row.paymentRaw === calls.signed)
      entry.approvedAt = now()
      entry.approvals = calls.payments
      assert.equal(entry.approvals, 1)
      save()
    }))
    assert.ok(approvals.every(a => a.status === 'fulfilled'))
    report.state = 'running'
    save()
    if (batch === 2) {
      stage = 'restart and reload'
      assert.ok(report.orders[0].lostAcknowledgement)
      await stopWorker()
      db.close()
      db = new DatabaseSync(database, { readOnly: true })
      for (const { entry, calls } of buyers) {
        const row = snapshot(entry)
        assert.equal(row.paymentRaw, calls.signed)
        entry.stateOnRestart = row.state
        entry.savedApprovalMatched = true
      }
      await startWorker()
      report.workerRestarted = true
      await Promise.all(buyers.map(async ({ page, entry }) => {
        await page.reload()
        await page.getByRole('link', { name: /View devnet SOL payment/ }).waitFor()
        entry.recoveredAfterReload = true
      }))
      save()
    }
  }
  stage = 'browser delivery'
  const results = await Promise.allSettled(buyers.map(async ({ page, pay, calls, entry }) => {
    await page.getByRole('link', { name: /View devnet SOL payment/ }).waitFor()
    assert.equal(await pay.count(), 0)
    await page.getByText(/ERC-721 delivered to your Ethereum address|Operator review needed|Order expired/).waitFor({ timeout: 420000 })
    const row = snapshot(entry)
    assert.equal(row.state, 'confirmed')
    assert.equal(row.payment, row.paymentSig)
    assert.equal(row.simulatedScuph, 45000)
    if (calls) {
      assert.equal(row.paymentRaw, calls.signed)
      assert.equal(calls.reservations, 1)
      assert.equal(calls.ethereum, 0)
      assert.equal(calls.errors.length, 0)
      assert.equal(calls.payments, 1)
      entry.buyerEthereumCalls = calls.ethereum
    }
    assert.equal(await page.getByRole('link', { name: /View devnet SOL payment/ }).getAttribute('href'),
      `https://solscan.io/tx/${row.paymentSig}?cluster=devnet`)
    assert.equal(await page.getByRole('link', { name: /View test \$SCUPH settlement/ }).getAttribute('href'),
      `https://solscan.io/tx/${row.scuphSig}?cluster=devnet`)
    assert.equal(await page.getByRole('link', { name: /View Sepolia transaction/ }).getAttribute('href'),
      `https://sepolia.etherscan.io/tx/${row.hash}`)
    entry.deliveredAt ||= now()
    entry.latencyMs = Date.parse(entry.deliveredAt) - Date.parse(entry.approvedAt)
    save()
  }))
  assert.ok(results.every(r => r.status === 'fulfilled'))
  stage = 'totals and uniqueness'
  await stopWorker()
  if (batch === 2) {
    assert.equal(report.orders[0].approvalPosts, 2)
    assert.equal(report.orders[0].sameApprovalRetried, true)
  }
  const rows = db.prepare('SELECT * FROM orders').all()
  assert.equal(rows.length, batch * size)
  assert.ok(rows.every(r => r.state === 'confirmed'))
  for (const field of ['id','pet','recipient','payer','deposit','payment','sweepSig','scuphSig','hash','nonce']) {
    assert.ok(rows.every(r => r[field] != null))
    assert.equal(new Set(rows.map(r => r[field])).size, rows.length)
  }
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  report.treasuryAfter = String(await amount(treasury))
  report.treasuryDelta = String(BigInt(report.treasuryAfter) - BigInt(report.treasuryBefore))
  assert.equal(BigInt(report.treasuryDelta), DEVNET_SCUPH_AMOUNT * BigInt(size))
  report.ethAfter = formatEther(await evm.getBalance(sponsor))
  report.state = 'delivered'
  delete report.stoppedAt
} catch (error) {
  report.state = 'stopped'
  report.stoppedAt = stage
  console.error('Stopped:', stage, error.code || error.name, error.stack?.match(/phantom-20\.mjs:\d+/)?.[0])
  process.exitCode = 1
} finally {
  await stopWorker()
  if (db?.isOpen) {
    for (const entry of report.orders) if (entry.id && getRow(entry.id)) snapshot(entry)
    db.close()
  }
  report.finishedAt = now()
  save()
  await browser?.close()
  await closePreview?.()
  evm.destroy()
  console.log(JSON.stringify({ batch, state: report.state, confirmed: report.orders.filter(e => e.state === 'confirmed').length,
    signed: report.orders.filter(e => e.payment).length, treasuryDelta: report.treasuryDelta,
    workerHeliusRequests: report.workerHeliusRequests, workerHelius429: report.workerHelius429,
    checkoutHttp429: report.checkoutHttp429, workerRetries: report.workerRetries }))
}
// The web3 confirmation subscription can otherwise keep an idle socket open.
process.exit(process.exitCode || 0)
