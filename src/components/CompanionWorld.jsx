import React, { useEffect, useMemo, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionWorld.css'

const GATE = { x: 50, y: 88 }
const BASE_MARKS = [
  { x: 18, y: 28 }, { x: 76, y: 24 }, { x: 31, y: 61 },
  { x: 70, y: 58 }, { x: 50, y: 38 },
]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export default function CompanionWorld({ tokenId = 2, onQuit }) {
  const pet = petFor(tokenId)
  const marks = useMemo(() => BASE_MARKS.map((mark, index) => ({
    ...mark,
    x: clamp(mark.x + ((pet.id * (index + 3)) % 7) - 3, 10, 90),
    y: clamp(mark.y + ((pet.id * (index + 5)) % 5) - 2, 15, 76),
  })), [pet.id])
  const [player, setPlayer] = useState(GATE)
  const [collected, setCollected] = useState([])
  const [seconds, setSeconds] = useState(45)
  const [message, setMessage] = useState('Find the five golden pawprints.')
  const [won, setWon] = useState(false)

  useEffect(() => {
    if (won) return undefined
    const timer = window.setInterval(() => setSeconds(value => {
      if (value <= 1) {
        setMessage('The gate is closing. Try the patrol again.')
        return 0
      }
      return value - 1
    }), 1000)
    return () => window.clearInterval(timer)
  }, [won])

  useEffect(() => {
    const onKey = event => {
      const direction = {
        ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
        ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
        ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
        ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
      }[event.key]
      if (!direction || won || seconds <= 0) return
      event.preventDefault()
      move(direction[0], direction[1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [won, seconds]) // eslint-disable-line react-hooks/exhaustive-deps

  function move(dx, dy) {
    setPlayer(current => ({
      x: clamp(current.x + dx * 4, 7, 93),
      y: clamp(current.y + dy * 4, 12, 91),
    }))
  }

  function sniff() {
    if (won || seconds <= 0) return
    const next = marks.findIndex((mark, index) => !collected.includes(index) && distance(player, mark) < 9)
    if (next < 0) {
      setMessage('Nothing here. Follow the golden pawprint trail.')
      return
    }
    const found = [...collected, next]
    setCollected(found)
    setMessage(found.length === marks.length
      ? 'All pawprints found. Return to the Olympus gate!'
      : `Pawprint found · ${marks.length - found.length} left.`)
  }

  function returnToGate() {
    if (collected.length < marks.length) {
      setMessage('The gate is still locked. Find every pawprint first.')
      return
    }
    if (distance(player, GATE) > 12) {
      setMessage('Head back to the green Olympus gate.')
      return
    }
    setWon(true)
    setMessage('Patrol complete. The Companion is home.')
  }

  return <main className="companion-world" aria-label="Companion sample world">
    <header className="companion-world-header">
      <button className="world-back" onClick={onQuit}>← Back to Safari</button>
      <div>
        <div className="eyebrow">COMPANION WORLD · SAMPLE PATROL</div>
        <h1>{pet.name}'s Olympus Yard</h1>
      </div>
      <div className="world-clock">{String(seconds).padStart(2, '0')}s</div>
    </header>
    <section className="companion-world-card">
      <div className="world-hud">
        <span>PAWPRINTS <b>{collected.length}/{marks.length}</b></span>
        <span>COMPANION <b>#{pet.id}</b></span>
      </div>
      <div className="world-arena">
        <div className="world-sky" />
        <div className="world-mountain mountain-a" />
        <div className="world-mountain mountain-b" />
        <div className="world-yard" />
        <div className="world-gate" style={{ left: `${GATE.x}%`, top: `${GATE.y}%` }}>⛩️</div>
        {marks.map((mark, index) => !collected.includes(index) &&
          <span className="world-pawprint" key={index} style={{ left: `${mark.x}%`, top: `${mark.y}%` }}>🐾</span>)}
        <div className={`world-companion ${won ? 'world-winner' : ''}`} style={{ left: `${player.x}%`, top: `${player.y}%` }}>
          <PetPortrait pet={pet} />
        </div>
      </div>
      <p className={`world-message ${won ? 'world-success' : ''}`} role="status">{message}</p>
      <div className="world-controls">
        <div className="world-dpad" aria-label="Movement controls">
          <button aria-label="Move up" onClick={() => move(0, -1)}>▲</button>
          <button aria-label="Move left" onClick={() => move(-1, 0)}>◀</button>
          <button aria-label="Move down" onClick={() => move(0, 1)}>▼</button>
          <button aria-label="Move right" onClick={() => move(1, 0)}>▶</button>
        </div>
        <button className="world-action" onClick={sniff}>SNIFF 🐾</button>
        <button className="world-action world-gate-button" onClick={returnToGate}>RETURN TO GATE</button>
      </div>
      <small className="world-help">Move with WASD / arrow keys or the buttons. Find every pawprint, then return to the gate.</small>
    </section>
  </main>
}
