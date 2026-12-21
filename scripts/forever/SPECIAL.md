# SCŪPH SAFARI · On-chain Edition (Sepolia)

The [On-chain Edition](https://goldennftplatform-svg.github.io/SS/onchain/) verifies a copy recovered from Ethereum Sepolia during the Pages build. It keeps the `scuph-special:` storage prefix to preserve existing saves. Progress stays on the device.

The archive includes the corrected dusk cliff, all five bag tiers, crew scoring, save retries, companion voices and the portrait inscription diagnostic. The diagnostic uses test gas with a real wallet. An inscription does not grant ERC-721 ownership. No wallet is required to play.

## Verify independently

From the game directory, run `node scripts/forever/read-sepolia.mjs --special --play` with Node 22. This reads the manifest and 39 chunks at a single block, verifies their digests, decompresses and verifies the HTML, then serves it on loopback. Set `SEPOLIA_READ_RPC` for another Sepolia endpoint. Omit `--special` for the original release.

- [Manifest](https://sepolia.etherscan.io/address/0xBA0814AbB212cB706aBefcdD970e353F90C00915)
- Manifest SHA-256: `4dfee5f341d9be5068eccf9c3671689701cd40dbca69a801e33608dadd0760fa`
- [Standalone HTML bytes](https://goldennftplatform-svg.github.io/SS/onchain/release.bin): 4,081,046 bytes; SHA-256 `cad1b3de9386f5e7196de2dd533f20d6a9744ff22f87c535bb9d499a861f3bf8`
- Brotli: 925,591 bytes; SHA-256 `4016644b87327b248ec63e881745355217bf1258ded806f7bf262315add94a57`

This snapshot includes the frisbee pointer fixes, LTCvm preview and Phantom guidance. Finish the Vite build before packing and test the packed HTML before sealing.

## Repeat the browser rehearsal

After installing project dependencies and Chromium, run:

```sh
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/onchain/?testmint=1' 20
```

The second command injects a mock provider into isolated browser contexts. It checks each portrait against the selected preview, tests matching and mismatched receipts, blocks duplicate submissions and verifies a Mower Maze loss, save reload and crew scoring display. This does not spend gas or test a live checkout.
