import http from 'node:http'
import { isIP } from 'node:net'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { Interface, JsonRpcProvider, Wallet, encodeBase58, getAddress, hexlify, keccak256, parseUnits, sha256, verifyTypedData } from 'ethers'
import { advanceOrder, depositWallet, matchDeposit, openOrder, orderStore, publicOrder } from './depositOrders.mjs'
import { scuphRail } from './devnetScuph.mjs'

function required(name) {
  if (!process.env[name]) throw Error(`Configure ${name} on the backend`)
  return process.env[name]
}
const seed = required('DEVNET_DEPOSIT_SEED')
if (!/^[a-f0-9]{64}$/i.test(seed)) throw Error('DEVNET_DEPOSIT_SEED must be 32 random bytes in hex')
const solRpc = required('SOLANA_RPC_URL')
if (!/helius|devnet|mainnet-beta/i.test(solRpc)) throw Error('Use an explicit Helius Solana RPC URL for checkout')
const sol = new Connection(solRpc, 'finalized')
const treasury = new PublicKey(required('SOL_DEVNET_TREASURY'))
const evm = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL || required('TRIX_SEPOLIA_RPC_URL'))
const gasWallet = new Wallet(required('SEPOLIA_SPONSOR_KEY'), evm)
const mintMode = process.env.SEPOLIA_MINT_MODE || 'erc721'
const attestor = new Wallet(required('SEPOLIA_ATTESTOR_KEY'))
const contractAddress = process.env.SEPOLIA_CONTRACT
if (mintMode === 'erc721' && !/^0x[0-9a-f]{40}$/i.test(contractAddress || '')) {
  throw Error('Configure SEPOLIA_CONTRACT for ERC-721 delivery')
}
const contractInterface = new Interface([
  'function deliver(string orderId,address recipient,uint256 tokenId,uint256 nonce,string image,string attributes,bytes signature)',
])
const requireOrderIntent = process.env.REQUIRE_ORDER_INTENT === '1'
const intentDomain = {
  name: 'Olympus Checkout',
  version: '1',
  chainId: 11155111,
  verifyingContract: contractAddress || '0x0000000000000000000000000000000000000000',
}
const intentTypes = {
  OrderIntent: [
    { name: 'orderId', type: 'string' },
    { name: 'pet', type: 'uint256' },
    { name: 'recipient', type: 'address' },
    { name: 'expiresAt', type: 'uint256' },
  ],
}
if ((await evm.getNetwork()).chainId !== 11155111n ||
    await sol.getGenesisHash() !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG') throw Error('Expected Sepolia and Solana devnet')
if (mintMode === 'erc721' && await evm.getCode(contractAddress) === '0x') {
  throw Error('Configured ERC-721 contract has no deployed bytecode')
}
const lamports = Number(required('SOL_PRICE_LAMPORTS'))
if (!Number.isSafeInteger(lamports) || lamports < await sol.getMinimumBalanceForRentExemption(0)) throw Error('Set a test price high enough to fund a fresh devnet address')
const limit = Number(process.env.ORDER_LIMIT || process.env.TEST_ORDER_LIMIT || 10)
if (!Number.isSafeInteger(limit) || limit < 1) throw Error('Invalid test order limit')
const feeCap = parseUnits(process.env.MAX_GAS_GWEI || '5', 'gwei')
const gasReserve = parseUnits(process.env.MIN_GAS_RESERVE_ETH || '0', 'ether')
const db = orderStore(process.env.CHECKOUT_DB || 'test-checkout.sqlite')
let sponsorNonce = null
async function nextSponsorNonce() {
  const pending = BigInt(await evm.getTransactionCount(gasWallet.address, 'pending'))
  const saved = db.prepare('SELECT max(nonce) AS nonce FROM orders WHERE nonce IS NOT NULL').get().nonce
  const floor = saved == null ? 0n : BigInt(saved) + 1n
  sponsorNonce = sponsorNonce == null ? (pending > floor ? pending : floor) : sponsorNonce
  if (sponsorNonce < pending) sponsorNonce = pending
  return sponsorNonce++
}
const scuphConfig = JSON.parse(await readFile(process.env.DEVNET_SCUPH_CONFIG || 'devnet-scuph.json', 'utf8'))
if (!scuphConfig.mint || !scuphConfig.treasuryTokenAccount) throw Error('Configure devnet $SCUPH fixture first')
const scuphSource = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(required('DEVNET_SCUPH_SOURCE_KEY'))))
const scuph = scuphRail({ source: scuphSource, mint: scuphConfig.mint, treasuryTokenAccount: scuphConfig.treasuryTokenAccount })
db.exec('CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY, identity TEXT NOT NULL)')
const identity = JSON.stringify([sha256('0x' + seed), gasWallet.address, treasury.toBase58()])
db.prepare('INSERT OR IGNORE INTO config VALUES (1,?)').run(identity)
if (db.prepare('SELECT identity FROM config WHERE id=1').get().identity !== identity) throw Error('Wallet configuration differs from the existing order database')

