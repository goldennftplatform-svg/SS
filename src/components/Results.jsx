import React, { useState } from 'react'
import CharacterSprite from './CharacterSprite.jsx'
import { characterById } from '../game/engine.js'
import { GearArt } from './GearArt.jsx'
import RewardDisclosure, { GAME_REWARD_NOTICE } from './RewardDisclosure.jsx'
import CareerBadge from './CareerBadge.jsx'
import { MAX_LEVEL, xpForLevel } from '../data/career.js'
import { progressToNextLevel } from '../game/engine.js'
import { businessMargin, businessMoney } from '../game/business.js'
import './rewardEffects.css'

export default function Results({ rewards, save, saveNotice, leveledUp, needsPerk, celebrate, onContinue, onReplay, onLocker, onBusiness, onHeadquarters, onUpsell }) {
  const { stars, coins, bones, xp, repDelta } = rewards
  const progress = progressToNextLevel(save.xp,save.level)
  const receipt = rewards.businessReceipt
  const milestone = rewards.customerSigned || rewards.headquartersUpgrade
  const [upsellChoice, setUpsellChoice] = useState(null)
  function acceptOffer() {
    const remaining = save.level >= MAX_LEVEL ? 0
      : save.level === MAX_LEVEL - 1 ? Math.max(0, xpForLevel(save.level) - save.xp) : Infinity
    const choice = { accepted: true, coins: rewards.upsell.coins, xp: Math.min(rewards.upsell.xp, remaining) }
    if(onUpsell?.(choice) !== false) setUpsellChoice(choice)
  }
  return (
    <div className="screen results-screen dispatch-results realm-bg realm-golden-acropolis">
      <div className="results-card">
        <CharacterSprite character={characterById(save.activeCharacter)} pose="report" gear={save.gear} gearMarks={save.gearMarks}/>
        {rewards.trial && <p className="trial-marker">OLYMPUS TRIAL</p>}
        <div className="results-banner">{rewards.late ? 'DISPATCH MISSED' : stars === 3 ? 'LEGENDARY SCUPH!' : 'DISPATCH COMPLETE'}</div>
        <div className="stars" aria-label={`${stars} of 3 stars`}>{[0, 1, 2].map((i) => <span key={i} className={i < stars ? 'lit' : ''} aria-hidden="true">★</span>)}</div>
        <p className="results-sub">{rewards.dispatch}</p>
        {milestone && <section className="empire-reveal" aria-label="Empire milestones">
          <div className="empire-reveal-crest" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="48" height="48" shapeRendering="crispEdges">
              <path fill="#98613f" d="M4 3h24v17h-2v4h-4v3h-4v2h-4v-2h-4v-3H6v-4H4z"/>
              <path fill="#ffcf80" d="M6 5h20v14h-2v4h-4v3h-4v1h-2v-1h-2v-3H8v-4H6z"/>
              <path fill="#483344" d="M8 7h16v11h-2v4h-4v3h-4v-3h-4v-4H8z"/>
              <path fill="#cbe889" d="M15 9h2v4h4v2h-3v3h2v2h-2v2h-4v-2h-2v-2h2v-3h-3v-2h4z"/>
            </svg>
            {celebrate && <span className="olympus-burst"/>}
          </div>
          <div>
            {rewards.customerSigned && <strong>Recurring customer signed</strong>}
            {rewards.headquartersUpgrade && <strong>HQ upgraded · {rewards.headquartersUpgrade}</strong>}
          </div>
        </section>}
         {rewards.routeCard && <p className="route-receipt">{rewards.routeCard}</p>}
         {rewards.bond && <p className="route-receipt">🐾 {rewards.bond}</p>}
          {saveNotice && <p role="alert">{saveNotice}</p>}
          {rewards.upsell && !upsellChoice && <section className="upsell-card" aria-label="Customer upsell opportunity">
           <div className="eyebrow">CUSTOMER OPPORTUNITY · {rewards.upsell.service}</div>
           <h3>{rewards.upsell.prompt}</h3>
           <p>Strong work created trust. Grow the account—or protect the relationship by not pushing today.</p>
           <div className="upsell-actions">
              <button className="btn btn-primary" onClick={acceptOffer}>{rewards.upsell.offer}</button>
             <button className="ghost-btn" onClick={() => setUpsellChoice({accepted:false})}>{rewards.upsell.decline}</button>
           </div>
         </section>}
          {rewards.upsell && upsellChoice && <p className="upsell-result">{upsellChoice.accepted ? `✅ Opportunity opened · +${upsellChoice.coins} coins${upsellChoice.xp ? ` · +${upsellChoice.xp} XP` : ''}` : '✅ Relationship protected · no hard sell today.'}</p>}
        {rewards.scuphBonus > 0 && <p className="scuph-bonus-prompt"><strong>SCUPH BONUS!</strong> <span>+{rewards.scuphBonus} game coins</span></p>}
        {rewards.trial && <p className="scuph-bonus-prompt"><strong>TRIAL BONUS</strong> <span>{rewards.trialBonus ? `+${rewards.trialBonus} game coins` : 'Finish on time with 2 stars or more to earn it.'}</span></p>}
        {receipt&&<section className="job-receipt" aria-label="Simulated job receipt">
          <h3>Job receipt · simulated USD</h3>
          <dl>
            <div><dt>Operating profit</dt><dd className={receipt.profit<0?'business-loss':'business-profit'}>
              {businessMoney(receipt.profit)}
              {celebrate && receipt.profit > 0 && <span className="olympus-burst profit-burst" aria-hidden="true"/>}
            </dd></div>
            <div><dt>Collected</dt><dd>{businessMoney(receipt.collected)}</dd></div>
            <div><dt>Costs</dt><dd>{businessMoney(receipt.costs)}</dd></div>
          </dl>
          <p>Labor {businessMoney(receipt.labor)} · Travel {businessMoney(receipt.travel)} · Supplies {businessMoney(receipt.supplies)} · Rework {businessMoney(receipt.rework)}</p>
          {receipt.adjustments.map(item => <p key={item.label}>
            <strong>{item.label}</strong> · {item.amount < 0 || item.kind === 'revenue' ? '+' : '−'}{businessMoney(Math.abs(item.amount))} to profit
          </p>)}
          <p>Margin: {businessMargin(receipt.profit,receipt.collected)}{rewards.late?' · Late: half revenue collected':''}</p>
          {rewards.recurringMessage&&<p>{rewards.recurringMessage}</p>}
          {rewards.fieldwork&&<p><strong>{rewards.fieldwork}</strong></p>}
          {rewards.businessMilestones?.map(item=><p key={item.id}><strong>{item.name} reached</strong> · +{item.coins} game coins</p>)}
        </section>}
        <div className="rewards-grid">
          <div><span>🪙</span><strong>+{coins}</strong><small>Game coins</small></div>
          <div><span>✨</span><strong>{xp?`+${xp}`:'MAX'}</strong><small>XP</small></div>
          <div><span>🏛️</span><strong>{repDelta >= 0 ? '+' : ''}{repDelta.toFixed(1)}</strong><small>Reputation</small></div>
          <div><span>🦴</span><strong>+{bones}</strong><small>Bones</small></div>
          {rewards.packPoints>0&&<div><span>⚒</span><strong>+{rewards.packPoints.toLocaleString()}</strong><small>Pack Points</small></div>}
          {rewards.contractBonus > 0 && <div className="contract-bonus"><span>📜</span><strong>+{rewards.contractBonus}</strong><small>Decree</small></div>}
        </div>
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
          {!needsPerk&&rewards.headquartersUpgrade&&<button className="ghost-btn" onClick={onHeadquarters}>See your upgraded HQ →</button>}
          <button className={onReplay?'ghost-btn':'btn btn-primary big'} onClick={onContinue}>{needsPerk?'Choose your perk →':'Return to Atlas'}</button>
        </div>
      </div>
    </div>
  )
}
