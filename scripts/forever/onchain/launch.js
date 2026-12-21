import { recover } from './recover.js'

const pin = EVERPAK_PIN
const status = document.getElementById('boot-status')
const retry = document.getElementById('boot-retry')
const hosted = /^https?:$/.test(location.protocol)

async function verified(bytes) {
  if (bytes.length !== pin.size) return false
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('') === pin.release
}

async function launch() {
  if (!window.crypto?.subtle) throw Error('Open this launcher via HTTPS or as a saved HTML file.')
  const key = new URL('./cartridge/'+pin.release, location.href).href
  let cache, bytes
  if (hosted) {
    try {
      cache = await caches.open('everpak:EP-0001')
      const hit = await cache.match(key)
      if (hit) {
        const candidate = new Uint8Array(await hit.arrayBuffer())
        if (await verified(candidate)) bytes = candidate
        else await cache.delete(key)
      }
    } catch { /* Local storage may be disabled. Recovery still works. */ }
  }
  const cached = !!bytes
  if (!cached) {
    status.textContent = 'Reading the cartridge from Ethereum Sepolia…'
    bytes = await recover(pin,(done,total)=>{
      status.textContent = `Ethereum Sepolia · ${done} / ${total} pieces verified`
    })
    if (!await verified(bytes)) throw Error('Cartridge verification failed.')
    if (cache) await cache.put(key,new Response(bytes)).catch(()=>{})
  }
  const game = URL.createObjectURL(new Blob([bytes],{type:'text/html;charset=utf-8'}))
  const launcher = new URL(location.href)
  launcher.hash = launcher.search = ''
  window.everpak = Object.freeze({...pin, chunks:pin.count, cached, game, launcher:launcher.href})
  document.open()
  document.write(new TextDecoder().decode(bytes))
  document.close()
}

launch().catch(error=>{
  console.warn('EVERPAK recovery:',error.message)
  status.textContent = window.crypto?.subtle
    ? 'Couldn’t verify the cartridge. Check your connection to Sepolia and try again.'
    : error.message
  retry.hidden = false
})
