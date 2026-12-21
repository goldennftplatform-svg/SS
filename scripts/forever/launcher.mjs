import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const sha = data=>createHash('sha256').update(data).digest('hex')
export async function writeLauncher(pin,bytes,destination) {
  assert.equal(sha(bytes),pin.release)
  const html=bytes.toString('utf8')
  // Use the cartridge's own title art, metadata, pixel fonts and loading screen.
  const head=html.slice(0,html.indexOf('</style>')+8)
  const title=html.slice(html.indexOf('<div id="game-boot">'),html.indexOf('<section id="boot-welcome"'))
  const sprites=html.match(/<div class="boot-pack"[^]*?<\/div>/)?.[0]
  const licenses=html.match(/<!-- pixelfx reward artwork[^]*?-->/)?.[0]
  assert.ok(head.includes('og:image') && title.includes('boot-status') && sprites && licenses)
  const {outputFiles}=await build({
    entryPoints:[fileURLToPath(new URL('./onchain/launch.js',import.meta.url))],
    write:false,bundle:true,minify:true,format:'iife',target:'es2020',
    loader:{'.wasm':'binary'},define:{EVERPAK_PIN:JSON.stringify(pin)},
  })
  const license=await readFile(new URL('../LICENSE-MIT.txt',import.meta.resolve('brotli-dec-wasm/web')),'utf8')
  const launcher=`${head}
  <style>
    *{box-sizing:border-box}body{margin:0;background:#100f33}
    #boot-loading{background:#100d2bdd;padding:18px;margin-inline:auto;width:fit-content;max-width:100%}
    #boot-status{font-size:16px}
  </style></head><body>
  ${title.replace('Loading the campaign…','Verifying EVERPAK…').replace('href=""','href="" onclick="location.reload();return false"')}
  </div>${sprites}</div></div>
  ${licenses}
  <!-- brotli-dec-wasm\n${license}-->
  <script>${outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
  const worker=await readFile(new URL('./onchain/sw.js',import.meta.url),'utf8')
  await mkdir(destination,{recursive:true})
  await writeFile(new URL('index.html',destination),launcher)
  await writeFile(new URL('sw.js',destination),worker.replace('__LAUNCHER_HASH__',sha(launcher).slice(0,16)))
}
