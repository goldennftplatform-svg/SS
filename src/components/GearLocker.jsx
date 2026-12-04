import React, { useState } from 'react'
import { GEAR, GEAR_PACKS, MAX_GEAR_MARKS, gearGrade } from '../data/gear.js'
import { GearArt } from './GearArt.jsx'

const slots = [['hat','Headwear'],['tool','Tools']]

export default function GearLocker({ save, onEquip, onBuyPack }) {
  const { level, gear:equipped, gearMarks, coins, packPoints } = save
  const owned = GEAR.filter(item=>level>=item.level)
  const [target,setTarget] = useState(equipped.tool ?? equipped.hat ?? '')
  const item = owned.find(entry=>entry.id===target) ?? owned[0]
  const marks = gearMarks[item?.id] ?? 0
  const grade = gearGrade(marks)
  return <section className="panel-card gear-locker" aria-labelledby="gear-locker-title">
    <div className="eyebrow">LEVEL REWARDS</div>
    <h3 id="gear-locker-title">SCUPH Locker</h3>
    <p>Level up to earn gear. Pick a hat and a tool for your crew. Gear changes your look; upgrades still handle performance.</p>
    <section className="gear-workshop" aria-labelledby="gear-packs-title">
      <div className="forge-header">
        <svg viewBox="0 0 90 32" aria-hidden="true" shapeRendering="crispEdges">
          <path fill="#21182b" d="M0 0h90v32H0z"/><path fill="#4b394e" d="M2 8h86v3H2zm0 8h86v3H2zm0 8h86v3H2z"/>
          <path fill="#81516a" d="M8 12h6V7h22v5h5v16H8z"/><path fill="#f39e57" d="M15 16h18v10H15z"/><path fill="#ffdc7f" d="M21 18h4v-4h2v5h4v7H19z"/>
          <path fill="#4b5772" d="M47 15h33v3h-5v4h-9v4h5v3H55v-3h4v-5h-8z"/><path fill="#aac5c7" d="M47 15h33v2H47z"/>
          <path fill="#d0a575" d="M58 5h3v6h-3zm8-2h2v5h-2zm9 4h3v3h-3z"/>
        </svg>
        <div><div className="eyebrow">SCŪPH WORKSHOP</div><h4 id="gear-packs-title">The Forge · Gear Packs</h4></div>
      </div>
      <p>Every pack adds the listed Forge Marks to one item you choose. Marks raise its gear level and change its finish. No random pulls.</p>
      <div className="gear-balances"><b>{packPoints.toLocaleString()} Pack Points</b><b>{coins.toLocaleString()} game coins</b></div>
      <p>Points from on-time dispatches go into your Pack Points balance. Spending them leaves your scores and records intact. Both balances work only in the game.</p>
      {item?<><label className="gear-target">Gear to upgrade <select value={item.id} onChange={e=>setTarget(e.target.value)}>
        {owned.map(entry=><option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select></label>
      <div className="gear-forge-progress" aria-live="polite">
        <GearArt id={item.id} marks={marks}/><div><strong>Gear Lv {grade.level}/5</strong><span>{grade.next?`${marks} / ${grade.next} marks to the next level`:'Fully upgraded'}</span></div>
        <progress aria-label="Forge Marks toward maximum gear level" value={marks} max={MAX_GEAR_MARKS}/>
      </div>
      <div className="gear-packs">{GEAR_PACKS.map(pack=>{
        const fits = marks+pack.marks<=MAX_GEAR_MARKS
        const preview = gearGrade(marks+pack.marks)
        return <div className="gear-pack" key={pack.id}>
          <strong>{pack.name}</strong><span>{fits?`+${pack.marks} ${pack.marks===1?'mark':'marks'} · Gear Lv ${preview.level} after purchase`:'Not enough room for this pack'}</span>
          <button className="ghost-btn" disabled={!fits||packPoints<pack.packPoints} onClick={()=>onBuyPack(item.id,pack.id,'packPoints')}>Use {pack.packPoints.toLocaleString()} points</button>
          <button className="ghost-btn" disabled={!fits||coins<pack.coins} onClick={()=>onBuyPack(item.id,pack.id,'coins')}>Use {pack.coins} game coins</button>
        </div>
      })}</div></>:<p>Unlock your first gear at level 2. You can bank Pack Points now and spend them later.</p>}
    </section>
    {slots.map(([slot,label]) => <fieldset key={slot}>
      <legend>{label}</legend>
      <div className="gear-grid">
        <button className="gear-choice" aria-pressed={!equipped[slot]} onClick={()=>onEquip(slot,null)}>
          <span className="gear-standard" aria-hidden="true">—</span><strong>Standard</strong>
        </button>
        {GEAR.filter(item=>item.slot===slot).map(item=>{
          const locked=level<item.level
          const selected=equipped[slot]===item.id
          return <button key={item.id} className="gear-choice" disabled={locked} aria-pressed={selected} onClick={()=>onEquip(slot,item.id)}>
             <GearArt id={item.id} marks={gearMarks[item.id]}/><strong>{item.name}</strong>
             <small>{locked?`Unlocks at level ${item.level}`:`Gear Lv ${gearGrade(gearMarks[item.id]).level}${selected?' · Equipped':''}`}</small>
          </button>
        })}
      </div>
    </fieldset>)}
  </section>
}
