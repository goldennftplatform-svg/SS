import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { petFor } from '../data/petCollection.js'
import { audio } from '../audio/chiptune.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPlay.css'

const MAX_THROWS = 6
const ANCHOR = { x: 24, y: 70 }
const GUIDE_ANCHOR = { x: 26, y: 52 }
const GUIDE_TARGET = { x: 72, y: 62 }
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
// Preview, collision checks and the airborne disc all follow the same arc.
function discPoint({anchor,endX,endY,curve,arc},progress) {
  const lift = Math.sin(progress * Math.PI)
  return {
    x: anchor.x + (endX - anchor.x) * progress + lift * curve,
    y: anchor.y + (endY - anchor.y) * progress - lift * arc,
  }
}
const DOG_STATES = ['READY', 'RUNNING', 'APPROACHING', 'JUMPING', 'DIVING', 'CATCHING', 'LANDING', 'CELEBRATING', 'MISSING']
const CATCH_SCORES = {
  clean: 150,
  perfect: 300,
  running: 400,
  jump: 500,
  diving: 650,
  lastSecond: 750,
}
const PET_MOODS = ['sniffing 🌼','zoomies!','wag wag','wants the disc','spotted a squirrel?','doing a spin','play bow!','happy hop']
const PET_BARKS = ['woof!','arf!','yip!','boop!','*sniff*','zoom!']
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

