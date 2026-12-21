# SCŪPH SAFARI · On-chain Edition (Sepolia)

The [On-chain Edition](https://goldennftplatform-svg.github.io/SS/onchain/) verifies a copy recovered from Ethereum Sepolia during the Pages build. It keeps the `scuph-special:` storage prefix to preserve existing saves. Progress stays on the device.

The archive includes the corrected dusk cliff, all five bag tiers, crew scoring, save retries, companion voices and the portrait inscription diagnostic. The diagnostic uses test gas with a real wallet. An inscription does not grant ERC-721 ownership. No wallet is required to play.

## Verify independently

From the game directory, run `node scripts/forever/read-sepolia.mjs --special --play` with Node 22. This reads the manifest and 39 chunks at a single block, verifies their digests, decompresses and verifies the HTML, then serves it on loopback. Set `SEPOLIA_READ_RPC` for another Sepolia endpoint. Omit `--special` for the original release.

- [Manifest](https://sepolia.etherscan.io/address/0xF57b93faA463940A57ba02af64f6832070B41057)
- Manifest SHA-256: `c5cf46ef5777af5e4205ea131f160e7ac34f7e0e1ee54f4bd8fd52d9d1c66d15`
- [Standalone HTML bytes](https://goldennftplatform-svg.github.io/SS/onchain/release.bin): 4,082,932 bytes; SHA-256 `9599c5c8047b0d52d644eef078c862054ba0f22c4dd392fda0a17deef22d49f0`
- Brotli: 926,141 bytes; SHA-256 `bda0d0eb740e2ee74eef76ed2d8125b489592b37d1c9e8e6f1572a2d3d9fa369`

This snapshot includes the frisbee pointer fixes, LTCvm preview and Phantom guidance. Finish the Vite build before packing and test the packed HTML before sealing.

## Repeat the browser rehearsal

After installing project dependencies and Chromium, run:

```sh
node scripts/forever/test-pages.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/chatter.mjs https://goldennftplatform-svg.github.io/SS/onchain/
node tests/portrait-rehearsal.mjs artifacts/sepolia-special/rehearsal 'https://goldennftplatform-svg.github.io/SS/onchain/?testmint=1' 20
```

The second command injects a mock provider into isolated browser contexts. It checks each portrait against the selected preview, tests matching and mismatched receipts, blocks duplicate submissions and verifies a Mower Maze loss, save reload and crew scoring display. This does not spend gas or test a live checkout.
