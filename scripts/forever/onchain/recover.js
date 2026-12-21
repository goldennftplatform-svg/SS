// Recover the pinned game build straight from Sepolia, verifying every byte.
// Works in the browser: WebCrypto for hashes, brotli-dec-wasm for decoding.
import { initSync, decompress } from 'brotli-dec-wasm/web'
import wasm from 'brotli-dec-wasm/web/bg.wasm'

const CHAIN_ID = 11155111n
const ENDPOINTS = [
  'https://ethereum-sepolia.publicnode.com',
  'https://ethereum-sepolia-public.nodies.app',
  'https://sepolia.rpc.thirdweb.com',
]
const BATCH = 8, WORKERS = 3, TIMEOUT = 5500
const HEX32 = /^[0-9a-f]{64}$/i
const QUANTITY = /^0x[0-9a-f]+$/i
const ADDRESS = /^0x[0-9a-f]{40}$/i
// Chunk contracts are deployed with a leading 0x00 byte.
const CODE = /^0x00(?:[0-9a-f]{2}){1,24000}$/i

const isHex = (value, pattern) => typeof value === 'string' && pattern.test(value)
const lower = value => value.toLowerCase()

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}
async function sha256(bytes) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}
function codeBytes(raw) {
  if (!CODE.test(raw)) throw Error('Invalid contract bytecode')
  return Uint8Array.from(raw.slice(4).match(/../g), pair => parseInt(pair, 16))
}

let endpoint = 0, nextId = 0

// JSON-RPC batch. Responses are matched by id, never by position. Every
// attempt uses another endpoint; transport or validation errors fail over.
async function rpc(calls) {
  let failure
  // Claim a starting slot once so concurrent callers spread out and this
  // call's retries always walk distinct endpoints.
  const first = endpoint++
  for (let attempt = 0; attempt < ENDPOINTS.length; attempt++) {
    const url = ENDPOINTS[(first + attempt) % ENDPOINTS.length]
    const request = calls.map(call => ({
      jsonrpc: '2.0', id: ++nextId, method: call.method, params: call.params,
    }))
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(TIMEOUT),
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
      if (!response.ok) throw Error(`HTTP ${response.status}`)
      const body = await response.json()
      if (!Array.isArray(body)) throw Error('Expected a batch response')
      const byId = new Map(body.map(entry => [entry?.id, entry]))
      return await Promise.all(request.map(async ({ id }, index) => {
        const entry = byId.get(id)
        if (!entry || entry.error || !isHex(entry.result, QUANTITY))
          throw Error(`Invalid RPC response for id ${id}`)
        const check = calls[index].check
        return check ? await check(entry.result) : entry.result
      }))
    } catch (error) {
      failure = error
    }
  }
  throw Error(`Sepolia RPC unavailable: ${failure?.message || 'network error'}`)
}

export async function recover(pin, onProgress) {
  if (!pin || !isHex(pin.root, ADDRESS) || !isHex(pin.seal, HEX32) || !isHex(pin.release, HEX32)
    || !Number.isSafeInteger(pin.size) || pin.size < 1
    || !Number.isSafeInteger(pin.count) || pin.count < 1) throw Error('Invalid pin')

  // One chain check and one block number; every read below pins that block.
  const [, block] = await rpc([
    { method: 'eth_chainId', params: [], check: value => {
        if (BigInt(value) !== CHAIN_ID) throw Error('Wrong chain')
        return value
      } },
    { method: 'eth_blockNumber', params: [] },
  ])

  // Verify the sealed manifest bytes before parsing them; bad data fails over.
  const [sealed] = await rpc([{
    method: 'eth_getCode', params: [pin.root, block],
    check: async raw => {
      const data = codeBytes(raw)
      if (await sha256(data) !== lower(pin.seal)) throw Error('Manifest seal mismatch')
      return data
    },
  }])
  const manifest = JSON.parse(new TextDecoder().decode(sealed))
  const { version, codec, bytes, sha256: release, compressed, chunks } = manifest

  if (version !== 1 || codec !== 'br') throw Error('Unsupported manifest')
  if (bytes !== pin.size || release?.toLowerCase() !== lower(pin.release))
    throw Error('Manifest does not match pin')
  if (!isHex(compressed, HEX32)) throw Error('Invalid compressed hash')
  if (!Array.isArray(chunks) || chunks.length !== pin.count) throw Error('Chunk count mismatch')
  const seen = new Set()
  for (const chunk of chunks) {
    if (!isHex(chunk?.address, ADDRESS) || !isHex(chunk?.sha256, HEX32))
      throw Error('Invalid chunk entry')
    const address = lower(chunk.address)
    if (seen.has(address)) throw Error('Duplicate chunk address')
    seen.add(address)
  }

  // Fetch chunks in small batches with a few workers; each is checked alone.
  const parts = new Array(chunks.length)
  let next = 0, verified = 0
  async function worker() {
    while (next < chunks.length) {
      const start = next
      next = Math.min(chunks.length, start + BATCH)
      const batch = chunks.slice(start, next)
      // Verify each chunk inside the RPC call so bad data retries elsewhere.
      const results = await rpc(batch.map((chunk, i) => ({
        method: 'eth_getCode', params: [chunk.address, block],
        check: async raw => {
          const part = codeBytes(raw)
          if (await sha256(part) !== lower(chunk.sha256))
            throw Error(`Chunk ${start + i} hash mismatch`)
          return part
        },
      })))
      results.forEach((part, i) => {
        parts[start + i] = part
        onProgress?.(++verified, chunks.length)
      })
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker))

  const packed = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    packed.set(part, offset)
    offset += part.length
  }
  if (await sha256(packed) !== lower(compressed)) throw Error('Compressed hash mismatch')

  initSync({ module: wasm })
  const html = decompress(packed)
  if (html.length !== bytes || await sha256(html) !== lower(release))
    throw Error('Release hash mismatch')
  return html
}
