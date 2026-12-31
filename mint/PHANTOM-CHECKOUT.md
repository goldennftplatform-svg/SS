# Phantom-first test checkout

Default `?testmint=1&pet=N` and game claim links now open the Solana checkout.
The direct Ethereum diagnostic mint is explicitly `?testmint=1&mode=direct&pet=N`.

1. Enter the Ethereum destination address.
2. Connect Phantom's Solana wallet and sign the reservation message.
3. Send the quoted devnet SOL amount from the wallet to the issued deposit
   address. This UI currently provides the address for manual sending.
4. The test service settles fake SCUPH from the fixture wallet and sponsors the
   Sepolia NFT delivery. No Ethereum wallet RPC/signing call is required.

The reservation binds payer, order ID, companion, ETH recipient, expiry and
delivery contract. The backend verifies the Solana signature with Node's Ed25519
verification API. Existing EIP-712 reservations remain supported for test scripts.

The payment watcher continues to accept an exact valid deposit from any source;
the reservation signature authenticates the reservation, not a payer restriction
on the eventual transfer.

## Public availability

GitHub Pages cannot run the payment service. Deploy the updated backend with
durable SQLite storage, `REQUIRE_ORDER_INTENT=1` and
`CHECKOUT_ORIGIN=https://goldennftplatform-svg.github.io`, then configure Pages
`VITE_TEST_CHECKOUT_URL` and `VITE_CHECKOUT_INTENT_CONTRACT`.
Until configured, the default checkout is explicitly unavailable and does not
redirect players into the direct Ethereum mint.

`node tests/phantom-checkout.mjs` tests the actual browser reservation UI,
production signature verifier and SQLite order creation with a simulated Phantom
provider. RPC/payment execution is mocked. It asserts zero Ethereum wallet calls,
order recovery after reload and rendering of a simulated delivery response.
Real extension/mobile wallet behaviour and the publicly hosted payment path
still require verification after hosting.
