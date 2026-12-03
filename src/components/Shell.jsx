import React from 'react'
import { progressToNextLevel } from '../game/engine.js'
import { CHARACTERS } from '../data/gameData.js'
import { achievementProgress, academyProgress } from '../game/progression.js'

const NAV = [
  ['home','PLAY'],['map','CAMPAIGN MAP'],['characters','CHARACTERS'],['academy','ACADEMY'],['community','COMMUNITY'],['fame','HALL OF FAME'],['token','$SCUPH']
]

export default function Shell({save,screen,setScreen,children,onToggleSound,muted}){
  const active = CHARACTERS.find(c=>c.id===save.activeCharacter) || CHARACTERS[0]
  const xp = progressToNextLevel(save.xp, save.level)
  const ach = achievementProgress(save).filter(a=>a.unlocked).length
  const ap = academyProgress(save)
  return <div className="scuph-shell">
    <aside className="scuph-nav" aria-label="Main navigation">
      <div className="brand-lockup">
        <img src="./assets/brand/scuph-logo.png" alt="SCUPH logo" width="64" height="36"/>
        <div><div className="kicker">THE AGE OF OLYMPUS</div><h1>SCUPH <span>SAFARI</span></h1></div>
      </div>
      <div className="profile-mini">
        <div className="row"><strong style={{display:"flex",alignItems:"center",gap:8}}><img src={({ 'sir-scoops':'/assets/olympus/characters/argos-golden.png','hopscotch':'/assets/olympus/characters/scout-shepherd.png','duchess-litterly':'/assets/olympus/characters/cleo-tabby.png','sir-wags':'/assets/olympus/characters/brutus-pit.png','sir-hearthguard':'/assets/olympus/characters/titan-bulldog.png','captain-sunbeam':'/assets/olympus/characters/corgi-caesar.png' })[active.id] || '/assets/olympus/characters/argos-golden.png'} alt="" width="28" height="28" style={{imageRendering:"pixelated"}}/> {active.name}</strong><span>Lv {save.level}</span></div>
        <div className="xpbar" aria-label="XP progress"><i style={{width:`${xp.pct}%`}}/></div>
        <div className="row" style={{marginTop:8}}><span>🪙 {save.coins}</span><span>🦴 {save.bones}</span><span>🏆 {ach}</span></div>
        <div className="small" style={{marginTop:6}}>Academy {ap.done}/{ap.total}</div>
      </div>
      <nav className="nav-links">
        {NAV.map(([id,label])=> <button key={id} className={screen===id?'active':''} onClick={()=>setScreen(id)}>{label}</button>)}
      </nav>
      <div style={{display:'grid',gap:8}}>
        <button className="ghost-btn" onClick={onToggleSound}>{muted?'🔇 Sound off':'🔊 Sound on'}</button>
        <div className="small">Coins, bones, XP — not $SCUPH.</div>
      </div>
    </aside>
    <main className="shell-main">{children}</main>
  </div>
}
