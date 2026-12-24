// Local-first save retention with a Sepolia confirmation outbox.
// The browser save is always authoritative for gameplay. A signed fingerprint
// (plus optional compressed campaign bytes) is queued locally and only marked
// "confirmed" after the Sepolia transaction receipt succeeds.
export const SAVE_KEY = 'scuph-safari-save-v1'
export const OUTBOX_KEY = 'scuph-save-outbox-v1'
export const ANCHOR_KEY = 'scuph-save-anchor-v1'
export const ANCHOR_PLAYER_KEY = 'scuph-anchor-player-v1'
export const SAVED_BYTES_TOPIC = '0xdd2f0979b7d791ab927e0be525020f923d8e7ec3a30c09e36efb91c3cc551490'
export const CHAIN_ID = 11155111

const env = import.meta.env || {}
const setEnv = (key, value) => { if (value) env[key] = value }
export function configureSaveAnchor({ contract, rpcUrl, relayerUrl } = {}) {
  setEnv('VITE_SAVE_REGISTRY_CONTRACT', contract)
  setEnv('VITE_SEPOLIA_RPC_URL', rpcUrl)
  setEnv('VITE_SAVE_RELAYER_URL', relayerUrl)
}
// Public Sepolia defaults so free play + save retention work with zero setup.
const CONTRACT = () => env.VITE_SAVE_REGISTRY_CONTRACT || '0x710e683AfF733f38a58a65CB1CC84Bb869CaEec1'
const RPC = () => env.VITE_SEPOLIA_RPC_URL || 'https://sepolia.drpc.org'
const RELAYER = () => env.VITE_SAVE_RELAYER_URL || ''
export const saveAnchorConfig = () => ({ contract: CONTRACT(), rpcUrl: RPC(), relayerUrl: RELAYER() })

const storeKey = key => (globalThis.specialStorage?.prefix ?? '') + key
function read(key) { try { return JSON.parse(localStorage.getItem(storeKey(key)) || 'null') } catch { return null } }
function write(key, value) { localStorage.setItem(storeKey(key), JSON.stringify(value)); return value }
function clear(key) { localStorage.removeItem(storeKey(key)) }

export function canonicalSave(save) {
  const sorted = value => {
    if (Array.isArray(value)) return value.map(sorted)
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().filter(k => value[k] !== undefined)
        .map(k => [k, sorted(value[k])]))
    }
    return value
  }
  return JSON.stringify(sorted(save))
}

export function hexBytes(hex) {
  return Uint8Array.from((hex.replace(/^0x/, '').match(/../g) || []), b => parseInt(b, 16))
}

export async function sha256Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return '0x' + [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// Header byte: 0x01 = gzip, 0x00 = plain UTF-8. Keeps recovery dependency-free.
export async function encodeSave(save) {
  const raw = new TextEncoder().encode(canonicalSave(save))
  if (typeof CompressionStream === 'function') {
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))
    const gz = new Uint8Array(await new Response(stream).arrayBuffer())
    if (gz.length < raw.length) return '0x01' + [...gz].map(b => b.toString(16).padStart(2, '0')).join('')
  }
  return '0x00' + [...raw].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function decodeSave(hex) {
  const bytes = hexBytes(hex)
  const flag = bytes[0], body = bytes.slice(1)
  const text = () => new TextDecoder().decode(body)
  if (flag === 0x00) return Promise.resolve(JSON.parse(text()))
  if (flag === 0x01 && typeof DecompressionStream === 'function') {
    const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).text().then(JSON.parse)
  }
  throw Error('Unsupported save blob encoding')
}

export function hexToBytes32(hex) {
  const clean = hex.replace(/^0x/, '')
  if (!/^[0-9a-f]{64}$/i.test(clean)) throw Error('Invalid bytes32 hash')
  return '0x' + clean
}

export function readAnchor() { return read(ANCHOR_KEY) }
export function readOutbox() { return read(OUTBOX_KEY) }
export function setAnchorPlayer(address) { return write(ANCHOR_PLAYER_KEY, address) }
export function getAnchorPlayer() { return read(ANCHOR_PLAYER_KEY) }

export function anchorDomain(contract = CONTRACT()) {
  return { name: 'SCUPH SAFARI Save Registry', version: '1', chainId: CHAIN_ID, verifyingContract: contract }
}

export function typedAnchorData({ player, saveHash, nonce, contract = CONTRACT(), pointer = '' }) {
  return {
    domain: anchorDomain(contract),
    types: { Anchor: [
      { name: 'player', type: 'address' },
      { name: 'saveHash', type: 'bytes32' },
      { name: 'pointer', type: 'string' },
      { name: 'nonce', type: 'uint256' },
    ] },
    primaryType: 'Anchor',
    message: { player, saveHash: hexToBytes32(saveHash), pointer, nonce: String(nonce) },
  }
}

export async function signAnchor(params) {
  const provider = globalThis.ethereum
  if (!provider?.request) throw Error('Connect an Ethereum wallet to anchor this campaign on Sepolia.')
  const accounts = await provider.request({ method: 'eth_requestAccounts' })
  const player = accounts[0]
  if (!player || player.toLowerCase() !== String(params.player).toLowerCase()) {
    throw Error('Reconnect the same Ethereum wallet to continue anchoring.')
  }
  return provider.request({ method: 'eth_signTypedData_v4', params: [player, JSON.stringify(typedAnchorData({ ...params, player }))] })
}

