import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { petFor, SUPPLY, COLLECTION_NAME } from '../src/data/petCollection.js'

const root = process.cwd()
const out = join(root, 'artifacts', 'companion-lore')
const tokenDir = join(out, 'tokens')
const model = process.env.OLLAMA_MODEL || 'qwen2.5:7b-instruct'
const limit = Number(process.argv.find(arg => arg.startsWith('--limit='))?.split('=')[1] || SUPPLY)
const start = Number(process.argv.find(arg => arg.startsWith('--start='))?.split('=')[1] || 1)
const ollama = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat'

await mkdir(tokenDir, { recursive: true })

function traitCard(pet) {
  return {
    tokenId: pet.id,
    name: pet.name,
    tier: pet.tier.name,
    points: pet.points,
    species: pet.species.name,
    breed: pet.breed.name,
    coat: pet.coat.name,
    eyes: pet.eyes.name,
    collar: pet.collar.name,
    accessory: pet.accessory.name,
    background: pet.background.name,
    existingMemeCanon: pet.lore,
  }
}

const schema = {
  title: 'short 2-5 word title',
  epithet: 'short Olympus-style epithet',
  domain: 'one of Gardens, Marble Steps, Starry Grove, Golden Acropolis, Moonlit Pond, Mythic Aura',
  temperament: 'one of curious, steadfast, mischievous, serene, bold, watchful, playful, regal',
  origin: '2 sentence origin story, 35 words maximum',
  fieldLog: '2 sentence collectible field log, 45 words maximum',
  motto: 'short memorable motto, 10 words maximum',
  tags: 'array of exactly 3 lowercase tags',
}

function cleanJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] || text
  const first = fenced.indexOf('{')
  const last = fenced.lastIndexOf('}')
  if (first < 0 || last <= first) throw new Error('Ollama returned no JSON object')
  return JSON.parse(fenced.slice(first, last + 1))
}

function validate(lore, pet) {
  const required = ['title', 'epithet', 'domain', 'temperament', 'origin', 'fieldLog', 'motto', 'tags']
  for (const key of required) if (!lore[key]) throw new Error(`Missing lore field: ${key}`)
  if (!Array.isArray(lore.tags) || lore.tags.length !== 3) throw new Error('tags must contain exactly 3 items')
  return {
    ...lore,
    tokenId: pet.id,
    collection: COLLECTION_NAME,
    verifiedTraits: traitCard(pet),
    traitHash: createHash('sha256').update(JSON.stringify(traitCard(pet))).digest('hex'),
    model,
    generatedAt: new Date().toISOString(),
  }
}

async function generate(pet) {
  const card = traitCard(pet)
  const response = await fetch(ollama, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      options: { temperature: 0.65, seed: pet.id },
      messages: [
        {
          role: 'system',
          content: `You are the canon archivist for ${COLLECTION_NAME}. Write premium retro-mythic game lore.
Only use the verified traits in the supplied card. Never invent a trait, rarity, wallet, price, ownership claim, real-world fact, or gameplay reward.
Return only valid JSON matching this schema: ${JSON.stringify(schema)}.
The existing meme canon is a reference tone, not a replacement for the verified traits.`,
        },
        { role: 'user', content: JSON.stringify(card) },
      ],
    }),
  })
  if (!response.ok) throw new Error(`Ollama HTTP ${response.status}: ${await response.text()}`)
  const payload = await response.json()
  return validate(cleanJson(payload.message?.content || ''), pet)
}

const end = Math.min(SUPPLY, start + limit - 1)
const completed = []
for (let id = start; id <= end; id++) {
  const pet = petFor(id)
  const file = join(tokenDir, `${String(id).padStart(4, '0')}.json`)
  try {
    const existing = JSON.parse(await readFile(file, 'utf8'))
    completed.push(existing)
    console.log(`skip #${id} (already generated)`)
    continue
  } catch {}
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const lore = await generate(pet)
      await writeFile(file, `${JSON.stringify(lore, null, 2)}\n`)
      completed.push(lore)
      console.log(`generated #${id} ${lore.title}`)
      lastError = null
      break
    } catch (error) {
      lastError = error
      console.warn(`retry #${id} (${attempt}/3): ${error.message}`)
    }
  }
  if (lastError) throw lastError
}

const files = (await readdir(tokenDir)).filter(name => /^\d{4}\.json$/.test(name)).sort()
const manifest = []
for (const file of files) {
  const content = await readFile(join(tokenDir, file))
  manifest.push({ tokenId: Number(file.slice(0, 4)), sha256: createHash('sha256').update(content).digest('hex') })
}
const manifestHash = createHash('sha256').update(JSON.stringify(manifest)).digest('hex')
await writeFile(join(out, 'manifest.json'), JSON.stringify({
  collection: COLLECTION_NAME,
  supply: SUPPLY,
  model,
  tokenCount: manifest.length,
  manifestHash,
  tokens: manifest,
}, null, 2) + '\n')
console.log(`Lore manifest: ${manifest.length}/${SUPPLY} tokens · ${manifestHash}`)
