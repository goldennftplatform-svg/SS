# SCŪPH SAFARI — On-Chain (Sepolia)

[Play SCŪPH SAFARI](https://goldennftplatform-svg.github.io/SS/) for free, no wallet needed. Both `/SS/` and [the existing `/SS/onchain/` link](https://goldennftplatform-svg.github.io/SS/onchain/) load the same EVERPAK EP-0001 cartridge (v11). Each URL keeps its previous saves: `/SS/` uses the original keys and `/SS/onchain/` uses the `scuph-special:` prefix. Progress stays on the device.

The browser verifies the pinned manifest, reads all 125 chunks directly via public Sepolia RPC, and rehashes local cached bytes offline before launch. The proof button downloads the verified game and the portable launcher file, which can recover independently. SHA-256 digests and contract addresses are pinned in `special` in `scripts/forever/read-sepolia.mjs`.

GitHub Pages is the gateway; `SCUPH.ETH.LIMO` and `SS.AISP.LIVE` are the public CTAs. Sepolia is a testnet with no guaranteed lifetime. Wallets are optional and not needed to play; wallet features and the portrait inscription diagnostic target testnet, and rehearsals inject a mock provider, so checkout remains testnet/mock preview only. An inscription does not grant ERC-721 ownership.

## Compare release.bin

The launcher reads contract code from Sepolia. The [HTML download](https://goldennftplatform-svg.github.io/SS/onchain/release.bin) is available for manual comparison.

- [Sepolia manifest](https://sepolia.etherscan.io/address/0xf650CF855Bbb0Da1Ff03beB0e5bE86ca2552311D) SHA-256: `2dbcbea6e73d7cb587bcf3417ff68aabd4d325487e1b556c7f6fb5b01fe65919`
- HTML: 9,456,629 bytes; SHA-256 `c4e4d9df1c3c22a05d96e60541202f2112671e7cf8d20e6f854a2a947a71f6e1`
- Compressed Brotli: 2,994,096 bytes; SHA-256 `bce3b9a31d2fdf36fa718cc24215224c04870c723ab26078f0789f942d4d00f9`

## Verify independently

From the game directory with Node 22:

- `node scripts/forever/read-sepolia.mjs --special --play` verifies v11 (manifest plus 125 chunks), decompresses and checks it, then serves loopback.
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
