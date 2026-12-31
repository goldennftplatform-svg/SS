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

async function startCampaign(page, isMobile, upgrades) {
  await page.goto('/')
  if(upgrades) await page.evaluate(upgrades=>{
    const key='scuph-safari-save-v1'
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),upgrades}))
  },upgrades)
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
  await expect(page.locator('.dispatch-budget')).toContainText('16 prepaid · 4 reserve')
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

test('a failed dispatch write and upsell can each be retried exactly once', async ({page,isMobile})=>{
  await startDispatch(page,isMobile)
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('scuph-safari-save-v1')))
  const before=await read()
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem
    window.blockSave=true
    Storage.prototype.setItem=function(k,v){
      if(window.blockSave && k==='scuph-safari-save-v1') throw new DOMException('Full','QuotaExceededError')
      return write.call(this,k,v)
    }
  })
  await mow(page,isMobile,grove)
  await expect(page.getByRole('alert')).toContainText('Could not save')
  await expect(page.locator('.rewards-grid')).toHaveCount(0)
  expect(await read()).toEqual(before)
  const retry=page.getByRole('button',{name:'Retry save'})
  await retry.click()
  expect(await read()).toEqual(before)
  await page.evaluate(()=>window.blockSave=false)
  await retry.click()
  await expect(page.locator('.rewards-grid')).toBeVisible()
  const saved=await read()
  expect(saved.routesCompleted).toBe(1)
  const dialog=page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  for(let i=0;i<40 && await dialog.isVisible();i++)await dialog.getByRole('button').click()
  await expect(dialog).toBeHidden()
  const offer=page.getByRole('button',{name:/offer the seasonal plan/i})
  await page.evaluate(()=>window.blockSave=true)
  await offer.click()
  await expect(page.locator('.upsell-result')).toHaveCount(0)
  expect(await read()).toEqual(saved)
  await page.evaluate(()=>window.blockSave=false)
  await offer.click()
  await expect(page.locator('.upsell-result')).toContainText('+30 coins')
  expect((await read()).coins).toBe(saved.coins+30)
})

test('a loss shows its receipt without celebratory effects', async ({ page, isMobile }) => {
  await startDispatch(page, isMobile)
  await mow(page, isMobile, Array.from({ length: 20 }, (_, i) => i % 2 ? ['left', 0] : ['right', 1]))
  await expect(page.getByRole('region', { name: 'Simulated job receipt' }).locator('.business-loss')).toBeVisible()
  await expect(page.getByText(/Fuel over budget.*\$12 to profit/)).toBeVisible()
  await expect(page.locator('.olympus-burst')).toHaveCount(0)
})

test('a skim, jump and clean pass recharge the bike; a hit breaks the streak', async ({ page, isMobile }) => {
  const now = new Date('2026-12-01T12:00:00Z')
  await page.clock.install({ time: now })
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: /play ebike route/i }).click()
  await page.clock.pauseAt(new Date(+now + 60000))
  await page.getByRole('button', { name: /main road/i }).click()
  const hud = page.locator('.ride-hud-right')
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(240)
  await page.keyboard.up('ArrowRight')
  await page.clock.runFor(880)
  await expect(page.locator('.ride-banner')).toContainText('Fence skim')
  await page.keyboard.down('ArrowLeft')
  await page.clock.runFor(784)
  await page.keyboard.up('ArrowLeft')
  await expect(page.locator('.stop-order')).toContainText('Jump now!')
  await page.keyboard.press('Space')
  await page.clock.runFor(1650)
  await expect(hud).toContainText('3/9 clean')
  await expect(page.getByRole('button', { name: /Boost ×3/ })).toBeEnabled()
  await page.keyboard.press('Shift')
  await page.clock.runFor(1300)
  await expect(hud).toContainText('0/9 clean')
})

