# SCŪPH SAFARI · On-chain Edition (Sepolia)

The [On-chain Edition](https://goldennftplatform-svg.github.io/SS/onchain/) verifies a copy recovered from Ethereum Sepolia during the Pages build. It keeps the `scuph-special:` storage prefix to preserve existing saves. Progress stays on the device.

The archive includes the corrected dusk cliff, all five bag tiers, crew scoring, save retries, companion voices and the portrait inscription diagnostic. The diagnostic uses test gas with a real wallet. An inscription does not grant ERC-721 ownership. No wallet is required to play.

## Verify independently

From the game directory, run `node scripts/forever/read-sepolia.mjs --special --play` with Node 22. This reads the manifest and 39 chunks at a single block, verifies their digests, decompresses and verifies the HTML, then serves it on loopback. Set `SEPOLIA_READ_RPC` for another Sepolia endpoint. Omit `--special` for the original release.

- [Manifest](https://sepolia.etherscan.io/address/0x5887030F56F8d0613d3d9238793439B6214A4F0e)
- Manifest SHA-256: `45ef7ea92f883c159edacddefc8b4b7f15276764c984b7591fc2d7bf38f5cf48`
- [Standalone HTML bytes](https://goldennftplatform-svg.github.io/SS/onchain/release.bin): 4,078,137 bytes; SHA-256 `4d7cb074fd644bf13acc8b8aaaa9844cfe56cac1f86285a60a8bbe9f03252a75`
- Brotli: 925,053 bytes; SHA-256 `e6369e135fedc7f0e00f109f55fee093868f8a503adea2675a5a1e290e28a87a`

This snapshot contains the Ethereum wallet selector and Phantom guidance. The LTCvm preview was added to the web game afterward. The earlier manifest `0x55e830ebbd49b8b002E8033868485aC0E7Ba4849` captured a stale build. Always finish the Vite build before running the offline packer and test the packed HTML before sealing.

## Repeat the browser rehearsal

After installing project dependencies and Chromium, run:

```sh
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/onchain/?testmint=1' 20
```

The second command injects a mock provider into isolated browser contexts. It checks each portrait against the selected preview, tests matching and mismatched receipts, blocks duplicate submissions and verifies a Mower Maze loss, save reload and crew scoring display. This does not spend gas or test a live checkout.
