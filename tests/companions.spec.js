import { expect, test } from '@playwright/test'

// Daily trail guest, shared companion card/deep link, and the privacy rules
// around private notes. Runs on both configured projects (desktop + mobile).

const CANONICAL = 'https://goldennftplatform-svg.github.io/SS/'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/lore/health',route=>route.fulfill({json:{ok:false}}))
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({
      dialogueSeen: ['intro', 'dispatch'],
      recurringCustomers: { 0: { modes: ['yard'], active: false } },
    }))
  })
})

async function boot(page, path = '/') {
  await page.goto(path)
  await page.getByRole('button', { name: /start game/i }).click()
}

test('the daily trail guest is today’s deterministic token', async ({ page }) => {
  await boot(page)
  const expected = await page.evaluate(() => 1 + ((Math.floor(Date.now() / 86400000) * 997 % 2222 + 2222) % 2222))
  const guest = page.locator('.trail-guest')
  await expect(guest).toBeVisible()
  await expect(guest.getByText(/New guest at 00:00 UTC/)).toBeVisible()
  const label = await guest.locator('div > span').first().innerText()
  const shown = Number(label.match(/#(\d{4})/)?.[1])
  expect(shown).toBe(expected)
  await guest.getByRole('button', { name: /^Meet .+ →$/ }).click()
  await expect(page.getByRole('dialog').locator('.fieldlog-head .fieldlog-eyebrow')).toHaveText(`FIELD LOG · #${String(shown).padStart(4, '0')}`)
})

test('a shared #2222 link opens the canonical card and PNG', async ({ page }) => {
  await boot(page, '/?companion=2222')
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.fieldlog-head .fieldlog-eyebrow')).toHaveText('FIELD LOG · #2222')
  // Opening a shared link must never equip that companion.
  await expect(dialog.getByRole('button', { name: /^Choose .+ as companion$/ })).toBeVisible()

  await dialog.getByRole('button', { name: 'Share companion' }).click()
  const image = dialog.locator('.companion-share img')
  await expect(image).toBeVisible({ timeout: 20_000 })
  await expect(image).toHaveAttribute('src', /^blob:/)
  await expect(image).toHaveAttribute('width', '1200')
  await expect(image).toHaveAttribute('height', '630')
  await expect(dialog.getByRole('link', { name: 'Save PNG' })).toHaveAttribute('download', /^EVERPAK-2222-.+\.png$/)
  await expect(dialog.locator('.companion-share [role=status]')).toHaveText(/Only the portrait and public story are shared/)
  await expect(dialog.getByLabel('Companion link')).toHaveValue(`${CANONICAL}?companion=2222`)

  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page).not.toHaveURL(/companion=/)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('scuph-safari-save-v1') || 'null'))
  expect(stored?.companionPfp ?? 1).not.toBe(2222)
})

test('private notes and the page URL stay out of live requests and shares', async ({ page }) => {
  const sent = []
  await page.route('**/api/lore/health', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ollama: true }),
  }))
  await page.route('**/api/lore/**/chat', route => {
    sent.push(route.request().postData() || '')
    return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: '{"delta":"The trail smells of pine and rain."}\n' })
  })

  await boot(page, '/?companion=2222')
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.fieldlog-uplink')).toHaveText(/Live uplink/, { timeout: 10_000 })

  const input = dialog.getByLabel(/your question/i)
  await input.fill('Remember that the blue lantern is my secret')
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.locator('.fieldlog-msg.assistant p').last()).toContainText(/remember that/i)
  expect(sent).toHaveLength(0)

  await dialog.locator('.bond-book summary', { hasText: 'Your notes' }).click()
  await expect(dialog.locator('.bond-book').getByText(/the blue lantern is my secret/i)).toBeVisible()

  await input.fill('What is the weather like on the trail today?')
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.locator('.fieldlog-msg.assistant p').last()).toContainText(/pine and rain/i)
  expect(sent.length).toBeGreaterThan(0)
  for (const body of sent) {
    expect(body).not.toContain('blue lantern')
    expect(body).not.toContain('companion=')
  }

  await dialog.getByRole('button', { name: 'Share companion' }).click()
  const link = dialog.getByLabel('Companion link')
  await expect(link).toHaveValue(`${CANONICAL}?companion=2222`)
  await expect(link).not.toHaveValue(/blue lantern|companion=2222&/)
})
