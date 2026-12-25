// Build the dedicated testnet site, never the production game's dist/.
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { readSepolia } from './read-sepolia.mjs'

const html=await readSepolia(process.env.SEPOLIA_READ_RPC)
const output=new URL('./dist/',import.meta.url)
await mkdir(output,{recursive:true})
await writeFile(new URL('index.html',output),html)
await copyFile(new URL('./sw.js',import.meta.url),new URL('sw.js',output))
await writeFile(new URL('_redirects',output),'/forever/ / 302\n')
await writeFile(new URL('_headers',output),`/*
  X-Robots-Tag: noindex
  X-Content-Type-Options: nosniff
  Content-Security-Policy: frame-ancestors 'none'
  Cache-Control: public, max-age=0, must-revalidate
`)
console.log('Verified Sepolia site ready in scripts/forever/dist/')
