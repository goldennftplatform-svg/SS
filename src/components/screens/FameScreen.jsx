import React from 'react'
import RiderBoard from '../RiderBoard.jsx'
import { achievementProgress } from '../../game/progression.js'
import { modes, riderBests } from '../../game/riders.js'
import { MAX_LEVEL, careerRank } from '../../data/career.js'
import { businessTotals } from '../../game/business.js'

export default function FameScreen({save, onPlay, onBusiness, onRanked}){
  const ach = achievementProgress(save).filter(a=>a.unlocked)
  const trials = Object.entries(riderBests(save.trialRecords, {}))
  return <div className="fame-screen">
    <div className="section-title"><h2>Hall of Fame</h2></div>
    <button className="primary-btn" onClick={onRanked}>Verified Daily Dispatch rankings →</button>
    <RiderBoard records={save.routeRecords} business={businessTotals(save.business)} play={onPlay} onBusiness={onBusiness} embedded />
    {trials.length>0&&<section className="panel-card" style={{marginTop:16}}>
      <h3>Olympus Trial records</h3>
      <ul className="list-clean">{trials.map(([mode,points])=><li key={mode}>{modes[mode]} · {points.toLocaleString()} pts</li>)}</ul>
    </section>}
    <div className="panel-card" style={{marginTop:16}}>
      <h3>Career record</h3><p className="small">{careerRank(save.level).title} · Level {save.level}/{MAX_LEVEL} · {save.routesCompleted} jobs · {save.totalStars} stars · {ach.length} achievements</p>
      {ach.length>0&&<ul className="list-clean">{ach.map(a=><li key={a.id}>{a.icon} {a.name}</li>)}</ul>}
    </div>
  </div>
}
