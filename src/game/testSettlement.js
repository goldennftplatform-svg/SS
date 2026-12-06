import { COMPANION_PRICE } from '../data/mintPrice.js'

// Fixture ledger only. The production service must derive these credits from
// finalized Solana transactions; a browser receipt must never authorize mainnet.
export function settleTestOrder(inputCurrency, credits) {
  if (!['SOL', 'SCUPH'].includes(inputCurrency)) throw Error('Unknown payment route')
  const expected = inputCurrency === 'SOL' ? 'swap-output' : 'transfer'
  if (credits.length !== 1 || credits[0].kind !== expected || credits[0].currency !== 'SCUPH' ||
      credits[0].amount !== COMPANION_PRICE) throw Error('Awaiting the full $SCUPH treasury credit.')
  return { inputCurrency, settled: COMPANION_PRICE, simulated: true }
}
