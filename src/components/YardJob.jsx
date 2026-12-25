import React, { useCallback, useEffect, useRef, useState } from 'react'
import { SCUPH_ROUTE_TARGET, YARD_PHASES } from '../data/gameData.js'
import { characterById } from '../game/engine.js'
import YardScenery from './YardScenery.jsx'
import { GearArt } from './GearArt.jsx'
import { gearForSlot } from '../data/gear.js'
import { audio } from '../audio/chiptune.js'
import { getRealmForCity } from '../data/olympusAssets.js'
import CharacterSprite from './CharacterSprite.jsx'
import PetPortrait from './PetPortrait.jsx'
import { petMotion, petPixels, pixelRuns } from '../game/petArt.js'

const BUSHES = 5, STRIPS = 6, LEAVES = 6
const TARGETS = BUSHES + BUSHES + STRIPS + LEAVES
const PHASE_BONUS = YARD_PHASES.length * 40
const MAX_SCORE = BUSHES * 5 + BUSHES * 25 + STRIPS * 15 + LEAVES * 15 + PHASE_BONUS + 60
const PICKUP_RADIUS = 5.5
const TRUCK = { x: 50, y: 92 }
const COMBO_WINDOW = 2400
const TIERS = [6, 12, 18]

const rand = (min, max) => min + Math.random() * (max - min)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r

function FieldHero({char,gear,gearMarks}){
  return <span className="field-hero" data-hero={char.id} style={{'--trim':char.accent}}>
    <svg className="field-boots" viewBox="0 0 48 20" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#231a32" d="M11 0h26v7H11z"/>
      {[0,1].map(side=><g key={side} transform={side?'translate(48 0) scale(-1 1)':undefined}>
        <g className={side?'stride-right':'stride-left'}>
          <path fill="#21182e" d="M12 5h11v14H8v-5h2v-2h2z"/>
          <path fill="#494664" d="M13 5h8v6h-8z"/>
          <path fill={char.accent} d="M13 10h8v6H10v-2h3z"/>
          <path fill="#ffedb8" d="M10 16h11v2H10zm3-5h5v1h-5z"/>
        </g>
      </g>)}
      <path fill={char.accent} d="M12 2h24v4H12z"/>
      <path fill="#ffc53d" d="M20 1h8v6h-8z"/>
      <path fill="#875027" d="M22 2h4v3h-4z"/>
    </svg>
    <CharacterSprite character={char} pose="work" gear={gear} gearMarks={gearMarks} gearTool={false}/>
  </span>
}

function HandScoop(){
  return <svg className="hand-scoop" viewBox="0 0 20 32" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#21182e" d="M4 0h12v7h-2v2h-2v10h5v2h2v8h-3v2H4v-2H1v-8h2v-2h5V9H6V7H4z"/>
    <path fill="#e88834" d="M6 2h8v4h-2V4H8v2H6zm3 5h2v14H9z"/>
    <path fill="#a7aec8" d="M4 21h12v2h1v5H3v-5h1z"/>
    <path fill="#fff4c3" d="M4 27h12v2H4zm1-5h2v4H5z"/>
  </svg>
}

function makeObjects(level = 1) {
  const bushes = Array.from({ length: BUSHES }, (_, i) => ({ id: `b${i}`, x: rand(12, 88), y: rand(16, 84), found: false }))
  const poops = bushes.map((b, i) => ({ id: `p${i}`, x: clamp(b.x + rand(-9, 9), 8, 92), y: clamp(b.y + rand(-9, 9), 12, 88), found: false, scooped: false }))
  const strips = Array.from({ length: STRIPS }, (_, i) => ({ id: `s${i}`, x: rand(8, 92), y: rand(14, 86), mowed: false }))
  const leaves = Array.from({ length: LEAVES }, (_, i) => ({ id: `l${i}`, x: rand(8, 92), y: rand(14, 86), raked: false }))
  const obstacleCount = Math.min(9, Math.max(0, Math.floor((level - 1) / 2)))
  const obstacles = Array.from({ length: obstacleCount }, (_, i) => ({
    id: `o${i}`,
    x: rand(18, 82),
    y: rand(20, 78),
    kind: i % 3 === 0 ? 'rock' : i % 3 === 1 ? 'bench' : 'shrub',
  }))
  return { bushes, poops, strips, leaves, obstacles }
}

