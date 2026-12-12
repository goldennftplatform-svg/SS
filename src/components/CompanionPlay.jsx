import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPlay.css'

const MAX_THROWS = 6
const ANCHOR = { x: 25, y: 68 }
const CHASE_START = { x: 16, y: 72 }
const CATCH_TARGET = { x: 73, y: 48 }
const OBSTACLE_TARGETS = [
  { x: 62, y: 56 },
  { x: 70, y: 62 },
  { x: 78, y: 50 },
  { x: 82, y: 64 },
  { x: 66, y: 54 },
  { x: 74, y: 58 },
]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const targetFor = (level, throwNumber) => level === 'obstacle'
  ? OBSTACLE_TARGETS[throwNumber % OBSTACLE_TARGETS.length]
  : CATCH_TARGET
const LEVELS = {
  classic: { name: 'Classic Fetch', kicker: 'CATCH · CHAIN · SCORE', objective: 'Catch 4 frisbees to earn the Park Pup badge.', reward: 'PARK PUP BADGE', obstacles: [
    { left: 52, top: 48, type: 'shrub', label: 'SHRUB' },
    { left: 70, top: 65, type: 'log', label: 'LOG' },
    { left: 84, top: 40, type: 'rock', label: 'ROCK' },
  ] },
  obstacle: { name: 'Obstacle Course', kicker: 'JUMP · DODGE · FETCH', objective: 'Clear 4 of 6 gates without crashing.', reward: 'CLEAN RUN BADGE', obstacles: [
    { left: 52, top: 35, type: 'shrub', label: 'SHRUB' },
    { left: 61, top: 64, type: 'log', label: 'LOG' },
    { left: 72, top: 38, type: 'rock', label: 'ROCK' },
    { left: 81, top: 54, type: 'log', label: 'LOG' },
  ] },
  power: { name: 'Power Up Mode', kicker: 'SPEED · MAGNET · SHIELD', objective: 'Chain catches and double your park score.', reward: 'ZOOMIES BADGE', obstacles: [
    { left: 61, top: 66, type: 'shrub', label: 'SHRUB' },
    { left: 87, top: 39, type: 'rock', label: 'ROCK' },
  ] },
}

