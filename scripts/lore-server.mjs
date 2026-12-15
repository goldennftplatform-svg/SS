// Local Field Log uplink. Ollama stays on this machine; the browser only talks
// to this small proxy so no model file, API key, or CORS tweak is needed.
//
//   npm run lore:server        (defaults to 127.0.0.1:5175)
//
// The site works without it: canon viewing is static, and chat falls back to a
// clear "uplink offline" state instead of silently doing nothing.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buildLiveMessages, normalizeHistory, replyBudget, isMoneyQuestion, moneyRefusal } from '../src/game/fieldLogPrompt.js'

const PORT = Number(process.env.LORE_PORT || 5175)
const HOST = process.env.LORE_HOST || '127.0.0.1'
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat'
const MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b-instruct'
const ROOT = process.cwd()
const CANON = join(ROOT, 'public', 'data', 'companion-lore', 'shards')
const SHARD_SIZE = 100
const REQUEST_TIMEOUT_MS = 60_000

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  ...String(process.env.LORE_ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
])

function cors(req, res) {
  const origin = req.headers.origin
  if (origin && ALLOWED_ORIGINS.has(origin)) res.setHeader('access-control-allow-origin', origin)
  res.setHeader('access-control-allow-headers', 'content-type')
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
}

function json(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

async function loadCanon(tokenId) {
  const id = Math.max(1, Math.min(2222, Math.trunc(Number(tokenId) || 1)))
  const shard = Math.floor((id - 1) / SHARD_SIZE) + 1
  const file = join(CANON, `${String(shard).padStart(2, '0')}.json`)
  const list = JSON.parse(await readFile(file, 'utf8'))
  const canon = list.find(entry => entry.tokenId === id)
  if (!canon) throw new Error('missing token')
  return canon
}

async function postChat(req, res, tokenId) {
  let canon
  try {
    canon = await loadCanon(tokenId)
  } catch {
    return json(res, 404, { error: 'unknown_companion' })
  }

  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > 16_000) return json(res, 413, { error: 'payload_too_large' })
  }
  let parsed
  try {
    parsed = JSON.parse(body || '{}')
  } catch {
    return json(res, 400, { error: 'invalid_json' })
  }
  const history = normalizeHistory(parsed?.messages)
  if (!history) return json(res, 400, { error: 'question_required' })
  const question=history.at(-1).content
  if(isMoneyQuestion(question)){
    res.writeHead(200,{'content-type':'application/x-ndjson'})
    return res.end(JSON.stringify({delta:moneyRefusal(canon)})+'\n')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  res.on('close', () => controller.abort())

  let upstream
  try {
    upstream = await fetch(OLLAMA, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        options: { temperature: 0.7, top_p: 0.9, num_ctx: 6144, num_predict: replyBudget(question), seed: canon.tokenId },
        messages: buildLiveMessages(canon,history,parsed.mastery),
      }),
    })
  } catch {
    clearTimeout(timer)
    return json(res, 503, { error: 'ollama_offline', detail: `Start Ollama, then run ${MODEL}.` })
  }

  if (!upstream.ok) {
    clearTimeout(timer)
    const detail = await upstream.text().catch(() => '')
    return json(res, 502, { error: 'ollama_error', status: upstream.status, detail: detail.slice(0, 400) })
  }

  res.writeHead(200, {
    'content-type': 'application/x-ndjson; charset=utf-8',
    'cache-control': 'no-store',
    'x-accel-buffering': 'no',
  })

  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for await (const chunk of upstream.body) {
      buffer += decoder.decode(chunk, { stream: true })
      let newline
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue
        let packet
        try {
          packet = JSON.parse(line)
        } catch {
          continue
        }
        if (packet.message?.content) res.write(`${JSON.stringify({ delta: packet.message.content })}\n`)
        if (packet.done) res.write(`${JSON.stringify({ done: true, model: packet.model || MODEL })}\n`)
      }
    }
  } catch {
    res.write(`${JSON.stringify({ error: 'stream_interrupted' })}\n`)
  } finally {
    clearTimeout(timer)
    res.end()
  }
}

const server = createServer(async (req, res) => {
  cors(req, res)
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'GET' && url.pathname === '/api/lore/health') {
    let ollama = false
    let models = []
    try {
      const info = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2500) })
      const payload = await info.json()
      models = (payload.models || []).map(model => model.name)
      ollama = true
    } catch {}
    return json(res, 200, { ok: true, ollama, model: MODEL, models })
  }

  const chat = url.pathname.match(/^\/api\/lore\/(\d{1,4})\/chat$/)
  if (req.method === 'POST' && chat) return postChat(req, res, chat[1])

  json(res, 404, { error: 'not_found' })
})

server.listen(PORT, HOST, () => {
  console.log(`Field Log uplink: http://${HOST}:${PORT}/api/lore/health · model ${MODEL}`)
})
