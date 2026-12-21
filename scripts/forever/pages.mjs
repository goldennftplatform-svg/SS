// Both game URLs start the same verified cartridge. Keep the original archive.
import { cp, copyFile, writeFile } from 'node:fs/promises'
import { readSepolia, special } from './read-sepolia.mjs'
import { writeLauncher } from './launcher.mjs'

const game=await readSepolia(process.env.SEPOLIA_READ_RPC)
const output=new URL('../../dist/forever/',import.meta.url)
await cp(new URL('./pages/',import.meta.url),output,{recursive:true})
await copyFile(new URL('../../src/game/companionVoice.js',import.meta.url),new URL('voice.js',output))
await writeFile(new URL('release.bin',output),game)

const snapshot=await readSepolia(process.env.SEPOLIA_READ_RPC,special)
const destination=new URL('../../dist/onchain/',import.meta.url)
await writeLauncher(special,snapshot,destination)
for (const name of ['index.html','sw.js']) {
  await copyFile(new URL(name,destination),new URL('../'+name,destination))
}
// Preserve the old download URL for independent byte comparisons.
await writeFile(new URL('release.bin',destination),snapshot)

// Back-compat: old /special/ URL redirects to /onchain/.
const specialDest=new URL('../../dist/special/',import.meta.url)
await cp(new URL('./special/',import.meta.url),specialDest,{recursive:true})
