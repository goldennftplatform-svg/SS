import test from 'node:test'
import assert from 'node:assert/strict'
import {Wallet, Interface, id} from 'ethers'
import {localCollection} from './localCollection.mjs'
import {recordIntent} from './record.mjs'
import {CANON} from '../netlify/functions/_lore.mjs'
import {randomUUID} from 'node:crypto'
import {openOrder,orderStore} from './depositOrders.mjs'

function decode(uri){
  assert.match(uri,/^data:application\/json;base64,/)
  return JSON.parse(Buffer.from(uri.split(',')[1],'base64'))
}
test('v2: the NFT alone recovers the exact animated art, traits and approved Field Log',async()=>{
  const {nft,provider,attestor,contract}=await localCollection()
  assert.equal(nft.interface.hasFunction('publicMint'),false)
  const direct=new Interface(['function publicMint(uint256,bytes)'])
  await assert.rejects(nft.runner.sendTransaction({to:contract,data:direct.encodeFunctionData('publicMint',[1,'0x1234'])}))
  const recipient=Wallet.createRandom().address
  const collection=decode(await nft.contractURI())
  assert.equal(collection.name,'Olympus Companions')
  assert.match(collection.image,/^data:image\/svg\+xml;base64,/)
  for(const tokenId of [1,777,2222]){
    const {domain,types,message,args}=recordIntent({chainId:31337,contract,tokenId,recipient,nonce:tokenId,orderId:`local-${tokenId}`})
    const signature=await attestor.signTypedData(domain,types,message)
    await assert.rejects(nft.tokenURI(tokenId))
    await assert.rejects(nft.deliver(...args.slice(0,4),Buffer.from('{}'),signature),/invalid authorization/)
    await (await nft.deliver(...args,signature)).wait()
    const data=decode(await nft.tokenURI(tokenId))
    assert.deepEqual(data,JSON.parse(args[4]))
    assert.deepEqual(data.field_log,CANON.get(tokenId))
    assert.equal(data.attributes[0].value,data.field_log.traits.species)
    assert.match(data.image,/^data:image\/gif;base64,R0lGODlh/)
    assert.equal(await nft.ownerOf(tokenId),recipient)
    assert.equal(await provider.getCode(await nft.metadataRecord(tokenId)),`0x00${args[4].toString('hex')}`)
    await assert.rejects(nft.deliver(...args,signature),/already minted|already used/)
    // The checkout quotes delivery before issuing a deposit address. A fresh
    // order/signature must still fail for an already-minted companion.
    const db=orderStore(':memory:')
    try {
      const rails={
        seed:Buffer.alloc(32,6),limit:10,lamports:1000000,
        quote:async(pet,to,id)=>{
          const intent=recordIntent({chainId:31337,contract,tokenId:pet,recipient:to,nonce:pet+10000,orderId:id})
          const sig=await attestor.signTypedData(intent.domain,intent.types,intent.message)
          await nft.deliver.estimateGas(...intent.args,sig)
          return {data:'0x',fee:1n,balance:100n}
        },
      }
      await assert.rejects(openOrder(db,rails,{id:randomUUID(),pet:tokenId,recipient}),/already minted/)
      assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n,0)
    } finally {db.close()}
  }
})

test('direct diagnostic contract refuses deployment outside Sepolia',async()=>{
  await assert.rejects(localCollection(undefined,'OlympusCompanionsDirectTest'),/Sepolia only/)
})

test('local ESIP-3 rehearsal emits one creation attempt with the exact on-chain JSON, GIF and Field Log',async()=>{
  const {nft,provider,attestor,contract}=await localCollection(undefined,'EthscriptionsRehearsal')
  const recipient=await nft.runner.getAddress()
  const topic=id('ethscriptions_protocol_CreateEthscription(address,string)')
  const uris=new Set()
  for(const tokenId of [1,1204,2222]){
    const {domain,types,message,args}=recordIntent({chainId:31337,contract,tokenId,recipient,nonce:tokenId,orderId:`local-${tokenId}`})
    const signature=await attestor.signTypedData(domain,types,message)
    const receipt=await (await nft.deliver(...args,signature)).wait()
    const attempts=receipt.logs.filter(log=>log.topics[0]===topic)
    assert.equal(attempts.length,1)
    assert.equal(attempts[0].address,contract)
    assert.equal(attempts[0].topics.length,2)
    const {initialOwner,contentURI}=attempts[0].args
    assert.equal(initialOwner,recipient)
    assert.equal(contentURI,await nft.tokenURI(tokenId))
    assert.deepEqual(decode(contentURI),JSON.parse(args[4]))
    assert.deepEqual(decode(contentURI).field_log,CANON.get(tokenId))
    assert.match(decode(contentURI).image,/^data:image\/gif;base64,R0lGODlh/)
    uris.add(contentURI)
    await assert.rejects(nft.deliver(...args,signature),/already minted|already used/)
    const other=await provider.getSigner(1)
    const resale=await (await nft.transferFrom(recipient,await other.getAddress(),tokenId)).wait()
    assert.ok(!resale.logs.some(log=>log.topics[0]===topic))
  }
  assert.equal(uris.size,3)
})
