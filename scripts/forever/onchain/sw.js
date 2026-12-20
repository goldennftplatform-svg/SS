const home=self.registration.scope
const cacheName='scuph-safari:'+home+':c765b79969c73a7d'
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll([home,home+'release.bin'])
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(home))return
  const key=req.mode==='navigate'?home:req.url
  if(key!==home&&key!==home+'release.bin')return
  event.respondWith(fetch(req).catch(()=>caches.match(key,{cacheName})))
})
