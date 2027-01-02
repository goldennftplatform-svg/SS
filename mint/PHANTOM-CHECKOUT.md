# Phantom-first test checkout

Default `?testmint=1&pet=N` and game claim links now open the Solana checkout.
The direct Ethereum diagnostic mint is explicitly `?testmint=1&mode=direct&pet=N`.

1. Enter the Ethereum destination address.
2. Connect Phantom's Solana wallet and sign the reservation message.
3. Select **Pay … devnet SOL in Phantom**. Approve a single System Program
   transfer from the same Solana account. The buyer only needs test SOL for
   the quote and network fee. Never transfer manually.
4. The worker verifies the finalized payment, sweeps it, settles 45,000 fake
   SCUPH from the fixture wallet and sponsors the Sepolia NFT delivery.
   No Ethereum wallet RPC/signing call is required.

The reservation binds payer, order ID, companion, ETH recipient, expiry and
delivery contract. The backend verifies the Solana signature with Node's Ed25519
verification API. The server always requires a signed reservation. Existing
EIP-712 test scripts can use a local HTTP origin; the HTTPS flow requires a
Solana payer.

`POST /api/test-orders/:id/payment` with `action: "prepare"` supplies a devnet
blockhash. The browser builds a single transfer from the displayed quote and
calls `signTransaction`. For `action: "approve"` it submits only the blockhash
and signature. The server reconstructs the transaction from SQLite, verifies
the signature and commits the bytes before any broadcast. The first accepted
signature locks this order across retries, tabs and restarts. No signed bytes
are exposed in the public order status. Approval expires after 30 seconds;
the payment window closes 90 seconds before the reservation expires.

The watcher checks the actual SOL source, signer, deposit, amount, signature
and time window. Unapproved new reservations consume no periodic Solana RPC
calls. Legacy manual orders keep their watcher. The finalized SPL receipt
must include the order memo, mint, source and destination, six decimals and
an increase of exactly 45,000,000,000 base units at the treasury in that
transaction. A successful Sepolia receipt must include matching `Transfer`
and `Delivered` events. If a payment is ambiguous or under review, preserve
the original database and reconcile the order before attempting any retry.

## Public availability

GitHub Pages cannot run the payment service. Deploy the updated backend with
durable SQLite storage, `REQUIRE_ORDER_INTENT=1` and
`CHECKOUT_ORIGIN=https://goldennftplatform-svg.github.io`, then configure Pages
`VITE_TEST_CHECKOUT_URL` and `VITE_CHECKOUT_INTENT_CONTRACT`.
Until configured, the default checkout is explicitly unavailable and does not
redirect players into the direct Ethereum mint.

`node tests/phantom-checkout.mjs` builds the minified client and runs ten
concurrent browser checkouts through the HTTP API, signature verifier, SQLite
and in-memory Hardhat contract. The injected wallet and Solana execution are
simulated. It includes account switching, rejection, a lost HTTP acknowledgement,
reload and a check for zero buyer Ethereum wallet calls.

## Verifying existing testnet orders

From `mint/`, use `npm run verify:canary` for #1204 or
`npm run verify:phantom-20` for #1205–1224. Append `-- 1` or `-- 2` to
the second command to check just one group of ten. The verifiers use public
devnet and Sepolia history. They need no credentials and cannot send funds.
If an RPC limits historical reads, retry the **verifier** later.

`npm run test:phantom-20` runs offline. It compares each saved browser
result with its verified receipt, regenerates the expected artwork and Field
Log, and checks for duplicate transactions across the earlier 205 orders
and both groups of ten. This checks the saved evidence without contacting
either chain.

`phantom-canary.mjs` and `phantom-20.mjs` are single-use transaction runners.
Preserve their evidence, private wallet files and SQLite databases. The
second batch interrupts the worker after approval, reopens SQLite and reloads
all ten browsers. For #1215 the browser also loses the successful approval
response. The test compares both HTTP request bodies in memory and counts
wallet signatures separately. No private key or signed payment goes into
the public reports.

These rehearsals use a local service and injected test signers. The Phantom
extension, Phantom mobile app, hosted checkout and production swap require
separate verification. See [the test results](./GAME-DAY-CHECK.md).
