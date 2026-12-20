// Run after vite build and node scripts/build-worker.mjs. Uses disposable profiles.
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {cities} from '../src/game/region.js'
import {campaignLawn} from '../src/game/campaignLawns.js'
import {mowPath} from '../src/game/dailyDispatch.js'
import assert from 'node:assert/strict'

function solve({rows,initial}){
  const goal=[...rows.join('')].reduce((m,c,i)=>c==='.'?m|1n<<BigInt(i):m,0n)
  const queue=[[initial,1n<<BigInt(initial),[]]],seen=new Set()
  for(const [at,mask,moves] of queue){
    if(mask===goal)return moves
    for(const [dir,x,y] of [['Left',-1,0],['Right',1,0],['Up',0,-1],['Down',0,1]]){
      const path=mowPath(rows,at,x,y)
      if(!path.length)continue
      const dest=path.at(-1),bits=path.reduce((m,i)=>m|1n<<BigInt(i),mask)
      const key=`${dest}:${bits}`
      if(seen.has(key))continue
      seen.add(key)
      queue.push([dest,bits,[...moves,[dir,dest]]])
    }
  }
  throw Error('Unsolvable lawn')
}

const server=await preview({preview:{host:'127.0.0.1',port:4377,strictPort:true}})
const browser=await chromium.launch()
const special=process.argv.includes('--special')
const url='http://127.0.0.1:4377/'+(special?'special/':'')
const prefix=special?'scuph-special:':''
const key=prefix+'scuph-safari-save-v1'
async function run(mobile){
  const context=await browser.newContext(mobile?devices['Pixel 7']:{})
  const page=await context.newPage()
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:25000})
  await context.setOffline(true)
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const start=async()=>{
    await page.reload()
    await page.getByRole('button',{name:/start game/i}).click()
    await page.locator('.dispatch-home').waitFor()
  }
  for(const {id,name} of cities){
    await page.evaluate(({key,id,prefix})=>{
      const save=id?JSON.parse(localStorage.getItem(key)):{level:50,dialogueSeen:['intro','dispatch']}
      localStorage.setItem(prefix+'scuph-rider-v1',JSON.stringify({name:'Test Fox'}))
      localStorage.setItem(key,JSON.stringify({...save,lastCity:id,companionPfp:id%2?2222:1}))
    },{key,id,prefix})
    await start()
    await page.getByRole('button',{name:/play mower maze/i}).click()
    const path=solve(campaignLawn(id))
    for(const [index,[dir,dest]] of path.entries()){
      if(mobile)await page.getByRole('button',{name:`Mow ${dir}`}).tap()
      else await page.keyboard.press('Arrow'+dir)
      if(index<path.length-1)await page.locator('.mow-board > div').nth(dest).getByRole('img').waitFor()
    }
    await page.locator('.rewards-grid').waitFor()
    const dialog=page.getByRole('dialog')
    for(let i=0;i<40 && await dialog.isVisible();i++)await dialog.getByRole('button').click()
    const before=await read()
    assert.equal(before.routesCompleted,id+1)
    assert.ok(before.routeRecords[`${id}:mower`]>0,name)
    assert.equal(before.companionMastery[id%2?2222:1].jobs,1+Math.floor(id/2))
    await page.getByRole('button',{name:/offer the seasonal plan/i}).evaluate(b=>{b.click();b.click()})
    await page.locator('.upsell-result').waitFor()
    const after=await read()
    assert.equal(after.coins-before.coins,30,`${name} duplicate award`)
    assert.equal(after.routesCompleted,id+1)
    console.log(mobile?'touch':'keyboard',name,'OK')
  }
  await start()
  const final=await read()
  assert.equal(final.companionMastery[1].jobs,10)
  assert.equal(final.companionMastery[2222].jobs,10)
  assert.equal(final.routesCompleted,20)
  assert.deepEqual(errors,[])
  await context.close()
}
try{
  const results=await Promise.allSettled([run(false),run(true)])
  for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
}finally{
  await browser.close()
  server.httpServer.close()
}
