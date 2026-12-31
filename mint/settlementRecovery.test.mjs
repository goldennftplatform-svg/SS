import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { AccountLayout, TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { scuphRail } from './devnetScuph.mjs'
import { advanceOrder, openOrder, orderStore, publicOrder } from './depositOrders.mjs'

test('saved settlement survives process reopen and timeout without preparing a second transfer', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'scuph-recovery-'))
  const file = join(dir, 'orders.sqlite')
  let db = orderStore(file)
  const id = randomUUID()
  const get = () => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
  let prepared = 0, broadcasts = 0
  const rails = {
    seed: Buffer.alloc(32, 2), limit: 10, lamports: 1000000,
    quote: async () => ({ data: '0x01', fee: 100n, balance: 1000n }),
    payment: async () => ({ signature: 'deposit' }),
    prepareSweep: async () => ({ raw: 'sweep', signature: 'sweepSig', height: 10 }),
    sweep: async () => 'finalized',
    prepareSettlement: async () => {
      prepared++
      return { raw: 'original signed SPL bytes', signature: 'original signature', height: 20 }
    },
    settlement: async row => {
      assert.equal(row.scuphRaw, 'original signed SPL bytes')
      assert.equal(get().scuphSig, 'original signature')
      assert.equal(get().state, 'settling')
      if (++broadcasts === 1) throw Error('RPC timeout after accepting transaction')
      return 'finalized'
    },
  }
  try {
    await openOrder(db, rails, { id, pet: 100, recipient: '0x1111111111111111111111111111111111111111' })
    for (let i = 0; i < 3; i++) await advanceOrder(db, rails, get())
    assert.equal(get().state, 'settling')
    assert.equal(broadcasts, 0, 'preparation must not broadcast')
    assert.equal(get().simulatedScuph, null)
    assert.equal(publicOrder(get()).scuphRaw, undefined, 'signed bytes stay private')
    db.close()
    db = orderStore(file)
    await assert.rejects(advanceOrder(db, rails, get()), /timeout/)
    assert.equal(get().state, 'settling')
    db.close()
    db = orderStore(file)
    await advanceOrder(db, rails, get())
    assert.equal(get().state, 'settled')
    assert.equal(get().simulatedScuph, 45000)
    assert.equal(prepared, 1)
    assert.equal(broadcasts, 2)
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }) }
})

function fixture(connection) {
  return scuphRail({ source: Keypair.generate(), mint: Keypair.generate().publicKey.toBase58(),
    treasuryTokenAccount: Keypair.generate().publicKey.toBase58(), connection })
}
const row = { scuphRaw: Buffer.from('identical signed transaction').toString('base64'),
  scuphSig: 'saved signature', scuphHeight: 100 }

test('equal-value orders in the same blockhash window produce distinct signed transactions without broadcasting', async () => {
  const source = Keypair.generate(), mint = Keypair.generate().publicKey
  const data = Buffer.alloc(AccountLayout.span)
  AccountLayout.encode({
    mint, owner: source.publicKey, amount: 90000000000n,
    delegateOption: 0, delegate: PublicKey.default, state: 1,
    isNativeOption: 0, isNative: 0n, delegatedAmount: 0n,
    closeAuthorityOption: 0, closeAuthority: PublicKey.default,
  }, data)
  const connection = {
    getAccountInfo: async () => ({ owner: TOKEN_PROGRAM_ID, data }),
    getLatestBlockhash: async () => ({ blockhash: Keypair.fromSeed(Buffer.alloc(32, 7)).publicKey.toBase58(),
      lastValidBlockHeight: 200 }),
    sendRawTransaction: async () => { assert.fail('prepare cannot broadcast') },
  }
  const rail = scuphRail({ source, mint: mint.toBase58(),
    treasuryTokenAccount: Keypair.generate().publicKey.toBase58(), connection })
  const ids = [randomUUID(), randomUUID()]
  const first = await rail.prepareSettlement({ id: ids[0] })
  const second = await rail.prepareSettlement({ id: ids[1] })
  assert.notEqual(first.signature, second.signature)
  assert.notEqual(first.raw, second.raw)
  for (const [i, signed] of [first, second].entries()) {
    const tx = Transaction.from(Buffer.from(signed.raw, 'base64'))
    assert.ok(tx.verifySignatures())
    assert.equal(tx.instructions[1].data.toString(), `scuph:settlement:${ids[i]}`)
    assert.equal(tx.instructions[0].data.readBigUInt64LE(1), 45000000000n)
  }
})

