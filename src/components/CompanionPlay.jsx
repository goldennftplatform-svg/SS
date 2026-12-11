import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPlay.css'

const MAX_THROWS = 6
const ANCHOR = { x: 25, y: 68 }
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export default function CompanionPlay({ tokenId = 2, onQuit }) {
  const pet = petFor(tokenId)
  const arenaRef = useRef(null)
  const animationRef = useRef(null)
  const dragRef = useRef(null)
  const [throwsLeft, setThrowsLeft] = useState(MAX_THROWS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [aim, setAim] = useState(null)
  const [flight, setFlight] = useState(null)
  const [message, setMessage] = useState('Pull the frisbee back. Release to let your companion chase it.')
  const [finished, setFinished] = useState(false)
  const [lastResult, setLastResult] = useState(null)

  const obstacles = useMemo(() => [
    { left: 52, top: 48, icon: '🌿' },
    { left: 70, top: 65, icon: '🪵' },
    { left: 84, top: 40, icon: '🪨' },
  ], [])

  useEffect(() => () => cancelAnimationFrame(animationRef.current), [])

  const finishThrow = useCallback((result) => {
    setFlight(null)
    setAim(null)
    setLastResult(result)
    setMessage(result.hit
      ? result.perfect ? 'PERFECT CATCH! Your companion nailed it.' : 'Catch! Pull a little farther for a perfect throw.'
      : 'Missed the catch zone. Pull back farther and aim higher.')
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
    const duration = 900
    const tick = (now) => {
      const progress = clamp((now - started) / duration, 0, 1)
      setFlight({ ...throwData, progress })
      if (progress < 1) animationRef.current = requestAnimationFrame(tick)
      else finishThrow({
        hit: throwData.accuracy <= 12,
        perfect: throwData.accuracy <= 5,
        points: throwData.accuracy <= 5 ? 300 : throwData.accuracy <= 12 ? 150 : 0,
      })
    }
    animationRef.current = requestAnimationFrame(tick)
  }, [finishThrow])

  const releaseThrow = useCallback((clientX, clientY) => {
    if (flight || finished || !arenaRef.current) return
    const rect = arenaRef.current.getBoundingClientRect()
    const pulledX = ((clientX - rect.left) / rect.width) * 100
    const pulledY = ((clientY - rect.top) / rect.height) * 100
    const pullX = clamp(ANCHOR.x - pulledX, 3, 22)
    const pullY = clamp(ANCHOR.y - pulledY, -12, 28)
    const power = clamp(Math.hypot(pullX, pullY), 4, 25)
    const endX = clamp(ANCHOR.x + power * 2.7, 38, 92)
    const endY = clamp(ANCHOR.y - (pullY / Math.max(power, 1)) * power * .85 - 5, 24, 72)
    const idealX = 68 + ((throwsLeft % 3) - 1) * 8
    const accuracy = Math.abs(endX - idealX) + Math.abs(endY - 48) * .35
    dragRef.current = null
    setAim(null)
    animateThrow({ endX, endY, power, accuracy })
  }, [animateThrow, finished, flight, throwsLeft])

  const beginPull = (event) => {
    if (flight || finished) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { pointerId: event.pointerId }
    setLastResult(null)
    setMessage('Nice. Pull back and watch the meter.')
  }

  const movePull = (event) => {
    if (!dragRef.current || flight || !arenaRef.current) return
    const rect = arenaRef.current.getBoundingClientRect()
    const pulledX = ((event.clientX - rect.left) / rect.width) * 100
    const pulledY = ((event.clientY - rect.top) / rect.height) * 100
    const pullX = clamp(ANCHOR.x - pulledX, 3, 22)
    const pullY = clamp(ANCHOR.y - pulledY, -12, 28)
    const power = clamp(Math.hypot(pullX, pullY), 0, 25)
    setAim({ x: clamp(pulledX, 6, ANCHOR.x), y: clamp(pulledY, 25, 82), power, angle: Math.atan2(-pullY, Math.max(pullX, 1)) * 180 / Math.PI })
  }

  const endPull = (event) => {
    if (!dragRef.current) return
    releaseThrow(event.clientX, event.clientY)
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onQuit?.()
      if (event.key === ' ' && !flight && !finished) {
        event.preventDefault()
        const rect = arenaRef.current?.getBoundingClientRect()
        if (rect) {
          const point = { x: rect.left + rect.width * .12, y: rect.top + rect.height * .47 }
          releaseThrow(point.x, point.y)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [finished, flight, onQuit, releaseThrow])

  const reset = () => {
    setThrowsLeft(MAX_THROWS)
    setScore(0)
    setCombo(0)
    setAim(null)
    setFlight(null)
    setFinished(false)
    setLastResult(null)
    setMessage('Pull the frisbee back. Release to let your companion chase it.')
  }

  const frisbee = aim
    ? { left: `${aim.x}%`, top: `${aim.y}%`, transform: 'translate(-50%, -50%)' }
    : flight
      ? {
          left: `${ANCHOR.x + (flight.endX - ANCHOR.x) * flight.progress}%`,
          top: `${ANCHOR.y + (flight.endY - ANCHOR.y) * flight.progress - Math.sin(flight.progress * Math.PI) * 20}%`,
          transform: `translate(-50%, -50%) rotate(${flight.progress * 540}deg)`,
        }
      : { left: `${ANCHOR.x}%`, top: `${ANCHOR.y}%`, transform: 'translate(-50%, -50%)' }

  const companionStyle = flight
    ? { left: `${ANCHOR.x + (flight.endX - ANCHOR.x) * flight.progress}%`, top: `${ANCHOR.y + (flight.endY - ANCHOR.y) * flight.progress}%` }
    : { left: `${ANCHOR.x}%`, top: `${ANCHOR.y}%` }

  return <main className="companion-play">
    <header className="companion-play-header">
      <button className="companion-play-back" onClick={onQuit}>← Collection</button>
      <div>
        <div className="companion-play-kicker">OLYMPUS COMPANION PLAY</div>
        <h1>Frisbee Run</h1>
      </div>
      <div className="companion-play-clock">{throwsLeft}/{MAX_THROWS}</div>
    </header>

    <section className="companion-play-card">
      <div className="companion-play-hud">
        <span>Score <b>{score}</b></span>
        <span>Chain <b className={combo > 1 ? 'chain-hot' : ''}>{combo}×</b></span>
        <span>Pull meter <b>{aim ? Math.round(aim.power / 25 * 100) : 0}%</b></span>
      </div>

      <div
        ref={arenaRef}
        className={`frisbee-arena ${flight ? 'is-flying' : ''} ${aim ? 'is-aiming' : ''}`}
        onPointerMove={movePull}
        onPointerUp={endPull}
        onPointerCancel={() => { dragRef.current = null; setAim(null) }}
        role="application"
        aria-label="Frisbee launcher. Pull the frisbee back and release to throw."
      >
        <div className="frisbee-sun" />
        <div className="frisbee-cloud cloud-one">▰</div>
        <div className="frisbee-cloud cloud-two">▰</div>
        <div className="frisbee-hill hill-back" />
        <div className="frisbee-hill hill-front" />
        {obstacles.map((obstacle, index) => <div key={index} className="frisbee-obstacle" style={{ left: `${obstacle.left}%`, top: `${obstacle.top}%` }} aria-hidden="true">{obstacle.icon}</div>)}
        <div className="catch-zone" style={flight ? { left: `${flight.endX}%`, top: `${flight.endY}%` } : undefined}><i />CATCH</div>
        <div className="trajectory" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => <i key={index} style={aim ? {
            left: `${ANCHOR.x + (aim.power * 2.7) * (index + 1) / 8}%`,
            top: `${ANCHOR.y - (aim.angle / 70) * (aim.power * 1.1) * (index + 1) / 8 - Math.sin((index + 1) / 8 * Math.PI) * 13}%`,
          } : { display: 'none' }} />)}
        </div>
        <div className={`frisbee-companion ${flight ? 'running' : ''}`} style={companionStyle}>
          <PetPortrait pet={pet} showBackground={false} className="frisbee-pet" />
          {!flight && !aim && <span className="throw-hint">PULL</span>}
        </div>
        <button className={`frisbee-disc ${aim ? 'being-pulled' : ''}`} style={frisbee} onPointerDown={beginPull} aria-label="Pull frisbee to aim">
          ◉
        </button>
        {aim && <div className="aim-readout"><b>{Math.round(aim.power / 25 * 100)}%</b> POWER <span>{Math.round(aim.angle)}°</span></div>}
        {lastResult && !flight && <div className={`throw-result ${lastResult.hit ? 'hit' : 'miss'}`}>{lastResult.hit ? `+${lastResult.points}` : 'MISS'}</div>}
      </div>

      <p className="companion-play-message" role="status">{message}</p>
      <div className="companion-play-actions">
        {finished
          ? <button className="throw-button" onClick={reset}>Run it back</button>
          : <button className="throw-button" onClick={() => {
              const rect = arenaRef.current?.getBoundingClientRect()
              if (rect) releaseThrow(rect.left + rect.width * .12, rect.top + rect.height * .47)
            }} disabled={!!flight}>Quick throw <span>SPACE</span></button>}
      </div>
      <small className="companion-play-help">Grab the frisbee · pull back to charge · release · your companion chases</small>
    </section>
  </main>
}
