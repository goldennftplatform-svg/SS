import { test, expect } from '@playwright/test'
import canary from '../mint/phantom-canary-proof.json' with { type: 'json' }

test('default claim opens Solana checkout without prompting an Ethereum wallet', async ({ page }) => {
  await page.addInitScript(() => {
    window.ethereumRequests = []
    window.ethereum = { request: async ({ method }) => { window.ethereumRequests.push(method); throw Error('Unexpected Ethereum wallet call') } }
  })
  await page.goto('/?testmint=1&pet=3')
  await expect(page.getByRole('heading', { name: 'Companion shuffle' })).toBeVisible()
  await expect(page.locator('.companion-reveal')).toHaveAttribute('data-pet', '3')
  await expect(page.getByRole('button', { name: 'Phantom checkout · not connected yet' })).toBeDisabled()
  expect(await page.evaluate(() => window.ethereumRequests)).toEqual([])
})

test('free shuffle lands on distinct real portraits, can be skipped, and pins the reveal on reload', async ({ page, isMobile }) => {
  const external = []
  page.on('request', req => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith('http://127.0.0.1:4352/')) external.push(req.url())
  })
  await page.addInitScript(() => {
    window.walletCalls = 0
    window.ethereum = { request() { window.walletCalls++ } }
    window.phantom = { solana: { connect() { window.walletCalls++ } } }
  })
  await page.goto('/?testmint=1')
  const reveal = page.locator('.companion-reveal')
  const motion = page.getByLabel('Animate shuffle')
  await expect(motion).toBeChecked({ checked: !isMobile })
  await expect(reveal).toHaveAttribute('data-phase', 'landed')
  const first = await reveal.getAttribute('data-pet')
  await motion.check()
  await page.getByRole('button', { name: 'Shuffle again' }).click()
  await expect(reveal).toHaveAttribute('data-phase', 'rolling')
  await expect(reveal.locator('.reveal-slot')).toHaveCount(20)
  await page.getByRole('button', { name: 'Skip reveal' }).click()
  await expect(reveal).toHaveAttribute('data-phase', 'landed')
  const picks = new Set([first, await reveal.getAttribute('data-pet')])
  await motion.uncheck()
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Shuffle again' }).click()
    await expect(reveal).toHaveAttribute('data-phase', 'landed')
    const id = await reveal.getAttribute('data-pet')
    expect(Number(id)).toBeGreaterThanOrEqual(1)
    expect(Number(id)).toBeLessThanOrEqual(2222)
    picks.add(id)
  }
  expect(picks.size).toBe(8)
  const last = await reveal.getAttribute('data-pet')
  const name = await reveal.locator('.reveal-title strong').textContent()
  await expect(reveal.locator('.reveal-slot:nth-child(4) svg')).toHaveAttribute('aria-label', new RegExp(`^${name},`))
  expect(new URL(page.url()).searchParams.get('pet')).toBe(last)
  expect(await page.evaluate(() => window.walletCalls)).toBe(0)
  await page.reload()
  await expect(reveal).toHaveAttribute('data-pet', last)
  await expect(reveal.locator('.reveal-title strong')).toHaveText(name)
  await expect(page.getByRole('button', { name: /Phantom checkout/ })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(external).toEqual([])
})

for (const mode of ['&mode=direct', '&mode=scuph']) {
  test(`proof dashboard opens and closes with testnet receipts ${mode || 'direct'}`, async ({ page }) => {
    await mockSepoliaRpc(page)
    await page.goto('/?testmint=1&pet=3' + mode)
    const trigger = page.getByRole('button', { name: 'View $SCUPH proof dashboard' })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: '$SCUPH PROOF' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('test $SCUPH per exchange')).toBeVisible()
    await expect(dialog.getByText(/Static test receipts/)).toBeVisible()
    const recovered = dialog.locator('article').filter({ hasText: `#${canary.pet}` })
    await expect(recovered.getByRole('link', { name: /SOL payment/ })).toHaveAttribute('href', `https://solscan.io/tx/${canary.payment}?cluster=devnet`)
    await expect(recovered.getByRole('link', { name: /Settlement/ })).toHaveAttribute('href', `https://solscan.io/tx/${canary.scuphSig}?cluster=devnet`)
    await expect(recovered.getByRole('link', { name: /Etherscan/ })).toHaveAttribute('href', `https://sepolia.etherscan.io/tx/${canary.hash}`)
    for (const link of await dialog.getByRole('link').all()) {
      const href = await link.getAttribute('href')
      expect(href).toMatch(/^https:\/\/(solscan\.io\/.*\?cluster=devnet|sepolia\.etherscan\.io\/tx\/0x)/)
    }
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await dialog.getByRole('button', { name: 'Close proof dashboard' }).click()
    await expect(dialog).not.toBeVisible()
  })
}

