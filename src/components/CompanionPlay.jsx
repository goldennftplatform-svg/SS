import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import { audio } from '../audio/chiptune.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPlay.css'

const MAX_THROWS = 6
const ANCHOR = { x: 24, y: 70 }
const CHASE_START = { x: 15, y: 74 }
const CLASSIC_TARGETS = [
  { x: 54, y: 62 },
  { x: 82, y: 74 },
  { x: 44, y: 70 },
  { x: 88, y: 58 },
  { x: 64, y: 78 },
  { x: 76, y: 64 },
]
const OBSTACLE_TARGETS = [
  { x: 52, y: 60 },
  { x: 78, y: 76 },
  { x: 84, y: 58 },
  { x: 90, y: 72 },
  { x: 60, y: 78 },
  { x: 72, y: 64 },
]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const DOG_STATES = ['READY', 'RUNNING', 'APPROACHING', 'JUMPING', 'DIVING', 'CATCHING', 'LANDING', 'CELEBRATING', 'MISSING']
const CATCH_SCORES = {
  clean: 150,
  perfect: 300,
  running: 400,
  jump: 500,
  diving: 650,
  lastSecond: 750,
}
export const PARK_PERKS = [
  { id: 'coin-cache', icon: '🪙', label: 'Coin cache', detail: '+25 game coins', reward: { coins: 25 } },
  { id: 'xp-boost', icon: '✨', label: 'XP boost', detail: '+35 XP', reward: { xp: 35 } },
  { id: 'bone-bonus', icon: '🦴', label: 'Bone bonus', detail: '+1 bone', reward: { bones: 1 } },
  { id: 'second-chance', icon: '🛡️', label: 'Second chance', detail: 'Bank a free retry', reward: {} },
  { id: 'pack-cheer', icon: '🐾', label: 'Pack cheer', detail: '+10 game coins', reward: { coins: 10 } },
  { id: 'park-badge', icon: '🏅', label: 'Park badge', detail: 'A new run milestone', reward: {} },
]
const comboMultiplier = (streak) => streak >= 5 ? 2 : streak >= 3 ? 1.5 : streak >= 2 ? 1.25 : 1
const targetFor = (level, throwNumber) => level === 'obstacle'
  ? OBSTACLE_TARGETS[throwNumber % OBSTACLE_TARGETS.length]
  : CLASSIC_TARGETS[throwNumber % CLASSIC_TARGETS.length]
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

