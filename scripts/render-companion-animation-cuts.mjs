import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { petFor } from '../src/data/petCollection.js'
import { petPixels } from '../src/game/petArt.js'

const exec = promisify(execFile)
const root = process.cwd()
const out = join(root, 'artifacts', 'companion-reels')
const frameDir = join(out, 'animation-frames')
const logo = join(root, 'public', 'assets', 'brand', 'olympus-crest-transparent.png')
const width = 1080
const height = 1080
const pixel = 18
const grid = 40

function color(value, fallback) {
  const hex = (typeof value === 'string' ? value : fallback).replace('#', '')
  const channels = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
  const alpha = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1
  const base = fallback.replace('#', '')
  const back = [0, 2, 4].map(offset => Number.parseInt(base.slice(offset, offset + 2), 16))
  return channels.map((channel, index) => Math.round(channel * alpha + back[index] * (1 - alpha)))
}

function put(buffer, x, y, rgb) {
  if (x < 0 || y < 0 || x >= width || y >= height) return
  const offset = (y * width + x) * 3
  buffer[offset] = rgb[0]
  buffer[offset + 1] = rgb[1]
  buffer[offset + 2] = rgb[2]
}

function rect(buffer, x, y, w, h, rgb) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(buffer, xx, yy, rgb)
}

function mix(a, b, amount) {
  return a.map((value, index) => Math.round(value + (b[index] - value) * amount))
}

function render(id, animationFrame) {
  const pet = petFor(id)
  const pixels = petPixels(pet, animationFrame)
  const accent = color(pet.coat.colors.light, '#ffc53d')
  const shadow = color(pet.coat.colors.outline, '#0a0d18')
  const buffer = Buffer.alloc(width * height * 3)
  const navy = color('#0b1422', '#111522')
  const blue = color('#1b344a', '#111522')
  const violet = color('#3b315e', '#111522')
  const cyan = color('#59c9bd', '#111522')
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const vertical = y / height
      const distance = Math.hypot((x - width / 2) / width, (y - 475) / height)
      const spotlight = Math.max(0, 1 - distance * 2.5)
      const edge = Math.max(0, Math.min(1, Math.hypot((x - width / 2) / (width / 2), (y - height / 2) / (height / 2)) - .55))
      let pixelColor = mix(navy, blue, vertical * .9)
      pixelColor = mix(pixelColor, violet, spotlight * .28)
      pixelColor = mix(pixelColor, cyan, spotlight * .08)
      pixelColor = mix(pixelColor, navy, edge * .55)
      const offset = (y * width + x) * 3
      buffer[offset] = pixelColor[0]
      buffer[offset + 1] = pixelColor[1]
      buffer[offset + 2] = pixelColor[2]
    }
  }
  const gridColor = mix(blue, cyan, .18)
  for (let x = 100; x < width - 100; x += 72) rect(buffer, x, 250, 1, 650, mix(gridColor, navy, .46))
  for (let y = 268; y < 900; y += 72) rect(buffer, 100, y, width - 200, 1, mix(gridColor, navy, .46))
  rect(buffer, 100, 862, width - 200, 3, mix(cyan, navy, .5))
  rect(buffer, 100, 865, width - 200, 2, mix(violet, navy, .2))
  rect(buffer, 100, 900, width - 200, 2, mix(blue, navy, .35))
  rect(buffer, 52, 52, width - 104, 12, accent)
  rect(buffer, 52, height - 64, width - 104, 12, accent)
  rect(buffer, 52, 52, 12, height - 104, accent)
  rect(buffer, width - 64, 52, 12, height - 104, accent)
  for (let sparkle = 0; sparkle < 18; sparkle++) {
    const x = 120 + ((id * (sparkle + 5) * 31) % (width - 240))
    const y = 245 + ((id * (sparkle + 3) * 37) % 300)
    rect(buffer, x, y, sparkle % 3 === 0 ? 12 : 6, sparkle % 3 === 0 ? 6 : 12, accent)
  }
  const artX = Math.round((width - grid * pixel) / 2)
  const artY = 250
  for (let y = 0; y < grid; y++) for (let x = 0; x < grid; x++) {
    if (pixels[y][x]) rect(buffer, artX + x * pixel, artY + y * pixel, pixel, pixel, color(pixels[y][x], '#111522'))
  }
  rect(buffer, 164, 930, width - 328, 8, shadow)
  return Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), buffer])
}

