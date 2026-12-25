// One pinned Sepolia creation. Default mode only verifies the expected address.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { brotliCompressSync } from 'node:zlib'
import { createRequire } from 'node:module'
const { Wallet, getCreateAddress, keccak256, formatEther } = createRequire(new URL('../../mint/package.json',import.meta.url))('ethers')
const chainId=11155111n, nonce=141
const from='0x4C37793E784571cAfc3d188406F29b2aEc0D8ECb'
const address=getCreateAddress({from,nonce})
const rpcURL=process.env.TRIX_SEPOLIA_RPC_URL
const second='https://sepolia.drpc.org'
assert.ok(rpcURL?.startsWith('https://'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const html=execFileSync('git',['show','1fc95282aae544d55b1c1008a080632482632d1c:release/SCUPH-SAFARI.html'],{maxBuffer:5000000})
assert.equal(sha(html),'26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9')
const part=brotliCompressSync(html).subarray(0,24000)
assert.equal(sha(part),'c406ccf982861dad2d202d44266d18c6096c21000b36766f3a4c7ccebf8d8c1d')
const runtime='0x00'+part.toString('hex')
const data='0x615dc180600a5f395ff3'+runtime.slice(2)
async function rpc(method,params=[],url=rpcURL){
  const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
    headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
    .catch(()=>{throw Error(`${method} network error`)})
  assert.ok(r.ok,`${method}: HTTP ${r.status}`)
  const j=await r.json()
  if(j.error)throw Error(`${method}: ${j.error.code} ${String(j.error.message).replace(/0x[\da-f]{64,}/gi,'[data]').slice(0,150)}`)
  return j.result
}
for(const url of [rpcURL,second])assert.equal(BigInt(await rpc('eth_chainId',[],url)),chainId)
console.log({address,sha256:sha(part)})
let hash=process.argv[2]
if(hash==='--send'){
  const wallet=new Wallet(process.env.SEPOLIA_SPONSOR_KEY)
  assert.equal(wallet.address,from)
  for(const tag of ['latest','pending'])assert.equal(Number(await rpc('eth_getTransactionCount',[from,tag])),nonce)
  assert.equal(await rpc('eth_getCode',[address,'latest']),'0x')
  const estimate=BigInt(await rpc('eth_estimateGas',[{from,data},'latest']))
  const gasLimit=estimate*110n/100n
  const maxPriorityFeePerGas=100000n
  const maxFeePerGas=2n*BigInt(await rpc('eth_gasPrice'))+maxPriorityFeePerGas
  assert.ok(gasLimit*maxFeePerGas<=200000000000000n,'Exceeds 0.0002 Sepolia ETH ceiling')
  assert.ok(BigInt(await rpc('eth_getBalance',[from,'latest']))>=gasLimit*maxFeePerGas)
  assert.ok(await rpc('eth_call',[{from,data,gas:'0x'+gasLimit.toString(16)},'latest'])===runtime)
  const raw=await wallet.signTransaction({type:2,chainId,nonce,value:0n,data,gasLimit,maxFeePerGas,maxPriorityFeePerGas})
  hash=keccak256(raw)
  console.log({hash,estimate,gasLimit,maxFeePerGas})
  assert.equal(await rpc('eth_sendRawTransaction',[raw]),hash)
}
if(hash){
  assert.match(hash,/^0x[\da-f]{64}$/i)
  let receipt
  for(let i=0;i<30;i++){
    receipt=await rpc('eth_getTransactionReceipt',[hash])
    if(receipt)break
    await new Promise(resolve=>setTimeout(resolve,3000))
  }
  assert.ok(receipt,'Receipt pending; run with the hash to verify')
  assert.equal(receipt.status,'0x1')
  assert.equal(receipt.contractAddress.toLowerCase(),address.toLowerCase())
  console.log({block:Number(receipt.blockNumber),gasUsed:Number(receipt.gasUsed),feeETH:formatEther(BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice))})
}
for(const url of [rpcURL,second]){
  const code=await rpc('eth_getCode',[address,'latest'],url)
  assert.ok(code===runtime,'Deployed runtime missing or different')
  console.log('Verified',Buffer.from(code.slice(4),'hex').length,'bytes',sha(Buffer.from(code.slice(4),'hex')))
}
