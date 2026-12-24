// End-to-end proof: 20 test wallets, sponsored Sepolia relayer, full campaign
// recovery from SavedBytes logs (browser gzip + sha256 + EIP-712 + on-chain).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Wallet, JsonRpcProvider, Contract, id } from 'ethers'

const dir = path.dirname(fileURLToPath(import.meta.url))
const env = Object.fromEntries(fs.readFileSync(path.join(dir, '.env.testnet'), 'utf8')
  .split(/\r?\n/).filter(l => /^[A-Z0-9_]+=/.test(l))
  .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)] }))
const registry = JSON.parse(fs.readFileSync(path.join(dir, 'sepolia-save-registry.json'), 'utf8'))
const rpcUrl = env.TRIX_SEPOLIA_RPC_URL || process.env.TRIX_SEPOLIA_RPC_URL
const provider = new JsonRpcProvider(rpcUrl)
const contract = new Contract(registry.address, registry.abi, provider)
const DOMAIN = { name: 'SCUPH SAFARI Save Registry', version: '1', chainId: 11155111, verifyingContract: registry.address }
const TYPES = { Anchor: [
  { name: 'player', type: 'address' }, { name: 'saveHash', type: 'bytes32' },
  { name: 'pointer', type: 'string' }, { name: 'nonce', type: 'uint256' },
] }
const PORT = 8791
const sorted = v => Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v
const sha = buf => '0x' + createHash('sha256').update(buf).digest('hex')
const encode = save => '0x01' + gzipSync(Buffer.from(JSON.stringify(sorted(save)))).toString('hex')

const relayer = spawn(process.execPath, ['saveRelayer.mjs'], {
  cwd: dir, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'],
})
relayer.stderr.on('data', d => process.stderr.write(d))
const waitHealth = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/health`)
      if (r.ok) return await r.json()
    } catch {}
    await new Promise(r => setTimeout(r, 250))
  }
  throw Error('Relayer did not start')
}

try {
  const health = await waitHealth()
  const sponsorStart = await provider.getBalance(health.sponsor)
  const results = []
  for (let i = 0; i < 20; i++) {
    const wallet = Wallet.createRandom()
    const save = {
      rev: i + 1, level: 3 + (i % 10), coins: 120 + i * 37,
      activeCharacter: ['cleo-litterly', 'cedar-fox', 'maeve-mutt'][i % 3],
      dialogueSeen: ['intro', 'dispatch'],
      upgrades: { mower: i % 4, bike: i % 3 },
      campaign: { owned: [0, 1, 2], city: i % 5 },
    }
    const blobHex = encode(save)
    const saveHash = sha(Buffer.from(blobHex.slice(2), 'hex'))
    const nonce = 1
    const signature = await wallet.signTypedData(DOMAIN, TYPES,
      { player: wallet.address, saveHash, pointer: '', nonce })
    const res = await fetch(`http://127.0.0.1:${PORT}/anchor-bytes`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ player: wallet.address, blobHex, nonce, signature }),
    })
    const json = await res.json()
    if (!res.ok) throw Error(`Wallet ${i}: ${json.error}`)
    // Recover the campaign strictly from the Sepolia transaction receipt logs.
    const receipt = await provider.getTransactionReceipt(json.txHash)
    const parsed = receipt.logs.filter(l => l.address.toLowerCase() === registry.address.toLowerCase())
      .map(l => { try { return contract.interface.parseLog(l) } catch { return null } })
      .find(e => e?.name === 'SavedBytes' && e.args.saveHash === saveHash)
    if (!parsed) throw Error(`Wallet ${i}: missing SavedBytes log`)
    const recoveredBlob = parsed.args.blob
    if (sha(Buffer.from(recoveredBlob.slice(2), 'hex')) !== saveHash) throw Error(`Wallet ${i}: blob hash mismatch`)
    if (!recoveredBlob.startsWith('0x01')) throw Error(`Wallet ${i}: unsupported blob header`)
    const recovered = JSON.parse(gunzipSync(Buffer.from(recoveredBlob.slice(4), 'hex')).toString('utf8'))
    if (JSON.stringify(recovered) !== JSON.stringify(sorted(save))) throw Error(`Wallet ${i}: recovered save mismatch`)
    results.push({ wallet: wallet.address, txHash: json.txHash, saveHash, gasUsed: json.gasUsed,
      blobBytes: (recoveredBlob.length - 2) / 2, recovered: true })
    console.log(`ok ${i + 1}/20 ${wallet.address} ${json.txHash}`)
  }
  const sponsorEnd = await provider.getBalance(health.sponsor)
  const out = {
    chainId: 11155111, contract: registry.address, sponsor: health.sponsor,
    wallets: results.length, allRecovered: results.every(r => r.recovered),
    sponsorEthSpent: (sponsorStart - sponsorEnd).toString(),
    avgGasUsed: Math.round(results.reduce((a, r) => a + Number(r.gasUsed), 0) / results.length),
    results,
  }
  fs.writeFileSync(path.join(dir, 'save-anchor-smoke.json'), JSON.stringify(out, null, 2))
  console.log(JSON.stringify({ ...out, results: `${results.length} entries` }, null, 2))
} finally {
  relayer.kill()
}
