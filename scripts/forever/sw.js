// This worker belongs on a dedicated origin. Only cache the sealed release.
const digest='26c65dbb0637057d6ce31cb27135e630b36ba3c7e9861aab2bfc8421d83e58a9'
const cacheName='scuph-sepolia:'+digest
const home=self.registration.scope
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch(home,{cache:'no-store',redirect:'error'})
  if(!response.ok)throw Error('Game unavailable')
  const bytes=await response.clone().arrayBuffer()
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Game integrity mismatch')
  await (await caches.open(cacheName)).put(home,response)
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate'||event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  url.hash=''
  if(url.href!==home&&url.href!==home+'index.html')return
  event.respondWith(caches.match(home,{cacheName}).then(hit=>hit||fetch(event.request)))
})
