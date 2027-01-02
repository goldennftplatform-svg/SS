// Shared by Phantom and the devnet service. The only variable supplied by
// the payment endpoint is a recent devnet blockhash, never instructions.
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js'

export function phantomTransfer({ payer, deposit, lamports, solanaNetwork, ethereumNetwork }, blockhash) {
  if (solanaNetwork !== 'devnet' || ethereumNetwork !== 'sepolia' ||
      !Number.isSafeInteger(lamports) || lamports <= 0 || !blockhash) throw Error('Invalid devnet quote')
  const fromPubkey = new PublicKey(payer)
  const toPubkey = new PublicKey(deposit)
  if (fromPubkey.equals(toPubkey)) throw Error('Invalid deposit address')
  return new Transaction({ feePayer: fromPubkey, recentBlockhash: blockhash })
    .add(SystemProgram.transfer({ fromPubkey, toPubkey, lamports }))
}
