// Offline regression checks for the recorded browser runs and independent
// receipts. No RPC calls, signing keys, or checkout service.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parseEther, sha256 } from 'ethers'
import { recordIntent } from './record.mjs'

const read = name => JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url)))
const previous = ['loadtest-200', 'helius-recovery-canary', 'final-smoke-recovery', 'phantom-canary']
  .flatMap(name => {
    const proof = read(`${name}-proof`)
    assert.equal(proof.state, 'passed')
    return proof.orders || [proof]
  })
assert.equal(previous.length, 205)
const batches = [1, 2].map(n => read(`phantom-20-batch-${n}`))
const checks = [1, 2].map(n => read(`phantom-20-verified-${n}`))
const orders = batches.flatMap(b => b.orders)
const receipts = checks.flatMap(b => b.results)
const credit = 45_000_000_000n
const unique = (rows, key) => {
  assert.ok(rows.every(row => row[key] != null))
  assert.equal(new Set(rows.map(row => row[key])).size, rows.length, `Duplicate ${key}`)
}
assert.equal(orders.length, 20)
assert.equal(receipts.length, 20)
for (const key of ['pet', 'id', 'payment', 'scuphSig', 'hash']) unique([...previous, ...orders], key)
for (const key of ['payer', 'recipient', 'deposit', 'sweep', 'nonce']) unique(orders, key)
for (const key of ['pointer', 'recordSha256', 'treasuryBefore']) unique(receipts, key)
assert.equal(batches[0].treasuryAfter, batches[1].treasuryBefore)
assert.equal(batches[1].workerRestarted, true)

for (const [i, batch] of batches.entries()) {
  const check = checks[i]
  assert.equal(batch.state, 'delivered')
  assert.equal(batch.lamports, 1_000_000)
  assert.equal(batch.orders.length, 10)
  assert.equal(check.verified, 10)
  assert.equal(check.results.length, 10)
  assert.equal(BigInt(batch.treasuryAfter) - BigInt(batch.treasuryBefore), 10n * credit)
  assert.equal(parseEther(batch.ethBefore) - parseEther(batch.ethAfter),
    check.results.reduce((total, r) => total + BigInt(r.feeWei), 0n))
  const balances = new Set(check.results.map(r => r.treasuryBefore))
  for (const [j, order] of batch.orders.entries()) {
    const pet = 1205 + 10 * i + j
    test(`#${pet} · saved ${order.view} checkout, credit and delivery`, () => {
      const receipt = check.results[j]
      assert.equal(order.pet, pet)
      assert.equal(order.state, 'confirmed')
      assert.equal(order.reservations, 1)
      assert.equal(order.approvals, 1)
      assert.equal(order.buyerEthereumCalls, 0)
      if (i === 1) {
        assert.equal(order.savedApprovalMatched, true)
        assert.equal(order.recoveredAfterReload, true)
      }
      if (pet === 1215) {
        assert.equal(order.lostAcknowledgement, true)
        assert.equal(order.approvalPosts, 2)
        assert.equal(order.sameApprovalRetried, true)
      }
      assert.equal(receipt.pet, pet)
      assert.equal(receipt.orderId, order.id)
      assert.equal(receipt.hash, order.hash)
      assert.equal(receipt.owner, order.recipient)
      assert.ok(receipt.paymentSlot < receipt.sweepSlot && receipt.sweepSlot < receipt.settlementSlot)
      assert.ok(receipt.settlementUnix < receipt.mintUnix)
      assert.equal(BigInt(receipt.scuphBaseUnits), credit)
      assert.ok(balances.has(String(BigInt(batch.treasuryBefore) + BigInt(j) * credit)))
      const bytes = recordIntent({ chainId: 11155111, contract: batch.contract, orderId: order.id,
        recipient: order.recipient, tokenId: pet, nonce: pet }).args[4]
      assert.equal(receipt.recordBytes, bytes.length)
      assert.equal(receipt.recordSha256, sha256(bytes))
      const metadata = JSON.parse(bytes)
      assert.ok(metadata.field_log && metadata.image.startsWith('data:image/gif;base64,'))
    })
  }
}
