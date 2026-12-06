// Pure lifecycle for an Olympus Companions mint order. Chain access, payment
// matching, signing and storage belong to the order service, not the game.
// Keeping these rules pure lets them run in tests before any real funds move.
//
// The rule that matters most: a Solana payment never mints by itself. It can
// only move an order to "paid", and only a confirmed order can be authorized.

export const ORDER_TTL = 30 * 60 * 1000
export const MAX_SUPPLY = 2222
export const MINT_STATES = Object.freeze([
  'awaiting_payment', 'payment_seen', 'paid', 'minting',
  'delivered', 'mint_failed', 'refund_due', 'refunded', 'expired', 'cancelled',
])

const NEXT = {
  awaiting_payment: ['payment_seen', 'refund_due', 'expired', 'cancelled'],
  payment_seen: ['paid', 'refund_due'],
  paid: ['minting', 'refund_due'],
  minting: ['delivered', 'mint_failed'],
  mint_failed: ['refund_due'],
  refund_due: ['refunded'],
  expired: ['refund_due'],
  delivered: [],
  refunded: [],
  cancelled: [],
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/
// Solana transaction signatures are base58, typically 87-88 characters.
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{32,128}$/
const TX_HASH = /^0x[0-9a-fA-F]{64}$/
const ORDER_ID = /^[A-Za-z0-9_-]{6,40}$/
const CURRENCIES = new Set(['SCUPH', 'SOL'])

function enter(order, state, patch = {}, now = order.updatedAt, note) {
  if (!NEXT[order.state]?.includes(state)) {
    throw new Error(`Order ${order.id} cannot move from ${order.state} to ${state}.`)
  }
  return {
    ...order,
    ...patch,
    state,
    updatedAt: now,
    history: [...order.history, { state, at: now, ...(note ? { note } : {}) }],
  }
}

export function createMintOrder({ id, house = '', recipient, amount, currency, now = Date.now(), ttl = ORDER_TTL }) {
  if (!ORDER_ID.test(id ?? '')) throw new Error('Invalid order id.')
  if (!ADDRESS.test(recipient ?? '')) throw new Error('Enter a valid Ethereum-compatible address.')
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Order amount must be a positive integer.')
  if (!CURRENCIES.has(currency)) throw new Error('Unsupported payment currency.')
  if (!Number.isFinite(now) || !Number.isFinite(ttl) || ttl <= 0) throw new Error('Invalid order timing.')
  return {
    id,
    house: String(house).slice(0, 16),
    recipient: recipient.toLowerCase(),
    amount,
    currency,
    createdAt: now,
    expiresAt: now + ttl,
    state: 'awaiting_payment',
    payment: null,
    mint: null,
    refund: null,
    reason: null,
    updatedAt: now,
    history: [{ state: 'awaiting_payment', at: now }],
  }
}

// The watcher has already matched this payment to the order's reference key.
// This function records it and refuses to let one order take two payments.
export function paymentSeen(order, payment, now = Date.now()) {
  if (!SIGNATURE.test(payment?.signature ?? '')) throw new Error('Invalid payment signature.')
  if (order.payment?.signature === payment.signature) return order
  if (['delivered', 'refunded', 'cancelled'].includes(order.state)) {
    throw new Error(`Order is already ${order.state}.`)
  }
  if (order.payment) throw new Error('A different payment is already attached to this order.')
  const record = {
    signature: payment.signature,
    amount: payment.amount,
    currency: payment.currency,
    slot: payment.slot ?? null,
  }
  if (order.state === 'expired') {
    return enter(order, 'refund_due', { payment: record, reason: 'Payment arrived after the order expired.' }, now, 'late payment')
  }
  if (payment.amount !== order.amount || payment.currency !== order.currency) {
    return enter(order, 'refund_due', { payment: record, reason: 'Payment amount or currency did not match the order.' }, now, 'payment mismatch')
  }
  return enter(order, 'payment_seen', { payment: record }, now)
}

export function confirmPayment(order, { signature, confirmations, finalized = true }, minimum = 1, now = Date.now()) {
  if (order.state !== 'payment_seen') throw new Error('Only a seen payment can be confirmed.')
  if (order.payment.signature !== signature) throw new Error('Payment signature does not match the order.')
  if (!finalized || !Number.isInteger(confirmations) || confirmations < minimum) throw new Error('Payment is not final yet.')
  return enter(order, 'paid', {}, now)
}

export function authorizeMint(order, { tokenId, nonce, contract, chainId }, now = Date.now()) {
  if (order.mint) throw new Error('This order already has a mint authorization.')
  if (order.state !== 'paid') throw new Error('Payment must be confirmed before minting.')
  if (!Number.isInteger(tokenId) || tokenId < 1 || tokenId > MAX_SUPPLY) throw new Error(`Token id must be between 1 and ${MAX_SUPPLY}.`)
  if (!Number.isSafeInteger(nonce) || nonce <= 0) throw new Error('Mint nonce must be a positive integer.')
  if (!ADDRESS.test(contract ?? '') || !Number.isInteger(chainId) || chainId <= 0) throw new Error('Invalid mint contract domain.')
  return enter(order, 'minting', {
    mint: { tokenId, nonce, contract: contract.toLowerCase(), chainId, authorizedAt: now, txHash: null },
  }, now)
}

export function recordMint(order, { txHash, tokenId }, now = Date.now()) {
  if (order.state !== 'minting') throw new Error('No mint is in progress.')
  if (!TX_HASH.test(txHash ?? '')) throw new Error('Invalid mint transaction hash.')
  if (tokenId !== order.mint.tokenId) throw new Error('Minted token does not match the authorization.')
  return enter(order, 'delivered', { mint: { ...order.mint, txHash, mintedAt: now } }, now)
}

export function mintFailed(order, reason, now = Date.now()) {
  if (order.state !== 'minting') throw new Error('No mint is in progress.')
  if (!String(reason ?? '').trim()) throw new Error('A failure reason is required.')
  return enter(order, 'mint_failed', { reason: String(reason) }, now)
}

export function requestRefund(order, now = Date.now()) {
  if (!['mint_failed', 'payment_seen', 'paid'].includes(order.state)) throw new Error('Order has no refundable payment.')
  return enter(order, 'refund_due', {}, now)
}

export function recordRefund(order, { signature }, now = Date.now()) {
  if (order.state !== 'refund_due') throw new Error('Order does not need a refund.')
  if (!SIGNATURE.test(signature ?? '')) throw new Error('Invalid refund signature.')
  return enter(order, 'refunded', { refund: { signature, at: now } }, now)
}

export function expireOrder(order, now = Date.now()) {
  if (order.state !== 'awaiting_payment') throw new Error('Only an unpaid order can expire.')
  if (now < order.expiresAt) throw new Error('Order has not expired yet.')
  return enter(order, 'expired', {}, now)
}

export function cancelOrder(order, now = Date.now()) {
  if (order.state !== 'awaiting_payment') throw new Error('Only an unpaid order can be cancelled.')
  return enter(order, 'cancelled', {}, now)
}

// The exact EIP-712 payload the mint contract should verify. The contract
// domain is finalized together with the deployed contract.
export function mintAuthorization(order) {
  if (order.state !== 'minting' || !order.mint) throw new Error('No mint authorization to sign.')
  return {
    domain: {
      name: 'Olympus Companions',
      version: '1',
      chainId: order.mint.chainId,
      verifyingContract: order.mint.contract,
    },
    types: {
      Mint: [
        { name: 'orderId', type: 'string' },
        { name: 'recipient', type: 'address' },
        { name: 'tokenId', type: 'uint256' },
        { name: 'nonce', type: 'uint256' },
      ],
    },
    message: {
      orderId: order.id,
      recipient: order.recipient,
      tokenId: order.mint.tokenId,
      nonce: order.mint.nonce,
    },
  }
}
