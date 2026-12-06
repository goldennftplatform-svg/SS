import { AbiCoder, Contract, JsonRpcProvider, Wallet, getAddress, id, keccak256, ZeroAddress, ZeroHash } from 'ethers'
import { contractArtifact, deploy, mockAuthorization } from './rehearsal.mjs'
import { recordMint } from '../src/game/mintOrders.js'

function required(key) {
  if (!process.env[key]) throw new Error(`Missing ${key}`)
  return process.env[key]
}

const command = process.argv[2]
if (!['deploy', 'deliver'].includes(command)) throw new Error('Expected deploy or deliver')
const provider = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL || required('TRIX_SEPOLIA_RPC_URL'))
try {
  const network = await provider.getNetwork()
  if (network.chainId !== 11155111n) throw new Error('Expected Ethereum Sepolia (11155111)')
  const sponsor = new Wallet(required('SEPOLIA_SPONSOR_KEY'), provider)
  const attestor = new Wallet(required('SEPOLIA_ATTESTOR_KEY'))
  if (command === 'deploy') {
    const nft = await deploy(sponsor, attestor.address)
    console.log('Sepolia contract:', await nft.getAddress(), 'deployment:', nft.deploymentTransaction().hash)
  } else {
    const contract = getAddress(required('SEPOLIA_CONTRACT'))
    const recipient = getAddress(required('RECIPIENT'))
    if (recipient === ZeroAddress) throw new Error('Recipient is the zero address')
    const orderId = required('MOCK_ORDER_ID')
    const tokenId = Number(required('TOKEN_ID'))
    const nft = new Contract(contract, contractArtifact().abi, sponsor)
    if (await nft.attestor() !== attestor.address) throw new Error('Attestor does not match deployed contract')
    const record = await nft.deliveryRecord(id(orderId))
    if (record !== ZeroHash) {
      const expected = keccak256(AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [recipient, tokenId]))
      if (record !== expected) throw new Error('Order was previously delivered with different details')
      console.log('Already delivered:', { recipient, tokenId })
    } else {
      const { mint, args } = await mockAuthorization({ orderId, recipient, tokenId, contract, chainId: 11155111, attestor })
      const tx = await nft.deliver(...args)
      console.log('Submitted:', tx.hash)
      const receipt = await tx.wait()
      const event = receipt.logs.find(log => log.address.toLowerCase() === contract.toLowerCase()
        && log.fragment?.name === 'Delivered' && log.args.orderHash === id(orderId)
        && log.args.recipient === recipient && log.args.tokenId === BigInt(tokenId))
      if (!event) throw new Error('Receipt did not contain the expected delivery')
      console.log(recordMint(mint, { txHash: tx.hash, tokenId }).state, { recipient, tokenId, gasUsed: String(receipt.gasUsed) })
    }
  }
} finally {
  provider.destroy()
}
