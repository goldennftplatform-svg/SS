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
  release:'26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9',size:4062243,count:39
}
const v6={
  root:'0xF57b93faA463940A57ba02af64f6832070B41057',
  seal:'c5cf46ef5777af5e4205ea131f160e7ac34f7e0e1ee54f4bd8fd52d9d1c66d15',
  release:'9599c5c8047b0d52d644eef078c862054ba0f22c4dd392fda0a17deef22d49f0',size:4082932,count:39
}
const v7={
  root:'0x96600D1c1D0242B7aC3862c002bcB6Fd02967603',
  seal:'9695044eeff81193cba1307326a64b4a35a8754f969cbd410f01edf9691762d5',
  release:'1f074c92262c68dd46d2e6abeeee38c82ac2ccf1b0d3146ec7073016ffac969e',size:4394366,count:42
}
const v8={
  root:'0xCA799f6F7Bb21a65DCEAFbf5A4eEE4C509E959DA',
  seal:'7abc1b8834836fb1bc2e567a984665e5b2938701c107f60e789b3b0b80bcd2fb',
  release:'7174a90c6cd793f99bf6f962ebe30b7eb8f861b577cf4095eee1d22b24ecb4c8',size:4832658,count:59
}
export const special={
  root:'0x3F6a3bFD2418dDccc53c102406B2Cd79c59691e2',
  seal:'9fcc1c3f4fbc8cebbf79dd8f26aba8e8ff470b32b25bc3f5c57eadbf3bd068ca',
  release:'d48fcccb80e64e427707d33f5160af60feb3711b0182da0dc420e9c65363d878',size:9113758,count:121
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

export async function readSepolia(endpoint='https://sepolia.drpc.org',pin=original){
  const {root,seal,release,size,count}=pin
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
  assert.equal(chunks.length,count)
  assert.equal(new Set(chunks.map(c=>c.address.toLowerCase())).size,count)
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
  const pin=process.argv.includes('--special')||process.argv.includes('--v10')||process.argv.includes('--v9')?special:process.argv.includes('--v8')?v8:process.argv.includes('--v7')?v7:process.argv.includes('--v6')?v6:original
  const html=await readSepolia(process.env.SEPOLIA_READ_RPC,pin)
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