export default function CompanionPlay({ tokenId = 2, level = 'classic', bestScore = 0, masteryLevel = 1, bond, parkPerks = {}, onQuit, onFinish }) {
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
  const [message, setMessage] = useState('DRAG TO AIM · RELEASE TO THROW')
  const [finished, setFinished] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const [parkEvent, setParkEvent] = useState('')
  const [catches, setCatches] = useState(0)
  const [perfectCatches, setPerfectCatches] = useState(0)
  const [dogState, setDogState] = useState('READY')
  const [perkSpinning, setPerkSpinning] = useState(false)
  const [parkPerk, setParkPerk] = useState(null)
  const [perkClaimed, setPerkClaimed] = useState(false)
  const roundCompleteRef = useRef(false)
  const finalRoundRef = useRef(null)
  const perkTimerRef = useRef(null)
  const flightTimerRef = useRef(null)

  const obstacles = useMemo(() => levelData.obstacles, [levelData])
  const activeTarget = targetFor(level, MAX_THROWS - throwsLeft)
  const parkPets = useMemo(() => {
    const pets = []
    let token = Math.floor(Math.random() * 2222) + 1
    while (pets.length < 4) {
      const candidate = petFor(token)
      if (candidate.id !== pet.id && !pets.some(item => item.pet.id === candidate.id)) {
        pets.push({
          pet: candidate,
          left: [42, 61, 77, 88][pets.length],
          top: [39, 72, 54, 66][pets.length],
          delay: `${pets.length * -0.7}s`,
        })
      }
      token = (token + 137) % 2222 + 1
    }
    return pets
  }, [pet.id])

  useEffect(() => () => {
    cancelAnimationFrame(animationRef.current)
    if (perkTimerRef.current) window.clearTimeout(perkTimerRef.current)
    if (flightTimerRef.current) window.clearTimeout(flightTimerRef.current)
  }, [])

  const claimedPerks = Array.isArray(parkPerks.claimed) ? parkPerks.claimed : []
  const unclaimedPerks = PARK_PERKS.filter(perk => !claimedPerks.includes(perk.id))
  const perkPool = unclaimedPerks.length ? unclaimedPerks : PARK_PERKS
  const claimPerk = useCallback((perk, action = 'spin') => {
    if (roundCompleteRef.current || !finalRoundRef.current) return
    roundCompleteRef.current = true
    setParkPerk(perk)
    setPerkClaimed(true)
    onFinish?.({
      ...finalRoundRef.current,
      parkPerk: perk?.id || null,
      parkPerkReward: perk?.reward || {},
      parkPerkAction: action,
    })
  }, [onFinish])

  const leavePark=useCallback(()=>{
    // A finished round still counts if the player leaves instead of spinning.
    claimPerk(null,'bank')
    onQuit?.()
  },[claimPerk,onQuit])

  const spinParkPerk = () => {
    if (perkSpinning || perkClaimed) return
    setPerkSpinning(true)
    audio.tap()
    perkTimerRef.current = window.setTimeout(() => {
      const guaranteed = (Number(parkPerks.pity) || 0) >= 3
      const guaranteedPool = perkPool.filter(perk => ['park-badge', 'second-chance'].includes(perk.id))
      const pool = guaranteed && guaranteedPool.length ? guaranteedPool : perkPool
      const winner = pool[Math.floor(Math.random() * pool.length)]
      setPerkSpinning(false)
      audio.coin()
      claimPerk(winner)
    }, 950)
  }

  const finishThrow = useCallback((result) => {
    setFlight(null)
    setAim(null)
    setLastResult(result)
    setDogState(result.hit ? 'CELEBRATING' : 'MISSING')
    setParkEvent(result.obstacleHit ? (result.parkPetHit ? 'PET CROSSING!' : 'CRASH!') : result.hit ? (result.catchType === 'lastSecond' ? 'LAST SECOND!' : result.catchType === 'diving' ? 'DIVING CATCH!' : result.catchType === 'jump' ? 'JUMP CATCH!' : 'PACK CHEER!') : 'FRISBEE DOWN')
    setMessage(result.hit
      ? `${result.label}! ${result.multiplier > 1 ? `${result.multiplier}× combo multiplier. ` : ''}Your companion nailed it.`
      : result.obstacleHit
        ? result.parkPetHit ? 'ANOTHER PET CROSSED THE LANE. Wait for a clear throw.' : 'OBSTACLE HIT! Use the clear lane and aim for the next gate.'
        : 'UNDERTHROW or OVERTHROW. Read the dog, then adjust power and loft.')
    if (result.obstacleHit || !result.hit) audio.hurt()
    else {
      audio.dog()
      if (result.multiplier > 1) audio.combo(Math.min(3, Math.floor(result.multiplier * 2)))
      if (result.perfect) audio.fanfare()
    }
    setScore(value => value + result.points)
    setCombo(value => result.hit ? value + 1 : 0)
    setCatches(value => value + (result.hit ? 1 : 0))
    setPerfectCatches(value => value + (result.perfect ? 1 : 0))
    setThrowsLeft(value => {
      const next = value - 1
      if (next <= 0) {
        setFinished(true)
        finalRoundRef.current = {
          score: score + result.points,
          combo: Math.max(combo, result.hit ? combo + 1 : 0),
          catches: catches + (result.hit ? 1 : 0),
          perfectCatches: perfectCatches + (result.perfect ? 1 : 0),
        }
      }
      return next
    })
  }, [catches, combo, onFinish, perfectCatches, score])

  const animateThrow = useCallback((throwData) => {
    cancelAnimationFrame(animationRef.current)
    if (flightTimerRef.current) window.clearTimeout(flightTimerRef.current)
    const started = performance.now()
    const duration = throwData.duration
    let settled = false
    const complete = () => {
      if (settled) return
      settled = true
      animationRef.current = null
      if (flightTimerRef.current) {
        window.clearTimeout(flightTimerRef.current)
        flightTimerRef.current = null
      }
      finishThrow({
        hit: !throwData.obstacleHit && throwData.accuracy <= throwData.catchRadius,
        perfect: !throwData.obstacleHit && throwData.catchType === 'perfect',
        obstacleHit: throwData.obstacleHit,
        catchType: throwData.catchType,
        label: throwData.label,
        multiplier: throwData.multiplier,
        points: throwData.obstacleHit ? 0 : throwData.points,
      })
    }
    const tick = (now) => {
      if (settled) return
      const progress = clamp((now - started) / duration, 0, 1)
      const dogProgress = clamp((progress - throwData.dogLag) / Math.max(.1, 1 - throwData.dogLag), 0, 1)
      const easedDogProgress = dogProgress * dogProgress * (3 - 2 * dogProgress)
      const dogX = CHASE_START.x + (throwData.endX - CHASE_START.x) * easedDogProgress
      const dogY = CHASE_START.y + (throwData.endY - CHASE_START.y) * easedDogProgress
      const dogStateAt = progress >= .93 && throwData.reachable && !throwData.obstacleHit
        ? (throwData.catchType === 'diving' ? 'DIVING' : throwData.catchType === 'jump' ? 'JUMPING' : 'CATCHING')
        : progress >= .78 ? 'APPROACHING'
          : progress > .04 ? 'RUNNING' : 'READY'
      setDogState(dogStateAt)
      setFlight({ ...throwData, progress, dogX, dogY, dogState: dogStateAt, slowMo: throwData.perfect && progress > .78 })
      if (progress < 1) animationRef.current = requestAnimationFrame(tick)
      else complete()
    }
    animationRef.current = requestAnimationFrame(tick)
    // Background tabs and interrupted pointer captures can stop delivering
    // RAF callbacks. Never leave the disc permanently marked as flying.
    flightTimerRef.current = window.setTimeout(complete, duration + 250)
  }, [finishThrow])

  const getThrow = useCallback((clientX, clientY) => {
    const rect = arenaRef.current.getBoundingClientRect()
    const pointerX = ((clientX - rect.left) / rect.width) * 100
    const pointerY = ((clientY - rect.top) / rect.height) * 100
    // The player throws for the dog: drag direction, distance, and loft all matter.
    const endX = clamp(pointerX, 30, 92)
    const endY = clamp(pointerY, 38, 86)
    const dx = endX - ANCHOR.x
    const dy = ANCHOR.y - endY // positive = higher throw
    const distance = clamp(Math.hypot(dx, dy), 8, 95)
    const accuracy = Math.hypot(endX - activeTarget.x, (endY - activeTarget.y) * .95)
    const arc = clamp(8 + Math.max(0, dy) * 0.9 + Math.max(0, -dy) * 0.12 + distance * 0.06, 8, 74)
    const curve = clamp(dx * 0.18 + (endY - 62) * 0.16, -26, 26)
    const duration = clamp(380 + distance * 10 + Math.abs(dy) * 5 + Math.abs(curve) * 3, 460, 1450)
    const spin = (dx >= 0 ? 1 : -1) * clamp(240 + distance * 20 + Math.abs(curve) * 24 + Math.max(0, dy) * 10, 280, 2100)
    const wobble = clamp((endY - 62) / 14, -1.5, 1.5) * (0.45 + Math.abs(curve) * 0.015)
    const catchRadius = level === 'obstacle' ? 5.5 : 6
    const dogLag = clamp(.12 + distance / 260 + Math.max(0, dy) / 500, .12, .42)
    const reachable = accuracy <= catchRadius
    const jump = reachable && arc >= 38
    const diving = reachable && (arc >= 52 || (accuracy <= 1.4 && dogLag >= .38))
    const running = reachable && distance >= 55 && !jump && !diving
    const lastSecond = reachable && !diving && accuracy <= 1.4 && dogLag >= .3
    const catchType = !reachable ? 'clean' : lastSecond ? 'lastSecond' : diving ? 'diving' : jump ? 'jump' : running ? 'running' : accuracy <= 3 ? 'perfect' : 'clean'
    const labels = { clean: 'CLEAN CATCH', perfect: 'PERFECT CATCH', running: 'RUNNING CATCH', jump: 'JUMP CATCH', diving: 'DIVING CATCH', lastSecond: 'LAST SECOND CATCH' }
    const basePoints = CATCH_SCORES[catchType] || 0
    const nextMultiplier = comboMultiplier(combo + (reachable ? 1 : 0))
    const points = Math.round(basePoints * nextMultiplier * (level === 'power' ? 2 : 1))
    return { endX, endY, dx, dy, distance, accuracy, arc, curve, duration, spin, wobble, catchRadius, dogLag, catchType, label: labels[catchType], reachable, perfect: catchType === 'perfect', multiplier: nextMultiplier, points }
  }, [activeTarget, combo, level])

  const releaseThrow = useCallback((clientX, clientY) => {
    if (flight || finished || !arenaRef.current) return
    const t = getThrow(clientX, clientY)
    const pathHitsPoint = (left, top, radius) => {
      for (let step = 0; step <= 16; step += 1) {
        const progress = step / 16
        if (progress < .16 || progress > .94) continue
        const x = ANCHOR.x + (t.endX - ANCHOR.x) * progress + Math.sin(progress * Math.PI) * t.curve
        const y = ANCHOR.y + (t.endY - ANCHOR.y) * progress - Math.sin(progress * Math.PI) * t.arc
        if (Math.hypot(x - left, (y - top) * .85) <= radius) return true
      }
      return false
    }
    const obstacleHit = (level === 'obstacle' && obstacles.some(obstacle => {
      const radius = obstacle.type === 'log' ? 4.2 : obstacle.type === 'rock' ? 3.8 : 3.2
      return pathHitsPoint(obstacle.left, obstacle.top, radius)
    }))
    const parkPetHit = parkPets.some(({ left, top }) => pathHitsPoint(left, top, 5))
    dragRef.current = null
    setAim(null)
    audio.tap()
    animateThrow({ ...t, obstacleHit: obstacleHit || parkPetHit, parkPetHit })
  }, [animateThrow, finished, flight, getThrow, level, obstacles, parkPets])

  const beginPull = (event) => {
    if (flight || finished) return
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // Some mobile browsers and synthetic pointer events have no capturable pointer.
    }
    dragRef.current = { pointerId: event.pointerId }
    setLastResult(null)
    setMessage('Drag to aim. Release to throw.')
  }

  const movePull = (event) => {
    if (!dragRef.current || flight || !arenaRef.current) return
    const rect = arenaRef.current.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * 100
    const y = ((event.clientY - rect.top) / rect.height) * 100
    setAim({ x: clamp(x, 10, 92), y: clamp(y, 24, 88) })
  }

  const endPull = (event) => {
    if (!dragRef.current) return
    releaseThrow(event.clientX, event.clientY)
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') leavePark()
    }
    const onPointerUp = (event) => {
      if (dragRef.current) releaseThrow(event.clientX, event.clientY)
    }
    const onPointerCancel = () => {
      dragRef.current = null
      setAim(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [leavePark, releaseThrow])

  const reset = () => {
    cancelAnimationFrame(animationRef.current)
    if (flightTimerRef.current) window.clearTimeout(flightTimerRef.current)
    animationRef.current = null
    flightTimerRef.current = null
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
    setDogState('READY')
    setPerkSpinning(false)
    setParkPerk(null)
    setPerkClaimed(false)
    roundCompleteRef.current = false
    finalRoundRef.current = null
    if (perkTimerRef.current) window.clearTimeout(perkTimerRef.current)
    setMessage('DRAG TO AIM - RELEASE TO THROW')
  }

  const landing = aim ? (() => {
    const endX = clamp(aim.x, 30, 92)
    const endY = clamp(aim.y, 38, 86)
    const dx = endX - ANCHOR.x
    const dy = ANCHOR.y - endY
    const distance = clamp(Math.hypot(dx, dy), 0, 95)
    const arc = clamp(8 + Math.max(0, dy) * 0.9 + Math.max(0, -dy) * 0.12 + distance * 0.06, 8, 74)
    const curve = clamp(dx * 0.18 + (endY - 62) * 0.16, -26, 26)
    return { x: endX, y: endY, power: distance, arc, curve }
  })() : null

  const frisbee = aim
    ? { left: `${aim.x}%`, top: `${aim.y}%`, transform: 'translate(-50%, -50%) scale(1.15) rotate(-15deg)' }
    : flight
      ? {
          left: `${ANCHOR.x + (flight.endX - ANCHOR.x) * flight.progress + Math.sin(flight.progress * Math.PI) * (flight.curve || 0)}%`,
          top: `${ANCHOR.y + (flight.endY - ANCHOR.y) * flight.progress - Math.sin(flight.progress * Math.PI) * flight.arc + Math.sin(flight.progress * Math.PI * 2) * flight.wobble}%`,
          transform: `translate(-50%, -50%) rotate(${flight.progress * flight.spin}deg) scale(${1.12 - flight.progress * 0.22})`,
        }
      : { left: `${ANCHOR.x}%`, top: `${ANCHOR.y}%`, transform: 'translate(-50%, -50%)' }

  const companionStyle = flight
    ? { left: `${flight.dogX ?? (CHASE_START.x + (flight.endX - CHASE_START.x) * flight.progress)}%`, top: `${flight.dogY ?? (CHASE_START.y + (flight.endY - CHASE_START.y) * flight.progress)}%` }
    : { left: `${CHASE_START.x}%`, top: `${CHASE_START.y}%` }

  return <main className="companion-play">
    <header className="companion-play-header">
      <button className="companion-play-back" onClick={leavePark}>← Collection</button>
      <div>
        <div className="companion-play-kicker">OLYMPUS COMPANION PLAY</div>
        <h1>Frisbee Run</h1>
      </div>
      <div className="companion-play-clock">{throwsLeft}/{MAX_THROWS}</div>
    </header>

    <section className="companion-play-card">
      <div className="companion-play-hud">
        <span>Score <b>{score}</b></span>
        <span>Chain <b className={combo > 1 ? 'chain-hot' : ''}>{combo}× · {comboMultiplier(combo).toFixed(2)}×</b></span>
        <span>{level === 'obstacle' ? 'Gates' : 'Best'} <b>{level === 'obstacle' ? `${catches}/${MAX_THROWS}` : Math.max(bestScore, score)}</b></span>
      </div>
      <div className="companion-level-strip"><b>GARDENS DOG PARK</b><span>{levelData.name.toUpperCase()} · {levelData.kicker}</span><b>ROUND 01</b></div>
      <div className="companion-objective"><span>YOUR JOB</span><b>{levelData.objective}</b><em>Reward: {levelData.reward}</em></div>

      <div
        ref={arenaRef}
        className={`frisbee-arena ${flight ? 'is-flying' : ''} ${aim ? 'is-aiming' : ''} ${flight?.slowMo ? 'is-slow-mo' : ''}`}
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
        <div className="park-sky-life" aria-hidden="true">
          <div className="park-birds flock-one"><i /><i /></div>
          <div className="park-birds flock-two"><i /><i /></div>
          <div className="park-butterfly butterfly-one"><i /><b /></div>
          <div className="park-butterfly butterfly-two"><i /><b /></div>
        </div>
        <div className="frisbee-hill hill-back" />
        <div className="frisbee-hill hill-front" />
        <div className="arena-path" aria-hidden="true" />
        <div className="arena-tree tree-left" aria-hidden="true"><i /><b /><em /></div>
        <div className="arena-tree tree-right" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-bush bush-left" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-bush bush-right" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-bench" aria-hidden="true"><i /><b /><em /></div>
        <div className="park-sign" aria-hidden="true"><i /><b>DOG<br />PARK</b></div>
        <div className="arena-flag" aria-hidden="true"><i /><b /></div>
        {obstacles.map((obstacle, index) => <div key={index} className={`frisbee-obstacle ${obstacle.type}`} style={{ left: `${obstacle.left}%`, top: `${obstacle.top}%` }} aria-label={obstacle.label}><i /><b /></div>)}
        {parkPets.map((parkPet, index) => <div key={parkPet.pet.id} className={`park-dog park-pet-hazard park-dog-${index}`} style={{ left: `${parkPet.left}%`, top: `${parkPet.top}%`, '--dog-delay': parkPet.delay }} aria-label={`${parkPet.pet.name}, park pet hazard`}>
          <PetPortrait pet={parkPet.pet} showBackground={false} className="park-dog-art" />
          <span aria-hidden="true">●</span>
        </div>)}
        <div className={`catch-zone ${level === 'obstacle' ? 'gate-target' : ''}`} style={{ left: `${activeTarget.x}%`, top: `${activeTarget.y}%` }}><i /><b>{level === 'obstacle' ? `GATE ${MAX_THROWS - throwsLeft + 1}` : 'DROP HERE'}</b></div>
        {aim && landing && <div className="landing-preview" style={{ left: `${landing.x}%`, top: `${landing.y}%` }} aria-hidden="true">LAND</div>}
        {level === 'power' && <div className="park-powerups" aria-label="Power up mode bonuses"><i>⚡</i><i>2×</i><i>✚</i></div>}
        {!flight && !aim && <div className="throw-tutorial" aria-label="How to throw">
          <div className="ghost-throw-disc">●</div>
          <div><b>GRAB THE DISC</b><strong>DRAG TO AIM</strong><small>RELEASE TO THROW</small></div>
        </div>}
        <div className="trajectory" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => {
            if (!aim || !landing) return <i key={index} style={{ display: 'none' }} />
            const t = (index + 1) / 8
            return <i key={index} style={{
              left: `${ANCHOR.x + (landing.x - ANCHOR.x) * t + Math.sin(t * Math.PI) * landing.curve}%`,
              top: `${ANCHOR.y + (landing.y - ANCHOR.y) * t - Math.sin(t * Math.PI) * landing.arc}%`,
            }} />
          })}
        </div>
        <div className={`frisbee-companion ${flight ? 'running' : ''} dog-state-${(flight?.dogState || dogState).toLowerCase()}`} style={companionStyle}>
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
        {aim && <div className="aim-readout"><b>AIMING</b> <span>release to throw</span></div>}
        {parkEvent && !flight && <div className="park-event">{parkEvent}</div>}
        {lastResult?.hit && !flight && <div className="catch-impact" aria-hidden="true"><i /><i /><i /><b>✦</b></div>}
        {lastResult && !flight && <div className={`throw-result ${lastResult.hit ? 'hit' : 'miss'}`}>{lastResult.obstacleHit ? 'CRASH' : lastResult.hit ? `+${lastResult.points}` : 'MISS'}</div>}
        {finished && <div className="companion-round-result">
          <div className="eyebrow">ROUND COMPLETE</div>
          <h2>{score > bestScore ? 'NEW PARK RECORD' : 'GOOD RUN'}</h2>
          <strong>{score} <small>POINTS</small></strong>
          <span>{catches} catches · {perfectCatches} perfect</span>
          <em>{perkClaimed && bond ? `${pet.name} · ${bond.rank} · ${bond.announcement?`Chapter unlocked: ${bond.announcement}`:bond.next}` : levelData.reward}</em>
          {!perkClaimed ? <>
            <div className={`park-perk-wheel ${perkSpinning ? 'is-spinning' : ''}`} aria-label="Park Perks reward wheel">
              <div className="park-perk-wheel-ring">{PARK_PERKS.map(perk => <span key={perk.id}>{perk.icon}</span>)}</div>
              <b>{perkSpinning ? 'SPINNING…' : 'PARK PERKS'}</b>
            </div>
            <p className="park-perk-copy">Earned from six throws · equal odds · {unclaimedPerks.length ? 'no duplicate perks' : 'collection refreshed'} · {Number(parkPerks.spins) || 0} banked.</p>
            <div className="park-perk-actions">
              <button onClick={spinParkPerk} disabled={perkSpinning}>SPIN THE WHEEL</button>
              <button className="park-perk-bank" onClick={() => claimPerk(null, 'bank')} disabled={perkSpinning}>BANK THE SPIN</button>
            </div>
          </> : <>
            <div className="park-perk-won"><span>{parkPerk?.icon || '✓'}</span><b>{parkPerk?.label || 'Base rewards banked'}</b><small>{parkPerk?.detail || 'No extra perk selected'}</small></div>
            <button onClick={reset}>RUN IT BACK</button>
          </>}
        </div>}
      </div>

      <p className="companion-play-message" role="status">{message}</p>
      <div className="dog-status" aria-live="polite">DOG: <b>{flight?.dogState || dogState}</b>{lastResult?.hit && lastResult.multiplier > 1 ? ` · ${lastResult.multiplier}× COMBO` : ''}</div>
      <div className="companion-play-actions">
        {!finished && <span className="drag-only-note">{flight ? 'COMPANION CHASING…' : 'TOUCH DISC · DRAG IT · RELEASE'}</span>}
      </div>
      <small className="companion-play-help">{level === 'obstacle' ? 'Aim past obstacles toward the green gate. The LAND marker shows where it will land.' : `Mastery Lv ${masteryLevel} · Drag to aim, release to throw. Each round has different targets.`}</small>
    </section>
  </main>
}
