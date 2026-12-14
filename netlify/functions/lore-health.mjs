import { MODEL } from './_lore.mjs'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
}

export default async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  const ready = Boolean(process.env.OPENAI_BASE_URL && process.env.OPENAI_API_KEY)
  return Response.json(
    {
      ok: ready,
      live: ready,
      provider: 'netlify-ai-gateway',
      model: MODEL,
    },
    { headers: CORS },
  )
}

export const config = {
  path: '/api/lore/health',
  method: ['GET', 'OPTIONS'],
}
