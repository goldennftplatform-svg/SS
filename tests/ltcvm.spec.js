import { test, expect } from '@playwright/test'

test('basic wallet preference survives reload without requesting external wallets', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({name:'Cedar Fox'}))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({dialogueSeen:['intro','dispatch']}))
    window.calls = []
    window.ethereum = {request: () => window.calls.push('ethereum')}
    window.phantom = {solana:{connect: () => window.calls.push('solana')}}
  })
  const open = async () => {
    await page.goto('/')
    await page.getByRole('button',{name:/start game/i}).click()
    await page.getByRole('button',{name:'$SCUPH',exact:true}).click()
  }
  await open()
  const basic = page.getByRole('button',{name:/LTCvm basic/})
  await basic.click()
  const panel = page.getByRole('region',{name:'LTCvm preview'})
  await panel.getByRole('button').click()
  await expect(panel).toContainText('support is pending')
  expect(await page.evaluate(()=>window.calls)).toEqual([])
  await page.addInitScript(() => {
    window.mints = []
    window.scuphLtcvmPreview = { getCapabilities: async () => ({
      litecoin:{canSend:true}, solana:{network:'mainnet-beta',receivableMints:window.mints}
    }) }
  })
  await open()
  await expect(basic).toHaveAttribute('aria-pressed','true')
  await panel.getByRole('button').click()
  await expect(panel).toContainText('cannot receive Solana')
  await page.evaluate(()=>window.mints.push(document.querySelector('.token-screen code').textContent))
  await panel.getByRole('button').click()
  await expect(panel).toContainText('exchanges are still disabled')
  expect(await page.evaluate(()=>window.calls)).toEqual([])
  await page.getByRole('button',{name:'External wallets'}).click()
  await expect(panel).toHaveCount(0)
})
