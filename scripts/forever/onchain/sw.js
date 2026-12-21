// The game caches its verified bytes separately. Keep a launcher for offline use.
const home = self.registration.scope
const prefix = 'scuph-safari:'+home+':'
const name = prefix+'__LAUNCHER_HASH__'
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache = await caches.open(name)
  await cache.add(new Request(home,{cache:'reload'}))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key!==name) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if (req.method!=='GET') return
  const url=new URL(req.url)
  url.search=''
  if (url.href!==home && url.href!==home+'index.html') return
  event.respondWith(fetch(req).catch(()=>caches.match(home,{cacheName:name})))
})
