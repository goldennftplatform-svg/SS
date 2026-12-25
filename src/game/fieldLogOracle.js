// The runtime Field Log voice. A public static site cannot reach a home Ollama
// server, so answers are composed on the device from the sealed canon instead.
// Fictional preferences are separate from verified collectible traits.

import { isMoneyQuestion, wantsDepth } from './fieldLogPrompt.js'
import { personalReply, personality } from './companionVoice.js'

const INTENTS = [
  {
    id: 'identity',
    words: ['who are you', 'your name', 'what are you', 'introduce', 'hello', 'hi ', 'hey', 'greetings', 'good morning', 'good evening'],
  },
  {
    id: 'origin',
    words: ['origin', 'story', 'where did you come from', 'born', 'history', 'past', 'before', 'how did you', 'beginning'],
  },
  {
    id: 'motto',
    words: ['motto', 'saying', 'words mean', 'what does it mean', 'your rule', 'believe'],
  },
  {
    id: 'day',
    words: ['today', 'find', 'found', 'seen', 'doing', 'your day', 'patrol today', 'trail'],
  },
  {
    id: 'domain',
    words: ['domain', 'where do you live', 'home', 'patrol', 'route', 'territory', 'place', 'weather', 'what is it like'],
  },
  {
    id: 'pack',
    words: ['pack', 'friend', 'trust', 'rival', 'companion', 'who else', 'together', 'team'],
  },
  {
    id: 'appearance',
    words: ['look', 'coat', 'eyes', 'collar', 'accessory', 'wear', 'fur', 'color', 'colour', 'tail', 'crown', 'collar'],
  },
]

const MONEY_LINES = [
  'The Field Log only records the trail and its keeper. Prices, ownership, and markets are not mine to speak on.',
  'I keep a trail log, not a ledger. What a Companion costs or who holds it is a matter for the keepers, not for me.',
]

function hash(text) {
  let value = 2166136261
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

function pick(list, seed) {
  return list[seed % list.length]
}

export function oracleIntent(question) {
  if(isMoneyQuestion(question))return 'money'
  const text = ` ${String(question || '').toLowerCase()} `
  for (const intent of INTENTS) {
    if (intent.words.some(word => text.includes(` ${word}`) || text.includes(`${word} `))) return intent.id
  }
  return 'open'
}

function clean(text) {
  return String(text || '').trim().replace(/\s+/g, ' ')
}

function traitsLine(canon) {
  const t = canon.traits || {}
  const parts = []
  if (t.coat) parts.push(`${t.coat.toLowerCase()} coat`)
  if (t.eyes) parts.push(`${t.eyes.toLowerCase()} eyes`)
  if (t.collar && t.collar !== 'None') parts.push(`a ${t.collar.toLowerCase()} collar`)
  if (t.accessory && t.accessory !== 'None') parts.push(`and ${t.accessory.toLowerCase()}`)
  return parts.join(', ')
}

export function oracleReply(canon, question, turn = 0) {
  if (!canon) return 'The trailhead is quiet. No sealed canon is loaded for this Companion yet.'
  const name = canon.traits?.name || canon.title
  const seed = hash(`${canon.tokenId}:${oracleIntent(question)}:${turn}`)
  const intent = oracleIntent(question)
  const traits = traitsLine(canon)
  const origin = clean(canon.origin)
  const entry = clean(canon.fieldLog)
  const motto = clean(canon.motto)
  const domain = clean(canon.domain)
  const mood = clean(canon.temperament)

  if (intent==='money') return pick(MONEY_LINES, seed)
  const personal=personalReply(canon,question)
  if(personal)return personal
  if (canon.history?.length && wantsDepth(question)) {
    if (/\b(first memory|earliest memory)\b/i.test(question) && !/and|whole|full/i.test(question)) return canon.history[0]
    if (intent==='origin' || /\b(backstory|memories|legacy|turning point|tell me more|go on|what happened|beginnings?)\b/i.test(question)) return canon.history.join('\n\n')
    return [origin,canon.history[2],entry,`“${motto}”`].join('\n\n')
  }

  if (intent === 'identity') {
    return pick([
      `I am ${name}, ${canon.title} of the ${domain}. ${origin}`,
      `They call me ${name} — ${canon.epithet || canon.title} — and I keep my rounds in the ${domain}. ${motto ? `My rule is simple: ${motto}` : entry}`,
    ], seed)
  }

  if (intent === 'origin') {
    return pick([
      `${origin} ${entry}`,
      `${origin} That is how I came to the ${domain}, and why I still walk it.`,
    ], seed)
  }

  if (intent === 'motto') {
    if (!motto) return `${entry} I keep no motto beyond that.`
    return pick([
      `"${motto}" — that is the rule I carry. In the ${domain}, a ${mood} Companion needs little else.`,
      `It means I keep one promise at a time. "${motto}" is how the ${domain} taught me to hold it.`,
    ], seed)
  }

  if (intent === 'domain') {
    return pick([
      `The ${domain} is my ground. ${entry}`,
      `I walk the ${domain} at my own pace — ${mood} by nature, and never far from the trail. ${entry}`,
    ], seed)
  }

  if (intent === 'pack') {
    return pick([
      `The pack is every Companion who shares the ${domain} trail. I keep to my own pace and trust the ones who walk it quietly.`,
      `I travel best beside the ones who read the trail the way I do. The rest of the pack knows where to find me in the ${domain}.`,
    ], seed)
  }

  if (intent === 'appearance') {
    return traits
      ? `You would know me by my ${traits}, the mark of a ${canon.traits?.breed || 'Companion'} of the ${domain}. ${motto ? `And by the rule I keep: ${motto}` : ''}`
      : `${entry} My ${mood} manner is the clearest sign of me on the trail.`
  }

  if (intent === 'day') {
    return pick([
      `${entry} That is what today's log holds.`,
      `The trail gave me little to report, so I kept to the ${domain} and watched. ${entry}`,
    ], seed)
  }

  const p = personality(canon)
  return pick([
    `Hmm, I got distracted by a butterfly. Say that another way?`,
    `I’m still thinking about ${p.food}, so I missed that. What did you mean?`,
    `Ooh, mystery question! ${p.company}`,
    `You’ve got my ears perked. Try asking me another way?`,
  ],seed)
}

export function oracleSuggestions(canon) {
  if (!canon) return []
  return [
    'What’s your favorite food?',
    'What do you do for fun?',
    'Tell me a joke!',
    'What did you find on patrol today?',
    `What is it like in the ${canon.domain}?`,
    'Tell me your origin story. What changed you?',
    'Do you have a secret?',
  ]
}
