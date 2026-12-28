import React, { useEffect, useState } from 'react'
import { CHARACTERS } from '../../data/gameData.js'
import { cities, owned, nextMarket, count } from '../../game/region.js'
import { achievementProgress, academyProgress } from '../../game/progression.js'
import { progressToNextLevel } from '../../game/engine.js'
import { OLYMPUS } from '../../data/olympusAssets.js'
import { GEAR } from '../../data/gear.js'
import { MAX_LEVEL, careerRank } from '../../data/career.js'
import CareerBadge from '../CareerBadge.jsx'
import { RELAY_LIMIT, TRIAL_RELAY_LIMIT } from '../FetchRelay.jsx'
import { BlockArt } from '../BlockArt.jsx'
import OlympusCamp from './OlympusCamp.jsx'
import TrialToggle from '../TrialToggle.jsx'
import CompanionFieldLog from '../CompanionFieldLog.jsx'
import PetPortrait from '../PetPortrait.jsx'
import CompanionPortrait from '../ListingBadges.jsx'
import { activeCompanion, bondStatus } from '../../game/companionBond.js'
import { isUnlocked, streakDay } from '../../game/firstRun.js'
import { petFor, SUPPLY } from '../../data/petCollection.js'
import { trailGuest } from '../../game/companionCards.js'
import './home.css'

const MODES = [
  {id:'route', name:'eBike Route', desc:'Take the main road or risk a tighter shortcut to save time and travel costs.', meta:'Risk & timing', art:'bike'},
  {id:'urgent', name:'Rush Cleanup', desc:'A faster ride and a shorter service clock.', meta:'High pressure', art:'cone'},
  {id:'yard', name:'Yard Refresh', desc:'Find, scoop, mow, and rake before time runs out.', meta:'Four phases', art:'leaf'},
  {id:'mower', name:'Mower Maze', desc:'Plan your stripes, clear new lawns, and stay under the fuel budget.', meta:'Route planning', art:'grass'},
  {id:'walk', name:'Pack Walk', desc:'Pick your pace and save whistles for the bridges. A tight pack earns a premium.', meta:'Pace & formation', art:'worker'},
  {id:'fetch', name:'Fetch Relay', desc:`Bring six relics home in ${RELAY_LIMIT}s. Chain your returns.`, meta:'Team strategy', art:'truck'},
]

