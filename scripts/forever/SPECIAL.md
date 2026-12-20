# SCŪPH SAFARI · Sepolia Special Edition

The [special player](https://goldennftplatform-svg.github.io/SS/special/) verifies a copy recovered from Ethereum Sepolia during the Pages build. The [original player](https://goldennftplatform-svg.github.io/SS/forever/) and the [current game](https://goldennftplatform-svg.github.io/SS/) have separate saves. The special edition uses `scuph-special:` browser storage. Progress stays on the device.

The archive includes the corrected dusk cliff, all five bag tiers, crew scoring, save retries, companion voices and the portrait inscription diagnostic. The diagnostic uses test gas with a real wallet. An inscription does not grant ERC-721 ownership. No wallet is required to play.

## Verify independently

From the game directory, run `node scripts/forever/read-sepolia.mjs --special --play` with Node 22. This reads the manifest and 39 chunks at a single block, verifies their digests, decompresses and verifies the HTML, then serves it on loopback. Set `SEPOLIA_READ_RPC` for another Sepolia endpoint. Omit `--special` for the original release.

- [Manifest](https://sepolia.etherscan.io/address/0x73ED74e09028F851C0C92513C646f422bA2c1Fc9)
- Manifest SHA-256: `70fda0cff9dcbd8b1414b024887c8ffa441b03ff8f1ad778ab9e8bca928d9f52`
- [Standalone HTML bytes](https://goldennftplatform-svg.github.io/SS/special/release.bin): 4,076,907 bytes; SHA-256 `af6c0d8e02f38f371f9c1ff489ef32193620d94c0d2e5295d1b99241d5d263a8`
- Brotli: 924,329 bytes; SHA-256 `2bcfa64428cd1c69829fcc11e6709a0cc76d966df73323a40f09253a9db4b467`

## Repeat the browser rehearsal

After installing project dependencies and Chromium, run:

```sh
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/special/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/special/?testmint=1' 20
```

The second command injects a mock provider into isolated browser contexts. It checks each portrait against the selected preview, tests matching and mismatched receipts, blocks duplicate submissions and verifies a Mower Maze loss, save reload and crew scoring display. This does not spend gas or test a live checkout.
