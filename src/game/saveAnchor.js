// Local-first save retention with a Sepolia confirmation outbox.
// The browser save is always authoritative for gameplay. A signed fingerprint
// (plus optional compressed campaign bytes) is queued locally and only marked
// "confirmed" after the Sepolia transaction receipt succeeds.
export const SAVE_KEY = 'scuph-safari-save-v1'
export const OUTBOX_KEY = 'scuph-save-outbox-v1'
export const ANCHOR_KEY = 'scuph-save-anchor-v1'
export const ANCHOR_PLAYER_KEY = 'scuph-anchor-player-v1'
export const LEDGER_KEY = 'scuph-save-anchor-ledger-v1'
export const SAVED_BYTES_TOPIC = '0xdd2f0979b7d791ab927e0be525020f923d8e7ec3a30c09e36efb91c3cc551490'
export const CHAIN_ID = 11155111
// Anti-abuse throttle: one Sepolia snapshot per milestone, with a cooldown and daily cap.
export const AUTO_ANCHOR_COOLDOWN_MS = 10 * 60 * 1000
export const AUTO_ANCHOR_DAILY_CAP = 12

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
export function readAnchorLedger() { return read(LEDGER_KEY) || { milestones: {}, daily: {}, lastAutoAt: 0 } }
export function writeAnchorLedger(ledger) { return write(LEDGER_KEY, ledger) }
export function setAnchorPlayer(address) { return write(ANCHOR_PLAYER_KEY, address) }
export function getAnchorPlayer() { return read(ANCHOR_PLAYER_KEY) }

// Coarse progression fingerprint: routine replays in one browser keep the same
// milestone, so one Sepolia snapshot covers an entire play session instead of
// writing a transaction for every save revision.
export function saveMilestone(save) {
  const n = v => Math.max(0, Math.floor(Number(v) || 0))
  const level = Math.max(1, n(save.level))
  const coinsBucket = Math.floor(n(save.coins) / 500)
  const runs = n(save.routesCompleted) + n(save.yardJobsCompleted)
  const runsBucket = Math.floor(runs / 10)
  const upgrades = Object.values(save.upgrades || {}).reduce((sum, v) => sum + n(v), 0)
  return `lv${level}|c${coinsBucket}|r${runsBucket}|t${Object.keys(save.territories || {}).length}` +
    `|a${(save.achievements || []).length}|u${upgrades}`
}

function dayKey(now) { return new Date(now).toISOString().slice(0, 10) }

export function anchorSnapshotCount() {
  const ledger = readAnchorLedger()
  return Object.values(ledger.milestones || {}).filter(m => m?.status === 'confirmed').length
}

// Decides whether a background Sepolia snapshot is warranted. Anonymous players
// never touch Sepolia; linked wallets are throttled by milestone, cooldown and
// a daily cap so playing 4 times in one browser cannot spam the testnet.
export function shouldAutoAnchor(save, { now = Date.now(),
  cooldownMs = AUTO_ANCHOR_COOLDOWN_MS, dailyCap = AUTO_ANCHOR_DAILY_CAP } = {}) {
  const player = getAnchorPlayer()
  if (!player) return { eligible: false, reason: 'no-wallet' }
  const milestone = saveMilestone(save)
  const ledger = readAnchorLedger()
  if (ledger.milestones?.[milestone]) return { eligible: false, reason: 'milestone-anchored', milestone }
  if (now - (Number(ledger.lastAutoAt) || 0) < cooldownMs) return { eligible: false, reason: 'cooldown', milestone }
  if ((Number(ledger.daily?.[dayKey(now)]) || 0) >= dailyCap) return { eligible: false, reason: 'daily-cap', milestone }
  return { eligible: true, milestone, player }
}

function recordMilestone(ledger, milestone, status, txHash = null, now = Date.now()) {
  const current = ledger.milestones?.[milestone]
  if (current?.status === 'confirmed') return ledger
  const next = { ...ledger, milestones: { ...(ledger.milestones || {}),
    [milestone]: { status, txHash: txHash || current?.txHash || null, at: now } } }
  return next
}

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

// Queue a save for Sepolia confirmation. Strictly local: no RPC, no wallet, no
// transaction. Repeated saves coalesce into a single pending outbox slot so a
// whole play session becomes at most one Sepolia snapshot.
export async function queueSave(save, { player = getAnchorPlayer(), contract = CONTRACT() } = {}) {
  if (!contract) throw Error('Save registry contract is not configured.')
  const canonicalHash = await sha256Hex(canonicalSave(save))
  const blobHex = await encodeSave(save)
  const saveHash = await sha256Hex(hexBytes(blobHex))
  const milestone = saveMilestone(save)
  const confirmed = readAnchor()
  const pending = readOutbox()
  const samePlayer = a => !player || !a?.player || a.player.toLowerCase() === player.toLowerCase()
  if (confirmed?.canonicalHash === canonicalHash && samePlayer(confirmed)) {
    return { status: 'confirmed', ...confirmed }
  }
  if (pending?.canonicalHash === canonicalHash && samePlayer(pending)) return pending
  const entry = {
    player: player || pending?.player || confirmed?.player || null,
    contract, chainId: CHAIN_ID,
    // Keep one nonce for the whole coalesced outbox; flush reconciles with chain.
    nonce: pending?.nonce
      ? Math.max(Number(pending.nonce), Number(confirmed?.nonce) || 0)
      : (Number(confirmed?.nonce) || 0) + 1,
    saveHash, canonicalHash, blobHex, milestone,
    status: 'queued', queuedAt: Date.now(), txHash: null,
    signature: pending?.canonicalHash === canonicalHash ? pending.signature : null,
  }
  write(OUTBOX_KEY, entry)
  return entry
}

