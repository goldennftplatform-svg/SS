import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { SUPPLY, COLLECTION_NAME } from '../src/data/petCollection.js'
import { companionMetadata } from './companion-media.mjs'

const output = process.env.MAINNET_METADATA_OUTPUT || 'dist/mainnet/companions'
await mkdir(output,{recursive:true})
const hash = data=>createHash('sha256').update(data).digest('hex')
const files=[], images=new Set()
for(let tokenId=1;tokenId<=SUPPLY;tokenId++){
  const metadata=companionMetadata(tokenId)
  const bytes=Buffer.from(JSON.stringify(metadata))
  assert.ok(bytes.length<=24575,`Oversize metadata #${tokenId}`)
  const imageHash=hash(metadata.image)
  assert.ok(!images.has(imageHash),`Duplicate GIF #${tokenId}`)
  images.add(imageHash)
  await writeFile(resolve(output,`${tokenId}.json`),bytes)
  files.push({tokenId,sha256:hash(bytes),bytes:bytes.length})
}
const manifest=JSON.stringify({collection:COLLECTION_NAME,supply:SUPPLY,files},null,2)
await writeFile(resolve(output,'manifest.json'),manifest)
console.log({output,uniqueAnimations:images.size,maxBytes:Math.max(...files.map(f=>f.bytes)),manifestSha256:hash(manifest)})
