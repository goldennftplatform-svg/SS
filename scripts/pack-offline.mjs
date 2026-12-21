import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PLAYERS } from '../src/data/players.js'

const read = async path => (await readFile(resolve('dist', path.replace(/^\//, '')), 'utf8')).replaceAll('\r\n','\n')
let page = await read('index.html')
const js = page.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/)
const css = page.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/)
async function inlineArt(source) {
  const paths = new Set(source.match(/\.\.?\/(?:assets\/(?:olympus|brand|audio)\/[\w/-]+\.(?:png|svg|json|ogg|mp3|wav)|fonts\/\w+\.woff2)/g))
  const types = { png: 'image/png', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav' }
  for (const path of paths) {
    const file = path.replace(/^\.\.?\//, '')
    const ext = path.split('.').at(-1)
    const content = ['svg','json'].includes(ext) ? Buffer.from(await read(file)) : await readFile(resolve('dist',file))
    const type = types[ext]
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
const fontLicenses = await Promise.all(['nunito','pressstart2p','vt323'].map(name=>read(`fonts/${name}-OFL.txt`)))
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
  .replace('</body>', () => `<!-- pixelfx reward artwork\n${effectsLicense}\n${fontLicenses.join('\n')}-->\n<script type="module">${code}</script></body>`)
for(const {portrait} of PLAYERS){
  const pixels=await readFile(resolve('dist',portrait))
  if(!page.includes(`data:image/png;base64,${pixels.toString('base64')}`))throw Error(`Missing player portrait: ${portrait}`)
}
const special=process.argv.includes('--special')
const folder=special?'artifacts/sepolia-special':'release'
if(special){
  if(/https?:\/\/[^"'\s]+\.supabase\.co|eyJhbGciOi/.test(page))throw Error('Review embedded backend settings before sealing')
  // One immutable payload for both URLs. Preserve the pre-existing save slots.
  page=page
    .replaceAll(/\b(?:window\.)?localStorage\b/g,'window.specialStorage')
    .replace('<body>',`<body><script>
      const specialPrefix=location.protocol==='file:' || /\\/(onchain|special)\\/(index\\.html)?$/.test(location.pathname) ? 'scuph-special:' : ''
      window.specialStorage={
        prefix:specialPrefix,
        getItem:key=>localStorage.getItem(specialPrefix+key),
        setItem:(key,value)=>localStorage.setItem(specialPrefix+key,value),
        removeItem:key=>localStorage.removeItem(specialPrefix+key)
      }
    </script>`)
  if(!page.includes('window.specialStorage=')||!page.includes('EP-0001')||/special edition|on-chain edition/i.test(page))throw Error('Invalid EVERPAK branding')
  if(/\.\.?\/(?:assets|fonts)\/[\w/-]+\.(?:woff2|svg|png|json|js)|https:\/\/fonts\./.test(page))throw Error('External game resource in cartridge')
}
await mkdir(folder, { recursive: true })
await writeFile(`${folder}/SCUPH-SAFARI.html`, page)
console.log(`Standalone cartridge: ${folder}/SCUPH-SAFARI.html`)
