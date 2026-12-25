import { keccak256 } from 'ethers'
import { companionMetadata } from '../scripts/companion-media.mjs'

// One schema for the local rehearsal and the future settlement signer. Never
// take a metadata body or a Field Log from a client or a player's local save.
export function recordIntent({chainId, contract, orderId, recipient, tokenId, nonce}) {
  const data=Buffer.from(JSON.stringify(companionMetadata(tokenId)))
  if(data.length>24575)throw Error('Record too large')
  return {
    domain:{name:'Olympus Companions',version:'2',chainId,verifyingContract:contract},
    types:{Mint:[
      {name:'orderId',type:'string'}, {name:'recipient',type:'address'},
      {name:'tokenId',type:'uint256'}, {name:'nonce',type:'uint256'}, {name:'metadataHash',type:'bytes32'},
    ]},
    message:{orderId,recipient,tokenId,nonce,metadataHash:keccak256(data)},
    args:[orderId, recipient, tokenId, nonce, data],
  }
}
