import React from 'react'
import RiderBoard from '../RiderBoard.jsx'
import { achievementProgress } from '../../game/progression.js'

export default function FameScreen({save, onPlay}){
  const ach = achievementProgress(save).filter(a=>a.unlocked)
  return <div>
    <div className="section-title"><h2>Hall of Fame</h2><span className="badge">Local records + optional global board</span></div>
    <div className="grid-2" style={{marginBottom:16}}>
      <div className="panel-card"><h3>Your Local Fame</h3><p className="small">Level {save.level} · {save.routesCompleted} jobs · {save.totalStars} stars · {ach.length} achievements</p><ul className="list-clean">{ach.length?ach.map(a=><li key={a.id}>{a.icon} {a.name}</li>):<li>No achievements unlocked yet. Get scooping.</li>}</ul></div>
      <div className="panel-card"><h3>Global Rankings</h3><p className="small">Global leaderboard appears only when Supabase is configured. If unavailable, local/demo behavior is shown. No fake live players are displayed.</p></div>
    </div>
    <RiderBoard back={()=>{}} play={onPlay} embedded />
  </div>
}
