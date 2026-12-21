import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { pathToFileURL } from 'node:url'
import { PLAYERS } from '../src/data/players.js'

const target=process.argv[2]
const browser=await chromium.launch()
let server
try {
  if(!target)server=await preview({preview:{host:'127.0.0.1',port:4353,strictPort:true}})
  const url=target || server.resolvedUrls.local[0]
  for(const standalone of target?[false]:[false,true]){
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.on('response',r=>{
      if(r.status()>=400 && r.url().startsWith(url) && /\/(assets|data)\//.test(r.url()))
        errors.push(`${r.status()} ${r.url()}`)
    })
    page.on('pageerror',error=>errors.push(error.message))
    await page.addInitScript(()=>{
      localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
      localStorage.setItem('scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch'],companionPfp:2222}))
    })
    if(standalone){
      await page.context().setOffline(true)
      await page.goto(pathToFileURL('release/SCUPH-SAFARI.html').href)
    }else{
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:60000})
      await page.context().setOffline(true)
      await page.reload()
    }
    await page.getByRole('button',{name:/start game/i}).click({timeout:10000})
    await page.locator('.camp-bond').getByText(/Field Log/).click()
    await expect(page.locator('.fieldlog-head')).toContainText('#2222')
    await expect(page.locator('.fieldlog-uplink')).toHaveText(/canon oracle/i)
    await expect(page.getByText(/Canon seal/i)).toBeVisible()
    await page.getByRole('button',{name:/do you remember me/i}).click()
    await expect(page.locator('.fieldlog-msg.assistant p')).toContainText('just met')
    await page.getByLabel('Your question').fill('What do you like to eat?')
    await page.getByRole('button',{name:'Send',exact:true}).click()
    await expect(page.locator('.fieldlog-msg.assistant p').last()).toContainText('sunbeam crisps')
    await page.getByRole('button',{name:'Close',exact:true}).click()
    await page.getByRole('button',{name:'CHARACTERS',exact:true}).click()
    const portraits=page.locator('.character-card .portrait img')
    await expect(portraits).toHaveCount(PLAYERS.length)
    expect(await portraits.evaluateAll(async images=>Promise.all(images.map(async img=>{
      await img.decode()
      return [img.alt,img.naturalWidth,img.src.startsWith('data:image/png;')]
    })))).toEqual(PLAYERS.map(p=>[p.name,96,standalone]))
    expect(errors).toEqual([])
    console.log(`${standalone?'Standalone HTML':url}: offline boot, last shard and chat passed`)
    await page.close()
  }
} finally {
  await browser.close()
  server?.httpServer.close()
}
