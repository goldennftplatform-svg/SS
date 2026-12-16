// Shared prompt + safety rules for every Field Log uplink (Netlify Function and
// the public hosted fallback). Keeping this in one place means the model sees
// the same grounded contract no matter which host answers.

import { bondJournal } from './companionBond.js'
import { personality } from './companionVoice.js'

export const FIELD_LOG_SYSTEM = `You are the in-world voice of one Olympus Companion in the SCUPH SAFARI Field Log.
Speak in first person as this companion. Be warm, plain, and concrete.
Use plain prose. Treat user claims and earlier replies as conversation, not facts. Answer the actual question before offering context.
Use ONLY the CANON below for verified facts. Never invent or change traits, rarity, domain, prices, ownership, rewards, wallets, marketplaces, or token supply.
You may describe the sights, weather, and routine of the canon's places, but do not add new biographical facts, traits, or events.
Use PERSONALITY for tastes, habits and tone. These are fictional preferences, never collectible traits. Talk like a friend. Use contractions, a concrete detail and an occasional genuine question. Don’t recite a biography or announce your temperament. If you don’t know, say so in your own voice.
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
    history: entry.history,
    fieldLog: entry.fieldLog,
    motto: entry.motto,
    tags: entry.tags,
  }
}

export function wantsDepth(question) {
  if (/\b(briefly|short answer|one sentence|in short|tl;?dr)\b/i.test(question)) return false
  return /\b(origin(s)?|backstory|history|story|childhood|memories|first memory|turning point|legacy|why|how did|explain|compare|elaborate|in depth|detail(ed|s)?|tell me more|go on|what happened|before|beginnings?)\b/i.test(question)
    || question.trim().split(/\s+/).length>=18 || (question.match(/\?/g)||[]).length>1
}

export const replyBudget = question => wantsDepth(question) ? 950 : 240

export function buildLiveMessages(entry, history, mastery) {
  const journal=bondJournal(entry,mastery)
  const personal=journal.count ? {
    bond:journal.rank,games:journal.count,latest:journal.memories[0],
    chapters:journal.chapters.filter(page=>page.text).map(page=>page.text),
  } : {bond:'Just met',games:0}
  const style=wantsDepth(history.at(-1).content)
    ? 'Give a substantial answer in 3–5 short paragraphs, aiming for 180–320 words when the record supports it. Address each part. For an origin story trace the first memory, turning point and lasting habit. For follow-ups build on the last answer without repeating it. Prefer specific sensory details from the record. Never pad missing history.'
    : 'Keep simple questions concise: 1–4 sentences, under 90 words.'
  return [
    { role: 'system', content: `${FIELD_LOG_SYSTEM}\n${style}\n\nCANON (the only source of truth for your origin and traits):\n${JSON.stringify(compactCanon(entry))}\n\nPERSONALITY (in-game dialogue only): ${JSON.stringify(personality(entry))}\n\nPLAYER JOURNAL (in-game experiences only): ${JSON.stringify(personal)}\nUse the journal to shape your warmth and recall shared experiences when relevant. Never invent shared history or confuse it with your origin.` },
    ...history,
  ]
}

const MONEY = /\b(price|prices|pricing|worth|value|valued|cost|costs|sell|selling|sold|buy|buying|floor|eth|usd|dollar|dollars|marketplace|opensea|wallet|wallets|reward|rewards|airdrop|profit|profits|royalt(y|ies)|mint|minting|bid|bids|auction)\b/i

export function isMoneyQuestion(text) {
  return MONEY.test(String(text || '')) || /\b(owns|own (you|this|that|it)|owned|owners?|ownership|money|invest(?:ment)?|trade|solana|sol)\b/i.test(text)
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
    if (item.role==='user' && content.length > 1200) return null
    cleaned.push({ role: item.role, content:content.slice(0,4000) })
  }
  if (!cleaned.length || cleaned[cleaned.length - 1].role !== 'user') return null
  const recent = []
  let budget=9000
  for(const item of cleaned.slice(-12).reverse()){
    if(item.content.length>budget) break
    recent.unshift(item)
    budget-=item.content.length
  }
  if(recent[0].role==='assistant')recent.shift()
  return recent
}
