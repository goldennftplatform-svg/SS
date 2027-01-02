import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { advanceOrder, depositWallet, drawCompanion, matchDeposit, openOrder, orderStore } from './depositOrders.mjs'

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

test('a draw never repeats excluded, reserved or minted companions', async () => {
  const db = orderStore(':memory:')
  try {
    const minted = new Set([5, 6, 7, 8, 9, 10, 11, 12])
    const rails = { available: async pet => !minted.has(pet) }
    // Reserve #3 with a live order; expired orders must not block a draw.
    await openOrder(db, { available: async () => true, seed: Buffer.alloc(32, 2), limit: 5, lamports: 1000000,
      quote: async () => ({ fee: 10n, balance: 20n, data: '0x01' }) },
      { id: randomUUID(), pet: 3, recipient: '0x1111111111111111111111111111111111111111' })
    const excluded = [1, 2, 4]
    for (let i = 0; i < 25; i++) {
      const { pet } = await drawCompanion(db, rails, excluded)
      assert.ok(!excluded.includes(pet), `excluded ${pet} returned`)
      assert.ok(pet !== 3, 'reserved companion returned')
      assert.ok(!minted.has(pet), `minted ${pet} returned`)
      assert.ok(pet >= 1 && pet <= 2222)
    }
  } finally { db.close() }
})

test('a draw rechecks the database after async availability reads', async () => {
  const db = orderStore(':memory:')
  try {
    // Leave exactly one candidate so the availability read must see it.
    const filler = db.prepare("INSERT INTO orders (id,pet,recipient,deposit,amount,created,expires,state,reserved,data) VALUES (?,?,?,?,?,?,?,'awaiting_sol',?,?)")
    for (let pet = 1; pet <= 2222; pet++) if (pet !== 13) filler.run(`block-${pet}`, pet,
      '0x1111111111111111111111111111111111111111', `d-${pet}`, 1, 1, 2, '0', '0x00')
    let raced = false
    const rails = { available: async pet => {
      assert.equal(pet, 13)
      // A concurrent checkout reserves #13 while this read is in flight.
      await openOrder(db, { available: async () => true, seed: Buffer.alloc(32, 3), limit: 3000, lamports: 1000000,
        quote: async () => ({ fee: 10n, balance: 20n, data: '0x01' }) },
        { id: randomUUID(), pet: 13, recipient: '0x1111111111111111111111111111111111111111' })
      raced = true
      return true
    } }
    // Without the post-read recheck this would hand out #13.
    await assert.rejects(drawCompanion(db, rails, []), /No other companion found/)
    assert.ok(raced, 'the availability read must run')
  } finally { db.close() }
})

test('a draw fails safely when every candidate is unavailable', async () => {
  const db = orderStore(':memory:')
  try {
    await assert.rejects(drawCompanion(db, { available: async () => false }, []),
      /No other companion found/)
    await assert.rejects(drawCompanion(db, {}, []), /shuffle unavailable/)
    await assert.rejects(drawCompanion(db, { available: async () => true }, [0]), /Invalid companion exclusions/)
    await assert.rejects(drawCompanion(db, { available: async () => true }, [2223]), /Invalid companion exclusions/)
    await assert.rejects(drawCompanion(db, { available: async () => true }, [1.5]), /Invalid companion exclusions/)
    await assert.rejects(drawCompanion(db, { available: async () => true }, new Array(65).fill(1)),
      /Invalid companion exclusions/)
    await assert.rejects(drawCompanion(db, { available: async () => true }, '1'), /Invalid companion exclusions/)
  } finally { db.close() }
})
