// Run from the repo: node docs/everpak/render.mjs
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {petFor} from '../../src/data/petCollection.js'
import {GRID,petPixels,pixelRuns} from '../../src/game/petArt.js'
const here=new URL('./',import.meta.url)
const out=new URL('dist/',here)
await mkdir(out,{recursive:true})
let svg=await readFile(new URL('cartridge.svg',here),'utf8')
for(const [,path] of svg.matchAll(/xlink:href="(\.\.\/[^"]+\.png)"/g)){
  const bytes=await readFile(new URL(path,here))
  svg=svg.replace(path,`data:image/png;base64,${bytes.toString('base64')}`)
}
await writeFile(new URL('EP-0001.svg',out),svg)
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1800,height:1500}})
  await page.setContent(`<style>body{margin:0}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`)
  await page.locator('img').evaluate(img=>img.decode())
  await page.screenshot({path:fileURLToPath(new URL('EP-0001.png',out)),omitBackground:true})
  await page.setViewportSize({width:2160,height:2700})
  await page.addStyleTag({content:`
    body{background:radial-gradient(ellipse at 50% 51%,#58469b 0,#251c54 40%,#0a091c 75%);text-align:center;color:#fff5d8;font-family:Arial,sans-serif}
    img{position:absolute;top:554px;left:180px;transform:rotate(-7deg);filter:drop-shadow(-32px 78px 55px #050310bc)}
    header{padding-top:144px;color:#86ffec;font:bold 42px monospace;letter-spacing:10px}
    h1{font-size:176px;line-height:1;margin:48px 0;letter-spacing:-9px;font-weight:900}
    footer{position:absolute;bottom:139px;width:100%;font-size:60px;font-weight:bold;line-height:1.6}
    small{display:block;color:#a6f5e6;letter-spacing:4px;font:36px monospace;margin-top:38px}
  `})
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend',`<header>EVERPAK &nbsp; / &nbsp; GAME NO. 0001</header><h1>1998, meet forever.</h1><footer>A cartridge you can send as a link.<small>SCŪPH SAFARI &nbsp; · &nbsp; ETHEREUM SEPOLIA TEST EDITION</small></footer>`))
  await page.screenshot({path:fileURLToPath(new URL('EP-0001-reveal.png',out))})
  await page.setViewportSize({width:432,height:540})
  await page.addStyleTag({content:'body{position:relative;width:2160px;height:2700px;transform-origin:0 0;transform:scale(.2);overflow:hidden}html{background:#100b27}'})
  await page.screenshot({path:fileURLToPath(new URL('preview.png',out))})
  await page.setViewportSize({width:960,height:960})
  for(const id of [1,777,2222]){
    const pet=petFor(id)
    const pixels=pixelRuns(petPixels(pet)).map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.width}" height="1" fill="${r.color}"/>`).join('')
    await page.setContent(`<style>body{margin:0}</style><svg viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">${pixels}</svg>`)
    await page.screenshot({path:fileURLToPath(new URL(`${String(id).padStart(4,'0')}-${pet.name.replaceAll(' ','-')}.png`,out)),omitBackground:true})
  }
}finally{await browser.close()}
