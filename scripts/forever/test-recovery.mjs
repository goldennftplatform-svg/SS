// Portable recovery QA. Usage: node scripts/forever/test-recovery.mjs [launcherPath] [--corrupt-only]
// Default launcher: dist/onchain/index.html. Portable run uses only the three direct Sepolia RPC
// hosts (everything else is blocked); corruption run mocks every RPC call locally and uses no network.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { special } from './read-sepolia.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const corruptOnly = args.includes('--corrupt-only')
const rel = args.find(a => !a.startsWith('--')) || 'dist/onchain/index.html'
const file = resolve(root, rel)
if (!existsSync(file)) {
  console.error(`Launcher not found: ${file}`)
  process.exit(2)
}
const url = pathToFileURL(file).href

// Same direct endpoints the launcher pins, and nothing else.
const SEPOLIA = new Set([
  'https://ethereum-sepolia.publicnode.com',
  'https://ethereum-sepolia-public.nodies.app',
  'https://sepolia.rpc.thirdweb.com',
])

const browser = await chromium.launch({ headless: true })
let failed = false
const report = (ok, name, detail) => {
  if (!ok) failed = true
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} · ${detail}`)
}

async function portable() {
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const blocked = []
  await ctx.route(/^https?:\/\//, route => {
    const u = new URL(route.request().url())
    if (SEPOLIA.has(u.origin)) return route.continue()
    blocked.push(u.href)
    return route.abort()
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  try {
    await page.goto(url)
    await page.locator('#boot-welcome:visible,#boot-retry:visible').first().waitFor({ timeout: 65000 })
    if (await page.locator('#boot-retry').isVisible()) throw Error(await page.locator('#boot-status').innerText())
    const proofButton = page.locator('#boot-proof')
    const proofLabel = (await proofButton.textContent()).trim()
    await proofButton.click()
    const dialog = page.locator('#cart-proof')
    await dialog.waitFor({ state: 'visible' })
    const shaText = (await page.locator('#proof-sha').textContent()).trim().toLowerCase()
    const info = await page.evaluate(async () => {
      const a = document.getElementById('proof-download')
      const res = await fetch(a.href)
      const blob = await res.blob()
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
      return {
        href: a.href,
        file: a.getAttribute('download'),
        size: blob.size,
        hex: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''),
        recordVisible: !document.getElementById('proof-record').hidden,
        status: document.getElementById('proof-status').textContent,
      }
    })
    const shaOk = shaText === special.release
    const bytesOk = info.hex === special.release && info.size === special.size
    report(
      shaOk && bytesOk && info.recordVisible && info.href.startsWith('blob:') && /Sepolia/.test(proofLabel) && errors.length === 0 && blocked.length === 0,
      'portable',
      `proof=${proofLabel} sha=${shaText.slice(0, 12)}… match=${shaOk} download=${info.file} ${info.size}B sha256=${info.hex.slice(0, 12)}… bytesMatch=${bytesOk} blocked=${blocked.length} errors=${errors.length}`,
    )
    // The launcher must hand over to the playable game, not just render proof text.
    await dialog.getByRole('button', { name: /back to title/i }).click()
    await page.locator('#boot-start').click()
    await page.locator('#root.game-ready').waitFor({ timeout: 30000 })
    report(true, 'portable-game', `#root.game-ready status="${info.status}"`)
  } catch (error) {
    report(false, 'portable', `${error.message.split('\n')[0]} blocked=${blocked.join(',') || 0} errors=${errors.join('; ') || 0}`)
  } finally {
    await ctx.close()
  }
}

async function corrupt() {
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const calls = []
  const hosts = new Set()
  const warnings = []
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') warnings.push(m.text()) })
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
  }
  await ctx.route(/^https?:\/\//, async route => {
    const req = route.request()
    hosts.add(new URL(req.url()).origin)
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let body
    try { body = JSON.parse(req.postData() || '') } catch { return route.fulfill({ status: 400, headers, body: 'bad request' }) }
    const batch = Array.isArray(body) ? body : [body]
    const out = batch.map(({ id, method }) => {
      calls.push(method)
      const result = method === 'eth_chainId' ? '0xaa36a7' : method === 'eth_blockNumber' ? '0x1' : '0x00ff'
      return { jsonrpc: '2.0', id, result }
    })
    await route.fulfill({ status: 200, contentType: 'application/json', headers, body: JSON.stringify(out) })
  })
  try {
    await page.goto(url)
    await page.locator('#boot-retry').waitFor({ state: 'visible', timeout: 20000 })
    const state = await page.evaluate(() => ({
      status: document.getElementById('boot-status')?.textContent.trim() || '',
      retryHidden: document.getElementById('boot-retry').hidden,
      everpak: typeof window.everpak,
      start: !!document.getElementById('boot-start'),
      root: !!document.getElementById('root'),
      welcome: !!document.getElementById('boot-welcome'),
    }))
    const mockedChain = calls.includes('eth_chainId') && calls.includes('eth_blockNumber') && calls.includes('eth_getCode')
    const sealed = warnings.some(w => /Manifest seal mismatch/i.test(w))
    const noGame = state.everpak === 'undefined' && !state.start && !state.root && !state.welcome
    const onlyDirect = [...hosts].every(h => SEPOLIA.has(h))
    report(
      mockedChain && sealed && noGame && !state.retryHidden && onlyDirect,
      'corrupt',
      `retry=${!state.retryHidden} game=${!noGame} calls=${calls.join(',')} reason=${sealed ? 'Manifest seal mismatch' : warnings.join('; ') || 'none'} status="${state.status}"`,
    )
  } catch (error) {
    report(false, 'corrupt', `${error.message.split('\n')[0]} calls=${calls.join(',')} hosts=${[...hosts].join(',')}`)
  } finally {
    await ctx.close()
  }
}

try {
  if (!corruptOnly) await portable()
  await corrupt()
} finally {
  await browser.close()
}
if (failed) process.exitCode = 1
