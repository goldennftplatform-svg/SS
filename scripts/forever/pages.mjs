// GitHub Pages only. Recover the sealed release before publishing a test page.
import { cp, writeFile } from 'node:fs/promises'
import { readSepolia } from './read-sepolia.mjs'

const game=await readSepolia(process.env.SEPOLIA_READ_RPC)
const output=new URL('../../dist/forever/',import.meta.url)
await cp(new URL('./pages/',import.meta.url),output,{recursive:true})
await writeFile(new URL('release.bin',output),game)
