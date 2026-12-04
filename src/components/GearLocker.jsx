import React from 'react'
import { GEAR } from '../data/gear.js'
import { GearArt } from './GearArt.jsx'

const slots = [['hat','Headwear'],['tool','Tools']]

export default function GearLocker({ level, equipped, onEquip }) {
  return <section className="panel-card gear-locker" aria-labelledby="gear-locker-title">
    <div className="eyebrow">LEVEL REWARDS</div>
    <h3 id="gear-locker-title">SCUPH Locker</h3>
    <p>Level up to earn gear. Pick a hat and a tool for your crew. Gear changes your look; upgrades still handle performance.</p>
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
            <GearArt id={item.id}/><strong>{item.name}</strong>
            <small>{locked?`Unlocks at level ${item.level}`:selected?'Equipped':'Ready to equip'}</small>
          </button>
        })}
      </div>
    </fieldset>)}
  </section>
}
