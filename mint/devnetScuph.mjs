import { Connection, Keypair, PublicKey } from '@solana/web3.js'
import { createTransferCheckedInstruction, getAccount, getAssociatedTokenAddress, getOrCreateAssociatedTokenAccount } from '@solana/spl-token'
import { Transaction, TransactionInstruction } from '@solana/web3.js'
import { encodeBase58 } from 'ethers'

export const DEVNET_SCUPH_DECIMALS = 6
export const DEVNET_SCUPH_AMOUNT = 45_000n * 10n ** BigInt(DEVNET_SCUPH_DECIMALS)

export async function createScuphFixture({ rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', payer, treasuryOwner = Keypair.generate() }) {
  const { createMint, mintTo } = await import('@solana/spl-token')
  const connection = new Connection(rpcUrl, 'confirmed')
  const mint = await createMint(connection, payer, payer.publicKey, null, DEVNET_SCUPH_DECIMALS)
  const treasury = await getOrCreateAssociatedTokenAccount(connection, payer, mint, treasuryOwner.publicKey)
  const source = await getOrCreateAssociatedTokenAccount(connection, payer, mint, payer.publicKey)
  await mintTo(connection, payer, mint, source.address, payer, DEVNET_SCUPH_AMOUNT)
  return { mint: mint.toBase58(), treasuryTokenAccount: treasury.address.toBase58(), treasuryOwner: treasuryOwner.publicKey.toBase58(),
    sourceTokenAccount: source.address.toBase58(), decimals: DEVNET_SCUPH_DECIMALS, amount: DEVNET_SCUPH_AMOUNT.toString() }
}

export function scuphRail({ rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', source, mint, treasuryTokenAccount, connection = new Connection(rpcUrl, 'confirmed') }) {
  const mintKey = new PublicKey(mint)
  const destination = new PublicKey(treasuryTokenAccount)
  return {
    async prepareSettlement(order) {
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(order?.id || ''))
        throw Error('Valid order ID required for SPL settlement')
      const sourceAta = await getAssociatedTokenAddress(mintKey, source.publicKey)
      const sourceAccount = await getAccount(connection, sourceAta)
      if (sourceAccount.amount < DEVNET_SCUPH_AMOUNT) throw Error('Devnet $SCUPH fixture wallet needs a refill')
      const tx = new Transaction().add(createTransferCheckedInstruction(
        sourceAta, mintKey, destination, source.publicKey, DEVNET_SCUPH_AMOUNT, DEVNET_SCUPH_DECIMALS,
      ))
      // Identical amounts in the same blockhash window must still be distinct
      // per order. Retrying one order, however, always uses its saved bytes.
      tx.add(new TransactionInstruction({
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        keys: [], data: Buffer.from(`scuph:settlement:${order.id}`),
      }))
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('finalized')
      tx.feePayer = source.publicKey
      tx.recentBlockhash = blockhash
      tx.sign(source)
      return { raw: tx.serialize().toString('base64'), signature: encodeBase58(tx.signature), height: lastValidBlockHeight }
    },
    async settlement(row) {
      if (!row.scuphRaw || !row.scuphSig || !Number.isSafeInteger(row.scuphHeight)) throw Error('Missing persisted SPL settlement')
      const readStatus = async () => (await connection.getSignatureStatuses(
        [row.scuphSig], { searchTransactionHistory: true },
      )).value[0]
      const outcome = status => status?.confirmationStatus === 'finalized'
        ? (status.err ? 'failed' : 'finalized') : 'pending'
      const status = await readStatus()
      if (status) return outcome(status)
      if (await connection.getBlockHeight('finalized') > row.scuphHeight) {
        const final = await readStatus()
        // Missing history is not proof that a transfer never landed.
        // Never automatically sign a replacement with a new blockhash.
        return final ? outcome(final) : 'needs_review'
      }
      const signature = await connection.sendRawTransaction(Buffer.from(row.scuphRaw, 'base64'), { maxRetries: 2 })
      if (signature !== row.scuphSig) throw Error('SPL settlement signature mismatch')
      return 'pending'
    },
  }
}

export async function readScuphBalance({ rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', mint, owner }) {
  const connection = new Connection(rpcUrl, 'confirmed')
  const ata = await getAssociatedTokenAddress(new PublicKey(mint), new PublicKey(owner))
  try { return (await getAccount(connection, ata)).amount } catch { return 0n }
}
