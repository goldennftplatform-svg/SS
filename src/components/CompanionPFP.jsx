import React, { useState } from 'react'
import { SUPPLY, petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import './companionPfp.css'

export default function CompanionPFP({ tokenId = 1, onEquip, compact = false }) {
  const [draft, setDraft] = useState(String(tokenId || 1))
  const safeId = Math.max(1, Math.min(SUPPLY, Math.trunc(Number(tokenId) || 1)))
  const pet = petFor(safeId)

  function equip(event) {
    event.preventDefault()
    const next = Math.max(1, Math.min(SUPPLY, Math.trunc(Number(draft) || 1)))
    setDraft(String(next))
    onEquip?.(next)
  }

  return <section className={`companion-pfp ${compact ? 'companion-pfp-compact' : ''}`} aria-label="Companion PFP">
    <div className="companion-pfp-art">
      <PetPortrait pet={pet} />
      <span className="companion-pfp-chip">#{String(pet.id).padStart(4, '0')}</span>
    </div>
    <div className="companion-pfp-copy">
      <div className="eyebrow">COMPANION PFP · PREVIEW</div>
      <h3>{pet.name} <span>{pet.tier.name}</span></h3>
      <p>{pet.lore.line}</p>
      {!compact && <form onSubmit={equip} className="companion-pfp-form">
        <label htmlFor="companion-pfp-token">Token ID</label>
        <input id="companion-pfp-token" type="number" min="1" max={SUPPLY} value={draft}
          onChange={event => setDraft(event.target.value)} />
        <button className="ghost-btn">Equip preview</button>
      </form>}
      <small>Uses the same deterministic portrait and traits as the planned on-chain NFT. Ownership verification will be required before live equipping.</small>
    </div>
  </section>
}
