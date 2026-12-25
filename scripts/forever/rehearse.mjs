// Run: node scripts/forever/rehearse.mjs
// Optional --sepolia runs read-only RPC calls for the committed Brotli archive.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { brotliCompressSync, brotliDecompressSync, gzipSync, gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'

const release = 'release/SCUPH-SAFARI.html'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 })
const pinned = process.argv.includes('--live-sepolia') || process.argv.includes('--sepolia')
const commit = pinned ? '1fc95282aae544d55b1c1008a080632482632d1c' : git('rev-parse', 'HEAD').toString().trim()
const source = git('show', `${commit}:${release}`)
const disk = readFileSync(release)
if (!pinned && !disk.equals(source)) {
  assert.ok(Buffer.from(disk.toString().replaceAll('\r\n', '\n')).equals(source),
    'Local release differs from Git beyond line endings; check it before rehearsing')
  console.log(`Using Git bytes instead of local line endings (${disk.length-source.length} bytes difference)`)
}
console.log({ commit, bytes: source.length, sha256: sha(source) })

const chunkSize = 24000
const decoders = new Map([['br', brotliDecompressSync], ['gzip', gunzipSync]])
function initCode(runtime) {
  // PUSH2 size, DUP1, PUSH1 10, PUSH0, CODECOPY, PUSH0, RETURN.
  const header = Buffer.from([0x61,runtime.length>>8,runtime.length&255,0x80,0x60,10,0x5f,0x39,0x5f,0xf3])
  return Buffer.concat([header,runtime])
}

// Simulate the deployed runtime of a STOP-prefixed data contract. Addresses
// are synthetic. Gas is an estimate, not the result of running an EVM.
function archive(bytes, codec, packed) {
  const state = new Map()
  let gas = 0
  function store(payload) {
    const runtime = Buffer.concat([Buffer.of(0), payload])
    assert.ok(runtime.length <= 24576, 'EIP-170 runtime limit')
    const init = initCode(runtime)
    assert.ok(init.length <= 49152, 'EIP-3860 initcode limit')
    const words = Math.ceil(runtime.length / 32)
    const data = init.reduce((total, v) => total + (v ? 16 : 4), 0)
    gas += 53000 + data + 2*Math.ceil(init.length/32) + 16 + 6*words +
      Math.floor(words*words/512) + 200*runtime.length
    const address = `0x${(state.size+1).toString(16).padStart(40,'0')}`
    state.set(address, runtime)
    return address
  }
  const chunks = []
  for (let offset=0; offset<packed.length; offset+=chunkSize) {
    const part = packed.subarray(offset, offset+chunkSize)
    chunks.push({address:store(part),sha256:sha(part)})
  }
  const manifest = Buffer.from(JSON.stringify({
    version:1,codec,bytes:bytes.length,sha256:sha(bytes),compressed:sha(packed),chunks,
  }))
  const root = store(manifest)
  return {state,root,seal:sha(manifest),gas}
}

// This reader receives only a trusted manifest hash, address and bytecode lookup.
function recover(root,seal,lookup) {
  function read(address,hash) {
    const code = lookup(address)
    assert.ok(code?.length>1 && code.length<=24576 && code[0]===0,'missing or invalid code')
    const payload = code.subarray(1)
    assert.equal(sha(payload),hash,'hash mismatch')
    return payload
  }
  const m = JSON.parse(read(root,seal))
  assert.ok(m.version===1 && decoders.has(m.codec),'unsupported archive')
  const packed = Buffer.concat(m.chunks.map(c=>read(c.address,c.sha256)))
  assert.equal(sha(packed),m.compressed,'compressed stream mismatch')
  const html = decoders.get(m.codec)(packed,{maxOutputLength:m.bytes})
  assert.equal(html.length,m.bytes)
  assert.equal(sha(html),m.sha256,'release mismatch')
  return html
}

function rehearse(codec,packed) {
  const {state,root,seal,gas} = archive(source,codec,packed)
  const read = address=>state.get(address)
  const html = recover(root,seal,read)
  assert.ok(source.equals(html),'recovered bytes differ')
  const [first,second] = state.keys()
  const bad = replacement=>address=>address===first?replacement:read(address)
  const corrupt = Buffer.from(read(first))
  corrupt[41] ^= 1
  assert.throws(()=>recover(root,seal,bad(undefined)),/missing or invalid/)
  assert.throws(()=>recover(root,seal,bad(corrupt)),/hash mismatch/)
  assert.throws(()=>recover(root,seal,bad(read(second))),/hash mismatch/)
  assert.throws(()=>recover(root,seal,bad(read(first).subarray(0,-1))),/hash mismatch/)
  assert.throws(()=>recover(root,'0'.repeat(64),read),/hash mismatch/)
  console.log({codec,packed:packed.length,dataContracts:state.size-1,manifestContracts:1,
    estimatedGas:gas,ETH_at_0_1_gwei:gas*1e-10,ETH_at_1_gwei:gas*1e-9})
  console.log('Exact recovery passed; missing, corrupted, substituted, truncated and untrusted data rejected')
  return html
}

