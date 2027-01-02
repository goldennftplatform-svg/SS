import { Interface, ZeroAddress, id } from 'ethers'
import { TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { DEVNET_SCUPH_AMOUNT, DEVNET_SCUPH_DECIMALS } from './devnetScuph.mjs'

// Check balances in this transaction, so simultaneous credits to one treasury
// cannot be attributed to the wrong order.
export function matchesScuphCredit(tx, row, fixture) {
  if (!tx || tx.meta?.err !== null || tx.transaction.signatures[0] !== row.scuphSig) return false
  const { instructions, accountKeys } = tx.transaction.message
  const index = accountKeys.findIndex(k => String(k.pubkey) === fixture.treasuryTokenAccount)
  if (index < 0 || fixture.sourceTokenAccount === fixture.treasuryTokenAccount) return false
  const amount = balances => balances?.find(b => b.accountIndex === index && b.mint === fixture.mint &&
    b.uiTokenAmount.decimals === DEVNET_SCUPH_DECIMALS)?.uiTokenAmount.amount
  const before = amount(tx.meta.preTokenBalances), after = amount(tx.meta.postTokenBalances)
  if (!/^\d+$/.test(before) || !/^\d+$/.test(after) || BigInt(after) - BigInt(before) !== DEVNET_SCUPH_AMOUNT) return false
  const transfers = instructions.filter(ix => String(ix.programId) === TOKEN_PROGRAM_ID.toBase58() &&
    ix.parsed?.type === 'transferChecked')
  const info = transfers[0]?.parsed.info
  return transfers.length === 1 && info.mint === fixture.mint && info.source === fixture.sourceTokenAccount &&
    info.destination === fixture.treasuryTokenAccount && info.tokenAmount.amount === String(DEVNET_SCUPH_AMOUNT) &&
    info.tokenAmount.decimals === DEVNET_SCUPH_DECIMALS &&
    instructions.some(ix => String(ix.programId) === 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' &&
      ix.parsed === `scuph:settlement:${row.id}`)
}

export async function verifySettlement(scuph, sol, row, fixture) {
  const outcome = await scuph.settlement(row)
  if (outcome !== 'finalized') return outcome
  const tx = await sol.getParsedTransaction(row.scuphSig, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
  if (!tx) throw Error('Finalized SPL receipt temporarily unavailable')
  return matchesScuphCredit(tx, row, fixture) ? 'finalized' : 'needs_review'
}

const events = new Interface([
  'event Delivered(bytes32 indexed orderHash,address indexed recipient,uint256 indexed tokenId)',
  'event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)',
])
export function matchesDelivery(receipt, row, contract) {
  if (receipt?.status !== 1 || receipt.hash !== row.hash || receipt.to?.toLowerCase() !== contract.toLowerCase()) return false
  const logs = receipt.logs.filter(log => log.address.toLowerCase() === contract.toLowerCase())
    .map(log => events.parseLog(log)).filter(event => event?.args.tokenId === BigInt(row.pet))
  const delivered = logs.filter(event => event.name === 'Delivered')
  const minted = logs.filter(event => event.name === 'Transfer' && event.args.from === ZeroAddress)
  return delivered.length === 1 && delivered[0].args.orderHash === id(row.id) &&
    delivered[0].args.recipient === row.recipient && minted.length === 1 && minted[0].args.to === row.recipient
}
