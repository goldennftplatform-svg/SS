import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPlay.css'

const MAX_THROWS = 6
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export default function CompanionPlay({ tokenId = 2, onQuit }) {
  const pet = petFor(tokenId)
  const arenaRef = useRef(null)
  const frameRef = useRef(null)
  const dragRef = useRef(null)
  const [throwsLeft, setThrowsLeft] = useState(MAX_THROWS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [flight, setFlight] = useState(null)
  const [message, setMessage] = useState('Drag from your companion, then release to throw.')
  const [finished, setFinished] = useState(false)
  const [lastResult, setLastResult] = useState(null)

  const obstacles = useMemo(() => [
    { left: 48, top: 42, icon: '🌿', label: 'shrub' },
    { left: 70, top: 63, icon: '🪵', label: 'log' },
    { left: 82, top: 35, icon: '🪨', label: 'rock' },
  ], [])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const finishThrow = useCallback((result) => {
    setFlight(null)
    setLastResult(result)
    setMessage(result.hit
      ? result.perfect ? 'PERFECT CATCH! The crowd wants an encore.' : 'Nice catch. Keep the chain alive.'
      : 'Missed it—but your companion is already turning around.')
    setScore(value => value + result.points)
    setCombo(value => result.hit ? value + 1 : 0)
    setThrowsLeft(value => {
      const next = value - 1
      if (next <= 0) setFinished(true)
      return next
    })
  }, [])

  const animateThrow = useCallback((throwData) => {
    const started = performance.now()
    const duration = 720
    const tick = (now) => {
      const progress = clamp((now - started) / duration, 0, 1)
      setFlight({ ...throwData, progress })
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
      else {
        const perfect = throwData.distance < 7
        finishThrow({
          hit: throwData.distance <= 13,
          perfect,
          points: throwData.distance <= 13 ? (perfect ? 300 : 150) : 0,
        })
      }
    }
    frameRef.current = requestAnimationFrame(tick)
  }, [finishThrow])

  const throwFrisbee = useCallback((clientX, clientY) => {
    if (flight || finished || throwsLeft <= 0 || !arenaRef.current) return
    const rect = arenaRef.current.getBoundingClientRect()
    const endX = clamp(((clientX - rect.left) / rect.width) * 100, 34, 92)
    const endY = clamp(((clientY - rect.top) / rect.height) * 100, 23, 70)
    const startX = 25
    const startY = 67
    const distance = Math.abs(endX - 73)
    const targetX = clamp(endX, 38, 92)
    const targetY = clamp(endY, 28, 70)
    animateThrow({ startX, startY, endX: targetX, endY: targetY, distance })
  }, [animateThrow, finished, flight, throwsLeft])

  const beginDrag = (event) => {
    if (flight || finished) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY }
    setMessage('Aim for the glowing catch zone.')
  }

  const endDrag = (event) => {
    if (!dragRef.current) return
    const start = dragRef.current
    dragRef.current = null
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 22) {
      setMessage('Pull farther, then release to throw.')
      return
    }
    throwFrisbee(event.clientX, event.clientY)
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onQuit?.()
      if (event.key === ' ' && !flight && !finished) {
        event.preventDefault()
        const rect = arenaRef.current?.getBoundingClientRect()
        if (rect) throwFrisbee(rect.left + rect.width * .73, rect.top + rect.height * .48)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [finished, flight, onQuit, throwFrisbee])

  const reset = () => {
    setThrowsLeft(MAX_THROWS)
    setScore(0)
    setCombo(0)
    setFlight(null)
    setFinished(false)
    setLastResult(null)
    setMessage('Drag from your companion, then release to throw.')
  }

  const frisbeeStyle = flight ? {
    left: `${flight.startX + (flight.endX - flight.startX) * flight.progress}%`,
    top: `${flight.startY + (flight.endY - flight.startY) * flight.progress - Math.sin(flight.progress * Math.PI) * 18}%`,
    transform: `translate(-50%, -50%) rotate(${flight.progress * 420}deg)`,
  } : {}

  return <main className="companion-play">
    <header className="companion-play-header">
      <button className="companion-play-back" onClick={onQuit}>← Collection</button>
      <div>
        <div className="companion-play-kicker">OLYMPUS COMPANION PLAY</div>
        <h1>Frisbee Run</h1>
      </div>
      <div className="companion-play-clock" aria-label={`${throwsLeft} throws left`}>{throwsLeft}/{MAX_THROWS}</div>
    </header>

    <section className="companion-play-card">
      <div className="companion-play-hud">
        <span>Score <b>{score}</b></span>
        <span>Chain <b className={combo > 1 ? 'chain-hot' : ''}>{combo}×</b></span>
        <span>Companion <b>#{String(pet.id).padStart(4, '0')}</b></span>
      </div>

      <div
        ref={arenaRef}
        className={`frisbee-arena ${flight ? 'is-flying' : ''}`}
        onPointerDown={beginDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => { dragRef.current = null }}
        role="application"
        aria-label="Frisbee throw arena. Drag to aim and release."
      >
        <div className="frisbee-sun" />
        <div className="frisbee-cloud cloud-one">▰</div>
        <div className="frisbee-cloud cloud-two">▰</div>
        <div className="frisbee-hill hill-back" />
        <div className="frisbee-hill hill-front" />
        {obstacles.map(obstacle => <div key={obstacle.label} className="frisbee-obstacle" style={{ left: `${obstacle.left}%`, top: `${obstacle.top}%` }} aria-hidden="true">{obstacle.icon}</div>)}
        <div className="catch-zone" style={flight ? { left: `${flight.endX}%`, top: `${flight.endY}%` } : undefined}><i />CATCH</div>
        <div className={`frisbee-companion ${flight ? 'running' : ''}`} style={flight ? { left: `${flight.startX + (flight.endX - flight.startX) * flight.progress}%`, top: `${flight.startY + (flight.endY - flight.startY) * flight.progress}%` } : undefined}>
          <PetPortrait pet={pet} className="frisbee-pet" />
          {!flight && <span className="throw-hint">DRAG</span>}
        </div>
        {flight && <div className="frisbee-disc" style={frisbeeStyle}>◉</div>}
        {lastResult && !flight && <div className={`throw-result ${lastResult.hit ? 'hit' : 'miss'}`}>{lastResult.hit ? `+${lastResult.points}` : 'MISS'}</div>}
      </div>

      <p className="companion-play-message" role="status">{message}</p>
      <div className="companion-play-actions">
        {!finished && <button className="throw-button" onClick={() => {
          const rect = arenaRef.current?.getBoundingClientRect()
          if (rect) throwFrisbee(rect.left + rect.width * .73, rect.top + rect.height * .48)
        }} disabled={!!flight}>Throw frisbee <span>SPACE</span></button>}
        {finished && <button className="throw-button" onClick={reset}>Run it back</button>}
      </div>
      <small className="companion-play-help">Drag toward the catch zone · dodge the shrubs · perfect catches build the chain</small>
    </section>
  </main>
}
