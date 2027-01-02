import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { checkoutHttp } from '../mint/checkoutHttp.mjs'
import { advanceOrder, orderStore } from '../mint/depositOrders.mjs'
import { verifyOrderAuthorization } from '../mint/orderAuthorization.mjs'
import { watchPayment } from '../mint/phantomPayment.mjs'
import { recordIntent } from '../mint/record.mjs'
import { matchesDelivery } from '../mint/checkoutReceipts.mjs'
import { checkoutPreview, installTestWallet } from './phantomDriver.mjs'

// Ten concurrent browser buyers. Real signatures, HTTP, SQLite and in-memory
// Solidity execution. Solana execution is simulated; no remote RPC calls.
process.env.HARDHAT_CONFIG = fileURLToPath(new URL('../mint/hardhat.config.cjs', import.meta.url))
const { localCollection } = await import('../mint/localCollection.mjs')
const { nft, attestor, contract } = await localCollection()
const requireMint = createRequire(new URL('../mint/package.json', import.meta.url))
const { Keypair, Transaction } = requireMint('@solana/web3.js')
const { encodeBase58, Wallet } = requireMint('ethers')
const db = orderStore(':memory:')
const getRow = id => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
const origin = 'http://127.0.0.1:5193'
const blockhash = Keypair.generate().publicKey.toBase58()
const receipts = new Map(), payments = new Set(), settlements = new Set()
const sol = {
  getSignaturesForAddress: async () => [],
  getLatestBlockhash: async () => ({ blockhash, lastValidBlockHeight: 100 }),
  getSignatureStatuses: async ([sig]) => ({ value: [payments.has(sig) ? { confirmationStatus: 'finalized', err: null } : null] }),
  getBlockHeight: async () => 10,
  sendRawTransaction: async raw => {
    const tx = Transaction.from(raw)
    assert.ok(tx.verifySignatures())
    const sig = encodeBase58(tx.signature)
    assert.ok(!payments.has(sig))
    payments.add(sig)
    return sig
  },
  getParsedTransaction: async sig => {
    const row = db.prepare('SELECT * FROM orders WHERE paymentSig=?').get(sig)
    return { blockTime: Math.floor(Date.now() / 1000), meta: { err: null, preBalances: [0], postBalances: [row.amount] },
      transaction: { signatures: [sig], message: { accountKeys: [{ pubkey: row.deposit }, { pubkey: row.payer, signer: true }],
        instructions: [{ programId: '11111111111111111111111111111111',
          parsed: { type: 'transfer', info: { destination: row.deposit, source: row.payer, lamports: row.amount } } }] } } }
  },
}
const rails = {
  seed: Buffer.alloc(32, 8), limit: 10, lamports: 1000000,
  verifyIntent: (request, now) => verifyOrderAuthorization({ verifyingContract: contract }, request, now),
  async quote(pet, recipient, id) {
    const intent = recordIntent({ chainId: 31337, contract, orderId: id, recipient, tokenId: pet, nonce: pet })
    const sig = await attestor.signTypedData(intent.domain, intent.types, intent.message)
    const data = nft.interface.encodeFunctionData('deliver', [...intent.args, sig])
    return { data, fee: 1n, balance: 100n }
  },
  payment: row => watchPayment(sol, row),
  prepareSweep: async row => ({ raw: 'simulated', signature: `sweep:${row.id}`, height: 100 }),
  sweep: async () => 'finalized',
  prepareSettlement: async row => ({ raw: 'simulated', signature: `settlement:${row.id}`, height: 100 }),
  settlement: async row => { assert.ok(!settlements.has(row.id)); settlements.add(row.id); return 'finalized' },
  sign: async row => {
    assert.equal(row.simulatedScuph, 45000)
    assert.ok(settlements.has(row.id))
    const tx = await nft.runner.sendTransaction({ to: contract, data: row.data })
    receipts.set(tx.hash, await tx.wait())
    return { nonce: tx.nonce, raw: 'local Hardhat', hash: tx.hash }
  },
  submitOrRecover: async row => {
    const receipt = receipts.get(row.hash)
    assert.ok(matchesDelivery(receipt, row, contract))
    assert.ok(!matchesDelivery(receipt, { ...row, id: 'wrong-order' }, contract))
    return receipt
  },
}

