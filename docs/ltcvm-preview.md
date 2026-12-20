# LTCvm basic wallet preview

The game remembers the wallet choice locally. Switching choices leaves existing wallet links and game progress intact. No key, payment address, balance or authorization is requested by this preview.

For a development host, expose `window.scuphLtcvmPreview.getCapabilities()` before opening the $SCUPH screen. This is a game-defined interface. The LTCvm host integration is pending. Return the following information for one active wallet:

```js
{
  litecoin: { canSend: true },
  solana: { network: 'mainnet-beta', receivableMints: [/* supported SPL mint IDs */] }
}
```

The preview checks that the configured token mint is supported. The browser response is advisory and must never authorize payment. A Litecoin-only wallet cannot receive the Solana token. No conversion to wrapped tokens or custodial credit is implied.

Before enabling swaps, confirm the official mint and wallet API, verify control of both accounts, and rehearse the exchange with test funds. Require an expiring quote with fees, minimum output and a refund destination. Recheck both accounts before approval. Track the Litecoin deposit and finalized Solana delivery independently, with idempotent retries and a recovery path for failed swaps. Keep Ethereum Companion ownership separate.
