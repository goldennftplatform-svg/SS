import { expect, test } from '@playwright/test'

// A winning 16-stripe route on the starting town's standard lawn.
const grove = [
  ['right', 1], ['down', 31], ['up', 1], ['left', 0],
  ['down', 18], ['right', 20], ['up', 8], ['down', 26],
  ['right', 28], ['down', 34], ['up', 4], ['left', 3],
  ['down', 15], ['right', 17], ['up', 5], ['down', 23],
]

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({
      dialogueSeen: ['intro', 'dispatch'],
      recurringCustomers: { 0: { modes: ['yard'], active: false } },
    }))
  })
})

async function startDispatch(page, isMobile) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hello, House of Cedar Fox.' })).toBeVisible()
  await expect(page.locator('.scuph-shell')).toHaveCount(0)
  const start = page.getByRole('button', { name: /start game/i })
  if (isMobile) await start.tap()
  else await start.press('Enter')
  await page.getByRole('button', { name: /play mower maze/i }).click()
  await expect(page.getByRole('heading', { name: 'Clear the sacred grove.' })).toBeVisible()
}

async function mow(page, isMobile, moves) {
  for (const [index, [direction, destination]] of moves.entries()) {
    const button = page.getByRole('button', { name: `Mow ${direction}` })
    if (isMobile) await button.tap()
    else await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`)
    if (index < moves.length - 1) {
      await expect(page.locator('.mow-board > div').nth(destination).getByRole('img', { name: 'Mower' })).toBeVisible()
    }
  }
}

test('a profitable dispatch celebrates the receipt, new customer and HQ', async ({ page, isMobile, request }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await startDispatch(page, isMobile)
  const sprite = await request.get('/assets/brand/olympus-burst.png')
  expect(sprite.headers()['content-type']).toContain('image/png')
  await mow(page, isMobile, grove)
  const receipt = page.getByRole('region', { name: 'Simulated job receipt' })
  await expect(receipt.locator('.business-profit')).toHaveText('$118')
  await expect(page.getByRole('region', { name: 'Empire milestones' })).toContainText('Recurring customer signed')
  await expect(page.getByRole('region', { name: 'Empire milestones' })).toContainText('HQ upgraded · Neighborhood depot')
  const oracle = page.getByRole('dialog')
  await expect(oracle).toBeVisible()
  // One click can finish typing; the next advances the dialogue.
  for (let i = 0; i < 12 && await oracle.isVisible(); i++) {
    await oracle.getByRole('button').click()
  }
  await expect(oracle).toBeHidden()
  await expect(receipt.locator('.profit-burst')).toHaveCount(1)
  if (isMobile) await expect(receipt.locator('.profit-burst')).toBeHidden()
  else await expect(receipt.locator('.profit-burst')).toBeVisible()
  await page.getByRole('button', { name: /see your upgraded hq/i }).click()
  await expect(page.getByRole('heading', { name: 'Neighborhood depot' })).toBeVisible()
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fits).toBe(true)
  expect(errors).toEqual([])
})

test('a loss shows its receipt without celebratory effects', async ({ page, isMobile }) => {
  await startDispatch(page, isMobile)
  await mow(page, isMobile, Array.from({ length: 20 }, (_, i) => i % 2 ? ['left', 0] : ['right', 1]))
  await expect(page.getByRole('region', { name: 'Simulated job receipt' }).locator('.business-loss')).toBeVisible()
  await expect(page.locator('.olympus-burst')).toHaveCount(0)
})
