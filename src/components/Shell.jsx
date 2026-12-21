import React from 'react'
import { progressToNextLevel } from '../game/engine.js'
import { BRAND_ART, CHARACTERS } from '../data/gameData.js'
import { getOlympusPortrait } from '../data/olympusAssets.js'
import { achievementProgress, academyProgress } from '../game/progression.js'
import { careerRank } from '../data/career.js'
import { isUnlocked } from '../game/firstRun.js'

const NAV = [
  ['home','Play'],['empire','Empire HQ'],['map','Campaign Map'],['characters','Characters'],['academy','Academy'],['community','Community'],['fame','Hall of Fame'],['token','$SCUPH']
]

export default function Shell({save,screen,setScreen,children,onToggleSound,muted,notice}){
  const active = CHARACTERS.find(c=>c.id===save.activeCharacter) || CHARACTERS[0]
  const xp = progressToNextLevel(save.xp, save.level)
  const ach = achievementProgress(save).filter(a=>a.unlocked).length
  const ap = academyProgress(save)
  return <div className="scuph-shell">
    <aside className="scuph-nav" aria-label="Main navigation">
      <div className="brand-lockup">
        <h1><img src={BRAND_ART.logo} alt="SCŪPH SAFARI — The Age of Olympus" width="240" height="96"/></h1>
      </div>
      <div className="profile-mini">
        <div className="row"><strong style={{display:"flex",alignItems:"center",gap:8}}><img src={getOlympusPortrait(active.id)} alt="" width="28" height="28" style={{imageRendering:"pixelated"}}/> {active.name}</strong><span>Lv {save.level}</span></div>
        <button className="rank-nav" onClick={()=>{setScreen('career');window.scrollTo(0,0)}} aria-label={`Career ranks: ${careerRank(save.level).title}`}>{careerRank(save.level).title} ↗</button>
        <div className="xpbar" aria-label={xp.label}><i style={{width:`${xp.pct}%`}}/></div>
        <div className="row" style={{marginTop:8}}><span>{save.coins.toLocaleString()} game coins</span><span>🦴 {save.bones}</span><span>🏆 {ach}</span></div>
        <div className="small" style={{marginTop:6}}>Academy {ap.done}/{ap.total}</div>
      </div>
      <nav className="nav-links">
        {NAV.map(([id,label])=>{
          const locked = !isUnlocked(save, id)
          return <button key={id} aria-label={label.toUpperCase()} disabled={locked}
            title={locked ? 'Finish your first dispatch to unlock' : undefined}
            className={(screen===id || (screen==='locker'&&id==='characters'))?'active':''}
            onClick={()=>setScreen(id)}>{label}{locked?' 🔒':''}</button>
        })}
      </nav>
      <div style={{display:'grid',gap:8}}>
        {notice ? <div className="result-toast" role="status" style={{margin:0,fontSize:12}}>{notice}</div> : null}
        <button className="ghost-btn" onClick={onToggleSound}>{muted?'🔇 Sound off':'🔊 Sound on'}</button>
        <div className="reward-nav-note">Game rewards have no cash value.</div>
        <button className="reward-policy-link" onClick={()=>{setScreen('token');window.scrollTo(0,0)}}>Game rewards &amp; $SCUPH disclosure</button>
      </div>
    </aside>
    <main className="shell-main">{children}</main>
  </div>
}
