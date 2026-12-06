import fs from 'node:fs'
import { createRequire } from 'node:module'
import solc from 'solc'
import { ContractFactory, encodeBase58, id } from 'ethers'
import { authorizeMint, confirmPayment, createMintOrder, mintAuthorization, paymentSeen } from '../src/game/mintOrders.js'
import { COMPANION_PRICE } from '../src/data/mintPrice.js'

const require = createRequire(import.meta.url)
export const metadataRoot = 'https://goldennftplatform-svg.github.io/SS/testnet/companions/'

export function contractArtifact() {
  const source = fs.readFileSync(new URL('./OlympusCompanions.sol', import.meta.url), 'utf8')
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity', sources: { 'OlympusCompanions.sol': { content: source } },
    settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  }), { import: path => ({ contents: fs.readFileSync(require.resolve(path), 'utf8') }) }))
  const errors = output.errors?.filter(item => item.severity === 'error') ?? []
  if (errors.length) throw new Error(errors.map(item => item.formattedMessage).join('\n'))
  return output.contracts['OlympusCompanions.sol'].OlympusCompanionsTestnet
}

export async function deploy(sponsor, attestor, root = metadataRoot) {
  const { abi, evm } = contractArtifact()
  const nft = await new ContractFactory(abi, evm.bytecode.object, sponsor).deploy(attestor, root)
  await nft.waitForDeployment()
  return nft
}

// Trusted operator fixture only. No public HTTP endpoint and no Solana transaction.
export async function mockAuthorization({ orderId, recipient, tokenId, contract, chainId, attestor,
  amount = COMPANION_PRICE, currency = 'SCUPH' }) {
  if (![31337, 11155111].includes(chainId)) throw new Error('Mock payments are testnet only')
  const order = createMintOrder({ id: orderId, recipient, currency: 'SCUPH', amount: COMPANION_PRICE })
  const signature = encodeBase58(id(`mock payment:${orderId}`))
  const seen = paymentSeen(order, { signature, amount, currency })
  const paid = confirmPayment(seen, { signature, confirmations: 1, finalized: true })
  return signPaidOrder(paid, { tokenId, contract, chainId, attestor })
}

export async function signPaidOrder(paid, { tokenId, contract, chainId, attestor }) {
  if (![31337, 11155111].includes(chainId)) throw new Error('Rehearsal signing is testnet only')
  const mint = authorizeMint(paid, { tokenId, nonce: tokenId, contract, chainId })
  const payload = mintAuthorization(mint)
  const signed = await attestor.signTypedData(payload.domain, payload.types, payload.message)
  return { mint, args: [paid.id, paid.recipient, tokenId, tokenId, signed] }
}
