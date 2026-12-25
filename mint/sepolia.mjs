import { AbiCoder, Contract, JsonRpcProvider, Wallet, formatUnits, getAddress, id, keccak256, ZeroAddress, ZeroHash } from 'ethers'
import { contractArtifact, deploy, mockAuthorization, signPaidOrder } from './rehearsal.mjs'
import { solQuote, verifyDevnetPayment } from './nativeSol.mjs'
import { ORDER_TTL, recordMint } from '../src/game/mintOrders.js'
import { recordIntent } from './record.mjs'

function required(key) {
  if (!process.env[key]) throw new Error(`Missing ${key}`)
  return process.env[key]
}

const command = process.argv[2]
if (!['deploy', 'deliver', 'quote-sol', 'deliver-sol'].includes(command)) throw new Error('Unknown rehearsal command')
const provider = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL || required('TRIX_SEPOLIA_RPC_URL'))
try {
  const network = await provider.getNetwork()
  if (network.chainId !== 11155111n) throw new Error('Expected Ethereum Sepolia (11155111)')
  const sponsor = command === 'quote-sol' ? null : new Wallet(required('SEPOLIA_SPONSOR_KEY'), provider)
  const attestor = command === 'quote-sol' ? null : new Wallet(required('SEPOLIA_ATTESTOR_KEY'))
  if (command === 'deploy') {
    const nft = await deploy(sponsor, attestor.address)
    console.log('Sepolia contract:', await nft.getAddress(), 'deployment:', nft.deploymentTransaction().hash)
  } else {
    const contract = getAddress(required('SEPOLIA_CONTRACT'))
    const recipient = getAddress(required('RECIPIENT'))
    if (recipient === ZeroAddress) throw new Error('Recipient is the zero address')
    const orderId = command === 'deliver' ? required('MOCK_ORDER_ID') : required('SOL_ORDER_ID')
    const tokenId = Number(required('TOKEN_ID'))
    const nft = new Contract(contract, contractArtifact().abi, sponsor ?? provider)
    if (attestor && await nft.attestor() !== attestor.address) throw new Error('Attestor does not match deployed contract')
    const record = await nft.deliveryRecord(id(orderId))
    const params = { orderId, recipient, tokenId, contract, chainId: 11155111, attestor }
    const v2 = typeof nft.tokenURI === 'function' && nft.interface?.fragments?.some(f => f.name === 'deliver' && f.inputs?.length === 6)
    if (command === 'quote-sol') {
      if (record !== ZeroHash || await nft.usedNonce(tokenId) || await nft.paused()) throw new Error('Order or token unavailable')
      const expiresAt = Math.floor(Date.now() / 1000) * 1000 + ORDER_TTL
      const quote = makeSolQuote(params, expiresAt)
      console.log(`Solana DEVNET only. Send ${formatUnits(quote.order.amount, 9)} native SOL to ${quote.treasury}`)
      console.log('Required memo:', quote.memo, '\nSOL_QUOTE_EXPIRES_MS:', expiresAt)
    } else if (record !== ZeroHash) {
      const expected = keccak256(AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [recipient, tokenId]))
      if (record !== expected) throw new Error('Order was previously delivered with different details')
      console.log('Already delivered:', { recipient, tokenId })
    } else {
      let mint
      let args
      if (v2) {
        // v2 on-chain: attestor signs the full metadata record (GIF+attrs+Field Log).
        const { args: baseArgs, domain, types, message } = recordIntent({ chainId: 11155111, contract, orderId, recipient, tokenId, nonce: tokenId })
        const signature = await attestor.signTypedData(domain, types, message)
        args = [...baseArgs, signature]
        mint = { state: 'authorized', tokenId }
      } else {
        ({ mint, args } = command === 'deliver-sol'
          ? await signPaidOrder(await verifyDevnetPayment(makeSolQuote(params, Number(required('SOL_QUOTE_EXPIRES_MS'))),
            required('SOL_PAYMENT_SIGNATURE')), params)
          : await mockAuthorization(params))
      }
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

function makeSolQuote(params, expiresAt) {
  return solQuote({ ...params, lamports: Number(required('SOL_PRICE_LAMPORTS')),
    treasury: required('SOL_DEVNET_TREASURY'), expiresAt })
}
