# Olympus Companions mint: cross-chain architecture

## Current delivery: Ethereum ERC-721

The deployed Sepolia checkout produces an ERC-721 with immutable records.
`mint/EthscriptionsRehearsal.sol` tests an ESIP-3 creation event on local
chain 31337 only. It uses the full JSON data URI. An indexer must accept the
creation and check uniqueness; ERC-721 transfers do not transfer a separate
Ethscription. No live contract has been switched to the rehearsal variant.

## Season release policy

- **Season 1 — Launch:** `$SCUPH` launches and the SCŪPH SAFARI campaign is
  playable.
- **Season 2 — Companions:** the mint gate opens only after the backend verifies
  a `$20,000` `$SCUPH` market-cap milestone. The threshold is a server-side
  policy flag, not a value trusted from the browser.
- **Season 3 — Become the Companion:** only after all 2,222 ERC-721 tokens are
  minted, the backend can return a signed ownership payload that lets a holder
  equip the companion as a cosmetic character option.

Season 3 does not change rewards, balances, rankings, or business performance.
Ownership is verified against the ERC-721 contract; a pasted address or client
toggle cannot unlock it. If the market-cap source is unavailable, Season 2
stays locked. If mint-out is not reached, Season 3 stays locked.

## Mainnet launch gate

Production deployment is intentionally a dry-run-first operation. The deployer
script estimates gas unless `CONFIRM_MAINNET_DEPLOY=YES` is explicitly set:

```powershell
$env:MAINNET_RPC_URL = '<private Ethereum mainnet RPC URL>'
$env:MAINNET_DEPLOYER_KEY = '<fresh deployer key, local only>'
$env:MAINNET_ADMIN_SAFE = '0xFD295Fa6CdCA0927c1Ed8e6d98f2e3690C6fF419'
$env:MAINNET_ATTESTOR = '<fresh attestor address>'
npm run deploy:mainnet
```

The production contract stores each token's image and metadata on-chain and
returns a Base64 `data:application/json` token URI, so no IPFS or Arweave root
is required. The constructor assigns the administrator directly. Confirm
the final admin's custody and use a separate deployer. Mainnet checkout remains disabled
until the `$SCUPH` CA, finalized settlement adapter, signed intents, HTTPS
deployment, and gas circuit breakers are configured.

