// Game-side adapter contract. The wallet host must supply capabilities for
// one active account. This preview never requests a signature or a deposit.
export async function previewLtcvm(adapter, mint) {
  if (!adapter?.getCapabilities) return 'unavailable'
  const capabilities = await adapter.getCapabilities()
  if (capabilities?.litecoin?.canSend !== true) return 'no-ltc'
  const solana = capabilities.solana
  if (!mint || solana?.network !== 'mainnet-beta' ||
      !Array.isArray(solana.receivableMints) || !solana.receivableMints.includes(mint)) {
    return 'no-token'
  }
  return 'supported'
}
