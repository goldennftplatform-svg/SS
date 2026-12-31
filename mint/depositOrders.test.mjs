import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { advanceOrder, depositWallet, matchDeposit, openOrder, orderStore } from './depositOrders.mjs'

test('one bare devnet deposit resumes through sweep, simulated SCUPH and one inscription', async () => {
  const db = orderStore(':memory:')
  const request = { id: randomUUID(), pet: 1, recipient: '0x1111111111111111111111111111111111111111' }
  let signing = 0
  let submitted = 0
  const get = () => db.prepare('SELECT * FROM orders WHERE id=?').get(request.id)
  const rails = {
    seed: Buffer.alloc(32, 1), limit: 5, lamports: 1000000,
    quote: async () => ({ fee: 100n, balance: 150n, data: '0x01' }),
    payment: async () => ({ signature: 'test payment' }),
    prepareSweep: async () => ({ raw: 'same sweep', signature: 'test sweep', height: 10 }),
    sweep: async () => 'finalized',
    prepareSettlement: async () => ({ raw: 'saved SPL bytes', signature: 'test SCUPH settlement', height: 20 }),
    settlement: async row => { assert.equal(row.scuphRaw, 'saved SPL bytes'); return 'finalized' },
    sign: async () => { signing++; return { nonce: 0, raw: 'signed once', hash: 'test hash' } },
    submitOrRecover: async row => { assert.equal(row.raw, 'signed once'); return submitted++ ? { status: 1 } : null },
  }
  try {
    const order = await openOrder(db, rails, request)
    assert.deepEqual(await openOrder(db, rails, request), order)
    assert.equal(depositWallet(rails.seed, request.id).publicKey.toBase58(), order.deposit)
    await assert.rejects(openOrder(db, rails, { ...request, id: randomUUID(), pet: 2 }), /refill/)
    const row = get()
    const tx = { blockTime: Math.floor(row.created / 1000), meta: { err: null, preBalances: [0], postBalances: [row.amount] },
      transaction: { message: { accountKeys: [{ pubkey: row.deposit }], instructions: [{ programId: '11111111111111111111111111111111',
        parsed: { type: 'transfer', info: { destination: row.deposit, lamports: row.amount } } }] } } }
    assert.ok(matchDeposit(tx, row))
    assert.equal(matchDeposit(tx, { ...row, amount: 2 }), false)
    assert.equal(matchDeposit(tx, { ...row, expires: row.created - 2000 }), false)
    for (const state of ['deposited','sweeping','settling','settled','submitted','submitted','confirmed']) {
      await advanceOrder(db, rails, get())
      assert.equal(get().state, state)
    }
    assert.equal(signing, 1)
    assert.equal(get().simulatedScuph, 45000)
    assert.equal(get().scuphSig, 'test SCUPH settlement')
  } finally { db.close() }
})
