import { buildMessages, canonFor, isMoneyQuestion, MODEL, moneyRefusal, normalizeHistory } from './_lore.mjs'
import { replyBudget } from '../../src/game/fieldLogPrompt.js'

const MINUTE_MS = 60_000
const MINUTE_LIMIT = 12
const HOUR_MS = 3_600_000
const HOUR_LIMIT = 60
const buckets = new Map()

function allowedOrigins() {
  return String(process.env.LORE_ALLOWED_ORIGINS || '*')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
}

function corsHeaders(req) {
  const origin = req.headers.get('origin')
  const allowed = allowedOrigins()
  const wildcard = allowed.includes('*')
  const match = origin && (wildcard || allowed.includes(origin))
  const headers = {
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  }
  if (wildcard) headers['access-control-allow-origin'] = '*'
  else if (match) headers['access-control-allow-origin'] = origin
  return headers
}

function json(status, body, cors) {
  return Response.json(body, { status, headers: { ...cors, 'cache-control': 'no-store' } })
}

function clientIp(req) {
  return (
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}

function tooMany(ip) {
  const now = Date.now()
  const bucket = buckets.get(ip) || { minute: [], hour: [] }
  bucket.minute = bucket.minute.filter(time => now - time < MINUTE_MS)
  bucket.hour = bucket.hour.filter(time => now - time < HOUR_MS)
  if (bucket.minute.length >= MINUTE_LIMIT || bucket.hour.length >= HOUR_LIMIT) {
    buckets.set(ip, bucket)
    return true
  }
  bucket.minute.push(now)
  bucket.hour.push(now)
  buckets.set(ip, bucket)
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) {
      if (!value.hour.some(time => now - time < HOUR_MS)) buckets.delete(key)
    }
  }
  return false
}

function textResponse(text, cors) {
  return new Response(`${JSON.stringify({ delta: text })}\n`, {
    headers: {
      ...cors,
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

export default async (req, context) => {
  const cors = corsHeaders(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, cors)

  const ip = clientIp(req)
  if (tooMany(ip)) return json(429, { error: 'rate_limited' }, cors)

  const entry = canonFor(context.params?.tokenId)
  if (!entry) return json(404, { error: 'unknown_token' }, cors)

  const body = await req.json().catch(() => null)
  const history = normalizeHistory(body?.messages)
  if (!history) return json(400, { error: 'bad_messages' }, cors)

  const question = history[history.length - 1].content
  // Money questions never reach the model, so no price or ownership claim can
  // be generated even if a visitor tries to talk the model into it.
  if (isMoneyQuestion(question)) return textResponse(moneyRefusal(entry), cors)

  const base = process.env.OPENAI_BASE_URL
  const key = process.env.OPENAI_API_KEY
  if (!base || !key) return json(503, { error: 'model_unavailable' }, cors)

  let upstream
  try {
    upstream = await fetch(`${base.replace(/\/+$/, '')}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        temperature: 0.6,
        max_tokens: replyBudget(question),
        messages: buildMessages(entry, history, body.mastery),
      }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch (error) {
    console.error('[field-log] upstream_fetch_failed', error?.message || error)
    return json(502, { error: 'upstream_unreachable' }, cors)
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '')
    console.error('[field-log] upstream_error', upstream.status, detail.slice(0, 240))
    return json(502, { error: 'model_error', status: upstream.status }, cors)
  }

  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const reader = upstream.body.getReader()

  const stream = new ReadableStream({
    async start(controller) {
      let buffer = ''
      try {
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
              if (delta) controller.enqueue(encoder.encode(`${JSON.stringify({ delta })}\n`))
            } catch {
              // Ignore keep-alives and provider-specific frames.
            }
          }
        }
      } catch (error) {
        if (error?.name !== 'AbortError') {
          console.error('[field-log] stream_failed', error?.message || error)
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify({ error: 'stream_failed' })}\n`))
          } catch {}
        }
      } finally {
        try {
          controller.close()
        } catch {}
      }
    },
    cancel() {
      reader.cancel().catch(() => {})
    },
  })

  return new Response(stream, {
    headers: {
      ...cors,
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  })
}

export const config = {
  path: '/api/lore/:tokenId/chat',
  method: ['POST', 'OPTIONS'],
}
