import { chromium } from 'playwright'
import { preview } from 'vite'

const server=await preview({preview:{host:'127.0.0.1',port:4378,strictPort:true}})
const browser=await chromium.launch()
const context=await browser.newContext({serviceWorkers:'block'})
const key='scuph-safari-save-v1'
const check=(name,ok,detail)=>{
  console.log(ok?'PASS':'FAIL',name,detail)
  if(!ok)process.exitCode=1
}
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const button=(p,name)=>p.getByRole('button',{name,exact:true})
async function shop(){
  const p=await context.newPage()
  p.setDefaultTimeout(5000)
  await p.goto('http://127.0.0.1:4378/')
  await button(p,'Start game').click()
  await p.locator('.camp-daily-link').click()
  await button(p,'Crew & upgrades').click()
  await button(p,'UPGRADES').click()
  return p
}
const buy=(p,name)=>p.locator('.upgrade-card').filter({hasText:name}).getByRole('button').click()
try{
  await context.addInitScript(k=>{
    if(!localStorage.getItem(k)){
      localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Test Fox'}))
      localStorage.setItem(k,JSON.stringify({coins:10000,dialogueSeen:['intro','dispatch']}))
    }
  },key)
  const a=await shop(), b=await shop()
  await buy(a,'Bike Speed')
  const first=await read(a)
  check('first upgrade charged',first.coins===9940 && first.upgrades.bike===1,first.coins)
  await buy(b,'Bag Capacity')
  const second=await read(b)
  check('stale tab preserves both purchases or blocks second',second.upgrades.bike===1 && second.coins===9940-50*second.upgrades.bag,{coins:second.coins,upgrades:second.upgrades})
  await a.close()
  for(const name of ['Bag Capacity','Scooper Pro','Crew Slots','Service Level']){
    const card=b.locator('.upgrade-card').filter({hasText:name}).getByRole('button')
    for(let i=0;i<5 && await card.isEnabled();i++)await card.click()
  }
  const max=await read(b)
  console.log('After purchases',max.coins,max.upgrades)
  await button(b,'← MAP').click()
  check('depot map opens Atlas',await b.locator('.atlas').isVisible(),await b.locator('.dispatch-home').isVisible()?'Home':'other')
  const c=await shop()
  await c.evaluate(k=>{
    const real=Storage.prototype.setItem
    Storage.prototype.setItem=function(name,value){
      if(name===k)throw new DOMException('Simulated full disk','QuotaExceededError')
      return real.call(this,name,value)
    }
  },key)
  await buy(c,'Bike Speed')
  const balance=await c.locator('.hub-screen [title="Game coins"]').innerText()
  const warning=/unable to save|save failed|storage full|could not save|not saved|not be saved/i.test(await c.locator('body').innerText())
  await c.close()
  const d=await shop()
  const restored=await read(d)
  check('failed write warns and rolls back',warning && restored.coins===max.coins && balance.includes(`${restored.coins} game coins`),{balance,restored:restored.coins,warning})
}finally{
  await browser.close()
  server.httpServer.close()
}
