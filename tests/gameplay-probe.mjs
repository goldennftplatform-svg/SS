// Run with node tests/gameplay-probe.mjs. Isolated local browser saves only.
import { chromium, devices } from 'playwright'
import { createServer } from 'vite'
import { MAX_LEVEL, xpForLevel } from '../src/data/career.js'

const server = await createServer({server:{host:'127.0.0.1',port:4361,strictPort:true}})
await server.listen()
const browser = await chromium.launch()
const checks = []
async function run(mobile) {
  const page = await browser.newPage(mobile ? {...devices['Pixel 7'],viewport:{width:320,height:640}} : {})
  const check = (name,ok,info='') => {
    checks.push(ok)
    console.log(mobile?'mobile':'desktop',ok?'PASS':'FAIL',name,info)
  }
  page.on('pageerror',e=>check('uncaught error',false,e.message))
  await page.route('**/*', route => route.request().url().startsWith('http://127.0.0.1:4361/') ? route.continue() : route.abort())
  await page.addInitScript(xp=>{
    if(localStorage.getItem('scuph-safari-save-v1'))return
    localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
    localStorage.setItem('scuph-safari-save-v1',JSON.stringify({xp,dialogueSeen:['intro','dispatch']}))
  },xpForLevel(1)-1)
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('scuph-safari-save-v1')))
  const click=async name=>{
    const target=page.getByRole('button',{name}).first()
    await (mobile?target.tap():target.click())
  }
  const start=async()=>{
    await page.goto('http://127.0.0.1:4361/')
    await click(/start game/i)
    await page.locator('.dispatch-home,.perk-screen').first().waitFor()
  }
  await start()
  const before=await read()
  for(const mode of ['Mower Maze','Pack Walk','Fetch Relay','eBike Route']){
    await click(new RegExp('play '+mode,'i'))
    if(mode==='Mower Maze'){
      await click(/mow down/i)
      await page.locator('.mow-stats').filter({hasText:'19 stripes'}).waitFor()
    }
    await click(/← Map/i)
    await page.locator('.dispatch-home,.atlas').first().waitFor()
    check(mode+' Map opens Atlas',await page.locator('.atlas').isVisible())
    await start()
    const save=await read()
    check(mode+' quit/reload preserves progress',['coins','xp','routesCompleted','level','packPoints'].every(k=>save[k]===before[k]))
  }
  await click(/play mower maze/i)
  for(let i=0;i<20;i++)await click(i%2?/mow left/i:/mow right/i)
  await page.locator('.rewards-grid').waitFor()
  const earned=await read()
  check('one receipt', (earned.routesCompleted||0) === ((before.routesCompleted||0)+1), {before:before.routesCompleted, after:earned.routesCompleted})
  const loss=await page.locator('.results-sub').innerText()
  check('loss text matches zero regulars',!/lost a regular/i.test(loss) && /\+0 regulars/i.test(loss) && earned.territories[0]===0)
  const dialog=page.getByRole('dialog')
  for(let i=0;i<12 && await dialog.isVisible();i++)await dialog.getByRole('button').click()
  await click(/choose your perk/i)
  const cards=page.locator('.perk-card h2')
  await cards.first().waitFor()
  const names=await cards.allTextContents()
  await start()
  const after=await read()
  check('reload keeps rewards exactly once',['coins','xp','routesCompleted','level'].every(k=>earned[k]===after[k]))
  const restored=await cards.allTextContents()
  check('unclaimed perk survives reload',JSON.stringify(names)===JSON.stringify(restored),{names,restored,level:after.level,perks:after.perks})
  if(restored.length){
    await click(/choose this/i)
    await page.locator('.atlas').waitFor()
    await start()
    const claimed=await read()
    check('claimed perk persists exactly once',claimed.perks.length===1 && claimed.perks[0]===after.perkChoices[0] && !claimed.perkChoices.length && await page.locator('.dispatch-home').isVisible())
  }
  await page.evaluate(level=>{
    localStorage.setItem('scuph-safari-save-v1',JSON.stringify({level,dialogueSeen:['intro','dispatch']}))
  },MAX_LEVEL)
  await start()
  await click(/play mower maze/i)
  await click(/mow left/i)
  check('blocked move costs no fuel',(await page.locator('.mow-stats').innerText()).includes('18 stripes'))
  const path=[1,31,1,0,18,20,8,26,28,34,4,3,15,17,5,23]
  for(const [i,dir] of [...'rduldrudrduldrud'].entries()){
    await click(`Mow ${{r:'right',d:'down',u:'up',l:'left'}[dir]}`)
    if(i<15)await page.locator('.mow-board > div').nth(path[i]).getByRole('img').waitFor()
  }
  await page.locator('.rewards-grid').waitFor()
  await dialog.waitFor()
  for(let i=0;i<40 && await dialog.isVisible();i++)await dialog.getByRole('button').click()
  await dialog.waitFor({state:'hidden',timeout:3000})
  const won=await read()
  await click(/offer the seasonal plan/i)
  const message=await page.locator('.upsell-result').innerText()
  const extra=await read()
  check('seasonal plan pays coins once',extra.coins===won.coins+30)
  check('max-level offer shows no uncredited XP',!/\+\d+ XP/.test(message)||extra.xp>won.xp,{message,xp:extra.xp})
  await click(/run it again/i)
  await page.locator('.mow-board').waitFor()
  const replay=await read()
  check('replay resets lawn without repeating payout',replay.coins===extra.coins && replay.routesCompleted===1 && await page.locator('.mow-board .trim').count()===1)
  for(let i=0;i<18;i++)await click(i%2?/mow left/i:/mow right/i)
  const penalty=await page.locator('.results-sub').innerText()
  const lost=await read()
  check('late replay loses one existing regular',replay.territories[0]>0 && lost.territories[0]===replay.territories[0]-1 && /lost a regular/i.test(penalty) && !penalty.includes('+-1'))
  await page.close()
}
try {
  await Promise.all([run(false),run(true)])
  console.log(`${checks.filter(Boolean).length}/${checks.length} passed`)
  if(checks.includes(false))process.exitCode=1
} finally {
  await browser.close()
  await server.close()
}