export default function CompanionPlay({ tokenId = 2, level = 'classic', bestScore = 0, masteryLevel = 1, onQuit, onFinish }) {
  const pet = petFor(tokenId)
  const levelData = LEVELS[level] || LEVELS.classic
  const arenaRef = useRef(null)
  const animationRef = useRef(null)
  const dragRef = useRef(null)
  const [throwsLeft, setThrowsLeft] = useState(MAX_THROWS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [aim, setAim] = useState(null)
  const [flight, setFlight] = useState(null)
  const [message, setMessage] = useState('TOUCH THE DISC · DRAG LEFT · RELEASE')
  const [finished, setFinished] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const [parkEvent, setParkEvent] = useState('')
  const [catches, setCatches] = useState(0)
  const [perfectCatches, setPerfectCatches] = useState(0)
  const roundCompleteRef = useRef(false)

  const obstacles = useMemo(() => levelData.obstacles, [levelData])
  const activeTarget = targetFor(level, MAX_THROWS - throwsLeft)
  const parkDogs = useMemo(() => {
    const dogs = []
    let token = Math.floor(Math.random() * 2222) + 1
    while (dogs.length < 3) {
      const candidate = petFor(token)
      if (candidate.species.kind === 'canine' && candidate.id !== pet.id && !dogs.some(item => item.pet.id === candidate.id)) {
        dogs.push({
          pet: candidate,
          left: [42, 61, 87][dogs.length],
          top: [39, 72, 57][dogs.length],
          delay: `${dogs.length * -0.7}s`,
        })
      }
      token = (token + 137) % 2222 + 1
    }
    return dogs
  }, [pet.id])

  useEffect(() => () => cancelAnimationFrame(animationRef.current), [])

  const finishThrow = useCallback((result) => {
    setFlight(null)
    setAim(null)
    setLastResult(result)
    setParkEvent(result.obstacleHit ? 'CRASH!' : result.hit ? (result.perfect ? 'PACK CHEER!' : 'NICE CATCH!') : 'FRISBEE DOWN')
    setMessage(result.hit
      ? result.perfect ? 'PERFECT CATCH! Your companion nailed it.' : 'Catch! Pull a little farther for a perfect throw.'
      : result.obstacleHit
        ? 'OBSTACLE HIT! Use the clear lane and aim for the next gate.'
        : 'Missed the catch zone. Pull back farther and aim higher.')
    setScore(value => value + result.points)
    setCombo(value => result.hit ? value + 1 : 0)
    setCatches(value => value + (result.hit ? 1 : 0))
    setPerfectCatches(value => value + (result.perfect ? 1 : 0))
    setThrowsLeft(value => {
      const next = value - 1
      if (next <= 0) {
        setFinished(true)
        if (!roundCompleteRef.current) {
          roundCompleteRef.current = true
          onFinish?.({
            score: score + result.points,
            combo: Math.max(combo, result.hit ? combo + 1 : 0),
            catches: catches + (result.hit ? 1 : 0),
            perfectCatches: perfectCatches + (result.perfect ? 1 : 0),
          })
        }
      }
      return next
    })
  }, [catches, combo, onFinish, perfectCatches, score])

  const animateThrow = useCallback((throwData) => {
    const started = performance.now()
    const duration = throwData.duration
    const tick = (now) => {
      const progress = clamp((now - started) / duration, 0, 1)
      setFlight({ ...throwData, progress })
      if (progress < 1) animationRef.current = requestAnimationFrame(tick)
      else finishThrow({
        hit: !throwData.obstacleHit && throwData.accuracy <= 38,
        perfect: !throwData.obstacleHit && throwData.accuracy <= 12,
        obstacleHit: throwData.obstacleHit,
        points: throwData.obstacleHit
          ? 0
          : (level === 'obstacle'
            ? (throwData.accuracy <= 12 ? 500 : throwData.accuracy <= 24 ? 300 : 100)
            : (throwData.accuracy <= 12 ? 300 : throwData.accuracy <= 38 ? 150 : 0)) * (level === 'power' ? 2 : 1),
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
    const accuracy = Math.hypot(endX - activeTarget.x, (endY - activeTarget.y) * .7)
    const obstacleHit = level === 'obstacle' && obstacles.some(obstacle => {
      const radius = obstacle.type === 'log' ? 4.5 : obstacle.type === 'rock' ? 4 : 3.5
      for (let step = 0; step <= 12; step += 1) {
        const progress = step / 12
        if (progress < .18 || progress > .9) continue
        const x = ANCHOR.x + (endX - ANCHOR.x) * progress
        const y = ANCHOR.y + (endY - ANCHOR.y) * progress - Math.sin(progress * Math.PI) * 19
        if (Math.hypot(x - obstacle.left, (y - obstacle.top) * .8) <= radius) return true
      }
      return false
    })
    const motion = [
      { arc: 13, duration: 760, spin: 420, wobble: 0.4 },
      { arc: 25, duration: 1040, spin: 760, wobble: -0.8 },
      { arc: 8, duration: 680, spin: -560, wobble: 0.2 },
      { arc: 19, duration: 900, spin: 980, wobble: -0.4 },
      { arc: 29, duration: 1120, spin: -820, wobble: 0.7 },
      { arc: 15, duration: 820, spin: 620, wobble: -0.2 },
    ][(MAX_THROWS - throwsLeft) % 6]
    dragRef.current = null
    setAim(null)
    animateThrow({ endX, endY, power, accuracy, obstacleHit, ...motion })
  }, [activeTarget, animateThrow, obstacles, finished, flight, level, throwsLeft])

  const beginPull = (event) => {
    if (flight || finished) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { pointerId: event.pointerId }
    setLastResult(null)
    setMessage('Keep holding. Aim the disc at the gold ring, then let go.')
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
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onQuit])

  const reset = () => {
    setThrowsLeft(MAX_THROWS)
    setScore(0)
    setCombo(0)
    setAim(null)
    setFlight(null)
    setFinished(false)
    setLastResult(null)
    setParkEvent('')
    setCatches(0)
    setPerfectCatches(0)
    roundCompleteRef.current = false
    setMessage('TOUCH THE DISC · DRAG LEFT · RELEASE')
  }

  const frisbee = aim
    ? { left: `${aim.x}%`, top: `${aim.y}%`, transform: 'translate(-50%, -50%)' }
    : flight
      ? {
          left: `${ANCHOR.x + (flight.endX - ANCHOR.x) * flight.progress}%`,
          top: `${ANCHOR.y + (flight.endY - ANCHOR.y) * flight.progress - Math.sin(flight.progress * Math.PI) * flight.arc + Math.sin(flight.progress * Math.PI * 2) * flight.wobble}%`,
          transform: `translate(-50%, -50%) rotate(${flight.progress * flight.spin}deg)`,
        }
      : { left: `${ANCHOR.x}%`, top: `${ANCHOR.y}%`, transform: 'translate(-50%, -50%)' }

  const companionStyle = flight
    ? { left: `${CHASE_START.x + (flight.endX - CHASE_START.x) * flight.progress}%`, top: `${CHASE_START.y + (flight.endY - CHASE_START.y) * flight.progress}%` }
    : { left: `${CHASE_START.x}%`, top: `${CHASE_START.y}%` }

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
        <span>{level === 'obstacle' ? 'Gates' : 'Best'} <b>{level === 'obstacle' ? `${catches}/${MAX_THROWS}` : Math.max(bestScore, score)}</b></span>
      </div>
      <div className="companion-level-strip"><b>GARDENS DOG PARK</b><span>{levelData.name.toUpperCase()} · {levelData.kicker}</span><b>ROUND 01</b></div>
      <div className="companion-objective"><span>YOUR JOB</span><b>{levelData.objective}</b><em>Reward: {levelData.reward}</em></div>

      <div
        ref={arenaRef}
        className={`frisbee-arena ${flight ? 'is-flying' : ''} ${aim ? 'is-aiming' : ''}`}
        onPointerMove={movePull}
        onPointerUp={endPull}
        onPointerCancel={() => { dragRef.current = null; setAim(null) }}
        role="application"
        aria-label="Frisbee launcher. Pull the frisbee back and release to throw."
      >
        <div className="arena-stars" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="frisbee-sun" />
        <div className="frisbee-cloud cloud-one">▰</div>
        <div className="frisbee-cloud cloud-two">▰</div>
        <div className="frisbee-hill hill-back" />
        <div className="frisbee-hill hill-front" />
        <div className="arena-path" aria-hidden="true" />
        <div className="arena-tree tree-left" aria-hidden="true"><i /><b /><em /></div>
        <div className="arena-tree tree-right" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-bench" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-sign" aria-hidden="true"><i /><b>DOG<br />PARK</b></div>
        <div className="arena-flag" aria-hidden="true"><i /><b /></div>
        {obstacles.map((obstacle, index) => <div key={index} className={`frisbee-obstacle ${obstacle.type}`} style={{ left: `${obstacle.left}%`, top: `${obstacle.top}%` }} aria-label={obstacle.label}><i /><b /></div>)}
        {parkDogs.map((dog, index) => <div key={dog.pet.id} className={`park-dog park-dog-${index}`} style={{ left: `${dog.left}%`, top: `${dog.top}%`, '--dog-delay': dog.delay }} aria-label={`${dog.pet.name}, park dog`}>
          <PetPortrait pet={dog.pet} showBackground={false} className="park-dog-art" />
          <span>{dog.pet.name}</span>
        </div>)}
        <div className={`catch-zone ${level === 'obstacle' ? 'gate-target' : ''}`} style={{ left: `${activeTarget.x}%`, top: `${activeTarget.y}%` }}><i /><b>{level === 'obstacle' ? `GATE ${MAX_THROWS - throwsLeft + 1}` : 'DROP HERE'}</b></div>
        {level === 'power' && <div className="park-powerups" aria-label="Power up mode bonuses"><i>⚡</i><i>2×</i><i>✚</i></div>}
        {!flight && !aim && <div className="throw-tutorial" aria-label="How to throw">
          <div className="ghost-throw-disc">●</div>
          <div><b>TOUCH THE BIG DISC</b><strong>← DRAG LEFT</strong><small>LET GO TO THROW</small></div>
        </div>}
        <div className="trajectory" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => <i key={index} style={aim ? {
            left: `${ANCHOR.x + (activeTarget.x - ANCHOR.x) * (index + 1) / 8}%`,
            top: `${ANCHOR.y + (activeTarget.y - ANCHOR.y) * (index + 1) / 8 - Math.sin((index + 1) / 8 * Math.PI) * 13}%`,
          } : { display: 'none' }} />)}
        </div>
        <div className={`frisbee-companion ${flight ? 'running' : ''}`} style={companionStyle}>
          <PetPortrait pet={pet} showBackground={false} className="frisbee-pet" />
          {!flight && !aim && <span className="throw-hint">READY</span>}
        </div>
        {flight && <div className="flight-trail" style={{
          left: frisbee.left,
          top: frisbee.top,
          transform: `translate(-50%, -50%) rotate(${Math.atan2(flight.endY - ANCHOR.y, flight.endX - ANCHOR.x) * 180 / Math.PI}deg)`,
        }} aria-hidden="true"><i /><i /><i /></div>}
        <div className="launch-spot" aria-hidden="true"><i>START</i></div>
        <button className={`frisbee-disc ${aim ? 'being-pulled' : ''}`} style={frisbee} onPointerDown={beginPull} aria-label="Pull frisbee to aim">
          ◉
        </button>
        {aim && <div className="aim-readout"><b>{Math.round(aim.power / 25 * 100)}%</b> POWER <span>{Math.round(aim.angle)}°</span></div>}
        {parkEvent && !flight && <div className="park-event">{parkEvent}</div>}
        {lastResult && !flight && <div className={`throw-result ${lastResult.hit ? 'hit' : 'miss'}`}>{lastResult.obstacleHit ? 'CRASH' : lastResult.hit ? `+${lastResult.points}` : 'MISS'}</div>}
        {finished && <div className="companion-round-result">
          <div className="eyebrow">ROUND COMPLETE</div>
          <h2>{score > bestScore ? 'NEW PARK RECORD' : 'GOOD RUN'}</h2>
          <strong>{score} <small>POINTS</small></strong>
          <span>{catches} catches · {perfectCatches} perfect</span>
          <em>{levelData.reward}</em>
          <button onClick={reset}>RUN IT BACK</button>
        </div>}
      </div>

      <p className="companion-play-message" role="status">{message}</p>
      <div className="companion-play-actions">
        {!finished && <span className="drag-only-note">{flight ? 'COMPANION CHASING…' : 'TOUCH DISC · DRAG LEFT · RELEASE'}</span>}
      </div>
      <small className="companion-play-help">{level === 'obstacle' ? 'Clear the green gate, dodge the park objects, and build a clean-run badge.' : `Mastery Lv ${masteryLevel} · Touch the disc, drag left, release, and watch your dog run.`}</small>
    </section>
  </main>
}
