import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, createPrivateKey, sign } from 'node:crypto'
import { Keypair } from '@solana/web3.js'
import { Wallet } from 'ethers'
import { openOrder, orderStore, advanceOrder, matchDeposit } from './depositOrders.mjs'
import { orderIntentTypes, verifyOrderAuthorization } from './orderAuthorization.mjs'
import { solanaCheckoutMessage } from '../src/game/solanaCheckoutIntent.js'

test('Solana wallet authorizes delivery to an ETH address without an Ethereum signature', async () => {
  const { db, rails } = setup()
  const now = Date.now()
  const sol = Keypair.generate()
  const domain = { verifyingContract: address }
  const key = createPrivateKey({ format: 'der', type: 'pkcs8',
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(sol.secretKey.slice(0, 32))]) })
  const req = { ...request(), payer: sol.publicKey.toBase58(), intentExpires: now + 600000 }
  req.signature = '0x' + sign(null, Buffer.from(solanaCheckoutMessage(req, address)), key).toString('hex')
  rails.verifyIntent = (r, at) => verifyOrderAuthorization(domain, r, at)
  try {
    for (const bad of [
      { ...req, recipient: '0x2222222222222222222222222222222222222222' },
      { ...req, payer: Keypair.generate().publicKey.toBase58() },
      { ...req, id: randomUUID() }, { ...req, pet: 2 },
    ]) await assert.rejects(openOrder(db, rails, bad, now))
    const order = await openOrder(db, rails, req, now)
    assert.equal(order.recipient, address)
    assert.deepEqual(await openOrder(db, rails, req, now), order)
    assert.equal(db.prepare('SELECT payer FROM orders WHERE id=?').get(req.id).payer, req.payer)
  } finally { db.close() }
})

const address = '0x1111111111111111111111111111111111111111'
const request = () => ({ id: randomUUID(), pet: 1, recipient: address })
function setup() {
  const db = orderStore(':memory:')
  const rails = {
    seed: Buffer.alloc(32, 5), limit: 100, lamports: 1000000,
    quote: async () => ({ data: '0x01', fee: 100n, balance: 100000n }),
    payment: async () => ({ signature: 'payment' }),
    prepareSweep: async () => ({ raw: 'sweep bytes', signature: 'sweep signature', height: 100 }),
    sweep: async () => 'finalized',
    prepareSettlement: async () => ({ raw: 'SPL bytes', signature: 'SPL signature', height: 100 }),
    settlement: async () => 'finalized',
    sign: async () => ({ raw: 'ETH bytes', hash: 'ETH hash', nonce: 1 }),
    submitOrRecover: async () => ({ status: 1 }),
  }
  return { db, rails, get: id => db.prepare('SELECT * FROM orders WHERE id=?').get(id) }
}

test('concurrent duplicate orders return one deposit; conflicting orders reserve only once', async () => {
  const { db, rails } = setup()
  try {
    const req = request()
    const results = await Promise.all(Array.from({ length: 10 }, () => openOrder(db, rails, req)))
    assert.equal(new Set(results.map(r => r.deposit)).size, 1)
    assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 1)
    await assert.rejects(openOrder(db, rails, { ...req, recipient: '0x2222222222222222222222222222222222222222' }), /changed/)
    await assert.rejects(openOrder(db, rails, { ...req, id: randomUUID() }), /reserved/)
  } finally { db.close() }
})

test('signed checkout rejects wrong signer, tampered fields, wrong domain and expired intent before quoting', async () => {
  const { db, rails } = setup()
  const wallet = Wallet.createRandom(), stranger = Wallet.createRandom()
  const now = Date.now()
  const domain = { name: 'Olympus Checkout', version: '1', chainId: 11155111, verifyingContract: address }
  let quotes = 0
  const quote = rails.quote
  rails.quote = async (...args) => { quotes++; return quote(...args) }
  rails.verifyIntent = (req, at) => verifyOrderAuthorization(domain, req, at)
  const req = { ...request(), recipient: wallet.address, intentExpires: now + 600000 }
  const message = { orderId: req.id, pet: req.pet, recipient: req.recipient, expiresAt: req.intentExpires }
  req.signature = await wallet.signTypedData(domain, orderIntentTypes, message)
  try {
    const invalid = [
      { ...req, signature: undefined },
      { ...req, signature: '0x1234' },
      { ...req, signature: await stranger.signTypedData(domain, orderIntentTypes, message) },
      { ...req, pet: 2 }, { ...req, id: randomUUID() }, { ...req, recipient: stranger.address },
      { ...req, intentExpires: now - 1 }, { ...req, intentExpires: now + 3600000 },
      { ...req, signature: await wallet.signTypedData({ ...domain, chainId: 1 }, orderIntentTypes, message) },
      { ...req, signature: await wallet.signTypedData({ ...domain, verifyingContract: stranger.address }, orderIntentTypes, message) },
    ]
    for (const bad of invalid) await assert.rejects(openOrder(db, rails, bad, now))
    assert.equal(quotes, 0)
    assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 0)
    await openOrder(db, rails, req, now)
    assert.equal(quotes, 1)
  } finally { db.close() }
})

