import React, { useLayoutEffect, useRef } from 'react'
import { resizePixelCanvas } from '../game/pixelCanvas.js'
import { scenery } from '../game/routeScenery.js'

export default function YardScenery({ realm, night }) {
  const ground = useRef(null)
  useLayoutEffect(() => {
    const canvas = ground.current
    const ctx = canvas.getContext('2d')
    const { hash } = scenery(realm)
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h) return
      resizePixelCanvas(canvas, ctx, w, h)
      const rect = (color, x, y, width, height) => {
        ctx.fillStyle = color
        ctx.fillRect(x, y, width, height)
      }
      const wall = ['#a88783','#be9b8b','#d3b29a','#e9c8a6']
      const grass = night ? ['#304654','#39525a','#4a655e'] : ['#37684a','#427854','#599163']
      rect(grass[1], 0, 0, w, h)
      for (let row = 0; row * 24 < h; row++) {
        for (let col = 0; col * 32 < w; col++) {
          const seed = row * 1024 + col
          const x = col * 32 + Math.floor(hash(seed, 1) * 24)
          const y = row * 24 + Math.floor(hash(seed, 2) * 16)
          rect(grass[0], x, y + 3, 9, 2)
          rect(grass[2], x + 2, y, 2, 4)
          rect(grass[2], x + 6, y + 1, 2, 3)
          if (hash(seed, 3) > .92) rect(night ? '#9da6c6' : '#ddbf75', x + 3, y - 2, 2, 2)
        }
      }
      rect('#223a3b', 0, 19, w, 7)
      rect('#64515e', 0, 0, w, 21)
      for (let row = 0; row < 3; row++) {
        for (let x = -row * 9; x < w; x += 22) {
          rect(wall[Math.floor(hash(x, row) * wall.length)], x, row * 6 + 3, 20, 5)
        }
      }
      rect('#f3d4a1', 0, 0, w, 3)
      rect('#825f66', 0, 20, w, 3)
      for (let x = 22; x < w; x += 74) {
        rect('#826375', x, 0, 13, 23)
        rect('#eed7b3', x, 0, 8, 22)
        rect('#ffedc8', x - 2, 0, 16, 4)
      }
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [realm, night])

  return <canvas className="courtyard-ground" ref={ground} aria-hidden="true" />
}