const selection = JSON.parse(await readFile(join(out, 'selection.json'), 'utf8'))
await rm(frameDir, { recursive: true, force: true })
await mkdir(frameDir, { recursive: true })

const vf = [
  'scale=iw:ih:flags=neighbor',
  'format=yuv420p'
].join(',')

for (let cut = 0; cut < 4; cut++) {
  const cutDir = join(frameDir, `cut-${cut + 1}`)
  await mkdir(cutDir, { recursive: true })
  const ids = selection.tokenIds.slice(cut * 25, cut * 25 + 25)
  let frameIndex = 1
  for (const id of ids) for (let animationFrame = 0; animationFrame < 4; animationFrame++) {
    await writeFile(join(cutDir, `frame-${String(frameIndex++).padStart(3, '0')}.ppm`), render(id, animationFrame))
  }
  const seconds = 20
  const output = join(out, `scuph-safari-companions-cut-${cut + 1}-20s-1x1.mp4`)
  const xml = join(out, `scuph-safari-companions-cut-${cut + 1}-20s-1x1-resolve.xml`)
  const audio = `sine=frequency=${150 + cut * 22}:sample_rate=48000:duration=${seconds},volume=0.028[a];sine=frequency=${300 + cut * 22}:sample_rate=48000:duration=${seconds},volume=0.014[b];[a][b]amix=inputs=2:duration=first,afade=t=out:st=19:d=1[aout]`
  await exec('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-framerate', '5', '-i', join(cutDir, 'frame-%03d.ppm'),
    '-i', logo,
    '-filter_complex', `[0:v]${vf}[base];[1:v]scale=500:-1:flags=neighbor[brand];[base][brand]overlay=(W-w)/2:45:format=auto[v];${audio}`,
    '-map', '[v]', '-map', '[aout]', '-t', String(seconds), '-r', '30',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output
  ], { cwd: root })
  const totalFrames = seconds * 30
  const fileUrl = `file:///${output.replaceAll('\\', '/')}`
  await writeFile(xml, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5"><sequence id="SCUPH Safari Cut ${cut + 1}"><name>SCŪPH SAFARI — The Age of Olympus — Cut ${cut + 1}</name><duration>${totalFrames}</duration><rate><timebase>30</timebase><ntsc>FALSE</ntsc></rate><media><video><track><clipitem id="scuph-cut-${cut + 1}"><name>scuph-safari-companions-cut-${cut + 1}-20s.mp4</name><duration>${totalFrames}</duration><start>0</start><end>${totalFrames}</end><in>0</in><out>${totalFrames}</out><file id="scuph-cut-file-${cut + 1}"><name>scuph-safari-companions-cut-${cut + 1}-20s.mp4</name><pathurl>${fileUrl}</pathurl></file></clipitem></track></video><audio><track><clipitem id="scuph-cut-audio-${cut + 1}"><name>scuph-safari-companions-cut-${cut + 1}-20s.mp4</name><duration>${totalFrames}</duration><start>0</start><end>${totalFrames}</end><in>0</in><out>${totalFrames}</out><file id="scuph-cut-audio-file-${cut + 1}"><pathurl>${fileUrl}</pathurl></file></clipitem></track></audio></media></sequence></xmeml>`)
  console.log(`Rendered cut ${cut + 1}: ${ids.length} companions, 4 animation frames each`)
}

await rm(frameDir, { recursive: true, force: true })
