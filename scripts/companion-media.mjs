import assert from 'node:assert/strict'
import gifenc from 'gifenc'
import { petFor, COLLECTION_NAME } from '../src/data/petCollection.js'
import { GRID, petPixels, portraitSky, portraitTimings } from '../src/game/petArt.js'
import { CANON } from '../netlify/functions/_lore.mjs'

export function pixels(pet,frame) {
  return petPixels(pet,frame,true).flat().map(color=>color || portraitSky(pet))
}

// Exact palette, one complete first frame and transparent deltas thereafter.
// Disposal 1 leaves earlier pixels in place. No quantization or remote assets.
export function encodeGIF(frames, holds, width=GRID, height=GRID) {
  const colors = new Set()
  for (const frame of frames) {
    assert.equal(frame.length,width*height)
    for(const c of frame)colors.add(c)
  }
  assert.ok(colors.size<=255)
  const palette = [[0,0,0], ...Array.from(colors,c=>Array.from(Buffer.from(c.slice(1),'hex')))]
  const keys = new Map([...colors].map((c,i)=>[c,i+1]))
  const output=gifenc.GIFEncoder()
  frames.forEach((frame,i)=>{
    const indices=Uint8Array.from(frame,(color,p)=>i && color===frames[i-1][p]?0:keys.get(color))
    output.writeFrame(indices,width,height,{palette:i?null:palette,delay:holds[i],repeat:0,
      transparent:i>0,transparentIndex:0,dispose:1,colorDepth:Math.max(2,Math.ceil(Math.log2(palette.length)))})
  })
  output.finish()
  return Buffer.from(output.bytes())
}

export function companionGIF(pet, animated=true) {
  const holds=animated?portraitTimings(pet):[0]
  return encodeGIF(holds.map((_,i)=>pixels(pet,i)),holds)
}

export function companionMetadata(id, gif=companionGIF(petFor(id))){
  const pet=petFor(id)
  const entry=CANON.get(id)
  assert.equal(entry.tokenId,id)
  for (const [key,value] of Object.entries(entry.traits)) {
    assert.equal(key==='name'?pet.name:pet[key]?.name,value,`Canon mismatch #${id}: ${key}`)
  }
  return {
    name:`#${id} ${pet.name}`,
    description:`${COLLECTION_NAME} — ${pet.lore.line} ${entry.fieldLog}`,
    image:`data:image/gif;base64,${gif.toString('base64')}`,
    external_url:`https://goldennftplatform-svg.github.io/SS/?companion=${id}`,
    attributes:pet.traits.map(({label,value})=>({trait_type:label,value})),
    field_log:entry,
  }
}