// Background snapshot policy: always retain locally; only spend a Sepolia
// transaction on a new progression milestone, respecting cooldown + daily cap.
// Gasless hosting (relayerUrl) enables silent background submission; without a
// relayer the coalesced snapshot waits for one explicit click in the $SCUPH panel
// so gameplay never triggers an unexpected wallet prompt.
export async function autoAnchor(save, { now = Date.now(), ...options } = {}) {
  const queued = await queueSave(save, options)
  if (queued?.status === 'confirmed') return { queued, submitted: false }
  const config = { ...saveAnchorConfig(), ...options }
  const policy = shouldAutoAnchor(save, { now, ...options })
  if (!policy.eligible || (!config.relayerUrl && !options.autoSubmit)) {
    return { queued, submitted: false, reason: policy.reason || 'awaiting-wallet' }
  }
  let ledger = readAnchorLedger()
  ledger = recordMilestone(ledger, policy.milestone, 'queued', null, now)
  ledger.lastAutoAt = now
  ledger.daily = { ...(ledger.daily || {}), [dayKey(now)]: (Number(ledger.daily?.[dayKey(now)]) || 0) + 1 }
  writeAnchorLedger(ledger)
  try {
    const confirmed = await flushOutbox({ ...config, now })
    return { queued, submitted: true, confirmed }
  } catch (err) {
    return { queued, submitted: false, reason: err.message }
  }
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

async function waitForConfirmation(pending, { rpcUrl = RPC(), now = Date.now() } = {}) {
  if (!rpcUrl || !pending?.txHash) return pending
  for (let i = 0; i < 20; i++) {
    const receipt = await rpcCall(rpcUrl, 'eth_getTransactionReceipt', [pending.txHash])
    if (receipt?.status === '0x1') {
      const log = (receipt.logs || []).find(l => l.topics?.[0]?.toLowerCase() === SAVED_BYTES_TOPIC)
      const data = (log?.data || '').replace(/^0x/, '')
      const seq = data.length >= 256 ? parseInt(data.slice(3 * 64, 4 * 64), 16) : 1
      const confirmed = {
        player: pending.player, contract: pending.contract, chainId: CHAIN_ID,
        saveHash: pending.saveHash, canonicalHash: pending.canonicalHash,
        nonce: pending.nonce, seq, txHash: pending.txHash, confirmedAt: now,
      }
      write(ANCHOR_KEY, confirmed)
      clear(OUTBOX_KEY)
      if (pending.milestone) {
        const ledger = recordMilestone(readAnchorLedger(), pending.milestone, 'confirmed', pending.txHash, now)
        writeAnchorLedger(ledger)
      }
      return confirmed
    }
    await new Promise(r => setTimeout(r, 2000))
  }
  pending.status = 'pending'
  write(OUTBOX_KEY, pending)
  if (pending.milestone) {
    writeAnchorLedger(recordMilestone(readAnchorLedger(), pending.milestone, 'submitted', pending.txHash, now))
  }
  return pending
}

// Submits the coalesced outbox entry at most once through the sponsored relayer
// or the player's wallet, then waits for the receipt before promoting it to a
// confirmed anchor. Already-submitted entries are only polled, never resent.
export async function flushOutbox({ relayerUrl = RELAYER(), rpcUrl = RPC(), now = Date.now() } = {}) {
  let pending = readOutbox()
  if (!pending) return readAnchor()
  if (pending.txHash || pending.status === 'submitted') {
    return waitForConfirmation(pending, { rpcUrl, now })
  }
  const provider = globalThis.ethereum
  if (!pending.player) {
    if (!provider?.request) throw Error('Connect an Ethereum wallet to anchor this campaign on Sepolia.')
    const accounts = await provider.request({ method: 'eth_requestAccounts' })
    if (!accounts?.[0]) throw Error('No Ethereum wallet account selected.')
    pending.player = accounts[0]
    setAnchorPlayer(accounts[0])
  }
  // Reconcile the nonce with Sepolia once per submission, not on every save.
  if (rpcUrl) {
    const remote = await readOnChainNonce({ player: pending.player, contract: pending.contract, rpcUrl }).catch(() => 0)
    if (pending.nonce <= remote) { pending.nonce = remote + 1; pending.signature = null }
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
  } else {
    if (!provider?.request) throw Error('Anchor relayer is not configured.')
    pending.txHash = await provider.request({
      method: 'eth_sendTransaction',
      params: [{ from: pending.player, to: pending.contract,
        data: encodeAnchorBytesCalldata(pending) }],
    })
  }
  pending.status = 'submitted'
  write(OUTBOX_KEY, pending)
  if (pending.milestone) {
    writeAnchorLedger(recordMilestone(readAnchorLedger(), pending.milestone, 'submitted', pending.txHash, now))
  }
  return waitForConfirmation(pending, { rpcUrl, now })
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
  const milestone = saveMilestone(save)
  const ledger = readAnchorLedger()
  const shared = { milestone, snapshotCount: anchorSnapshotCount(),
    milestoneAnchored: Boolean(ledger.milestones?.[milestone]) }
  if (pending) {
    return { ...shared, mode: pending.status === 'submitted' ? 'pending' : 'queued',
      saveHash: pending.saveHash, canonicalHash: pending.canonicalHash,
      txHash: pending.txHash, nonce: pending.nonce,
      matchesCurrent: pending.canonicalHash === canonicalHash }
  }
  if (confirmed?.canonicalHash === canonicalHash || confirmed?.saveHash === canonicalHash) {
    return { ...shared, mode: 'confirmed', ...confirmed, matchesCurrent: true }
  }
  if (confirmed) return { ...shared, mode: 'mismatch', ...confirmed, matchesCurrent: false }
  return { ...shared, mode: 'local', matchesCurrent: true }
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
