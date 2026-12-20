# SCŪPH SAFARI · Sepolia Special Edition

The [special player](https://goldennftplatform-svg.github.io/SS/special/) verifies a copy recovered from Ethereum Sepolia during the Pages build. The [original player](https://goldennftplatform-svg.github.io/SS/forever/) and the [current game](https://goldennftplatform-svg.github.io/SS/) have separate saves. The special edition uses `scuph-special:` browser storage. Progress stays on the device.

The archive includes the corrected dusk cliff, all five bag tiers, crew scoring, save retries, companion voices and the portrait inscription diagnostic. The diagnostic uses test gas with a real wallet. An inscription does not grant ERC-721 ownership. No wallet is required to play.

## Verify independently

From the game directory, run `node scripts/forever/read-sepolia.mjs --special --play` with Node 22. This reads the manifest and 39 chunks at a single block, verifies their digests, decompresses and verifies the HTML, then serves it on loopback. Set `SEPOLIA_READ_RPC` for another Sepolia endpoint. Omit `--special` for the original release.

- [Manifest](https://sepolia.etherscan.io/address/0xe04443854EA853a21cdCBD0CD120B9289e798838)
- Manifest SHA-256: `d5a0a4109e89b59c964eba7c45cf41fd7be1c4d6575aabf05bb42a21eb45624a`
- [Standalone HTML bytes](https://goldennftplatform-svg.github.io/SS/special/release.bin): 4,077,254 bytes; SHA-256 `c765b79969c73a7d3fa9596b7f5159a1a6d3a48befe69a61b05d5b830973d7d6`
- Brotli: 925,506 bytes; SHA-256 `02f9f62153300bfa732b72930db7dd864e46fa97658cfcdf516513996f0f438a`

## Repeat the browser rehearsal

After installing project dependencies and Chromium, run:

```sh
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/special/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/special/?testmint=1' 20
```

The second command injects a mock provider into isolated browser contexts. It checks each portrait against the selected preview, tests matching and mismatched receipts, blocks duplicate submissions and verifies a Mower Maze loss, save reload and crew scoring display. This does not spend gas or test a live checkout.
