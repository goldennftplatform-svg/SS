import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeListings, listingConfig, listingsConfigured, venueOf } from '../src/game/companionListings.js'

test('listing adapter is dormant with no configured endpoints', () => {
  assert.equal(listingsConfigured(), false)
  assert.equal(listingConfig.feedUrl, '')
  assert.equal(listingConfig.openseaUrl, '')
  assert.equal(listingConfig.trixmojiUrl, '')
})

test('OpenSea v2 listings and TRIXmoji listings can both mark the same companion', () => {
  const opensea = {
    listings: [
      { token_id: '30', order_hash: '0xaaa', current_price: '1000000000000000', expiration_time: Math.floor(Date.now() / 1000) + 3600, is_private: false },
      { token_id: '31', status: 'cancelled', expiration_time: Math.floor(Date.now() / 1000) + 3600 },
      { token_id: '32', is_private: true },
      { token_id: '33', expiration_time: Math.floor(Date.now() / 1000) - 60 },
    ],
  }
  const trixmoji = {
    listings: [
      { tokenId: 30, venue: 'TRIXmoji', url: 'https://trixmoji.example/companion/30', status: 'active' },
      { tokenId: 34, marketplace: 'trixmoji', url: 'https://trixmoji.example/companion/34', status: 'filled' },
    ],
  }
  const contract = '0x1111111111111111111111111111111111111111'
  const parsed = {}
  for (const [payload, venue] of [[opensea, 'opensea'], [trixmoji, 'trixmoji']]) {
    for (const [id, entry] of Object.entries(normalizeListings(payload, venue, contract))) {
      parsed[id] = { ...(parsed[id] ?? {}), ...entry }
    }
  }
  assert.deepEqual(Object.keys(parsed).sort(), ['30'])
  assert.equal(parsed[30].opensea.url, `https://opensea.io/assets/ethereum/${contract}/30`)
  assert.equal(parsed[30].trixmoji.url, 'https://trixmoji.example/companion/30')
})

test('unified per-token feed preserves both venues and ignores unknown venues', () => {
  const feed = {
    tokens: {
      '777': {
        opensea: { url: 'https://opensea.io/assets/ethereum/0xabc/777', status: 'active' },
        trixmoji: { url: 'https://trixmoji.example/companion/777', status: 'active' },
        other: { url: 'https://elsewhere.example/777' },
      },
      '2': { opensea: { status: 'sold', url: 'https://opensea.io/assets/ethereum/0xabc/2' } },
    },
  }
  const parsed = normalizeListings(feed)
  assert.deepEqual(Object.keys(parsed), ['777'])
  assert.equal(parsed[777].opensea.url, 'https://opensea.io/assets/ethereum/0xabc/777')
  assert.equal(parsed[777].trixmoji.url, 'https://trixmoji.example/companion/777')
  assert.equal(parsed[777].other, undefined)
})

test('venue names normalize cleanly', () => {
  assert.equal(venueOf('OpenSea'), 'opensea')
  assert.equal(venueOf('opensea.io'), 'opensea')
  assert.equal(venueOf('TRIXmoji'), 'trixmoji')
  assert.equal(venueOf('trix'), 'trixmoji')
  assert.equal(venueOf('random-market'), '')
})
