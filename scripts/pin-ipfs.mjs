// Pin the built game (dist/) to IPFS via Pinata and print the ENS contenthash + setContenthash calldata.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createRequire } from 'node:module'

const { Interface, namehash } = createRequire(new URL('../mint/package.json', import.meta.url))('ethers')
const envText = readFileSync('mint/.env.testnet', 'utf8')
const jwt = process.env.PINATA_JWT || envText.split(/\r?\n/).find(l => l.startsWith('PINATA_JWT='))?.slice('PINATA_JWT='.length).trim()
if (!jwt) throw Error('PINATA_JWT not found')

function walk(dir, base = dir) {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full, base) : [full]
  })
}

const existingCid = process.argv.find(a => a.startsWith('--cid='))?.slice('--cid='.length)
let cid, data
if (existingCid) {
  cid = existingCid
  data = { cid }
} else {
  const root = process.argv[2] || 'dist'
  const files = walk(root)
  const form = new FormData()
  for (const file of files) {
    const rel = relative(root, file).replaceAll('\\', '/')
    form.append('file', new Blob([readFileSync(file)]), rel)
  }
  form.append('network', 'public')
  form.append('name', `scuph-safari-${new Date().toISOString().slice(0, 10)}`)
  form.append('cid_version', 'v1')

  console.log(`Pinning ${files.length} files from ${root}...`)
  const res = await fetch('https://uploads.pinata.cloud/v3/files', {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}` },
    body: form,
  })
  const body = await res.json()
  if (!res.ok) throw Error('Pinata ' + res.status + ': ' + JSON.stringify(body))
  data = body.data || body
  cid = data.cid
  console.log('CID', cid, 'Size', data.size, 'Files', data.number_of_files)
}

// ENSIP-7 contenthash for IPFS CIDv1: 0xe3010170 || multihash
const base58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function decodeBase58(str) {
  let n = 0n
  for (const c of str) n = n * 58n + BigInt(base58.indexOf(c))
  let hex = n.toString(16)
  if (hex.length % 2) hex = '0' + hex
  for (const c of str) { if (c !== '1') break; hex = '00' + hex }
  return Buffer.from(hex, 'hex')
}
function decodeBase32(str) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
  let bits = 0, value = 0, out = []
  for (const c of str.toLowerCase()) {
    value = (value << 5) | alphabet.indexOf(c)
    bits += 5
    if (bits >= 8) { bits -= 8; out.push((value >>> bits) & 0xff) }
  }
  return Buffer.from(out)
}
const cidBytes = cid.startsWith('Qm') ? Buffer.concat([Buffer.from([0x12, 0x20]), decodeBase58(cid).subarray(2)]) : decodeBase32(cid.slice(1))
if (cidBytes[0] !== 0x01 || cidBytes[1] !== 0x70) throw Error('Unexpected CIDv1 codec: ' + cidBytes.subarray(0, 2).toString('hex'))
const contenthash = '0xe3010170' + cidBytes.subarray(2).toString('hex')
const dnsName = '0x' + ['scuph', 'eth'].map(l => l.length.toString(16).padStart(2, '0') + Buffer.from(l, 'ascii').toString('hex')).join('') + '00'
const resolver = '0x5315F12869c86F1833eaD6345AAbbd2b4326D1D5'
const iface = new Interface(['function setContenthash(bytes name, bytes hash)'])
const calldata = iface.encodeFunctionData('setContenthash', [dnsName, contenthash])
const info = {
  cid,
  gateway: `https://gateway.pinata.cloud/ipfs/${cid}/`,
  subdomain: `https://${cid}.ipfs.dweb.link/`,
  ensName: 'scuph.eth',
  ensNamehash: namehash('scuph.eth'),
  contenthash,
  resolver,
  dnsName,
  to: resolver,
  data: calldata,
  pinata: data,
}
writeFileSync('artifacts/ens-scuph-contenthash.json', JSON.stringify(info, null, 2) + '\n')
console.log(JSON.stringify(info, null, 2))
