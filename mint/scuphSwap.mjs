import { COMPANION_PRICE } from '../src/data/mintPrice.js'

const NATIVE_SOL = 'So11111111111111111111111111111111111111112'
const SCUPH = '5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX'
const api = 'https://api.jup.ag/swap/v1'

// Operator-side adapter for after launch. The checkout service supplies the
// verified mint decimals and treasury's SCUPH token account, never the browser.
// Builds an unsigned swap; does not accept deposits, sign, broadcast or mint.
export async function buildSolPurchase({ treasurySigner, treasuryTokenAccount, decimals, maxLamports, apiKey }, request = fetch) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 14) throw Error('Invalid mint decimals')
  if (!apiKey || ![treasurySigner, treasuryTokenAccount].every(a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a))) {
    throw Error('Missing swap configuration')
  }
  const ceiling = BigInt(maxLamports)
  if (ceiling <= 0n) throw Error('Missing approved SOL ceiling')
  const amount = (BigInt(COMPANION_PRICE) * 10n ** BigInt(decimals)).toString()
  const query = new URLSearchParams({ inputMint: NATIVE_SOL, outputMint: SCUPH, amount,
    swapMode: 'ExactOut', slippageBps: '50' })
  const headers = { 'x-api-key': apiKey }
  const response = await request(`${api}/quote?${query}`, { headers })
  if (!response.ok) throw Error('SOL checkout unavailable: no current quote')
  const quote = await response.json()
  if (quote.swapMode !== 'ExactOut' || quote.slippageBps !== 50 || quote.inputMint !== NATIVE_SOL || quote.outputMint !== SCUPH ||
      quote.outAmount !== amount || !quote.routePlan?.length || !/^[1-9]\d*$/.test(quote.inAmount) ||
      !/^[1-9]\d*$/.test(quote.otherAmountThreshold) || BigInt(quote.otherAmountThreshold) < BigInt(quote.inAmount) ||
      BigInt(quote.otherAmountThreshold) > ceiling || (BigInt(quote.inAmount) * 10050n + 9999n) / 10000n > ceiling) {
    throw Error('Route cannot buy the required SCUPH within the SOL limit')
  }
  const swap = await request(`${api}/swap`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ quoteResponse: quote, userPublicKey: treasurySigner, destinationTokenAccount: treasuryTokenAccount,
      wrapAndUnwrapSol: true, dynamicSlippage: false }) })
  if (!swap.ok) throw Error('Could not prepare SOL purchase')
  const result = await swap.json()
  if (!result.swapTransaction || result.simulationError || !Number.isSafeInteger(result.lastValidBlockHeight)) {
    throw Error('Swap unavailable')
  }
  return { unsignedTransaction: result.swapTransaction, lastValidBlockHeight: result.lastValidBlockHeight,
    maxSwapLamports: quote.otherAmountThreshold, scuphBaseUnits: amount }
}
