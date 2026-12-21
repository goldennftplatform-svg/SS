import {test,expect} from '@playwright/test'
import {PLAYERS} from '../src/data/players.js'

const read = page=>page.evaluate(()=>JSON.parse(localStorage.getItem('scuph-safari-save-v1')))
const start = async page=>page.getByRole('button',{name:'Start game'}).click()
test('new player: untimed cleanup, encounter, catch, story, camp and return',async({page,isMobile})=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.FIRST_RUN_URL || '/')
  await start(page)
  const press=async name=>{
    const button=page.getByRole('button',{name})
    await expect(button).toBeInViewport({ratio:.9})
    if(isMobile)await button.tap()
    else await button.click()
  }
  await expect(page.locator('.field-hero img')).toHaveAttribute('alt','Cyrus Vale')
  await expect(page.locator('.timer')).toHaveCount(0)
  await expect(page.locator('.yard-friend')).toHaveCount(0)
  for(let i=1;i<=3;i++){
    await press(`Scoop pile ${i}`)
    await expect(page.locator('.guide-brief')).toContainText(`${i}/3 piles`)
    await expect(page.locator('.yard-friend svg')).toHaveAttribute('aria-label',/Maple/)
  }
  await press(/BIKE · UNLOAD/)
  await expect(page.locator('.guide-brief')).toContainText('Cleanup saved!')
  expect((await read(page)).routesCompleted).toBe(1)
  await page.reload()
  await start(page)
  await press('Tap here')
  await press(/Read our Field Log/)
  await expect(page.locator('.fieldlog-head')).toContainText('#0001')
  await expect(page.getByRole('region',{name:'Our story'})).toContainText('2 games')
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await expect(page.locator('.camp-status')).toContainText('Cyrus Vale')
  const save=await read(page)
  expect(save.firstRun.steps).toEqual(['job','catch','log'])
  expect(save.funnel.map(x=>x.e)).toEqual(['boot','start','firstRun:start','move','encounter','step:job','boot','start','return','step:catch','step:log','firstRun:complete'])
  expect(save.parkPerks.spins).toBe(0)
  expect(save.companionPlay.catches).toBe(1)
  expect(save.routeRecords).toEqual({})
  expect(save.visitStreak).toBe(1)
  await page.reload()
  await start(page)
  await expect(page.locator('.camp-bond')).toContainText('Maple')
  expect((await read(page)).routesCompleted).toBe(1)
  expect(errors).toEqual([])
})

test('skip opens camp without awarding steps, coins or a companion',async({page})=>{
  await page.goto('/')
  await start(page)
  await page.getByRole('button',{name:'Skip',exact:true}).click()
  await expect(page.locator('.camp-status')).toContainText('Cyrus Vale')
  const save=await read(page)
  expect(save.firstRun.completed).toBe(true)
  expect(save.firstRun.steps).toEqual([])
  expect(save.coins).toBe(120)
  expect(save.companionPfp).toBeNull()
})

test('pet-era veteran keeps level, balance and can play as each human',async({page})=>{
  await page.goto('/')
  await page.evaluate(()=>localStorage.setItem('scuph-safari-save-v1',JSON.stringify({
    activeCharacter:'duchess-litterly',level:12,coins:789,dialogueSeen:['intro','dispatch'],
  })))
  await start(page)
  await expect(page.locator('.camp-status')).toContainText('Cleo Litterly')
  await page.getByRole('button',{name:'CHARACTERS',exact:true}).click()
  await expect(page.locator('.character-card')).toHaveCount(12)
  for(const player of PLAYERS){
    const card=page.locator('.character-card').filter({hasText:player.name})
    await card.click()
    await expect(page.locator('.portrait-large img')).toHaveJSProperty('naturalWidth',96)
    await page.getByRole('button',{name:'Select Character',exact:true}).click()
    await expect(card).toHaveClass(/selected/)
    expect((await read(page)).activeCharacter).toBe(player.id)
  }
  expect((await read(page)).coins).toBe(789)
  await page.getByRole('button',{name:'CAMPAIGN MAP',exact:true}).click()
  await expect(page.locator('.atlas-hero img')).toHaveAttribute('alt','Livia Lark')
})
