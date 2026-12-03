import React from 'react'
import { CHARACTERS } from '../../data/gameData.js'
import { cities, owned, open, count } from '../../game/region.js'
import { achievementProgress, academyProgress } from '../../game/progression.js'
import { progressToNextLevel } from '../../game/engine.js'

const MODES = [
  {id:'route',name:'eBike Route',desc:'Ride, dodge hazards, collect brass paws, park and scoop.',meta:'Skill + timing'},
  {id:'urgent',name:'Rush Cleanup',desc:'Urgent dispatch with tighter pressure and faster pace.',meta:'High pressure'},
  {id:'yard',name:'Yard Refresh',desc:'Full yard service: find, scoop, mow, rake.',meta:'4-phase service'},
  {id:'mower',name:'Mower Maze',desc:'Slide until hedge. Plan every stripe before fuel runs out.',meta:'Puzzle'},
  {id:'walk',name:'Pack Walk',desc:'Guide an expanding dog pack through obstacles.',meta:'Formation skill'},
  {id:'fetch',name:'Fetch Relay',desc:'Assign 3 dogs to fetch 6 balls in 60 seconds.',meta:'Parallel strategy'},
]

export default function HomeScreen({save, cityId, onPlay, onNavigate}){
  const active = CHARACTERS.find(c=>c.id===save.activeCharacter)||CHARACTERS[0]
  const xp = progressToNextLevel(save.xp, save.level)
  const ach = achievementProgress(save)
  const unlockedAch = ach.filter(a=>a.unlocked).length
  const ap = academyProgress(save)
  const campaignDone = cities.filter(c=>owned(save,c.id)).length
  const nextCity = cities.find(c=>open(save,c.id)&&!owned(save,c.id)) || cities[cityId] || cities[0]
  return <div>
    <section className="hero-banner">
      <div>
        <div className="eyebrow">SCUPH DIGITAL UNIVERSE � MAPLE VALLEY TO OLYMPIA</div>
        <h2>AGE OF <em>OLYMPUS</em></h2>
        <p>A premium retro pixel-art adventure where pet cleanup becomes legend. Guide heroic hounds through mythic realms, clear every yard, and claim your laurel. <strong>Time to SCUPH.</strong></p>
        <div className="notice" style={{marginTop:12}}>Signature hero: Argos the Golden — golden retriever, black "Deal With It" sunglasses, golden laurel crown, crimson Roman cape. <strong>Asset system ready:</strong> replace SVG placeholders in <code>public/assets/olympus/characters/</code> with final pixel sheets (same IDs/filenames).</div>
        <div className="hero-actions">
          <button className="primary-btn" onClick={()=>onNavigate('map')}>Start / Continue Adventure</button>
          <button className="ghost-btn" onClick={()=>onNavigate('academy')}>Train in Academy</button>
          <button className="ghost-btn" onClick={()=>onNavigate('token')}>$SCUPH Info</button>
        </div>
      </div>
      <div className="panel-card">
        <div className="eyebrow">ACTIVE SCUPHR</div>
        <div style={{margin:'8px 0'}}><img src={`/assets/olympus/characters/${active.id==='sir-scoops'?'argos-golden':active.id==='hopscotch'?'scout-shepherd':active.id==='duchess-litterly'?'cleo-tabby':active.id==='sir-wags'?'brutus-pit':active.id==='sir-hearthguard'?'titan-bulldog':'corgi-caesar'}.png`} alt={active.name} width="96" height="96" style={{imageRendering:'pixelated'}}/></div>
        <h3 style={{margin:0}}>{active.name}</h3>
        <p>{active.title} � {active.perk}</p>
        <div className="xpbar"><i style={{width:`${xp.pct}%`}}/></div>
        <p className="small">Level {save.level} � XP {xp.current}/{xp.need}</p>
        <div className="notice">Next challenge: <strong>{nextCity.name}</strong> � {count(save,nextCity.id)}/{nextCity.goal} regulars.</div>
      </div>
    </section>

    <div className="stat-grid">
      <div className="stat-card"><div className="label">LEVEL</div><div className="value">{save.level}</div></div>
      <div className="stat-card"><div className="label">COINS</div><div className="value">🪙 {save.coins}</div></div>
      <div className="stat-card"><div className="label">CAMPAIGN</div><div className="value">{campaignDone}/{cities.length}</div></div>
      <div className="stat-card"><div className="label">ACHIEVEMENTS</div><div className="value">{unlockedAch}/{ach.length}</div></div>
    </div>

    <div className="section-title"><h2>Play a Mode</h2><span className="badge">Existing modes preserved</span></div>
    <div className="mode-cards">
      {MODES.map(m=> <div key={m.id} className="mode-card">
        <div className="meta">{m.meta}</div>
        <h3>{m.name}</h3>
        <p>{m.desc}</p>
        <p className="small">Best: {save.routeRecords?.[`${cityId}:${m.id}`]||save.routeRecords?.[`${nextCity.id}:${m.id}`]||0}</p>
        <button className="primary-btn" onClick={()=>onPlay(m.id)}>Play {m.name}</button>
      </div>)}
    </div>

    <div className="grid-2" style={{marginTop:16}}>
      <div className="panel-card"><h3>Campaign Progress</h3><p>{campaignDone} realms secured across the South Sound empire. Olympia is the final throne.</p><div className="xpbar"><i style={{width:`${(campaignDone/cities.length)*100}%`}}/></div><p className="small">Next target: {nextCity.name}</p><div className="small" style={{marginTop:8}}>Realms: Gardens of Olympus · Roman Colosseum · Forgotten Temple · Valley of the Gods · Golden Acropolis · Midnight Kingdom · Imperial Courtyard · Throne of Hercules</div><button className="ghost-btn" onClick={()=>onNavigate('map')}>Open Campaign Map</button></div>
      <div className="panel-card"><h3>Academy Progress</h3><p>Learn real cleanup, safety, route planning, and business fundamentals.</p><div className="xpbar"><i style={{width:`${ap.pct}%`}}/></div><p className="small">{ap.done}/{ap.total} lessons complete</p><button className="ghost-btn" onClick={()=>onNavigate('academy')}>Open Academy</button></div>
    </div>
  </div>
}
