# SCŪPH SAFARI — game-day verification

**Free play:** passed the checks below. [SS.AISP.LIVE](https://ss.aisp.live/)
reached the [GitHub Pages game](https://goldennftplatform-svg.github.io/SS/).
The ENS gateway `scuph.eth.limo` returned HTTP 404, “ENS Domain Not Configured”.

**Public paid claims:** keep closed. The live Pages checkout has no payment
service configured. The new browser payment ran against a local service and two
real test networks. No mainnet transactions were sent.

**Companion shuffle:** shipped to the [GitHub Pages game](https://goldennftplatform-svg.github.io/SS/)
(commit `401556e`, workflow `53355694599` green) and packed into the immutable
Sepolia cartridge v11. Unlocked mint pages draw a random unreserved companion,
`&pet=N` links keep their chosen one, and the reveal shows real artwork, name,
token and rarity before approval. Unconfigured checkout shuffles locally with no
wallet or RPC calls; no new SOL payment was made to exercise the animation.

## #1205–1224: 20/20 verified on January 2, 2027

Each browser reserved one companion with a fresh Solana account and supplied
a fresh Ethereum address. The buyer approved **0.001 devnet SOL**. The worker
had to verify the finalized payment and the **45,000 test $SCUPH** treasury
credit before submitting the sponsored Sepolia delivery. The browser had to
display the matching transaction without requesting an Ethereum wallet.

| Companions | Scenario | Browser confirmations | Test $SCUPH credited | Evidence |
| --- | --- | ---: | ---: | --- |
| #1205–1214 | Ten concurrent buyers | 10/10 | 450,000 | [Orders](./phantom-20-batch-1.json) · [Independent checks](./phantom-20-verified-1.json) |
| #1215–1224 | Restart after approval, reload all ten browsers, lose one HTTP response | 10/10 | 450,000 | [Orders](./phantom-20-batch-2.json) · [Independent checks](./phantom-20-verified-2.json) |

- **Payment:** 20 reservation signatures and 20 payment approvals from 20
  fresh payer accounts. Each deposit address had exactly one successful
  payment and one sweep. Buyers paid a total of 0.020 devnet SOL plus fees
  and made zero Ethereum wallet calls.
- **Treasury:** 20 finalized SPL transfers with unique order memos. Each
  receipt showed a 45,000,000,000 base-unit increase at six decimals. The
  balances accounted for every step from 15,570,000 to 16,470,000 test
  $SCUPH, a net increase of **900,000**.
- **Delivery:** one sponsored ERC-721 mint per order to the requested
  recipient. All 20 order records, used nonces, mint events, owners at mint,
  `tokenURI` values and immutable records matched. The 72,435 bytes of
  metadata included 20 distinct animated GIFs and their Field Logs. No
  ESIP-3 creation events appeared.
- **Recovery:** SQLite held the exact signed payments for all ten orders
  when the second worker stopped in `awaiting_sol`. All ten browsers
  recovered after reload. For #1215 the client posted the identical approval
  twice after the first response was dropped. It asked for one payment
  signature and the payer was charged once. A separate SQLite backup and
  restore preserved all 20 rows, 60 signed Solana transactions, 20 signed
  Ethereum transactions and 20 delivery authorizations.
- **Timing:** approval acknowledgement to browser confirmation took
  122.778–128.135 seconds, median 125.447 seconds. Sepolia block timestamps
  followed the corresponding SPL settlement timestamps by 41–49 seconds.
  The worker observed 406 Helius HTTP requests, zero Helius or checkout
  HTTP 429s and zero logged queue errors. This request count excludes setup
  and separate verification; it does not measure billed credits.
- **Sponsor:** Sepolia blocks 12,463,559 and 12,463,573. Gas per delivery
  ranged from 5,853,537 to 6,776,459. All 20 fees together matched the
  sponsor's balance decrease of 0.00000000256211196 test ETH.

**#1205 Saffron:** [SOL payment](https://solscan.io/tx/pyo9Jfcc8vqSxEDzHYVa5LhkZqeNTCNRG1eRh2hh5BqUWrLBtqz1E6ZpeLrv1QwbCGZqrxYLkjhwc2wAT2wKLMB?cluster=devnet)
→ [SPL credit](https://solscan.io/tx/GGvhxDUPs8GyUaUXGUbBMavUcUQqfXNfazvFBW7VNkLG6QL1ezHsKotpFhoLnrrUAV6QjNYJRLCcW8zZKmvKLAs?cluster=devnet)
→ [Sepolia delivery](https://sepolia.etherscan.io/tx/0x704b95ae0bba22082f11c558b1c50767faf16ab9008f0dd57ad9915f35619820).

**#1215 Dune, lost response:** [SOL payment](https://solscan.io/tx/4G1bnPHpsHZkQnmubPsdgap5o5KZX3pKmo5rxWjjqkMv8JWkMuRhFTGA4fRJADhqqqbuxon7adYqAoMHF5ud9Evp?cluster=devnet)
→ [SPL credit](https://solscan.io/tx/XM5qMBDtRLGZQL1wTuhtrvgBTT6dzMPEpiddzAbZZKmsnoAjLHx2j74VpEcK6ASBkhhFjL449SA52wegXLsWrCP?cluster=devnet)
→ [Sepolia delivery](https://sepolia.etherscan.io/tx/0xb4477bda9a83bf522fe89fb772cccdfa545b9a0cf07bd6a951fd4559460e904d).

The clients ran in desktop and touch-enabled mobile-sized Chromium with
injected Phantom-compatible test signers and a local SQLite service. Devnet
SPL came from the fixture. There was no market swap. The independent reads
used public RPCs separate from the checkout service. The public devnet
endpoint initially limited historical reads at #1208 (HTTP 429). Spacing
out the reads resolved it without resubmitting any transaction.

Both services were stopped. From `mint/`, `npm run test:phantom-20` checks
the 20 saved results offline. `npm run verify:phantom-20` independently
reads existing testnet receipts. Neither command sends a transaction.

## Order #1204 — Truffle

| Step | Evidence |
| --- | --- |
| Reservation and payment | One Solana reservation signature, one approval, [0.001 devnet SOL](https://solscan.io/tx/2SHVrzb2PMZG8PDH2jTYABEVb8uVZ5b5Sf8xDqjQC6nTEzCV8CABYDFqZURmHBwzxGteFoQVNAWcWShmXtXMhHfh?cluster=devnet) from the reserving wallet. |
| Recovery | Stopped the service after SQLite persisted the signed payment. Reopened the database, restarted the worker and reloaded Chromium. The saved bytes matched. No second approval. |
| Sweep | [One finalized sweep](https://solscan.io/tx/26VV5rJ1un45hsYmJax4qB4xVUtdrLMhvtjgMYhvGe6ZxC2QfsStK6FEGAXNZn5JVeA8faqnSCeTwYMj6Xsvx5hy?cluster=devnet) followed the deposit. The deposit wallet had exactly two successful transactions at verification. |
| Treasury | [Finalized test SPL settlement](https://solscan.io/tx/QMZmp2Fd3hxqruvLtBFRtABZT5E3SZHnbDwo3fYpefhs2AxKzcFqehvk4QeMVh37UYAZwz7UU8aEUXoVJR6SEHY?cluster=devnet): 45,000,000,000 base units, six decimals. Checked the order memo, mint, token accounts and per-transaction balance increase. |
| Ethereum | [Sponsored Sepolia delivery](https://sepolia.etherscan.io/tx/0x05e1a4cf872405b6246deff56d60b466b9668af95e8b0c2697efb88313b02712), block 12,459,536. One `Transfer` mint and one matching `Delivered` event. Zero buyer Ethereum wallet calls. |
| Ownership and art | Recipient at mint `0xd1b57a05626e7F2363a6F06b21DD488eB5cBF241`. The [immutable record](https://sepolia.etherscan.io/address/0x3D424c4A8454FBB580c8257fdC5F07936c3d9771#code) and decoded `tokenURI` matched all 3,541 bytes of generated JSON, including the GIF and Field Log. |

Approval to browser confirmation: **113.946 seconds** in this run, including
restart and reload. The browser was mobile-sized Chromium with an injected test
signer implementing Phantom's Solana methods. Test SPL came from the fixture
wallet. There was no live market swap. The service was stopped after the test.

[Machine-readable evidence](./phantom-canary-proof.json). From `mint/`,
`npm run verify:canary` checks the existing receipts using public Solana devnet
and Sepolia RPCs. It needs no keys or database and sends no transactions.
Availability of historical testnet data depends on the RPCs. The proof passed
independently of the RPCs used to execute the order. A separate SQLite backup
and restore preserved the confirmed row, signed transactions and integrity check.

## What else passed

- **Release suites:** 27 core tests, 35 checkout and contract tests, all 2,222
  lore records, the offline web build and standalone HTML. Browser suite:
  97 passed; one touch-only test was skipped on desktop and ran on mobile.
- **Published game:** desktop and mobile-sized first session through cleanup,
  reload, catch, Field Log, camp and return. A fresh player and both disabled
  Phantom checkout URLs made zero wallet calls and no requests to other hosts
  in the anonymous session check.
- **Cartridges:** fetched and validated the 125 current pieces and 39 archive
  pieces directly from Sepolia. The current 9,456,629-byte cartridge (v11,
  carrying the companion shuffle) matched SHA-256
  `c4e4d9df1c3c22a05d96e60541202f2112671e7cf8d20e6f854a2a947a71f6e1` at
  manifest `0xf650CF855Bbb0Da1Ff03beB0e5bE86ca2552311D`. It was published from
  `0x05b68fba27357515b489FFc2B0b89B04770CF7B3` as 126 sequential creations
  (nonces 330–455) with 126 receipts in `receipts-v11.jsonl`; each was verified
  by code hash before the next batch. The previous v10 pieces remain readable at
  `0x3F6a3bFD2418dDccc53c102406B2Cd79c59691e2`. Both published launchers
  worked offline with isolated saves. Corrupt data stopped launch and offered
  retry. The immutable releases other than this intentional v11 pack were
  unchanged.
- **Progress:** retrieved 20/20 earlier `SavedBytes` receipts independently from
  Sepolia, checked hashes, decompressed campaigns and checked revisions and
  balances. Free play still saves locally. A public gasless save relayer is
  unconfigured.
- **Campaign:** all 20 cities completed offline with both keyboard and touch;
  duplicate rewards, stale tabs and simulated full storage checked. Five career
  stress tests included 501 jobs, 12,000 purchase cases, 6,144 gear/perk
  combinations and 22,220 companion memories.
- **Contracts:** local Hardhat delivered all 2,222 animated companions to
  distinct addresses and verified owners and exact metadata. The production
  candidate excludes the direct mint. Its separate diagnostic contract refuses
  deployment outside Sepolia. Existing live contracts remain unchanged.
- **Concurrency:** ten simultaneous browser buyers used the minified client,
  HTTP service, SQLite and local Solidity contract with simulated wallets and
  Solana execution. Ten payments, ten settlements and ten deliveries. Rejection,
  changed account, lost acknowledgement, status outage and reload covered.
- **Regression evidence:** the 200-order run, four recovery orders and
  #1204–1224 have 225 distinct order IDs, token IDs, payments, settlement
  signatures and Ethereum hashes. Their recorded credits total 10,125,000
  test $SCUPH. Of these, 21 used the Phantom-compatible payment flow on live
  test networks. The new run rechecked #1205–1224 against public RPCs and
  compared them with saved evidence for the earlier 205.

## What still blocks paid launch

1. Run the persistent worker on an approved HTTPS host with durable storage,
   tested backups, monitoring, rate limits and restricted signing keys. Set
   the Pages checkout URL and matching contract only after verifying the host.
   Rotate previously shared RPC credentials before public use.
2. Exercise an actual Phantom extension and mobile app, including rejected
   approvals, reload and recovery. Measure hosted concurrency, RPC limits,
   timing and sponsor reserves. The same 3,541-byte record used 970,276 gas
   locally and 6,182,082 gas on Sepolia (6.37×). Budget from target-network
   estimates. Neither number predicts mainnet costs.
3. Verify the production token, liquidity, exact-output SOL purchase and
   finalized credit of exactly 45,000 real $SCUPH per order. Rehearse refunds
   and reconciliation. Check the season's server-side market-cap gate.
4. #1204–1224 are ERC-721s. They emitted no ESIP-3 events. A local-only contract emitted
   one [ESIP-3 creation attempt](https://docs.ethscriptions.com/esips/accepted-esips/esip-3-smart-contract-ethscription-creations)
   per sample mint and none on resale. Global uniqueness and native indexing
   remain unproven. A native Ethscription can transfer separately from an ERC-721.
   Confirm that ownership decision before enabling a contract change.
5. Review the final contract and operational security. The test server signs
   a delivery authorization for gas estimation when reserving a token, before
   settlement. Keep that test approach out of production: withhold a usable
   authorization until verified treasury credit. Prove any new deployment with
   fresh test wallets and obtain explicit mainnet approval.
