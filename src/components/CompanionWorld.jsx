import React, { useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionWorld.css'

const WORLD_WIDTH = 2400
const VIEW_HEIGHT = 520
const START = { x: 80, y: 350 }
const PLAYER = { width: 58, height: 72 }
const GRAVITY = 0.72
const SPEED = 4.5
const JUMP = -13
const platforms = [
  { x: 0, y: 430, w: 430, h: 90, zone: 'temple' },
  { x: 500, y: 390, w: 250, h: 130, zone: 'temple' },
  { x: 820, y: 330, w: 250, h: 190, zone: 'temple' },
  { x: 1135, y: 430, w: 360, h: 90, zone: 'pond' },
  { x: 1535, y: 365, w: 260, h: 155, zone: 'pond' },
  { x: 1840, y: 300, w: 210, h: 220, zone: 'kennel' },
  { x: 2100, y: 430, w: 300, h: 90, zone: 'kennel' },
]
const relics = [
  { x: 265, y: 370, icon: '🪙' }, { x: 625, y: 330, icon: '🔱' },
  { x: 930, y: 270, icon: '💎' }, { x: 1280, y: 370, icon: '🦴' },
  { x: 1660, y: 305, icon: '🌟' }, { x: 1935, y: 240, icon: '🏺' },
]
const puddles = [{ x: 370, y: 405, w: 55 }, { x: 1435, y: 405, w: 55 }, { x: 2210, y: 405, w: 65 }]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export default function CompanionWorld({ tokenId = 2, onQuit }) {
  const pet = petFor(tokenId)
  const [player, setPlayer] = useState(START)
  const [camera, setCamera] = useState(0)
  const [found, setFound] = useState([])
  const [hearts, setHearts] = useState(3)
  const [seconds, setSeconds] = useState(90)
  const [message, setMessage] = useState('Run right, collect relics, and reach the kennel gate.')
  const [won, setWon] = useState(false)
  const keys = useRef({})
  const state = useRef({ player: START, grounded: false, vy: 0, found: [], hearts: 3, won: false, lastHazard: 0 })

  const decorations = useMemo(() => [
    ['🏛️', 160, 315], ['🌿', 730, 330], ['🌙', 1080, 80], ['🌴', 1230, 330],
    ['🌊', 1470, 360], ['⛺', 1800, 250], ['🏠', 2150, 355],
  ], [])

  useEffect(() => {
    const down = event => {
      keys.current[event.key] = true
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'a', 'd', 'w', 'A', 'D', 'W'].includes(event.key)) event.preventDefault()
    }
    const up = event => { keys.current[event.key] = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useEffect(() => {
    if (won) return undefined
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [won])

  useEffect(() => {
    let frame
    const tick = () => {
      const current = state.current
      if (!current.won && seconds > 0) {
        const old = current.player
        const left = keys.current.ArrowLeft || keys.current.a || keys.current.A
        const right = keys.current.ArrowRight || keys.current.d || keys.current.D
        const jump = keys.current.ArrowUp || keys.current.w || keys.current.W || keys.current[' ']
        let next = { ...old, x: old.x + (right ? SPEED : left ? -SPEED : 0), y: old.y + current.vy }
        current.vy = (current.vy || 0) + GRAVITY
        next.x = clamp(next.x, 0, WORLD_WIDTH - PLAYER.width)
        current.grounded = false
        for (const platform of platforms) {
          const feet = next.y + PLAYER.height
          if (old.y + PLAYER.height <= platform.y && feet >= platform.y &&
            next.x + PLAYER.width > platform.x && next.x < platform.x + platform.w) {
            next.y = platform.y - PLAYER.height
            current.vy = 0
            current.grounded = true
          }
        }
        if (jump && current.grounded) current.vy = JUMP
        if (next.y > VIEW_HEIGHT + 80) {
          next = { ...START }
          current.vy = 0
          setMessage('Watch the gaps. The yard is built for jumping.')
        }
        const body = { x: next.x + 8, y: next.y + 8, w: PLAYER.width - 16, h: PLAYER.height - 10 }
        const hitPuddle = puddles.some(puddle => overlap(body, { ...puddle, y: 405, h: 18 }))
        if (hitPuddle && Date.now() - current.lastHazard > 1100) {
          current.lastHazard = Date.now()
          current.hearts -= 1
          setHearts(current.hearts)
          next = { ...START }
          current.vy = 0
          setMessage(current.hearts ? 'Puddle splash! Keep your paws dry.' : 'Too many splashes. Try the patrol again.')
          if (!current.hearts) current.won = true
        }
        const newFound = [...current.found]
        relics.forEach((relic, index) => {
          if (!newFound.includes(index) && overlap(body, { x: relic.x - 16, y: relic.y - 22, w: 32, h: 38 })) newFound.push(index)
        })
        if (newFound.length !== current.found.length) {
          current.found = newFound
          setFound(newFound)
          setMessage(`${newFound.length}/${relics.length} relics recovered. Keep running!`)
        }
        if (next.x > 2220 && current.found.length >= 4) {
          current.won = true
          setWon(true)
          setMessage('Patrol complete. The Companion brought Olympus home.')
        }
        current.player = next
        setPlayer(next)
        setCamera(clamp(next.x - 260, 0, WORLD_WIDTH - 900))
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [seconds])

  function restart() {
    state.current = { player: START, grounded: false, found: [], hearts: 3, won: false, lastHazard: 0, vy: 0 }
    setPlayer(START); setCamera(0); setFound([]); setHearts(3); setSeconds(90); setWon(false)
    setMessage('Run right, collect relics, and reach the kennel gate.')
  }

  return <main className="companion-world" aria-label="Companion sample world">
    <header className="companion-world-header">
      <button className="world-back" onClick={onQuit}>← Back to Safari</button>
      <div><div className="eyebrow">COMPANION WORLD · OLYMPUS CLEANUP RUN</div><h1>{pet.name}'s first patrol</h1></div>
      <div className="world-clock">{String(seconds).padStart(2, '0')}s</div>
    </header>
    <section className="companion-world-card">
      <div className="world-hud">
        <span>RELICS <b>{found.length}/6</b></span><span>PAWS <b>{'♥'.repeat(hearts)}{'♡'.repeat(3 - hearts)}</b></span><span>COMPANION <b>#{pet.id}</b></span>
      </div>
      <div className="world-viewport">
        <div className="world-level" style={{ transform: `translateX(-${camera}px)` }}>
          <div className="world-sky" /><div className="world-moon">☼</div><div className="world-cloud cloud-a">☁</div><div className="world-cloud cloud-b">☁</div>
          {decorations.map(([icon, x, y]) => <span className="world-decoration" style={{ left: x, top: y }} key={`${icon}-${x}`}>{icon}</span>)}
          {platforms.map((platform, index) => <div className={`world-platform ${platform.zone}`} style={{ left: platform.x, top: platform.y, width: platform.w, height: platform.h }} key={index}><i /></div>)}
          {relics.map((relic, index) => !found.includes(index) && <span className="world-relic" style={{ left: relic.x, top: relic.y }} key={index}>{relic.icon}</span>)}
          {puddles.map((puddle, index) => <span className="world-puddle" style={{ left: puddle.x, width: puddle.w }} key={index}>〰〰</span>)}
          <div className="world-gate" style={{ left: 2280 }}>🏠<small>KENNEL GATE</small></div>
          <div className={`world-player ${won ? 'world-winner' : ''}`} style={{ left: player.x, top: player.y }}><PetPortrait pet={pet} /></div>
        </div>
      </div>
      <p className={`world-message ${won ? 'world-success' : ''}`} role="status">{message}</p>
      <div className="world-mobile-controls"><button onPointerDown={() => { keys.current.ArrowLeft = true }} onPointerUp={() => { keys.current.ArrowLeft = false }}>◀</button><button onPointerDown={() => { keys.current[' '] = true }} onPointerUp={() => { keys.current[' '] = false }}>JUMP</button><button onPointerDown={() => { keys.current.ArrowRight = true }} onPointerUp={() => { keys.current.ArrowRight = false }}>▶</button></div>
      {(won || seconds === 0 || hearts === 0) && <button className="world-restart" onClick={restart}>{won ? 'RUN IT AGAIN' : 'TRY AGAIN'}</button>}
      <small className="world-help">A/D or ←/→ to run · W / ↑ / Space to jump · collect 4 relics and reach the kennel gate</small>
    </section>
  </main>
}