function CompanionSprite({ pet }) {
  const colors = pet.coat.colors
  const kind = pet.species.kind
  const motionStyle = petMotion(pet)
  const actionDur = `${2.2 + ((Number(pet.id) || 1) % 11) / 4}s`
  const actionBegin = `-${((Number(pet.id) || 1) % 13) / 5}s`
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const interval = window.setInterval(() => setFrame((value) => (value + 1) % 8), 180 + ((Number(pet.id) || 1) % 5) * 35)
    return () => window.clearInterval(interval)
  }, [pet.id])
  const pose = (values) => ({ animation: 'none', transform: values[frame % values.length] })
  const visible = (onFrames) => ({ animation: 'none', opacity: onFrames.includes(frame % 8) ? 1 : 0 })
  const bodyPose = kind === 'rabbit'
    ? ['translate(0, 0)', 'translate(0, -3px)', 'translate(0, 0)', 'translate(0, 2px)']
    : kind === 'feline'
      ? ['translate(0, 1px) scale(1, 0.96)', 'translate(1px, 0) scale(1.04, 1)', 'translate(0, 1px) scale(1, 0.96)', 'translate(-1px, 0) scale(1.04, 1)']
      : kind === 'bird'
        ? ['translate(0, 1px)', 'translate(0, -2px)', 'translate(0, 1px)', 'translate(0, -1px)']
        : kind === 'amphibian'
          ? ['translate(0, 1px) scale(1, 0.96)', 'translate(0, 0) scale(1.05, 1.04)', 'translate(0, 1px) scale(1, 0.96)', 'translate(0, 0)']
          : kind === 'canine'
            ? ['rotate(-9deg) translate(-2px, 1px)', 'rotate(9deg) translate(2px, -1px)', 'rotate(-9deg) translate(-2px, 1px)', 'rotate(9deg) translate(2px, -1px)']
            : ['translate(0, 0)', 'translate(0, 0)', 'translate(0, 0)', 'translate(0, 0)']
  return <svg className={`yard-companion-sprite pet-breed-${pet.breed.id}`} data-frame={frame} style={motionStyle} viewBox="0 0 40 40" shapeRendering="crispEdges" role="img" aria-label={`${pet.name} Companion`}>
    <g className="pet-body-frame" style={pose(bodyPose)}>
      {pixelRuns(petPixels(pet)).map((run, index) =>
        <rect key={index} x={run.x} y={run.y} width={run.width} height="1" fill={run.color} />)}
    </g>
    {kind === 'canine' && <g className="pet-anatomy pet-dog-anatomy">
      <g className="pet-ear pet-ear-left" style={pose(['rotate(0deg)','rotate(-28deg)','rotate(0deg)','rotate(0deg)'])}><rect x="9" y="10" width="3" height="6" fill={colors.shadow}/><rect x="10" y="15" width="2" height="2" fill={colors.base}/></g>
      <g className="pet-ear pet-ear-right" style={pose(['rotate(0deg)','rotate(0deg)','rotate(24deg)','rotate(0deg)'])}><rect x="28" y="10" width="3" height="6" fill={colors.shadow}/><rect x="28" y="15" width="2" height="2" fill={colors.base}/></g>
      {pet.breed.tail !== 'stub' && <g className={`pet-tail pet-tail-${pet.breed.tail}`} style={pose(['rotate(-42deg)','rotate(42deg)','rotate(-42deg)','rotate(35deg)'])}><rect x="29" y="29" width="6" height="4" fill={colors.outline}/><rect x="32" y="27" width="5" height="5" fill={colors.base}/></g>}
      <rect className="pet-tongue" style={visible([4,5])} x="18" y="27" width="4" height="4" fill="#e88b9a"/>
      <g className="pet-footwork" style={pose(['translate(-2px, -9px) rotate(-18deg)','translate(0, 0) rotate(8deg)','translate(-2px, -9px) rotate(-18deg)','translate(0, 0) rotate(8deg)'])}><rect x="12" y="34" width="5" height="5" fill={colors.outline}/><rect x="13" y="34" width="3" height="4" fill={colors.light}/></g>
      <g className="pet-footwork" style={pose(['translate(0, 0) rotate(8deg)','translate(2px, -9px) rotate(-18deg)','translate(0, 0) rotate(8deg)','translate(2px, -9px) rotate(-18deg)'])}><rect x="24" y="34" width="5" height="5" fill={colors.outline}/><rect x="25" y="34" width="3" height="4" fill={colors.light}/></g>
    </g>}
    {kind === 'feline' && <g className="pet-anatomy pet-cat-anatomy">
      <g className="pet-ear pet-ear-left" style={pose(['rotate(0deg)','rotate(-18deg)','rotate(0deg)','rotate(0deg)'])}><path d="M10 10h4v4h-2z" fill={colors.base}/></g>
      <g className="pet-ear pet-ear-right" style={pose(['rotate(0deg)','rotate(0deg)','rotate(18deg)','rotate(0deg)'])}><path d="M26 10h4v4h-2z" fill={colors.base}/></g>
      {pet.breed.tail !== 'stub' && <path className={`pet-tail pet-tail-${pet.breed.tail}`} d="M29 29h4v-3h2v6h-2v2h-4z" fill={colors.base}><animateTransform attributeName="transform" type="rotate" values="-8 31 29;12 31 29;-8 31 29" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></path>}
      <path className="pet-scratch" style={{...pose(['translate(0, 0)','translate(-5px, 5px)','translate(0, 0)']),...visible([2,3,4])}} d="M28 21h3v2h-3zM30 19h2v2h-2z" fill={colors.light}/>
      <g className="pet-footwork" style={pose(['translate(-2px, -5px)','translate(0, 0)','translate(-2px, -5px)','translate(0, 0)'])}><rect x="12" y="34" width="5" height="5" fill={colors.outline}/><rect x="13" y="34" width="3" height="3" fill={colors.light}/></g>
      <g className="pet-footwork" style={pose(['translate(0, 0)','translate(2px, -5px)','translate(0, 0)','translate(2px, -5px)'])}><rect x="23" y="34" width="5" height="5" fill={colors.outline}/><rect x="24" y="34" width="3" height="3" fill={colors.light}/></g>
    </g>}
    {kind === 'rabbit' && <g className="pet-anatomy pet-rabbit-anatomy">
      <g className="pet-ear pet-ear-left" style={pose(['rotate(0deg)','rotate(-16deg)','rotate(0deg)','rotate(0deg)'])}><rect x="12" y="3" width="3" height="9" fill={colors.base}/><rect x="13" y="4" width="1" height="6" fill={colors.light}/></g>
      <g className="pet-ear pet-ear-right" style={pose(['rotate(0deg)','rotate(0deg)','rotate(16deg)','rotate(0deg)'])}><rect x="25" y="3" width="3" height="9" fill={colors.base}/><rect x="26" y="4" width="1" height="6" fill={colors.light}/></g>
      <rect className="pet-nose-twitch" style={pose(['scale(1)', 'scale(2)'])} x="18" y="25" width="4" height="2" fill="#e88b9a"/>
      <g className="pet-footwork" style={pose(['translate(-1px, -7px)','translate(0, 0)','translate(-1px, -7px)','translate(0, 0)'])}><rect x="12" y="34" width="5" height="5" fill={colors.outline}/><rect x="13" y="34" width="3" height="3" fill={colors.light}/></g>
      <g className="pet-footwork" style={pose(['translate(0, 0)','translate(1px, -7px)','translate(0, 0)','translate(1px, -7px)'])}><rect x="23" y="34" width="5" height="5" fill={colors.outline}/><rect x="24" y="34" width="3" height="3" fill={colors.light}/></g>
    </g>}
    {kind === 'amphibian' && <g className="pet-anatomy pet-amphibian-anatomy">
      <path className="pet-gills" d="M10 14h-3v2h3v2H7v2h4M30 14h3v2h-3v2h3v2h-4" fill="none" stroke={colors.light} strokeWidth="1"><animateTransform attributeName="transform" type="scale" values="1 1;1.15 1;1 1" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></path>
      <circle className="pet-bubble" cx="33" cy="11" r="1" fill={colors.light}><animate attributeName="cy" values="11;7;11" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></circle>
    </g>}
    {kind === 'rodent' && <g className="pet-anatomy pet-rodent-anatomy">
      <path className="pet-whiskers" d="M12 23H6m6 2H7m21-2h6m-6 2h5" fill="none" stroke={colors.light} strokeWidth="1"><animateTransform attributeName="transform" type="scale" values="1 1;1.2 1;1 1" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></path>
      <rect className="pet-nibble" x="18" y="25" width="4" height="2" fill="#e88b9a"><animateTransform attributeName="transform" type="translate" values="0 0;0 2;0 0" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></rect>
      <g className="pet-footwork"><rect x="14" y="34" width="3" height="4" fill={colors.shadow}/><rect x="24" y="34" width="3" height="4" fill={colors.shadow}/><animateTransform attributeName="transform" type="translate" values="0 0;2 -1;0 0;-2 -1;0 0" dur=".36s" repeatCount="indefinite"/></g>
    </g>}
    {kind === 'mustelid' && <g className="pet-anatomy pet-mustelid-anatomy">
      <path className="pet-wiggle" d="M9 28h-3v3h4m21-3h3v3h-4" fill="none" stroke={colors.light} strokeWidth="1"><animateTransform attributeName="transform" type="rotate" values="0 20 29;-8 20 29;8 20 29;0 20 29" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></path>
      <circle className="pet-sniff" cx="20" cy="24" r="1.5" fill={colors.light}><animate attributeName="r" values="1;2.2;1" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></circle>
      <g className="pet-footwork"><rect x="14" y="34" width="3" height="4" fill={colors.shadow}/><rect x="24" y="34" width="3" height="4" fill={colors.shadow}/><animateTransform attributeName="transform" type="translate" values="0 0;-2 -1;0 0;2 -2;0 0" dur=".5s" repeatCount="indefinite"/></g>
    </g>}
    {kind === 'bird' && <g className="pet-anatomy pet-bird-anatomy">
      <path className="pet-wing pet-wing-left" style={pose(['rotate(0deg)','rotate(-38deg)','rotate(0deg)'])} d="M14 18H7v5h3v5h4v-3h3v-5z" fill={colors.outline}/><path style={pose(['translate(0, 0)','translate(-2px, -2px)','translate(0, 0)'])} d="M13 19H9v4h3v3h2v-4z" fill={colors.light}/>
      <path className="pet-wing pet-wing-right" style={pose(['rotate(0deg)','rotate(38deg)','rotate(0deg)'])} d="M26 18h7v5h-3v5h-4v-3h-3v-5z" fill={colors.outline}/><path style={pose(['translate(0, 0)','translate(2px, -2px)','translate(0, 0)'])} d="M27 19h4v4h-3v3h-2v-4z" fill={colors.light}/>
      <rect className="pet-peck" style={pose(['rotate(0deg)','rotate(35deg)','rotate(0deg)'])} x="29" y="22" width="3" height="1" fill="#f6c35c"/>
    </g>}
    {kind === 'mythic' && <g className="pet-anatomy pet-mythic-anatomy">
      <path className="pet-halo" d="M13 5h14M11 7h18" fill="none" stroke="#ffe9a0" strokeWidth="1"/>
      <rect className="pet-crown" x="18" y="2" width="4" height="2" fill="#ffe9a0"/>
      <rect className="pet-blink" x="14" y="18" width="3" height="1" fill="#ffe9a0"><animate attributeName="opacity" values="0;1;0" dur={actionDur} begin={actionBegin} repeatCount="indefinite"/></rect>
    </g>}
  </svg>
}

