const ETH_CHAIN_ID = 11155111n
const ETH_CHAIN_HEX = '0xaa36a7'
const OWNER_OF_SELECTOR = '0x6352211e'

export const walletLinkKey = 'scuph-wallet-links-v1'

function shortAddress(value) {
  return value ? `${value.slice(0, 6)}…${value.slice(-4)}` : ''
}

function readLinks() {
  try { return JSON.parse(localStorage.getItem(walletLinkKey) || '{}') } catch { return {} }
}

function writeLinks(links) {
  localStorage.setItem(walletLinkKey, JSON.stringify(links))
  return links
}

function message(kind, address) {
  const nonce = crypto.randomUUID()
  return {
    nonce,
    text: [
      'SCŪPH SAFARI wallet link',
      `Purpose: ${kind}`,
      `Wallet: ${address}`,
      `Nonce: ${nonce}`,
      'This signature authorizes account linking only. It moves no funds.',
    ].join('\n'),
  }
}

export function linkedWallets() {
  return readLinks()
}

export function clearLinkedWallets() {
  localStorage.removeItem(walletLinkKey)
}

export async function linkEthereum() {
  const provider = globalThis.ethereum
  if (!provider?.request) throw Error('MetaMask or another Ethereum wallet was not detected.')
  const accounts = await provider.request({ method: 'eth_requestAccounts' })
  const address = accounts?.[0]
  if (!/^0x[0-9a-f]{40}$/i.test(address || '')) throw Error('No Ethereum account was selected.')
  const chain = BigInt(await provider.request({ method: 'eth_chainId' }))
  if (chain !== ETH_CHAIN_ID) {
    try {
      await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: ETH_CHAIN_HEX }] })
    } catch (error) {
      if (Number(error?.code) !== 4902) throw error
      await provider.request({ method: 'wallet_addEthereumChain', params: [{
        chainId: ETH_CHAIN_HEX,
        chainName: 'Ethereum Sepolia',
        nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
        rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
        blockExplorerUrls: ['https://sepolia.etherscan.io'],
      }] })
      await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: ETH_CHAIN_HEX }] })
    }
  }
  const signed = message('Ethereum ownership verification', address)
  const signature = await provider.request({ method: 'personal_sign', params: [signed.text, address] })
  const links = writeLinks({ ...readLinks(), ethereum: { address, signature, nonce: signed.nonce, chainId: Number(ETH_CHAIN_ID), linkedAt: Date.now() } })
  return { address, display: shortAddress(address), links }
}

export async function linkSolana() {
  const provider = globalThis.phantom?.solana || (globalThis.solana?.isPhantom ? globalThis.solana : null)
  if (!provider?.connect || !provider?.signMessage) throw Error('Phantom was not detected. Open this page in Phantom or install the extension.')
  const result = await provider.connect()
  const address = result?.publicKey?.toString() || provider.publicKey?.toString()
  if (!address) throw Error('No Solana account was selected.')
  const signed = message('Solana payment identity linking', address)
  const encoded = new TextEncoder().encode(signed.text)
  const signedMessage = await provider.signMessage(encoded, 'utf8')
  const signature = Array.from(signedMessage.signature || [])
  const links = writeLinks({ ...readLinks(), solana: { address, signature, nonce: signed.nonce, network: 'mainnet-beta', linkedAt: Date.now() } })
  return { address, display: shortAddress(address), links }
}

export async function verifyOwnedToken(contract, tokenId) {
  const provider = globalThis.ethereum
  const address = readLinks().ethereum?.address
  if (!provider?.request || !address) throw Error('Link an Ethereum wallet before verifying a PFP.')
  if (!/^0x[0-9a-f]{40}$/i.test(contract || '')) throw Error('Configure the Sepolia PFP contract first.')
  const id = BigInt(tokenId)
  if (id < 1n || id > 2222n) throw Error('Choose a token from 1 to 2,222.')
  const data = OWNER_OF_SELECTOR + id.toString(16).padStart(64, '0')
  const owner = await provider.request({ method: 'eth_call', params: [{ to: contract, data }, 'latest'] })
  const ownerAddress = `0x${owner.slice(-40)}`
  if (ownerAddress.toLowerCase() !== address.toLowerCase()) {
    throw Error(`Token #${id} is owned by ${shortAddress(ownerAddress)}, not the linked wallet.`)
  }
  return { tokenId: Number(id), owner: ownerAddress, contract }
}
