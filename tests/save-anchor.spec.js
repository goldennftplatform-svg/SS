import { test, expect } from '@playwright/test'
import fixture from './fixtures/save-anchor.json' with { type: 'json' }

const { player: PLAYER, blob: BLOB, saveHash: SAVE_HASH, logData: LOG_DATA } = fixture
const TX = '0x' + 'ab'.repeat(32)
const TOPIC = '0xdd2f0979b7d791ab927e0be525020f923d8e7ec3a30c09e36efb91c3cc551490'
const CONTRACT = '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1'

test('browser coalesces repeated saves and confirms one Sepolia snapshot through a wallet', async ({ page }) => {
  await page.addInitScript(({ player, tx, topic, logData, contract }) => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({
      level: 4, coins: 478, dialogueSeen: ['intro', 'dispatch'],
      recurringCustomers: { 0: { modes: ['yard'], active: false } },
    }))
    window.__sent = []
    window.ethereum = {
      async request({ method, params }) {
        if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [player]
        if (method === 'eth_signTypedData_v4') return '0x' + 'cd'.repeat(65)
        if (method === 'eth_sendTransaction') { window.__sent.push(params[0]); return tx }
        if (method === 'eth_getTransactionReceipt') return { status: '0x1', logs: [
          { address: contract, topics: [topic], data: logData },
        ] }
        throw Error('unexpected method ' + method)
      },
    }
  }, { player: PLAYER, tx: TX, topic: TOPIC, logData: LOG_DATA, contract: CONTRACT })

  let sepoliaCalls = 0
  await page.route('**/*', async route => {
    if (route.request().url().includes('sepolia.drpc.org')) {
      sepoliaCalls++
      const req = JSON.parse(route.request().postData() || '{}')
      if (req.method === 'eth_getTransactionReceipt') {
        return route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, result: { status: '0x1',
            logs: [{ address: CONTRACT, topics: [TOPIC], data: LOG_DATA }] } }) })
      }
      if (req.method === 'eth_call') {
        return route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, result: '0x' + '0'.repeat(64) }) })
      }
    }
    return route.continue()
  })

  await page.goto('/')
  await expect(page.locator('#boot-start')).toBeEnabled()
  await page.locator('#boot-start').click()

  await expect.poll(() => page.evaluate(() => localStorage.getItem('scuph-save-outbox-v1'))).toBeTruthy()
  const outbox = await page.evaluate(() => JSON.parse(localStorage.getItem('scuph-save-outbox-v1')))
  expect(outbox.blobHex).toMatch(/^0x(00|01)/)
  expect(outbox.canonicalHash).toMatch(/^0x[0-9a-f]{64}$/)
  expect(outbox.nonce).toBe(1)
  expect(sepoliaCalls).toBe(0)

  // Four more browser saves in the same session coalesce into the single outbox
  // with no Sepolia RPC at all.
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => {
      const key = 'scuph-safari-save-v1'
      const s = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ ...s, rev: s.rev + 1, coins: s.coins + 5 }))
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: localStorage.getItem(key) }))
    })
  }
  await page.waitForTimeout(900)
  const afterPlay = await page.evaluate(() => ({
    outbox: JSON.parse(localStorage.getItem('scuph-save-outbox-v1')),
    save: JSON.parse(localStorage.getItem('scuph-safari-save-v1')),
  }))
  expect(afterPlay.outbox.nonce).toBe(1)
  expect(afterPlay.outbox.status).toBe('queued')
  expect(sepoliaCalls).toBe(0)

  await page.getByRole('button', { name: /Player account/ }).click()
  await expect(page.locator('#player-options .player-menu-chain')).toContainText(/Sepolia snapshot ready|one Sepolia snapshot per milestone/)
  await page.locator('#player-options').getByText(/\$SCUPH & save backup/).click()
  await expect(page.getByRole('heading', { name: 'Keep your campaign forever' })).toBeVisible()

  await page.getByRole('button', { name: /Back up save to Sepolia|Confirm backup on Sepolia/ }).click()
  await expect(page.locator('.save-anchor-msg')).toContainText(/Backed up on Sepolia|Your browser keeps the save/)
  const sent = await page.evaluate(() => window.__sent)
  expect(sent.length).toBe(1)
  expect(sent[0].data).toMatch(/^0x1e19df53/)
  expect(sepoliaCalls).toBeLessThanOrEqual(3)
  await expect(page.locator('.save-anchor-status')).toContainText('1 Sepolia snapshot')

  await page.getByRole('button', { name: /Restore from Sepolia/ }).click()
  await expect(page.locator('.save-anchor-recovery')).toContainText('Lv 9')
  await page.getByRole('button', { name: /Restore this campaign/ }).click()
  await expect(page.locator('.save-anchor-msg')).toContainText('Restored from Sepolia')
})
