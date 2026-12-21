export const SEPOLIA = '0xaa36a7'
export const receiptKey = 'scuph.sepolia.inscription.v1'
export const inscriptionTag = (tokenId, from, to) => `scuph-sepolia-${tokenId}-${from.toLowerCase()}-${to.toLowerCase()}`

export async function checkWallet(provider, from) {
  const chain = await provider.request({ method: 'eth_chainId' })
  if (BigInt(chain) !== BigInt(SEPOLIA)) throw Error('Switch to Ethereum Sepolia before minting.')
  const accounts = await provider.request({ method: 'eth_accounts' })
  if (accounts[0]?.toLowerCase() !== from.toLowerCase()) throw Error('Wallet changed. Connect again.')
}

export async function prepareInscription({ provider, from, to, pet, portrait }) {
  await checkWallet(provider, from)
  if (!/^0x[0-9a-f]{40}$/i.test(to) || /^0x0{40}$/i.test(to)) throw Error('Enter a valid, nonzero Ethereum wallet address.')
  for (const address of new Set([from.toLowerCase(), to.toLowerCase()])) {
    if (await provider.request({ method: 'eth_getCode', params: [address, 'latest'] }) !== '0x') {
      throw Error('Use standard Ethereum accounts for this direct-calldata test.')
    }
  }
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(portrait))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  canvas.getContext('2d').drawImage(image, 0, 0, 40, 40)
  // Namespace test inscriptions by both wallets so different testers can try Maple.
  const tag = inscriptionTag(pet.id, from, to)
  const uri = canvas.toDataURL('image/png').replace(';base64,', `;name=${tag};base64,`)
  const data = '0x' + Array.from(new TextEncoder().encode(uri), byte => byte.toString(16).padStart(2, '0')).join('')
  const tx = { from, to, value: '0x0', chainId: SEPOLIA, data }
  const [gas, price, balance] = await Promise.all([
    provider.request({ method: 'eth_estimateGas', params: [tx] }),
    provider.request({ method: 'eth_gasPrice' }),
    provider.request({ method: 'eth_getBalance', params: [from, 'pending'] }),
  ])
  const gasLimit = BigInt(gas) * 11n / 10n
  const gasPrice = BigInt(price)
  const maxCost = gasLimit * gasPrice
  if (!gasPrice || !gasLimit) throw Error('Wallet could not quote gas.')
  if (BigInt(balance) < maxCost) throw Error(`Refill ${from} with Sepolia test ETH, then review again.`)
  return { tx: { ...tx, gas: `0x${gasLimit.toString(16)}`, gasPrice: price }, maxCost, balance: BigInt(balance),
    tag, expires: Date.now() + 60000 }
}

export function ether(wei) {
  const whole = wei / 10n ** 18n
  const decimals = (wei % 10n ** 18n).toString().padStart(18, '0').replace(/0+$/, '')
  return decimals ? `${whole}.${decimals}` : String(whole)
}
