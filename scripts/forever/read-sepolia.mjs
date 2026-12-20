// Standalone recovery: Node built-ins only, no Git, wallet or local game files.
// node scripts/forever/read-sepolia.mjs [--special] [--play | --stdout]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { brotliDecompressSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'

const original={
  root:'0xFA2117C635E428FC45E7d991FE4530129581fe21',
  seal:'cff21947368b8c7a90e315422eb3f4b78bde752683609999753b4f41eb1ffe86',
  release:'26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9',size:4062243
}
export const special={
  root:'0xe04443854EA853a21cdCBD0CD120B9289e798838',
  seal:'d5a0a4109e89b59c964eba7c45cf41fd7be1c4d6575aabf05bb42a21eb45624a',
  release:'c765b79969c73a7d3fa9596b7f5159a1a6d3a48befe69a61b05d5b830973d7d6',size:4077254
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

export async function readSepolia(endpoint='https://sepolia.drpc.org',edition=original){
  const {root,seal,release,size}=edition
  let id=0
  async function rpc(method,params=[]){
    const requestId=++id
    for(let attempt=0;attempt<5;attempt++){
      const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
        headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params})}).catch(()=>null)
      const j=response?.ok?await response.json().catch(()=>null):null
      if(j?.id===requestId&&/^0x[0-9a-f]+$/i.test(j.result))return j.result
      if(attempt<4)await new Promise(resolve=>setTimeout(resolve,1000*2**attempt))
    }
    throw Error(`${method} unavailable: ${params[0]??'network'}`)
  }
  assert.equal(BigInt(await rpc('eth_chainId')),11155111n)
  const block=await rpc('eth_blockNumber')
  async function payload(address,hash){
    const raw=await rpc('eth_getCode',[address,block])
    assert.ok(/^0x00([0-9a-f]{2}){1,24000}$/i.test(raw),`Invalid bytecode at ${address}`)
    const bytes=Buffer.from(raw.slice(4),'hex')
    assert.equal(sha(bytes),hash,`Corrupt data at ${address}`)
    return bytes
  }
  const manifest=JSON.parse(await payload(root,seal))
  const {version,codec,bytes,sha256,compressed,chunks}=manifest
  assert.equal(version,1)
  assert.equal(codec,'br')
  assert.equal(sha256,release)
  assert.equal(bytes,size)
  assert.equal(chunks.length,39)
  assert.equal(new Set(chunks.map(c=>c.address.toLowerCase())).size,39)
  const parts=[]
  for(let i=0;i<chunks.length;i+=3){
    parts.push(...await Promise.all(chunks.slice(i,i+3).map(c=>payload(c.address,c.sha256))))
  }
  const packed=Buffer.concat(parts)
  assert.equal(sha(packed),compressed)
  const html=brotliDecompressSync(packed,{maxOutputLength:bytes})
  assert.equal(html.length,bytes)
  assert.equal(sha(html),release)
  console.error({block:Number(block),root,verifiedChunks:parts.length,compressedBytes:packed.length,bytes,sha256})
  return html
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const html=await readSepolia(process.env.SEPOLIA_READ_RPC,process.argv.includes('--special')?special:original)
  if(process.argv.includes('--stdout'))process.stdout.write(html)
  if(process.argv.includes('--play')){
    // Stable loopback origin keeps campaign saves across restarts.
    const host='127.0.0.1',port=18739
    createServer((req,res)=>{
      if(req.headers.host!==`${host}:${port}`||req.method!=='GET'||req.url!=='/'){
        res.writeHead(404).end()
        return
      }
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,
        'Cache-Control':'no-store','Content-Security-Policy':"connect-src 'none'; frame-ancestors 'none'"})
      res.end(html)
    }).listen(port,host,()=>console.error(`Game ready: http://${host}:${port}/ (Ctrl+C to stop)`))
  }
}
