// Local contract test for the hosted Field Log function. It starts a fake
// OpenAI-compatible SSE server, then exercises the real Netlify handlers.
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import chat from '../netlify/functions/lore-chat.mjs'
import health from '../netlify/functions/lore-health.mjs'
import { CANON } from '../netlify/functions/_lore.mjs'
import { oracleReply } from '../src/game/fieldLogOracle.js'
import { personalReply, personality } from '../src/game/companionVoice.js'

const requests = []
const server = createServer((req, res) => {
  let raw = ''
  req.on('data', chunk => { raw += chunk })
  req.on('end', () => {
    requests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(raw || '{}') })
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    for (const piece of ['Lucky', ', the ', 'Liquidator.']) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`)
    }
    res.write('data: [DONE]\n\n')
    res.end()
  })
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

process.env.OPENAI_BASE_URL = `http://127.0.0.1:${port}`
process.env.OPENAI_API_KEY = 'test-key'

const context = tokenId => ({ params: { tokenId: String(tokenId) } })

async function ask(tokenId, messages, headers = {}) {
  return chat(new Request(`http://localhost/api/lore/${tokenId}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ messages }),
  }), context(tokenId))
}

async function deltas(response) {
  const text = await response.text()
  return text.trim().split('\n').filter(Boolean).map(line => JSON.parse(line).delta || '').join('')
}

try {
  const foods=new Set()
  for(const companion of CANON.values()){
    const {food,habit}=personality(companion)
    foods.add(food)
    for(const q of ['your fav food?', 'What’s your favourite treat?', 'what do u like to eat?']){
      const answer=oracleReply(companion,q,9)
      assert.ok(answer.toLowerCase().includes(food),`#${companion.tokenId}: ${answer}`)
      assert.equal(personalReply(companion,'Why?',[{role:'user',content:q},{role:'assistant',content:answer}]),habit)
    }
    assert.ok(!oracleReply(companion,'How much does your favorite food cost?').toLowerCase().includes(food))
  }
  assert.ok(foods.size>=30)
  console.log(`${CANON.size} companions: ${foods.size} distinct foods, follow-up and financial checks passed`)
  const ready = await health(new Request('http://localhost/api/lore/health'))
  const readyBody = await ready.json()
  assert.equal(ready.status, 200)
  assert.equal(readyBody.ok, true)
  assert.equal(readyBody.provider, 'netlify-ai-gateway')

  const answer = await deltas(await ask(777, [{ role: 'user', content: 'Who are you?' }]))
  assert.equal(answer, 'Lucky, the Liquidator.')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].auth, 'Bearer test-key')
  assert.equal(requests[0].url, '/v1/chat/completions')
  assert.equal(requests[0].body.model, 'gpt-4.1-mini')
  assert.equal(requests[0].body.stream, true)
  assert.match(requests[0].body.messages[0].content, /CANON/)
  assert.match(requests[0].body.messages[0].content, /"tokenId":777/)
  assert.match(requests[0].body.messages[0].content, /seven ripples to reach the bank/)
  assert.match(requests[0].body.messages[0].content, /"food":"tiny water bugs"/)
  const story = [{ role: 'user', content: 'Tell me your origin story in your own words.' }]
  await deltas(await ask(777, story))
  assert.ok(requests[1].body.max_tokens > requests[0].body.max_tokens)
  assert.match(requests[1].body.messages[0].content, /180–320 words/)
  const followUp = [...story, {role:'assistant',content:'I swam beside the reeds. '.repeat(70)},
    {role:'user',content:'Why did that change your daily patrol?'}]
  await deltas(await ask(777, followUp))
  assert.equal(requests[2].body.messages.at(-2).content,followUp[1].content.trim())

  const before = requests.length
  const refusal = await deltas(await ask(777, [{ role: 'user', content: 'What is my companion worth in ETH?' }]))
  assert.match(refusal, /Field Log/)
  assert.equal(requests.length, before, 'money questions must not reach the model')

  const unknown = await ask(99999, [{ role: 'user', content: 'Hello' }])
  assert.equal(unknown.status, 404)

  const bad = await ask(777, [{ role: 'assistant', content: 'No user turn' }])
  assert.equal(bad.status, 400)

  let limited = null
  for (let i = 0; i < 13; i += 1) {
    limited = await ask(777, [{ role: 'user', content: 'Hello' }], { 'x-nf-client-connection-ip': '203.0.113.9' })
  }
  assert.equal(limited.status, 429)

  console.log('lore function: ok')
} finally {
  server.close()
}
