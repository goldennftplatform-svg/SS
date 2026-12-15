import { test,expect } from '@playwright/test'

test('personal notes persist but are never part of a hosted turn',async({page})=>{
  const requests=[]
  await page.route('**/api/lore/health',route=>route.fulfill({json:{ok:true}}))
  await page.route('**/api/lore/*/chat',route=>{
    requests.push(route.request().postDataJSON())
    return route.fulfill({body:'{"delta":"Hello, friend."}\n',contentType:'application/x-ndjson'})
  })
  await page.goto('/')
  await page.evaluate(()=>{
    localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
    localStorage.setItem('scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch']}))
  })
  const open=async()=>{
    await page.reload()
    await page.getByRole('button',{name:/start game/i}).click()
    await page.locator('.camp-bond').getByText(/Field Log/).click()
    await expect(page.locator('.fieldlog-uplink')).toHaveText(/live uplink/i)
  }
  const send=async text=>{
    await page.getByLabel('Your question').fill(text)
    await page.getByRole('button',{name:'Send',exact:true}).click()
  }
  await open()
  await send('Remember that my favorite snack is apricot jam')
  await expect(page.locator('.fieldlog-msg.assistant')).toContainText('I’ll remember')
  await open()
  await send('What did I tell you?')
  await expect(page.locator('.fieldlog-msg.assistant')).toContainText('apricot jam')
  await send('How are you?')
  await expect(page.locator('.fieldlog-msg.assistant p').last()).toHaveText('Hello, friend.')
  expect(requests).toHaveLength(1)
  expect(JSON.stringify(requests)).not.toContain('apricot')
  await page.getByText(/Your notes · 1/).click()
  await page.getByRole('button',{name:'Forget'}).click()
  await open()
  await expect(page.getByText(/Your notes · 0/)).toBeVisible()
})

test('a park round unlocks a personal chapter that survives reload and switching pets',async({page})=>{
  await page.clock.install()
  await page.goto('/')
  await page.evaluate(()=>{
    localStorage.setItem('scuph-rider-v1', JSON.stringify({name:'Cedar Fox'}))
    localStorage.setItem('scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch']}))
  })
  await page.route('**/api/lore/**',route=>route.fulfill({status:503}))
  const button=name=>page.getByRole('button',{name})
  await page.reload()
  await button(/start game/i).click()
  await button(/choose companion/i).click()
  await button(/view lucky, token 777/i).click()
  await button(/play fetch with lucky/i).click()
  for(let n=0;n<6;n++){
    await button(/pull frisbee/i).click()
    await page.clock.runFor(1850)
  }
  await button(/bank the spin/i).click()
  await expect(page.locator('.companion-round-result')).toContainText('Chapter unlocked')
  await button(/← Collection/).click()
  await page.reload()
  await button(/start game/i).click()
  await expect(page.locator('.camp-bond')).toContainText('Lucky · Familiar')
  await button(/field log · 1\/4/i).click()
  const journal=page.getByRole('region',{name:'Our story'})
  await journal.getByText(/1\. A place beside me/).click()
  await expect(journal).toContainText('We played Classic Fetch')
  await button(/do you remember me/i).click()
  await page.clock.runFor(2500)
  await expect(page.locator('.fieldlog-msg.assistant')).toContainText('Classic Fetch')
  await button(/^close$/i).click()
  await button(/choose companion/i).click()
  await button(/view maple, token 1$/i).click()
  await button(/open field log/i).click()
  await expect(journal).toContainText('Just met')
  await expect(journal).not.toContainText('Classic Fetch')
})
