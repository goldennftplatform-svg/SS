import http from 'node:http'
import { isIP } from 'node:net'
import { drawCompanion, openOrder, publicOrder } from './depositOrders.mjs'
import { paymentRequest } from './phantomPayment.mjs'

export function checkoutHttp({ db, rails, sol, origin, requestLimit = 30 }) {
  if (!Number.isSafeInteger(requestLimit) || requestLimit < 1) throw Error('Invalid checkout rate limit')
  if (!rails.verifyIntent) throw Error('Order authorization is required')
  const counters = new Map()
  const windowMs = 60_000
  function allowRequest(ip, kind) {
    const now = Date.now()
    const key = `${ip}:${kind}`
    const previous = counters.get(key)
    if (!previous || now - previous.started >= windowMs) {
      counters.set(key, { started: now, count: 1 })
      return true
    }
    // A shared network must accommodate status refreshes and two payment
    // requests per reservation. Keep the expensive reservation limit separate.
    const multiplier = kind === 'read' ? 4 : kind === 'payment' ? 2 : 1
    return ++previous.count <= requestLimit * multiplier
  }
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs
    for (const [key, value] of counters) if (value.started < cutoff) counters.delete(key)
  }, windowMs).unref()
  const server = http.createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store')
    res.setHeader('content-type', 'application/json')
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('referrer-policy', 'no-referrer')
    function send(code, object) { res.writeHead(code); res.end(JSON.stringify(object)) }
    if (req.headers.origin && req.headers.origin !== origin) return send(403, { error: 'Origin not allowed' })
    res.setHeader('access-control-allow-origin', origin)
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS')
    res.setHeader('access-control-allow-headers', 'Content-Type')
    res.setHeader('access-control-max-age', '600')
    if (req.method === 'OPTIONS') return send(204, {})
    const match = /^\/api\/test-orders\/([0-9a-f-]{36})(\/payment)?$/i.exec(req.url)
    const draw = req.url === '/api/test-companions/draw'
    const kind = req.method !== 'POST' ? 'read' : draw ? 'draw' : match?.[2] ? 'payment' : 'reserve'
    // Never trust client-supplied forwarding headers.
    const ip = req.socket.remoteAddress
    if (!isIP(ip) || !allowRequest(ip, kind)) {
      res.setHeader('retry-after', '60')
      return send(429, { error: 'Too many checkout requests. Try again shortly.' })
    }
    try {
      if (req.method === 'POST' && (draw || req.url === '/api/test-orders' || match?.[2])) {
        if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Expected JSON' })
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 1200) return send(413, { error: 'Request too large' })
        }
        const request = JSON.parse(body)
        if (draw) return send(200, await drawCompanion(db, rails, request.excluded))
        if (match) return send(200, await paymentRequest(db, sol, match[1], request))
        return send(201, await openOrder(db, rails, request))
      }
      if (req.method === 'GET' && match && !match[2]) {
        const row = db.prepare('SELECT * FROM orders WHERE id=?').get(match[1])
        return row ? send(200, publicOrder(row)) : send(404, { error: 'Unknown order' })
      }
      send(404, { error: 'Not found' })
    } catch (error) {
      console.error('Checkout request failed:', error.code || error.name)
      const known = /^(Test order limit|Gas tank needs|This companion|No other companion|Invalid companion|Use a standard|Sepolia gas|Sign the checkout|Checkout authorization|Phantom payment|Phantom approval)/
      send(409, { error: known.test(error.message) ? error.message : 'Checkout request failed. Check your order before retrying.' })
    }
  })
  server.on('close', () => clearInterval(cleanup))
  return server
}
