// A tiny pixel painter: every companion is drawn into a 40x40 grid from primitives.
// Pure data in, pure data out, so the art can be tested and previewed without React.
export const GRID = 40

const EYE_WHITE = '#fff8e8'

function makeGrid() {
  return Array.from({ length: GRID }, () => Array(GRID).fill(null))
}

export function petPixels(pet) {
  const cells = makeGrid()
  const C = pet.coat.colors
  const eye = pet.eyes.color
  const eye2 = pet.eyes.second ?? eye
  const set = (x, y, color) => {
    if (!color || !Number.isInteger(x) || !Number.isInteger(y)) return
    if (x < 0 || x >= GRID || y < 0 || y >= GRID) return
    cells[y][x] = color
  }
  const rect = (x, y, w, h, color) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, color)
  }
  const ellipse = (cx, cy, rx, ry, color) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, color)
      }
    }
  }
  const triangle = (a, b, c, color) => {
    const sign = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])
    const minX = Math.min(a[0], b[0], c[0]), maxX = Math.max(a[0], b[0], c[0])
    const minY = Math.min(a[1], b[1], c[1]), maxY = Math.max(a[1], b[1], c[1])
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const d1 = sign([x, y], a, b), d2 = sign([x, y], b, c), d3 = sign([x, y], c, a)
      const hasNeg = d1 < 0 || d2 < 0 || d3 < 0
      const hasPos = d1 > 0 || d2 > 0 || d3 > 0
      if (!(hasNeg && hasPos)) set(x, y, color)
    }
  }
  const clearEllipse = (cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (x < 0 || x >= GRID || y < 0 || y >= GRID) continue
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) cells[y][x] = null
      }
    }
  }
  const line = (x, y, length, color, horizontal = true) => {
    if (horizontal) rect(x, y, length, 1, color)
    else rect(x, y, 1, length, color)
  }

  const build = pet.breed.build
  const headR = build === 'round' ? [11, 10] : build === 'tall' ? [10, 10] : [10, 9]
  const bodyR = build === 'long' ? [10, 5] : build === 'round' ? [9, 7] : [8, 6]
  const headY = 17
  const bodyY = build === 'long' ? 33 : 32

  // Ground shadow
  ellipse(20, 38, 11, 2, '#00000033')

  // Tail behind the body
  const tail = pet.breed.tail
  if (tail === 'curl') {
    ellipse(30, 33, 4, 3, C.outline)
    ellipse(30, 32, 3, 2, C.base)
    ellipse(33, 29, 2, 2, C.outline)
    ellipse(33, 29, 1, 1, C.light)
    ellipse(32, 26, 2, 2, C.outline)
    ellipse(32, 26, 1, 1, C.cream)
  } else if (tail === 'plume' || tail === 'bushy') {
    ellipse(31, 31, tail === 'bushy' ? 5 : 4, 6, C.outline)
    ellipse(31, 31, tail === 'bushy' ? 4 : 3, 5, C.base)
    ellipse(32, 27, 2, 2, C.cream)
  } else if (tail === 'ringed') {
    ellipse(31, 32, 4, 5, C.outline)
    ellipse(31, 32, 3, 4, C.base)
    rect(29, 29, 4, 1, C.shadow)
    rect(29, 32, 4, 1, C.shadow)
    rect(29, 35, 4, 1, C.shadow)
  } else if (tail === 'fin') {
    ellipse(30, 33, 4, 4, C.outline)
    ellipse(30, 33, 3, 3, C.light)
  } else if (tail === 'puff') {
    ellipse(30, 34, 3, 3, C.outline)
    ellipse(30, 34, 2, 2, C.cream)
  } else {
    ellipse(29, 34, 3, 2, C.outline)
    ellipse(29, 34, 2, 1, C.base)
  }

  // Body and legs
  ellipse(20, bodyY, bodyR[0], bodyR[1], C.outline)
  ellipse(20, bodyY - 1, bodyR[0] - 1, bodyR[1] - 1, C.base)
  ellipse(20, bodyY + 2, bodyR[0] - 3, bodyR[1] - 3, C.cream)
  rect(14, bodyY + 1, 4, 6, C.outline)
  rect(15, bodyY + 1, 2, 5, C.base)
  rect(22, bodyY + 1, 4, 6, C.outline)
  rect(23, bodyY + 1, 2, 5, C.base)
  rect(15, bodyY + 6, 2, 1, C.cream)
  rect(23, bodyY + 6, 2, 1, C.cream)

  // Head
  ellipse(20, headY, headR[0], headR[1], C.outline)
  ellipse(20, headY - 1, headR[0] - 1, headR[1] - 1, C.base)
  ellipse(18, headY - 3, 5, 4, C.light)

  // Ears
  const ears = pet.breed.ears
  if (ears === 'floppy') {
    ellipse(9, headY + 2, 4, 6, C.outline)
    ellipse(9, headY + 2, 3, 5, C.shadow)
    ellipse(31, headY + 2, 4, 6, C.outline)
    ellipse(31, headY + 2, 3, 5, C.shadow)
  } else if (ears === 'pointy' || ears === 'huge') {
    const big = ears === 'huge'
    triangle([13, 11], [big ? 4 : 8, big ? 0 : 3], [18, 9], C.outline)
    triangle([14, 10], [big ? 7 : 10, big ? 2 : 5], [17, 9], C.shadow)
    triangle([27, 11], [big ? 36 : 32, big ? 0 : 3], [22, 9], C.outline)
    triangle([26, 10], [big ? 33 : 30, big ? 2 : 5], [23, 9], C.shadow)
  } else if (ears === 'round') {
    ellipse(11, headY - 6, 4, 3, C.outline)
    ellipse(11, headY - 6, 3, 2, C.shadow)
    ellipse(29, headY - 6, 4, 3, C.outline)
    ellipse(29, headY - 6, 3, 2, C.shadow)
  } else if (ears === 'long') {
    ellipse(14, 7, 3, 9, C.outline)
    ellipse(14, 7, 2, 8, C.shadow)
    ellipse(26, 7, 3, 9, C.outline)
    ellipse(26, 7, 2, 8, C.shadow)
    ellipse(14, 4, 1, 3, C.cream)
    ellipse(26, 4, 1, 3, C.cream)
  } else if (ears === 'gill') {
    for (const [side, base] of [[-1, 11], [1, 29]]) {
      for (let i = 0; i < 3; i++) {
        ellipse(base + side * (6 + i), headY - 4 + i * 3, 3, 2, C.outline)
        ellipse(base + side * (6 + i), headY - 4 + i * 3, 2, 1, C.light)
      }
    }
  } else if (ears === 'tuft') {
    triangle([14, 10], [12, 3], [18, 9], C.outline)
    triangle([26, 10], [28, 3], [22, 9], C.outline)
    rect(13, 4, 1, 4, C.light)
    rect(27, 4, 1, 4, C.light)
  }

  // Markings
  const markings = pet.breed.markings
  if (markings === 'mask') {
    rect(11, headY - 3, 18, 4, C.shadow)
    rect(12, headY - 2, 7, 2, C.cream)
    rect(21, headY - 2, 7, 2, C.cream)
  } else if (markings === 'stripe') {
    for (let i = 0; i < 3; i++) rect(16 + i * 3, headY - 9, 1, 6, C.shadow)
    rect(17, headY - 3, 6, 1, C.shadow)
  } else if (markings === 'patches') {
    ellipse(14, headY - 4, 3, 2, C.light)
    ellipse(26, headY + 2, 3, 2, C.light)
    ellipse(17, bodyY - 1, 3, 2, C.light)
  } else if (markings === 'spots') {
    for (const [x, y] of [[14, 12], [25, 13], [17, 22], [24, 21], [16, 31], [24, 33]]) ellipse(x, y, 1, 1, C.shadow)
  }

  // Muzzle, nose, mouth
  ellipse(20, headY + 6, 5, 4, C.cream)
  rect(19, headY + 4, 2, 2, C.outline)
  set(20, headY + 6, C.outline)
  set(19, headY + 7, C.outline)
  set(21, headY + 7, C.outline)
  if (pet.species.kind !== 'bird') {
    line(14, headY + 6, 4, C.cream)
    line(22, headY + 6, 4, C.cream)
  }

  // Eyes
  for (const [x, color] of [[14, eye], [23, eye2]]) {
    rect(x, headY - 2, 3, 3, C.outline)
    set(x + 1, headY - 1, color)
    set(x + 1, headY - 2, EYE_WHITE)
  }

  // Whiskers
  if (pet.species.kind === 'feline' || pet.species.kind === 'mustelid') {
    line(9, headY + 6, 5, C.cream)
    line(9, headY + 8, 5, C.cream)
    line(26, headY + 6, 5, C.cream)
    line(26, headY + 8, 5, C.cream)
  }

  // Beak for birds
  if (pet.species.kind === 'bird') {
    triangle([19, headY + 4], [21, headY + 4], [20, headY + 9], '#e8a24b')
  }

  // Collar and tag
  if (pet.collar.color) {
    rect(13, 27, 14, 2, C.outline)
    rect(13, 27, 14, 1, pet.collar.color)
    rect(19, 29, 3, 3, '#f4d06f')
    set(20, 30, '#fff2b8')
  }

  // Accessories
  const accessory = pet.accessory
  if (accessory.id === 'bandana') {
    triangle([13, 27], [27, 27], [20, 35], C.outline)
    triangle([14, 28], [26, 28], [20, 33], accessory.color)
    set(18, 30, '#ffffff55')
  } else if (accessory.id === 'scarf') {
    rect(13, 26, 14, 3, C.outline)
    rect(13, 26, 14, 2, accessory.color)
    rect(23, 28, 4, 7, C.outline)
    rect(24, 28, 2, 6, accessory.color)
    rect(23, 34, 4, 2, C.outline)
    rect(24, 34, 2, 1, accessory.color)
  } else if (accessory.id === 'flower') {
    const petals = [[28, 9], [32, 9], [30, 7], [30, 11]]
    for (const [x, y] of petals) rect(x, y, 2, 2, accessory.color)
    rect(30, 9, 2, 2, '#f4d06f')
  } else if (accessory.id === 'goggles') {
    rect(11, 12, 18, 2, '#3a3240')
    ellipse(16, 15, 3, 3, C.outline)
    ellipse(16, 15, 2, 2, accessory.color)
    ellipse(24, 15, 3, 3, C.outline)
    ellipse(24, 15, 2, 2, accessory.color)
    set(15, 14, '#ffffffaa')
    set(23, 14, '#ffffffaa')
  } else if (accessory.id === 'star') {
    for (const [x, y] of [[19, 30], [21, 30], [20, 29], [20, 31], [20, 30]]) rect(x, y, 1, 1, accessory.color)
  } else if (accessory.id === 'leaf') {
    ellipse(30, 10, 3, 2, '#5d7d43')
    ellipse(30, 10, 2, 1, accessory.color)
    rect(28, 11, 1, 3, '#5d7d43')
  } else if (accessory.id === 'crown') {
    rect(14, 8, 12, 2, C.outline)
    rect(14, 8, 12, 1, accessory.color)
    for (const x of [15, 19, 23]) triangle([x, 8], [x + 2, 8], [x + 1, 4], accessory.color)
    set(20, 8, '#fff2b8')
  } else if (accessory.id === 'halo') {
    ellipse(20, 4, 7, 2, '#ffe9a0')
    clearEllipse(20, 4, 5, 1)
    for (const [x, y] of [[13, 4], [27, 4], [20, 2]]) set(x, y, '#fff6c8')
  }

  return cells
}

export function pixelRuns(cells) {
  const runs = []
  for (let y = 0; y < GRID; y++) {
    let x = 0
    while (x < GRID) {
      const color = cells[y][x]
      if (!color) { x++; continue }
      let width = 1
      while (x + width < GRID && cells[y][x + width] === color) width++
      runs.push({ x, y, width, color })
      x += width
    }
  }
  return runs
}

// Shape check for development and tests: one character per occupied pixel.
export function petAscii(pet) {
  return petPixels(pet).map(row => row.map(cell => cell ? '#' : '.').join('')).join('\n')
}
