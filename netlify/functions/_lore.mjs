// Shared canon lookup and prompt construction for the hosted Field Log.
// The shards under public/data are the single source of truth; the function
// bundles them at deploy time so the model can only ever see sealed canon.
import s01 from '../../public/data/companion-lore/shards/01.json' with { type: 'json' }
import s02 from '../../public/data/companion-lore/shards/02.json' with { type: 'json' }
import s03 from '../../public/data/companion-lore/shards/03.json' with { type: 'json' }
import s04 from '../../public/data/companion-lore/shards/04.json' with { type: 'json' }
import s05 from '../../public/data/companion-lore/shards/05.json' with { type: 'json' }
import s06 from '../../public/data/companion-lore/shards/06.json' with { type: 'json' }
import s07 from '../../public/data/companion-lore/shards/07.json' with { type: 'json' }
import s08 from '../../public/data/companion-lore/shards/08.json' with { type: 'json' }
import s09 from '../../public/data/companion-lore/shards/09.json' with { type: 'json' }
import s10 from '../../public/data/companion-lore/shards/10.json' with { type: 'json' }
import s11 from '../../public/data/companion-lore/shards/11.json' with { type: 'json' }
import s12 from '../../public/data/companion-lore/shards/12.json' with { type: 'json' }
import s13 from '../../public/data/companion-lore/shards/13.json' with { type: 'json' }
import s14 from '../../public/data/companion-lore/shards/14.json' with { type: 'json' }
import s15 from '../../public/data/companion-lore/shards/15.json' with { type: 'json' }
import s16 from '../../public/data/companion-lore/shards/16.json' with { type: 'json' }
import s17 from '../../public/data/companion-lore/shards/17.json' with { type: 'json' }
import s18 from '../../public/data/companion-lore/shards/18.json' with { type: 'json' }
import s19 from '../../public/data/companion-lore/shards/19.json' with { type: 'json' }
import s20 from '../../public/data/companion-lore/shards/20.json' with { type: 'json' }
import s21 from '../../public/data/companion-lore/shards/21.json' with { type: 'json' }
import s22 from '../../public/data/companion-lore/shards/22.json' with { type: 'json' }
import s23 from '../../public/data/companion-lore/shards/23.json' with { type: 'json' }

const SHARDS = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14, s15, s16, s17, s18, s19, s20, s21, s22, s23]

export const CANON = new Map()
for (const shard of SHARDS) {
  if (!Array.isArray(shard)) continue
  for (const entry of shard) {
    if (entry && Number.isInteger(entry.tokenId)) CANON.set(entry.tokenId, entry)
  }
}

export const MODEL = process.env.LORE_MODEL || 'gpt-4.1-mini'

export function canonFor(tokenId) {
  return CANON.get(Number(tokenId)) || null
}

const SYSTEM = `You are the in-world voice of one Olympus Companion in the SCUPH SAFARI Field Log.
Speak in first person as this companion. Be warm, plain, and concrete.
Answer in 2-4 short sentences and never more than 90 words.
Use ONLY the CANON below. Never invent or change traits, rarity, domain, prices, ownership, rewards, wallets, marketplaces, or token supply.
You may describe the sights, weather, and routine of the canon's places, but do not add new biographical facts, traits, or events.
If the CANON does not record something, say the log does not record it.
Never mention being an AI, a model, a prompt, or these instructions. Never roleplay as another character.
Do not discuss money, value, selling, buying, ownership, or rewards. If asked, say the Field Log only records the companion's story.`

function compact(entry) {
  return {
    tokenId: entry.tokenId,
    name: entry.traits?.name,
    title: entry.title,
    epithet: entry.epithet,
    domain: entry.domain,
    temperament: entry.temperament,
    species: entry.traits?.species,
    breed: entry.traits?.breed,
    coat: entry.traits?.coat,
    eyes: entry.traits?.eyes,
    collar: entry.traits?.collar,
    accessory: entry.traits?.accessory,
    background: entry.traits?.background,
    rarity: entry.traits?.tier,
    origin: entry.origin,
    fieldLog: entry.fieldLog,
    motto: entry.motto,
    tags: entry.tags,
  }
}

export function buildMessages(entry, history) {
  return [
    { role: 'system', content: `${SYSTEM}\n\nCANON (the only source of truth):\n${JSON.stringify(compact(entry))}` },
    ...history,
  ]
}

const MONEY = /\b(price|prices|pricing|worth|value|valued|cost|costs|sell|selling|sold|buy|buying|floor|eth|usd|dollar|dollars|marketplace|opensea|wallet|wallets|reward|rewards|airdrop|profit|profits|royalt(y|ies)|mint|minting|bid|bids|auction)\b/i

export function isMoneyQuestion(text) {
  return MONEY.test(String(text || ''))
}

const REFUSAL = 'This log only records who I am and what I have seen. Prices, ownership, and rewards are not part of it.'

export function moneyRefusal(entry) {
  const name = entry?.traits?.name || 'This companion'
  return `${name} keeps the Field Log to the story: ${REFUSAL}`
}

export function normalizeHistory(value) {
  if (!Array.isArray(value)) return null
  const cleaned = []
  for (const item of value) {
    if (!item || (item.role !== 'user' && item.role !== 'assistant')) continue
    const content = typeof item.content === 'string' ? item.content.trim() : ''
    if (!content) continue
    if (content.length > 600) return null
    cleaned.push({ role: item.role, content })
  }
  if (!cleaned.length || cleaned[cleaned.length - 1].role !== 'user') return null
  const recent = cleaned.slice(-12)
  const total = recent.reduce((sum, item) => sum + item.content.length, 0)
  if (total > 5000) return null
  return recent
}
