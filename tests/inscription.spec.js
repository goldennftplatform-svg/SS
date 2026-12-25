import { test, expect } from '@playwright/test'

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
  await page.goto('/?testmint=1')
  const connect = page.getByRole('button',{name:/Connect Sepolia wallet|Reconnect wallet/})
  const warning = page.getByText('Phantom selected.')
  const recipient = page.getByLabel(/Recipient address/)
  await expect(warning).toBeVisible()
  await connect.click()
  await expect(recipient).toHaveValue('0x'+'1'.repeat(40))
  await page.getByLabel('Ethereum wallet').selectOption({label:'MetaMask'})
  await expect(warning).toHaveCount(0)
  await expect(recipient).toHaveCount(0)
  await connect.click()
  await expect(recipient).toHaveValue('0x'+'2'.repeat(40))
})

test('Connects Sepolia and mints the selected companion on-chain', async ({ page }) => {
  await page.addInitScript(() => {
    const address = '0x1111111111111111111111111111111111111111'
    const hash = '0x' + 'a'.repeat(64)
    let chain = '0x1'
    window.sent = []
    const zeroOwner = '0x' + '0'.repeat(64)
    const ownerOf = '0x' + '0'.repeat(24) + address.slice(2).toLowerCase()
    let minted = false
    window.ethereum = { async request({ method, params }) {
      switch (method) {
        case 'eth_requestAccounts': case 'eth_accounts': return [address]
        case 'eth_chainId': return chain
        case 'wallet_switchEthereumChain': chain = params[0].chainId; return null
        case 'eth_getCode': return '0x'
        case 'eth_estimateGas': return '0x20000'
        case 'eth_gasPrice': return '0x3b9aca00'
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
  await page.goto('/?testmint=1&pet=3')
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
  // publicMint(uint256,bytes) selector
  expect(tx.data.startsWith('0x0ed89c01')).toBe(true)
  await expect(page.getByRole('link', { name: 'View transaction' })).toHaveAttribute('href', /sepolia\.etherscan\.io\/tx\/0x/)
})
