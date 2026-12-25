import test from 'node:test'
import assert from 'node:assert/strict'
import {Wallet} from 'ethers'
import {localCollection} from './localCollection.mjs'
import {recordIntent} from './record.mjs'
import {CANON} from '../netlify/functions/_lore.mjs'

function decode(uri){
  assert.match(uri,/^data:application\/json;base64,/)
  return JSON.parse(Buffer.from(uri.split(',')[1],'base64'))
}
test('v2: the NFT alone recovers the exact animated art, traits and approved Field Log',async()=>{
  const {nft,provider,attestor,contract}=await localCollection()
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
  }
})
