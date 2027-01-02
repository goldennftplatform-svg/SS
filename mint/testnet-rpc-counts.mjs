// Optional preload for the checkout rehearsal. Report counts only, never
// headers, query strings, transaction bodies or RPC credentials.
import { channel } from 'node:diagnostics_channel'

if (process.send) {
  const helius = new URL(process.env.SOLANA_RPC_URL).origin
  channel('undici:request:create').subscribe(({ request }) => {
    if (request.origin === helius) process.send({ rpc: 'request' })
  })
  channel('undici:request:headers').subscribe(({ request, response }) => {
    if (request.origin === helius && response.statusCode === 429) process.send({ rpc: 'rateLimit' })
  })
}
