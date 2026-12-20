import {chromium} from 'playwright'
import {petFor} from '../src/data/petCollection.js'
import {writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const url=process.argv[3]||'https://goldennftplatform-svg.github.io/SS/special/?testmint=1'
const out=resolve(process.argv[2] || 'artifacts/portrait-rehearsal')
await mkdir(out,{recursive:true})
const browser=await chromium.launch()
try {
  const wallets=Number(process.argv[4]||1)
  assert.ok(Number.isInteger(wallets)&&wallets>=1&&wallets<=20)
  const summary=[]
  for(let i=0;i<wallets;i++){
  const page=await browser.newPage({serviceWorkers:'block',viewport:i%2?{width:360,height:740}:{width:1280,height:900},isMobile:!!(i%2),hasTouch:!!(i%2)})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(20000)
  const address='0x'+(0xaced0000n+BigInt(i+1)).toString(16).padStart(40,'0')
  await page.addInitScript(account=>{
    window.mock={sent:[],bad:false}
    window.ethereum={isMetaMask:true,on(){},removeListener(){},async request({method,params}){
      const state=window.mock
      switch(method){
        case 'eth_accounts':case 'eth_requestAccounts':return [account]
        case 'eth_chainId':return '0xaa36a7'
        case 'eth_getCode':{
          const el=document.querySelector('svg.pet-portrait')
          state.preview=new XMLSerializer().serializeToString(el)
          state.frame=el.dataset.frame
          return '0x'
        }
        case 'eth_getBalance':return '0xde0b6b3a7640000'
        case 'eth_gasPrice':return '0x3b9aca00'
        case 'eth_estimateGas':return '0x493e0'
        case 'eth_sendTransaction':
          state.sent.push(params[0])
          return '0x'+account.slice(2)+state.sent.length.toString(16).padStart(24,'0')
        case 'eth_getTransactionByHash':{
          const tx=state.sent[parseInt(params[0].slice(-24),16)-1]
          return {...tx,input:state.bad?'0x00':tx.data}
        }
        case 'eth_getTransactionReceipt':return {status:'0x1',transactionHash:params[0]}
        default:throw Error(method)
      }
    }}
  },address)
  await page.goto(url)
  if(wallets>1)await page.getByLabel('Simulated checkout').selectOption(i%2?'SOL':'SCUPH')
  const click=name=>page.getByRole('button',{name}).click()
  await click(/connect ethereum gas wallet/i)
  const rows=[]
  const ids=Array.from({length:wallets===1?4:10},(_,j)=>[1,501,502,2222][i*10+j]??(i*10+j-2))
  for(const id of ids){
    const pet=petFor(id)
    await page.getByRole('spinbutton').fill(String(id))
    const label=await page.locator('svg.pet-portrait').getAttribute('aria-label')
    assert.equal(label,`${pet.name}, ${pet.species.name}, ${pet.breed.name}, ${pet.tier.name} rarity`)
    await click(/review gas/i)
    await click(/inscribe test portrait/i)
    await page.getByText(/^Submitted to Sepolia/).waitFor()
    const {tx,preview,frame,count}=await page.evaluate(()=>({tx:mock.sent.at(-1),preview:mock.preview,frame:mock.frame,count:mock.sent.length}))
    assert.equal(count,rows.length+1)
    assert.equal(tx.chainId,'0xaa36a7')
    assert.equal(tx.from,address)
    assert.equal(tx.to,address)
    assert.equal(BigInt(tx.value),0n)
    const prefix=`data:image/png;name=scuph-sepolia-${id}-${address}-${address};base64,`
    const uri=Buffer.from(tx.data.slice(2),'hex').toString()
    assert.ok(uri.startsWith(prefix))
    const png=uri.slice(prefix.length)
    const proof=await page.evaluate(async ({preview,png})=>{
      async function raster(src){
        const img=new Image()
        img.src=src
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=40
        const ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0,40,40)
        return {w:img.naturalWidth,h:img.naturalHeight,pixels:ctx.getImageData(0,0,40,40).data,url:canvas.toDataURL()}
      }
      const a=await raster('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview))
      const b=await raster('data:image/png;base64,'+png)
      let changed=0
      for(let i=0;i<a.pixels.length;i+=4)if(a.pixels.slice(i,i+4).some((v,j)=>v!==b.pixels[i+j]))changed++
      return {changed,width:b.w,height:b.h,colors:new Set(new Uint32Array(b.pixels.buffer)).size,reference:a.url}
    },{preview,png})
    await page.evaluate(()=>{mock.bad=true})
    await click(/check receipt/i)
    await page.getByText(/does not match this inscription/).waitFor()
    await page.evaluate(()=>{mock.bad=false})
    await click(/check receipt/i)
    await page.getByText(/^Confirmed on Sepolia/).waitFor()
    await writeFile(resolve(out,`${id}.png`),Buffer.from(png,'base64'))
    const {reference,...stats}=proof
    await click(/review gas/i)
    await page.getByText(/This edition was submitted/).waitFor()
    assert.equal(await page.getByRole('button',{name:/inscribe test portrait/i}).count(),0)
    rows.push({id,label,frame,...stats,reference,payload:'data:image/png;base64,'+png})
  }
  assert.equal(await page.evaluate(()=>mock.sent.length),ids.length)
  const special=new URL(url).pathname.endsWith('/special/')
  if(special){
    await page.evaluate(()=>{
      localStorage.setItem('scuph-special:scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
      localStorage.setItem('scuph-special:scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch'],upgrades:{crew:4}}))
    })
    await page.goto(new URL('./',url).href)
    await page.getByText('SEPOLIA · SPECIAL EDITION').waitFor()
    await click(/start game/i)
    await click(/play mower maze/i)
    for(let step=0;step<20;step++){
      const move=page.getByRole('button',{name:step%2?/mow left/i:/mow right/i})
      if(i%2)await move.tap()
      else await move.click()
    }
    await page.locator('.rewards-grid').waitFor()
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('scuph-special:scuph-safari-save-v1')))
    const earned=await read()
    assert.equal(earned.routesCompleted,1)
    await page.reload()
    await click(/start game/i)
    assert.deepEqual(await read(),earned)
    assert.equal(await page.evaluate(()=>localStorage.getItem('scuph-safari-save-v1')),null)
    await click(/play fetch relay/i)
    await page.getByText(/195 pts per relic/).waitFor()
  }
  assert.deepEqual(errors,[])
  await page.close()
  summary.push({address,device:i%2?'mobile':'desktop',checkout:i%2?'SOL':'SCUPH',gameplayChecked:special,errors,rows:rows.map(({payload,reference,...r})=>r)})
  if(i===0){
  const sheet=await browser.newPage({viewport:{width:1120,height:820}})
  await sheet.setContent(`<meta charset="utf-8"><style>body{margin:0;padding:48px;background:#191728;color:#fff3da;font:18px system-ui}header{color:#f4c879;letter-spacing:3px;font-weight:700}h1{margin:12px 0 30px}section{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}article{display:grid;gap:10px}img{width:200px;image-rendering:pixelated}small{color:#c1bbdb}b{color:#9be6c4}footer{margin-top:28px}</style>
    <header>SCŪPH SAFARI  /  OLYMPUS COMPANIONS</header><h1>Portrait check · Sepolia mock wallet</h1>
    <section>${rows.slice(0,4).map(r=>`<article><strong>#${r.id} · ${petFor(r.id).name}</strong><small>Preview at review · frame ${r.frame}</small><img src="${r.reference}"><small>Decoded transaction PNG</small><img src="${r.payload}"><b>${r.changed} pixels different</b></article>`).join('')}</section>
    <footer>40 × 40 pixels each · Enlarged 5× · Simulated receipts · No on-chain mint</footer>`)
  await sheet.screenshot({path:resolve(out,'portrait-check.png'),fullPage:true})
  await sheet.close()
  }
  assert.ok(rows.every(r=>r.changed===0&&r.width===40&&r.height===40&&r.colors>10))
  assert.equal(new Set(rows.map(r=>r.payload)).size,rows.length)
  console.log('PASS',address,ids)
  }
  await writeFile(resolve(out,'report.json'),JSON.stringify({url,when:new Date(),mockWallet:true,receipts:'mocked, mismatched input rejected and matching input accepted, repeat submission blocked',wallets:summary},null,2))
  console.log('Wallets:',summary.length,'Portraits:',summary.flatMap(w=>w.rows).length)
}finally{await browser.close()}
