import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Keypair, Transaction } from '@solana/web3.js'
import { TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { advanceOrder, matchDeposit, openOrder, orderStore, publicOrder } from './depositOrders.mjs'
import { phantomTransfer } from './phantomTransfer.mjs'
import { paymentRequest, watchPayment } from './phantomPayment.mjs'
import { matchesScuphCredit, verifySettlement } from './checkoutReceipts.mjs'

const key = () => Keypair.generate().publicKey.toBase58()
async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'scuph-pay-'))
  const file = join(dir, 'orders.sqlite')
  let db = orderStore(file)
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }) })
  const wallet = Keypair.generate()
  const request = { id: randomUUID(), pet: 52, payer: wallet.publicKey.toBase58(),
    recipient: '0x1111111111111111111111111111111111111111' }
  const sol = {
    getSignaturesForAddress: async () => [],
    getLatestBlockhash: async () => ({ blockhash: key(), lastValidBlockHeight: 100 }),
    getBlockHeight: async () => 99,
    getSignatureStatuses: async () => ({ value: [null] }),
  }
  const rails = { seed: Buffer.alloc(32, 5), limit: 10, lamports: 1000000,
    quote: async () => ({ data: '0x01', fee: 100n, balance: 100000n }),
    payment: row => watchPayment(sol, row) }
  const order = await openOrder(db, rails, request)
  const read = () => db.prepare('SELECT * FROM orders WHERE id=?').get(order.id)
  const send = (body, now) => paymentRequest(db, sol, order.id, body, now)
  const approval = (blockhash, changes) => {
    const tx = phantomTransfer({ ...order, ...changes }, blockhash)
    tx.sign(wallet)
    return { action: 'approve', blockhash, signature: tx.signature.toString('hex') }
  }
  return { order, sol, read, send, approval, tick: now => advanceOrder(db, rails, read(), now),
    restart: () => { db.close(); db = orderStore(file) } }
}

test('the reservation payer must be the actual source and signer of the finalized SOL transfer', () => {
  const row = { payer: key(), deposit: key(), paymentSig: 'expected', amount: 1000000, created: 100000, expires: 200000 }
  const tx = { blockTime: 101, meta: { err: null, preBalances: [0], postBalances: [row.amount] },
    transaction: { signatures: ['expected'], message: { accountKeys: [{ pubkey: row.deposit }, { pubkey: row.payer, signer: true }],
      instructions: [{ programId: '11111111111111111111111111111111',
        parsed: { type: 'transfer', info: { source: row.payer, destination: row.deposit, lamports: row.amount } } }] } } }
  assert.ok(matchDeposit(tx, row))
  for (const mutate of [
    t => { t.transaction.message.instructions[0].parsed.info.source = key() },
    t => { t.transaction.message.accountKeys[1].signer = false },
    t => { t.transaction.signatures[0] = 'wrong signature' },
  ]) {
    const copy = structuredClone(tx)
    mutate(copy)
    assert.equal(matchDeposit(copy, row), false)
  }
})

test('zero idle RPC; changed amount, payee, blockhash, signature and expired approvals fail before broadcast', async t => {
  const { tick, sol, read, send, approval, order } = await setup(t)
  let lookups = 0
  sol.getSignaturesForAddress = async () => { lookups++; return [] }
  await tick()
  assert.equal(lookups, 0)
  const { blockhash } = await send({ action: 'prepare' })
  const exact = approval(blockhash)
  for (const item of [
    approval(blockhash, { lamports: order.lamports + 1 }),
    approval(blockhash, { deposit: key() }),
    { ...exact, blockhash: key() },
    { ...exact, signature: '00'.repeat(64) },
  ]) await assert.rejects(send(item))
  await assert.rejects(send(exact, read().paymentIssued + 30000), /expired/)
  await assert.rejects(send({ action: 'prepare' }, order.expires - 80000), /window closed/)
  assert.equal(read().paymentRaw, null)
  assert.equal(read().paymentSig, null)
  assert.throws(() => phantomTransfer({ ...order, solanaNetwork: 'mainnet-beta' }, blockhash))
})

