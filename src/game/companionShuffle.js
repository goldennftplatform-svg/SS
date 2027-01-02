import { SUPPLY } from '../data/petCollection.js'

// A partial Fisher–Yates shuffle for preview portraits and the direct test
// mint. The sponsored checkout chooses its own available ID on the server.
export function sampleCompanions(count, excluded = []) {
  const blocked = new Set(excluded)
  const pool = []
  for (let id = 1; id <= SUPPLY; id++) if (!blocked.has(id)) pool.push(id)
  const result = []
  const word = new Uint32Array(1)
  while (pool.length && result.length < count) {
    const bound = 2 ** 32 - (2 ** 32 % pool.length)
    do { crypto.getRandomValues(word) } while (word[0] >= bound)
    const index = word[0] % pool.length
    result.push(pool[index])
    pool[index] = pool[pool.length - 1]
    pool.pop()
  }
  return result
}

export function linkedCompanion() {
  const id = Number(new URLSearchParams(location.search).get('pet'))
  return Number.isInteger(id) && id > 0 && id <= SUPPLY ? id : null
}

// Reloading a reveal, including a pending checkout, must recover that same ID.
export function pinCompanion(id) {
  const url = new URL(location.href)
  url.searchParams.set('pet', String(id))
  history.replaceState(history.state, '', url)
}
