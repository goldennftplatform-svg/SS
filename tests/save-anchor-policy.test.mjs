import test from 'node:test'
import assert from 'node:assert/strict'
import {
  OUTBOX_KEY, LEDGER_KEY, AUTO_ANCHOR_COOLDOWN_MS,
  saveMilestone, queueSave, shouldAutoAnchor, readOutbox, readAnchorLedger,
  setAnchorPlayer, writeAnchorLedger, flushOutbox, configureSaveAnchor,
} from '../src/game/saveAnchor.js'

const mem = new Map()
globalThis.localStorage = {
  getItem: k => mem.has(k) ? mem.get(k) : null,
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  clear: () => mem.clear(),
}

const baseSave = () => ({
  rev: 1, level: 3, coins: 1200, routesCompleted: 4, yardJobsCompleted: 2,
  territories: {}, achievements: [], upgrades: { bike: 1 },
})

test.beforeEach(() => {
  mem.clear()
  configureSaveAnchor({ contract: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1', rpcUrl: '', relayerUrl: '' })
  globalThis.ethereum = undefined
})

test('milestone ignores routine rev bumps and only advances on progression', () => {
  const save = baseSave()
  const first = saveMilestone(save)
  assert.equal(saveMilestone({ ...save, rev: 99, updatedAt: Date.now(), coins: 1299 }), first)
  assert.notEqual(saveMilestone({ ...save, coins: 1700 }), first)
  assert.notEqual(saveMilestone({ ...save, level: 4 }), first)
  assert.notEqual(saveMilestone({ ...save, routesCompleted: 14 }), first)
})

test('four play saves coalesce into one browser outbox with zero Sepolia RPC', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = () => { throw Error('Sepolia RPC must not be called while saving') }
  try {
    for (let rev = 1; rev <= 4; rev++) {
      await queueSave({ ...baseSave(), rev, coins: 1200 + rev * 11 })
    }
    const outbox = readOutbox()
    assert.ok(outbox)
    assert.equal(outbox.status, 'queued')
    assert.equal(outbox.nonce, 1)
    assert.match(outbox.blobHex, /^0x(00|01)/)
    const { decodeSave } = await import('../src/game/saveAnchor.js')
    assert.equal((await decodeSave(outbox.blobHex)).coins, 1244)
    assert.equal(mem.size, 1)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('auto-anchor is throttled by wallet, milestone, cooldown and daily cap', () => {
  const now = 1_800_000_000_000
  const save = baseSave()
  assert.equal(shouldAutoAnchor(save, { now }).reason, 'no-wallet')

  setAnchorPlayer('0x1111111111111111111111111111111111111111')
  const policy = shouldAutoAnchor(save, { now })
  assert.equal(policy.eligible, true)
  assert.equal(policy.milestone, saveMilestone(save))

  const ledger = readAnchorLedger()
  ledger.milestones[policy.milestone] = { status: 'confirmed', txHash: '0x' + 'aa'.repeat(32), at: now }
  ledger.lastAutoAt = now
  ledger.daily = { [new Date(now).toISOString().slice(0, 10)]: 1 }
  writeAnchorLedger(ledger)

  const nextMilestone = { ...save, level: 4 }
  assert.equal(shouldAutoAnchor(nextMilestone, { now }).reason, 'cooldown')
  assert.equal(shouldAutoAnchor(nextMilestone, { now: now + AUTO_ANCHOR_COOLDOWN_MS + 1 }).eligible, true)

  const capped = readAnchorLedger()
  capped.daily[new Date(now + AUTO_ANCHOR_COOLDOWN_MS + 1).toISOString().slice(0, 10)] = 12
  writeAnchorLedger(capped)
  assert.equal(shouldAutoAnchor({ ...save, level: 5 }, { now: now + AUTO_ANCHOR_COOLDOWN_MS + 1 }).reason, 'daily-cap')
})

test('an already submitted outbox is only polled, never submitted twice', async () => {
  let sent = 0, polled = 0
  globalThis.ethereum = { request: async () => { sent++; throw Error('must not resubmit') } }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    polled++
    return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1,
      result: { status: '0x1', logs: [] } }) }
  }
  try {
    const txHash = '0x' + 'ab'.repeat(32)
    localStorage.setItem(OUTBOX_KEY, JSON.stringify({
      player: '0x1111111111111111111111111111111111111111',
      contract: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1',
      chainId: 11155111, nonce: 3, saveHash: '0x' + '00'.repeat(32),
      canonicalHash: '0x' + '00'.repeat(32), blobHex: '0x00' + '7b7d',
      milestone: 'lv3|c2|r0|t0|a0|u1', status: 'submitted', txHash,
    }))
    const confirmed = await flushOutbox({ rpcUrl: 'https://sepolia.drpc.org' })
    assert.equal(confirmed.txHash, txHash)
    assert.equal(sent, 0)
    assert.equal(polled, 1)
    assert.equal(readAnchorLedger().milestones['lv3|c2|r0|t0|a0|u1'].status, 'confirmed')
  } finally {
    globalThis.fetch = originalFetch
    globalThis.ethereum = undefined
  }
})
