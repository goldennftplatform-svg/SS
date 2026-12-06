# Olympus Companions mint: cross-chain architecture

Status: design + tested order rules. **No mint contract is deployed, no order
service is running, and no payment is accepted.** The `$SCUPH` page stays a
locked preview until the items under "What is needed to go live" exist.

## The short version

Do **not** build this as "take SOL, send ETH, mint NFT" in one transaction. That
is a custodial swap with a mint attached, and it is easy to lose money.

Build it as a **custodial order service with a pre-funded gas treasury**:

1. The buyer creates an order in the game and supplies a Robinhood Chain address.
2. The buyer pays `$SCUPH` (preferred) or SOL on Solana, tagged with a unique
   order reference.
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

## Mint contract shape

**The collection is ERC-721 on Robinhood Chain.** Each companion is one unique
token with one owner, so ERC-721 is the right standard; ERC-1155 is only for
fungible editions and does not fit a 2,222-piece companion collection.

Recommended implementation: a small contract built on OpenZeppelin's
`ERC721`, `ERC721Metadata`, `EIP712`, `Pausable`, and `AccessControl`.

Required interfaces and behavior:

- ERC-165, ERC-721, and ERC-721Metadata (`name`, `symbol`, `tokenURI`).
- Optional: ERC-721Enumerable only if the extra gas is acceptable; an indexer
  can provide the same data off-chain. ERC-2981 royalties are optional and not
  guaranteed to be honored by marketplaces.
- `maxSupply = 2222`, no public mint function.
- `mint(to, tokenId, nonce, signature)` verifies an EIP-712 authorization from
  the mint signer, marks the nonce used, and mints to `to`.
- Token ids are assigned by the order service from the remaining pool.
- `tokenURI` points to permanent metadata (IPFS or Arweave), not a mutable
  server that can change traits later.
- Admin functions: pause, rotate signer. There is nothing to withdraw because
  payments happen on Solana.
- Events: `Minted(orderId hash, to, tokenId, nonce)`.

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
8. A decision on the Stage 2 gate, mint price, and whether Stage 3 ever opens.

Until then, the collection stays a preview with no wallet connection, no
payment, and no promised value.
