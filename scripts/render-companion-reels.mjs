import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { petFor } from '../src/data/petCollection.js'
import { petPixels } from '../src/game/petArt.js'

const OUT = join(process.cwd(), 'artifacts', 'companion-reels')
const WIDTH = 540
const HEIGHT = 960
const PIXEL = 13
const GRID = 40
const SAMPLE_SIZE = 100

function rng(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sampleIds() {
  const random = rng(0x53435550)
  const ids = Array.from({ length: 2222 }, (_, index) => index + 1)
  for (let index = ids.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    ;[ids[index], ids[swap]] = [ids[swap], ids[index]]
  }
  return ids.slice(0, SAMPLE_SIZE)
}

function color(value, fallback) {
  if (!value || typeof value !== 'string') return fallback
  const hex = value.replace('#', '')
  if (![6, 8].includes(hex.length)) return fallback
  const channels = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
  const alpha = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1
  return { channels, alpha }
}

function blend(value, fallback) {
  const parsed = color(value, fallback)
  const base = color(fallback, '#111522').channels
  return parsed.channels.map((channel, index) => Math.round(channel * parsed.alpha + base[index] * (1 - parsed.alpha)))
}

function put(buffer, x, y, rgb) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return
  const offset = (y * WIDTH + x) * 3
  buffer[offset] = rgb[0]
  buffer[offset + 1] = rgb[1]
  buffer[offset + 2] = rgb[2]
}

function rect(buffer, x, y, width, height, rgb) {
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) put(buffer, column, row, rgb)
  }
}

function render(id, frame) {
  const pet = petFor(id)
  const pixels = petPixels(pet, frame)
  const background = blend(pet.background.id === 'night' ? '#151a3a' : pet.background.id === 'gold' ? '#4a2d18' : '#172936', '#111522')
  const buffer = Buffer.alloc(WIDTH * HEIGHT * 3)
  for (let index = 0; index < buffer.length; index += 3) {
    buffer[index] = background[0]
    buffer[index + 1] = background[1]
    buffer[index + 2] = background[2]
  }

  const accent = blend(pet.coat.colors.light, '#ffc53d')
  const shadow = blend(pet.coat.colors.outline, '#0a0d18')
  rect(buffer, 26, 26, WIDTH - 52, 8, accent)
  rect(buffer, 26, HEIGHT - 34, WIDTH - 52, 8, accent)
  rect(buffer, 26, 26, 8, HEIGHT - 52, accent)
  rect(buffer, WIDTH - 34, 26, 8, HEIGHT - 52, accent)
  for (let sparkle = 0; sparkle < 18; sparkle++) {
    const x = 55 + ((id * (sparkle + 5) * 17) % (WIDTH - 110))
    const y = 70 + ((id * (sparkle + 3) * 23) % 230)
    rect(buffer, x, y, sparkle % 3 === 0 ? 8 : 4, sparkle % 3 === 0 ? 4 : 8, accent)
  }
  const artX = Math.round((WIDTH - GRID * PIXEL) / 2)
  const artY = 170
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const value = pixels[y][x]
      if (!value) continue
      rect(buffer, artX + x * PIXEL, artY + y * PIXEL, PIXEL, PIXEL, blend(value, '#111522'))
    }
  }
  rect(buffer, 82, 760, WIDTH - 164, 5, shadow)
  const header = Buffer.from(`P6\n${WIDTH} ${HEIGHT}\n255\n`)
  return Buffer.concat([header, buffer])
}

await rm(OUT, { recursive: true, force: true })
await mkdir(join(OUT, 'frames'), { recursive: true })
const ids = sampleIds()
await writeFile(join(OUT, 'selection.json'), JSON.stringify({
  seed: 'SCUPH-100-REEL-01',
  count: ids.length,
  tokenIds: ids,
  source: 'src/data/petCollection.js deterministic token art',
}, null, 2))

for (let index = 0; index < ids.length; index++) {
  await writeFile(join(OUT, 'frames', `frame-${String(index + 1).padStart(3, '0')}.ppm`), render(ids[index], index % 4))
}
console.log(`Rendered ${ids.length} finalized companion frames to ${OUT}`)
