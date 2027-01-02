import { createHmac, randomInt, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { Keypair } from '@solana/web3.js'
import { getAddress, ZeroAddress } from 'ethers'
import { MAX_SUPPLY, ORDER_TTL } from '../src/game/mintOrders.js'
import { COMPANION_PRICE } from '../src/data/mintPrice.js'

export function depositWallet(seed, orderId) {
  return Keypair.fromSeed(createHmac('sha256', seed).update(`olympus:devnet:${orderId}`).digest())
}

// Legacy EIP-712 orders have no Solana identity. For Phantom the authorized
// payer must actually sign the transfer that credits this order's wallet.
export function matchDeposit(tx, order) {
  if (!tx || tx.meta?.err !== null || !Number.isInteger(tx.blockTime)) return false
  const keys = tx.transaction.message.accountKeys
  if (order.payer && !keys.some(k => k.signer && String(k.pubkey) === order.payer)) return false
  if (order.paymentSig && tx.transaction.signatures?.[0] !== order.paymentSig) return false
  const index = keys.findIndex(k => String(k.pubkey) === order.deposit)
  if (index < 0 || ![tx.meta.preBalances[index], tx.meta.postBalances[index]].every(Number.isSafeInteger)) return false
  const net = tx.meta.postBalances[index] - tx.meta.preBalances[index]
  return net === order.amount && tx.blockTime * 1000 >= order.created - 1000 &&
    tx.blockTime * 1000 < order.expires && tx.transaction.message.instructions.some(ix =>
      String(ix.programId) === '11111111111111111111111111111111' && ix.parsed?.type === 'transfer' &&
      (!order.payer || ix.parsed.info.source === order.payer) &&
      ix.parsed.info.destination === order.deposit && ix.parsed.info.lamports === order.amount)
}

export function orderStore(file) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, pet INTEGER NOT NULL, recipient TEXT NOT NULL, deposit TEXT UNIQUE NOT NULL,
      amount INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
      state TEXT NOT NULL, reserved TEXT NOT NULL, data TEXT NOT NULL,
      payment TEXT UNIQUE, sweepRaw TEXT, sweepSig TEXT, sweepHeight INTEGER,
      scuphSig TEXT,
      simulatedScuph INTEGER, nonce INTEGER UNIQUE, raw TEXT, hash TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS reserved_pet ON orders(pet) WHERE state != 'expired';`)
  try { db.exec('ALTER TABLE orders ADD COLUMN scuphSig TEXT') } catch {}
  const columns = new Set(db.prepare('PRAGMA table_info(orders)').all().map(column => column.name))
  db.exec('BEGIN IMMEDIATE')
  try {
    if (!columns.has('scuphRaw')) {
      db.exec('ALTER TABLE orders ADD COLUMN scuphRaw TEXT')
      // Old sweeping rows may have broadcast an unrecorded SPL transfer.
      // Preserve them for reconciliation rather than blindly paying again.
      db.exec("UPDATE orders SET state='needs_review' WHERE state='sweeping'")
    }
    if (!columns.has('scuphHeight')) db.exec('ALTER TABLE orders ADD COLUMN scuphHeight INTEGER')
    if (!columns.has('payer')) db.exec('ALTER TABLE orders ADD COLUMN payer TEXT')
    for (const [name, type] of Object.entries({
      phantomOnly: 'INTEGER NOT NULL DEFAULT 0', paymentBlockhash: 'TEXT', paymentHeight: 'INTEGER',
      paymentIssued: 'INTEGER', paymentRaw: 'TEXT', paymentSig: 'TEXT',
    })) {
      if (!columns.has(name)) db.exec(`ALTER TABLE orders ADD COLUMN ${name} ${type}`)
    }
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS unique_payment_sig ON orders(paymentSig)')
    db.exec('CREATE INDEX IF NOT EXISTS orders_state_created ON orders(state,created)')
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); db.close(); throw error }
  return db
}

export function publicOrder(row) {
  const { id, pet, recipient, deposit, amount, expires, state, payment, sweepSig, scuphSig, simulatedScuph, hash } = row
  return { id, pet, recipient, deposit, lamports: amount, expires, state, payment, sweepSig, scuphSig, simulatedScuph, hash,
    payer: row.payer, phantomOnly: Boolean(row.phantomOnly), paymentSig: row.paymentSig,
    solanaNetwork: 'devnet', ethereumNetwork: 'sepolia' }
}

// A draw is a read-only suggestion. Only the subsequent signed reservation
// can claim the ID; openOrder rechecks it under the SQLite write lock.
export async function drawCompanion(db, rails, excluded = []) {
  if (!Array.isArray(excluded) || excluded.length > 64 ||
      excluded.some(id => !Number.isInteger(id) || id < 1 || id > MAX_SUPPLY)) {
    throw Error('Invalid companion exclusions')
  }
  if (!rails.available) throw Error('Companion shuffle unavailable')
  const blocked = new Set(excluded)
  for (const { pet } of db.prepare("SELECT pet FROM orders WHERE state != 'expired'").all()) blocked.add(pet)
  const pool = []
  for (let id = 1; id <= MAX_SUPPLY; id++) if (!blocked.has(id)) pool.push(id)
  const reserved = db.prepare("SELECT 1 FROM orders WHERE pet=? AND state != 'expired'")
  // Other rehearsals may already have minted tokens outside this database.
  // Bound the number of remote checks, including near sell-out.
  for (let i = 0; i < 8 && pool.length; i++) {
    const [pet] = pool.splice(randomInt(pool.length), 1)
    if (await rails.available(pet) && !reserved.get(pet)) return { pet }
  }
  throw Error('No other companion found. Try shuffling again later.')
}

export async function openOrder(db, rails, { pet, recipient, id = randomUUID(), signature, intentExpires, payer }, now = Date.now()) {
  if (!Number.isInteger(pet) || pet < 1 || pet > MAX_SUPPLY || getAddress(recipient) === ZeroAddress) throw Error('Invalid companion or Ethereum recipient')
  recipient = getAddress(recipient)
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) throw Error('Invalid order reference')
  if (payer != null && (typeof payer !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(payer))) throw Error('Invalid Solana payer')
  if (rails.verifyIntent) await rails.verifyIntent({ id, pet, recipient, signature, intentExpires, payer }, now)
  const existing = db.prepare('SELECT * FROM orders WHERE id=?').get(id)
  if (existing) {
    if (existing.pet !== pet || existing.recipient !== recipient || existing.payer !== (payer || null)) throw Error('Order details changed')
    return publicOrder(existing)
  }
  const deposit = depositWallet(rails.seed, id).publicKey.toBase58()
  const { data, fee, balance } = await rails.quote(pet, recipient, id)
  db.exec('BEGIN IMMEDIATE')
  try {
    // Another request can finish its quote and insert while this one awaits RPC.
    // Recheck under the write lock so concurrent retries return the same order.
    const raced = db.prepare('SELECT * FROM orders WHERE id=?').get(id)
    if (raced) {
      if (raced.pet !== pet || raced.recipient !== recipient || raced.payer !== (payer || null)) throw Error('Order details changed')
      db.exec('COMMIT')
      return publicOrder(raced)
    }
    const open = db.prepare("SELECT reserved FROM orders WHERE state IN ('awaiting_sol','deposited','sweeping','settling','settled','submitted')").all()
    if (db.prepare("SELECT count(*) AS n FROM orders WHERE state != 'expired'").get().n >= rails.limit) throw Error('Test order limit reached')
    const reserve = BigInt(rails.gasReserve ?? 0)
    if (open.reduce((total, row) => total + BigInt(row.reserved), fee + reserve) > balance) throw Error('Gas tank needs a refill before taking another deposit')
    if (db.prepare("SELECT id FROM orders WHERE pet=? AND state != 'expired'").get(pet)) throw Error('This companion is already reserved. Pick another.')
    db.prepare(`INSERT INTO orders (id,pet,recipient,deposit,amount,created,expires,state,reserved,data,payer,phantomOnly)
      VALUES(?,?,?,?,?,?,?,'awaiting_sol',?,?,?,?)`).run(id, pet, recipient, deposit, rails.lamports, now, now + ORDER_TTL, String(fee), data, payer || null, payer ? 1 : 0)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK'); throw error
  }
  return publicOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(id))
}

export async function advanceOrder(db, rails, row, now = Date.now()) {
  // Ignore a stale snapshot from an earlier tick.
  row = db.prepare('SELECT * FROM orders WHERE id=?').get(row.id)
  if (row.state === 'awaiting_sol') {
    // The new UI never asks for a manual transfer. No idle RPC traffic while
    // a buyer is considering the quote. Reconcile once before releasing it.
    if (row.phantomOnly && !row.paymentSig && now <= row.expires + 120000) return
    const result = await rails.payment(row)
    if (result.signature) {
      db.prepare("UPDATE orders SET state='deposited',payment=? WHERE id=? AND state='awaiting_sol'")
        .run(result.signature, row.id)
    } else if (result.review) {
      db.prepare("UPDATE orders SET state='needs_review' WHERE id=? AND state='awaiting_sol'").run(row.id)
    } else if (now > row.expires + 120000 && !row.paymentSig) {
      db.prepare("UPDATE orders SET state='expired' WHERE id=? AND state='awaiting_sol' AND paymentSig IS NULL").run(row.id)
    }
  } else if (row.state === 'deposited') {
    const sweep = await rails.prepareSweep(row)
    db.prepare("UPDATE orders SET state='sweeping',sweepRaw=?,sweepSig=?,sweepHeight=? WHERE id=? AND state='deposited'")
      .run(sweep.raw, sweep.signature, sweep.height, row.id)
  } else if (row.state === 'sweeping') {
    const outcome = await rails.sweep(row)
    if (outcome === 'finalized') {
      const signed = await rails.prepareSettlement(row)
      // Commit signed bytes before any network broadcast. A competing prepare
      // can only discard its unsigned-to-network candidate, never send it.
      db.prepare("UPDATE orders SET state='settling',scuphRaw=?,scuphSig=?,scuphHeight=? WHERE id=? AND state='sweeping'")
        .run(signed.raw, signed.signature, signed.height, row.id)
    } else if (outcome === 'expired' || outcome === 'failed') {
      db.prepare("UPDATE orders SET state=? WHERE id=? AND state='sweeping'").run(outcome === 'expired' ? 'deposited' : 'needs_review', row.id)
    }
  } else if (row.state === 'settling') {
    const outcome = await rails.settlement(row)
    if (outcome === 'finalized') {
      db.prepare("UPDATE orders SET state='settled',simulatedScuph=? WHERE id=? AND state='settling'")
        .run(COMPANION_PRICE, row.id)
    } else if (outcome === 'failed' || outcome === 'needs_review') {
      db.prepare("UPDATE orders SET state='needs_review' WHERE id=? AND state='settling'").run(row.id)
    }
  } else if (row.state === 'settled') {
    const tx = await rails.sign(row)
    if (!tx) return // Paid: remain queued while the gas tank needs a refill.
    db.prepare("UPDATE orders SET state='submitted',nonce=?,raw=?,hash=? WHERE id=? AND state='settled'")
      .run(tx.nonce, tx.raw, tx.hash, row.id)
  } else if (row.state === 'submitted') {
    // A timeout or process restart can only rebroadcast the identical signed bytes.
    const receipt = await rails.submitOrRecover(row)
    if (receipt) db.prepare("UPDATE orders SET state=? WHERE id=? AND state='submitted'")
      .run(receipt.status === 1 ? 'confirmed' : 'needs_review', row.id)
  }
}
