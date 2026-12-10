import React, { useState } from 'react'
import { CHARACTERS } from '../../data/gameData.js'
import CharacterSprite from '../CharacterSprite.jsx'
import { getOlympusCharacter } from '../../data/olympusAssets.js'
import GearLocker from '../GearLocker.jsx'
import CompanionPFP from '../CompanionPFP.jsx'

export default function CharactersScreen({save,onSelect,onEquip,onBuyPack,onEquipCompanion,lockerFirst=false}){
  const [sel,setSel]=useState(save.activeCharacter)
  const active=CHARACTERS.find(c=>c.id===sel)||CHARACTERS[0]
  const o=getOlympusCharacter(active.id)
  const unlocked=save.unlockedCharacters.includes(active.id)
  const locker=<GearLocker save={save} onEquip={onEquip} onBuyPack={onBuyPack}/>
  return <div className="characters-screen">
    <div className="section-title"><h2>Characters</h2><span className="badge">Heroes of Olympus</span></div>
    {lockerFirst&&locker}
    <div className="grid-2">
      <div className="character-grid">
        {CHARACTERS.map(c=>{ const isUnlocked=save.unlockedCharacters.includes(c.id); const selected=save.activeCharacter===c.id;
          return <button key={c.id} className={`character-card ${selected?'selected':''} ${isUnlocked?'':'locked'}`} onClick={()=>setSel(c.id)} style={{textAlign:'left'}}>
            <div className="portrait"><CharacterSprite character={c} pose="idle"/></div>
            <h3 style={{margin:'8px 0 2px'}}>{c.name}</h3>
            <div className="small">{c.title}</div>
            <p className="small">{c.perk}</p>
            <div className="badge">{selected?'Selected':isUnlocked?'Unlocked':`Unlock Lv ${c.unlockLevel}`}</div>
          </button>
        })}
      </div>
      <div className="panel-card">
        <div className="eyebrow">CHARACTER PROFILE</div>
        <div className="portrait-large"><CharacterSprite character={active} pose="victory" gear={save.gear} gearMarks={save.gearMarks}/></div>
        <h3>{active.name}</h3>
        <p><strong>{active.title}</strong></p>
        <p>{active.perk}</p>
        <p className="small">Role: {o?.role || active.title}. Personality: {active.id==='sir-scoops'?'Confident, noble, funny, deadpan. A hero who treats cleanup like legend.':active.id==='hopscotch'?'Alert scout with a nose for trouble.':active.id==='duchess-litterly'?'Calm, clever, unbothered by chaos.':active.id==='sir-wags'?'Friendly champion who turns customers into fans.':active.id==='sir-hearthguard'?'Steady guardian of streaks and standards.':'Bold rally emperor who brings the crew home strong.'}</p>
        <p className="small">Specialty: {active.perkShort}. {unlocked?'Available for dispatch.':`Unlocks at level ${active.unlockLevel}.`}</p>
        <button className="primary-btn" disabled={!unlocked} onClick={()=>onSelect(active.id)}>{save.activeCharacter===active.id?'Currently Selected':unlocked?'Select Character':'Locked'}</button>
        <CompanionPFP tokenId={save.companionPfp || 1} onEquip={onEquipCompanion} />
      </div>
    </div>
    {!lockerFirst&&locker}
  </div>
}