test('simultaneous approvals, two disk reopens and a lost RPC acknowledgement reuse one payment', async t => {
  const { tick, sol, read, send, approval, restart } = await setup(t)
  const offers = await Promise.all(Array.from({ length: 5 }, () => send({ action: 'prepare' })))
  assert.equal(new Set(offers.map(o => o.blockhash)).size, 1)
  const accept = approval(offers[0].blockhash)
  const responses = await Promise.all(Array.from({ length: 10 }, () => send(accept)))
  assert.ok(responses.every(r => r.order.paymentSig === read().paymentSig && !r.order.paymentRaw))
  const raw = read().paymentRaw
  assert.ok(Transaction.from(Buffer.from(raw, 'base64')).verifySignatures())
  assert.equal(publicOrder(read()).paymentRaw, undefined)
  restart()
  let sends = 0
  sol.sendRawTransaction = async bytes => {
    assert.equal(bytes.toString('base64'), raw)
    if (++sends === 1) throw Error('lost response')
    return read().paymentSig
  }
  await assert.rejects(tick(), /lost response/)
  restart()
  assert.equal((await send({ action: 'prepare' })).blockhash, undefined)
  await tick()
  assert.equal(sends, 2)
  sol.getSignatureStatuses = async () => ({ value: [{ confirmationStatus: 'confirmed', err: null }] })
  await tick()
  assert.equal(read().state, 'awaiting_sol')
  sol.getSignatureStatuses = async () => ({ value: [{ confirmationStatus: 'finalized', err: null }] })
  sol.getParsedTransaction = async () => null
  await assert.rejects(tick(), /temporarily unavailable/)
  assert.equal(read().payment, null)
  sol.getSignatureStatuses = async () => ({ value: [null] })
  sol.getBlockHeight = async () => 101
  await tick()
  assert.equal(read().state, 'needs_review')
  assert.equal(read().paymentRaw, raw)
  assert.equal(sends, 2)
})

test('an external payment or uncertain prior transfer blocks another Phantom approval', async t => {
  const { send, sol, read } = await setup(t)
  sol.getSignaturesForAddress = async () => [{ signature: 'already-paid' }]
  const offer = await send({ action: 'prepare' })
  assert.equal(offer.blockhash, undefined)
  assert.equal(read().state, 'needs_review')
})

test('delivery requires the exact finalized per-transaction SPL treasury delta, source, mint, signature and memo', async () => {
  const fixture = { mint: key(), sourceTokenAccount: key(), treasuryTokenAccount: key() }
  const row = { id: randomUUID(), scuphSig: 'original' }
  const balance = amount => ({ accountIndex: 1, mint: fixture.mint, uiTokenAmount: { amount, decimals: 6 } })
  const tx = { meta: { err: null, preTokenBalances: [balance('100')], postTokenBalances: [balance('45000000100')] },
    transaction: { signatures: [row.scuphSig], message: {
      accountKeys: [{ pubkey: fixture.sourceTokenAccount }, { pubkey: fixture.treasuryTokenAccount }],
      instructions: [
        { programId: TOKEN_PROGRAM_ID, parsed: { type: 'transferChecked', info: { mint: fixture.mint,
          source: fixture.sourceTokenAccount, destination: fixture.treasuryTokenAccount,
          tokenAmount: { amount: '45000000000', decimals: 6 } } } },
        { programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', parsed: `scuph:settlement:${row.id}` },
      ],
    } } }
  const scuph = { settlement: async () => 'finalized' }
  assert.ok(matchesScuphCredit(tx, row, fixture))
  await assert.rejects(verifySettlement(scuph, { getParsedTransaction: async () => null }, row, fixture), /temporarily/)
  for (const mutate of [
    t => { t.meta.postTokenBalances[0].uiTokenAmount.amount = '45000000099' },
    t => { t.meta.postTokenBalances[0].uiTokenAmount.amount = '45000000101' },
    t => { t.meta.preTokenBalances = [] },
    t => { t.meta.err = 'failed' },
    t => { t.transaction.signatures[0] = 'wrong' },
    t => { t.transaction.message.instructions[0].parsed.info.source = key() },
    t => { t.transaction.message.instructions[0].parsed.info.mint = key() },
    t => { t.transaction.message.instructions[0].parsed.info.destination = key() },
    t => { t.transaction.message.instructions[1].parsed = 'other order' },
  ]) {
    const copy = structuredClone(tx)
    copy.transaction.message.instructions[0].programId = TOKEN_PROGRAM_ID
    mutate(copy)
    const sol = { getParsedTransaction: async () => copy }
    assert.equal(await verifySettlement(scuph, sol, row, fixture), 'needs_review')
  }
})
