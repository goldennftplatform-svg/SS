# Final testnet smoke — release 3266d9c

Deployment: https://github.com/goldennftplatform-svg/SS/actions/runs/52867388256

## Passed

- Core: 27 tests, plus approved lore checks.
- Checkout/contracts/recovery: 24 tests.
- Desktop/mobile browser suite: 93 passed, 1 skipped in CI.
- Production build, offline release, cartridge recovery and Pages launch checks.
- Deployed mobile-sized Chromium: opened the proof dashboard and minted
  companion #6 with the actual browser-generated GIF and Field Log. Decoded
  on-chain metadata exactly matched the 3,993-byte transaction payload.
- Local checkout API using Helius devnet and Sepolia: #1202 recovered after a
  restart before SPL broadcast; #1203 recovered after broadcast before the
  completion state was saved. Signed SPL bytes remained unchanged.
- Exactly 90,000 test SCUPH reached the treasury across the two recovery orders.
  Ownership, finalized settlement, order memos and on-chain metadata verified.

Receipts: `final-smoke-browser-proof.json`, `final-smoke-recovery-proof.json`.

## Scope

The browser used a test signing adapter with our sponsor wallet; this does not
certify every wallet extension/mobile deep-link flow.

The public site serves the direct Sepolia mint and proof dashboard. The exchange
backend code is committed but is not hosted publicly; `VITE_TEST_CHECKOUT_URL`
is unset. The exchange smoke used the local API, not a publicly hosted checkout.

All payments and deliveries used devnet/Sepolia. No mainnet contracts were
deployed. This is testnet release evidence, not mainnet launch approval.
