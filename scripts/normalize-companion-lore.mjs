// Repairs lore values that drifted outside the canonical schema, then rebuilds
// the manifest. Lore text is never rewritten; only the enum fields are snapped
// back to the approved vocabulary so the on-chain canon stays queryable.
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { COLLECTION_NAME, SUPPLY } from '../src/data/petCollection.js'

const root = process.cwd()
const out = join(root, 'artifacts', 'companion-lore')
const tokenDir = join(out, 'tokens')

export const DOMAINS = ['Gardens', 'Marble Steps', 'Starry Grove', 'Golden Acropolis', 'Moonlit Pond', 'Mythic Aura']
export const TEMPERAMENTS = ['curious', 'steadfast', 'mischievous', 'serene', 'bold', 'watchful', 'playful', 'regal']

const DOMAIN_FIXES = {
  'garden of olympus': 'Gardens',
  garden: 'Gardens',
  'garden of dreams': 'Gardens',
  'garden of olympus meadow': 'Gardens',
  'olympus meadow': 'Gardens',
  'olympus gardens': 'Gardens',
}

const TEMPERAMENT_FIXES = {
  stealthy: 'watchful',
  steady: 'steadfast',
  staunch: 'steadfast',
  stern: 'watchful',
  swift: 'bold',
  loyal: 'steadfast',
  calm: 'serene',
  gentle: 'serene',
  brave: 'bold',
  clever: 'mischievous',
  wise: 'watchful',
}

function snap(value, allowed, fixes, fallback) {
  if (allowed.includes(value)) return value
  const mapped = fixes[String(value || '').trim().toLowerCase()]
  if (mapped) return mapped
  const partial = allowed.find(item => String(value || '').toLowerCase().includes(item.toLowerCase()))
  return partial || fallback
}

const files = (await readdir(tokenDir)).filter(name => /^\d{4}\.json$/.test(name)).sort()
const manifest = []
let touched = 0

for (const file of files) {
  const path = join(tokenDir, file)
  const raw = await readFile(path, 'utf8')
  const lore = JSON.parse(raw)
  const domain = snap(lore.domain, DOMAINS, DOMAIN_FIXES, 'Gardens')
  const temperament = snap(lore.temperament, TEMPERAMENTS, TEMPERAMENT_FIXES, 'curious')
  if (domain !== lore.domain || temperament !== lore.temperament) {
    lore.domain = domain
    lore.temperament = temperament
    await writeFile(path, `${JSON.stringify(lore, null, 2)}\n`)
    touched++
  }
  const content = await readFile(path)
  manifest.push({ tokenId: Number(file.slice(0, 4)), sha256: createHash('sha256').update(content).digest('hex') })
}

const previous = JSON.parse(await readFile(join(out, 'manifest.json'), 'utf8'))
const manifestHash = createHash('sha256').update(JSON.stringify(manifest)).digest('hex')
await writeFile(join(out, 'manifest.json'), JSON.stringify({
  collection: COLLECTION_NAME,
  supply: SUPPLY,
  model: previous.model,
  tokenCount: manifest.length,
  manifestHash,
  tokens: manifest,
}, null, 2) + '\n')
console.log(`Normalized ${touched} lore files · manifest ${manifest.length}/${SUPPLY} · ${manifestHash}`)
