# SCÅªPH SAFARI â€” On-Chain (Sepolia)

[Play SCÅªPH SAFARI](https://goldennftplatform-svg.github.io/SS/). Both `/SS/` and [the existing `/SS/onchain/` link](https://goldennftplatform-svg.github.io/SS/onchain/) load the same EVERPAK EP-0001 cartridge (v7). Each URL keeps its previous saves: `/SS/` uses the original keys and `/SS/onchain/` uses the `scuph-special:` prefix. Progress stays on the device.

The browser verifies the pinned manifest, reads all 59 chunks directly via public Sepolia RPC, and rehashes local cached bytes offline before launch. The proof button downloads the verified game and the portable launcher file, which can recover independently. SHA-256 digests and contract addresses are pinned in `special` in `scripts/forever/read-sepolia.mjs`.

GitHub Pages is the gateway. Sepolia is a testnet with no guaranteed lifetime. Wallets are optional and not needed to play; wallet features and the portrait inscription diagnostic target testnet, and rehearsals inject a mock provider, so checkout remains testnet/mock preview only. An inscription does not grant ERC-721 ownership.

## Compare release.bin

The launcher reads contract code from Sepolia. The [HTML download](https://goldennftplatform-svg.github.io/SS/onchain/release.bin) is available for manual comparison.

- [Sepolia manifest](https://sepolia.etherscan.io/address/0xCA799f6F7Bb21a65DCEAFbf5A4eEE4C509E959DA) SHA-256: `7abc1b8834836fb1bc2e567a984665e5b2938701c107f60e789b3b0b80bcd2fb`
- HTML: 4,832,658 bytes; SHA-256 `7174a90c6cd793f99bf6f962ebe30b7eb8f861b577cf4095eee1d22b24ecb4c8`
- Compressed Brotli: 1,001,254 bytes; SHA-256 `c60247c730af3e3778f1b906a13e355158cc6bb78196cfe0139620c81a57be44`

## Verify independently

From the game directory with Node 22:

- `node scripts/forever/read-sepolia.mjs --special --play` verifies v7 (manifest plus 59 chunks), decompresses and checks it, then serves loopback.
- `--v6` selects v6; omit `--special` for the original release, and add `--play` to serve it.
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

