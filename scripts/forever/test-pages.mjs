import {chromium,expect} from '@playwright/test'
import {preview} from 'vite'

const server=process.argv[2]?null:await preview({configFile:false,base:'/SS/',preview:{host:'127.0.0.1',port:18742,strictPort:true}})
const base='http://127.0.0.1:18742/SS/'
const browser=await chromium.launch()
try{
 for(const url of process.argv[2]?[process.argv[2]]:[base+'forever/',base+'special/']){
  const special=url.endsWith('/special/')
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.on('pageerror',error=>console.error(error.message))
  await page.addInitScript(prefix=>{
    if(localStorage.getItem('scuph-rider-v1'))return
    localStorage.setItem('scuph-rider-v1','production')
    localStorage.setItem('scuph-safari-save-v1','production')
    localStorage.setItem(prefix+'scuph-rider-v1',JSON.stringify({name:'Test Rider'}))
    localStorage.setItem(prefix+'scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch'],companionPfp:2222}))
  },special?'scuph-special:':'scuph-sepolia:')
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const play=page.getByRole('button',{name:/start game/i})
  await expect(play).toBeVisible({timeout:30000})
  if(special)await expect(page.getByText('SEPOLIA · SPECIAL EDITION')).toBeVisible()
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL===new URL('sw.js',location.href).href,null,{timeout:30000})
  await page.context().setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await play.click({timeout:15000})
  await page.locator('.camp-bond').getByText(/Field Log/).click({timeout:10000})
  await expect(page.locator('.fieldlog-head')).toContainText('#2222')
  await page.getByRole('button',{name:/favorite food/i}).click()
  const last=page.locator('.fieldlog-msg.assistant p').last()
  await expect(last).toContainText('sunbeam crisps')
  await page.getByLabel('Your question').fill('Why?')
  await page.getByRole('button',{name:'Send',exact:true}).click()
  await expect(last).toContainText('last crumb')
  expect(await page.evaluate(()=>['scuph-rider-v1','scuph-safari-save-v1'].map(k=>localStorage.getItem(k)))).toEqual(['production','production'])
  console.log(url,'verified launch, offline reload, companion #2222, favorite food, follow-up and isolated saves')
  await page.close()
 }
}finally{
  await browser.close()
  server?.httpServer.close()
}