const api = checkoutHttp({ db, rails, sol, origin })
let stop, browser
try {
  api.listen(8793, '127.0.0.1')
  await once(api, 'listening')
  stop = await checkoutPreview({ api: 'http://127.0.0.1:8793', contract, port: 5193 })
  browser = await chromium.launch()
  const buyers = await Promise.all(Array.from({ length: 10 }, async (_, index) => {
    const pet = 25 + index, recipient = Wallet.createRandom().address, wallet = Keypair.generate()
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: index % 2
      ? { width: 1366, height: 800 } : { width: 390, height: 844 } })
    page.setDefaultTimeout(15000)
    const calls = await installTestWallet(page, { wallet, pet, contract, recipient, getRow, origin, lamports: rails.lamports })
    await page.goto(`${origin}/?testmint=1&pet=${pet}${index % 2 ? '&mode=scuph' : ''}`)
    await page.getByPlaceholder('0x...').fill(recipient)
    return { page, calls, recipient, pet, pay: page.getByRole('button', { name: /Pay 0\.001 devnet SOL in Phantom/i }) }
  }))
  await Promise.all(buyers.map(async ({ page, pay }) => {
    await page.getByRole('button', { name: /Connect Phantom · reserve/i }).click()
    await pay.waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  }))
  const first = buyers[0]
  await first.page.reload()
  await first.pay.waitFor()
  await first.page.evaluate(() => { window.testAccount = 'other' })
  await first.pay.click()
  await first.page.getByText(/Select the Phantom account/).waitFor()
  await first.page.evaluate(() => { window.testAccount = ''; window.rejectPayment = true })
  await first.pay.click()
  await first.page.getByText(/Payment cancelled in Phantom/).waitFor()
  assert.equal(getRow(first.calls.id).paymentSig, null)
  await first.page.evaluate(() => { window.rejectPayment = false })
  let lostResponse = false
  await first.page.route('**/payment', async route => {
    if (route.request().postDataJSON()?.action === 'approve' && !lostResponse) {
      const result = await route.fetch()
      assert.equal(result.status(), 200)
      lostResponse = true
      return route.abort()
    }
    return route.continue()
  })
  await Promise.all(buyers.map(async ({ page, pay, calls }) => {
    await pay.click()
    try { await page.getByText('Waiting for finalized devnet SOL', { exact: true }).waitFor() }
    catch (error) { console.error(await page.locator('.mint-status').innerText(), calls.errors); throw error }
    assert.equal(getRow(calls.id).paymentRaw, calls.signed)
    assert.equal(await pay.count(), 0)
  }))
  assert.ok(lostResponse)
  assert.equal(payments.size, 0)
  // After the wallet has signed, a status outage must not start a new order.
  const statusUrl = `http://127.0.0.1:8793/api/test-orders/${first.calls.id}`
  await first.page.route(statusUrl, route => route.abort())
  await first.page.reload()
  await first.page.getByText(/Order status unavailable/).waitFor()
  assert.equal(await first.pay.count(), 0)
  await first.page.unroute(statusUrl)
  await first.page.getByRole('button', { name: /Recover reservation/i }).click()
  await first.page.getByText('Waiting for finalized devnet SOL', { exact: true }).waitFor()
  assert.equal(await first.pay.count(), 0)
  for (let round = 0; round < 8; round++) {
    for (const { calls } of buyers) await advanceOrder(db, rails, getRow(calls.id))
  }
  assert.equal(payments.size, 10)
  assert.equal(settlements.size, 10)
  assert.equal(receipts.size, 10)
  assert.equal(db.prepare("SELECT count(*) AS n FROM orders WHERE state='confirmed'").get().n, 10)
  await Promise.all(buyers.map(async ({ page, calls, recipient, pet }) => {
    await page.getByText(/ERC-721 delivered to your Ethereum address/).waitFor()
    assert.equal(await nft.ownerOf(pet), recipient)
    assert.equal(calls.reservations, 1)
    assert.equal(calls.payments, 1)
    assert.equal(calls.ethereum, 0)
    assert.deepEqual(calls.errors, [])
  }))
  console.log('PASS: 10 concurrent desktop/mobile-sized checkouts, account change, rejection, lost acknowledgement, reload, 10 local ERC-721 deliveries. Simulated Phantom + Solana; zero external RPC.')
} finally {
  await browser?.close()
  await stop?.()
  await new Promise(resolve => api.close(resolve))
  db.close()
}
