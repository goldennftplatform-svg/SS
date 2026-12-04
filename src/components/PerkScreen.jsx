import React from 'react'
import CareerBadge from './CareerBadge.jsx'
import { MAX_LEVEL, careerRank } from '../data/career.js'

export default function PerkScreen({ choices, newLevel, onPick }) {
  const rank = careerRank(newLevel)
  return (
    <div className="screen perk-screen realm-bg realm-golden-acropolis">
      <div className="perk-bg-stars" aria-hidden="true">✦ ✧ ✦ ✧ ✦</div>
      <div className="perk-header">
        <CareerBadge rank={rank}/>
        <h1>LEVEL {newLevel} / {MAX_LEVEL}</h1>
        <p>{rank.title} · {choices.length?'Choose one perk.':'Career progress saved.'}</p>
      </div>
      <div className="perk-cards">
        {choices.map((perk) => (
          <button key={perk.id} className="perk-card" onClick={() => onPick(perk.id)}
            style={{ '--perk-color': perk.color }}>
            <div className="perk-icon">{perk.icon}</div>
            <h2>{perk.name}</h2>
            <p>{perk.desc}</p>
            <span className="perk-choose">CHOOSE THIS →</span>
          </button>
        ))}
      </div>
      {choices.length?<p className="perk-footnote">Perks are earned by playing.</p>:<button className="btn btn-primary" onClick={()=>onPick()}>Continue →</button>}
    </div>
  )
}
