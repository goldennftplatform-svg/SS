import React from 'react'
import RiderBoard from '../RiderBoard.jsx'
import { achievementProgress } from '../../game/progression.js'

export default function FameScreen({save, onPlay}){
  const ach = achievementProgress(save).filter(a=>a.unlocked)
  return <div>
    <div className="section-title"><h2>Hall of Fame</h2></div>
    <RiderBoard records={save.routeRecords} play={onPlay} embedded />
    <div className="panel-card" style={{marginTop:16}}>
      <h3>Career record</h3><p className="small">Level {save.level} · {save.routesCompleted} jobs · {save.totalStars} stars · {ach.length} achievements</p>
      {ach.length>0&&<ul className="list-clean">{ach.map(a=><li key={a.id}>{a.icon} {a.name}</li>)}</ul>}
    </div>
  </div>
}
