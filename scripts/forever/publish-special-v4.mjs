import assert from 'node:assert/strict'
import {readFileSync,appendFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {brotliCompressSync} from 'node:zlib'
import {createRequire} from 'node:module'
const {Wallet,getCreateAddress,keccak256,formatEther}=createRequire(new URL('../../mint/package.json',import.meta.url))('ethers')
const dir='artifacts/sepolia-special/'
const source=readFileSync(dir+'SCUPH-SAFARI.html')
const sha=b=>createHash('sha256').update(b).digest('hex')
const v5=process.argv.includes('--v5')
const v6=process.argv.includes('--v6')
assert.ok(!(v5 && v6))
assert.equal(sha(source),v6?'9599c5c8047b0d52d644eef078c862054ba0f22c4dd392fda0a17deef22d49f0':v5?'cad1b3de9386f5e7196de2dd533f20d6a9744ff22f87c535bb9d499a861f3bf8':'4d7cb074fd644bf13acc8b8aaaa9844cfe56cac1f86285a60a8bbe9f03252a75')
assert.ok(source.includes('Phantom selected.') && source.includes('Connect Ethereum gas wallet (Sepolia)'))
const packed=brotliCompressSync(source)
assert.equal(sha(packed),v6?'bda0d0eb740e2ee74eef76ed2d8125b489592b37d1c9e8e6f1572a2d3d9fa369':v5?'4016644b87327b248ec63e881745355217bf1258ded806f7bf262315add94a57':'e6369e135fedc7f0e00f109f55fee093868f8a503adea2675a5a1e290e28a87a')
const from='0xc4009C9ad20d7B56a7Ac9753E3014B65Cc8fbaf2',chainId=11155111n
const startNonce=v6?80:v5?40:0
const plan=[],chunks=[]
function add(bytes){
  assert.ok(bytes.length>0&&bytes.length<=24000)
  const nonce=startNonce+plan.length,address=getCreateAddress({from,nonce})
  const runtime='0x00'+bytes.toString('hex')
  const data='0x61'+(bytes.length+1).toString(16).padStart(4,'0')+'80600a5f395ff3'+runtime.slice(2)
  plan.push({address,nonce,data,runtime})
  return {address,sha256:sha(bytes)}
}
for(let i=0;i<packed.length;i+=24000)chunks.push(add(packed.subarray(i,i+24000)))
assert.equal(chunks.length,39)
const root=add(Buffer.from(JSON.stringify({version:1,codec:'br',bytes:source.length,sha256:sha(source),compressed:sha(packed),chunks})))
console.log({root})
const url=process.env.TRIX_SEPOLIA_RPC_URL
assert.ok(url?.startsWith('https://'))
async function rpc(method,params=[]){
  for(let i=0;i<4;i++){
    const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}).catch(()=>null)
    const j=r?.ok?await r.json().catch(()=>null):null
    if(j&&Object.hasOwn(j,'result'))return j.result
    if(method==='eth_sendRawTransaction'||i===3)throw Error(`${method} failed (${j?.error?.code??r?.status})`)
    await new Promise(done=>setTimeout(done,1000*2**i))
  }
}
const gasLimit=42000000n,maxFeePerGas=v6?17000n:v5?34000n:120000n,maxPriorityFeePerGas=v6?8000n:v5?20000n:100000n
const gas='0x'+gasLimit.toString(16)
async function check(nonce){
  assert.equal(BigInt(await rpc('eth_chainId')),chainId)
  for(const tag of ['latest','pending'])assert.equal(Number(await rpc('eth_getTransactionCount',[from,tag])),nonce)
  assert.ok(BigInt(await rpc('eth_gasPrice'))+maxPriorityFeePerGas<maxFeePerGas)
}
async function verify(item,tag='latest'){
  assert.ok(await rpc('eth_getCode',[item.address,tag])===item.runtime,`Code mismatch: ${item.address}`)
}
assert.equal(BigInt(await rpc('eth_chainId')),chainId)
const start=Number(await rpc('eth_getTransactionCount',[from,'latest']))
assert.ok(start>=startNonce&&start<=startNonce+plan.length)
await check(start)
const balance=BigInt(await rpc('eth_getBalance',[from,'latest']))
const ceiling=gasLimit*maxFeePerGas*BigInt(startNonce+plan.length-start)
assert.ok(ceiling<=1680000000000000n&&balance>=ceiling)
for(const item of plan.slice(0,start-startNonce))await verify(item)
const remaining=plan.slice(start-startNonce)
console.log({start,balance:formatEther(balance),ceiling:formatEther(ceiling),remaining:remaining.length})
if(remaining.length){
  const {data,runtime}=remaining[0]
  console.log('Estimated gas',Number(await rpc('eth_estimateGas',[{from,data}])))
  assert.ok(await rpc('eth_call',[{from,data,gas},'latest'])===runtime)
}
if(process.argv[2]==='--send'&&remaining.length){
  const signer=new Wallet(JSON.parse(readFileSync(process.argv[3])).throwaway.privateKey)
  assert.equal(signer.address,from)
  async function confirm({item,hash}){
    for(let i=0;i<50;i++){
      const r=await rpc('eth_getTransactionReceipt',[hash])
      if(!r){await new Promise(done=>setTimeout(done,3000));continue}
      assert.equal(r.status,'0x1')
      assert.equal(r.contractAddress.toLowerCase(),item.address.toLowerCase())
      await verify(item,r.blockNumber)
      const record={nonce:item.nonce,address:item.address,hash,block:Number(r.blockNumber),feeWei:String(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice))}
      appendFileSync(dir+(v6?'receipts-v6.jsonl':v5?'receipts-v5.jsonl':'receipts-v4.jsonl'),JSON.stringify(record)+'\n')
      console.log('Verified',item.nonce,hash)
      return
    }
    throw Error(`Pending: ${hash}`)
  }
  while(remaining.length){
    const first=remaining[0].nonce
    await check(first)
    const sent=[]
    for(const item of remaining.splice(0,first===startNonce+plan.length-1?1:Math.min(3,startNonce+plan.length-1-first))){
      const {address,nonce,data,runtime}=item
      assert.equal(await rpc('eth_getCode',[address,'latest']),'0x')
      assert.ok(await rpc('eth_call',[{from,data,gas},'latest'])===runtime)
      const raw=await signer.signTransaction({type:2,chainId,nonce,value:0n,data,gasLimit,maxFeePerGas,maxPriorityFeePerGas})
      const hash=keccak256(raw)
      console.log('Submitting',nonce,hash)
      assert.equal(await rpc('eth_sendRawTransaction',[raw]),hash)
      sent.push({item,hash})
    }
    await Promise.all(sent.map(confirm))
  }
}
