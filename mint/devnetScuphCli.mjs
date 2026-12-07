import { readFile, writeFile } from 'node:fs/promises'
import { Keypair } from '@solana/web3.js'
import { createScuphFixture, DEVNET_SCUPH_AMOUNT } from './devnetScuph.mjs'
import { Connection, PublicKey } from '@solana/web3.js'
import { mintTo, getAssociatedTokenAddress, getAccount } from '@solana/spl-token'

const key = process.env.DEVNET_SCUPH_SOURCE_KEY
if (!key) throw Error('Set DEVNET_SCUPH_SOURCE_KEY to a funded devnet keypair JSON array')
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(key)))
const configPath = process.env.DEVNET_SCUPH_CONFIG || 'devnet-scuph.json'
if (process.argv[2] === 'topup') {
  const result = JSON.parse(await readFile(configPath, 'utf8'))
  const amount = BigInt(process.env.DEVNET_SCUPH_TOPUP || '0')
  if (amount <= 0n || amount > 1_000_000_000n) throw Error('DEVNET_SCUPH_TOPUP must be 1..1,000,000,000 whole test tokens')
  const connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', 'confirmed')
  const ata = await getAssociatedTokenAddress(new PublicKey(result.mint), payer.publicKey)
  const before = await getAccount(connection, ata)
  const signature = await mintTo(connection, payer, new PublicKey(result.mint), ata, payer, amount * 10n ** 6n)
  await connection.confirmTransaction(signature, 'confirmed')
  const after = await getAccount(connection, ata)
  console.log({ signature, wallet: payer.publicKey.toBase58(), before: before.amount.toString(), after: after.amount.toString() })
} else {
  const result = await createScuphFixture({ payer })
  await writeFile(configPath, JSON.stringify(result, null, 2))
  console.log(result)
  console.log(`Minted ${Number(DEVNET_SCUPH_AMOUNT) / 1e6} test $SCUPH to source token account ${result.sourceTokenAccount}`)
}
