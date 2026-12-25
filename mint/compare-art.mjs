// Offline comparison against the exact pre-upgrade renderer and contract,
// loaded in memory from git. No RPC URL, real accounts, or network writes.
import {execFileSync} from 'node:child_process'
import {build} from 'esbuild'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Wallet,keccak256,toUtf8Bytes} from 'ethers'
import {petFor} from '../src/data/petCollection.js'
import {companionMetadata,companionGIF} from '../scripts/companion-media.mjs'
import {recordIntent} from './record.mjs'
import {localCollection} from './localCollection.mjs'

const original=path=>execFileSync('git',['show',`cae9d70:${path}`],{encoding:'utf8'})
const {outputFiles}=await build({stdin:{loader:'jsx',contents:
  original('src/game/petArt.js')+'\n'+original('src/components/PetPortrait.jsx').replace(/^import .*petArt.js.*$/m,'')},
  bundle:true,external:['react'],write:false,format:'cjs'})
const oldModule={}
new Function('module','require',outputFiles[0].text)(oldModule,()=>React)
const v1=await localCollection(original('mint/OlympusCompanionsOnchain.sol'))
const v2=await localCollection()
const rows=[]
for(const tokenId of [1,2,3,4,6,8,27,28,35,79,208,317,777,2222]){
  const pet=petFor(tokenId)
  const image='data:image/svg+xml;base64,'+Buffer.from(renderToStaticMarkup(React.createElement(oldModule.exports.default,{pet}))).toString('base64')
  const attributes=JSON.stringify(pet.traits.map(({label,value})=>({trait_type:label,value})))
  const recipient=Wallet.createRandom().address
  const orderId=`art-${tokenId}`, nonce=tokenId
  const signature=await v1.attestor.signTypedData(
    {name:'Olympus Companions',version:'1',chainId:31337,verifyingContract:v1.contract},
    {Mint:[{name:'orderId',type:'string'},{name:'recipient',type:'address'},{name:'tokenId',type:'uint256'},
      {name:'nonce',type:'uint256'},{name:'imageHash',type:'bytes32'},{name:'attributesHash',type:'bytes32'}]},
    {orderId,recipient,tokenId,nonce,imageHash:keccak256(toUtf8Bytes(image)),attributesHash:keccak256(toUtf8Bytes(attributes))})
  const originalGas=Number((await (await v1.nft.deliver(orderId,recipient,tokenId,nonce,image,attributes,signature,{gasLimit:29999999})).wait()).gasUsed)
  const {domain,types,message,args}=recordIntent({chainId:31337,contract:v2.contract,tokenId,recipient,nonce,orderId})
  const still=Buffer.from(JSON.stringify(companionMetadata(tokenId,companionGIF(pet,false))))
  const stillSig=await v2.attestor.signTypedData(domain,types,{...message,metadataHash:keccak256(still)})
  const stillGas=Number(await v2.nft.deliver.estimateGas(...args.slice(0,4),still,stillSig))
  const animatedSig=await v2.attestor.signTypedData(domain,types,message)
  const animatedGas=Number((await (await v2.nft.deliver(...args,animatedSig)).wait()).gasUsed)
  rows.push({tokenId,originalGas,stillGas,animatedGas,animationExtra: animatedGas-stillGas})
}
console.table(rows)
const mean=key=>Math.round(rows.reduce((n,r)=>n+r[key],0)/rows.length)
console.log('Gas units, 14 samples covering all species; original uses a pre-Fusaka local chain to measure oversized transactions.')
console.log({oldDeploy:v1.gas,newDeploy:v2.gas,original:mean('originalGas'),still:mean('stillGas'),animated:mean('animatedGas'),animationExtra:mean('animationExtra')})
