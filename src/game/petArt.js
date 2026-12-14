// A tiny pixel painter: every companion is drawn into a 40x40 grid from primitives.
// Pure data in, pure data out, so the art can be tested and previewed without React.
export const GRID = 40

// Motion is deterministic per token so every Companion has its own living
// rhythm without storing extra state in the collection metadata.
export function petMotion(pet) {
  const id = Math.max(1, Number(pet?.id) || 1)
  const breed = String(pet?.breed?.id || '')
  const seed = id * 7919 + breed.length * 131
  return {
    '--pet-breathe': `${2.4 + (seed % 19) / 10}s`,
    '--pet-idle': `${1.35 + (seed % 17) / 10}s`,
    '--pet-life': `${1.4 + (seed % 9) / 5}s`,
    '--pet-accent': `${0.75 + (seed % 8) / 10}`,
    '--pet-phase': `${-((seed % 23) / 10)}s`,
    '--pet-lift': `${-(0.35 + (seed % 8) / 20)}px`,
    '--pet-squash': `${1 + (0.006 + (seed % 8) / 1000)}`,
  }
}

const EYE_WHITE = '#fff8e8'
const NOSE_PINK = '#dd8f92'
const NOSE_DARK = '#2a1c26'

function makeGrid() {
  return Array.from({ length: GRID }, () => Array(GRID).fill(null))
}

