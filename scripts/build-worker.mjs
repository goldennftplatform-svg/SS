import {readFile,writeFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const html=await readFile('dist/index.html','utf8')
const files=['./','./index.html','./manifest.webmanifest','./assets/brand/olympus-crest.svg','./assets/brand/olympus-burst.png',
  ...['apple','192','512','maskable'].map(i=>`./icons/${i}.png`),
  ...[...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+\.(?:js|css))"/g)].map(m=>m[1])]
const hash=createHash('sha256')
files.push('./assets/brand/olympus-dusk-wide.png','./assets/brand/olympus-dusk-tall.png')
files.push('./fonts/pressstart2p.woff2','./fonts/nunito.woff2','./fonts/vt323.woff2')
const lore='data/companion-lore'
files.push(`./${lore}/manifest.json`)
for(const name of (await readdir(`dist/${lore}/shards`)).sort())files.push(`./${lore}/shards/${name}`)
for(const name of await readdir('dist/assets')){
  const url='./assets/'+name
  if(name.endsWith('.js')&&!files.includes(url))files.push(url)
}
for(const folder of ['backgrounds','characters','items','sheets']){
  const path=`assets/olympus/${folder}`
  for(const name of (await readdir(`dist/${path}`)).sort())files.push(`./${path}/${name}`)
}
for(const file of files.slice(1))hash.update(await readFile('dist/'+file))
await writeFile('dist/sw.js',`
const prefix='scuph-safari:'+self.registration.scope+':'
const cache=prefix+'${hash.digest('hex').slice(0,16)}'
const urls=${JSON.stringify(files)}
const precached=new Set(urls.map(url=>new URL(url,self.registration.scope).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(cache)
  await c.addAll(urls.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys()
  const hadOld=keys.some(k=>k.startsWith(prefix)&&k!==cache)
  for(const k of keys)if(k.startsWith(prefix)&&k!==cache)await caches.delete(k)
  await self.clients.claim()
  if(hadOld){
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true})
    for(const client of clients)client.postMessage({type:'scuph-update'})
  }
})()))
self.addEventListener('message',e=>{if(e.data?.type==='scuph-update-check')e.waitUntil(self.registration.update())})
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  const path=new URL(e.request.url).pathname.slice(new URL(self.registration.scope).pathname.length)
  if(['api','forever','special','onchain'].includes(path.split('/')[0]))return
  if(e.request.mode==='navigate' && path && path!=='index.html')return
 e.respondWith((async()=>{
   const c=await caches.open(cache)
   const key=e.request.mode==='navigate'?'./index.html':e.request
   try{
     const fresh=await fetch(e.request)
     if(fresh.ok)await c.put(key,fresh.clone())
     return fresh
   }catch{
      // Module requests can send Origin where cache.addAll did not. Only
      // immutable public build files may ignore that Vary header offline.
      return await c.match(key,{ignoreVary:precached.has(e.request.url)})||new Response('Offline asset unavailable',{status:503,statusText:'Offline asset unavailable'})
   }
 })())
})
`)
