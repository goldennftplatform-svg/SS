import React from 'react'
import { ACHIEVEMENTS } from '../../data/achievements.js'
import { achievementProgress } from '../../game/progression.js'

export default function CommunityScreen({save}){
  const ach = achievementProgress(save)
  const shareText = `I am playing SCUPH SAFARI - NO TURD LEFT BEHIND. Level ${save.level}, ${ach.filter(a=>a.unlocked).length} achievements unlocked.`
  return <div>
    <div className="section-title"><h2>SCUPH Community</h2><span className="badge">Local/demo-safe</span></div>
    <div className="grid-3">
      <div className="panel-card"><h3>Character Gallery</h3><p>Celebrate the SCUPH crew and your unlocked heroes.</p><ul className="list-clean">{ach.slice(0,4).map(a=><li key={a.id}>{a.unlocked?'??':'??'} {a.name}<div className="small">{a.desc}</div></li>)}</ul></div>
      <div className="panel-card"><h3>Challenge Board</h3><p className="small">Community submission backend is not configured in this build. No fake live submissions are shown.</p><div className="notice">Demo mode: share your local achievement card and challenge friends to beat your best route, mower, walk, or fetch score.</div></div>
      <div className="panel-card"><h3>Shareable Achievement Card</h3><p className="small">{shareText}</p><button className="primary-btn" onClick={()=>navigator.clipboard?.writeText(shareText)}>Copy Share Text</button><p className="small" style={{marginTop:8}}>Image export can be added when a backend/media pipeline is approved; this is a local text card.</p></div>
    </div>
    <div className="panel-card" style={{marginTop:16}}>
      <h3>Achievements</h3>
      <div className="character-grid">{ACHIEVEMENTS.map(a=>{ const unlocked=save.achievements?.includes(a.id); return <div key={a.id} className={`character-card ${unlocked?'selected':'locked'}`}><div className="portrait">{a.icon}</div><h3>{a.name}</h3><p className="small">{a.desc}</p><div className="badge">{unlocked?'Unlocked':'Locked'}</div></div> })}</div>
    </div>
  </div>
}