// Queue a save for Sepolia confirmation. Does not touch the gameplay save.
export async function queueSave(save, { player, contract = CONTRACT(), rpcUrl = RPC() } = {}) {
  if (!contract) throw Error('Save registry contract is not configured.')
  const canonicalHash = await sha256Hex(canonicalSave(save))
  const blobHex = await encodeSave(save)
  const saveHash = await sha256Hex(hexBytes(blobHex))
  const confirmed = readAnchor()
  const pending = readOutbox()
  const samePlayer = a => !player || !a?.player || a.player.toLowerCase() === player.toLowerCase()
  if (confirmed?.canonicalHash === canonicalHash && samePlayer(confirmed)) {
    return { status: 'confirmed', ...confirmed }
  }
  if (pending?.canonicalHash === canonicalHash && samePlayer(pending)) return pending
  const remoteNonce = player && rpcUrl
    ? await readOnChainNonce({ player, contract, rpcUrl }).catch(() => 0) : 0
  const nonce = Math.max(remoteNonce, Number(confirmed?.nonce) || 0, Number(pending?.nonce) || 0) + 1
  const entry = {
    player, contract, chainId: CHAIN_ID, nonce,
    saveHash, canonicalHash, blobHex,
    status: 'queued', queuedAt: Date.now(), txHash: null,
  }
  write(OUTBOX_KEY, entry)
  return entry
}

export async function readOnChainNonce({ player, contract = CONTRACT(), rpcUrl = RPC() }) {
  const result = await rpcCall(rpcUrl, 'eth_call', [{
    to: contract,
    data: '0x7ecebe00' + player.replace(/^0x/, '').toLowerCase().padStart(64, '0'),
  }, 'latest'])
  return Number(BigInt(result))
}

async function rpcCall(rpcUrl, method, params) {
  const res = await fetch(rpcUrl, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(9000),
  })
  if (!res.ok) throw Error('Sepolia RPC unavailable')
  const json = await res.json()
  if (json.error) throw Error(json.error.message || 'Sepolia RPC error')
  return json.result
}

// Submits the queued entry through the sponsored relayer when configured, or
// directly from a player's own wallet; then waits for the receipt before
// promoting the outbox entry to a confirmed anchor.
export async function flushOutbox({ relayerUrl = RELAYER(), rpcUrl = RPC() } = {}) {
  let pending = readOutbox()
  if (!pending) return readAnchor()
  const provider = globalThis.ethereum
  if (!pending.player) {
    if (!provider?.request) throw Error('Connect an Ethereum wallet to anchor this campaign on Sepolia.')
    const accounts = await provider.request({ method: 'eth_requestAccounts' })
    if (!accounts?.[0]) throw Error('No Ethereum wallet account selected.')
    pending.player = accounts[0]
    const remote = rpcUrl ? await readOnChainNonce({ player: pending.player, contract: pending.contract, rpcUrl }).catch(() => 0) : 0
    if (pending.nonce <= remote) { pending.nonce = remote + 1; pending.signature = null }
    write(OUTBOX_KEY, pending)
    setAnchorPlayer(accounts[0])
  }
  if (!pending.signature) {
    pending.signature = await signAnchor(pending)
    write(OUTBOX_KEY, pending)
  }
  if (relayerUrl) {
    const res = await fetch(relayerUrl.replace(/\/$/, '') + '/anchor-bytes', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        player: pending.player, blobHex: pending.blobHex,
        nonce: pending.nonce, signature: pending.signature,
      }),
      signal: AbortSignal.timeout(15000),
    })
    const result = await res.json()
    if (!res.ok) throw Error(result.error || 'Anchor relayer unavailable')
    pending.txHash = result.txHash
    pending.status = 'submitted'
    write(OUTBOX_KEY, pending)
  } else {
    if (!provider?.request) throw Error('Anchor relayer is not configured.')
    pending.txHash = await provider.request({
      method: 'eth_sendTransaction',
      params: [{ from: pending.player, to: pending.contract,
        data: encodeAnchorBytesCalldata(pending) }],
    })
    pending.status = 'submitted'
    write(OUTBOX_KEY, pending)
  }
  if (!rpcUrl) return pending
  for (let i = 0; i < 20; i++) {
    const receipt = await rpcCall(rpcUrl, 'eth_getTransactionReceipt', [pending.txHash])
    if (receipt?.status === '0x1') {
      const log = (receipt.logs || []).find(l => l.topics?.[0]?.toLowerCase() === SAVED_BYTES_TOPIC)
      const data = (log?.data || '').replace(/^0x/, '')
      const seq = data.length >= 256 ? parseInt(data.slice(3 * 64, 4 * 64), 16) : 1
      const confirmed = {
        player: pending.player, contract: pending.contract, chainId: CHAIN_ID,
        saveHash: pending.saveHash, canonicalHash: pending.canonicalHash,
        nonce: pending.nonce, seq, txHash: pending.txHash, confirmedAt: Date.now(),
      }
      write(ANCHOR_KEY, confirmed)
      clear(OUTBOX_KEY)
      return confirmed
    }
    await new Promise(r => setTimeout(r, 2000))
  }
  pending.status = 'pending'
  write(OUTBOX_KEY, pending)
  return pending
}