function openAdvanced(page){
  return page.getByText('Advanced: manual steps, custom recipient & wallet').click()
}

function mockSepoliaRpc(page, mintedIds = []) {
  return page.route('https://sepolia.drpc.org', async route => {
    const body = JSON.parse(route.request().postData() || '[]')
    const calls = Array.isArray(body) ? body : [body]
    const results = calls.map(call => {
      const id = parseInt((call.params?.[0]?.data || '').slice(-64), 16)
      if (mintedIds.includes(id)) return { id: call.id, jsonrpc: '2.0', result: '0x' + '0'.repeat(24) + '3333333333333333333333333333333333333333' }
      return { id: call.id, jsonrpc: '2.0', error: { code: 3, message: 'execution reverted' } }
    })
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(results) })
  })
}

test('Phantom guidance follows the chosen Ethereum provider and switching clears the old recipient', async ({ page }) => {
  await page.addInitScript(() => {
    const wallet = (flag, digit) => ({
      [flag]: true,
      async request({method}) {
        if (method === 'eth_chainId') return '0xaa36a7'
        if (['eth_requestAccounts','eth_accounts'].includes(method)) return ['0x'+digit.repeat(40)]
        throw Error(method)
      },
    })
    window.ethereum = {isPhantom:true, providers:[wallet('isPhantom','1'),wallet('isMetaMask','2')]}
  })
  await page.goto('/?testmint=1&mode=direct')
  const warning = page.getByText('Phantom selected.')
  const recipient = page.getByLabel(/Recipient address/)
  await expect(warning).toBeVisible()
  await openAdvanced(page)
  await page.getByRole('button',{name:/Connect Sepolia wallet|Reconnect wallet/}).click()
  await expect(recipient).toHaveValue('0x'+'1'.repeat(40))
  await page.getByLabel('Ethereum wallet').selectOption({label:'MetaMask'})
  await expect(warning).toHaveCount(0)
  await expect(recipient).toHaveCount(0)
  await page.getByRole('button', { name: /Connect Sepolia wallet/ }).click()
  await expect(recipient).toHaveValue('0x'+'2'.repeat(40))
})

test('One-click flow connects, switches to Sepolia, and mints without manual review', async ({ page }) => {
  await mockSepoliaRpc(page, [30])
  await page.addInitScript(() => {
    const address = '0x1111111111111111111111111111111111111111'
    const hash = '0x' + 'a'.repeat(64)
    let chain = '0x1'
    let minted = false
    window.sent = []
    const zeroOwner = '0x' + '0'.repeat(64)
    const ownerOf = '0x' + '0'.repeat(24) + address.slice(2).toLowerCase()
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return [address]
        case 'eth_chainId': return chain
        case 'wallet_switchEthereumChain': chain = params[0].chainId; return null
        case 'eth_getBalance': return '0xde0b6b3a7640000'
        case 'eth_call': {
          const data = params?.[0]?.data || ''
          if (data.startsWith('0x6352211e')) return minted ? ownerOf : zeroOwner
          return '0x'
        }
        case 'eth_sendTransaction': window.sent.push(params[0]); minted = true; return hash
        case 'eth_getTransactionReceipt': return { status: '0x1', blockNumber: '0x1' }
        default: throw Error(method)
      }
    } }
  })
  await page.addInitScript(() => { window.__SCUPH_TEST_MINT_BYTES__ = [123,34,110,97,109,101,34,58,34,84,101,115,116,34,125] })
  await page.goto('/?testmint=1&mode=direct&pet=3')
  await page.getByRole('button', { name: 'Connect & mint #3 (1 click)' }).click()
  await expect(page.getByText(/Minted on-chain/)).toBeVisible()
  const [tx] = await page.evaluate(() => window.sent)
  expect(tx.from.toLowerCase()).toBe('0x1111111111111111111111111111111111111111')
  expect(tx.chainId).toBe('0xaa36a7')
  expect(tx.value).toBe('0x0')
  expect(tx.to.toLowerCase()).toBe('0xf71ac12001100462143c1de39816e32ee43a533e')
  expect(tx.data.startsWith('0x0ed89c01')).toBe(true)
  await expect(page.getByRole('link', { name: 'View transaction' })).toHaveAttribute('href', /sepolia\.etherscan\.io\/tx\/0x/)
  await expect(page.getByRole('link', { name: 'View token on Etherscan' })).toBeVisible()
  await expect(page.locator('.reveal-pack a')).toHaveAttribute('href', './?companion=3')
  await page.getByRole('button', { name: 'Reveal another' }).click()
  await expect(page.locator('.companion-reveal')).toHaveAttribute('data-phase', 'landed')
  await expect(page.locator('.companion-reveal')).not.toHaveAttribute('data-pet', '3')
  expect(await page.evaluate(() => window.sent.length)).toBe(1)
})

