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

async function startCampaign(page, isMobile) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hello, House of Cedar Fox.' })).toBeVisible()
  await expect(page.locator('.scuph-shell')).toHaveCount(0)
  const start = page.getByRole('button', { name: /start game/i })
  if (isMobile) await start.tap()
  else await start.press('Enter')
}

async function startDispatch(page, isMobile) {
  await startCampaign(page, isMobile)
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
  await expect(page.getByText(/Fuel over budget.*\$12 to profit/)).toBeVisible()
  await expect(page.locator('.olympus-burst')).toHaveCount(0)
})

test('the ridge shortcut changes the course, service clock, and receipt', async ({ page, isMobile }) => {
  await page.clock.install()
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: /play ebike route/i }).click()
  await expect(page.getByRole('button', { name: /main road/i })).toBeVisible()
  await page.getByRole('button', { name: /ridge shortcut/i }).click()
  await expect(page.locator('.stop-order')).toContainText('RIDGE SHORTCUT')
  await page.clock.runFor(11000)
  await expect(page.getByText('4s off the service clock')).toBeVisible()
  await page.getByRole('button', { name: /open gate/i }).click()
  await page.clock.runFor(24000)
  await expect(page.getByText(/Shortcut travel savings.*\+\$4 to profit/)).toBeVisible()
  await expect(page.getByText(/Shortcut repairs.*\$27 to profit/)).toBeVisible()
})

test('a steady walk earns the pack premium with a five-whistle budget', async ({ page, isMobile }) => {
  await page.clock.install()
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: /play pack walk/i }).click()
  await page.getByRole('button', { name: /steady walk/i }).click()
  const course = [0, 2, 2, 2, 0, 0, 0, 2, 2]
  const timer = page.getByRole('progressbar', { name: 'Time until the obstacle' })
  const remaining = () => timer.evaluate(progress => Math.ceil(progress.value * 1000))
  let lane = 1
  for (const [leg, target] of course.entries()) {
    while (lane !== target) {
      await page.getByRole('button', { name: lane < target ? 'Walk right' : 'Walk left' }).click()
      lane += Math.sign(target - lane)
    }
    if ([3, 4, 5, 7, 8].includes(leg)) {
      await page.clock.runFor(Math.max(0, (await remaining()) - 900))
      await page.getByRole('button', { name: /heel!/i }).click()
      await expect(page.getByRole('button', { name: /pack at heel/i })).toBeDisabled()
    }
    await page.clock.runFor((await remaining()) + 60)
    if (leg < course.length - 1) await expect(page.getByText(`${leg+1}/9 clean passes`)).toBeVisible()
  }
  await expect(page.getByText(/Steady-pace labor.*\$9 to profit/)).toBeVisible()
  await expect(page.getByText(/Pack cohesion premium.*\+\$12 to profit/)).toBeVisible()
})

test('the $SCUPH page previews the pet collection behind a locked mint', async ({ page, isMobile }) => {
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Olympus Companions' })).toBeVisible()
  await expect(page.getByRole('button', { name: /mint locked/i })).toBeDisabled()
  const portrait = page.locator('.pet-card .pet-portrait')
  const before = await portrait.getAttribute('aria-label')
  expect(before).toContain('Legendary rarity')
  await page.getByRole('button', { name: 'Next companion' }).click()
  await expect(portrait).not.toHaveAttribute('aria-label', before)
  await page.getByRole('button', { name: /preview the mint/i }).click()
  const preview = page.getByRole('region', { name: 'Mint preview' })
  await expect(preview).toContainText('Preview only')
  await expect(preview).toContainText('Ethereum ERC-721 · planned')
  await expect(preview).toContainText('$SCUPH on Solana · planned')
  await expect(preview).toContainText('No order is created and no funds move.')
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fits).toBe(true)
})

test('the locked mint previews LITEcrib and TRIXmoji wallet entry without connecting', async ({ page, isMobile }) => {
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  const flow = page.getByRole('region', { name: 'Mint flow preview' })
  await expect(flow).toBeVisible()
  await expect(page.getByRole('button', { name: /mint locked/i })).toBeDisabled()
  await expect(flow).toContainText('LITEcrib')
  await expect(flow).toContainText('TRIXmoji')
  await expect(flow.getByRole('button', { name: /preview next step/i })).toBeDisabled()
  await flow.getByRole('button', { name: /LITEcrib/ }).click()
  await flow.getByRole('button', { name: /preview next step/i }).click()
  await expect(flow).toContainText('Confirm your companion')
  await flow.getByRole('button', { name: /preview next step/i }).click()
  await expect(flow).toContainText('Pay in')
  await flow.getByRole('button', { name: 'Native SOL', exact: true }).click()
  await expect(flow).toContainText('Exact SOL quote before payment')
  await page.getByRole('button', { name: /preview the mint/i }).click()
  await expect(page.getByRole('region', { name: 'Mint preview', exact: true })).toContainText('Native SOL on Solana')
  await flow.getByRole('button', { name: /preview next step/i }).click()
  await expect(flow).toContainText('Preview delivered')
  await expect(flow).toContainText('no wallet connects')
  const walletGlobals = await page.evaluate(() => [window.ethereum, window.solana, window.phantom].filter(Boolean).length)
  expect(walletGlobals).toBe(0)
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fits).toBe(true)
})

test('the deterministic companion portrait equips as a player PFP preview', async ({ page, isMobile }) => {
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: 'CHARACTERS', exact: true }).click()
  const pfp = page.getByRole('region', { name: 'Companion PFP' })
  await expect(pfp).toBeVisible()
  await expect(pfp.locator('.pet-portrait')).toHaveAttribute('aria-label', /rarity/)
  await pfp.getByLabel('Token ID').fill('2222')
  await pfp.getByRole('button', { name: 'Equip preview' }).click()
  await expect(pfp).toContainText('Argos Eternal')
  await expect(pfp).toContainText('Bitcoin')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
