import {chromium,expect} from '@playwright/test'
import {preview} from 'vite'
import {special} from './read-sepolia.mjs'

const server=process.argv[2]?null:await preview({configFile:false,base:'/SS/',preview:{host:'127.0.0.1',port:18742,strictPort:true}})
const base='http://127.0.0.1:18742/SS/'
const browser=await chromium.launch()
try{
 for(const url of process.argv[2]?[process.argv[2]]:[base+'forever/',base+'onchain/',base]){
   const archive=url.endsWith('/forever/')
   const onchain=url.endsWith('/onchain/')
   const prefix=archive?'scuph-sepolia:':url.endsWith('/onchain/')?'scuph-special:':''
   const other=prefix?'':'scuph-special:'
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.on('pageerror',error=>console.error(error.message))
   await page.addInitScript(({prefix,other})=>{
     if(localStorage.getItem(other+'scuph-rider-v1'))return
     localStorage.setItem(other+'scuph-rider-v1','production')
     localStorage.setItem(other+'scuph-safari-save-v1','production')
    localStorage.setItem(prefix+'scuph-rider-v1',JSON.stringify({name:'Test Rider'}))
    localStorage.setItem(prefix+'scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch'],companionPfp:2222}))
   },{prefix,other})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const play=page.getByRole('button',{name:/start game/i})
   await expect(play).toBeVisible({timeout:30000})
   if(onchain){
     expect(await page.evaluate(()=>window.everpak.release)).toBe(special.release)
     await page.click('#boot-proof')
     await expect(page.locator('#proof-sha')).toHaveText(special.release)
     await expect(page.locator('#proof-status')).toContainText(`${special.count} pieces`)
     await page.keyboard.press('Escape')
   } else if(!archive){
     expect(await page.evaluate(()=>!!window.everpak)).toBe(false)
     await page.click('#boot-proof')
     await expect(page.locator('#proof-home')).toHaveAttribute('href',/\/SS\/onchain\/$/)
     await page.keyboard.press('Escape')
   }
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL===new URL('sw.js',location.href).href,null,{timeout:30000})
  await page.context().setOffline(true)
   await page.reload({waitUntil:'domcontentloaded'})
   if(onchain)await expect(page.locator('#proof-status')).toContainText('recovered from Sepolia earlier')
   await play.click({timeout:15000})
   if(!archive) {
      await expect(page.locator('.camp-status')).toContainText('Cyrus Vale')
      await expect(page.locator('.camp-lead img')).toHaveJSProperty('naturalWidth',96)
      await expect(page.locator('.camp-scout .pet-portrait')).toHaveAttribute('aria-label',/Argos Eternal/)
      await page.locator('.player-toggle').click()
      await expect(page.locator('#player-options')).toBeVisible()
      await page.keyboard.press('Escape')
   }
  await page.locator('.camp-bond').getByText(/Field Log/).click({timeout:10000})
  await expect(page.locator('.fieldlog-head')).toContainText('#2222')
  await page.getByRole('button',{name:/favorite food/i}).click()
  const last=page.locator('.fieldlog-msg.assistant p').last()
  await expect(last).toContainText('sunbeam crisps')
  await page.getByLabel('Your question').fill('Why?')
  await page.getByRole('button',{name:'Send',exact:true}).click()
  await expect(last).toContainText('last crumb')
   expect(await page.evaluate(other=>['scuph-rider-v1','scuph-safari-save-v1'].map(k=>localStorage.getItem(other+k)),other)).toEqual(['production','production'])
  console.log(url,'verified launch, offline reload, companion #2222, favorite food, follow-up and isolated saves')
  await page.close()
 }
}finally{
  await browser.close()
  server?.httpServer.close()
}