rehearse('gzip',gzipSync(source,{level:9}))
const packed = brotliCompressSync(source)
let recovered = rehearse('br',packed)
if(process.argv.includes('--sepolia')){
  assert.equal(sha(source),'26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9','Only the approved public release may be sent to RPC')
  const endpoint=process.env.TRIX_SEPOLIA_RPC_URL
  assert.ok(endpoint?.startsWith('https://'),'Set TRIX_SEPOLIA_RPC_URL to an HTTPS endpoint')
  let id=0
  async function rpc(method,params=[]){
    const requestId=++id
    for(let attempt=0;attempt<4;attempt++){
      try{
        const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
          headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params})})
        if(response.ok){
          const data=await response.json()
          if(data.id===requestId && /^0x[\da-f]+$/i.test(data.result))return data.result
        }
      }catch{ /* Avoid logging credential-bearing RPC URLs. */ }
      if(attempt<3)await new Promise(resolve=>setTimeout(resolve,1000*2**attempt))
    }
    throw Error(`Sepolia ${method} failed after retries`)
  }
  assert.equal(BigInt(await rpc('eth_chainId')),11155111n)
  const block=await rpc('eth_blockNumber')
  const {state,root,seal}=archive(source,'br',packed)
  const returned=new Map()
  let total=0n
  for(const [address,runtime] of state){
    const tx={data:'0x'+initCode(runtime).toString('hex')}
    const [code,estimate]=await Promise.all([rpc('eth_call',[tx,block]),rpc('eth_estimateGas',[tx,block])])
    assert.equal(code.length,2+2*runtime.length)
    const bytes=Buffer.from(code.slice(2),'hex')
    assert.ok(bytes.equals(runtime),'Sepolia runtime mismatch')
    returned.set(address,bytes)
    total+=BigInt(estimate)
    if(returned.size===1||address===root)console.log({runtimeBytes:bytes.length,estimatedGas:Number(estimate)})
  }
  recovered=recover(root,seal,address=>returned.get(address))
  assert.ok(source.equals(recovered))
  const price=BigInt(await rpc('eth_gasPrice'))
  console.log({sepoliaBlock:Number(block),simulatedCreations:returned.size,estimatedGas:Number(total),
    gasPriceWei:Number(price),estimatedTestETH:Number(total*price)/1e18,recoveredSHA256:sha(recovered)})
}

if(process.argv.includes('--live-sepolia')){
  const {readSepolia}=await import('./read-sepolia.mjs')
  recovered=await readSepolia()
  assert.ok(recovered.equals(source),'Live archive differs from committed HTML')
}

// Serve only the recovered bytes via Playwright interception. A fresh browser
// has no real campaign data, web server, cached assets or external connectivity.
const browser = await chromium.launch()
try {
  for (const mobile of [false,true]) {
    const context = await browser.newContext({offline:true,serviceWorkers:'block',
      reducedMotion:'reduce',hasTouch:mobile,isMobile:mobile,
      viewport:mobile?{width:375,height:812}:{width:1280,height:800}})
    const url = 'http://forever.invalid/'
    const errors = [], blocked = new Set()
    await context.route('**/*',route=>{
      const req = route.request()
      if(req.url()===url && req.isNavigationRequest())
        return route.fulfill({contentType:'text/html; charset=utf-8',body:recovered})
      blocked.add(req.url().split('?')[0].slice(0,100))
      return route.abort()
    })
    const page = await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(7000)
    await page.addInitScript(()=>{
      if(localStorage.getItem('scuph-safari-save-v1'))return
      localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Archive Test'}))
      localStorage.setItem('scuph-safari-save-v1',JSON.stringify({
        dialogueSeen:['intro','dispatch'],companionPfp:2222,
        recurringCustomers:{0:{modes:['yard'],active:false}},
      }))
    })
    const button = name=>page.getByRole('button',{name})
    const press = async name=>mobile?button(name).tap():button(name).click()
    async function boot(){
      await page.goto(url)
      await press(/start game/i)
      await page.locator('.camp-bond').waitFor()
    }
    for (const [mode,action,selector] of [
      ['eBike Route',/main road/i,'.ride-jump'],
      ['Rush Cleanup',/ride to/i,'.ride-jump'],
      ['Yard Refresh',/ride to/i,'.ride-jump'],
      ['Pack Walk',/steady walk/i,'.pack-order'],
      ['Fetch Relay',/Relic 1, Field/i,'.relay-hud'],
      ['Mower Maze',null,'.mow-board'],
    ]) {
      await boot()
      await press(new RegExp('play '+mode,'i'))
      if(action)await press(action)
      await page.locator(selector).first().waitFor()
      console.log(mobile?'touch':'desktop',mode,'started')
    }
    const destinations=[1,31,1,0,18,20,8,26,28,34,4,3,15,17,5,23]
    for(const [i,direction] of [...'RDULDRUDRDULDRUD'].entries()){
      const word={R:'right',L:'left',U:'up',D:'down'}[direction]
      await press(`Mow ${word}`)
      if(i<15)await page.locator('.mow-board > div').nth(destinations[i]).getByRole('img',{name:'Mower'}).waitFor()
    }
    await page.locator('.business-profit').waitFor()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('scuph-safari-save-v1')).companionMastery?.[2222]?.jobs===1)
    await boot()
    await page.locator('.camp-bond').getByText(/Field Log/).click()
    await page.locator('.fieldlog-head').getByText(/#2222/).waitFor()
    await press(/do you remember me/i)
    await page.locator('.fieldlog-msg.assistant p').filter({hasText:/Mower Maze/}).waitFor()
    assert.deepEqual(errors,[])
    assert.deepEqual([...blocked],[])
    console.log('Receipt, reload and companion #2222 memory passed. Blocked requests:',[...blocked])
    await context.close()
  }
} finally {
  await browser.close()
}
assert.ok(readFileSync(release).equals(disk),'local file changed during rehearsal')
