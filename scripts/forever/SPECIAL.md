# SCŪPH SAFARI — On-Chain (Sepolia)

[Play SCŪPH SAFARI](https://goldennftplatform-svg.github.io/SS/) for free, no wallet needed. Both `/SS/` and [the existing `/SS/onchain/` link](https://goldennftplatform-svg.github.io/SS/onchain/) load the same EVERPAK EP-0001 cartridge (v10). Each URL keeps its previous saves: `/SS/` uses the original keys and `/SS/onchain/` uses the `scuph-special:` prefix. Progress stays on the device.

The browser verifies the pinned manifest, reads all 121 chunks directly via public Sepolia RPC, and rehashes local cached bytes offline before launch. The proof button downloads the verified game and the portable launcher file, which can recover independently. SHA-256 digests and contract addresses are pinned in `special` in `scripts/forever/read-sepolia.mjs`.

GitHub Pages is the gateway; `SCUPH.ETH.LIMO` and `SS.AISP.LIVE` are the public CTAs. Sepolia is a testnet with no guaranteed lifetime. Wallets are optional and not needed to play; wallet features and the portrait inscription diagnostic target testnet, and rehearsals inject a mock provider, so checkout remains testnet/mock preview only. An inscription does not grant ERC-721 ownership.

## Compare release.bin

The launcher reads contract code from Sepolia. The [HTML download](https://goldennftplatform-svg.github.io/SS/onchain/release.bin) is available for manual comparison.

- [Sepolia manifest](https://sepolia.etherscan.io/address/0x3F6a3bFD2418dDccc53c102406B2Cd79c59691e2) SHA-256: `9fcc1c3f4fbc8cebbf79dd8f26aba8e8ff470b32b25bc3f5c57eadbf3bd068ca`
- HTML: 9,113,758 bytes; SHA-256 `d48fcccb80e64e427707d33f5160af60feb3711b0182da0dc420e9c65363d878`
- Compressed Brotli: 2,899,599 bytes; SHA-256 `0771563c1b2b2f2b4a82e209f9add47766cf5da1e1ce23d6f63089fac28c9df0`

## Verify independently

From the game directory with Node 22:

- `node scripts/forever/read-sepolia.mjs --special --play` verifies v10 (manifest plus 121 chunks), decompresses and checks it, then serves loopback.
- `--v8` selects v8; omit `--special` for the original release, and add `--play` to serve it.
- Set `SEPOLIA_READ_RPC` for another Sepolia endpoint.

## Rehearse

After installing project dependencies and Chromium:

```sh
node scripts/forever/test-recovery.mjs
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/chatter.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/onchain/?testmint=1' 20
```

The portrait rehearsal injects a mock provider into isolated contexts and does not spend gas or exercise a real checkout.
