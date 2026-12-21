// Rebuild the share image and install icons solely from the game's own pixels.
import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  const assets = await Promise.all([
    'assets/brand/olympus-dusk-wide.png', 'assets/brand/olympus-crest.svg',
    ...['cleo-tabby','argos-golden','scout-shepherd'].map(name=>`assets/olympus/characters/${name}.png`),
    'fonts/pressstart2p.woff2','fonts/vt323.woff2',
  ].map(async path=>{
    const type=path.endsWith('woff2')?'font/woff2':path.endsWith('svg')?'image/svg+xml':'image/png'
    return `data:${type};base64,${(await readFile(`public/${path}`)).toString('base64')}`
  }))
  const [dusk,crest,cleo,argos,scout,pixel,vt]=assets
  await page.setContent(`<!doctype html><style>
    @font-face{font-family:Pixel;src:url(${pixel})}
    @font-face{font-family:VT;src:url(${vt})}
    body{margin:0;background:#100f33 url(${dusk}) center/cover;image-rendering:pixelated;text-align:center}
    header{padding-top:36px;color:#ffdb87;font:22px Pixel;text-shadow:0 4px #160e31}
    header span{font:32px VT;color:#e7d7fc;vertical-align:1px}
    main{margin-top:14px;filter:drop-shadow(0 10px #160e31)}
    section{display:flex;justify-content:center;align-items:end;gap:12px;margin-top:18px;filter:drop-shadow(0 8px #100c28)}
    footer{display:inline-block;background:#110d2bf2;color:#fff4da;padding:5px 24px;font:32px VT;margin-top:22px}
    b{font-weight:400;color:#9bf1ca}
  </style>
  <header>EVERPAK <span>EP-0001</span></header>
  <main><img src="${crest}" width="660"></main>
  <section><img src="${cleo}" width="144"><img src="${argos}" width="168"><img src="${scout}" width="144"></section>
  <footer><b>ON-CHAIN</b> &nbsp; / &nbsp; 2,222 COMPANIONS &nbsp; / &nbsp; PLAY FREE</footer>`)
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'public/assets/brand/scuph-og.png'})
  for(const [name,size] of [['192',192],['512',512],['maskable',512],['apple',180]]) {
    const png=await page.evaluate(({name,size})=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingEnabled=false
      ctx.fillStyle='#201544'
      ctx.fillRect(0,0,size,size)
      const width=Math.round(size*(name==='maskable'?.74:.94))
      const inset=Math.floor((size-width)/2)
      ctx.drawImage(document.querySelector('section img:nth-child(2)'),inset,inset,width,width)
      return canvas.toDataURL().split(',')[1]
    },{name,size})
    await writeFile(`public/icons/${name}.png`,Buffer.from(png,'base64'))
  }
} finally {
  await browser.close()
}