test('upgrading legacy sweeping orders pauses uncertain payments and preserves confirmed history', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scuph-migration-'))
  const file = join(dir, 'orders.sqlite')
  let db = orderStore(file)
  try {
    db.exec('ALTER TABLE orders DROP COLUMN scuphRaw; ALTER TABLE orders DROP COLUMN scuphHeight')
    const insert = db.prepare(`INSERT INTO orders
      (id,pet,recipient,deposit,amount,created,expires,state,reserved,data)
      VALUES(?,?,?,?,1,1,2,?,'1','0x')`)
    insert.run(randomUUID(), 1, 'recipient', 'deposit1', 'sweeping')
    insert.run(randomUUID(), 2, 'recipient', 'deposit2', 'confirmed')
    db.close()
    db = orderStore(file)
    assert.equal(db.prepare('SELECT state FROM orders WHERE pet=1').get().state, 'needs_review')
    assert.equal(db.prepare('SELECT state FROM orders WHERE pet=2').get().state, 'confirmed')
    db.exec("UPDATE orders SET state='sweeping' WHERE pet=1")
    db.close()
    db = orderStore(file)
    assert.equal(db.prepare('SELECT state FROM orders WHERE pet=1').get().state, 'sweeping',
      'migration must not repeat on subsequent starts')
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }) }
})

test('RPC accepted-but-timed-out broadcast retries only the saved bytes', async () => {
  const sent = []
  const rail = fixture({
    getSignatureStatuses: async () => ({ value: [null] }),
    getBlockHeight: async () => 99,
    sendRawTransaction: async raw => {
      sent.push(raw.toString('base64'))
      if (sent.length === 1) throw Error('timeout')
      return row.scuphSig
    },
  })
  await assert.rejects(rail.settlement(row), /timeout/)
  assert.equal(await rail.settlement(row), 'pending')
  assert.deepEqual(sent, [row.scuphRaw, row.scuphRaw])
})

test('only finalized success permits delivery; confirmed status is still pending', async () => {
  for (const [status, expected] of [
    [{ confirmationStatus: 'confirmed', err: null }, 'pending'],
    [{ confirmationStatus: 'finalized', err: null }, 'finalized'],
    [{ confirmationStatus: 'finalized', err: { InstructionError: [0, 'failed'] } }, 'failed'],
  ]) {
    const rail = fixture({
      getSignatureStatuses: async () => ({ value: [status] }),
      sendRawTransaction: async () => { assert.fail('already-known transaction must not be sent again') },
    })
    assert.equal(await rail.settlement(row), expected)
  }
})

test('expiry rechecks history and never signs or broadcasts a replacement', async () => {
  for (const final of [null, { confirmationStatus: 'finalized', err: null }]) {
    let reads = 0
    const rail = fixture({
      getSignatureStatuses: async () => ({ value: [++reads === 1 ? null : final] }),
      getBlockHeight: async () => 101,
      sendRawTransaction: async () => { assert.fail('expired bytes must not be sent') },
    })
    assert.equal(await rail.settlement(row), final ? 'finalized' : 'needs_review')
    assert.equal(reads, 2)
  }
})

test('settling reserves gas and ambiguous settlement blocks the Ethereum mint', async () => {
  const db = orderStore(':memory:')
  const id = randomUUID()
  const get = () => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
  const rails = {
    seed: Buffer.alloc(32, 3), limit: 10, lamports: 1000000,
    quote: async () => ({ data: '0x01', fee: 100n, balance: 150n }),
    settlement: async () => 'needs_review',
    sign: async () => { assert.fail('must not mint after uncertain settlement') },
  }
  try {
    await openOrder(db, rails, { id, pet: 200, recipient: '0x1111111111111111111111111111111111111111' })
    db.prepare("UPDATE orders SET state='settling',scuphRaw=?,scuphSig=?,scuphHeight=? WHERE id=?")
      .run(row.scuphRaw, row.scuphSig, row.scuphHeight, id)
    await assert.rejects(openOrder(db, rails, { id: randomUUID(), pet: 201,
      recipient: '0x1111111111111111111111111111111111111111' }), /refill/)
    await advanceOrder(db, rails, get())
    assert.equal(get().state, 'needs_review')
    assert.equal(get().scuphRaw, row.scuphRaw)
    await advanceOrder(db, rails, get())
    assert.equal(get().simulatedScuph, null)
  } finally { db.close() }
})
