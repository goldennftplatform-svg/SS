import { useEffect, useSyncExternalStore } from 'react'

// Dormant marketplace hook: no endpoint is configured by default, so the game
// makes zero listing requests until a real OpenSea proxy or TRIXmoji feed is set.
// Never put an OpenSea API key in the client bundle - VITE_OPENSEA_LISTINGS_URL
// must point at a server endpoint that holds the key and returns listings JSON.
const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {}
export const listingConfig = Object.freeze({
  feedUrl: ENV.VITE_LISTINGS_URL || '',
  openseaUrl: ENV.VITE_OPENSEA_LISTINGS_URL || '',
  trixmojiUrl: ENV.VITE_TRIXMOJI_LISTINGS_URL || '',
  contract: ENV.VITE_COMPANION_CONTRACT || '',
  ttlMs: 60_000,
})

export const NO_LISTINGS = Object.freeze({})
export const VENUES = Object.freeze(['opensea', 'trixmoji'])

let state = NO_LISTINGS
let lastFetch = 0
let pending = null
const requested = new Set()
const listeners = new Set()

const emit = () => { for (const listener of listeners) listener() }
function notify(next) {
  state = Object.keys(next).length ? Object.freeze(next) : NO_LISTINGS
  emit()
}

export function venueOf(value) {
  const text = String(value ?? '').toLowerCase().replace(/[^a-z]/g, '')
  if (text.includes('opensea') || text === 'os') return 'opensea'
  if (text.includes('trixmoji') || text === 'tm' || text === 'trix') return 'trixmoji'
  return ''
}

function parseTime(value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? (n < 1e12 ? n * 1000 : n) : 0
}

function activeListing(entry, id, fallbackVenue, contract) {
  if (!entry || typeof entry !== 'object') return null
  const venue = venueOf(entry.venue ?? entry.marketplace ?? entry.source) || fallbackVenue
  if (!venue) return null
  const status = String(entry.status ?? entry.state ?? 'active').toLowerCase()
  if (/^(cancelled|canceled|filled|sold|expired|inactive|closed|invalid|0|false)$/.test(status)) return null
  if (entry.is_private === true || entry.private === true) return null
  const expires = parseTime(entry.expiration_time ?? entry.expires_at ?? entry.expiration)
  if (expires && expires < Date.now()) return null
  const url = (entry.url ?? entry.permalink ?? entry.listing_url ?? entry.market_url)
    || (venue === 'opensea' && contract ? `https://opensea.io/assets/ethereum/${contract}/${id}` : '')
  return { venue, url: String(url) }
}

function addListing(result, id, listing) {
  if (!listing || !Number.isInteger(id) || id < 1) return
  result[id] = { ...(result[id] ?? {}), [listing.venue]: { url: listing.url } }
}

function collectEntries(payload, { fallbackVenue = '', contract = '', idHint = null, result = {} } = {}) {
  if (!payload || typeof payload !== 'object') return result
  if (Array.isArray(payload)) {
    for (const entry of payload) collectEntries(entry, { fallbackVenue, contract, idHint, result })
    return result
  }
  if (payload.tokens && typeof payload.tokens === 'object' && !Array.isArray(payload.tokens)) {
    return collectEntries(payload.tokens, { fallbackVenue, contract, result })
  }
  const parsedId = Number(payload.token_id ?? payload.tokenId ?? payload.id ?? payload.token)
  const id = Number.isInteger(parsedId) && parsedId >= 1 ? parsedId : idHint
  const directVenue = venueOf(payload.venue ?? payload.marketplace ?? payload.source) || fallbackVenue
  const hasListingShape = Boolean(
    payload.venue || payload.marketplace || payload.source || payload.url || payload.permalink
    || payload.listing_url || payload.market_url || payload.status || payload.expiration_time
    || payload.opensea || payload.trixmoji
  )
  if (id && hasListingShape) {
    for (const venue of VENUES) {
      if (payload[venue]) {
        addListing(result, id, activeListing(payload[venue], id, venue, contract))
      }
    }
    addListing(result, id, activeListing(payload, id, directVenue, contract))
    return result
  }
  for (const key of ['listings', 'orders', 'items', 'data', 'results']) {
    if (Array.isArray(payload[key])) collectEntries(payload[key], { fallbackVenue, contract, idHint: id, result })
  }
  for (const [key, value] of Object.entries(payload)) {
    const venue = venueOf(key)
    if (venue && value && typeof value === 'object') {
      collectEntries(value, { fallbackVenue: venue, contract, idHint: id, result })
    }
  }
  for (const [key, value] of Object.entries(payload)) {
    if (/^\d+$/.test(key) && value && typeof value === 'object') {
      collectEntries(value, { fallbackVenue, contract, idHint: Number(key), result })
    }
  }
  return result
}

export function normalizeListings(payload, fallbackVenue = '', contract = listingConfig.contract) {
  return collectEntries(payload, { fallbackVenue, contract, result: {} })
}

export function listingsConfigured() {
  return Boolean(listingConfig.feedUrl || listingConfig.openseaUrl || listingConfig.trixmojiUrl)
}

export function applyListings(payload, fallbackVenue = '') {
  notify(normalizeListings(payload, fallbackVenue))
}

export function subscribeListings(listener) {
  listeners.add(listener)
  if (typeof window !== 'undefined' && window.__SCUPH_LISTINGS__) applyListings(window.__SCUPH_LISTINGS__)
  return () => listeners.delete(listener)
}

export function snapshotListings() { return state }

function withIds(url, ids) {
  if (!url) return ''
  try {
    const next = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost')
    next.searchParams.set('token_ids', ids.join(','))
    if (listingConfig.contract && !next.searchParams.has('contract')) next.searchParams.set('contract', listingConfig.contract)
    return next.href
  } catch { return '' }
}

async function fetchJson(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
    if (!response.ok) return null
    return await response.json()
  } catch { return null }
  finally { clearTimeout(timer) }
}

export async function ensureListings(ids = [], { force = false } = {}) {
  if (typeof window !== 'undefined' && window.__SCUPH_LISTINGS__) {
    const next = normalizeListings(window.__SCUPH_LISTINGS__)
    if (JSON.stringify(next) !== JSON.stringify(state)) notify(next)
    return state
  }
  if (!listingsConfigured()) return state
  for (const id of ids) if (Number.isInteger(id) && id >= 1) requested.add(id)
  if (requested.size > 60) {
    const keep = Array.from(requested).slice(-60)
    requested.clear()
    for (const id of keep) requested.add(id)
  }
  if (!force && Date.now() - lastFetch < listingConfig.ttlMs) return state
  if (pending) return pending
  const wanted = Array.from(requested).sort((a, b) => a - b)
  lastFetch = Date.now()
  pending = (async () => {
    const endpoints = [
      [withIds(listingConfig.feedUrl, wanted), ''],
      [withIds(listingConfig.openseaUrl, wanted), 'opensea'],
      [withIds(listingConfig.trixmojiUrl, wanted), 'trixmoji'],
    ].filter(([url]) => url)
    const responses = await Promise.all(endpoints.map(([url]) => fetchJson(url)))
    const next = {}
    responses.forEach((payload, index) => {
      if (payload) collectEntries(payload, { fallbackVenue: endpoints[index][1], contract: listingConfig.contract, result: next })
    })
    notify(next)
    return state
  })().finally(() => { pending = null })
  return pending
}

export function useCompanionListings(id) {
  useEffect(() => { ensureListings([id]) }, [id])
  return useSyncExternalStore(subscribeListings, () => snapshotListings()[id] || NO_LISTINGS)
}
