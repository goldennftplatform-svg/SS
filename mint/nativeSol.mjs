import { decodeBase58, encodeBase58, getAddress, id, toBeHex, ZeroAddress } from 'ethers'
import { createMintOrder, confirmPayment, MAX_SUPPLY, ORDER_TTL, paymentSeen } from '../src/game/mintOrders.js'

const SYSTEM = '11111111111111111111111111111111'
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
const COMPUTE = 'ComputeBudget111111111111111111111111111111'
const DEVNET = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'

export function solQuote({ orderId, recipient, tokenId, contract, treasury, lamports, expiresAt }) {
  const address = getAddress(contract)
  if (address === ZeroAddress || getAddress(recipient) === ZeroAddress) throw new Error('Zero address')
  if (!Number.isInteger(tokenId) || tokenId < 1 || tokenId > MAX_SUPPLY) throw new Error('Invalid token ID')
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= ORDER_TTL) throw new Error('Invalid expiry')
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(treasury) ||
      encodeBase58(toBeHex(decodeBase58(treasury), 32)) !== treasury ||
      treasury === SYSTEM) throw new Error('Invalid devnet treasury')
  const order = createMintOrder({ id: orderId, recipient, amount: lamports, currency: 'SOL', now: expiresAt - ORDER_TTL })
  const memo = 'olympus-devnet:' + id(JSON.stringify([11155111, address, order.id, order.recipient,
    tokenId, treasury, lamports, expiresAt]))
  return { order, tokenId, treasury, memo }
}

// Accept one simple native transfer and one exact order memo. Token transfers,
// inner instructions and multi-order transactions are not this checkout format.
export function matchSolTransfer(quote, signature, tx) {
  const { order, treasury, memo } = quote
  const timestamp = tx?.blockTime * 1000
  if (tx?.meta?.err !== null || tx.transaction?.signatures?.[0] !== signature ||
      !Number.isSafeInteger(timestamp) || timestamp < order.createdAt || timestamp >= order.expiresAt) {
    throw new Error('Missing, failed or out-of-window SOL payment')
  }
  const message = tx.transaction.message
  const instructions = message.instructions.filter(ix => ix.programId !== COMPUTE)
  const transfer = instructions.find(ix => ix.programId === SYSTEM && ix.parsed?.type === 'transfer')
  const info = transfer?.parsed.info
  if (instructions.length !== 2 || !instructions.some(ix => ix.programId === MEMO && ix.parsed === memo) ||
      info?.destination !== treasury || info.source === treasury || info.lamports !== order.amount ||
      tx.meta.innerInstructions?.some(group => group.instructions.length)) throw new Error('SOL payment does not match quote')
  const seen = paymentSeen(order, { signature, amount: info.lamports, currency: 'SOL', slot: tx.slot }, timestamp)
  return confirmPayment(seen, { signature, confirmations: 1, finalized: true })
}

export async function verifyDevnetPayment(quote, signature) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature)) throw new Error('Invalid Solana signature')
  async function rpc(method, params = []) {
    const res = await fetch(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
    if (!res.ok) throw new Error(`Devnet RPC: HTTP ${res.status}`)
    const response = await res.json()
    if (response.error) throw new Error(response.error.message)
    return response.result
  }
  if (await rpc('getGenesisHash') !== DEVNET) throw new Error('Expected Solana devnet')
  const tx = await rpc('getTransaction', [signature, { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 }])
  return matchSolTransfer(quote, signature, tx)
}
