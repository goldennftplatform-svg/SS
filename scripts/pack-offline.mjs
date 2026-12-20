import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const read = path => readFile(resolve('dist', path.replace(/^\//, '')), 'utf8')
let page = await read('index.html')
const js = page.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/)
const css = page.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/)
async function inlineArt(source) {
  const paths = new Set(source.match(/(?:\.\.\/|\.\/)assets\/(?:olympus\/|brand\/)[\w/-]+\.(?:png|svg|json)/g))
  const types = { png: 'image/png', svg: 'image/svg+xml', json: 'application/json' }
  for (const path of paths) {
    const content = await readFile(resolve('dist', path.replace(/^\.\.?\//, '')))
    const type = types[path.split('.').at(-1)]
    source = source.replaceAll(path, `data:${type};base64,${content.toString('base64')}`)
  }
  return source
}
let code = (await inlineArt(await read(js[1]))).replace(/<\/script/gi,'<\\/script')
for(const [expr,name] of [...code.matchAll(/import\("\.\/([^"/]+\.js)"\)/g)]){
  const chunk=await readFile(resolve('dist/assets',name))
  code=code.replace(expr,()=>`import("data:text/javascript;base64,${chunk.toString('base64')}")`)
}
const style = await inlineArt(await read(css[1]))
const effectsLicense = await read('assets/brand/olympus-burst-LICENSE.txt')
page = await inlineArt(page)
const manifest=JSON.parse(await read('data/companion-lore/manifest.json'))
const entries=[]
for(let i=1;i<=manifest.shardCount;i++){
  entries.push(...JSON.parse(await read(`data/companion-lore/shards/${String(i).padStart(2,'0')}.json`)))
}
const lore=JSON.stringify({manifest,entries}).replaceAll('<','\\u003c')
page=page.replace('</body>',()=>`<script type="application/json" id="offline-lore">${lore}</script></body>`)
page = page.replace(js[0], '').replace(css[0], () => `<style>${style}</style>`)
  .replace(/<link[^>]+https:\/\/fonts\.[^>]+>/g, '')
  .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace('</body>', () => `<!-- pixelfx reward artwork\n${effectsLicense}-->\n<script type="module">${code}</script></body>`)
const special=process.argv.includes('--special')
const folder=special?'artifacts/sepolia-special':'release'
if(special){
  if(/https?:\/\/[^"'\s]+\.supabase\.co|eyJhbGciOi/.test(page))throw Error('Review embedded backend settings before sealing')
  page=page.replace('<h2 id="boot-greeting">','<div style="color:#ffe0a2;font:700 13px system-ui;letter-spacing:2px;text-shadow:0 2px 3px #160d30">SEPOLIA · SPECIAL EDITION</div><h2 id="boot-greeting">')
    .replaceAll(/\b(?:window\.)?localStorage\b/g,'window.specialStorage')
    .replace('<head>',`<head><script>
      const specialPrefix='scuph-special:'
      window.specialStorage={
        prefix:specialPrefix,
        getItem:key=>localStorage.getItem(specialPrefix+key),
        setItem:(key,value)=>localStorage.setItem(specialPrefix+key,value),
        removeItem:key=>localStorage.removeItem(specialPrefix+key)
      }
    </script>`)
  if(!page.includes('window.specialStorage=')||!page.includes('SPECIAL EDITION'))throw Error('Missing edition markers')
}
await mkdir(folder, { recursive: true })
await writeFile(`${folder}/SCUPH-SAFARI.html`, page)
console.log(`Offline edition: ${folder}/SCUPH-SAFARI.html`)
