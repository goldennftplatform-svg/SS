import {chromium, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'
import {petFor} from '../src/data/petCollection.js'
const url=process.argv[2] || pathToFileURL('artifacts/sepolia-special/SCUPH-SAFARI.html').href
const species=new Map()
for(let id=1;id<=2222;id++) species.set(petFor(id).species.name,id)
expect(species.size).toBe(10)
const browser=await chromium.launch()
try {
  const styles=new Set()
  for(const [name,id] of [...species,['Muted',1]]){
    const page=await browser.newPage({serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(8000)
    await page.addInitScript(({id,name})=>{
      const prefix=location.protocol==='file:'||location.pathname.endsWith('/onchain/')?'scuph-special:':''
      localStorage.setItem(prefix+'scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
      localStorage.setItem(prefix+'scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch'],companionPfp:id}))
      localStorage.setItem(prefix+'scuph-safari-muted',name==='Muted'?'1':'0')
      window.notes=[]
      const create=AudioContext.prototype.createOscillator
      AudioContext.prototype.createOscillator=function(){
        const osc=create.call(this)
        const stop=osc.stop.bind(osc)
        osc.stop=(at)=>{
          if(osc.onended && at){
            window.notes.push({type:osc.type,duration:at-this.currentTime})
            // Close while the short notes are still scheduled, even on a busy runner.
            if(window.notes.length===2)queueMicrotask(()=>{
              window.lastReply=document.querySelector('.fieldlog-msg.assistant p')?.textContent
              window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
            })
          }
          if(osc.onended && !at)window.cancelled=true
          stop(at)
        }
        return osc
      }
    },{id,name})
    await page.goto(url)
    await page.context().setOffline(true)
    await page.getByRole('button',{name:/start game/i}).click({timeout:30000})
    await page.locator('.camp-bond').getByText(/Field Log/).click()
    await expect(page.locator('.fieldlog-head')).toContainText('#'+String(id).padStart(4,'0'))
    await page.getByLabel(/your question/i).fill('What is your favorite food?')
    await page.getByRole('button',{name:'Send',exact:true}).click()
    if(name==='Muted'){
      await expect(page.locator('.fieldlog-msg.assistant p').last()).toHaveText(/.+/)
      await expect(page.getByRole('button',{name:'Send',exact:true})).toBeVisible()
      expect(await page.evaluate(()=>notes.length)).toBe(0)
    }else{
      await page.waitForFunction(()=>notes.length>=2)
      const note=await page.evaluate(()=>notes[0])
      styles.add(note.type+note.duration.toFixed(5))
      expect(await page.evaluate(()=>window.lastReply)).toMatch(/.+/)
      await page.waitForFunction(()=>window.cancelled)
      await expect(page.locator('.fieldlog')).toHaveCount(0)
    }
    expect(errors).toEqual([])
    console.log('PASS',name,id)
    await page.close()
  }
  expect(styles.size).toBe(10)
} finally {await browser.close()}