test('One-click flow builds the real animated GIF + Field Log metadata in the browser', async ({ page }) => {
  await mockSepoliaRpc(page)
  await page.addInitScript(() => {
    const address = '0x1111111111111111111111111111111111111111'
    const hash = '0x' + 'a'.repeat(64)
    let minted = false
    window.sent = []
    const zeroOwner = '0x' + '0'.repeat(64)
    const ownerOf = '0x' + '0'.repeat(24) + address.slice(2).toLowerCase()
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return [address]
        case 'eth_chainId': return '0xaa36a7'
        case 'eth_getBalance': return '0xde0b6b3a7640000'
        case 'eth_call': {
          const data = params?.[0]?.data || ''
          if (data.startsWith('0x6352211e')) return minted ? ownerOf : zeroOwner
          return '0x'
        }
        case 'eth_sendTransaction': window.sent.push(params[0]); minted = true; return hash
        case 'eth_getTransactionReceipt': return { status: '0x1', blockNumber: '0x1' }
        default: throw Error(method)
      }
    } }
  })
  await page.goto('/?testmint=1&mode=direct&pet=3')
  await page.getByRole('button', { name: 'Connect & mint #3 (1 click)' }).click()
  await expect(page.getByText(/Minted on-chain/)).toBeVisible({ timeout: 30000 })
  const [tx] = await page.evaluate(() => window.sent)
  const byteLen = parseInt(tx.data.slice(10 + 128, 10 + 192), 16)
  const payload = Buffer.from(tx.data.slice(10 + 192, 10 + 192 + byteLen * 2), 'hex').toString('utf8')
  const meta = JSON.parse(payload)
  expect(meta.name).toContain('#3')
  expect(meta.image).toMatch(/^data:image\/gif;base64,R0lGOD/)
  expect(meta.field_log).toBeTruthy()
  expect(Buffer.byteLength(payload, 'utf8')).toBeLessThanOrEqual(24575)
})

test('Direct shuffle skips unavailable companions without stepping to the next number', async ({ page }) => {
  await mockSepoliaRpc(page, [30, 31])
  await page.goto('/?testmint=1&mode=direct&pet=30')
  await expect(page.getByText('Already minted on Sepolia - pick another number')).toBeVisible()
  await expect(page.getByText(/Owner:/)).toBeVisible()
  await expect(page.getByRole('button', { name: /mint #30 \(1 click\)/i })).toBeDisabled()
  await page.getByRole('button', { name: 'Find available companion' }).click()
  await expect(page.locator('.companion-reveal')).toHaveAttribute('data-phase', 'landed')
  const id = await page.getByRole('spinbutton', { name: 'Companion number' }).inputValue()
  expect(['30', '31', '']).not.toContain(id)
  await expect(page.locator('.companion-reveal')).toHaveAttribute('data-pet', id)
  await expect(page.getByText('Available on Sepolia')).toBeVisible()
})

test('Landing without a linked companion draws a random available ID', async ({ page }) => {
  await mockSepoliaRpc(page, [1, 2])
  await page.goto('/?testmint=1&mode=direct')
  await expect(page.locator('.companion-reveal')).toHaveAttribute('data-phase', 'landed')
  const id = await page.getByRole('spinbutton', { name: 'Companion number' }).inputValue()
  expect(Number(id)).toBeGreaterThan(2)
  expect(new URL(page.url()).searchParams.get('pet')).toBe(id)
  await expect(page.getByText('Available on Sepolia')).toBeVisible()
  await page.getByLabel('Companion number').fill('777')
  await expect(page.locator('.reveal-title')).toContainText('Lucky')
})

test('Advanced flow supports custom recipient and manual review', async ({ page }) => {
  await mockSepoliaRpc(page)
  await page.addInitScript(() => {
    const address = '0x1111111111111111111111111111111111111111'
    const hash = '0x' + 'a'.repeat(64)
    let minted = false
    window.sent = []
    const zeroOwner = '0x' + '0'.repeat(64)
    const ownerOf = '0x' + '0'.repeat(24) + address.slice(2).toLowerCase()
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return [address]
        case 'eth_chainId': return '0xaa36a7'
        case 'eth_getBalance': return '0xde0b6b3a7640000'
        case 'eth_call': {
          const data = params?.[0]?.data || ''
          if (data.startsWith('0x6352211e')) return minted ? ownerOf : zeroOwner
          return '0x'
        }
        case 'eth_sendTransaction': window.sent.push(params[0]); minted = true; return hash
        case 'eth_getTransactionReceipt': return { status: '0x1', blockNumber: '0x1' }
        default: throw Error(method)
      }
    } }
  })
  await page.addInitScript(() => { window.__SCUPH_TEST_MINT_BYTES__ = [123,34,110,97,109,101,34,58,34,84,101,115,116,34,125] })
  await page.goto('/?testmint=1&mode=direct&pet=3')
  await openAdvanced(page)
  await page.getByRole('button', { name: /Connect Sepolia wallet/ }).click()
  await expect(page.getByText(/Connected wallet \(Sepolia\)/)).toBeVisible()
  await page.getByLabel(/Recipient address/).fill('0x2222222222222222222222222222222222222222')
  await page.getByRole('button', { name: /Review inscription/ }).click()
  await expect(page.getByRole('button', { name: 'Inscribe test portrait' })).toBeVisible()
  await page.getByRole('button', { name: 'Inscribe test portrait' }).click()
  await expect(page.getByText(/Minted on-chain/)).toBeVisible()
  const [tx] = await page.evaluate(() => window.sent)
  expect(tx.chainId).toBe('0xaa36a7')
  expect(tx.value).toBe('0x0')
  expect(tx.to.toLowerCase()).toBe('0xf71ac12001100462143c1de39816e32ee43a533e')
  expect(tx.data.startsWith('0x0ed89c01')).toBe(true)
})

