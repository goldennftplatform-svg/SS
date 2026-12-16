// GitHub Pages only. Recover the sealed release before publishing a test page.
import { cp, copyFile, writeFile } from 'node:fs/promises'
import { readSepolia } from './read-sepolia.mjs'

const game=await readSepolia(process.env.SEPOLIA_READ_RPC)
const output=new URL('../../dist/forever/',import.meta.url)
await cp(new URL('./pages/',import.meta.url),output,{recursive:true})
await copyFile(new URL('../../src/game/companionVoice.js',import.meta.url),new URL('voice.js',output))
await writeFile(new URL('release.bin',output),game)
