import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { petFor, SUPPLY, COLLECTION_NAME } from '../src/data/petCollection.js'

const output = process.env.MAINNET_METADATA_OUTPUT || 'dist/mainnet/companions'
const dir = new URL(`../${output.replace(/^\/+/, '')}/`, import.meta.url)
await mkdir(dir, { recursive: true })
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
const manifest = []
try {
  const { default: Portrait } = await vite.ssrLoadModule('/src/components/PetPortrait.jsx')
  for (let tokenId = 1; tokenId <= SUPPLY; tokenId++) {
    const pet = petFor(tokenId)
    const svg = renderToStaticMarkup(React.createElement(Portrait, { pet }))
    const image = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    const metadata = {
      name: `#${tokenId} ${pet.name}`,
       description: `${COLLECTION_NAME} — ${pet.lore.line} An Olympus companion from the SCŪPH SAFARI universe.`,
      image,
      attributes: pet.traits.map(({ label, value }) => ({ trait_type: label, value })),
    }
    const bytes = Buffer.from(JSON.stringify(metadata))
    await writeFile(new URL(`${tokenId}.json`, dir), bytes)
    manifest.push({ tokenId, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
} finally {
  await vite.close()
}
const manifestBytes = Buffer.from(JSON.stringify({
  collection: COLLECTION_NAME, supply: SUPPLY, files: manifest,
}, null, 2))
await writeFile(new URL('manifest.json', dir), manifestBytes)
console.log(JSON.stringify({
  output, supply: SUPPLY, manifestSha256: createHash('sha256').update(manifestBytes).digest('hex'),
}, null, 2))
