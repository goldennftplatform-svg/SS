// Pinned Sepolia rehearsal. Only --send signs; only the 38 remaining chunks
// and manifest can be created, always at the same nonces. No ETH transfers.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { brotliCompressSync } from 'node:zlib'
import { createRequire } from 'node:module'
const {Wallet,getCreateAddress,keccak256,formatEther}=createRequire(new URL('../../mint/package.json',import.meta.url))('ethers')
const from='0x4C37793E784571cAfc3d188406F29b2aEc0D8ECb'
const chainId=11155111n
const sha=b=>createHash('sha256').update(b).digest('hex')
const source=execFileSync('git',['show','1fc95282aae544d55b1c1008a080632482632d1c:release/SCUPH-SAFARI.html'],{maxBuffer:5000000})
assert.equal(sha(source),'26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9')
const packed=brotliCompressSync(source)
assert.equal(packed.length,921202)
const plan=[]
function add(payload){
  assert.ok(payload.length>0&&payload.length<=24000)
  const nonce=141+plan.length
  const address=getCreateAddress({from,nonce})
  const runtime='0x00'+payload.toString('hex')
  const data='0x61'+(payload.length+1).toString(16).padStart(4,'0')+'80600a5f395ff3'+runtime.slice(2)
  plan.push({nonce,address,runtime,data})
  return {address,sha256:sha(payload)}
}
const chunks=[]
for(let i=0;i<packed.length;i+=24000)chunks.push(add(packed.subarray(i,i+24000)))
assert.equal(chunks.length,39)
assert.equal(chunks[0].address,'0xfd048E7a98a68C25830A83641a9F145a42D22951')
const root=add(Buffer.from(JSON.stringify({version:1,codec:'br',bytes:source.length,sha256:sha(source),compressed:sha(packed),chunks})))
console.log({root,packed:sha(packed)})
const url=process.env.TRIX_SEPOLIA_RPC_URL
assert.ok(url?.startsWith('https://'))
async function rpc(method,params=[]){
  for(let i=0;i<4;i++){
    const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}).catch(()=>null)
    const j=r?.ok?await r.json().catch(()=>null):null
    if(j && Object.hasOwn(j,'result'))return j.result
    if(method==='eth_sendRawTransaction'||i===3)throw Error(`${method} failed (${j?.error?.code??r?.status}); check chain before resuming`)
    await new Promise(resolve=>setTimeout(resolve,1000*2**i))
  }
}
const count=async tag=>Number(await rpc('eth_getTransactionCount',[from,tag]))
const balance=async()=>BigInt(await rpc('eth_getBalance',[from,'latest']))
async function verify(item,block='latest'){
  for(let attempt=0;attempt<5;attempt++){
    const code=await rpc('eth_getCode',[item.address,block])
    if(code===item.runtime)return
    assert.equal(code.length,2,`Wrong code at ${item.address}`)
    await new Promise(resolve=>setTimeout(resolve,2000))
  }
  throw Error(`Code not visible at ${item.address}`)
}
assert.equal(BigInt(await rpc('eth_chainId')),chainId)
const start=await count('latest')
assert.ok(start>=142&&start<=181)
assert.equal(await count('pending'),start,'Pending transactions; wait before resuming')
for(const item of plan.filter(p=>p.nonce<start))await verify(item)
const initial=await balance()
const pending=plan.filter(p=>p.nonce>=start)
console.log({start,remaining:pending.length,balance:formatEther(initial)})
const maxFeePerGas=3000000n,maxPriorityFeePerGas=100000n
const gasLimit=42000000n
const ceiling=gasLimit*maxFeePerGas*39n
assert.ok(ceiling<=5000000000000000n&&initial>=ceiling)
if(process.argv[2]==='--send'&&pending.length){
  const wallet=new Wallet(process.env.SEPOLIA_SPONSOR_KEY)
  assert.equal(wallet.address,from)
  let fee=0n
  async function confirm({hash,item}){
    for(let i=0;i<50;i++){
      const receipt=await rpc('eth_getTransactionReceipt',[hash])
      if(receipt){
        assert.equal(receipt.status,'0x1')
        assert.equal(receipt.contractAddress.toLowerCase(),item.address.toLowerCase())
        fee+=BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice)
        await verify(item,receipt.blockNumber)
        console.log('Verified',item.nonce,Number(receipt.blockNumber),hash)
        return
      }
      await new Promise(resolve=>setTimeout(resolve,3000))
    }
    throw Error(`Still pending: ${hash}`)
  }
  while(pending.length){
    const next=pending[0].nonce
    assert.equal(await count('latest'),next)
    assert.equal(await count('pending'),next)
    assert.equal(BigInt(await rpc('eth_chainId')),chainId)
    assert.ok(BigInt(await rpc('eth_gasPrice'))+maxPriorityFeePerGas<maxFeePerGas)
    // Wait for all data receipts and byte comparisons before publishing the manifest.
    const batch=pending.splice(0,next===180?1:Math.min(3,180-next))
    const sent=[]
    for(const item of batch){
      const {nonce,data,address,runtime}=item
      assert.equal(await rpc('eth_getCode',[address,'latest']),'0x')
      assert.ok(await rpc('eth_call',[{from,data,gas:'0x'+gasLimit.toString(16)},'latest'])===runtime)
      const raw=await wallet.signTransaction({type:2,chainId,nonce,value:0n,data,gasLimit,maxFeePerGas,maxPriorityFeePerGas})
      const hash=keccak256(raw)
      console.log('Submitting',nonce,hash)
      assert.equal(await rpc('eth_sendRawTransaction',[raw]),hash)
      sent.push({item,hash})
    }
    await Promise.all(sent.map(confirm))
  }
  console.log({feeETH:formatEther(fee),remainingETH:formatEther(await balance()),root})
}