// Minimal ABI encoding for anchorBytes(address,bytes,uint256,bytes).
export function encodeAnchorBytesCalldata({ player, blobHex, nonce, signature }) {
  const sel = '0x1e19df53' // anchorBytes(address,bytes,uint256,bytes)
  const word = v => {
    const s = String(v)
    return (s.startsWith('0x') ? s.slice(2) : BigInt(s).toString(16)).toLowerCase().padStart(64, '0')
  }
  const bytes = hex => {
    const clean = hex.replace(/^0x/, '')
    const len = (clean.length / 2).toString(16).padStart(64, '0')
    const padded = clean.padEnd(Math.ceil(clean.length / 64) * 64, '0')
    return len + padded
  }
  const headBytes = 4 * 32
  const sigOffset = headBytes + 32 + Math.ceil((blobHex.length - 2) / 64) * 32
  const head = word(player) + word(headBytes) + word(nonce) + word(sigOffset)
  return sel + head + bytes(blobHex) + bytes(signature)
}

export async function anchorStatus(save) {
  const pending = readOutbox()
  const confirmed = readAnchor()
  const canonicalHash = await sha256Hex(canonicalSave(save))
  if (pending) {
    return { mode: pending.status === 'submitted' ? 'pending' : 'queued',
      saveHash: pending.saveHash, canonicalHash: pending.canonicalHash,
      txHash: pending.txHash, nonce: pending.nonce,
      matchesCurrent: pending.canonicalHash === canonicalHash }
  }
  if (confirmed?.canonicalHash === canonicalHash || confirmed?.saveHash === canonicalHash) {
    return { mode: 'confirmed', ...confirmed, matchesCurrent: true }
  }
  if (confirmed) return { mode: 'mismatch', ...confirmed, matchesCurrent: false }
  return { mode: 'local', matchesCurrent: true }
}

function decodeSavedLog(log) {
  // Non-indexed SavedBytes fields: saveHash, blob offset, nonce, seq, updatedAt, then blob len + bytes.
  const data = log.data.replace(/^0x/, '')
  const word = i => data.slice(i * 64, i * 64 + 64)
  const offset = parseInt(word(1), 16) / 32
  const length = parseInt(word(offset), 16)
  const blob = '0x' + data.slice((offset + 1) * 64, (offset + 1) * 64 + length * 2)
  return { blob, saveHash: '0x' + word(0), seq: parseInt(word(3), 16),
    txHash: log.transactionHash, blockNumber: parseInt(log.blockNumber, 16) }
}

async function decodeVerifiedLog(log) {
  const decoded = decodeSavedLog(log)
  if (await sha256Hex(hexBytes(decoded.blob)) !== decoded.saveHash) {
    throw Error('On-chain save blob failed hash check.')
  }
  const save = await decodeSave(decoded.blob)
  return { ...decoded, save, canonicalHash: await sha256Hex(canonicalSave(save)) }
}

// Fast path: verify the exact transaction from the local outbox/anchor record.
export async function recoverFromReceipt(txHash, { rpcUrl = RPC() } = {}) {
  if (!rpcUrl || !txHash) throw Error('Sepolia RPC and tx hash are required.')
  const receipt = await rpcCall(rpcUrl, 'eth_getTransactionReceipt', [txHash])
  const log = (receipt?.logs || []).find(l => l.topics?.[0]?.toLowerCase() === SAVED_BYTES_TOPIC)
  if (!log) throw Error('No on-chain save found in that transaction.')
  return decodeVerifiedLog(log)
}

// Recover the latest full campaign from Sepolia SavedBytes event logs.
// Walks backwards in 10-block windows to stay within free-tier RPC log limits.
export async function recoverFromChain({ player, contract = CONTRACT(), rpcUrl = RPC(),
  fromBlock = 12401796, txHash = null, windows = 200 }) {
  if (!contract || !rpcUrl) throw Error('Save registry and Sepolia RPC must be configured.')
  if (txHash) return recoverFromReceipt(txHash, { rpcUrl })
  const head = Number(await rpcCall(rpcUrl, 'eth_blockNumber', []))
  const topic1 = '0x' + player.replace(/^0x/, '').toLowerCase().padStart(64, '0')
  let to = head
  for (let i = 0; i < windows && to >= fromBlock; i++) {
    const from = Math.max(fromBlock, to - 9)
    const logs = await rpcCall(rpcUrl, 'eth_getLogs', [{
      address: contract, fromBlock: '0x' + from.toString(16), toBlock: '0x' + to.toString(16),
      topics: [SAVED_BYTES_TOPIC, topic1],
    }])
    if (logs?.length) return decodeVerifiedLog(logs[logs.length - 1])
    to = from - 1
  }
  throw Error('No on-chain campaign found for this wallet.')
}