export default function CompanionPlay({ tokenId = 2, level = 'classic', bestScore = 0, masteryLevel = 1, bond, parkPerks = {}, onQuit, onFinish, onFirstCatch, rewards }) {
  const intro=!!onFirstCatch
  const pet = useMemo(()=>petFor(tokenId),[tokenId])
  const anchor = intro ? GUIDE_ANCHOR : ANCHOR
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
  const [pendingClaim, setPendingClaim] = useState(null)
  const roundCompleteRef = useRef(false)
  const finalRoundRef = useRef(null)
  const perkTimerRef = useRef(null)
  const flightTimerRef = useRef(null)

  const obstacles = useMemo(() => intro?[]:levelData.obstacles, [levelData,intro])
  const activeTarget = intro ? GUIDE_TARGET : targetFor(level, MAX_THROWS - throwsLeft)
  const parkPets = useMemo(() => {
    if(intro)return []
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
          mood: PET_MOODS[(token + pets.length) % PET_MOODS.length],
          bark: PET_BARKS[(token + pets.length * 3) % PET_BARKS.length],
        })
      }
      token = (token + 137) % 2222 + 1
    }
    return pets
  }, [pet.id,intro])
  const [petQuip, setPetQuip] = useState(null)
  useEffect(() => {
    if(intro || !parkPets.length) return
    const tick = () => {
      const buddy = parkPets[Math.floor(Math.random() * parkPets.length)]
      if(!buddy) return
      const showMood = Math.random() > .45
      setPetQuip({ id: buddy.pet.id, text: showMood ? buddy.mood : buddy.bark, kind: showMood ? 'mood' : 'bark' })
    }
    tick()
    const id = window.setInterval(tick, 2600 + Math.random() * 1200)
    return () => window.clearInterval(id)
  }, [intro, parkPets])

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
    const saved = onFinish?.({
      ...finalRoundRef.current,
      parkPerk: perk?.id || null,
      parkPerkReward: perk?.reward || {},
      parkPerkAction: action,
    })
    if(saved === false){
      setPendingClaim({perk,action})
      return false
    }
    roundCompleteRef.current = true
    setPendingClaim(null)
    setParkPerk(perk)
    setPerkClaimed(true)
    if(perk) audio.coin()
  }, [onFinish])

  const leavePark=useCallback(()=>{
    // A finished round still counts if the player leaves instead of spinning.
    if(pendingClaim){
      if(!window.confirm('Leave without saving this round?')) return
    } else if(claimPerk(null,'bank')===false) return
    onQuit?.()
  },[claimPerk,onQuit,pendingClaim])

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
    if(intro){
      if(result.hit){
        if(!onFirstCatch(result))setMessage('Catch made! Free some storage and try again to save it.')
      }else setMessage('So close! Tap the ring to throw again.')
      return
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
  }, [catches, combo, intro, onFirstCatch, perfectCatches, score])

  const animateThrow = useCallback((throwData) => {
    cancelAnimationFrame(animationRef.current)
    if (flightTimerRef.current) window.clearTimeout(flightTimerRef.current)
    let started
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
        parkPetHit: throwData.parkPetHit,
        catchType: throwData.catchType,
        label: throwData.label,
        multiplier: throwData.multiplier,
        points: throwData.obstacleHit ? 0 : throwData.points,
      })
    }
    const tick = (now) => {
      if (settled) return
      started ??= now
      const progress = clamp((now - started) / duration, 0, 1)
      const dogProgress = clamp((progress - throwData.dogLag) / Math.max(.1, 1 - throwData.dogLag), 0, 1)
      const easedDogProgress = dogProgress * dogProgress * (3 - 2 * dogProgress)
      const dogX = CHASE_START.x + (throwData.endX - CHASE_START.x) * easedDogProgress
      const dogY = CHASE_START.y + (throwData.endY - CHASE_START.y) * easedDogProgress
      const dogStateAt = progress >= .93 && throwData.reachable && !throwData.obstacleHit
        ? (throwData.catchType === 'diving' ? 'DIVING' : throwData.catchType === 'jump' ? 'JUMPING' : 'CATCHING')
        : progress >= .78 ? 'APPROACHING'
          : progress > .04 ? 'RUNNING' : 'READY'
      setFlight({ ...throwData, progress, dogX, dogY, dogState: dogStateAt, slowMo: throwData.perfect && progress > .78 })
      if (progress < 1) animationRef.current = requestAnimationFrame(tick)
      else {
        // Let the browser paint the catch before resetting both positions.
        window.clearTimeout(flightTimerRef.current)
        flightTimerRef.current = window.setTimeout(complete, 200)
      }
    }
    setFlight({ ...throwData, progress: 0, dogState: 'READY' })
    animationRef.current = requestAnimationFrame(tick)
    // Background tabs and interrupted pointer captures can stop delivering
    // RAF callbacks. Never leave the disc permanently marked as flying.
    flightTimerRef.current = window.setTimeout(complete, duration + 250)
  }, [finishThrow])

  const getThrow = useCallback((clientX, clientY) => {
    const rect = arenaRef.current.getBoundingClientRect()
    const arena = arenaRef.current
    const pointerX = ((clientX - rect.left - arena.clientLeft) / arena.clientWidth) * 100
    const pointerY = ((clientY - rect.top - arena.clientTop) / arena.clientHeight) * 100
    // The player throws for the dog: drag direction, distance, and loft all matter.
    const endX = clamp(pointerX, 30, 92)
    const endY = clamp(pointerY, 38, 86)
    const dx = endX - anchor.x
    const dy = anchor.y - endY // positive = higher throw
    const distance = clamp(Math.hypot(dx, dy), 8, 95)
    const accuracy = Math.hypot(endX - activeTarget.x, (endY - activeTarget.y) * .95)
    const arc = clamp(8 + Math.max(0, dy) * 0.9 + Math.max(0, -dy) * 0.12 + distance * 0.06, 8, 74)
    const curve = clamp(dx * 0.1 + (endY - 62) * 0.08, -dx * .16, dx * .16)
    const duration = clamp(700 + distance * 9 + Math.abs(dy) * 4, 850, 1450)
    const catchRadius = intro ? 17 : level === 'obstacle' ? 5.5 : 6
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
    const points = reachable ? Math.round(basePoints * nextMultiplier * (level === 'power' ? 2 : 1)) : 0
    return { anchor, endX, endY, dx, dy, distance, accuracy, arc, curve, duration, catchRadius, dogLag, catchType, label: labels[catchType], reachable, perfect: catchType === 'perfect', multiplier: nextMultiplier, points }
  }, [activeTarget, anchor, combo, level, intro])

  // Preview and release share collision rules, including the moving park visitors.
  const checkThrow = useCallback((clientX, clientY) => {
    const t = getThrow(clientX, clientY)
    const pathHitsPoint = (left, top, radius) => {
      for (let step = 0; step <= 16; step += 1) {
        const progress = step / 16
        if (progress < .16 || progress > .94) continue
        const {x,y} = discPoint(t,progress)
        if (Math.hypot(x - left, (y - top) * .85) <= radius) return true
      }
      return false
    }
    const obstacleHit = (level === 'obstacle' && obstacles.some(obstacle => {
      const radius = obstacle.type === 'log' ? 4.2 : obstacle.type === 'rock' ? 3.8 : 3.2
      return pathHitsPoint(obstacle.left, obstacle.top, radius)
    }))
    const parkPetHit = level==='obstacle' && Array.from(arenaRef.current.querySelectorAll('.park-pet-hazard')).some(node=>{
      const arena=arenaRef.current, bounds=arena.getBoundingClientRect(), box=node.getBoundingClientRect()
      return pathHitsPoint((box.left+box.width/2-bounds.left-arena.clientLeft)*100/arena.clientWidth,
        (box.top+box.height/2-bounds.top-arena.clientTop)*100/arena.clientHeight,5)
    })
    return {...t,obstacleHit:obstacleHit||parkPetHit,parkPetHit}
  },[getThrow,level,obstacles])
  const releaseThrow = useCallback((clientX, clientY) => {
    if (flight || finished || !arenaRef.current) return
    dragRef.current = null
    setAim(null)
    audio.tap()
    animateThrow(checkThrow(clientX,clientY))
  }, [animateThrow, finished, flight, checkThrow])

  const beginPull = (event) => {
    if (flight || finished || dragRef.current || event.button !== 0) return
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // Some mobile browsers and synthetic pointer events have no capturable pointer.
    }
    dragRef.current = { pointerId: event.pointerId, x:event.clientX, y:event.clientY }
    setLastResult(null)
    setMessage('Drag to aim. Release to throw.')
  }
  const throwToRing = () => {
    const arena=arenaRef.current
    const rect=arena.getBoundingClientRect()
    releaseThrow(rect.left+arena.clientLeft+arena.clientWidth*activeTarget.x/100,
      rect.top+arena.clientTop+arena.clientHeight*activeTarget.y/100)
  }

  const moved = (drag, event) => Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 5
  const movePull = (event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId || flight || !arenaRef.current) return
    if (!moved(drag,event)) return setAim(null)
    setAim(checkThrow(event.clientX, event.clientY))
  }

  const aimKeys = event => {
    if(intro||flight||finished||dragRef.current)return
    const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key]
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault()
      if(event.repeat)return
      if(aim){
        const arena=arenaRef.current, rect=arena.getBoundingClientRect()
        releaseThrow(rect.left+arena.clientLeft+arena.clientWidth*aim.endX/100,rect.top+arena.clientTop+arena.clientHeight*aim.endY/100)
      }
      else throwToRing()
      return
    }
    if(!direction)return
    event.preventDefault()
    const arena=arenaRef.current, rect=arena.getBoundingClientRect()
    const x=(aim?.endX??activeTarget.x)+direction[0]*2
    const y=(aim?.endY??activeTarget.y)+direction[1]*2
    setLastResult(null)
    setAim(checkThrow(rect.left+arena.clientLeft+arena.clientWidth*x/100,rect.top+arena.clientTop+arena.clientHeight*y/100))
  }
  const cancelPull = useCallback((event) => {
    if (event.type !== 'blur' && dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    setAim(null)
  }, [])
  const endPull = useCallback((event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (!moved(drag,event)) return cancelPull(event)
    releaseThrow(event.clientX, event.clientY)
  }, [cancelPull, releaseThrow])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') leavePark()
    }
    const onPointerUp = endPull
    const onPointerCancel = cancelPull
    window.addEventListener('blur', cancelPull)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', cancelPull)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [leavePark, endPull, cancelPull])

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

  const disc = flight ? discPoint(flight,flight.progress) : anchor
  const bank = flight ? -12 * Math.cos(Math.PI * flight.progress) : aim ? -12 : 0
  const frisbee = {
    left: `${disc.x}%`, top: `${disc.y}%`,
    transform: `translate(-50%, -50%) rotate(${bank}deg)`,
  }

  const companionStyle = flight
    ? { left: `${flight.dogX ?? (CHASE_START.x + (flight.endX - CHASE_START.x) * flight.progress)}%`, top: `${flight.dogY ?? (CHASE_START.y + (flight.endY - CHASE_START.y) * flight.progress)}%` }
    : { left: `${CHASE_START.x}%`, top: `${CHASE_START.y}%` }

  return <main className={`companion-play ${intro?'first-fetch':''}`}>
    {intro ? <header className="guide-brief" role="status">
      <strong>Play fetch with {pet.name}</strong>
      <span>{rewards?`Cleanup saved! +${rewards.coins} game coins · +${rewards.xp} XP`:'One catch unlocks your Field Log.'}</span>
    </header> : <header className="companion-play-header">
      <button className="companion-play-back" onClick={leavePark}>← Collection</button>
      <div>
        <div className="companion-play-kicker">OLYMPUS COMPANION PLAY</div>
        <h1>Frisbee Run</h1>
      </div>
      <div className="companion-play-clock">{throwsLeft}/{MAX_THROWS}</div>
    </header>}

    <section className="companion-play-card">
      {!intro && <><div className="companion-play-hud">
        <span>Score <b>{score}</b></span>
        <span>Chain <b className={combo > 1 ? 'chain-hot' : ''}>{combo}× · {comboMultiplier(combo).toFixed(2)}×</b></span>
        <span>{level === 'obstacle' ? 'Gates' : 'Best'} <b>{level === 'obstacle' ? `${catches}/${MAX_THROWS}` : Math.max(bestScore, score)}</b></span>
      </div>
      <div className="companion-level-strip"><b>GARDENS DOG PARK</b><span>{levelData.name.toUpperCase()} · {levelData.kicker}</span><b>ROUND 01</b></div>
      <div className="companion-objective"><span>YOUR JOB</span><b>{levelData.objective}</b><em>Reward: {levelData.reward}</em></div></>}

      <div
        ref={arenaRef}
        className={`frisbee-arena ${flight ? 'is-flying' : ''} ${aim ? 'is-aiming' : ''} ${flight?.slowMo ? 'is-slow-mo' : ''}`}
        onPointerMove={movePull}
        onPointerUp={endPull}
        onPointerCancel={cancelPull}
        onLostPointerCapture={cancelPull}
        role="application"
        aria-label={intro?'Tap the ring or drag the disc to the ring.':'Frisbee launcher. Drag to aim at the landing spot and release to throw.'}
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
        {parkPets.map((parkPet, index) => {
          const talking = petQuip?.id === parkPet.pet.id
          return <div key={parkPet.pet.id} className={`park-dog park-pet-hazard park-dog-${index} ${talking ? 'is-chatty' : ''}`} style={{ left: `${parkPet.left}%`, top: `${parkPet.top}%`, '--dog-delay': parkPet.delay }} aria-label={`${parkPet.pet.name}, park pet`}>
            {talking && <span className={`park-pet-quip ${petQuip.kind}`}>{petQuip.text}</span>}
            <PetPortrait pet={parkPet.pet} showBackground={false} className="park-dog-art" />
            <span className="park-pet-dot" aria-hidden="true">●</span>
          </div>
        })}
        {intro ? <button type="button" className="catch-zone" disabled={!!flight} onClick={throwToRing} style={{left:`${activeTarget.x}%`,top:`${activeTarget.y}%`}}>Tap here</button>
          : <div className={`catch-zone ${level === 'obstacle' ? 'gate-target' : ''}`} style={{ left: `${activeTarget.x}%`, top: `${activeTarget.y}%` }}><i /><b>{level === 'obstacle' ? `GATE ${MAX_THROWS - throwsLeft + 1}` : 'DROP HERE'}</b></div>}
        {aim && <div className="landing-preview" style={{ left: `${aim.endX}%`, top: `${aim.endY}%` }} aria-hidden="true">{aim.obstacleHit?'BLOCKED':aim.reachable?'✓':'+'}</div>}
        {level === 'power' && <div className="park-powerups" aria-label="Power up mode bonuses"><i>⚡</i><i>2×</i><i>✚</i></div>}
        {!intro && !flight && !aim && !finished && throwsLeft===MAX_THROWS && <div className="throw-tutorial" aria-label="How to throw">
          <div className="ghost-throw-disc">●</div>
          <div><b>GRAB THE DISC</b><strong>DRAG TO AIM</strong><small>Release to throw · Or arrows + Enter</small></div>
        </div>}
        <div className="trajectory" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => {
            if (!aim) return null
            const {x,y} = discPoint(aim,(index + 1) / 8)
            return <i key={index} style={{left:`${x}%`,top:`${y}%`}} />
          })}
        </div>
        <div className={`frisbee-companion ${flight ? 'running' : ''} dog-state-${(flight?.dogState || dogState).toLowerCase()}`} style={companionStyle}>
          <PetPortrait pet={pet} showBackground={false} className="frisbee-pet" />
          {!flight && !aim && <span className="throw-hint">READY</span>}
        </div>
        {flight && <div className="flight-trail" style={{
          left: frisbee.left,
          top: frisbee.top,
          transform: `translate(-50%, -50%) rotate(${Math.atan2(flight.endY - anchor.y, flight.endX - anchor.x) * 180 / Math.PI}deg)`,
        }} aria-hidden="true"><i /><i /><i /></div>}
        <div className="launch-spot" aria-hidden="true"><i>START</i></div>
        <button className={`frisbee-disc ${aim ? 'being-pulled' : ''}`} style={frisbee} onPointerDown={beginPull} onKeyDown={aimKeys} onClick={intro?throwToRing:undefined} aria-label={intro?'Throw frisbee':'Pull frisbee to aim, or use arrows and Enter'}>
          ◉
        </button>
        {aim && <div className="aim-readout" role="status" data-clear={aim.reachable&&!aim.obstacleHit}>
          {aim.obstacleHit?'Blocked · adjust your arc':aim.reachable?`${aim.label} · ${aim.points} pts`:
            Math.abs(aim.endX-activeTarget.x)>Math.abs(aim.endY-activeTarget.y)?aim.endX<activeTarget.x?'Aim right →':'← Aim left':aim.endY<activeTarget.y?'Aim lower ↓':'Aim higher ↑'}
        </div>}
        {parkEvent && !flight && <div className="park-event">{parkEvent}</div>}
        {lastResult?.hit && !flight && <div className="catch-impact" aria-hidden="true"><i /><i /><i /><b>✦</b></div>}
        {lastResult && !flight && <div className={`throw-result ${lastResult.hit ? 'hit' : 'miss'}`}>{lastResult.obstacleHit ? 'CRASH' : lastResult.hit ? `+${lastResult.points}` : 'MISS'}</div>}
        {finished && <div className="companion-round-result">
          <div className="eyebrow">ROUND COMPLETE</div>
          <h2>{score > bestScore ? 'NEW PARK RECORD' : 'GOOD RUN'}</h2>
          <strong>{score} <small>POINTS</small></strong>
          <span>{catches} catches · {perfectCatches} perfect</span>
          <em>{perkClaimed && bond ? `${pet.name} · ${bond.rank} · ${bond.announcement?`Chapter unlocked: ${bond.announcement}`:bond.next}` : levelData.reward}</em>
          {pendingClaim ? <button onClick={()=>claimPerk(pendingClaim.perk,pendingClaim.action)}>Retry save</button> : !perkClaimed ? <>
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

      {intro ? <p className="companion-play-message" role="status">{flight?`${pet.name} is chasing the disc…`:lastResult?message:'Tap the ring or drag the disc to it.'}</p> : <>
      <p className="companion-play-message" role="status">{message}</p>
        <div className="dog-status" aria-live="polite">{pet.name}: <b>{flight?.dogState || dogState}</b>{lastResult?.hit && lastResult.multiplier > 1 ? ` · ${lastResult.multiplier}× COMBO` : ''}</div>
      <div className="companion-play-actions">
        {!finished && <span className="drag-only-note">{flight ? 'COMPANION CHASING…' : 'TOUCH DISC · DRAG IT · RELEASE'}</span>}
      </div>
      <small className="companion-play-help">{level === 'obstacle' ? 'Aim past obstacles toward the gate. Watch for a clear path before you release.' : `Mastery Lv ${masteryLevel} · Drag to aim, release to throw. Or use arrows and Enter.`}</small></>}
    </section>
  </main>
}
