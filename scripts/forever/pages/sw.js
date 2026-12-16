const home=self.registration.scope
const prefix='scuph-sepolia:'+home+':'
const cacheName=prefix+'2'
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll([home,home+'release.bin',home+'voice.js'])
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(home))return
  const url=new URL(req.url)
  const key=req.mode==='navigate'?home:url.href
  if(key!==home&&key!==home+'release.bin'&&key!==home+'voice.js')return
  event.respondWith(fetch(req).catch(()=>caches.match(key,{cacheName})))
})
