// Local receipts for the entire collection. Each delivery uses a different
// empty EOA, so the balance write is priced as a first mint in both runs.
import assert from 'node:assert/strict'
import { id, keccak256 } from 'ethers'
import { SUPPLY, petFor } from '../src/data/petCollection.js'
import { companionGIF, companionMetadata } from '../scripts/companion-media.mjs'
import { localCollection } from './localCollection.mjs'
import { recordIntent } from './record.mjs'

const {nft,attestor,provider,contract,gas:deploy}=await localCollection()
const from=await nft.runner.getAddress()
assert.equal((await provider.getNetwork()).chainId,31337n)
const initial=await provider.send('evm_snapshot',[])
const mint=async (tokenId,animated)=>{
  const recipient='0x'+id(`test-only-${tokenId}`).slice(-40)
  const orderId=`local-${tokenId}`
  const {args,domain,types,message}=recordIntent({chainId:31337,contract,orderId,tokenId,recipient,nonce:tokenId})
  if(!animated){
    args[4]=Buffer.from(JSON.stringify(companionMetadata(tokenId,companionGIF(petFor(tokenId),false))))
    message.metadataHash=keccak256(args[4])
  }
  const signature=await attestor.signTypedData(domain,types,message)
  const data=nft.interface.encodeFunctionData('deliver',[...args,signature])
  const hash=await provider.send('eth_sendTransaction',[{from,to:contract,gas:'0x200000',data}])
  const receipt=await provider.send('eth_getTransactionReceipt',[hash])
  assert.equal(receipt.status,'0x1')
  if(animated){
    assert.equal(await nft.tokenURI(tokenId),'data:application/json;base64,'+args[4].toString('base64'))
    assert.equal((await nft.ownerOf(tokenId)).toLowerCase(),recipient)
  }
  return Number(receipt.gasUsed)
}
const totals={}
for(const animated of [false,true]){
  const receipts=[]
  for(let n=1;n<=SUPPLY;n++)receipts.push(await mint(n,animated))
  const total=receipts.reduce((a,b)=>a+b,0)
  totals[animated?'animated':'still']={total,mean:Math.round(total/SUPPLY),min:Math.min(...receipts),max:Math.max(...receipts)}
  if(!animated)assert.equal(await provider.send('evm_revert',[initial]),true)
}
const gas=totals.animated.total+deploy
const extra=totals.animated.total-totals.still.total
console.log('Local Hardhat gas schedule only. Use live estimates on the target network before funding a sponsor.')
console.log({supply:SUPPLY,deploy,...totals,gas,extra})
for(const gwei of [0.1,0.25,1,5]){
  console.log({gwei,localSimulatedETH:gas*gwei*1e-9,localAnimationPremiumETH:extra*gwei*1e-9})
}
