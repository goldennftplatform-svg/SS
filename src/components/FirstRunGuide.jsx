import React from 'react'
import { FIRST_RUN_STEPS, stepDone } from '../game/firstRun.js'
import { activeCompanion, bondStatus } from '../game/companionBond.js'
import { cities } from '../game/region.js'
import { petFor } from '../data/petCollection.js'
import YardJob from './YardJob.jsx'
import CompanionPlay from './CompanionPlay.jsx'
import PetPortrait from './PetPortrait.jsx'
import './firstRun.css'

export default function FirstRunGuide({save, rewards, notice, onAction, onFinish, onCatch, onLog, onSkip, muted, onToggleSound}) {
  const pet = petFor(activeCompanion(save))
  const step = FIRST_RUN_STEPS.find(item=>!stepDone(save,item.id))?.id
  return <section className="firstrun" aria-label="First steps">
    <header className="guide-head">
      <ol>{FIRST_RUN_STEPS.map(({id,label})=>
        <li key={id} aria-current={step===id?'step':undefined}>{stepDone(save,id)?'✓ ':''}{label}</li>
      )}</ol>
      <button onClick={onSkip}>Skip</button>
      <button onClick={onToggleSound} aria-label="Toggle sound">{muted?'🔇':'🔊'}</button>
    </header>
    {notice && <div role="alert">{notice}</div>}
    {step==='job' && <YardJob scoopOnly guidePet={pet} market={cities[0].name} characterId={save.activeCharacter}
      gear={save.gear} gearMarks={save.gearMarks} upgrades={save.upgrades} perks={save.perks} onAction={onAction} onFinish={onFinish}/>}
    {step==='catch' && <CompanionPlay tokenId={pet.id} rewards={rewards} onFirstCatch={onCatch} onQuit={onSkip}/>}
    {step==='log' && <main className="guide-log realm-bg realm-gardens-olympus">
      <article>
        <div className="eyebrow">FIRST CATCH · {bondStatus(save.companionMastery[pet.id]).rank}</div>
        <PetPortrait pet={pet}/>
        <h2>{pet.name} caught it!</h2>
        <p>Your first story is ready. Play together again to unlock another chapter.</p>
        <button className="primary-btn" onClick={onLog}>Read our Field Log →</button>
      </article>
    </main>}
  </section>
}
