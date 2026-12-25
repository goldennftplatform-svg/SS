import gifenc from 'gifenc'
const { GIFEncoder, quantize, applyPalette } = gifenc
import { petFor, COLLECTION_NAME } from '../data/petCollection.js'
import { GRID, petPixels, portraitSky, portraitTimings } from './petArt.js'

const SHARD_COUNT = 23
const shardCache = new Map()
async function loadShard(id){
  const n = String(Math.ceil(id/100)).padStart(2,'0')
  if(shardCache.has(n)) return shardCache.get(n)
  const url = new URL(`../../public/data/companion-lore/shards/${n}.json`, import.meta.url)
  const p = (typeof window === 'undefined'
    ? import(/* @vite-ignore */ url.href, { with: { type: 'json' } })
    : fetch(`./data/companion-lore/shards/${n}.json`).then(r=>{ if(!r.ok) throw new Error('canon shard missing'); return r.json() })
  ).then(m=>m?.default || m)
  shardCache.set(n,p)
  return p
}
export async function canonFor(id){
  const shard = await loadShard(id)
  return (shard||[]).find(e=>Number(e?.tokenId)===Number(id)) || null
}

function pixels(pet,frame){
  return petPixels(pet,frame,true).flat().map(color=>color || portraitSky(pet))
}

export function encodeGIF(frames, holds, width=GRID, height=GRID){
  // Deterministic palette: include all used colors (<=256).
  const colors = new Set()
  for(const frame of frames) for(const c of frame) colors.add(c)
  const palette = [[0,0,0], ...Array.from(colors,c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)])]
  const keys = new Map([...colors].map((c,i)=>[c,i+1]))
  const out = GIFEncoder()
  frames.forEach((frame,i)=>{
    const indices = Uint8Array.from(frame,(color,p)=> i && color===frames[i-1][p] ? 0 : keys.get(color))
    out.writeFrame(indices,width,height,{palette:i?null:palette,delay:holds[i],repeat:0,transparent:i>0,transparentIndex:0,dispose:1})
  })
  out.finish()
  return new Uint8Array(out.bytes())
}

export function companionGIFBytes(pet, animated=true){
  const holds = animated ? portraitTimings(pet) : [0]
  return encodeGIF(holds.map((_,i)=>pixels(pet,i)), holds)
}

function bytesToBase64(bytes){
  let s=''; const chunk=0x8000
  for(let i=0;i<bytes.length;i+=chunk) s += String.fromCharCode(...bytes.subarray(i,i+chunk))
  return btoa(s)
}

export async function companionMetadata(id, gifBytes){
  const pet = petFor(id)
  const gif = gifBytes || companionGIFBytes(pet)
  const entry = await canonFor(id)
  if(!entry) throw new Error('Companion canon missing for #'+id)
  return {
    name: `#${id} ${pet.name}`,
    description: `${COLLECTION_NAME} - ${pet.lore.line} ${entry.fieldLog}`,
    image: `data:image/gif;base64,${bytesToBase64(gif)}`,
    external_url: `https://goldennftplatform-svg.github.io/SS/?companion=${id}`,
    attributes: pet.traits.map(({label,value})=>({trait_type:label,value})),
    field_log: entry,
  }
}

export function utf8Bytes(obj){
  return new TextEncoder().encode(JSON.stringify(obj))
}