test('wrong amounts, destinations, failed and out-of-window payments cannot authorize settlement', () => {
  const order = { deposit: 'deposit', amount: 1000000, created: 100000, expires: 200000 }
  const tx = { blockTime: 150, meta: { err: null, preBalances: [0], postBalances: [1000000] },
    transaction: { message: { accountKeys: [{ pubkey: 'deposit' }], instructions: [{
      programId: '11111111111111111111111111111111',
      parsed: { type: 'transfer', info: { destination: 'deposit', lamports: 1000000 } },
    }] } } }
  assert.equal(matchDeposit(tx, order), true)
  for (const alter of [
    t => { t.meta.postBalances[0]-- }, t => { t.meta.postBalances[0]++ },
    t => { t.transaction.message.instructions[0].parsed.info.lamports-- },
    t => { t.transaction.message.instructions[0].parsed.info.destination = 'elsewhere' },
    t => { t.transaction.message.instructions[0].programId = 'fake-program' },
    t => { t.meta.err = 'failed' }, t => { t.blockTime = 98 }, t => { t.blockTime = 200 },
  ]) {
    const copy = structuredClone(tx); alter(copy)
    assert.equal(matchDeposit(copy, order), false)
  }
})

test('expired unpaid orders release reservation; uncertain payments pause and stay reserved', async () => {
  const { db, rails, get } = setup()
  try {
    const req = request()
    await openOrder(db, rails, req)
    rails.payment = async () => ({})
    await advanceOrder(db, rails, get(req.id), get(req.id).expires + 120001)
    assert.equal(get(req.id).state, 'expired')
    const next = { ...req, id: randomUUID() }
    await openOrder(db, rails, next)
    rails.payment = async () => ({ review: true })
    await advanceOrder(db, rails, get(next.id))
    assert.equal(get(next.id).state, 'needs_review')
    await assert.rejects(openOrder(db, rails, { ...req, id: randomUUID() }), /reserved/)
  } finally { db.close() }
})

for (const [state, method] of [
  ['awaiting_sol', 'payment'], ['deposited', 'prepareSweep'], ['sweeping', 'sweep'],
  ['sweeping', 'prepareSettlement'], ['settling', 'settlement'], ['settled', 'sign'],
  ['submitted', 'submitOrRecover'],
]) {
  test(`429 and outage at ${method} preserve order and recover without another payment`, async () => {
    const { db, rails, get } = setup()
    try {
      const req = request()
      await openOrder(db, rails, req)
      while (get(req.id).state !== state) await advanceOrder(db, rails, get(req.id))
      const before = { ...get(req.id) }, original = rails[method]
      for (const failure of ['429 Too Many Requests', 'RPC connection unavailable']) {
        rails[method] = async () => { throw Error(failure) }
        await assert.rejects(advanceOrder(db, rails, get(req.id)), new RegExp(failure))
        assert.deepEqual({ ...get(req.id) }, before)
      }
      rails[method] = original
      while (get(req.id).state !== 'confirmed') await advanceOrder(db, rails, get(req.id))
      assert.equal(get(req.id).payment, 'payment')
      assert.equal(get(req.id).scuphRaw, 'SPL bytes')
      assert.equal(get(req.id).raw, 'ETH bytes')
    } finally { db.close() }
  })
}

test('empty gas tank rejects new orders; funded paid orders resume without paying or settling again', async () => {
  const { db, rails, get } = setup()
  try {
    const req = request()
    const quote = rails.quote
    rails.quote = async () => ({ data: '0x01', fee: 100n, balance: 0n })
    await assert.rejects(openOrder(db, rails, req), /refill/)
    assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n, 0)
    rails.quote = quote
    await openOrder(db, rails, req)
    while (get(req.id).state !== 'settled') await advanceOrder(db, rails, get(req.id))
    const sign = rails.sign
    rails.sign = async () => null
    for (let i = 0; i < 3; i++) await advanceOrder(db, rails, get(req.id))
    assert.equal(get(req.id).state, 'settled')
    rails.payment = rails.prepareSettlement = async () => { assert.fail('must not repeat payment/settlement') }
    rails.sign = sign
    await advanceOrder(db, rails, get(req.id))
    const sent = []
    rails.submitOrRecover = async row => {
      sent.push(row.raw)
      if (sent.length === 1) throw Error('timeout after accepted broadcast')
      return { status: 1 }
    }
    await assert.rejects(advanceOrder(db, rails, get(req.id)), /timeout/)
    await advanceOrder(db, rails, get(req.id))
    assert.deepEqual(sent, ['ETH bytes', 'ETH bytes'])
    assert.equal(get(req.id).state, 'confirmed')
  } finally { db.close() }
})
