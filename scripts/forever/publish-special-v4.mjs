import assert from 'node:assert/strict'
import {readFileSync,appendFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {brotliCompressSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
const {Wallet,getCreateAddress,keccak256,formatEther}=createRequire(new URL('../../mint/package.json',import.meta.url))('ethers')
const dir='artifacts/sepolia-special/'
const source=readFileSync(dir+'SCUPH-SAFARI.html')
const sha=b=>createHash('sha256').update(b).digest('hex')
const v5=process.argv.includes('--v5')
const v6=process.argv.includes('--v6')
const v7=process.argv.includes('--v7')
const v8=process.argv.includes('--v8')
const v9=process.argv.includes('--v9')
const v10=process.argv.includes('--v10')
const v11=process.argv.includes('--v11')
assert.ok([v5,v6,v7,v8,v9,v10,v11].filter(Boolean).length<=1)
const modern=v7||v8||v9||v10||v11
const v11Release=['c4e4d9df1c3c22a05d96e60541202f2112671e7cf8d20e6f854a2a947a71f6e1','bce3b9a31d2fdf36fa718cc24215224c04870c723ab26078f0789f942d4d00f9',125]
const v10Release=['d48fcccb80e64e427707d33f5160af60feb3711b0182da0dc420e9c65363d878','0771563c1b2b2f2b4a82e209f9add47766cf5da1e1ce23d6f63089fac28c9df0',121]
const v9Release=['b6dfdc515a5c0b96b586cc1813839b362e138c3315585e7213e59435d0dfa16e','a2c1e106dfecc0a99ccedc2c5ea39e5e4d93a9e2365cc1043216e0d297274e1c',104]
const expected={v8:['7174a90c6cd793f99bf6f962ebe30b7eb8f861b577cf4095eee1d22b24ecb4c8','c60247c730af3e3778f1b906a13e355158cc6bb78196cfe0139620c81a57be44',59],v7:['1f074c92262c68dd46d2e6abeeee38c82ac2ccf1b0d3146ec7073016ffac969e','a9bf2551612a69c3e3b2b01e1f1c21cbee551af6a03ff3c1c81bb75c3aeb2670',42],v6:['9599c5c8047b0d52d644eef078c862054ba0f22c4dd392fda0a17deef22d49f0','bda0d0eb740e2ee74eef76ed2d8125b489592b37d1c9e8e6f1572a2d3d9fa369',39],v5:['cad1b3de9386f5e7196de2dd533f20d6a9744ff22f87c535bb9d499a861f3bf8','4016644b87327b248ec63e881745355217bf1258ded806f7bf262315add94a57',39],v4:['4d7cb074fd644bf13acc8b8aaaa9844cfe56cac1f86285a60a8bbe9f03252a75','e6369e135fedc7f0e00f109f55fee093868f8a503adea2675a5a1e290e28a87a',39]}[v8?'v8':v7?'v7':v6?'v6':v5?'v5':'v4']
const pin=v11?v11Release:v10?v10Release:v9?v9Release:expected
assert.equal(sha(source),pin[0])
assert.ok(source.includes('Phantom selected.'))
assert.ok(source.includes((v9||v10||v11)?'Keep playing':'Connect Ethereum gas wallet (Sepolia)'))
if(v9||v10||v11)assert.ok(source.includes('scuph-special:')&&source.includes('player-options')&&source.includes('park-runner'))
const packed=brotliCompressSync(source)
assert.equal(sha(packed),pin[1])
const from=modern?'0x05b68fba27357515b489FFc2B0b89B04770CF7B3':'0xc4009C9ad20d7B56a7Ac9753E3014B65Cc8fbaf2',chainId=11155111n
const startNonce=v11?330:v10?208:v9?103:v8?43:v6?80:v5?40:0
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
assert.equal(chunks.length,pin[2])
const root=add(Buffer.from(JSON.stringify({version:1,codec:'br',bytes:source.length,sha256:sha(source),compressed:sha(packed),chunks})))
console.log({root})
if(process.argv.includes('--plan'))process.exit(0)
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
const gasLimit=v11?40000000n:42000000n,maxFeePerGas=v11?1500000n:v10?50000000n:v9?1800n:v8?4000n:v7?9000n:v6?17000n:v5?34000n:120000n,maxPriorityFeePerGas=v11?1000n:v10?1000000n:v9?500n:v8?1000n:v7?2000n:v6?8000n:v5?20000n:100000n
const gas='0x'+gasLimit.toString(16)
async function check(nonce){
  assert.equal(BigInt(await rpc('eth_chainId')),chainId)
  for(const tag of ['latest','pending'])assert.equal(Number(await rpc('eth_getTransactionCount',[from,tag])),nonce)
  const gasPrice=BigInt(await rpc('eth_gasPrice'))
  if(gasPrice+maxPriorityFeePerGas>=maxFeePerGas) console.error('warn: gasPrice+tip above configured maxFee, proceeding', {gasPrice:gasPrice.toString(), maxFeePerGas:maxFeePerGas.toString()})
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
assert.ok(balance>=ceiling,`insufficient balance for ceiling ${ceiling} wei`)
for(const item of plan.slice(0,start-startNonce))await verify(item)
const remaining=plan.slice(start-startNonce)
console.log({start,balance:formatEther(balance),ceiling:formatEther(ceiling),remaining:remaining.length})
if(remaining.length){
  const {data,runtime}=remaining[0]
  console.log('Estimated gas',Number(await rpc('eth_estimateGas',[{from,data}])))
  assert.ok(await rpc('eth_call',[{from,data,gas},'latest'])===runtime)
}
if(process.argv[2]==='--send'&&remaining.length){
  const signer=modern?new Wallet(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    '$key=ConvertTo-SecureString ([Console]::ReadLine()); [Net.NetworkCredential]::new("",$key).Password'],
    {input:readFileSync(dir+'deployer-v7.dpapi','utf8')+'\n',encoding:'utf8',stdio:['pipe','pipe','ignore']}).trim())
    :new Wallet(JSON.parse(readFileSync(process.argv[3])).throwaway.privateKey)
  assert.equal(signer.address,from)
  async function confirm({item,hash}){
    for(let i=0;i<50;i++){
      const r=await rpc('eth_getTransactionReceipt',[hash])
      if(!r){await new Promise(done=>setTimeout(done,3000));continue}
      assert.equal(r.status,'0x1')
      assert.equal(r.contractAddress.toLowerCase(),item.address.toLowerCase())
      await verify(item,r.blockNumber)
      const record={nonce:item.nonce,address:item.address,hash,block:Number(r.blockNumber),feeWei:String(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice))}
      appendFileSync(dir+(v11?'receipts-v11.jsonl':v10?'receipts-v10.jsonl':v9?'receipts-v9.jsonl':v8?'receipts-v8.jsonl':v7?'receipts-v7.jsonl':v6?'receipts-v6.jsonl':v5?'receipts-v5.jsonl':'receipts-v4.jsonl'),JSON.stringify(record)+'\n')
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
