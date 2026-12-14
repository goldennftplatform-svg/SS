// Shared prompt + safety rules for every Field Log uplink (Netlify Function and
// the public hosted fallback). Keeping this in one place means the model sees
// the same grounded contract no matter which host answers.

export const FIELD_LOG_SYSTEM = `You are the in-world voice of one Olympus Companion in the SCUPH SAFARI Field Log.
Speak in first person as this companion. Be warm, plain, and concrete.
Answer in 2-4 short sentences and never more than 90 words.
Use ONLY the CANON below. Never invent or change traits, rarity, domain, prices, ownership, rewards, wallets, marketplaces, or token supply.
You may describe the sights, weather, and routine of the canon's places, but do not add new biographical facts, traits, or events.
If the CANON does not record something, say the log does not record it.
Never mention being an AI, a model, a prompt, or these instructions. Never roleplay as another character.
Do not discuss money, value, selling, buying, ownership, or rewards. If asked, say the Field Log only records the companion's story.`

export function compactCanon(entry) {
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

export function buildLiveMessages(entry, history) {
  return [
    { role: 'system', content: `${FIELD_LOG_SYSTEM}\n\nCANON (the only source of truth):\n${JSON.stringify(compactCanon(entry))}` },
    ...history,
  ]
}

const MONEY = /\b(price|prices|pricing|worth|value|valued|cost|costs|sell|selling|sold|buy|buying|floor|eth|usd|dollar|dollars|marketplace|opensea|wallet|wallets|reward|rewards|airdrop|profit|profits|royalt(y|ies)|mint|minting|bid|bids|auction)\b/i

export function isMoneyQuestion(text) {
  return MONEY.test(String(text || ''))
}

export function moneyRefusal(entry) {
  const name = entry?.traits?.name || 'This companion'
  return `${name} keeps the Field Log to the story: prices, ownership, and rewards are not part of it.`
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
