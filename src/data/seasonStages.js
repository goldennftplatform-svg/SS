export const SEASON_STAGES = Object.freeze({
  season1: Object.freeze({
    id: 'season1',
    label: 'Season 1 · Launch',
    detail: '$SCUPH launches and the Olympus campaign opens.',
  }),
  season2: Object.freeze({
    id: 'season2',
    label: 'Season 2 · Companions',
    detail: 'The ERC-721 mint opens at a verified $20,000 $SCUPH market cap.',
    marketCapUsd: 20_000,
  }),
  season3: Object.freeze({
    id: 'season3',
    label: 'Season 3 · Become the Companion',
    detail: 'After mint-out, verified holders can equip their companion as a cosmetic character option.',
    requiresMintOut: true,
  }),
})

// Client copy only. The backend must return signed stage flags after checking
// the market-cap source and the ERC-721 ownership/mint-out state.
export const SEASON_GATE_NOTICE =
  'Season gates are controlled server-side. A browser cannot open the mint or grant holder cosmetics.'
