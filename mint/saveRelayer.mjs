// Sponsored Sepolia save-anchor relayer. Players sign EIP-712 data with their
// own wallet; the house wallet pays gas so anchoring never costs player ETH.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Wallet, JsonRpcProvider, Contract, verifyTypedData, id } from 'ethers'

const dir = path.dirname(fileURLToPath(import.meta.url))
const env = fs.existsSync(path.join(dir, '.env.testnet'))
  ? Object.fromEntries(fs.readFileSync(path.join(dir, '.env.testnet'), 'utf8')
      .split(/\r?\n/).filter(l => /^[A-Z0-9_]+=/.test(l))
      .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)] }))
  : {}
const registry = JSON.parse(fs.readFileSync(path.join(dir, 'sepolia-save-registry.json'), 'utf8'))
const rpcUrl = env.TRIX_SEPOLIA_RPC_URL || process.env.TRIX_SEPOLIA_RPC_URL
const provider = new JsonRpcProvider(rpcUrl)
const sponsor = new Wallet(env.SEPOLIA_SPONSOR_KEY || process.env.SEPOLIA_SPONSOR_KEY, provider)
const contract = new Contract(registry.address, registry.abi, sponsor)
const DOMAIN = { name: 'SCUPH SAFARI Save Registry', version: '1', chainId: 11155111, verifyingContract: registry.address }
const TYPES = { Anchor: [
  { name: 'player', type: 'address' }, { name: 'saveHash', type: 'bytes32' },
  { name: 'pointer', type: 'string' }, { name: 'nonce', type: 'uint256' },
] }
const ALLOWED_ORIGIN = /^https?:\/\/(goldennftplatform-svg\.github\.io|scuph\.eth\.limo|ss\.aisp\.live|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/i
const rate = { ip: new Map(), player: new Map() }
const limit = (map, key, max, windowMs = 60_000) => {
  const now = Date.now(), hits = (map.get(key) || []).filter(t => now - t < windowMs)
  if (hits.length >= max) return false
  hits.push(now); map.set(key, hits)
  return true
}
let queue = Promise.resolve()

async function handleAnchor(body) {
  const { player, blobHex, nonce, signature } = body || {}
  if (!/^0x[0-9a-f]+$/i.test(blobHex || '') || (blobHex.length - 2) / 2 > 8192) throw Error('Invalid blob')
  const blob = '0x' + blobHex.replace(/^0x/i, '')
  const bytes = (blob.length - 2) / 2
  if (bytes === 0 || bytes > 8192) throw Error('Invalid blob size')
  const saveHash = '0x' + (await import('node:crypto')).createHash('sha256').update(Buffer.from(blob.slice(2), 'hex')).digest('hex')
  const submit = async () => {
    const expectedNonce = Number(await contract.nonces(player)) + 1
    if (Number(nonce) !== expectedNonce) throw Error(`Bad nonce: expected ${expectedNonce}`)
    const signer = verifyTypedData(DOMAIN, TYPES, { player, saveHash, pointer: '', nonce: String(nonce) }, signature)
    if (signer.toLowerCase() !== String(player).toLowerCase()) throw Error('Signature does not match player')
    const fee = await provider.getFeeData()
    const overrides = { gasLimit: 400_000 }
    if (fee.maxFeePerGas && fee.maxFeePerGas < 20_000_000_000n) {
      overrides.maxFeePerGas = 20_000_000_000n
      overrides.maxPriorityFeePerGas = 1_000_000_000n
    }
    const tx = await contract.anchorBytes(player, blob, nonce, signature, overrides)
    const receipt = await tx.wait()
    if (receipt.status !== 1) throw Error('Sepolia transaction reverted')
    return { txHash: receipt.hash, saveHash, nonce: Number(nonce),
      gasUsed: receipt.gasUsed.toString(), blockNumber: receipt.blockNumber }
  }
  const result = await (queue = queue.then(submit, submit))
  return result
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin
  if (origin && ALLOWED_ORIGIN.test(origin)) res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Headers', 'content-type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  if (req.method === 'OPTIONS') return res.writeHead(204).end()
  try {
    const ip = req.socket.remoteAddress || 'unknown'
    if (req.method === 'GET' && req.url === '/health') {
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
        ok: true, chainId: 11155111, contract: registry.address, sponsor: sponsor.address,
        gasBalance: (await provider.getBalance(sponsor.address)).toString(),
        headNonce: Number(await contract.nonces(sponsor.address)),
      }))
    }
    if (req.method !== 'POST' || req.url !== '/anchor-bytes') throw Error('Not found')
    if (!limit(rate.ip, ip, 60)) throw Error('IP rate limit')
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!/^0x[0-9a-fA-F]{40}$/.test(body.player || '')) throw Error('Invalid player')
    if (!limit(rate.player, body.player.toLowerCase(), 20)) throw Error('Player rate limit')
    const result = await handleAnchor(body)
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result))
  } catch (error) {
    res.writeHead(400, { 'content-type': 'application/json' })
      .end(JSON.stringify({ error: error.shortMessage || error.message || 'Bad request' }))
  }
})

const port = Number(process.env.PORT || 8789)
server.listen(port, () => console.log(JSON.stringify({ listening: port, contract: registry.address, sponsor: sponsor.address })))
