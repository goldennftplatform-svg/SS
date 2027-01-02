import { checkoutHttp } from './checkoutHttp.mjs'
import { watchPayment } from './phantomPayment.mjs'
import { matchesDelivery, verifySettlement } from './checkoutReceipts.mjs'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { Contract, Interface, JsonRpcProvider, Wallet, ZeroAddress, encodeBase58, hexlify, keccak256, parseUnits, sha256 } from 'ethers'
import { advanceOrder, depositWallet, orderStore } from './depositOrders.mjs'
import { scuphRail } from './devnetScuph.mjs'
import { recordIntent } from './record.mjs'
import { verifyOrderAuthorization } from './orderAuthorization.mjs'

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
  'function deliver(string orderId,address recipient,uint256 tokenId,uint256 nonce,bytes metadata,bytes signature)',
])
const collection = mintMode === 'erc721' && new Contract(contractAddress, [
  'function metadataRecord(uint256) view returns (address)',
  'function usedNonce(uint256) view returns (bool)',
], evm)
if (process.env.REQUIRE_ORDER_INTENT === '0') throw Error('Unsigned reservations are disabled')
const intentDomain = {
  name: 'Olympus Checkout',
  version: '1',
  chainId: 11155111,
  verifyingContract: contractAddress || '0x0000000000000000000000000000000000000000',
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
// The single worker persists each signed transaction before taking another
// order. A failed signing attempt must not leave an unused nonce in the queue.
async function nextSponsorNonce() {
  const pending = BigInt(await evm.getTransactionCount(gasWallet.address, 'pending'))
  const saved = db.prepare('SELECT max(nonce) AS nonce FROM orders WHERE nonce IS NOT NULL').get().nonce
  const floor = saved == null ? 0n : BigInt(saved) + 1n
  return pending > floor ? pending : floor
}
const scuphConfig = JSON.parse(await readFile(process.env.DEVNET_SCUPH_CONFIG || 'devnet-scuph.json', 'utf8'))
if (!scuphConfig.mint || !scuphConfig.treasuryTokenAccount || !scuphConfig.sourceTokenAccount ||
    scuphConfig.sourceTokenAccount === scuphConfig.treasuryTokenAccount) throw Error('Configure devnet $SCUPH fixture first')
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
  available: collection && (async pet => {
    const [record, used] = await Promise.all([collection.metadataRecord(pet), collection.usedNonce(pet)])
    return record === ZeroAddress && !used
  }),
  async verifyIntent(request, now) {
    if (request.payer && mintMode !== 'erc721') throw Error('Phantom payment requires sponsored ERC-721 delivery')
    if (!request.payer && origin.startsWith('https:')) throw Error('Sign the checkout with your Solana wallet')
    verifyOrderAuthorization(intentDomain, request, now)
  },
  async quote(pet, recipient, id) {
    if (await evm.getCode(recipient) !== '0x') throw Error('Use a standard Ethereum receiving wallet')
    let data
    let to = recipient
    if (mintMode === 'erc721') {
      const { args, domain, types, message } = recordIntent({
        chainId: 11155111, contract: contractAddress, orderId: id, recipient, tokenId: pet, nonce: pet,
      })
      const signature = await attestor.signTypedData(domain, types, message)
      data = contractInterface.encodeFunctionData('deliver', [...args, signature])
      to = contractAddress
    } else {
      // Calldata fallback: embed full metadata bytes (no on-chain ERC-721 delivery).
      const metadataSet = process.env.METADATA_SET || 'testnet'
      const file = await readFile(new URL(`../dist/${metadataSet}/companions/${pet}.json`, import.meta.url), 'utf8')
      const metadata = JSON.parse(file)
      const uri = metadata.image.replace(';base64,', `;name=olympus-sepolia-${pet}-${id};base64,`)
      const bytes = Buffer.from(uri)
      const compressed = gzipSync(bytes)
      data = hexlify(bytes.length <= compressed.length * 10 ? compressed : bytes)
    }
    return { data, ...await price(to, data) }
  },
  async payment(row) {
    return watchPayment(sol, row)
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
  async prepareSettlement(row) {
    return scuph.prepareSettlement(row)
  },
  async settlement(row) {
    return verifySettlement(scuph, sol, row, scuphConfig)
  },
  async sign(row) {
    if (row.simulatedScuph !== 45000 || !row.payment || !row.sweepSig || !row.scuphSig) throw Error('Missing test settlement')
    const to = mintMode === 'erc721' ? contractAddress : row.recipient
    const { balance, fee, ...gas } = await price(to, row.data)
    if (balance < fee) return null
    const nonce = await nextSponsorNonce()
    const raw = await gasWallet.signTransaction({ chainId: 11155111, type: 2, nonce, to, value: 0, data: row.data, ...gas })
    return { nonce, raw, hash: keccak256(raw) }
  },
  async submitOrRecover(row) {
    const receipt = await evm.getTransactionReceipt(row.hash)
    if (receipt) {
      if (mintMode === 'erc721' && !matchesDelivery(receipt, row, contractAddress)) return { status: 0 }
      return receipt
    }
    if (!await evm.getTransaction(row.hash)) await evm.broadcastTransaction(row.raw)
    return null
  },
}

const origin = process.env.CHECKOUT_ORIGIN || 'http://localhost:5174'
const requestLimit = Number(process.env.CHECKOUT_RATE_LIMIT_PER_MINUTE || 30)
const service = checkoutHttp({ db, rails, sol, origin, requestLimit })
const port = Number(process.env.PORT || 8787)
service.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Test checkout port ${port}; refill Sepolia gas tank: ${gasWallet.address}`))
async function tick() {
  try {
    const rows = db.prepare("SELECT * FROM orders WHERE state IN ('awaiting_sol','deposited','sweeping','settling','settled','submitted') ORDER BY created").all()
    for (const row of rows) {
      try { await advanceOrder(db, rails, row) }
      catch (error) { console.error('Order queued:', row.id, row.state, error.code || error.name) }
    }
  } finally { setTimeout(tick, 10000) }
}
void tick()