export function petPixels(pet, frame = 0) {
  const cells = makeGrid()
  const C = pet.coat.colors
  const kind = pet.species.id === 'mythic'
    ? (pet.breed.id === 'phoenix' ? 'feline' : 'canine')
    : pet.species.kind
  const build = pet.breed.build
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

  const headY = 15
  const headRx = build === 'round' ? 11 : kind === 'amphibian' || kind === 'rodent' ? 11 : 10
  const headRy = kind === 'amphibian' || kind === 'rodent' ? 8 : 9
  const bodyY = build === 'long' ? 33 : 32
  const bodyRx = build === 'long' ? 10 : build === 'round' ? 9 : 8
  const bodyRy = build === 'long' ? 5 : build === 'round' ? 7 : 6
  const earTwitch = [0, -1, 0, 1][Math.trunc(Number(frame) || 0) % 4]

  // Shadow
  ellipse(20, 39, 11, 1, '#120d1a')
  ellipse(20, 38, 10, 1, '#00000055')

  // Tail, behind everything
  const tail = pet.breed.tail
  if (tail === 'curl') {
    ellipse(30, 33, 4, 3, C.outline)
    ellipse(30, 33, 3, 2, C.base)
    ellipse(33, 30, 3, 2, C.outline)
    ellipse(33, 30, 2, 1, C.base)
    ellipse(32, 27, 2, 2, C.outline)
    ellipse(32, 27, 1, 1, C.cream)
  } else if (tail === 'plume' || tail === 'bushy') {
    const wide = tail === 'bushy' ? 5 : 4
    ellipse(30, 31, wide, 6, C.outline)
    ellipse(30, 31, wide - 1, 5, C.base)
    ellipse(31, 27, 2, 2, C.cream)
    ellipse(29, 34, 2, 2, C.light)
  } else if (tail === 'ringed') {
    ellipse(30, 32, 4, 5, C.outline)
    ellipse(30, 32, 3, 4, C.base)
    for (const y of [29, 32, 35]) rect(28, y, 5, 1, C.shadow)
  } else if (tail === 'fin') {
    ellipse(30, 33, 4, 4, C.outline)
    ellipse(30, 33, 3, 3, C.light)
    rect(29, 31, 1, 4, C.shadow)
  } else if (tail === 'puff') {
    ellipse(30, 34, 3, 3, C.outline)
    ellipse(30, 34, 2, 2, C.cream)
  } else {
    ellipse(29, 34, 3, 2, C.outline)
    ellipse(29, 34, 2, 1, C.base)
  }

  // Body, seated
  ellipse(20, bodyY, bodyRx, bodyRy, C.outline)
  ellipse(20, bodyY - 1, bodyRx - 1, bodyRy - 1, C.base)
  ellipse(20, bodyY + 2, bodyRx - 3, bodyRy - 3, C.cream)
  ellipse(26, bodyY, 3, 4, C.shadow)
  ellipse(14, bodyY, 2, 4, C.light)

  // The ruff overlaps both silhouettes, even on a long-bodied pet with no collar.
  ellipse(20, 25, 6, 6, C.outline)
  ellipse(20, 25, 5, 5, C.shadow)
  ellipse(19, 27, 3, 3, C.cream)
  if (kind === 'bird') {
    for (const side of [-1, 1]) {
      const wing = 20 + side * 6
      ellipse(wing, 30, 3, 6, C.outline)
      ellipse(wing, 29, 2, 4, C.base)
      rect(wing - 1, 28, 2, 3, C.light)
    }
  }

  // Front paws with toes
  for (const x of [15, 23]) {
    ellipse(x, 36, 3, 2, C.outline)
    ellipse(x, 36, 2, 1, C.cream)
    set(x, 37, C.shadow)
  }

  // Ears behind the head: the head covers the base so there is no seam.
  const ears = pet.breed.ears
  const ear = (side, phase) => {
    const x = side < 0 ? 11 : 29
    const dir = side < 0 ? -1 : 1
    const twitch = earTwitch * dir
    if (ears === 'floppy') {
      if (phase !== 'front') return
      ellipse(x + dir * 2 + twitch, headY + 3, 4, 6, C.outline)
      ellipse(x + dir * 2 + twitch, headY + 3, 3, 5, C.shadow)
      ellipse(x + dir * 2 + twitch, headY + 5, 2, 3, C.base)
    } else if (ears === 'pointy' || ears === 'huge') {
      if (phase !== 'back') return
      const big = ears === 'huge'
      // Share the temple edge with the cheek instead of ending on a flat ear base.
      const point = (leftX, y) => [side < 0 ? leftX + twitch : 40 - leftX + twitch, y]
      const temple = point(big ? 7 : 9, 10)
      const brow = point(18, 9)
      const cheek = point(11, 18)
      triangle(point(big ? 5 : 9, big ? 0 : 1), temple, brow, C.outline)
      triangle(temple, cheek, brow, C.outline)
      const fold = point(big ? 8 : 10, 10)
      const innerBrow = point(17, 9)
      triangle(point(big ? 6 : 10, 3), fold, innerBrow, C.shadow)
      triangle(fold, point(12, 17), innerBrow, C.base)
      triangle(point(big ? 7 : 11, 5), point(big ? 9 : 11, 10), point(16, 9), C.cream)
    } else if (ears === 'round') {
      if (phase !== 'back') return
      ellipse(x + twitch, headY - 6, 4, 3, C.outline)
      ellipse(x + twitch, headY - 6, 3, 2, C.shadow)
      ellipse(x + twitch, headY - 6, 2, 1, C.base)
    } else if (ears === 'long') {
      if (pet.breed.id === 'lop') {
        if (phase !== 'front') return
        ellipse(x + dir + twitch, 14, 3, 8, C.outline)
        ellipse(x + dir + twitch, 14, 2, 7, C.base)
        ellipse(x + dir + twitch, 15, 1, 5, C.shadow)
        return
      }
      if (phase !== 'back') return
      ellipse(x + twitch, 9, 3, 8, C.outline)
      ellipse(x + twitch, 9, 2, 7, C.base)
      ellipse(x + twitch, 8, 1, 5, C.cream)
    } else if (ears === 'gill') {
      if (phase !== 'front') return
      ellipse(x + dir * 2, headY, 3, 4, C.shadow)
      for (let i = 0; i < 3; i++) {
        ellipse(x + dir * (4 + i), headY - 4 + i * 3, 2, 1.5, C.outline)
        ellipse(x + dir * (4 + i), headY - 4 + i * 3, 1, 1, C.light)
      }
    } else if (ears === 'tuft') {
      if (phase !== 'back') return
      if (kind === 'bird') {
        const root = side < 0 ? 18 : 21
        triangle([root, 9], [root + 2, 9], [root + 5, side < 0 ? 1 : 3], C.shadow)
        triangle([root, 8], [root + 1, 8], [root + 5, side < 0 ? 1 : 3], C.light)
      } else {
        triangle([x, headY], [x + dir * 2, 2], [x - dir * 5, headY - 5], C.outline)
        triangle([x - dir, headY - 2], [x + dir, 5], [x - dir * 4, headY - 5], C.shadow)
      }
    }
  }
  ear(-1, 'back')
  ear(1, 'back')

  // Head
  ellipse(20, headY, headRx, headRy, C.outline)
  ellipse(20, headY - 1, headRx - 1, headRy - 1, C.base)
  ellipse(17, headY - 3, headRx - 4, headRy - 4, C.light)
  ellipse(24, headY + 4, 5, 3, C.shadow)

  ear(-1, 'front')
  ear(1, 'front')

  // Cheek fur gives cats a wider face than dogs.
  if (kind === 'feline') {
    for (const side of [-1, 1]) {
      const x = side < 0 ? 9 : 31
      triangle([x, headY + 1], [x + side * -3, headY + 5], [x + side * 1, headY + 7], C.outline)
      triangle([x, headY + 2], [x + side * -2, headY + 5], [x + side * 1, headY + 6], C.base)
    }
  }

  // Markings
  const markings = pet.breed.markings
  if (markings === 'mask') {
    ellipse(15, headY - 1, 6, 4, C.shadow)
    ellipse(25, headY - 1, 6, 4, C.shadow)
    rect(19, headY - 4, 2, 3, C.cream)
    ellipse(15, headY - 1, 3, 2, C.cream)
    ellipse(25, headY - 1, 3, 2, C.cream)
  } else if (markings === 'stripe') {
    for (let i = 0; i < 3; i++) rect(16 + i * 3, headY - 8, 1, 5, C.shadow)
    rect(17, headY - 2, 6, 1, C.shadow)
  } else if (markings === 'patches') {
    ellipse(13, headY - 4, 3, 2, C.light)
    ellipse(27, headY + 2, 3, 2, C.light)
    ellipse(16, bodyY - 1, 3, 2, C.light)
  } else if (markings === 'spots') {
    for (const [x, y] of [[13, 10], [26, 11], [16, 20], [25, 19], [15, 31], [25, 33]]) ellipse(x, y, 1, 1, C.shadow)
  }

  // Muzzle and nose
  const muzzleY = headY + 5
  if (kind === 'bird') {
    triangle([18, headY + 2], [22, headY + 2], [20, headY + 8], '#e8a24b')
    triangle([19, headY + 3], [21, headY + 3], [20, headY + 6], '#f6c16e')
    set(20, headY + 7, '#b56c33')
  } else if (kind === 'feline') {
    ellipse(20, muzzleY, 4, 3, C.cream)
    triangle([18, muzzleY - 1], [21, muzzleY - 1], [19.5, muzzleY + 2], NOSE_PINK)
    set(19, muzzleY + 3, C.outline)
    set(21, muzzleY + 3, C.outline)
    set(20, muzzleY + 2, C.outline)
    set(19, muzzleY + 4, C.outline)
    set(21, muzzleY + 4, C.outline)
  } else if (kind === 'canine') {
    ellipse(20, muzzleY, 5, 4, C.cream)
    rect(19, muzzleY - 2, 3, 2, NOSE_DARK)
    set(19, muzzleY - 2, '#6b5260')
    set(20, muzzleY, C.outline)
    set(18, muzzleY + 1, C.outline)
    set(19, muzzleY + 2, C.outline)
    set(20, muzzleY + 1, C.outline)
    set(21, muzzleY + 2, C.outline)
    set(22, muzzleY + 1, C.outline)
    rect(19, muzzleY + 3, 2, 2, '#d9828d')
    set(19, muzzleY + 3, '#f2b5bb')
  } else if (kind === 'rabbit') {
    ellipse(20, muzzleY, 3, 2, C.cream)
    rect(19, muzzleY - 1, 2, 1, NOSE_PINK)
    rect(19, muzzleY + 1, 1, 2, EYE_WHITE)
    rect(21, muzzleY + 1, 1, 2, EYE_WHITE)
  } else if (kind === 'rodent') {
    ellipse(20, muzzleY, 6, 3, C.cream)
    rect(18, muzzleY - 2, 5, 2, NOSE_DARK)
    rect(19, muzzleY + 1, 3, 1, C.outline)
  } else if (kind === 'amphibian') {
    ellipse(20, muzzleY, 4, 2, C.cream)
    set(18, muzzleY, C.outline)
    set(22, muzzleY, C.outline)
    for (const x of [16, 17, 18, 19, 20, 21, 22, 23]) set(x, muzzleY + 2, C.outline)
    set(15, muzzleY + 1, C.outline)
    set(24, muzzleY + 1, C.outline)
  } else if (kind === 'mustelid') {
    ellipse(20, muzzleY, 4, 3, C.cream)
    rect(19, muzzleY - 1, 2, 2, NOSE_DARK)
    rect(18, muzzleY + 1, 5, 1, C.outline)
  } else {
    ellipse(20, muzzleY, 4, 3, C.cream)
    rect(19, muzzleY - 1, 2, 1, NOSE_DARK)
    rect(18, muzzleY + 1, 5, 1, C.outline)
  }

  // Whiskers
  if (kind === 'feline' || kind === 'mustelid') {
    rect(7, muzzleY - 1, 6, 1, C.cream)
    rect(7, muzzleY + 2, 6, 1, C.cream)
    rect(27, muzzleY - 1, 6, 1, C.cream)
    rect(27, muzzleY + 2, 6, 1, C.cream)
  }

  // Eyes
  const eyeY = headY - 3
  const eyeStyle = kind === 'feline' ? 'slit' : kind === 'rodent' ? 'sleepy' : 'round'
  const drawEye = (x, color) => {
    rect(x + 1, eyeY, 2, 1, C.outline)
    rect(x, eyeY + 1, 4, 2, C.outline)
    rect(x + 1, eyeY + 3, 2, 1, C.outline)
    rect(x + 1, eyeY + 1, 2, 2, color)
    set(x + 1, eyeY + 1, EYE_WHITE)
    if (eyeStyle === 'slit') set(x + 2, eyeY + 2, '#241a26')
    if (eyeStyle === 'sleepy') rect(x + 1, eyeY + 1, 2, 1, C.shadow)
  }
  drawEye(13, eye)
  drawEye(24, eye2)

  // Collar and tag
  if (pet.collar.color) {
    rect(13, 26, 14, 2, C.outline)
    rect(13, 26, 14, 1, pet.collar.color)
    rect(19, 28, 3, 3, '#f4d06f')
    set(20, 29, '#fff2b8')
  }

  // Accessories
  const accessory = pet.accessory
  if (accessory.id === 'bandana') {
    triangle([13, 27], [27, 27], [20, 35], C.outline)
    triangle([14, 28], [26, 28], [20, 33], accessory.color)
    set(18, 30, '#ffffff55')
  } else if (accessory.id === 'scarf') {
    rect(13, 26, 14, 3, C.outline)
    // Break up the enlarged pixel band so the scarf reads as fabric,
    // rather than a UI rule crossing the companion's body.
    rect(14, 26, 12, 1, accessory.color)
    rect(13, 27, 14, 1, accessory.color)
    set(15, 26, '#fff2b8')
    set(16, 26, accessory.color)
    rect(23, 28, 4, 7, C.outline)
    rect(24, 28, 2, 5, accessory.color)
    set(24, 29, '#fff2b8')
    set(25, 29, accessory.color)
    rect(23, 34, 4, 2, C.outline)
    rect(24, 34, 2, 1, accessory.color)
  } else if (accessory.id === 'flower') {
    for (const [x, y] of [[29, 8], [33, 8], [31, 6], [31, 10]]) rect(x, y, 2, 2, accessory.color)
    rect(31, 8, 2, 2, '#f4d06f')
  } else if (accessory.id === 'goggles') {
    rect(11, eyeY - 1, 18, 2, '#3a3240')
    // Keep the lenses on the same centers as the two eyes. The old right
    // lens was three pixels too far inward, which made #2 look cross-eyed.
    for (const [x, lensEye] of [[14, eye], [25, eye2]]) {
      ellipse(x, eyeY + 1, 4, 3, C.outline)
      ellipse(x, eyeY + 1, 3, 2, accessory.color)
      set(x, eyeY + 1, lensEye)
      set(x + 1, eyeY + 2, lensEye)
      set(x - 1, eyeY, '#ffffffcc')
    }
    rect(18, eyeY, 4, 1, '#3a3240')
  } else if (accessory.id === 'star') {
    for (const [x, y] of [[19, 31], [21, 31], [20, 30], [20, 32], [20, 31]]) rect(x, y, 1, 1, accessory.color)
  } else if (accessory.id === 'leaf') {
    ellipse(31, 9, 3, 2, '#5d7d43')
    ellipse(31, 9, 2, 1, accessory.color)
    rect(29, 10, 1, 3, '#5d7d43')
  } else if (accessory.id === 'crown') {
    rect(14, 7, 12, 2, C.outline)
    rect(14, 7, 12, 1, accessory.color)
    for (const x of [15, 19, 23]) triangle([x, 7], [x + 2, 7], [x + 1, 3], accessory.color)
    set(20, 7, '#fff2b8')
  } else if (accessory.id === 'halo') {
    rect(16, 2, 9, 1, '#ffe9a0')
    rect(16, 6, 9, 1, '#e7b75f')
    for (const x of [13, 25]) {
      rect(x, 3, 3, 1, '#ffe9a0')
      rect(x, 5, 3, 1, '#e7b75f')
    }
    for (const [x, y] of [[13, 4], [27, 4], [20, 2]]) set(x, y, '#fff6c8')
  }

  // Founder grails get a signature that remains readable at thumbnail size.
  if (pet.id === 777) {
    const water = '#76e0cf'
    for (const [x, y] of [[5, 12], [34, 15], [7, 29], [32, 31], [10, 4], [29, 5]]) {
      set(x, y, water); set(x + 1, y, '#b9f2df')
    }
    // Make the axolotl gills unmistakable instead of letting the generic
    // head silhouette read as a small golden mammal.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        set(10 + (side < 0 ? -i : i), 12 + i, water)
        set(9 + (side < 0 ? -i : i), 12 + i, '#b9f2df')
      }
    }
  } else if (pet.id === 2222) {
    const laurel = '#a7cf75'
    for (const [x, y] of [[9, 9], [10, 7], [12, 6], [28, 6], [30, 7], [31, 9]]) set(x, y, laurel)
    for (const [x, y] of [[5, 18], [4, 20], [35, 18], [36, 20], [7, 25], [33, 25]]) {
      set(x, y, '#ffe9a0'); set(x, y + 1, '#f0c35c')
    }
  }

  // Hand-set mythic flourishes
  if (pet.species.id === 'mythic') {
    if (pet.breed.id === 'phoenix') {
      for (const [x, y] of [[16, 4], [18, 2], [20, 3], [22, 2], [24, 4], [19, 6], [21, 6]]) {
        set(x, y, '#f6a14a')
        set(x, y + 1, '#ffd36a')
      }
    } else if (pet.breed.id === 'golden-hound') {
      for (const [x, y] of [[11, 10], [12, 9], [10, 12], [29, 10], [28, 9], [30, 12]]) set(x, y, '#b6d76a')
      for (const [x, y] of [[7, 6], [33, 5], [6, 22], [34, 21]]) set(x, y, '#ffe9a0')
    } else if (pet.breed.id === 'cerberus') {
      for (const [side, x] of [[-1, 8], [1, 32]]) {
        ellipse(x, 27, 4, 4, C.outline)
        ellipse(x, 27, 3, 3, C.shadow)
        triangle([x - 3, 25], [x - 4, 21], [x - 1, 24], C.outline)
        triangle([x + 3, 25], [x + 4, 21], [x + 1, 24], C.outline)
        set(x + side, 26, eye)
        set(x - side, 26, eye2)
        set(x, 28, NOSE_DARK)
      }
    }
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
