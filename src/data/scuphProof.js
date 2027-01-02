// Snapshot of the verified testnet receipts recorded in mint/*.json.
// Static on purpose: instant load on GitHub Pages, with one-tap explorer links
// so anyone can confirm the transactions live without a server or secrets.
import canary from '../../mint/phantom-canary-proof.json' with { type: 'json' }

export const SCUPH_PROOF = {
  verifiedAt: canary.state === 'passed' ? canary.finishedAt.slice(0, 10) + ' UTC' : '2026-12-28',
  fakeScuphMint: '4Bfty8NtC2UgUAoxAh1KBH3BxbFd4JJbE1TUJziLCMao',
  scuphAmountHuman: 45000,
  scuphAmountBaseUnits: '45000000000',
  scuphDecimals: 6,
  sourceAta: '5dVY3usSbQQXvnAqHf4trEjS5XKiLuKavnyPQKKb6mH5',
  treasuryAta: 'HsXwEGJrbRaUyWYaQe6VqrnjRP2KMdo5ayuD39wi76Wr',
  receipts: [
    ...canary.state === 'passed' ? [{
      id: canary.id,
      pet: canary.pet,
      title: 'SOL checkout · restart recovery',
      amount: '45,000 test $SCUPH',
      recipient: canary.recipient,
      contract: canary.contract,
      paymentSig: canary.payment,
      solanaSig: canary.scuphSig,
      sepoliaHash: canary.hash,
      note: 'One devnet approval with a test signer. After restart, the service settled once and delivered the ERC-721 with its GIF and Field Log.',
    }] : [],
    {
      id: 'api-45k',
      pet: 22,
      title: 'API 45,000 $SCUPH exchange',
      amount: '45,000 $SCUPH',
      recipient: '0xFD295Fa6CdCA0927c1Ed8e6d98f2e3690C6fF419',
      contract: '0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591',
      solanaSig: '5EtddsVuP8eaEa3YQfxMXr9g8u7TFEUQHLhfmPfSDVPUUEPPSLcvAvrwpsWtQnSLtrPHRDWj4yzmUkGCvrD6oPUS',
      sepoliaHash: '0xbf8f1d7f908e375e2d2c4efea47b3e640c6379ae9fc653c61f0f662f3a1bcec0',
      note: 'SPL transferChecked 45000000000 → sponsored Sepolia delivery (block 12433922).',
    },
    {
      id: 'ui-45k',
      pet: 24,
      title: 'Browser 45,000 $SCUPH exchange',
      amount: '45,000 $SCUPH',
      recipient: '0xE79DA2BB99ebE45c8fbAf86098701212FC7Bc57d',
      contract: '0xd86d47B6a3B7E5deeB32CE973b2e320Ad44B2591',
      solanaSig: '4jdRbpb6QPtZ39VWe4hQgpFJqzhcQ6qkbcWppNPyg3Cxny93KCij2FHKLoGqBaWcwBoqSbzFA9Ukbbhcr9BvMf7h',
      sepoliaHash: '0xb4fec4be2343984be582aab06ee42a3d872a07cd1eadaaa649142e905db2de24',
      note: 'Full 45k UI path with signed EIP-712 order intent → SPL settlement → ERC-721.',
    },
    {
      id: 'live-direct',
      pet: 5,
      title: 'Live site one-tap claim',
      amount: '100% on-chain',
      recipient: '0x4C37793E784571cAfc3d188406F29b2aEc0D8ECb',
      contract: '0xF71ac12001100462143c1DE39816e32Ee43a533e',
      sepoliaHash: '0xb7738ecb097831a4a56fee5c42c2eec5e36b50ce5a4794f059a92fd2a1008947',
      note: '#5 Pepper · 3,786-byte on-chain tokenURI with animated GIF + Field Log + 9 traits.',
    },
  ],
}