export default function YardJob({ market, cityId=0, characterId, gear, gearMarks, perks = [], upgrades = {}, level = 1, scoopOnly=false, rush=false, trial=false, delay=0, ridePoints=0, companionPet=null, companionMode=false, guidePet, onAction, onFinish, onQuit, onCallout }) {
  const char = characterById(characterId)
  const intro = !!guidePet
  const easy = intro || (!trial && !rush && !companionMode && level<=2 && delay<=3)
  const goal = intro ? 3 : BUSHES
  const hasPerk = useCallback((id) => perks.includes(id), [perks])
  const difficulty = 1 + Math.min(0.6, (level - 1) * 0.08)
  const speed = intro ? 66 : (34 + (upgrades.bike || 0) * 2.5 + (char.perkEffect.speed || 1) * 4) * (1 + Math.min(.20, (level - 1) * .015))
  const comboWindow = companionMode ? 6000 : COMBO_WINDOW
  const bag = Math.max(0, Math.min(5, Math.trunc(upgrades.bag) || 0))
  const capacity = (companionMode ? BUSHES : 3) + (hasPerk('magnet-bag') ? 2 : 0) + bag
  // Short routes have only five piles, so higher tiers also shorten the return trip.
  const unloadRadius = (easy ? 11 : 8) + Math.max(0, bag - 2) * 2
  const trialTime = trial ? (scoopOnly ? 2 : 4) : 0
  const SHIFT = Math.round(((companionMode ? 75 : scoopOnly ? (rush ? 16 : 20) : 46) + (hasPerk('rally-timer') ? 7 : 0)) / (1 + Math.min(0.25, (level - 1) * 0.04))) - delay - trialTime + (easy ? 12 : 0)

  const [objects, setObjects] = useState(()=>{
     const o=makeObjects(level)
     if(intro){
       o.obstacles=[]
       o.poops=[[23,55],[51,20],[78,53]].map(([x,y],i)=>({id:`p${i}`,x,y,found:true,scooped:false}))
       return o
     }
     if (companionMode) o.obstacles = []
    // Keep each pickup in a different patch; no multi-pile spawn at the bike.
    if(scoopOnly) [[20,26],[77,27],[48,48],[22,72],[79,70]].forEach(([x,y],i)=>{
      Object.assign(o.poops[i],{found:true,x:companionMode ? x : x+rand(-7,7),y:companionMode ? y : y+rand(-7,7),bonus:companionMode && i === 2})
    })
    return o
  })
  const [player, setPlayer] = useState(intro ? {x:33,y:80} : { ...TRUCK })
  const [phaseIndex, setPhaseIndex] = useState(scoopOnly?1:0)
  const [timeLeft, setTimeLeft] = useState(SHIFT)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [comboClock, setComboClock] = useState(0)
  const [carried, setCarried] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [banner, setBanner] = useState('Tap to walk · unload at your parked bike')
  const [chaos, setChaos] = useState(null)
  const [moving, setMoving] = useState(false)
  const [popping, setPopping] = useState(false)
  const [bagFlash, setBagFlash] = useState(false)
  const [ended, setEnded] = useState(false)
  const [specialCharges, setSpecialCharges] = useState(companionMode ? 2 : 0)
  const [specialActive, setSpecialActive] = useState(false)

  const objectsRef = useRef(objects); objectsRef.current = objects
  const playerRef = useRef(player)
  const keysRef = useRef({})
  const swipeRef = useRef(null)
  const destination = useRef(null)
  const movedOnce = useRef(false)
  const swipeTimerRef = useRef(null)
  const movingRef = useRef(false)
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const comboTimeRef = useRef(Date.now())
  const carriedRef = useRef(0)
  const mistakesRef = useRef(0)
  const phaseRef = useRef(phaseIndex)
  const hauled = useRef(0)
  const phaseTimer = useRef(null)
  useEffect(()=>()=>{ clearTimeout(phaseTimer.current); clearTimeout(swipeTimerRef.current) },[])
  const phaseLockRef = useRef(false)
  const finishedRef = useRef(false)
  const tierRef = useRef(0)
  const collectRef = useRef(() => {})
  const dumpRef = useRef(() => {})
  const popTimer = useRef(null)
  const bagTimer = useRef(null)
  const chaosTimer = useRef(null)
  const chaosRef = useRef(null)
  const hazardHitRef = useRef(false)
  const fullWarnRef = useRef(0)
  const obstacleWarnRef = useRef(0)
  const bannerTimer = useRef(null)
  const specialTimer = useRef(null)
  useEffect(() => () => {
    for (const timer of [popTimer, bagTimer, chaosTimer, bannerTimer, specialTimer]) clearTimeout(timer.current)
  }, [])

  const commit = useCallback((next) => { objectsRef.current = next; setObjects(next) }, [])

  const flashBanner = useCallback((text, ms = 1800) => {
    setBanner(text)
    clearTimeout(bannerTimer.current)
    bannerTimer.current = window.setTimeout(() => setBanner(null), ms)
  }, [])

  const clearChaos = useCallback(() => { chaosRef.current = null; setChaos(null) }, [])

  const specialName = companionPet?.species?.kind === 'rabbit' ? 'HOP BURST'
    : companionPet?.species?.kind === 'bird' ? 'WING DASH'
      : companionPet?.species?.kind === 'feline' ? 'POUNCE'
        : companionPet?.species?.kind === 'amphibian' ? 'GILL BOOST'
          : companionPet?.species?.kind === 'mythic' ? 'ASCEND' : 'ZOOMIES'

  const activateSpecial = useCallback(() => {
    if (!companionMode || ended || specialCharges <= 0 || specialActive) return
    setSpecialCharges((charges) => charges - 1)
    setSpecialActive(true)
    flashBanner(`${specialName}! Speed and pickup range boosted`, 1800)
    clearTimeout(specialTimer.current)
    specialTimer.current = window.setTimeout(() => setSpecialActive(false), 5000)
  }, [companionMode, ended, flashBanner, specialActive, specialCharges, specialName])

  const breakCombo = useCallback((reason) => {
    if (comboRef.current > 0) {
      comboRef.current = 0
      tierRef.current = 0
      setCombo(0)
      setComboClock(0)
      if (reason) flashBanner(reason)
    }
    comboTimeRef.current = Date.now()
  }, [flashBanner])

  const addScore = useCallback((n, comboGain = 0) => {
    scoreRef.current += n
    setScore(scoreRef.current)
    if (comboGain) {
      const now = Date.now()
      if (now - comboTimeRef.current > comboWindow) {
        comboRef.current = 0
        tierRef.current = 0
      }
      comboRef.current += comboGain
      comboTimeRef.current = now
      setCombo(comboRef.current)
    }
  }, [comboWindow])

  const award = useCallback((base, comboGain = 0) => {
    const mult = 1 + Math.min(0.75, Math.floor(comboRef.current / 4) * 0.15)
    addScore(Math.round(base * mult), comboGain)
  }, [addScore])

  const phaseDone = useCallback(() => {
    const cur = objectsRef.current
    const phase = phaseRef.current
    const clear =
      (phase === 0 && cur.bushes.every((b) => b.found)) ||
      (phase === 1 && (companionMode ? hauled.current >= BUSHES : cur.poops.every((p) => p.scooped) && carriedRef.current === 0)) ||
      (phase === 2 && cur.strips.every((s) => s.mowed)) ||
      (phase === 3 && cur.leaves.every((l) => l.raked) && carriedRef.current === 0)
    return clear
  }, [companionMode])

  const finish = useCallback((late) => {
    if (finishedRef.current) return
    finishedRef.current = true
    setEnded(true)
    const cur = objectsRef.current
    const done = cur.bushes.filter((b) => b.found).length + cur.poops.filter((p) => p.scooped).length +
      cur.strips.filter((s) => s.mowed).length + cur.leaves.filter((l) => l.raked).length
    const completion = scoopOnly ? hauled.current / goal : done / TARGETS
    const timeRatio = timeLeft / SHIFT
    const comboRatio = Math.min(1, comboRef.current / TIERS[2])
    const phases = phaseRef.current / YARD_PHASES.length
    const penalty = Math.min(0.35, mistakesRef.current * 0.07)
    let performance = clamp(completion * 0.5 + phases * 0.08 + timeRatio * 0.1 + comboRatio * 0.17 + 0.18 - penalty, 0, 1)
    if(scoopOnly) performance=clamp(completion*.88+timeRatio*.16+.05-penalty,0,1)
    if (late) performance *= 0.55
    if (late) { audio.hurt(); onCallout?.('late') }
    else { audio.fanfare(); onCallout?.('onTime') }
    onFinish({ performance, late, mistakes: mistakesRef.current, character: char, perks, completion, delivered:hauled.current })
  }, [timeLeft, SHIFT, onFinish, char, perks, onCallout, scoopOnly,goal])

  const advancePhase = useCallback(() => {
    if (phaseLockRef.current || finishedRef.current) return
    phaseLockRef.current = true
    if(scoopOnly || phaseRef.current===3) {finish(false);return}
    addScore(40)
    audio.phase()
    onCallout?.('phase')
    flashBanner('✨ STATION CLEAR! +40 · chain carries over!')
    const next = phaseRef.current + 1
    phaseTimer.current=window.setTimeout(() => {
      if (next >= YARD_PHASES.length) finish(false)
      else {
        phaseRef.current = next
        setPhaseIndex(next)
        flashBanner(`${YARD_PHASES[next].icon} ${YARD_PHASES[next].hint}`, 2200)
        phaseLockRef.current = false
      }
    }, 650)
  }, [addScore, finish, onCallout, flashBanner,scoopOnly])

  const dumpBag = useCallback(() => {
    const n = carriedRef.current
    if (n <= 0 || finishedRef.current) return
    if (phaseRef.current===1) hauled.current+=n
    carriedRef.current = 0
    setCarried(0)
    addScore(n * 8)
    audio.coin()
    setBagFlash(true)
    clearTimeout(bagTimer.current)
    bagTimer.current = window.setTimeout(() => setBagFlash(false), 350)
    flashBanner(`🚲 Unloaded ${n} at the bike`)
    if (phaseDone()) advancePhase()
  }, [addScore, advancePhase, flashBanner, phaseDone])

  dumpRef.current = dumpBag

  const collect = useCallback(() => {
    if (phaseLockRef.current || finishedRef.current) return
    const p = playerRef.current
    const cur = objectsRef.current
    const radius = PICKUP_RADIUS * (char.perkEffect.scoopRadius || 1) + (easy ? 2 : 0) + (companionMode ? 2.5 : 0) + (specialActive ? 4 : 0) + (hasPerk('magnet-bag') ? 1.5 : 0) + (upgrades.scoop || 0) * 0.7
    const phase = phaseRef.current
    let changed = false
    let points = 0
    let gain = 0

    if (phase === 0) {
      const hits = cur.bushes.filter((b) => !b.found && near(p, b, radius))
      if (hits.length) {
        changed = true
        const ids = new Set(hits.map((h) => h.id))
        // Super Sniffer reveals one extra bush nearby, not the whole lawn.
        if (hasPerk('super-sniffer')) {
          const extra = cur.bushes.filter((b) => !b.found && !ids.has(b.id))
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
          if (extra) ids.add(extra.id)
        }
        const bushes = cur.bushes.map((b) => ids.has(b.id) ? { ...b, found: true } : b)
        const poops = cur.poops.map((o) => ids.has(`b${o.id.slice(1)}`) ? { ...o, found: true } : o)
        commit({ ...cur, bushes, poops })
        points = 5 * ids.size
        gain = ids.size
        onCallout?.('found')
      }
    } else if (phase === 1) {
      const available = cur.poops.filter((o) => o.found && !o.scooped && near(p, o, radius))
      if (available.length && carriedRef.current >= capacity) {
        if (Date.now() - fullWarnRef.current > 1500) {
          fullWarnRef.current = Date.now()
          audio.hurt()
          flashBanner('🎒 Bag full! Walk back to the bike to unload.')
        }
        return
      }
      const slots = capacity - carriedRef.current
      const hits = available.slice(0, slots)
      if (hits.length) {
        changed = true
        const ids = new Set(hits.map((h) => h.id))
        const poops = cur.poops.map((o) => ids.has(o.id) ? { ...o, scooped: true } : o)
        commit({ ...cur, poops })
        if(intro && !carriedRef.current && !hauled.current){audio.dog();onAction?.('encounter')}
        carriedRef.current += hits.length
        setCarried(carriedRef.current)
        points = (hasPerk('golden-scoop') ? 50 : 25) * hits.length + hits.reduce((sum, hit) => sum + (hit.bonus ? 100 : 0), 0)
        gain = hits.length
        if (hits.some((hit) => hit.bonus)) flashBanner('🦴 GOLDEN TREAT! +100 · keep the chain alive', 2200)
        else if (hauled.current+carriedRef.current>=goal) flashBanner('Last pickup! Return to the bike to unload.')
        else if (carriedRef.current >= capacity) flashBanner('🎒 Bag full! Unload at the bike.')
      }
    } else if (phase === 2) {
      const hits = cur.strips.filter((o) => !o.mowed && near(p, o, radius))
      if (hits.length) {
        changed = true
        const ids = new Set(hits.map((h) => h.id))
        if (hasPerk('turbo-mower')) {
          const extra = cur.strips.filter((o) => !o.mowed && !ids.has(o.id))
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
          if (extra) ids.add(extra.id)
        }
        const strips = cur.strips.map((o) => ids.has(o.id) ? { ...o, mowed: true } : o)
        commit({ ...cur, strips })
        points = 15 * ids.size
        gain = ids.size
      }
    } else {
      const available = cur.leaves.filter((o) => !o.raked && near(p, o, radius))
      if (available.length && carriedRef.current >= capacity) {
        if (Date.now() - fullWarnRef.current > 1500) {
          fullWarnRef.current = Date.now()
          audio.hurt()
          flashBanner('🍂 Arms full! Walk back to the bike.')
        }
        return
      }
      const slots = capacity - carriedRef.current
      const hits = available.slice(0, slots)
      if (hits.length) {
        changed = true
        const ids = new Set(hits.map((h) => h.id))
        if (hasPerk('leaf-blower')) {
          const extra = cur.leaves.filter((o) => !o.raked && !ids.has(o.id))
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
          if (extra && carriedRef.current + ids.size < capacity) ids.add(extra.id)
        }
        const leaves = cur.leaves.map((o) => ids.has(o.id) ? { ...o, raked: true } : o)
        commit({ ...cur, leaves })
        carriedRef.current += ids.size
        setCarried(carriedRef.current)
        points = 15 * ids.size
        gain = ids.size
        if (carriedRef.current >= capacity) flashBanner('🍂 Arms full! Unload at the bike.')
      }
    }

    if (changed) {
      award(points, gain)
      audio.scoop()
      setPopping(true)
      clearTimeout(popTimer.current)
      popTimer.current = window.setTimeout(() => setPopping(false), 160)
      if (phaseDone()) advancePhase()
    }
  }, [advancePhase, award, capacity, char, commit, companionMode, easy, flashBanner, goal, hasPerk, intro, onAction, onCallout, phaseDone, specialActive, upgrades.scoop])
  collectRef.current = collect

  // movement, combo clock, carry dump, hazard contact
  useEffect(() => {
    if (ended) return
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const k = keysRef.current
      let dx = (k.right ? 1 : 0) - (k.left ? 1 : 0)
      let dy = (k.down ? 1 : 0) - (k.up ? 1 : 0)
      if(dx || dy)destination.current=null
      if(destination.current){
        dx=destination.current.x-playerRef.current.x
        dy=destination.current.y-playerRef.current.y
      }
      const isMoving = !!(dx || dy)
      if (isMoving !== movingRef.current) { movingRef.current = isMoving; setMoving(isMoving) }

      if (isMoving) {
        let slow = 1
        if (chaos && (chaos.type === 'sprinkler' || chaos.type === 'mud') && near(playerRef.current, chaos.pos, 13)) slow = hasPerk('hearth-shield') ? 0.85 : 0.5
        const n = Math.hypot(dx, dy)
        const distance=speed * (specialActive ? 1.7 : companionMode && comboRef.current >= 3 ? 1.25 : 1) * slow * dt
        const step=destination.current ? Math.min(n,distance) : distance
        if(destination.current && n<=distance)destination.current=null
        const next = {
          x: clamp(playerRef.current.x + (dx / n) * step, 5, 95),
          y: clamp(playerRef.current.y + (dy / n) * step, 10, 93),
        }
        const blocked = !companionMode && objectsRef.current.obstacles?.some((obstacle) => near(next, obstacle, 7))
        if (blocked) {
          destination.current=null
          if (Date.now() - obstacleWarnRef.current > 1200) {
            obstacleWarnRef.current = Date.now()
            flashBanner('🪨 BLOCKED! Find a route around the obstacle.', 1200)
          }
        } else {
          if(!movedOnce.current){movedOnce.current=true;onAction?.('move')}
          playerRef.current = next
          setPlayer(next)
        }
      }

      if (carriedRef.current > 0 && near(playerRef.current, TRUCK, unloadRadius)) dumpRef.current()

      if (!intro && comboRef.current > 0) {
        const left = 1 - (Date.now() - comboTimeRef.current) / comboWindow
        setComboClock(Math.max(0, left))
        if (left <= 0) breakCombo('🔥 COMBO COOLED! Chain lost')
      }

      if (chaos && !hazardHitRef.current && (chaos.type === 'sprinkler' || chaos.type === 'mud') && near(playerRef.current, chaos.pos, 11)) {
        hazardHitRef.current = true
        if (hasPerk('hearth-shield')) {
          addScore(40)
          flashBanner('🛡️ SHIELD BLOCK! +40')
        } else {
          mistakesRef.current += 1
          setMistakes(mistakesRef.current)
          setTimeLeft((t) => Math.max(0, t - 3))
          if (hasPerk('combo-keeper')) flashBanner(chaos.type === 'sprinkler' ? '💦 SPLASHED! -3s · chain held' : '🟤 MUD! -3s · chain held')
          else breakCombo(chaos.type === 'sprinkler' ? '💦 SPLASHED! -3s · combo lost' : '🟤 MUD! -3s · combo lost')
        }
      }

      collectRef.current()
    }
    let frame
    const loop = () => {
      tick()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [addScore, breakCombo, chaos, comboWindow, companionMode, ended, flashBanner, hasPerk, intro, onAction, speed, specialActive, unloadRadius])

  // departure clock
  useEffect(() => {
    if(intro)return
    const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000)
    return () => clearInterval(id)
  }, [intro])
  useEffect(() => { if (timeLeft <= 0) finish(true) }, [timeLeft, finish])

  // keyboard
  useEffect(() => {
    const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' }
    const set = (key, down) => { if (map[key]) keysRef.current[map[key]] = down }
    const down = (e) => { set(e.key, true); if (e.key.startsWith('Arrow')) e.preventDefault() }
    const up = (e) => set(e.key, false)
    const clear = () => { keysRef.current = {};destination.current=null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear) }
  }, [])

  // combo tiers
  useEffect(() => {
    if (combo >= TIERS[2] && tierRef.current < 3) { tierRef.current = 3; audio.combo(3); onCallout?.('legend') }
    else if (combo >= TIERS[1] && tierRef.current < 2) { tierRef.current = 2; audio.combo(2); onCallout?.('storm') }
    else if (combo >= TIERS[0] && tierRef.current < 1) { tierRef.current = 1; audio.combo(1); onCallout?.('hotStreak') }
  }, [combo, onCallout])

  // chaos escalates each phase
  useEffect(() => {
    if (phaseIndex === 0 || ended || companionMode || easy) return
    const id = setInterval(() => {
      if (chaos || phaseLockRef.current || finishedRef.current) return
      if (Math.random() > (trial ? 0.8 : 0.7) * difficulty) return
      const types = ['sprinkler', 'dog', 'gust', 'mud']
      const type = types[Math.floor(Math.random() * types.length)]
      hazardHitRef.current = false
      const next = { type, id: Date.now(), pos: { x: rand(12, 88), y: rand(18, 86) } }
      chaosRef.current = { ...next, active: true }
      setChaos(next)
      if (type === 'dog') {
        audio.dog(); onCallout?.('dog')
        flashBanner('🐕 LOOSE DOG! TAP IT BEFORE IT BITES!', 2000)
        chaosTimer.current = window.setTimeout(() => {
          if (finishedRef.current || !chaosRef.current?.active || chaosRef.current.id !== next.id) return
          chaosRef.current.active = false
          mistakesRef.current += 1
          setMistakes(mistakesRef.current)
          setTimeLeft((t) => Math.max(0, t - 4))
          if (hasPerk('combo-keeper')) flashBanner('🐕 DOG BIT! -4s · chain held')
          else breakCombo('🐕 DOG BIT! -4s · combo lost')
          clearChaos()
        }, 1800)
      } else if (type === 'gust') {
        const cur = objectsRef.current
        commit({
          ...cur,
          leaves: cur.leaves.map((l) => l.raked ? l : { ...l, x: rand(8, 92), y: rand(14, 86) }),
          poops: cur.poops.map((p) => p.scooped ? p : { ...p, x: clamp(p.x + rand(-8, 8), 8, 92), y: clamp(p.y + rand(-8, 8), 12, 88) }),
        })
        audio.hurt(); onCallout?.('gust')
        flashBanner('🍃 GUST! Targets moved — re-route!', 1800)
        chaosTimer.current = window.setTimeout(clearChaos, 1400)
      } else {
        audio.hurt(); onCallout?.('sprinkler')
        flashBanner(type === 'sprinkler' ? '💦 SPRINKLER ZONE! Avoid the water' : '🟤 MUD PATCH! Slow going', 1800)
        chaosTimer.current = window.setTimeout(clearChaos, 3200)
      }
    }, Math.max(2200, 3600 / difficulty))
    return () => clearInterval(id)
  }, [breakCombo, chaos, clearChaos, commit, companionMode, difficulty, easy, ended, flashBanner, hasPerk, onCallout, phaseIndex, trial])

  const onChaosDog = () => {
    if (chaos?.type !== 'dog') return
    clearTimeout(chaosTimer.current)
    if (chaosRef.current) chaosRef.current.active = false
    audio.dog()
    award(30, 2)
    clearChaos()
    flashBanner('🎉 GOOD DOG! +30 · chain saved')
  }

  const hold = (key, down) => { keysRef.current[key] = down }
  const beginSwipe = event => {
    if (event.target.closest('button') || !event.isPrimary) return
    event.currentTarget.setPointerCapture(event.pointerId)
    swipeRef.current = { x: event.clientX, y: event.clientY }
  }
  const moveSwipe = event => {
    if (!swipeRef.current || !event.isPrimary) return
    const dx = event.clientX - swipeRef.current.x
    const dy = event.clientY - swipeRef.current.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return
    swipeRef.current = null
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')
    keysRef.current[direction] = true
    clearTimeout(swipeTimerRef.current)
    swipeTimerRef.current = window.setTimeout(() => { keysRef.current[direction] = false }, 180)
  }
  const endSwipe = event => {
    if(swipeRef.current && event.type==='pointerup' && event.isPrimary){
      const field=event.currentTarget.querySelector('.yard-target-field').getBoundingClientRect()
      destination.current={
        x:clamp((event.clientX-field.left)*100/field.width,5,95),
        y:clamp((event.clientY-field.top)*100/field.height,10,93),
      }
    }
    swipeRef.current=null
  }
  const phase = YARD_PHASES[phaseIndex]
  const tier = combo >= TIERS[2] ? 3 : combo >= TIERS[1] ? 2 : combo >= TIERS[0] ? 1 : 0
  const comboTier = ['', 'HOT STREAK', 'SCŪPH STORM', 'LEGENDARY SCŪPHR'][tier]
  const tool = { find: '🔍', scoop: '🧹', mow: '🚜', rake: '🍂' }[phase.id]
  const urgent = timeLeft <= 8
  const full = carried >= capacity
  const returnToBike = full || (carried>0 && ((phase.id==='scoop' && hauled.current+carried>=goal) ||
    (phaseIndex===3 && objects.leaves.every(leaf=>leaf.raked))))
  const equippedTool = !full && phase.id==='scoop' && gearForSlot(gear?.tool,'tool',level)
  const collected=carried+hauled.current
  const nextTarget=returnToBike ? TRUCK : objects.poops.find(p=>!p.scooped)
  const walkTo = point => {destination.current=point}

  return (
    <div className={`yard-job action realm-bg ${getRealmForCity(cityId)?.bgClass || "realm-imperial-courtyard"} ${intro?'first-yard':''} ${companionMode ? 'companion-mode' : ''} ${urgent ? 'urgent' : ''} ${tier ? `tier-${['', 'hot', 'storm', 'legend'][tier]}` : ''}`}><div className="realm-overlay" aria-hidden="true"/>
      {intro ? <header className="guide-brief" role="status">
        <strong>{returnToBike?'Tap the bike to unload':collected?'Tap the glowing pile':'Tap a pile to scoop it'}</strong>
        <span>{collected}/{goal} piles · {returnToBike?'Last stop!':collected?`Follow ${guidePet.name} to the next pile.`:'No timer. Arrows work too.'}</span>
      </header> : <><div className="yard-hud">
        <button className="hud-quit" onClick={onQuit}>← Map</button><strong>{market}</strong>
        <div className="phase-track">
          {scoopOnly ? <b>🚲 DELIVERED {hauled.current}/{BUSHES}</b> : YARD_PHASES.map((p, i) => <div key={p.id} className={`phase-pill ${i < phaseIndex ? 'done' : i === phaseIndex ? 'active' : ''}`}><span>{p.icon}</span><small>{p.label}</small></div>)}
        </div>
        <div className="yard-hud-right">
          <span className="yard-score" aria-label="SCŪPH Bonus progress">{ridePoints+hauled.current*200}/{SCUPH_ROUTE_TARGET} pts</span>
          <span className={`timer ${urgent ? 'low' : ''}`}>⏱ {timeLeft}s</span>
        </div>
      </div>

      <div className="departure-bar"><i style={{ width: `${(timeLeft / SHIFT) * 100}%` }} /><span>{urgent ? '⏰ DEPARTURE IMMINENT!' : `${trial?'OLYMPUS TRIAL':'NEXT CHARIOT'} · ${timeLeft}s LEFT`}</span></div>
      <div className="pressure-bar">
        <div className="combo-meter"><span>🔥 CHAIN {combo}</span><i style={{ width: `${comboClock * 100}%` }} /></div>
        <div className={`bag-meter ${returnToBike ? 'full' : ''} ${bagFlash ? 'flash' : ''}`}><span>🎒 {carried}/{capacity}</span><small>{returnToBike ? 'UNLOAD AT BIKE!' : 'carry limit'}</small></div>
        <div className="mistake-meter">⚠ {mistakes} mistakes</div>
      </div></>}

       <div className="yard-arena" onPointerDown={beginSwipe} onPointerMove={moveSwipe} onPointerUp={endSwipe} onPointerCancel={endSwipe}>
        <YardScenery realm={market} night={rush} />
        <div className="yard-target-field">
          <button type="button" className={`yard-truck ${returnToBike ? 'calling' : ''}`} onClick={()=>walkTo(TRUCK)} style={{ left: `${TRUCK.x}%`, top: `${TRUCK.y}%` }}><BlockArt kind="bike"/><small>BIKE · UNLOAD</small></button>
          {intro && collected>0 && nextTarget && <div className="yard-friend" style={{left:`${nextTarget.x+(nextTarget.x>55?-16:16)}%`,top:`${nextTarget.y-9}%`}}>
            <PetPortrait pet={guidePet} showBackground={false}/>
          </div>}
           {!companionMode && objects.obstacles?.map((obstacle) => (
             <div key={obstacle.id} className={`yard-obstacle ${obstacle.kind}`} style={{ left: `${obstacle.x}%`, top: `${obstacle.y}%` }} aria-label="Yard obstacle">{obstacle.kind === 'rock' ? '🪨' : obstacle.kind === 'bench' ? '🪑' : '🌿'}</div>
           ))}
           {phase.id === 'find' && objects.bushes.filter((b) => !b.found).map((b) => (
             <div key={b.id} className="yard-obj bush" style={{ left: `${b.x}%`, top: `${b.y}%` }}><BlockArt kind="pine"/><span className="question">?</span></div>
          ))}
           {phase.id === 'scoop' && objects.poops.filter((p) => p.found && !p.scooped).map((p, index) => (
             <button key={p.id} type="button" aria-label={`Scoop pile ${Number(p.id.slice(1))+1}`} onClick={()=>walkTo(p)} className={`yard-obj poop ${intro && index===0?'next-pile':''} ${p.bonus ? 'bonus-pile' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}><BlockArt kind="pile"/><span className="target-number">{Number(p.id.slice(1))+1}</span>{p.bonus && <span className="bonus-mark">🦴</span>}</button>
          ))}
          {phase.id === 'mow' && objects.strips.filter((s) => !s.mowed).map((s) => (
             <div key={s.id} className="yard-obj strip" style={{ left: `${s.x}%`, top: `${s.y}%` }}><BlockArt kind="grass"/></div>
          ))}
          {phase.id === 'mow' && objects.strips.filter((s) => s.mowed).map((s) => (
            <div key={s.id} className="yard-obj mowed" style={{ left: `${s.x}%`, top: `${s.y}%` }} />
          ))}
          {phase.id === 'rake' && objects.leaves.filter((l) => !l.raked).map((l) => (
             <div key={l.id} className="yard-obj leaf" style={{ left: `${l.x}%`, top: `${l.y}%` }}><BlockArt kind="leaf"/></div>
          ))}
          {phase.id === 'rake' && objects.leaves.filter((l) => l.raked).map((l) => (
            <div key={l.id} className="yard-obj raked" style={{ left: `${l.x}%`, top: `${l.y}%` }}>🍁</div>
          ))}

          {chaos && (chaos.type === 'sprinkler' || chaos.type === 'mud') && (
            <div className={`hazard-zone ${chaos.type}`} style={{ left: `${chaos.pos.x}%`, top: `${chaos.pos.y}%` }}>
              {chaos.type === 'sprinkler' ? '💦' : '🟤'}
            </div>
          )}

          <div className={`yard-player ${moving ? 'moving' : ''} ${popping ? 'popping' : ''} ${companionMode && combo >= 3 ? 'zoomies' : ''} ${companionPet ? `companion-player companion-${companionPet.species.kind}` : ''}`} style={{ left: `${player.x}%`, top: `${player.y}%` }}>
            {companionPet
              ? <CompanionSprite pet={companionPet} />
               : <FieldHero char={char} gear={gear} gearMarks={gearMarks}/>}
            {phase.id==='scoop'&&!equippedTool&&!full ? <HandScoop/> :
              <span className="yard-tool">{equippedTool?<GearArt id={equippedTool.id} marks={gearMarks?.[equippedTool.id]} label={equippedTool.name}/>:full?<BlockArt kind="truck"/>:tool}</span>}
            {intro && popping && <span className="scoop-feedback" aria-hidden="true">+1</span>}
          </div>
        </div>

        {chaos?.type === 'dog' && <button className="chaos-dog" onClick={onChaosDog}>🐕</button>}
          {!intro && banner && <div className="yard-banner">{banner}</div>}
          {comboTier && <div className="combo-tier"><span className="combo-x">x{combo}</span> {comboTier}</div>}
          {ended && companionPet && <div className="companion-finish" role="dialog" aria-label="Companion patrol complete">
            <div className="companion-finish-card">
              <div className="eyebrow">COMPANION PATROL COMPLETE</div>
              <h2>{timeLeft <= 0 ? 'The yard needs another run.' : 'Olympus is spotless.'}</h2>
              <p>{timeLeft <= 0 ? 'Beat the departure clock and keep your chain alive.' : `${companionPet.name} cleared the yard with ${scoreRef.current} points.`}</p>
              <button className="btn btn-primary" onClick={onQuit}>{timeLeft <= 0 ? 'TRY AGAIN' : 'RETURN TO COMPANIONS'}</button>
            </div>
          </div>}
        </div>

      {intro ? <footer className="guide-footer">
        <span>{char.name} · {market}</span>
        <button className="primary-btn" onClick={()=>walkTo(nextTarget)}>{returnToBike?'Unload at bike →':'Walk to next pile →'}</button>
      </footer> : <><div className="yard-bottom">
        <div className="combo-plate">🔥 <strong>x{combo}</strong> / {TIERS[2]}</div>
         <div className="yard-hint">{companionMode ? 'Move to a numbered pile · press SCOOP · grab the 🦴 treat · unload all 5 at 🚲' : `Tap to walk or use arrows · ${objects.obstacles?.length ? 'Dodge obstacles · ' : ''}Unload at the bike`}</div>
        {companionMode && <div className="companion-actions">
          <button className="companion-scoop-button" onClick={() => collectRef.current()} disabled={ended}>SCOOP</button>
          <button className={`companion-special-button ${specialActive ? 'active' : ''}`} onClick={activateSpecial} disabled={ended || specialCharges <= 0 || specialActive}>{specialActive ? `${specialName} · ACTIVE` : `${specialName} ×${specialCharges}`}</button>
        </div>}
        <div className="perk-strip">{perks.length === 0 ? <span className="no-perks">No perks yet — level up to earn one!</span> : perks.map((id) => <span key={id} className="perk-chip">{id.replace(/-/g, ' ')}</span>)}</div>
      </div>

            <div className="yard-joystick" aria-label="Move joystick">
        <div className="yard-joy-base"
          onPointerDown={(e)=>{ const r=e.currentTarget.getBoundingClientRect(); const move=(ev)=>{ const dx=(ev.clientX-(r.left+r.width/2))/(r.width/2); const dy=(ev.clientY-(r.top+r.height/2))/(r.height/2); const dead=.22; keysRef.current.left=dx<-dead; keysRef.current.right=dx>dead; keysRef.current.up=dy<-dead; keysRef.current.down=dy>dead; e.currentTarget.style.setProperty('--jx', Math.max(-18,Math.min(18,dx*18))+'px'); e.currentTarget.style.setProperty('--jy', Math.max(-18,Math.min(18,dy*18))+'px'); e.currentTarget.dataset.active='1'; }; const up=()=>{ keysRef.current.left=keysRef.current.right=keysRef.current.up=keysRef.current.down=false; e.currentTarget.style.setProperty('--jx','0px'); e.currentTarget.style.setProperty('--jy','0px'); e.currentTarget.dataset.active='0'; window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up); }; window.addEventListener('pointermove',move); window.addEventListener('pointerup',up); window.addEventListener('pointercancel',up); move(e); }}
        >
          <span className="yard-joy-ring" aria-hidden="true"></span>
          <span className="yard-joy-knob" aria-hidden="true"></span>
        </div>
        <div className="yard-joy-hint" aria-hidden="true">move</div>
      </div></>}
    </div>
  )
}
import { BlockArt } from './BlockArt.jsx'
