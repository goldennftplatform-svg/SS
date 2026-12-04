import React from 'react'
import CareerBadge from '../CareerBadge.jsx'
import { CAREER_RANKS, MAX_LEVEL, careerRank } from '../../data/career.js'
import { GEAR } from '../../data/gear.js'
import { progressToNextLevel } from '../../game/engine.js'
import { cities, owned } from '../../game/region.js'
import { businessMoney, businessTotals } from '../../game/business.js'

export default function CareerScreen({ save, onLocker, onMap, onBusiness }) {
  const rank = careerRank(save.level)
  const progress = progressToNextLevel(save.xp, save.level)
  const branches = cities.filter(city=>owned(save,city.id)).length
  const { profit } = businessTotals(save.business)
  const next = CAREER_RANKS.find(item=>item.level>save.level)
  return <div className="career-screen">
    <section className="career-hero" aria-labelledby="career-title">
      <CareerBadge rank={rank}/>
      <div>
        <div className="eyebrow">CAREER · BEDROOM TO BUSINESS</div>
        <h2 id="career-title">{rank.title}</h2>
        <p>{rank.story}</p>
        <div className="career-meter"><b>Level {save.level} / {MAX_LEVEL}</b><span>{progress.label}</span></div>
        <progress aria-label="Progress toward the next level" value={progress.pct} max={100}/>
        <p>{next?`Next promotion: ${next.title} at level ${next.level}.`:'Every career rank is unlocked. Keep building your dispatch record.'}</p>
        <div className="career-actions"><button className="primary-btn" onClick={onMap}>Open Campaign Map →</button><button className="ghost-btn" onClick={onLocker}>Open Locker</button><button className="ghost-btn" onClick={onBusiness}>Business Ledger</button></div>
      </div>
    </section>
    <div className="career-stats"><span>{businessMoney(profit)} simulated profit</span><span>{save.routesCompleted} dispatches</span><span>{branches}/{cities.length} branches</span><span>{save.totalStars} stars</span></div>
    <ol className="career-track" aria-label="Career ranks">{CAREER_RANKS.map((item,index)=>{
      const unlocked=save.level>=item.level
      const milestone=GEAR.find(gear=>gear.level===item.level)
      return <li key={item.level} className={rank===item?'career-current':''} aria-current={rank===item?'step':undefined}>
        <CareerBadge rank={item}/>
        <div><div className="career-chapter">CHAPTER {String(index+1).padStart(2,'0')} · LEVEL {item.level}</div><h3>{item.title}</h3><p>{item.chapter}{milestone?` · ${milestone.name}`:''}</p></div>
        <span className="career-state">{rank===item?'Current rank':unlocked?'Earned':'Locked'}</span>
      </li>
    })}</ol>
  </div>
}
