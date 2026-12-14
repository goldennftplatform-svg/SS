// Publishes the generated canon into public/data so the static site can show a
// Companion's Field Log without a server. Chat is layered on top separately and
// is always optional, so canon viewing never depends on Ollama being online.
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { COLLECTION_NAME, SUPPLY } from '../src/data/petCollection.js'

const root = process.cwd()
const source = join(root, 'artifacts', 'companion-lore')
const target = join(root, 'public', 'data', 'companion-lore')
const shardTarget = join(target, 'shards')
const SHARD_SIZE = 100

const PUBLIC_FIELDS = ['tokenId', 'title', 'epithet', 'domain', 'temperament', 'origin', 'fieldLog', 'motto', 'tags', 'model', 'traitHash', 'generatedAt']

await rm(target, { recursive: true, force: true })
await mkdir(shardTarget, { recursive: true })

const files = (await readdir(join(source, 'tokens'))).filter(name => /^\d{4}\.json$/.test(name)).sort()
const domains = {}
const species = {}
const tokens = []
const shards = {}

for (const file of files) {
  const lore = JSON.parse(await readFile(join(source, 'tokens', file), 'utf8'))
  const traits = lore.verifiedTraits || {}
  const entry = {
    tokenId: lore.tokenId,
    title: lore.title,
    epithet: lore.epithet,
    domain: lore.domain,
    temperament: lore.temperament,
    origin: lore.origin,
    fieldLog: lore.fieldLog,
    motto: lore.motto,
    tags: lore.tags,
    model: lore.model,
    traitHash: lore.traitHash,
    generatedAt: lore.generatedAt,
    traits: {
      name: traits.name,
      tier: traits.tier,
      species: traits.species,
      breed: traits.breed,
      coat: traits.coat,
      eyes: traits.eyes,
      collar: traits.collar,
      accessory: traits.accessory,
      background: traits.background,
    },
  }
  const shard = Math.floor((entry.tokenId - 1) / SHARD_SIZE) + 1
  if (!shards[shard]) shards[shard] = []
  shards[shard].push(entry)
  domains[entry.domain] = (domains[entry.domain] || 0) + 1
  species[traits.species] = (species[traits.species] || 0) + 1
  tokens.push({ tokenId: entry.tokenId, shard, sha256: createHash('sha256').update(JSON.stringify(entry)).digest('hex') })
}

for (const [shard, entries] of Object.entries(shards)) {
  await writeFile(join(shardTarget, `${String(shard).padStart(2, '0')}.json`), JSON.stringify(entries))
}

const manifestHash = createHash('sha256').update(JSON.stringify(tokens)).digest('hex')
await writeFile(join(target, 'manifest.json'), JSON.stringify({
  collection: COLLECTION_NAME,
  supply: SUPPLY,
  tokenCount: files.length,
  shardSize: SHARD_SIZE,
  shardCount: Object.keys(shards).length,
  manifestHash,
  domains,
  species,
  fields: PUBLIC_FIELDS,
}, null, 2) + '\n')

console.log(`Published ${files.length}/${SUPPLY} Field Logs in ${Object.keys(shards).length} shards · ${manifestHash}`)
