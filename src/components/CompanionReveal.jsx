import React, { useEffect, useRef, useState } from 'react'
import { petFor, SUPPLY } from '../data/petCollection.js'
import { sampleCompanions } from '../game/companionShuffle.js'
import PetPortrait from './PetPortrait.jsx'
import './companionReveal.css'

const side = 3
const travel = 13
const duration = 1450
const number = id => `#${String(id).padStart(4, '0')}`

function strip(current, target) {
  const ids = sampleCompanions(side * 2 + 1 + (target ? travel : 0), [current, target])
  if (current) ids[side] = current
  if (target) ids[side + travel] = target
  return ids.map(petFor)
}

function Reel({ cards, rolling, finish, showCenter }) {
  return <div className="reveal-track" aria-hidden="true"
    onAnimationEnd={event => { if (event.target === event.currentTarget) finish() }}
    style={{ '--start': `${-side * 100}%`, '--end': `${-(side + travel) * 100}%`, '--duration': `${duration}ms` }}>
    {cards.map((pet, i) => <div key={pet.id} className="reveal-slot">
      <div className="reveal-tile">
        {i === side && !showCenter ? <span>?</span> : <PetPortrait pet={pet} paused={rolling || i !== side} />}
      </div>
    </div>)}
  </div>
}

export function ShuffleIcon() {
  return <svg width="21" height="21" viewBox="0 0 20 20" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="currentColor" d="M1 4h5v2h2v2H6V7H1zm0 10h4v-2h2v-2h2V8h2V6h2V4h2V1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1V7h-1v1h-1v2h-2v2H9v2H7v2H5v1H1zm10-1h2v1h2v-3h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v-2h-3v-2h-1z" />
  </svg>
}

// The reel only displays a choice. Its completion never reserves, signs or
// pays. The caller locks it while a wallet prompt or order is outstanding.
export default function CompanionReveal({
  pet, pick, onPick, setDrawing, auto = false, disabled = false, delivered = false,
  preview = false, label = 'Shuffle again',
}) {
  const [cards, setCards] = useState(() => strip(pet?.id))
  const [motion, setMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState('')
  const [pack, setPack] = useState([])
  const recent = useRef([])
  const pending = useRef(null)
  const started = useRef(false)
  const stage = useRef(null)
  const rolling = phase === 'rolling'
  const drawing = rolling || phase === 'checking'
  const visible = pet && !drawing

  useEffect(() => {
    if (auto && !started.current) {
      started.current = true
      shuffle()
    }
    return () => clearTimeout(pending.current?.timer)
  }, [])

  // Manual ID entry in the diagnostic screen can also change the selection.
  useEffect(() => {
    if (pet && !pending.current && cards[side].id !== pet.id) {
      setCards(strip(pet.id))
      setPhase('idle')
      setError('')
    }
  }, [pet?.id])

  function finish() {
    const draw = pending.current
    if (!draw?.target) return
    clearTimeout(draw.timer)
    pending.current = null
    recent.current = draw.excluded.slice(0, 63)
    setCards(draw.cards.slice(travel))
    setPhase('landed')
    if (delivered) setPack(all => [pet, ...all.filter(item => item.id !== pet.id)].slice(0, 5))
    onPick(draw.target)
    setDrawing(false)
  }

  async function shuffle() {
    if (pending.current || disabled) return
    const excluded = [...new Set([pet?.id, ...recent.current].filter(Boolean))]
    const draw = { excluded }
    pending.current = draw
    setError('')
    setDrawing(true)
    setPhase('checking')
    if (stage.current?.getBoundingClientRect().top < 0) stage.current.scrollIntoView({ block: 'center' })
    try {
      const id = pick ? await pick(excluded) : sampleCompanions(1, excluded)[0]
      if (!Number.isInteger(id) || id < 1 || id > SUPPLY || excluded.includes(id)) throw Error('No fresh pick')
      draw.target = id
      draw.cards = strip(pet?.id, id)
      if (!motion) return finish()
      setCards(draw.cards)
      setPhase('rolling')
      // A suspended tab or disabled CSS animation must not trap the controls.
      draw.timer = setTimeout(finish, duration + 200)
    } catch {
      pending.current = null
      setPhase('idle')
      setDrawing(false)
      setError('Couldn’t find an available companion. Try again in a moment.')
    }
  }

  const collected = delivered && pet ? [pet, ...pack] : pack
  return <section className="companion-reveal" aria-label="Companion shuffle" ref={stage}
    data-phase={phase} data-pet={visible ? pet.id : undefined} data-delivered={delivered && !drawing} data-motion={motion}
    style={{ '--rarity': visible ? pet.tier.color : '#ffc53d' }}>
    <div className="reveal-marquee" aria-hidden="true">
      <span>{delivered && !drawing ? 'Welcome to the pack!' : 'Olympus Companions'}</span>
    </div>
    <div className="reveal-window">
      <Reel cards={cards} rolling={rolling} finish={finish} showCenter={rolling || Boolean(pet)} />
      <div className="reveal-frame" aria-hidden="true" />
      {(phase === 'landed' || delivered) && !drawing && <div className="reveal-sparks" key={delivered ? 'mint' : 'pick'} aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--a': `${22.5 * i}deg`, '--delay': `${i % 3 * 65}ms` }} />)}
      </div>}
    </div>
    <div className="reveal-result">
      <div className="reveal-details" aria-live="polite" aria-atomic="true">
        {visible ? <>
          <div className="reveal-title"><strong>{pet.name}</strong> <span>{number(pet.id)}</span></div>
          <div className="reveal-traits"><b>{pet.tier.name}</b> {pet.breed.name} · {pet.coat.name} coat</div>
        </> : <strong>{rolling ? 'Shuffling…' : drawing ? 'Finding a companion…' : 'Pick a companion'}</strong>}
      </div>
      {(!disabled || drawing) && <button type="button" className="reveal-btn" disabled={phase === 'checking'}
        onClick={rolling ? finish : shuffle}>
        <ShuffleIcon />{rolling ? 'Skip reveal' : phase === 'checking' ? 'Checking…' :
          delivered ? 'Reveal another' : pet ? label : 'Try again'}
      </button>}
      {disabled && !drawing && <span className="reveal-locked">Selection locked</span>}
    </div>
    {error && <div className="reveal-error" role="alert">{error}</div>}
    {!disabled && <div className="reveal-note">
      {preview && <span>Free preview</span>}
      <label><input type="checkbox" checked={motion} onChange={event => {
        setMotion(event.target.checked)
        if (rolling) finish()
      }} disabled={phase === 'checking'} /> Animate shuffle</label>
    </div>}
    {collected.length > 0 && <div className="reveal-pack" aria-label="Recent mints">
      <strong>Recent mints</strong>
      {collected.map(item => <a href={`./?companion=${item.id}`} key={item.id} aria-label={`View ${item.name} ${number(item.id)}`}>
        <PetPortrait pet={item} paused />{number(item.id)}
      </a>)}
    </div>}
  </section>
}
