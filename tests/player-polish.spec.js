import {test,expect} from '@playwright/test'

async function start(page,freshURL){
  if(freshURL){
    // Replace Playwright's about:blank history entry to model a direct launch.
    await page.evaluate(url=>location.replace(url),freshURL)
    await page.waitForURL(freshURL)
    expect(await page.evaluate(()=>history.length)).toBe(1)
  }else await page.goto('/')
  await page.evaluate(()=>localStorage.setItem('scuph-safari-save-v1',JSON.stringify({
    level:4,coins:478,activeCharacter:'cleo-litterly',companionPfp:777,dialogueSeen:['intro','dispatch'],
  })))
  await page.locator('#boot-start').click()
  await expect(page.locator('.camp-lead img')).toHaveAttribute('src',/cleo-litterly/)
}

test('camp uses the chosen pet and local account links preserve the campaign',async({page})=>{
  await start(page)
  await expect(page.locator('.camp-scout svg')).toHaveAttribute('aria-label',/Lucky/)
  await expect(page.locator('.olympus-camp .pixel-hero-frame')).toHaveCount(0)
  const toggle=page.getByRole('button',{name:/Player account/})
  await toggle.click()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await toggle.click()
  await page.locator('#player-options').getByText('Name your house').click()
  await page.getByLabel('House name',{exact:true}).fill('Dawn')
  await page.getByRole('button',{name:'Save house name'}).click()
  await expect(toggle).toContainText('House of Dawn')
  await toggle.click()
  await page.locator('#player-options').getByText('Switch rider').click()
  await expect(page.locator('.character-card')).toHaveCount(12)
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('scuph-safari-save-v1')).coins)).toBe(478)
})

test('first Back keeps the game running; second Back leaves for the previous page',async({page})=>{
  await page.goto('/assets/brand/olympus-crest.svg')
  await start(page)
  await page.goBack()
  await expect(page.locator('.exit-notice')).toBeVisible()
  await page.getByRole('button',{name:'Keep playing'}).click()
  await expect(page.locator('.exit-notice')).toBeHidden()
  await page.goBack()
  await expect(page.locator('.exit-notice')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/olympus-crest.svg$/)
})

test('fresh tab re-arms Back after timeout and returns to title on double Back',async({page,baseURL})=>{
  await start(page,baseURL+'/')
  await page.goBack()
  const toast=page.locator('.exit-notice')
  await expect(toast).toBeVisible()
  await expect(toast).toBeHidden({timeout:5000})
  await page.goBack()
  await expect(toast).toBeVisible()
  await page.goBack()
  await expect(page.locator('#boot-start')).toBeVisible()
})

test('queue, cancel and automatically dispatch the next fetch',async({page})=>{
  await page.clock.install()
  await start(page)
  await page.getByRole('button',{name:/play fetch relay/i}).click()
  const relic=n=>page.getByRole('button',{name:new RegExp(`Relic ${n},`)})
  for(const n of [6,4,5,2])await relic(n).click()
  await expect(relic(2)).toHaveAttribute('data-state','Next')
  await relic(2).click()
  await expect(relic(2)).toHaveAttribute('data-state','Field')
  await relic(1).click()
  await page.clock.runFor(4900)
  await expect(relic(1)).toHaveAttribute('data-state',/Marked|Carried/)
})
