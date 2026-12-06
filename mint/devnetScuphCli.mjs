import { readFile, writeFile } from 'node:fs/promises'
import { Keypair } from '@solana/web3.js'
import { createScuphFixture, DEVNET_SCUPH_AMOUNT } from './devnetScuph.mjs'

const key = process.env.DEVNET_SCUPH_SOURCE_KEY
if (!key) throw Error('Set DEVNET_SCUPH_SOURCE_KEY to a funded devnet keypair JSON array')
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(key)))
const result = await createScuphFixture({ payer })
await writeFile(process.env.DEVNET_SCUPH_CONFIG || 'devnet-scuph.json', JSON.stringify(result, null, 2))
console.log(result)
console.log(`Minted ${Number(DEVNET_SCUPH_AMOUNT) / 1e6} test $SCUPH to ${result.treasuryTokenAccount}`)
