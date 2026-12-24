import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { Interface } from '../mint/node_modules/ethers/lib.esm/index.js'

const abi = JSON.parse(fs.readFileSync(new URL('../mint/sepolia-save-registry.json', import.meta.url), 'utf8')).abi
const iface = new Interface(abi)
const PLAYER = '0x1111111111111111111111111111111111111111'
const TX = '0x' + 'ab'.repeat(32)
const TOPIC = '0xdd2f0979b7d791ab927e0be525020f923d8e7ec3a30c09e36efb91c3cc551490'
const BLOB = '0x00' + Buffer.from(JSON.stringify({ level: 9, coins: 999, rev: 3 })).toString('hex')
const SAVE_HASH = '0x' + createHash('sha256').update(Buffer.from(BLOB.slice(2), 'hex')).digest('hex')
const LOG_DATA = iface.encodeEventLog(iface.getEvent('SavedBytes'), [PLAYER, SAVE_HASH, BLOB, 1, 1, 1798100676]).data

test('browser retains a compressed save outbox and confirms it through a wallet', async ({ page }) => {
  await page.addInitScript(({ player, tx, topic, logData }) => {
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
          { address: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1', topics: [topic], data: logData },
        ] }
        throw Error('unexpected method ' + method)
      },
    }
  }, { player: PLAYER, tx: TX, topic: TOPIC, logData: LOG_DATA })

  await page.route('**/*', async route => {
    if (route.request().url().includes('sepolia.drpc.org')) {
      const req = JSON.parse(route.request().postData() || '{}')
      if (req.method === 'eth_getTransactionReceipt') {
        return route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, result: { status: '0x1',
            logs: [{ address: '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1',
              topics: [TOPIC], data: LOG_DATA }] } }) })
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

  await page.getByRole('button', { name: /Player account/ }).click()
  await expect(page.locator('#player-options .player-menu-chain')).toContainText(/Browser save retained|Sepolia save/)
  await page.locator('#player-options').getByText(/\$SCUPH & save backup/).click()
  await expect(page.getByRole('heading', { name: 'Keep your campaign forever' })).toBeVisible()

  await page.getByRole('button', { name: /Anchor save to Sepolia|Sign & confirm on Sepolia/ }).click()
  await expect(page.locator('.save-anchor-msg')).toContainText(/Signed and submitted|Confirmed on Sepolia/)
  const sent = await page.evaluate(() => window.__sent)
  expect(sent.length).toBe(1)
  expect(sent[0].data).toMatch(/^0x1e19df53/)

  await page.getByRole('button', { name: /Recover from Sepolia/ }).click()
  await expect(page.locator('.save-anchor-recovery')).toContainText('Lv 9')
  await page.getByRole('button', { name: /Restore this campaign/ }).click()
  await expect(page.locator('.save-anchor-msg')).toContainText('Restored from Sepolia')
})