test('one thumb swipe reaches the shortcut opening', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch device')
  await page.clock.install()
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: /play ebike route/i }).tap()
  await page.getByRole('button', { name: /ridge shortcut/i }).tap()
  const { x, y, width, height } = await page.locator('.ride-viewport').boundingBox()
  const touch = await page.context().newCDPSession(page)
  for (const [type, fraction] of [['touchStart', .3], ['touchMove', .7], ['touchEnd', null]]) {
    await touch.send('Input.dispatchTouchEvent', {
      type, touchPoints: fraction ? [{ x: x + width*fraction, y: y + height/2 }] : [],
    })
  }
  await page.clock.runFor(1000)
  await expect(page.locator('.ride-hud-right')).toContainText('1/9 clean')
})

test('the ridge shortcut changes the course, service clock, and receipt', async ({ page, isMobile }) => {
  await page.clock.install()
  await startCampaign(page, isMobile,{bag:5})
  await page.getByRole('button', { name: /play ebike route/i }).click()
  await expect(page.getByRole('button', { name: /main road/i })).toBeVisible()
  await page.getByRole('button', { name: /ridge shortcut/i }).click()
  await expect(page.locator('.stop-order')).toContainText('RIDGE SHORTCUT')
  await page.clock.runFor(11000)
  await expect(page.getByText('4s off the service clock')).toBeVisible()
  await page.getByRole('button', { name: /open gate/i }).click()
  await page.clock.runFor(800)
  await expect(page.locator('.bag-meter')).toContainText('/8')
  await page.clock.runFor(23200)
  await expect(page.getByText(/Shortcut travel savings.*\+\$4 to profit/)).toBeVisible()
  await expect(page.getByText(/Shortcut repairs.*\$27 to profit/)).toBeVisible()
})

test('a steady walk earns the pack premium with a five-whistle budget', async ({ page, isMobile }) => {
  await page.clock.install()
  await startCampaign(page, isMobile,{crew:4})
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
      if ([3, 5, 8].includes(leg)) await expect(page.locator('.pack-order')).toContainText('HEEL NOW!')
      await page.getByRole('button', { name: /heel!/i }).click()
      await expect(page.getByRole('button', { name: /pack at heel/i })).toBeDisabled()
    }
    await page.clock.runFor((await remaining()) + 60)
    if (leg < course.length - 1) await expect(page.getByText(`${leg+1}/9 clean passes`)).toBeVisible()
    if (leg===0 || leg===3) await expect(page.locator('.pack-walk [role=status]')).toContainText('+225 pts (includes +75 crew)')
  }
  await expect(page.getByText(/2025 walk pts/)).toBeVisible()
  await expect(page.getByText(/Steady-pace labor.*\$9 to profit/)).toBeVisible()
  await expect(page.getByText(/Pack cohesion premium.*\+\$12 to profit/)).toBeVisible()
})

test('relay clock stops showing the tip threshold once it is missed', async ({ page, isMobile }) => {
  await page.clock.install()
  await startCampaign(page, isMobile,{crew:4})
  await page.getByRole('button', { name: /play fetch relay/i }).click()
  await page.getByRole('button', { name: 'Relic 1, Field' }).click()
  await page.clock.runFor(23400)
  await expect(page.locator('.relay-hud')).toContainText('11s left')
  await expect(page.locator('.relay-hud')).toContainText('1/6 home')
  await expect(page.getByText(/195 pts per relic/)).toBeVisible()
  await page.clock.runFor(12500)
  await expect(page.getByText(/195 relay pts/)).toBeVisible()
})

test('the $SCUPH page previews the pet collection with a live testnet claim', async ({ page, isMobile }) => {
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Olympus Companions' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Claim this companion →' })).toHaveAttribute('href', /\?testmint=1&mode=scuph&pet=\d+/)
  await expect(page.getByText(/Mainnet mint opens later/)).toBeVisible()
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

test('the mainnet-locked mint previews LITEcrib and TRIXmoji wallet entry without connecting', async ({ page, isMobile }) => {
  await startCampaign(page, isMobile)
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  const flow = page.getByRole('region', { name: 'Mint flow preview' })
  await expect(flow).toBeVisible()
  await expect(page.getByRole('link', { name: 'Claim this companion →' })).toBeVisible()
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
