import assert from 'node:assert/strict'
import { createPrivateKey, sign } from 'node:crypto'
import { createRequire } from 'node:module'
import { rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import { solanaCheckoutMessage } from '../src/game/solanaCheckoutIntent.js'
import { phantomTransfer } from '../mint/phantomTransfer.mjs'
import { publicOrder } from '../mint/depositOrders.mjs'

const requireMint = createRequire(new URL('../mint/package.json', import.meta.url))
const { SystemInstruction, Transaction } = requireMint('@solana/web3.js')

// Exercise the minified checkout bundle. No private key or RPC credentials in Vite.
export async function checkoutPreview({ contract, api, port }) {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const outDir = fileURLToPath(new URL(`../dist/checkout-test-${port}`, import.meta.url))
  const config = { root, logLevel: 'error', build: { outDir, emptyOutDir: true } }
  await build({ ...config, define: {
    'import.meta.env.VITE_TEST_CHECKOUT_URL': JSON.stringify(api),
    'import.meta.env.VITE_CHECKOUT_INTENT_CONTRACT': JSON.stringify(contract),
  } })
  const server = await preview({ ...config, preview: { host: '127.0.0.1', port, strictPort: true } })
  return async () => {
    await server.close()
    await rm(outDir, { recursive: true, force: true })
  }
}

// A test signer, not the Phantom extension. It can sign only one exact
// reservation and the corresponding single devnet transfer read from SQLite.
export async function installTestWallet(page, { wallet, pet, contract, recipient, getRow, origin, lamports }) {
  const payer = wallet.publicKey.toBase58()
  const key = createPrivateKey({ format: 'der', type: 'pkcs8',
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(wallet.secretKey.slice(0, 32))]) })
  const calls = { reservations: 0, payments: 0, ethereum: 0, errors: [] }
  page.on('pageerror', error => calls.errors.push(error.message))
  await page.exposeFunction('unexpectedEth', () => { calls.ethereum++ })
  await page.exposeFunction('testReserve', bytes => {
    assert.equal(new URL(page.url()).origin, origin)
    assert.equal(++calls.reservations, 1)
    const message = Buffer.from(bytes).toString()
    const id = /^Order: ([0-9a-f-]{36})$/m.exec(message)?.[1]
    const intentExpires = Number(/^Expires \(Unix milliseconds\): (\d+)$/m.exec(message)?.[1])
    assert.ok(id && intentExpires > Date.now() && intentExpires <= Date.now() + 600000)
    assert.equal(message, solanaCheckoutMessage({ id, pet, recipient, payer, intentExpires }, contract))
    calls.id = id
    return Array.from(sign(null, Buffer.from(message), key))
  })
  await page.exposeFunction('testApprove', bytes => {
    assert.equal(new URL(page.url()).origin, origin)
    assert.equal(++calls.payments, 1)
    const row = getRow(calls.id)
    assert.equal(row.pet, pet)
    assert.equal(row.payer, payer)
    assert.equal(row.recipient.toLowerCase(), recipient.toLowerCase())
    assert.equal(row.amount, lamports)
    assert.equal(row.state, 'awaiting_sol')
    assert.equal(row.paymentSig, null)
    const tx = Transaction.from(Buffer.from(bytes))
    assert.deepEqual(tx.serializeMessage(), phantomTransfer(publicOrder(row), row.paymentBlockhash).serializeMessage())
    assert.equal(tx.instructions.length, 1)
    const transfer = SystemInstruction.decodeTransfer(tx.instructions[0])
    assert.equal(transfer.fromPubkey.toBase58(), payer)
    assert.equal(transfer.toPubkey.toBase58(), row.deposit)
    assert.equal(transfer.lamports, BigInt(lamports))
    tx.sign(wallet)
    calls.signed = tx.serialize().toString('base64')
    return Array.from(tx.signature)
  })
  await page.addInitScript(({ payer }) => {
    window.ethereum = { request: async () => { await window.unexpectedEth(); throw Error('Unexpected Ethereum request') } }
    window.phantom = { solana: {
      connect: async () => ({ publicKey: { toString: () => window.testAccount || payer } }),
      signMessage: async bytes => ({ signature: Uint8Array.from(await window.testReserve(Array.from(bytes))) }),
      signTransaction: async tx => {
        if (window.rejectPayment) throw Object.assign(Error('Rejected'), { code: 4001 })
        const bytes = tx.serialize({ requireAllSignatures: false, verifySignatures: false })
        return { signature: Uint8Array.from(await window.testApprove(Array.from(bytes))) }
      },
    } }
  }, { payer })
  return calls
}
