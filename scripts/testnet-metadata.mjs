import { mkdir, writeFile } from 'node:fs/promises'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { petFor, SUPPLY } from '../src/data/petCollection.js'

// Serve rehearsal metadata separately from the offline game and its cache.
const dir = new URL('../dist/testnet/companions/', import.meta.url)
await mkdir(dir, { recursive: true })
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { default: Portrait } = await vite.ssrLoadModule('/src/components/PetPortrait.jsx')
  for (let tokenId = 1; tokenId <= SUPPLY; tokenId++) {
    const pet = petFor(tokenId)
    const svg = renderToStaticMarkup(React.createElement(Portrait, { pet }))
    const metadata = {
      name: `#${tokenId} ${pet.name} (Testnet)`,
      description: 'Olympus Companions rehearsal collectible. No payment was taken.',
      image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
      attributes: pet.traits.map(({ label, value }) => ({ trait_type: label, value })),
    }
    await writeFile(new URL(`${tokenId}.json`, dir), JSON.stringify(metadata))
  }
} finally {
  await vite.close()
}
