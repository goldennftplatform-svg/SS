import React, { useRef, useState } from 'react'
import { COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import { SEASON_STAGES, SEASON_GATE_NOTICE } from '../data/seasonStages.js'
import { COLLECTION_NAME, SUPPLY, collectionSummary, petFor, rarityBands } from '../data/petCollection.js'
import CompanionPortrait from './ListingBadges.jsx'
import CompanionFieldLog from './CompanionFieldLog.jsx'
import { bondStatus } from '../game/companionBond.js'
import MintFlowPreview from './MintFlowPreview.jsx'
import './petCollection.css'

const FEATURED = [1, 2, 3, 4, 777, 2222]
const SPECIES_COLORS = {
  Dog:'#d9a45b', Cat:'#9f86c9', Fox:'#e07a4f', Rabbit:'#d8c8b4', Raccoon:'#7f8b93',
  Capybara:'#a58a6a', Axolotl:'#e79ab5', Parrot:'#6fae73', Otter:'#7c9a8a', Mythic:'#f0c35c',
}

export default function PetCollection({save,active,onEquip,onPlayWorld,onSaveNotes}) {
  const [selected, setSelected] = useState(active)
  const [preview, setPreview] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const logTriggerRef = useRef(null)
  const closeLog = () => {
    setLogOpen(false)
    window.requestAnimationFrame(() => logTriggerRef.current?.focus())
  }
  const [currency, setCurrency] = useState('SCUPH')
  const [jump, setJump] = useState('')
  const pet = petFor(selected)
  const mastery=save.companionMastery[selected]
  const bond=bondStatus(mastery)
  const summary = collectionSummary()
  const species = Object.entries(summary.species).sort((a, b) => b[1] - a[1])
  const tiers = rarityBands()

  const choose = id => {
    setSelected(Math.max(1, Math.min(SUPPLY, Math.trunc(Number(id) || 1))))
    setPreview(false)
  }
  const step = delta => choose(((selected - 1 + delta + SUPPLY) % SUPPLY) + 1)
  const random = () => choose(1 + Math.floor(Math.random() * SUPPLY))

  return <section className="panel-card pet-collection" aria-labelledby="pet-collection-title">
    <div className="pet-heading">
      <div>
        <div className="eyebrow">STAGE 2 · PREVIEW</div>
        <h3 id="pet-collection-title">{COLLECTION_NAME}</h3>
        <p>{SUPPLY.toLocaleString()} generative companions. Dogs and cats lead the pack, with a few stranger friends in the tall grass.</p>
      </div>
      <span className="pet-supply">{SUPPLY.toLocaleString()} supply</span>
    </div>

    <div className="pet-gate pet-gate-claim">
      <div className="pet-gate-copy">
        <span className="pet-gate-live">PHANTOM · SOLANA DEVNET CHECKOUT</span>
        <p id="mint-lock-note"><strong>Claim {pet.name} #{String(selected).padStart(4,'0')}.</strong> Phantom payment · sponsored Sepolia delivery.</p>
      </div>
      <a className="primary-btn pet-gate-cta" href={`?testmint=1&mode=scuph&pet=${selected}`}>Claim this companion →</a>
      <p className="pet-small pet-gate-sub">Mainnet mint opens later. {!import.meta.env.VITE_TEST_CHECKOUT_URL && 'Test checkout not connected yet.'}</p>
    </div>

    <details className="token-fold pet-gate-details">
      <summary>Launch &amp; season details</summary>
      <p className="small"><strong>{SEASON_STAGES.season2.label}:</strong> opens at a verified ${SEASON_STAGES.season2.marketCapUsd.toLocaleString()} $SCUPH market cap. Then {COMPANION_PRICE_LABEL} for one Ethereum mainnet ERC-721. Paying with SOL will buy the same amount of $SCUPH. Mainnet checkout is closed.</p>
      <p className="small"><strong>{SEASON_STAGES.season3.label}:</strong> {SEASON_STAGES.season3.detail} {SEASON_GATE_NOTICE}</p>
    </details>

    <MintFlowPreview pet={pet} currency={currency} setCurrency={setCurrency} />

    <div className="pet-stage">
      <div className="pet-card" style={{ '--tier': pet.tier.color }}>
        <div className="pet-art"><CompanionPortrait pet={pet} /></div>
        <div className="pet-card-copy">
          <div className="pet-card-top">
            <span className="pet-id">#{String(pet.id).padStart(4, '0')}</span>
            <span className="pet-tier">{pet.tier.name}</span>
          </div>
          <h4>{pet.name}</h4>
          <p>{pet.breed.name} · {pet.species.name}{pet.note ? ` · ${pet.note}` : ''}</p>
          <ul className="pet-traits">
            {pet.traits.map(trait => <li key={trait.label}><span>{trait.label}</span><strong>{trait.value}</strong></li>)}
          </ul>
        </div>
      </div>

      <div className="pet-actions">
        <div className="pet-nav">
          <button className="ghost-btn" onClick={() => step(-1)} aria-label="Previous companion">← Prev</button>
          <button className="ghost-btn" onClick={random}>🎲 Random</button>
          <button className="ghost-btn" onClick={() => step(1)} aria-label="Next companion">Next →</button>
        </div>
        <form className="pet-jump" onSubmit={event => { event.preventDefault(); choose(jump) }}>
          <label>Jump to token <input type="number" min="1" max={SUPPLY} value={jump} placeholder={String(selected)} onChange={event => setJump(event.target.value)} /></label>
          <button className="ghost-btn">Go</button>
        </form>
        <div className="pet-small">{selected===active?'Active companion · ':''}{bond.rank} · {bond.unlocked}/4 chapters</div>
        {selected!==active && <button className="ghost-btn" onClick={()=>onEquip(selected)}>Choose {pet.name} as companion</button>}
        <button className="primary-btn" onClick={()=>{onEquip(selected);onPlayWorld('classic')}}>Play fetch with {pet.name} →</button>
        <button className="ghost-btn" onClick={() => setPreview(value => !value)} aria-expanded={preview}>
          {preview ? 'Hide mint preview' : 'Preview the mint →'}
        </button>
        <button className="ghost-btn fieldlog-open" ref={logTriggerRef} onClick={() => setLogOpen(true)} aria-haspopup="dialog">
          📖 Open Field Log
        </button>
        <p className="pet-small">Preview only. No wallet connects, nothing is charged, and no NFT is created.</p>
      </div>
    </div>

    {preview && <div className="mint-preview" role="region" aria-label="Mint preview">
      <div className="mint-preview-head">
        <span className="eyebrow">MINT PREVIEW · NOT LIVE</span>
        <button className="ghost-btn" onClick={() => setPreview(false)}>Close</button>
      </div>
      <div className="mint-preview-body">
        <CompanionPortrait pet={pet} className="mint-art" />
        <div>
          <h4>Olympus Companion #{pet.id}</h4>
          <dl className="mint-receipt">
            <div><dt>Collectible</dt><dd>1 {pet.species.name} · {pet.tier.name}</dd></div>
            <div><dt>Delivery</dt><dd>Ethereum ERC-721 · planned</dd></div>
            <div><dt>Payment</dt><dd>{currency === 'SOL' ? 'Native SOL' : '$SCUPH'} on Solana · planned</dd></div>
            <div><dt>Delivery gas</dt><dd>Sponsored by the collection · planned</dd></div>
            <div><dt>Price</dt><dd>{currency === 'SOL' ? `SOL quote to buy ${COMPANION_PRICE_LABEL}` : COMPANION_PRICE_LABEL}</dd></div>
            <div><dt>Status</dt><dd>Preview only</dd></div>
          </dl>
          <p className="pet-small">This is a mock receipt. No order is created and no funds move.</p>
        </div>
      </div>
    </div>}

    <div className="pet-gallery" aria-label="Featured companions">
      {FEATURED.map(id => {
        const featured = petFor(id)
        return <button key={id} className={`pet-thumb ${selected === id ? 'selected' : ''}`}
          style={{ '--tier': featured.tier.color }} onClick={() => choose(id)}
          aria-pressed={selected === id} aria-label={`View ${featured.name}, token ${id}`}>
          <CompanionPortrait pet={featured} compact />
          <span>#{id}</span>
        </button>
      })}
    </div>

    <div className="pet-stats">
      <div>
        <h4>Who is in the collection</h4>
        <div className="pet-dist-bar" role="img" aria-label={species.map(([name, count]) => `${name} ${count}`).join(', ')}>
          {species.map(([name, count]) => <span key={name} style={{ width: `${count / SUPPLY * 100}%`, background: SPECIES_COLORS[name] ?? '#888' }} />)}
        </div>
        <ul className="pet-legend">
          {species.map(([name, count]) => <li key={name}><i style={{ background: SPECIES_COLORS[name] ?? '#888' }} />{name}<b>{Math.round(count / SUPPLY * 100)}%</b></li>)}
        </ul>
        <p className="pet-small">Dogs and cats make up {Math.round(summary.pets / SUPPLY * 100)}% of the collection.</p>
      </div>
      <div>
        <h4>Rarity bands</h4>
        <ul className="pet-legend pet-legend-tiers">
          {tiers.map(tier => <li key={tier.id}><i style={{ background: tier.color }} />{tier.name}<b>{summary.tiers[tier.name]}</b></li>)}
        </ul>
        <p className="pet-small">Rarity comes from the species, coat, eyes, collar, accessory, and background. Tokens #1–#4 and #777 and #2222 are hand-set one-of-ones.</p>
      </div>
    </div>

    <details className="pet-how">
      <summary>How a Solana payment delivers an OpenSea-compatible ERC-721</summary>
      <ol>
        <li>Pay {COMPANION_PRICE_LABEL} directly or approve a SOL quote to buy that amount for the treasury.</li>
        <li>The service verifies the treasury received the $SCUPH for your order.</li>
        <li>The gas wallet submits the ERC-721 mint directly to your Ethereum address.</li>
      </ol>
      <p>The ETH gas tank is funded separately. Only the Sepolia rehearsal is available today.</p>
    </details>

    <p className="pet-disclosure">Olympus Companions are planned digital collectibles. They have no promised value, no cash redemption, and no gameplay effect. This preview is not an offer, a sale, or investment advice.</p>

    {logOpen && <CompanionFieldLog pet={pet} mastery={mastery} onSaveNotes={onSaveNotes} active={selected===active} onEquip={()=>onEquip(selected)} onClose={closeLog} />}
  </section>
}
