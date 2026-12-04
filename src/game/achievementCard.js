import { GIFEncoder, applyPalette, quantize } from 'gifenc'

const WIDTH = 320
const HEIGHT = 176
const SPARKS = [[22,73],[42,38],[111,56],[112,103],[35,124],[82,32],[285,143]]

export async function makeAchievementCard({ portrait, name, level, unlocked, total }) {
  const image = new Image()
  image.src = portrait
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = false
  const gif = GIFEncoder()
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const text = (copy, size, color, x, y, maxWidth) => {
    ctx.font = `bold ${size}px monospace`
    ctx.fillStyle = color
    ctx.fillText(copy, x, y, maxWidth)
  }

  let still
  for (let frame = 0; frame < 12; frame++) {
    rect('#141120', 0, 0, WIDTH, HEIGHT)
    rect('#ffe0a0', 3, 3, 314, 170)
    rect('#473149', 5, 5, 310, 166)
    rect('#1a1828', 7, 7, 306, 162)
    rect('#352448', 12, 12, 108, 152)
    for (let y = 13; y < 162; y += 4) rect('#3f2d54', 13, y, 106, 1)
    rect('#504069', 25, 48, 81, 78)
    rect('#69517a', 33, 40, 65, 94)
    rect('#4f3d66', 35, 44, 61, 84)
    rect('#261e3c', 27, 137, 77, 15)
    rect('#95726f', 37, 135, 57, 3)
    rect('#c49368', 29, 149, 73, 3)

    const lift = [0, 0, 1, 2, 4, 5, 5, 4, 2, 1, 0, 0][frame]
    ctx.drawImage(image, 15, 38 - lift, 102, 102)
    SPARKS.forEach(([x,y], index) => {
      const phase = (frame + index * 3) % 12
      if (phase > 6) return
      rect(phase < 3 ? '#fff2ac' : '#b8ee65', x, y - 2, 1, 5)
      rect('#fff2ac', x - 2, y, 5, 1)
    })

    text('SCUPH SAFARI', 19, '#ffe0a0', 132, 36, 172)
    text('THE AGE OF OLYMPUS', 9, '#cfa8c8', 133, 50, 166)
    rect('#7c5a6f', 132, 57, 170, 1)
    text(name.toUpperCase(), 14, '#fff0d1', 132, 78, 174)
    text(`LEVEL ${level}`, 12, '#b8ee65', 132, 98, 172)
    text(`${unlocked}/${total} ACHIEVEMENTS`, 12, '#fff0d1', 132, 119, 172)
    const pipWidth = Math.floor(170 / total)
    for (let i = 0; i < total; i++) rect(i < unlocked ? '#b8ee65' : '#52405d', 132 + i * pipWidth, 126, pipWidth - 2, 4)
    text('SS.AISP.LIVE', 10, '#e5be90', 132, 153, 166)

    if (frame === 0) still = canvas.toDataURL('image/png')
    const { data } = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    const palette = quantize(data, 128)
    gif.writeFrame(applyPalette(data, palette), WIDTH, HEIGHT, { palette, delay: 100, repeat: 0 })
  }
  gif.finish()
  return { still, blob: new Blob([gif.bytes()], { type: 'image/gif' }) }
}