async function price(to, data) {
  const [gas, fees, balance] = await Promise.all([evm.estimateGas({ from: gasWallet.address, to, data }),
    evm.getFeeData(), evm.getBalance(gasWallet.address, 'pending')])
  if (!fees.maxFeePerGas || fees.maxFeePerGas > feeCap) throw Error('Sepolia gas is above the configured cap')
  const gasLimit = gas * 11n / 10n
  return { balance, fee: gasLimit * fees.maxFeePerGas, gasLimit, maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas ?? 0n }
}
const rails = {
  seed: Buffer.from(seed, 'hex'), lamports, limit, gasReserve,
  async verifyIntent({ id, pet, recipient, signature, intentExpires }, now) {
    if (!requireOrderIntent) return
    if (typeof signature !== 'string' || !/^0x[0-9a-f]+$/i.test(signature)) {
      throw Error('Sign the checkout authorization with the recipient wallet')
    }
    if (!Number.isSafeInteger(intentExpires) || intentExpires < now + 30_000 || intentExpires > now + 15 * 60_000) {
      throw Error('Checkout authorization expired or has an invalid expiry')
    }
    const recovered = getAddress(verifyTypedData(intentDomain, intentTypes, {
      orderId: id, pet, recipient, expiresAt: intentExpires,
    }, signature))
    if (recovered !== recipient) throw Error('Checkout authorization does not match the recipient')
  },
  async quote(pet, recipient, id) {
    if (await evm.getCode(recipient) !== '0x') throw Error('Use a standard Ethereum receiving wallet')
    const metadataSet = process.env.METADATA_SET || 'testnet'
    const file = await readFile(new URL(`../dist/${metadataSet}/companions/${pet}.json`, import.meta.url), 'utf8')
    const metadata = JSON.parse(file)
    const uri = metadata.image.replace(';base64,', `;name=olympus-sepolia-${pet}-${id};base64,`)
    const attributes = JSON.stringify(metadata.attributes)
    const bytes = Buffer.from(uri)
    const compressed = gzipSync(bytes)
    let data = hexlify(bytes.length <= compressed.length * 10 ? compressed : bytes)
    let to = recipient
    if (mintMode === 'erc721') {
      const domain = { name: 'Olympus Companions', version: '1', chainId: 11155111,
        verifyingContract: contractAddress }
      const types = { Mint: [
        { name: 'orderId', type: 'string' }, { name: 'recipient', type: 'address' },
        { name: 'tokenId', type: 'uint256' }, { name: 'nonce', type: 'uint256' },
        { name: 'imageHash', type: 'bytes32' }, { name: 'attributesHash', type: 'bytes32' },
      ] }
      const message = {
        orderId: id, recipient, tokenId: pet, nonce: pet,
        imageHash: keccak256(Buffer.from(uri)),
        attributesHash: keccak256(Buffer.from(attributes)),
      }
      const signature = await attestor.signTypedData(domain, types, message)
      data = contractInterface.encodeFunctionData('deliver', [id, recipient, pet, pet, uri, attributes, signature])
      to = contractAddress
    }
    return { data, ...await price(to, data) }
  },
  async payment(row) {
    const entries = await sol.getSignaturesForAddress(new PublicKey(row.deposit), { limit: 10 }, 'finalized')
    for (const entry of entries.filter(e => !e.err)) {
      const tx = await sol.getParsedTransaction(entry.signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
      if (!tx) throw Error('Finalized transaction data temporarily unavailable')
      if (matchDeposit(tx, row)) return { signature: entry.signature }
    }
    return { review: entries.some(e => !e.err) }
  },
  async prepareSweep(row) {
    const owner = depositWallet(this.seed, row.id)
    const { blockhash, lastValidBlockHeight } = await sol.getLatestBlockhash()
    const tx = new Transaction({ feePayer: owner.publicKey, recentBlockhash: blockhash })
    const transfer = amount => SystemProgram.transfer({ fromPubkey: owner.publicKey, toPubkey: treasury, lamports: amount })
    tx.add(transfer(row.amount))
    const { value: fee } = await sol.getFeeForMessage(tx.compileMessage())
    if (!Number.isSafeInteger(fee) || fee >= row.amount) throw Error('Cannot quote devnet sweep fee')
    tx.instructions = [transfer(row.amount - fee)]
    tx.sign(owner)
    return { raw: tx.serialize().toString('base64'), signature: encodeBase58(tx.signature), height: lastValidBlockHeight }
  },
  async sweep(row) {
    const status = (await sol.getSignatureStatuses([row.sweepSig], { searchTransactionHistory: true })).value[0]
    if (status?.confirmationStatus === 'finalized') return status.err ? 'failed' : 'finalized'
    if (status) return 'pending'
    if (await sol.getBlockHeight('finalized') > row.sweepHeight) {
      // Recheck after observing the expiry height before allowing a new signature.
      const final = await sol.getSignatureStatuses([row.sweepSig], { searchTransactionHistory: true })
      return final.value[0] ? 'pending' : 'expired'
    }
    await sol.sendRawTransaction(Buffer.from(row.sweepRaw, 'base64'), { maxRetries: 2 })
    return 'pending'
  },
  async settle(row) {
    return scuph.settle(row)
  },
  async sign(row) {
    if (row.simulatedScuph !== 45000 || !row.payment || !row.sweepSig) throw Error('Missing test settlement')
    const to = mintMode === 'erc721' ? contractAddress : row.recipient
    const { balance, fee, ...gas } = await price(to, row.data)
    if (balance < fee) return null
    const nonce = await nextSponsorNonce()
    const raw = await gasWallet.signTransaction({ chainId: 11155111, type: 2, nonce, to, value: 0, data: row.data, ...gas })
    return { nonce, raw, hash: keccak256(raw) }
  },
  async submitOrRecover(row) {
    const receipt = await evm.getTransactionReceipt(row.hash)
    if (receipt) return receipt
    if (!await evm.getTransaction(row.hash)) await evm.broadcastTransaction(row.raw)
    return null
  },
}

const origin = process.env.CHECKOUT_ORIGIN || 'http://localhost:5174'
const requestWindowMs = 60_000
const requestLimit = Number(process.env.CHECKOUT_RATE_LIMIT_PER_MINUTE || 30)
if (!Number.isSafeInteger(requestLimit) || requestLimit < 1) throw Error('Invalid checkout rate limit')
const requestCounters = new Map()
function clientAddress(req) {
  // Do not trust forwarded headers unless a trusted reverse proxy has already
  // stripped and replaced them. The direct socket address is authoritative.
  return req.socket.remoteAddress || 'unknown'
}
function allowRequest(req) {
  const now = Date.now()
  const key = `${clientAddress(req)}:${req.method === 'POST' ? 'write' : 'read'}`
  const previous = requestCounters.get(key)
  if (!previous || now - previous.started >= requestWindowMs) {
    requestCounters.set(key, { started: now, count: 1 })
    return true
  }
  previous.count += 1
  return previous.count <= requestLimit
}
setInterval(() => {
  const cutoff = Date.now() - requestWindowMs
  for (const [key, value] of requestCounters) if (value.started < cutoff) requestCounters.delete(key)
}, requestWindowMs).unref()
const service = http.createServer(async (req, res) => {
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-type', 'application/json')
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'no-referrer')
  function send(code, object) { res.writeHead(code); res.end(JSON.stringify(object)) }
  if (req.headers.origin && req.headers.origin !== origin) return send(403, { error: 'Origin not allowed' })
  if (!isIP(clientAddress(req)) || !allowRequest(req)) {
    res.setHeader('retry-after', '60')
    return send(429, { error: 'Too many checkout requests. Try again shortly.' })
  }
  res.setHeader('access-control-allow-origin', origin)
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS')
  res.setHeader('access-control-allow-headers', 'Content-Type')
  try {
    if (req.method === 'OPTIONS') return send(204, {})
    if (req.url === '/api/test-orders' && req.method === 'POST') {
      if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Expected JSON' })
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 1200) return send(413, { error: 'Request too large' })
      }
      return send(201, await openOrder(db, rails, JSON.parse(body)))
    }
    const match = /^\/api\/test-orders\/([0-9a-f-]{36})$/.exec(req.url)
    if (req.method === 'GET' && match) {
      const row = db.prepare('SELECT * FROM orders WHERE id=?').get(match[1])
      return row ? send(200, publicOrder(row)) : send(404, { error: 'Unknown order' })
    }
    send(404, { error: 'Not found' })
  } catch (error) {
    console.error('Checkout request failed:', error.code || error.name)
    const known = /^(Test order limit|Gas tank needs|This companion|Invalid companion|Use a standard|Sepolia gas|Sign the checkout|Checkout authorization)/
    send(409, { error: known.test(error.message) ? error.message : 'Could not open order. Verify the recipient or contact the test operator.' })
  }
})
const port = Number(process.env.PORT || 8787)
service.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Test checkout port ${port}; refill Sepolia gas tank: ${gasWallet.address}`))
async function tick() {
  try {
    const rows = db.prepare("SELECT * FROM orders WHERE state IN ('awaiting_sol','deposited','sweeping','settled','submitted') ORDER BY created").all()
    for (const row of rows) {
      try { await advanceOrder(db, rails, row) }
      catch (error) { console.error('Order queued:', row.id, row.state, error.code || error.name, error.message) }
    }
  } finally { setTimeout(tick, 10000) }
}
void tick()
