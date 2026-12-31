// Shared exact message for Phantom signMessage and server-side verification.
export function solanaCheckoutMessage({ id, pet, recipient, payer, intentExpires }, contract) {
  return [
    'SCUPH SAFARI test checkout reservation',
    'Payment network: Solana devnet',
    'Delivery network: Ethereum Sepolia (11155111)',
    `Delivery contract: ${contract.toLowerCase()}`,
    `Order: ${id}`,
    `Companion: ${pet}`,
    `Ethereum recipient: ${recipient.toLowerCase()}`,
    `Solana payer: ${payer}`,
    `Expires (Unix milliseconds): ${intentExpires}`,
    'This signature reserves an order. It does not transfer funds.',
  ].join('\n')
}
