import { test, expect } from '@playwright/test'

test('TRIXmoji connects, switches to Sepolia and inscribes the selected art for a simulated SOL buy', async ({ page }) => {
  await page.addInitScript(() => {
    const address = '0x1111111111111111111111111111111111111111'
    const hash = '0x' + 'a'.repeat(64)
    let chain = '0x1'
    window.sent = []
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return [address]
        case 'eth_chainId': return chain
        case 'wallet_switchEthereumChain': chain = params[0].chainId; return null
        case 'eth_getCode': return '0x'
        case 'eth_estimateGas': return '0x20000'
        case 'eth_gasPrice': return '0x3b9aca00'
        case 'eth_getBalance': return '0xde0b6b3a7640000'
        case 'eth_sendTransaction': window.sent.push(params[0]); return hash
        case 'eth_getTransactionByHash': return { ...window.sent[0], input: window.sent[0].data }
        case 'eth_getTransactionReceipt': return { status: '0x1' }
        default: throw Error(method)
      }
    } }
  })
  await page.goto('/?testmint=1&pet=3')
  await page.getByLabel('Simulated checkout').selectOption('SOL')
  await page.getByRole('button', { name: 'Connect Ethereum gas wallet (Sepolia)' }).click()
  await expect(page.getByText(/Connected Ethereum wallet/)).toBeVisible()
  await page.getByLabel(/Ethereum recipient.*receives the art/).fill('0x2222222222222222222222222222222222222222')
  await page.getByRole('button', { name: /Review gas/ }).click()
  await expect(page.getByText(/Simulated settlement/)).toBeVisible()
  await page.getByRole('button', { name: 'Inscribe test portrait' }).click()
  await page.getByRole('button', { name: 'Check receipt' }).click()
  await expect(page.getByText('Confirmed on Sepolia.', { exact: false })).toBeVisible()
  const [tx] = await page.evaluate(() => window.sent)
  expect(tx.to).toBe('0x2222222222222222222222222222222222222222')
  expect(tx.chainId).toBe('0xaa36a7')
  expect(tx.value).toBe('0x0')
  const uri = Buffer.from(tx.data.slice(2), 'hex').toString()
  expect(uri).toMatch(/^data:image\/png;name=scuph-sepolia-3-/)
  const png = Buffer.from(uri.split(',')[1], 'base64')
  expect(png.readUInt32BE(16)).toBe(40)
  expect(png.readUInt32BE(20)).toBe(40)
  await page.getByRole('button', { name: /Review gas/ }).click()
  await expect(page.getByRole('button', { name: 'Inscribe test portrait' })).toHaveCount(0)
})