The [test checkout](https://goldennftplatform-svg.github.io/SS/?testmint=1)
stays disabled without a hosted checkout endpoint and matching contract settings.
The current sponsored delivery contract is
`0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591` on Sepolia. The backend signs
EIP-712 delivery authorizations and submits `deliver(orderId, recipient, tokenId,
nonce, metadata, signature)` from the sponsor gas wallet. The recipient needs no ETH.
The contract exposes ERC-165, ERC-721 and ERC-721Metadata; `tokenURI()` points
to the permanent companion metadata. This is the path that OpenSea can index
as a standard collection with token IDs.

**Settlement:** every sale must credit the collection **45,000 $SCUPH**.
Direct payment transfers that amount. SOL checkout must quote a bounded maximum
SOL input and purchase the same 45,000 $SCUPH for the treasury. If no route
exists, the quote expires or output is insufficient, do not inscribe. Production
requires a launched token with liquidity, an actual swap route and a backend
that verifies finalized treasury token balance changes for each unique order.
The test service performs testnet transfers using fixture tokens. Never treat a
simulation, fixture transfer or bare SOL deposit as evidence of a mainnet purchase.

### Backend-first SOL test checkout

See [Phantom checkout](../mint/PHANTOM-CHECKOUT.md) for the current test path:

1. The buyer signs a free Phantom Solana reservation binding an Ethereum address.
   The backend reserves a companion and generates a fresh devnet deposit address.
2. The same Phantom wallet approves the quoted SOL transfer in the checkout.
   The backend saves the signed payment before broadcasting it.
3. The backend watches finalized devnet transactions, sweeps the deposit to
   the collection treasury, and records the payment once.
4. For the fixture, the backend transfers exactly 45,000 test `$SCUPH` from
   the devnet fixture source to the fixture treasury token account. Only after
   verifying the exact finalized treasury credit does the sponsor submit the ERC-721.

Create the test token and its funded source wallet with:

```powershell
$env:DEVNET_SCUPH_SOURCE_KEY = '<JSON array for a funded devnet keypair>'
npm run fixture:scuph
```

Then configure `DEVNET_SCUPH_SOURCE_KEY`, `DEVNET_SCUPH_CONFIG`,
`SOL_DEVNET_TREASURY`, `SOL_PRICE_LAMPORTS`, `SEPOLIA_SPONSOR_KEY`,
`SEPOLIA_RPC_URL`, and `TRIX_SEPOLIA_RPC_URL`, plus `CHECKOUT_ORIGIN`.
Set `SOLANA_RPC_URL` to your Helius **devnet** endpoint, for example
`https://devnet.helius-rpc.com/?api-key=...`; do not commit that URL or paste it
into chat. Mainnet uses a separate Helius mainnet endpoint and a separate
database/wallet configuration.
Start the private operator service with `npm run checkout:devnet`. It prints
the Sepolia gas-tank address. Set the Pages `VITE_TEST_CHECKOUT_URL` variable
only when this service is deployed behind HTTPS with authentication and rate
limits; do not expose the raw Node service to the public internet. Set
`VITE_CHECKOUT_INTENT_CONTRACT` to the deployed ERC-721 address and enable
`REQUIRE_ORDER_INTENT=1` on the backend so unsigned reservations are rejected.

The fixture is deliberately not mainnet `$SCUPH` and does not pretend to have
liquidity. Production replaces the fixture settlement with a backend-controlled
exact-output SOL→`$SCUPH` purchase, verifies the finalized token credit, and
keeps the same order state machine. A plain SOL deposit never authorizes art by
itself.

`mint/scuphSwap.mjs` prepares an **unsigned**, exact-output Jupiter purchase using
native SOL, a buyer-approved maximum swap input (network fees are separate) and
the collection's `$SCUPH` token account as destination. It rejects missing routes,
wrong output and excessive input. This operator adapter is not called by the
test page. Before production, bind the unsigned message to a persisted order,
verify the treasury token account and decimals against Solana, and reconcile
the signed transaction and actual finalized `$SCUPH` credit before delivery.

## Archived: previous ERC-721 prototype

The remaining sections document the earlier contract rehearsal. Its native-SOL
direct-payment commands and RH design are **not** the current mint path.

Status: ERC-721 contract and executable Sepolia rehearsal. **No production contract is deployed, no order
service is running, and no payment is accepted.** The `$SCUPH` page stays a
locked preview until the items under "What is needed to go live" exist.

## The short version

Do **not** build this as "take SOL, send ETH, mint NFT" in one transaction. That
is a custodial swap with a mint attached, and it is easy to lose money.

Build it as a **custodial order service with a pre-funded gas treasury**:

1. The buyer creates an order in the game and supplies a Robinhood Chain address.
2. After `$SCUPH` launches, the buyer chooses **45,000 `$SCUPH`** or **an exact quote in native SOL** per NFT on Solana. Each payment is tagged with a unique order reference. The SOL route pays the collection directly; it does not purchase or transfer `$SCUPH`.
3. A watcher confirms that exact payment on Solana.
4. The mint signer authorizes one mint for that order.
5. The mint contract on Robinhood Chain mints to the buyer's address, and the
   treasury pays the ETH gas.
6. The game shows the result and links the wallet to the player's House.

The NFT is delivered, not swapped. The buyer never receives ETH. The treasury
spends ETH on gas, and the buyer's payment covers the price.

## Why not "SOL in, ETH out"

- It turns every sale into a cross-chain exchange, which is a much heavier
  regulated activity than selling a digital collectible.
- Sending ETH to the buyer's wallet as a "payout" creates an obvious loss
  vector: the buyer can take the ETH and never receive anything.
- An atomic swap between two unrelated chains needs a bridge or a trusted
  intermediary anyway. The order service already is that intermediary, so keep
  it explicit and auditable.
- Gas on an Ethereum L2 is small. Pre-funding the treasury with ETH is simpler
  and cheaper than converting per order.

## Where ChangeNOW fits

ChangeNOW (and similar custodial swap services) can be useful for **rebalancing
the treasury**: converting SOL or `$SCUPH` the business has collected into ETH
on the chain where gas is needed. It should not sit in the customer path.

- It is custodial and may require KYC/AML depending on size and jurisdiction.
- Support for Robinhood Chain, `$SCUPH`, or specific assets must be verified
  before relying on it. Do not assume it.
- It adds fees, support cases, and another counterparty to every sale.
- Keep it out of the "I paid and got an NFT" flow.

If the treasury already holds ETH for gas, no swap is needed per order.

## Order lifecycle

Implemented as pure rules in `src/game/mintOrders.js`:

```
awaiting_payment ──payment matches──▶ payment_seen ──finalized──▶ paid
       │                                   │                      │
       │ late or mismatched payment        │ refund               │ signer authorizes
       ▼                                   ▼                      ▼
   refund_due ◀───────────────────── refund_due                 minting
       │                                                        │     │
       │ refund sent                                            │     │ mint fails
       ▼                                                        ▼     ▼
   refunded                                                  delivered  mint_failed
                                                                          │
                                                                          ▼
                                                                      refund_due
```

Key rules enforced by the state machine:

- One order can hold exactly one Solana payment signature.
- A payment with the wrong amount or currency becomes a refund, not a mint.
- A payment after expiry becomes a refund, not a mint.
- No mint authorization exists before the payment is confirmed and final.
- A mint authorization is single-use; the order records its token id and nonce.
- Delivery is recorded only against the authorized token id.
- A failed mint ends in a refund path, never a second mint.
- Repeating the same payment event is idempotent.

## Run the rehearsal

From `SCUPH-SAFARI/mint` with Node 22, run `npm ci` and `npm test`. This
compiles with the pinned Solidity compiler and executes the Sepolia contract
on a disposable local EVM. The sponsor deploys and submits the mint. The buyer
starts and ends with zero ETH. No `$SCUPH`, SOL, faucet, or private keys are
needed for this test.

For **public Ethereum Sepolia** (11155111), configure these environment variables
in your local shell or secret manager, never in Vite or Pages:

| Variable | Meaning |
| --- | --- |
| `SEPOLIA_RPC_URL` | Ethereum Sepolia RPC (`TRIX_SEPOLIA_RPC_URL` also supported) |
| `SEPOLIA_SPONSOR_KEY` | Dedicated test account funded with Sepolia ETH; pays deployment and delivery gas and owns the test deployment |
| `SEPOLIA_ATTESTOR_KEY` | Dedicated test signing key; no ETH needed |

1. Run `npm run deploy:sepolia` once. Save the printed address as `SEPOLIA_CONTRACT`.
2. Set `RECIPIENT` to a test EVM wallet, `TOKEN_ID` to an unminted ID from 1–2222,
   and `MOCK_ORDER_ID` to a unique reference, e.g. `demo-maple-0001`.
3. Run `npm run deliver:sepolia`. This operator-only command creates the exact
   mock payment, signs the order, submits the mint and checks its delivery event.
   If interrupted, reuse the **same** order and token. Never create another order
   solely because confirmation timed out. Inspect the printed transaction on
   `https://sepolia.etherscan.io` and import the contract address and token ID
   into the recipient's wallet on Sepolia.

The fixture never queries Solana. Ethereum Sepolia is **not** Robinhood Chain:
this verifies the EVM contract and gas sponsorship, not RH chain configuration or
Solana finality. Pages publishes test metadata for all 2,222 tokens under
`testnet/companions/{id}.json`. Each includes the same SVG portrait as the gallery.
These mutable, explicitly testnet-labelled files are not production metadata.

### Pay with native SOL on devnet

Use the same deployed Sepolia test contract, EVM recipient and sponsor settings
as above. This second route verifies a **real Solana devnet native transfer**
before signing. No SPL token, wrapped SOL, bridge, or recipient ETH is needed.
The sponsor still pays Sepolia ETH; the SOL payer pays the Solana network fee.

1. Set `SOL_DEVNET_TREASURY` to a receiving **wallet you control on devnet**,
   `SOL_ORDER_ID` to a fresh reference, and `SOL_PRICE_LAMPORTS` to the
   operator's test price as a positive integer (1 SOL = 1,000,000,000 lamports).
   No production SOL price or exchange-rate source is configured.
2. Set `TOKEN_ID`, `RECIPIENT` and `SEPOLIA_CONTRACT`. Run `npm run quote:sol`
   in `mint/`. It prints the exact SOL amount, treasury, memo and expiry.
   Keep these order settings unchanged. Do not quote the same token to two buyers:
   this operator rehearsal checks availability but does not reserve inventory.
3. From a funded **devnet** Solana CLI wallet, run
   `solana transfer --url devnet --allow-unfunded-recipient --with-memo "<printed memo>" <treasury> <printed SOL amount>`.
   Never pay this rehearsal on mainnet. Set `SOL_PAYMENT_SIGNATURE` to the returned
   signature and `SOL_QUOTE_EXPIRES_MS` to the printed expiry.
4. Run `npm run deliver:sol`. The operator reads the finalized transaction on
   devnet, checks success, amount, destination, memo and the 30-minute payment
   window, and submits the Sepolia delivery. If the transaction isn't finalized
   yet, retry the same command; do not pay twice. Finalization can be checked
   after expiry if the transaction landed inside the window.

The production service must issue and persist its own quotes, reserve the token,
consume each finalized payment once, and reconcile late, failed or duplicate
payments before enabling public checkout.

## Mint contract shape

**The collection is ERC-721 on Robinhood Chain.** Each companion is one unique
token with one owner.

`mint/OlympusCompanions.sol` uses OpenZeppelin ERC-721, EIP-712, Pausable
and two-step ownership. Only the testnet subclass is used by rehearsal tools.
The RH deployment template takes a separate admin, attestor, metadata root
(ending `/`), collection name and symbol. Never reuse the rehearsal attestor on RH.

Required interfaces and behavior:

- ERC-165, ERC-721, and ERC-721Metadata (`name`, `symbol`, `tokenURI`).
- Optional: ERC-721Enumerable only if the extra gas is acceptable; an indexer
  can provide the same data off-chain. ERC-2981 royalties are optional and not
  guaranteed to be honored by marketplaces.
- `maxSupply = 2222`, no public mint function.
- `deliver(orderId, recipient, tokenId, nonce, signature)` verifies an EIP-712 authorization from
  the mint signer, marks the nonce used, and mints to `to`.
- Token ids are assigned by the order service from the remaining pool.
- `tokenURI` points to permanent metadata (IPFS or Arweave), not a mutable
  server that can change traits later.
- Admin functions: pause, rotate signer. There is nothing to withdraw because
  payments happen on Solana.
- Events: `Delivered(orderId hash, recipient, tokenId)` and the ERC-721 `Transfer`.

Robinhood Chain specifics: gas is paid in ETH on an Ethereum-based L2, so the
mint treasury holds ETH there. Verify the current chain id, RPC, explorer, and
gas token against Robinhood's documentation before deployment. The signer key
must live in a KMS or hardware-backed signer, never in the game bundle or a
GitHub secret used by the frontend build.

## Payment matching on Solana

- Use a unique reference key per order (the Solana Pay pattern) or a strict
  memo, and give the buyer a payment link/QR.
- The watcher checks: transaction succeeded, recipient is the treasury, mint is
  the expected token, amount is exact, reference matches the order, and the
  signature has not already been used.
- Wait for the finality policy you choose (finalized is the safe default).
- Handle underpayment, overpayment, duplicate sends, and expired orders as
  refund cases with an operator queue.
- Keep a hot wallet small; sweep to a multisig.

## Account sync

Wallet linking should be a signature, not a pasted address.

1. Player signs a SIWE-style message on Robinhood Chain from the wallet.
2. Backend verifies it and links that wallet to the player's House/profile.
3. Backend indexes holder data and returns a **signed holder payload** to the
   game: House, wallet, token ids, trait hash, stage.
4. The game verifies the payload with a public key baked into the build. The
   game client never receives a private key and never needs a wallet
   connection.

Wallet entry points: LITEcrib on desktop and TRIXmoji for ETH rails are the
proposed front doors. Each needs its own wallet-standard integration, chain
configuration, and a confirmed custody model. Until those exist, they are
preview labels only and the game connects to nothing.

This keeps the current "informational, no wallets in the game" posture while
still letting holders see their collection status.

## Stage 3: play as your companion

Only after a sellout, if ever:

- Map NFT traits to **cosmetic** character skins in the existing locker system.
- Keep rewards and progression identical for holders and non-holders. No
  profit bonuses, no cash redemption, no `$SCUPH` payouts from play.
- The backend exposes the verified trait payload; an offline player without it
  keeps the normal characters.
- The "mint-out" flag is server-side. Do not let the client decide.

## The market-cap gate

A static site cannot trustlessly know a token's market cap. Options:

- Backend reads a price source and flips a `stage2Open` flag (simple, trusted).
- An oracle contract reads a price feed (more trustless, more work, more risk).
- A manual team decision (least complexity, least automation).

Whatever is chosen, the button lock is UX, not security. The contract's
allowlist/signer is the real gate.

## Threat model

- **Fake payment:** only the watcher, using finalized chain data, may mark paid.
- **Replay:** one payment signature per order; nonce consumed on mint.
- **Reorg:** require finality before authorizing.
- **Double refund:** refund signature recorded; refund requires a paid order.
- **Key compromise:** rotate signer, pause contract, small hot wallet.
- **Order spam:** rate limit and require an address before issuing a reference.
- **Market-cap manipulation:** do not use the gate for anything enforceable.
- **Ranking manipulation:** ranked runs are already server-replayed; NFT
  ownership must not affect scores.

## Legal and compliance reality

Taking crypto payments for NFTs, and converting between chains, can implicate
money transmission, securities, sanctions, consumer protection, and tax rules
depending on where the operators and customers are. This is especially true in
the US. **Get counsel before accepting real money.** This document is not legal
advice. Terms should cover refunds, failed mints, wallet errors, and no
promised value.

## What is built today

- `src/game/mintOrders.js`: the pure order lifecycle above.
- Tests in `tests/empire.test.mjs` covering the happy path, duplicate payment
  events, mismatched and late payments, insufficient confirmations, failed
  mints, refunds, and double-mint prevention.
- The `$SCUPH` page remains a locked, clearly-labeled preview.

## What is needed to go live

1. Robinhood Chain contract address, chain id, RPC, and an audited mint
   contract deployed from a key you control.
2. An ETH-funded mint treasury on Robinhood Chain.
3. A Solana treasury wallet and a confirmed `$SCUPH` mint.
4. An order service with a database, the watcher, a KMS-backed signer, and
   monitoring. Supabase is already the documented choice for the game's
   optional online features.
5. A backend host and secrets, plus a staging environment.
6. A wallet-linking page and signed holder payloads.
7. Legal review, terms, refund policy, and sanctions screening.
8. Manual Stage 2 opening after the `$SCUPH` launch and RH deployment; Stage 3 remains conditional on mint-out.

Until then, the collection stays a preview with no wallet connection, no
payment, and no promised value.
