import React, { useState } from 'react'
import { CHARACTERS } from '../../data/gameData.js'

export default function CharactersScreen({save,onSelect}){
  const [sel,setSel]=useState(save.activeCharacter)
  const active=CHARACTERS.find(c=>c.id===sel)||CHARACTERS[0]
  const unlocked=save.unlockedCharacters.includes(active.id)
  return <div>
    <div className="section-title"><h2>Characters</h2><span className="badge">Keep established identities</span></div>
    <div className="grid-2">
      <div className="character-grid">
        {CHARACTERS.map(c=>{ const isUnlocked=save.unlockedCharacters.includes(c.id); const selected=save.activeCharacter===c.id;
          return <button key={c.id} className={`character-card ${selected?'selected':''} ${isUnlocked?'':'locked'}`} onClick={()=>setSel(c.id)} style={{textAlign:'left'}}>
            <div className="portrait">{c.sprite}</div>
            <h3 style={{margin:'8px 0 2px'}}>{c.name}</h3>
            <div className="small">{c.title}</div>
            <p className="small">{c.perk}</p>
            <div className="badge">{selected?'Selected':isUnlocked?'Unlocked':`Unlock Lv ${c.unlockLevel}`}</div>
          </button>
        })}
      </div>
      <div className="panel-card">
        <div className="eyebrow">CHARACTER PROFILE</div>
        <div style={{fontSize:72,lineHeight:1,margin:'10px 0'}}>{active.sprite}</div>
        <h3>{active.name}</h3>
        <p><strong>{active.title}</strong></p>
        <p>{active.perk}</p>
        <p className="small">Personality: {active.name==='Sir Scoops-a-Lot'?'Confident, noble, funny, and relentless about a clean yard.':active.name==='Hopscotch Hound'?'Energetic scout with a nose for trouble.':active.name==='Duchess Litterly'?'Calm, clever, and unbothered by chaos.':active.name==='Sir Wags-a-Lot'?'Friendly route walker who turns customers into fans.':active.name==='Sir Hearthguard'?'Steady protector of streaks and standards.':'Bold rally leader who brings the crew home strong.'}</p>
        <p className="small">Gameplay specialty: {active.perkShort}. {unlocked?'Available for dispatch.':`Locked until level ${active.unlockLevel}.`}</p>
        <button className="primary-btn" disabled={!unlocked} onClick={()=>onSelect(active.id)}>{save.activeCharacter===active.id?'Currently Selected':unlocked?'Select Character':'Locked'}</button>
        <div className="notice" style={{marginTop:12}}>Asset note: existing runtime uses sprite/emoji placeholders and BlockArt/ScoopKnight art. Character webp files exist in repo but are not yet canonical mapped; no art deleted.</div>
      </div>
    </div>
  </div>
}
