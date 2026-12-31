import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createPrivateKey, sign } from 'node:crypto'
import { chromium } from 'playwright'
import { openOrder, orderStore, publicOrder } from '../mint/depositOrders.mjs'
import { verifyOrderAuthorization } from '../mint/orderAuthorization.mjs'

// Real client + authorization/SQLite; chain execution simulated. Zero RPC usage.
const requireMint = createRequire(new URL('../mint/package.json', import.meta.url))
const { Keypair } = requireMint('@solana/web3.js')
const wallet = Keypair.generate()
const payer = wallet.publicKey.toBase58()
const privateKey = createPrivateKey({ format: 'der', type: 'pkcs8',
  key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(wallet.secretKey.slice(0, 32))]) })
const contract = '0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591'
const recipient = '0x1111111111111111111111111111111111111111'
const db = orderStore(':memory:')
const rails = { seed: Buffer.alloc(32, 8), limit: 2, lamports: 1000000,
  verifyIntent: (request, now) => verifyOrderAuthorization({ verifyingContract: contract }, request, now),
  quote: async () => ({ data: '0x', fee: 1n, balance: 100n }) }
let accepted
const api = http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', 'http://127.0.0.1:5193')
  res.setHeader('access-control-allow-headers', 'content-type')
  res.setHeader('access-control-allow-methods', 'POST,GET,OPTIONS')
  res.setHeader('content-type', 'application/json')
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }
    if (req.method === 'POST' && req.url === '/api/test-orders') {
      let body = ''
      for await (const chunk of req) body += chunk
      accepted = await openOrder(db, rails, JSON.parse(body))
      res.end(JSON.stringify(accepted)); return
    }
    const row = db.prepare('SELECT * FROM orders WHERE id=?').get(req.url.split('/').at(-1))
    if (!row) { res.writeHead(404); res.end('{}'); return }
    res.end(JSON.stringify(publicOrder(row)))
  } catch (error) { res.writeHead(409); res.end(JSON.stringify({ error: error.message })) }
})
let vite, browser
try {
  api.listen(8793, '127.0.0.1')
  await once(api, 'listening')
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5193', '--strictPort'], {
    env: { ...process.env, VITE_TEST_CHECKOUT_URL: 'http://127.0.0.1:8793', VITE_CHECKOUT_INTENT_CONTRACT: contract },
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Vite startup timed out')), 30000)
    vite.on('error', reject)
    vite.on('exit', code => { clearTimeout(timer); reject(Error(`Vite exited ${code}`)) })
    let output = ''
    vite.stdout.on('data', data => {
      output += String(data)
      const plain = output.replace(/\u001b\[[0-9;]*m/g, '')
      if (plain.includes('http://127.0.0.1:5193')) { clearTimeout(timer); resolve() }
    })
  })
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.exposeFunction('signReservation', bytes => Array.from(sign(null, Buffer.from(bytes), privateKey)))
  await page.addInitScript(({ payer }) => {
    window.evmCalls = []
    window.ethereum = { request: async ({ method }) => { window.evmCalls.push(method); throw Error('Ethereum must not be called') } }
    window.phantom = { solana: {
      connect: async () => ({ publicKey: { toString: () => payer } }),
      signMessage: async bytes => ({ signature: Uint8Array.from(await window.signReservation(Array.from(bytes))) }),
    } }
  }, { payer })
  await page.goto('http://127.0.0.1:5193/?testmint=1&pet=25')
  await page.getByPlaceholder('0x...').fill(recipient)
  await page.getByRole('button', { name: 'Connect Phantom · get Solana payment address' }).click()
  await page.getByText('Waiting for finalized devnet SOL', { exact: true }).waitFor()
  assert.equal(accepted.recipient, recipient)
  assert.equal(db.prepare('SELECT payer FROM orders WHERE id=?').get(accepted.id).payer, payer)
  assert.deepEqual(await page.evaluate(() => window.evmCalls), [])
  assert.ok(await page.getByText(accepted.deposit, { exact: true }).isVisible())
  await page.reload()
  await page.getByText('Waiting for finalized devnet SOL', { exact: true }).waitFor()
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 1)
  // Simulate delivery response only; no claim of on-chain execution in this test.
  db.prepare("UPDATE orders SET state='confirmed', hash=? WHERE id=?").run('0x' + 'a'.repeat(64), accepted.id)
  await page.getByText('Inscription confirmed on Sepolia · delivered to your ETH wallet', { exact: true }).waitFor({ timeout: 15000 })
  assert.deepEqual(errors, [])
  console.log('PASS: Phantom Solana reservation -> verified API -> persisted order -> reload -> simulated delivery UI; zero Ethereum wallet calls, zero RPC')
} finally {
  await browser?.close()
  if (vite && vite.exitCode === null) { const exit = once(vite, 'exit'); vite.kill(); await exit }
  await new Promise(resolve => api.close(resolve))
  db.close()
}
