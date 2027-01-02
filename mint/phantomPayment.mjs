import { PublicKey } from '@solana/web3.js'
import { encodeBase58 } from 'ethers'
import { matchDeposit, publicOrder } from './depositOrders.mjs'
import { phantomTransfer } from './phantomTransfer.mjs'

// Keep the offer short enough to leave time for the worker to broadcast.
const approvalMs = 30_000
const cutoffMs = 90_000
const known = row => ({ order: publicOrder(row) })

export async function paymentRequest(db, sol, id, body, now = Date.now()) {
  const read = () => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
  const row = read()
  if (!row?.phantomOnly || !row.payer) throw Error('Phantom payment unavailable for this order')
  if (row.paymentSig || row.state !== 'awaiting_sol') return known(row)
  if (now + cutoffMs >= row.expires) throw Error('Phantom payment window closed. Do not send SOL.')
  if (body.action === 'prepare') {
    if (row.paymentIssued && now - row.paymentIssued < 5000) {
      return { ...known(row), blockhash: row.paymentBlockhash }
    }
    const entries = await sol.getSignaturesForAddress(new PublicKey(row.deposit), { limit: 1 }, 'confirmed')
    if (entries.length) {
      // An external transfer or an old tab may already have paid.
      db.prepare(`UPDATE orders SET state='needs_review' WHERE id=? AND state='awaiting_sol'
        AND paymentSig IS NULL`).run(id)
      return known(read())
    }
    const { blockhash, lastValidBlockHeight } = await sol.getLatestBlockhash('finalized')
    db.prepare(`UPDATE orders SET paymentBlockhash=?,paymentHeight=?,paymentIssued=?
      WHERE id=? AND state='awaiting_sol' AND paymentSig IS NULL AND paymentIssued IS ?`)
      .run(blockhash, lastValidBlockHeight, now, id, row.paymentIssued)
    const current = read()
    return current.paymentSig || current.state !== 'awaiting_sol'
      ? known(current) : { ...known(current), blockhash: current.paymentBlockhash }
  }
  if (body.action !== 'approve' || !row.paymentIssued || body.blockhash !== row.paymentBlockhash ||
      now - row.paymentIssued >= approvalMs) throw Error('Phantom approval expired. Refresh the quote.')
  if (typeof body.signature !== 'string' || !/^[0-9a-f]{128}$/i.test(body.signature)) throw Error('Invalid payment signature')
  // Rebuild the single transfer from SQLite. serialize() validates the payer's
  // signature over that exact message; the API cannot forward arbitrary bytes.
  const tx = phantomTransfer(publicOrder(row), row.paymentBlockhash)
  tx.addSignature(tx.feePayer, Buffer.from(body.signature, 'hex'))
  const bytes = tx.serialize().toString('base64')
  db.prepare(`UPDATE orders SET paymentRaw=?,paymentSig=?
    WHERE id=? AND state='awaiting_sol' AND paymentSig IS NULL AND paymentBlockhash=?`)
    .run(bytes, encodeBase58(tx.signature), id, row.paymentBlockhash)
  return known(read())
}

// Only the persistent worker can broadcast, including after an HTTP timeout
// or restart. A signed payment is never automatically replaced.
export async function watchPayment(sol, row, now = Date.now()) {
  const parsed = signature => sol.getParsedTransaction(signature, {
    commitment: 'finalized', maxSupportedTransactionVersion: 0,
  })
  if (!row.paymentSig) {
    const entries = await sol.getSignaturesForAddress(new PublicKey(row.deposit), { limit: 10 }, 'finalized')
    const successes = entries.filter(e => !e.err)
    if (!successes.length) return {}
    if (successes.length !== 1) return { review: true }
    const tx = await parsed(successes[0].signature)
    if (!tx) throw Error('Finalized deposit temporarily unavailable')
    return matchDeposit(tx, row) ? { signature: successes[0].signature } : { review: true }
  }
  const signature = row.paymentSig
  const status = (await sol.getSignatureStatuses([signature], { searchTransactionHistory: true })).value[0]
  if (status) {
    if (status.confirmationStatus !== 'finalized') return {}
    if (status.err) return { review: true }
    const tx = await parsed(signature)
    if (!tx) throw Error('Finalized deposit temporarily unavailable')
    return matchDeposit(tx, row) ? { signature } : { review: true }
  }
  if (now >= row.expires || await sol.getBlockHeight('finalized') > row.paymentHeight) {
    const tx = await parsed(signature)
    return tx && matchDeposit(tx, row) ? { signature } : { review: true }
  }
  const sent = await sol.sendRawTransaction(Buffer.from(row.paymentRaw, 'base64'), { maxRetries: 2 })
  if (sent !== signature) throw Error('Unexpected payment signature')
  return {}
}
