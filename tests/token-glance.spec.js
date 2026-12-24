import { test, expect } from '@playwright/test'

test('the $SCUPH page leads with a friendly glanceable summary and folds technical detail', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({ dialogueSeen: ['intro', 'dispatch'] }))
  })
  await page.goto('/')
  await page.locator('#boot-start').click()
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()

  await expect(page.getByText('🎮 Free to play')).toBeVisible()
  await expect(page.getByText('Game coins are rewards, not $SCUPH.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Back up my save/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Keep your campaign forever' })).toBeVisible()

  const folds = page.locator('.token-screen details.token-fold')
  expect(await folds.count()).toBeGreaterThanOrEqual(4)
  expect(await page.locator('.token-screen details.token-fold[open]').count()).toBe(0)
  await expect(page.locator('.save-anchor-status')).not.toContainText('0x')

  const visible = await page.locator('.token-screen').innerText()
  expect(visible.length).toBeLessThan(3600)

  // Full disclosures remain one tap away.
  await folds.first().locator('summary').click()
  await expect(page.getByText('Game coins are in-game reward tokens.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
