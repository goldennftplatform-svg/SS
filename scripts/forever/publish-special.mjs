// Sepolia only. Pinned bytes, creator and nonces make interrupted sends resumable.
import assert from 'node:assert/strict'
import {readFileSync,appendFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {brotliCompressSync} from 'node:zlib'
import {createRequire} from 'node:module'
const {Wallet,getCreateAddress,keccak256,formatEther}=createRequire(new URL('../../mint/package.json',import.meta.url))('ethers')
const dir='artifacts/sepolia-special/'
const source=readFileSync(dir+'SCUPH-SAFARI.html')
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(source),'af6c0d8e02f38f371f9c1ff489ef32193620d94c0d2e5295d1b99241d5d263a8')
const packed=brotliCompressSync(source)
assert.equal(sha(packed),'2bcfa64428cd1c69829fcc11e6709a0cc76d966df73323a40f09253a9db4b467')
const from='0x25d61734998CF78268E4f0e18dAd64F88AafaDf2',chainId=11155111n
const plan=[],chunks=[]
function add(bytes){
  assert.ok(bytes.length>0&&bytes.length<=24000)
  const nonce=2+plan.length,address=getCreateAddress({from,nonce})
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
const gasLimit=42000000n,maxFeePerGas=1000000n,maxPriorityFeePerGas=100000n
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
assert.ok(start>=2&&start<=42)
await check(start)
const balance=BigInt(await rpc('eth_getBalance',[from,'latest']))
const ceiling=gasLimit*maxFeePerGas*BigInt(42-start)
assert.ok(ceiling<=1680000000000000n&&balance>=ceiling)
for(const item of plan.slice(0,start-2))await verify(item)
const remaining=plan.slice(start-2)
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
      appendFileSync(dir+'receipts.jsonl',JSON.stringify(record)+'\n')
      console.log('Verified',item.nonce,hash)
      return
    }
    throw Error(`Pending: ${hash}`)
  }
  while(remaining.length){
    const first=remaining[0].nonce
    await check(first)
    const sent=[]
    for(const item of remaining.splice(0,first===41?1:Math.min(3,41-first))){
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
