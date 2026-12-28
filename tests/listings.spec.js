import { expect, test } from '@playwright/test'

async function startCampaign(page, isMobile) {
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({ dialogueSeen: ['intro', 'dispatch'] }))
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hello, House of Cedar Fox.' })).toBeVisible()
  const start = page.getByRole('button', { name: /start game/i })
  if (isMobile) await start.tap()
  else await start.press('Enter')
  await expect(page.locator('.scuph-shell')).toBeVisible()
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  await expect(page.locator('.pet-stage')).toBeVisible()
}

async function jumpTo(page, id, isMobile) {
  const input = page.locator('.pet-jump input')
  await input.fill(String(id))
  const go = page.getByRole('button', { name: 'Go', exact: true })
  if (isMobile) await go.tap()
  else await go.click()
}

test('no listing requests or badges while the marketplace hook is dormant', async ({ page, isMobile }) => {
  const external = []
  page.on('request', req => {
    if (/api\.opensea\.io|trixmoji/i.test(req.url())) external.push(req.url())
  })
  await startCampaign(page, isMobile)
  await expect(page.locator('.listing-badge')).toHaveCount(0)
  expect(external).toEqual([])
})

test('a listed companion shows tiny OpenSea and TRIXmoji badges together, publicly', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    window.__SCUPH_LISTINGS__ = {
      '3': {
        opensea: { url: 'https://opensea.io/assets/ethereum/0xabc/3' },
        trixmoji: { url: 'https://trixmoji.example/companion/3' },
      },
    }
  })
  await startCampaign(page, isMobile)
  const art = page.locator('.pet-art')
  await jumpTo(page, 3, isMobile)
  await expect(art.getByRole('link', { name: 'Listed on OpenSea' })).toHaveAttribute('href', 'https://opensea.io/assets/ethereum/0xabc/3')
  await expect(art.getByRole('link', { name: 'Listed on TRIXmoji' })).toHaveAttribute('href', 'https://trixmoji.example/companion/3')
  await expect(art.locator('.listing-badge')).toHaveCount(2)
  await expect(art.getByRole('link', { name: 'Listed on OpenSea' })).toHaveAttribute('target', '_blank')
  await expect(page.locator('.pet-thumb').filter({ hasText: '#3' }).locator('.listing-badge')).toHaveCount(2)
  await expect(page.locator('.pet-thumb').filter({ hasText: '#1' }).locator('.listing-badge')).toHaveCount(0)

  // Field Log shows the same badges; they stay outside the exported portrait SVG.
  const openLog = page.locator('.fieldlog-open')
  if (isMobile) await openLog.tap()
  else await openLog.click()
  const log = page.getByRole('dialog')
  await expect(log.getByRole('link', { name: 'Listed on OpenSea' })).toBeVisible()
  await expect(log.getByRole('link', { name: 'Listed on TRIXmoji' })).toBeVisible()
  await expect(log.locator('svg.fieldlog-art .listing-badge')).toHaveCount(0)
  await log.getByRole('button', { name: 'Close' }).click()

  // Unlisted companions stay clean.
  await jumpTo(page, 4, isMobile)
  await expect(art.locator('.listing-badge')).toHaveCount(0)
})