test('Shows clear low-balance and wrong-network guidance', async ({ page }) => {
  await mockSepoliaRpc(page)
  await page.addInitScript(() => {
    let chain = '0x1'
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return ['0x1111111111111111111111111111111111111111']
        case 'eth_chainId': return chain
        case 'wallet_switchEthereumChain': chain = params[0].chainId; return null
        case 'eth_getBalance': return '0x1000'
        default: throw Error(method)
      }
    } }
  })
  await page.goto('/?testmint=1&mode=direct&pet=3')
  await openAdvanced(page)
  await page.getByRole('button', { name: /Connect Sepolia wallet/ }).click()
  await expect(page.getByText(/Low Sepolia ETH/)).toBeVisible()
})

test('Wrong network is reported clearly when the wallet cannot switch to Sepolia', async ({ page }) => {
  await mockSepoliaRpc(page)
  await page.addInitScript(() => {
    window.ethereum = { async request({ method }) {
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return ['0x1111111111111111111111111111111111111111']
      if (method === 'eth_chainId') return '0x1'
      if (method === 'wallet_switchEthereumChain') throw Error('Unrecognized chain ID')
      throw Error(method)
    } }
  })
  await page.goto('/?testmint=1&mode=direct&pet=3')
  await openAdvanced(page)
  await page.getByRole('button', { name: /Connect Sepolia wallet/ }).click()
  await expect(page.getByRole('status')).toContainText(/Could not switch your wallet to Ethereum Sepolia/i)
})

test('45,000 test $SCUPH exchange screen explains the automated flow and falls back safely', async ({ page }) => {
  await page.goto('/?testmint=1&mode=scuph&pet=3')
  await expect(page.getByRole('heading', { name: 'Companion shuffle' })).toBeVisible()
  await expect(page.getByText(/isn’t connected to this site yet/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Phantom checkout · not connected yet' })).toBeDisabled()
  await expect(page.getByRole('link', { name: /direct mint/i })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('$SCUPH nav button leads to one-tap mobile companion claim', async ({ page }) => {
  await mockSepoliaRpc(page)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({ dialogueSeen: ['intro', 'dispatch'] }))
  })
  await page.goto('/')
  await page.locator('#boot-start').click()
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  const claim = page.locator('.token-claim')
  await expect(claim).toBeVisible()
  await claim.getByRole('button', { name: 'View $SCUPH proof dashboard' }).click()
  await expect(page.getByRole('dialog', { name: '$SCUPH PROOF' })).toBeVisible()
  await page.getByRole('button', { name: 'Close proof dashboard' }).click()
  const cta = claim.getByRole('link', { name: 'Claim with Phantom →' })
  await expect(cta).toHaveAttribute('href', /\?testmint=1&mode=scuph&pet=\d+/)
  const original = await cta.getAttribute('href')
  await claim.getByRole('button', { name: 'Shuffle companions' }).click()
  await expect(claim.locator('.companion-reveal')).toHaveAttribute('data-phase', 'landed')
  await expect(cta).not.toHaveAttribute('href', original)
  const selected = await claim.locator('.companion-reveal').getAttribute('data-pet')
  await expect(cta).toHaveAttribute('href', `?testmint=1&mode=scuph&pet=${selected}`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await claim.getByRole('button', { name: '🔗 Copy claim link' }).click()
  await expect(claim.getByRole('status')).toContainText('Claim link copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?testmint=1&mode=scuph&pet=\d+$/)
  await page.getByRole('link', { name: 'Claim this companion →' }).click()
  await expect(page.getByRole('heading', { name: 'Companion shuffle' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Phantom checkout · not connected yet' })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