export default function HomeScreen({save, cityId, onPlay, onNavigate, onTrialChange,onSaveNotes,onEquip,onFieldLog}){
  const [reading,setReading]=useState(null)
  const [today,setToday]=useState(()=>trailGuest())
  useEffect(()=>{
    const update=()=>setToday(trailGuest())
    const timer=setInterval(update,60000)
    document.addEventListener('visibilitychange',update)
    return ()=>{ clearInterval(timer);document.removeEventListener('visibilitychange',update) }
  },[])
  const guest=petFor(today)
  const partners=Object.values(save.companionMastery).filter(m=>bondStatus(m).count>0).length
  const pet=petFor(activeCompanion(save))
  const mastery=save.companionMastery[pet.id]
  const bond=bondStatus(mastery)
  const [motionEnabled, setMotionEnabled] = useState(() => {
    if (typeof window === 'undefined') return true
    const saved = window.localStorage.getItem('scuph-motion')
    return saved ? saved === 'on' : !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const active = CHARACTERS.find(c=>c.id===save.activeCharacter)||CHARACTERS[0]
  const xp = progressToNextLevel(save.xp, save.level)
  const ach = achievementProgress(save)
  const unlockedAch = ach.filter(a=>a.unlocked).length
  const ap = academyProgress(save)
  const campaignDone = cities.filter(c=>owned(save,c.id)).length
  const nextCity = nextMarket(save)
  const trial = save.settings.trials === true
  const records = trial ? save.trialRecords : save.routeRecords
  const nextGear = GEAR.find(item=>item.level>save.level)
  const rank = careerRank(save.level)
  useEffect(() => {
    const keydown = (event) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable], [role=dialog]')) return
      if (document.querySelector('[role=dialog]')) return
      const mode = /^[1-6]$/.test(event.key) ? MODES[Number(event.key)-1] : null
      if (mode && isUnlocked(save, `mode:${mode.id}`)) { event.preventDefault(); onPlay(mode.id) }
    }
    window.addEventListener('keydown',keydown)
    return () => window.removeEventListener('keydown',keydown)
  }, [onPlay, save])

  const toggleMotion = () => setMotionEnabled(value => {
    const next = !value
    window.localStorage.setItem('scuph-motion', next ? 'on' : 'off')
    return next
  })
  return <div className={`dispatch-home ${motionEnabled ? 'motion-enabled' : 'motion-paused'}`}>
    <section className="camp-banner" aria-labelledby="camp-title">
      <OlympusCamp heroId={active.id} gear={save.gear} gearMarks={save.gearMarks} pet={pet} guest={guest} motion={motionEnabled}/>
      <div className="camp-copy">
        <div className="eyebrow">MAPLE VALLEY TO OLYMPIA</div>
        <h2 id="camp-title">AGE OF <em>OLYMPUS</em></h2>
        <p>Ride the route. Clear the yard. Build your crew.</p>
        <div className="camp-streak-pill" style={{display:'inline-block',margin:'0 0 10px',padding:'3px 10px',border:'1px solid #82f5ef',borderRadius:999,fontSize:11,letterSpacing:'.12em',color:'#82f5ef'}}>🔥 DAY {streakDay(save)} STREAK</div>
        <button className="primary-btn" onClick={()=>onNavigate('map')}>Open Campaign Map →</button>
        <button className="ghost-btn camp-daily-link" onClick={()=>onNavigate('empire')}>Daily Dispatch &amp; HQ</button>
        <button className="camp-motion-toggle" onClick={toggleMotion} aria-pressed={motionEnabled}>
          {motionEnabled ? 'Motion: On' : 'Motion: Off'}
        </button>
      </div>
      <div className="camp-status">
        <div><span className="eyebrow">ACTIVE HERO</span><strong>{active.name}</strong><span>{active.title} · {active.perkShort}</span></div>
          <div><span className="eyebrow">{nextCity?'NEXT TOWN':'REGION CONQUERED'}</span><strong>{nextCity?.name||'All towns secured'}</strong><span>{nextCity?`${count(save,nextCity.id)}/${nextCity.goal} regulars`:`${campaignDone}/${cities.length} flags`}</span></div>
      </div>
    </section>

    <div className="stat-grid camp-stats">
      <div className="stat-card"><div className="label">LEVEL</div><div className="value">{save.level}/{MAX_LEVEL}</div><div className="xpbar" aria-label={xp.label}><i style={{width:`${xp.pct}%`}}/></div></div>
      <div className="stat-card"><div className="label">GAME COINS</div><div className="value"><img src={OLYMPUS.items.coin.icon} alt="" width="22" height="22"/> {save.coins.toLocaleString()}</div></div>
      <div className="stat-card"><div className="label">CAMPAIGN</div><div className="value">{campaignDone}/{cities.length}</div></div>
      <div className="stat-card"><div className="label">ACHIEVEMENTS</div><div className="value">{unlockedAch}/{ach.length}</div></div>
    </div>

    <div className="career-preview">
      <div><CareerBadge rank={rank}/><span>{rank.title} · {xp.label}</span></div>
      <button className="ghost-btn" onClick={()=>onNavigate('career')}>Career ranks →</button>
    </div>
    <div className="camp-bond">
      <CompanionPortrait pet={pet} compact />
      <div><strong>{pet.name} · {bond.rank}</strong><small>{bond.next}</small></div>
      <button className="ghost-btn" onClick={()=>{onFieldLog?.();setReading(pet.id)}}>Field Log · {bond.unlocked}/4</button>
      <button className="ghost-btn" onClick={()=>{
        onNavigate('token')
        requestAnimationFrame(()=>document.querySelector('.pet-stage')?.scrollIntoView({block:'center'}))
      }}>Choose companion</button>
    </div>
    <section className="trail-guest" aria-label="Today’s trail guest">
      <CompanionPortrait pet={guest} compact />
      <div><span>Today’s trail guest · #{String(today).padStart(4,'0')}</span>
        <strong>{guest.name} · {guest.breed.name}</strong></div>
      <small>Adventured with {partners.toLocaleString()} / {SUPPLY.toLocaleString()}<br/>New guest at 00:00 UTC</small>
      <button className="ghost-btn" onClick={()=>{onFieldLog?.();setReading(today)}} aria-haspopup="dialog">Meet {guest.name} →</button>
    </section>
    {reading && <CompanionFieldLog pet={petFor(reading)} mastery={save.companionMastery[reading]} onSaveNotes={onSaveNotes}
      active={reading===pet.id} onEquip={()=>onEquip(reading)} onClose={()=>setReading(null)}/>}
    <div className="section-title dispatch-title"><h2>Choose a dispatch</h2><span>Keyboard: <kbd>1</kbd>–<kbd>6</kbd></span></div>
    <TrialToggle enabled={trial} onChange={onTrialChange}/>
    <div className="mode-cards dispatch-modes">
      {MODES.map((m,index)=>{
        const locked = !isUnlocked(save, `mode:${m.id}`)
        const art = (m.id==='fetch' || m.id==='walk')
          ? <PetPortrait pet={pet} className="dispatch-mode-pet" showBackground={false} paused={!motionEnabled}/>
          : <BlockArt kind={m.art} character={active}/>
        return <article key={m.id} className={`mode-card dispatch-mode${locked?' locked':''}`} data-mode={m.id} aria-disabled={locked||undefined}>
        <div className="dispatch-mode-art" aria-hidden="true">{art}<kbd>{index+1}</kbd></div>
        <div className="meta">{m.meta}</div><h3>{m.name}</h3>
        <p>{trial&&m.id==='fetch'?`Bring six relics home in ${TRIAL_RELAY_LIMIT}s. Chain your returns.`:m.desc}</p>
        <p className="dispatch-best">{trial?'Trial best':'Town best'} · {records?.[`${cityId}:${m.id}`]?.toLocaleString()??'—'}</p>
        <button className="primary-btn" aria-keyshortcuts={String(index+1)} disabled={locked} onClick={()=>onPlay(m.id)}>{locked?'🔒 Unlock with first dispatch':`Play ${m.name} →`}</button>
      </article>})}
    </div>

    <div className="camp-links">
      <button className="ghost-btn" onClick={()=>onNavigate('business')}>Business Ledger →</button>
      <button className="ghost-btn" onClick={()=>onNavigate('locker')}>SCŪPH Locker{nextGear?` · Lv ${nextGear.level}: ${nextGear.name}`:''}</button>
      <button className="ghost-btn" onClick={()=>onNavigate('academy')}>Free Business Sprint ? {ap.done}/{ap.total} lessons</button>
      <button className="ghost-btn" onClick={()=>onNavigate('token')}>$SCUPH Info</button>
    </div>
  </div>
}
