// GitHub Pages only. Recover the sealed release before publishing a test page.
import { cp, copyFile, writeFile } from 'node:fs/promises'
import { readSepolia, special } from './read-sepolia.mjs'

const game=await readSepolia(process.env.SEPOLIA_READ_RPC)
const output=new URL('../../dist/forever/',import.meta.url)
await cp(new URL('./pages/',import.meta.url),output,{recursive:true})
await copyFile(new URL('../../src/game/companionVoice.js',import.meta.url),new URL('voice.js',output))
await writeFile(new URL('release.bin',output),game)

const snapshot=await readSepolia(process.env.SEPOLIA_READ_RPC,special)
const destination=new URL('../../dist/onchain/',import.meta.url)
await cp(new URL('./onchain/',import.meta.url),destination,{recursive:true})
await writeFile(new URL('release.bin',destination),snapshot)

// Back-compat: old "special" URL redirects to the single On-chain Edition.
const specialDest=new URL('../../dist/special/',import.meta.url)
await cp(new URL('./special/',import.meta.url),specialDest,{recursive:true})
