import React from 'react'
import { ScoopKnight } from './CharacterSprite.jsx'

export default function Results({ rewards, save, leveledUp, onContinue }) {
  const { stars, coins, bones, xp, repDelta } = rewards
  return (
    <div className="screen results-screen realm-bg realm-golden-acropolis">
      <div className="results-card">
        {save.activeCharacter === 'sir-scoops' && <ScoopKnight pose="report"/>}
        <div className="results-banner">{rewards.late ? 'WINDOW MISSED' : stars === 3 ? 'LEGENDARY SCUPH!' : 'REALM CLEARED!'}</div>
        <div className="stars">{[0, 1, 2].map((i) => <span key={i} className={i < stars ? 'lit' : ''}>★</span>)}</div>
        <p className="results-sub">{rewards.dispatch}</p>
        {rewards.routeCard && <p className="route-receipt">{rewards.routeCard}</p>}
        {rewards.scuphBonus > 0 && <p className="scuph-bonus-prompt"><strong>SCUPH BONUS!</strong> <span>+{rewards.scuphBonus} game coins</span></p>}
        <div className="rewards-grid">
          <div><span>🪙</span><strong>+{coins}</strong><small>Coins</small></div>
          <div><span>✨</span><strong>+{xp}</strong><small>XP</small></div>
          <div><span>🏛️</span><strong>{repDelta >= 0 ? '+' : ''}{repDelta.toFixed(1)}</strong><small>Reputation</small></div>
          <div><span>🦴</span><strong>+{bones}</strong><small>Bones</small></div>
          {rewards.contractBonus > 0 && <div className="contract-bonus"><span>📜</span><strong>+{rewards.contractBonus}</strong><small>Decree</small></div>}
        </div>
        <div className="revenue-line">Kingdom treasury: <strong>${save.franchiseRevenue}</strong> total</div>
        {leveledUp && <div className="level-up-banner">⚡ LEVEL UP! You're now Level {save.level} — new heroes & services unlocked!</div>}
        <button className="btn btn-primary big" onClick={onContinue}>{leveledUp?'Continue →':'Return to Atlas'}</button>
      </div>
    </div>
  )
}
