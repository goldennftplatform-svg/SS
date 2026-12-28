# Companion listing badges (OpenSea + TRIXmoji)

Public, cosmetic, tiny SCUPH-styled pixel badges on companion portraits when a
companion has an active listing on OpenSea and/or TRIXmoji. Both marks can
appear at the same time. No wallet, login, spend, or gameplay change is involved:
they are a quiet signal that a companion is out in the wild.

## Dormant until configured

With no listing endpoints set, the game makes **zero** marketplace requests and
shows **no** badges. There are no fake listings and no API keys in the browser
bundle. The hook lives in `src/game/companionListings.js` and renders through
`src/components/ListingBadges.jsx`.

## Enable via GitHub Pages build vars

Set any of these in the `SS` repository → Settings → Secrets and variables →
Actions → Variables (they are passed through `.github/workflows/pages.yml`):

| Variable | Purpose |
| --- | --- |
| `VITE_COMPANION_CONTRACT` | Mainnet ERC-721 contract address (used for default OpenSea links) |
| `VITE_OPENSEA_LISTINGS_URL` | Your server proxy for OpenSea listings (holds `OPENSEA_API_KEY`) |
| `VITE_TRIXMOJI_LISTINGS_URL` | Your TRIXmoji marketplace listings endpoint |
| `VITE_LISTINGS_URL` | Optional unified feed combining both venues |

The game appends `?token_ids=1,2,3&contract=0x...` to each configured URL and
expects JSON. Requests are cached in memory for 60 seconds, capped at 60 token
IDs, and any network failure silently degrades to no badges.

### OpenSea proxy

OpenSea's v2 listings API
(`GET https://api.opensea.io/api/v2/orders/ethereum/seaport/listings?asset_contract_address=...&token_ids=...`)
requires `x-api-key`. Keep that key on a server endpoint exposed as
`VITE_OPENSEA_LISTINGS_URL`; never put it in a `VITE_` client variable.
The proxy may return OpenSea's native response:

```json
{ "listings": [
  { "token_id": "30", "status": "active", "expiration_time": 1900000000, "is_private": false }
] }
```

or a normalized response:

```json
{ "tokens": { "30": { "opensea": { "url": "https://opensea.io/assets/ethereum/0x.../30" } } } }
```

Cancelled, filled, sold, expired, and private listings are ignored. When no
`url` is supplied and `VITE_COMPANION_CONTRACT` is set, the badge links to
`https://opensea.io/assets/ethereum/<contract>/<tokenId>`.

### TRIXmoji feed

`VITE_TRIXMOJI_LISTINGS_URL` can return either shape below. `venue` may be
`trixmoji`, `TRIXmoji`, or `tm`.

```json
{ "listings": [
  { "token_id": 30, "venue": "trixmoji", "url": "https://trixmoji.example/companion/30", "status": "active" }
] }
```

```json
{ "tokens": { "30": { "trixmoji": { "url": "https://trixmoji.example/companion/30" } } } }
```

## Where badges appear

- `$SCUPH` companion card and featured gallery thumbs (icon-only on thumbs)
- Field Log portrait (outside the exported share-card SVG)
- Companion PFP and the home screen's active companion / trail guest

## Local verification

`tests/listings.test.mjs` covers feed parsing; `tests/listings.spec.js` covers
public rendering of both badges together and the dormant zero-request path.
For local visual checks, set `window.__SCUPH_LISTINGS__` in the browser console
or a Playwright `addInitScript`, e.g.:

```js
window.__SCUPH_LISTINGS__ = {
  3: {
    opensea: { url: 'https://opensea.io/assets/ethereum/0x.../3' },
    trixmoji: { url: 'https://trixmoji.example/companion/3' },
  },
}
```
