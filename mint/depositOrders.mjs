import { createHmac, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { Keypair } from '@solana/web3.js'
import { getAddress, ZeroAddress } from 'ethers'
import { MAX_SUPPLY, ORDER_TTL } from '../src/game/mintOrders.js'
import { COMPANION_PRICE } from '../src/data/mintPrice.js'

export function depositWallet(seed, orderId) {
  return Keypair.fromSeed(createHmac('sha256', seed).update(`olympus:devnet:${orderId}`).digest())
}

// A fresh receiving wallet per order lets any devnet wallet make a normal SOL
// transfer. No memo, matching by amount, or buyer-submitted signature required.
export function matchDeposit(tx, order) {
  if (!tx || tx.meta?.err !== null || !Number.isInteger(tx.blockTime)) return false
  const index = tx.transaction.message.accountKeys.findIndex(k => String(k.pubkey) === order.deposit)
  if (index < 0 || ![tx.meta.preBalances[index], tx.meta.postBalances[index]].every(Number.isSafeInteger)) return false
  const net = tx.meta.postBalances[index] - tx.meta.preBalances[index]
  return net === order.amount && tx.blockTime * 1000 >= order.created - 1000 &&
    tx.blockTime * 1000 < order.expires && tx.transaction.message.instructions.some(ix =>
      String(ix.programId) === '11111111111111111111111111111111' && ix.parsed?.type === 'transfer' &&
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
    db.exec('CREATE INDEX IF NOT EXISTS orders_state_created ON orders(state,created)')
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); db.close(); throw error }
  return db
}

export function publicOrder(row) {
  const { id, pet, recipient, deposit, amount, expires, state, payment, sweepSig, scuphSig, simulatedScuph, hash } = row
  return { id, pet, recipient, deposit, lamports: amount, expires, state, payment, sweepSig, scuphSig, simulatedScuph, hash,
    solanaNetwork: 'devnet', ethereumNetwork: 'sepolia' }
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
    db.prepare(`INSERT INTO orders (id,pet,recipient,deposit,amount,created,expires,state,reserved,data,payer)
      VALUES(?,?,?,?,?,?,?,'awaiting_sol',?,?,?)`).run(id, pet, recipient, deposit, rails.lamports, now, now + ORDER_TTL, String(fee), data, payer || null)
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
    const result = await rails.payment(row)
    if (result.signature) {
      db.prepare("UPDATE orders SET state='deposited',payment=? WHERE id=? AND state='awaiting_sol'")
        .run(result.signature, row.id)
    } else if (result.review) {
      db.prepare("UPDATE orders SET state='needs_review' WHERE id=? AND state='awaiting_sol'").run(row.id)
    } else if (now > row.expires + 120000) {
      db.prepare("UPDATE orders SET state='expired' WHERE id=? AND state='awaiting_sol'").run(row.id)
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
