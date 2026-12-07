import { Connection, Keypair, PublicKey } from '@solana/web3.js'
import { createTransferCheckedInstruction, getAccount, getAssociatedTokenAddress, getOrCreateAssociatedTokenAccount } from '@solana/spl-token'
import { Transaction } from '@solana/web3.js'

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

export function scuphRail({ rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', source, mint, treasuryTokenAccount }) {
  const connection = new Connection(rpcUrl, 'confirmed')
  const mintKey = new PublicKey(mint)
  const destination = new PublicKey(treasuryTokenAccount)
  return {
    async settle(order) {
      const sourceAta = await getAssociatedTokenAddress(mintKey, source.publicKey)
      const sourceAccount = await getAccount(connection, sourceAta)
      if (sourceAccount.amount < DEVNET_SCUPH_AMOUNT) throw Error('Devnet $SCUPH fixture wallet needs a refill')
      const tx = new Transaction().add(createTransferCheckedInstruction(
        sourceAta, mintKey, destination, source.publicKey, DEVNET_SCUPH_AMOUNT, DEVNET_SCUPH_DECIMALS,
      ))
      const signature = await connection.sendTransaction(tx, [source])
      await connection.confirmTransaction(signature, 'confirmed')
      return signature
    },
  }
}

export async function readScuphBalance({ rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', mint, owner }) {
  const connection = new Connection(rpcUrl, 'confirmed')
  const ata = await getAssociatedTokenAddress(new PublicKey(mint), new PublicKey(owner))
  try { return (await getAccount(connection, ata)).amount } catch { return 0n }
}
