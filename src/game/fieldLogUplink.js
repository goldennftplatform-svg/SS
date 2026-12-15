// Public, keyless hosted fallback for purely static hosts (GitHub Pages).
// Netlify builds set VITE_LORE_API_URL and use the same-origin function
// instead. Both paths only ever hand the model the sealed canon.
//
// Two anonymous lanes are used, in order:
//   1. OVHcloud AI Endpoints — fast, CORS-enabled, but a small per-IP and
//      per-model allowance, so we rotate across several open models.
//   2. AI Horde's OpenAI-compatible front — slower and queue-based, but it is
//      a volunteer network designed for anonymous use, so it catches the case
//      where every OVH model is rate-limited at once.
import { replyBudget } from './fieldLogPrompt.js'
const PUBLIC_BASE = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1'
const PUBLIC_MODELS = [
  'DeepSeek-V4.1-Flash-1017',
  'Meta-Llama-3_3-70B-Instruct',
  'Mistral-Small-3.2-24B-Instruct-2506',
  'gpt-oss-120b',
  'gpt-oss-20b',
]

const HORDE_BASE = 'https://oai.aihorde.net/v1'
const HORDE_MODELS = [
  'koboldcpp/gemma-4-12B-it',
  'koboldcpp/L3-8B-Stheno-v3.2',
  'koboldcpp/Qwen3-1.7B',
]

export { PUBLIC_BASE, PUBLIC_MODELS, HORDE_BASE, HORDE_MODELS }

const HOSTED_HINT = 'The hosted trailhead is busy, so this answer came from the sealed canon on your device.'

export function publicBusyMessage() {
  return HOSTED_HINT
}

async function hasModel(base, models, signal) {
  try {
    const response = await fetch(`${base}/models`, { cache: 'no-store', signal })
    if (!response.ok) return false
    const list = await response.json().catch(() => null)
    const ids = Array.isArray(list?.data) ? list.data.map(model => model?.id) : []
    return ids.some(id => models.includes(id))
  } catch {
    return false
  }
}

export async function checkPublicUplink(signal) {
  if (await hasModel(PUBLIC_BASE, PUBLIC_MODELS, signal)) return true
  if (signal?.aborted) return false
  return hasModel(HORDE_BASE, HORDE_MODELS, signal)
}

async function streamModel(model, messages, onDelta, signal) {
  const response = await fetch(`${PUBLIC_BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.6,
      max_tokens: replyBudget(messages.at(-1).content),
      messages,
    }),
    signal,
  })
  if (!response.ok || !response.body) return { answer: '', accepted: false }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let answer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let newline
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        const packet = JSON.parse(data)
        const delta = packet.choices?.[0]?.delta?.content
        if (delta) {
          answer += delta
          onDelta(delta)
        }
      } catch {
        // Ignore keep-alives and partial frames.
      }
    }
  }
  return { answer, accepted: true }
}

async function readModel(base, model, messages, signal) {
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      max_tokens: replyBudget(messages.at(-1).content),
      messages,
    }),
    signal,
  })
  if (!response.ok) return ''
  const data = await response.json().catch(() => null)
  return String(data?.choices?.[0]?.message?.content || '').trim()
}

function reveal(answer, onDelta, signal) {
  const words = answer.split(/(\s+)/)
  return new Promise(resolve => {
    let index = 0
    const step = () => {
      if (signal?.aborted) return resolve()
      if (index >= words.length) return resolve()
      let chunk = ''
      let pieces = 0
      while (index < words.length && pieces < 7) {
        chunk += words[index]
        if (/\S/.test(words[index])) pieces += 1
        index += 1
      }
      onDelta(chunk)
      window.setTimeout(step, 26)
    }
    step()
  })
}

function aborted(signal) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

export async function streamPublicReply(messages, onDelta, signal) {
  // OVH first: usually one or two seconds. Each model has an independent free
  // allowance, so a 429 on one still leaves the rest available.
  let emptyModel = ''
  for (const model of PUBLIC_MODELS) {
    aborted(signal)
    let answer = ''
    let accepted = false
    try {
      const result = await streamModel(model, messages, onDelta, signal)
      answer = result.answer
      accepted = result.accepted
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      continue
    }
    if (answer.trim()) return answer
    if (accepted && !emptyModel) emptyModel = model
  }

  // Some open hosts answer reasoning-only for small token budgets. Retry the
  // one model that accepted the request with a plain completion.
  if (emptyModel) {
    try {
      aborted(signal)
      const answer = await readModel(PUBLIC_BASE, emptyModel, messages, signal)
      if (answer) {
        await reveal(answer, onDelta, signal)
        return answer
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error
    }
  }

  // Last lane: AI Horde. Queue-based and slower, but keyless and intended for
  // anonymous traffic.
  for (const model of HORDE_MODELS) {
    aborted(signal)
    try {
      const answer = await readModel(HORDE_BASE, model, messages, signal)
      if (answer) {
        await reveal(answer, onDelta, signal)
        return answer
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error
    }
  }

  throw new Error(publicBusyMessage())
}
