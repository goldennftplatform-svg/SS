import React from 'react'
import CharacterSprite from './CharacterSprite.jsx'
import { characterById } from '../game/engine.js'
import { GearArt } from './GearArt.jsx'
import RewardDisclosure, { GAME_REWARD_NOTICE } from './RewardDisclosure.jsx'
import CareerBadge from './CareerBadge.jsx'
import { MAX_LEVEL } from '../data/career.js'
import { progressToNextLevel } from '../game/engine.js'
import { businessMargin, businessMoney } from '../game/business.js'

export default function Results({ rewards, save, leveledUp, needsPerk, onContinue, onReplay, onLocker, onBusiness }) {
  const { stars, coins, bones, xp, repDelta } = rewards
  const progress = progressToNextLevel(save.xp,save.level)
  const receipt = rewards.businessReceipt
  return (
    <div className="screen results-screen dispatch-results realm-bg realm-golden-acropolis">
      <div className="results-card">
        <CharacterSprite character={characterById(save.activeCharacter)} pose="report" gear={save.gear} gearMarks={save.gearMarks}/>
        {rewards.trial && <p className="trial-marker">OLYMPUS TRIAL</p>}
        <div className="results-banner">{rewards.late ? 'DISPATCH MISSED' : stars === 3 ? 'LEGENDARY SCUPH!' : 'DISPATCH COMPLETE'}</div>
        <div className="stars" aria-label={`${stars} of 3 stars`}>{[0, 1, 2].map((i) => <span key={i} className={i < stars ? 'lit' : ''} aria-hidden="true">★</span>)}</div>
        <p className="results-sub">{rewards.dispatch}</p>
        {rewards.routeCard && <p className="route-receipt">{rewards.routeCard}</p>}
        {rewards.scuphBonus > 0 && <p className="scuph-bonus-prompt"><strong>SCUPH BONUS!</strong> <span>+{rewards.scuphBonus} game coins</span></p>}
        {rewards.trial && <p className="scuph-bonus-prompt"><strong>TRIAL BONUS</strong> <span>{rewards.trialBonus ? `+${rewards.trialBonus} game coins` : 'Finish on time with 2 stars or more to earn it.'}</span></p>}
        <div className="rewards-grid">
          <div><span>🪙</span><strong>+{coins}</strong><small>Game coins</small></div>
          <div><span>✨</span><strong>{xp?`+${xp}`:'MAX'}</strong><small>XP</small></div>
          <div><span>🏛️</span><strong>{repDelta >= 0 ? '+' : ''}{repDelta.toFixed(1)}</strong><small>Reputation</small></div>
          <div><span>🦴</span><strong>+{bones}</strong><small>Bones</small></div>
          {rewards.packPoints>0&&<div><span>⚒</span><strong>+{rewards.packPoints.toLocaleString()}</strong><small>Pack Points</small></div>}
          {rewards.contractBonus > 0 && <div className="contract-bonus"><span>📜</span><strong>+{rewards.contractBonus}</strong><small>Decree</small></div>}
        </div>
        {receipt&&<section className="job-receipt" aria-label="Simulated job receipt">
          <h3>Job receipt · simulated USD</h3>
          <dl>
            <div><dt>Operating profit</dt><dd className={receipt.profit<0?'business-loss':'business-profit'}>{businessMoney(receipt.profit)}</dd></div>
            <div><dt>Collected</dt><dd>{businessMoney(receipt.collected)}</dd></div>
            <div><dt>Costs</dt><dd>{businessMoney(receipt.costs)}</dd></div>
          </dl>
          <p>Labor {businessMoney(receipt.labor)} · Travel {businessMoney(receipt.travel)} · Supplies {businessMoney(receipt.supplies)} · Rework {businessMoney(receipt.rework)}</p>
          <p>Margin: {businessMargin(receipt.profit,receipt.collected)}{rewards.late?' · Late: half revenue collected':''}</p>
          {rewards.recurringMessage&&<p>{rewards.recurringMessage}</p>}
          {rewards.fieldwork&&<p><strong>{rewards.fieldwork}</strong></p>}
          {rewards.businessMilestones?.map(item=><p key={item.id}><strong>{item.name} reached</strong> · +{item.coins} game coins</p>)}
        </section>}
        <p className="reward-note">{GAME_REWARD_NOTICE}</p>
        <details className="reward-details"><summary>Game reward rules</summary><RewardDisclosure/></details>
        {rewards.promotion?<div className="career-result"><CareerBadge rank={rewards.promotion}/><div>PROMOTION · LEVEL {save.level}<strong>{rewards.promotion.title}</strong></div></div>
          :leveledUp&&<div className="level-up-banner">LEVEL UP · {save.level} / {MAX_LEVEL}</div>}
        <p className="reward-note">Career · {progress.label}</p>
        {rewards.gearUnlocks?.length>0&&<div className="gear-unlocks" aria-label="New locker gear">{rewards.gearUnlocks.map(item=><span key={item.id}><GearArt id={item.id}/>Unlocked: {item.name}</span>)}</div>}
        <div className="dispatch-result-actions">
          {onReplay && <button className="btn btn-primary big" onClick={onReplay}>↻ Run it again</button>}
          {!needsPerk&&rewards.packPoints>0&&<button className="ghost-btn" onClick={onLocker}>Open Gear Packs →</button>}
          {!needsPerk&&receipt&&<button className="ghost-btn" onClick={onBusiness}>Business Ledger →</button>}
          <button className={onReplay?'ghost-btn':'btn btn-primary big'} onClick={onContinue}>{needsPerk?'Choose your perk →':'Return to Atlas'}</button>
        </div>
      </div>
    </div>
  )
}
