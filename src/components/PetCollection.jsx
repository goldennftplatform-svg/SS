import React, { useState } from 'react'
import { COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import { COLLECTION_NAME, SUPPLY, collectionSummary, petFor, rarityBands } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import MintFlowPreview from './MintFlowPreview.jsx'
import './petCollection.css'

const FEATURED = [1, 2, 3, 4, 777, 2222]
const SPECIES_COLORS = {
  Dog:'#d9a45b', Cat:'#9f86c9', Fox:'#e07a4f', Rabbit:'#d8c8b4', Raccoon:'#7f8b93',
  Capybara:'#a58a6a', Axolotl:'#e79ab5', Parrot:'#6fae73', Otter:'#7c9a8a', Mythic:'#f0c35c',
}

export default function PetCollection() {
  const [selected, setSelected] = useState(1)
  const [preview, setPreview] = useState(false)
  const [currency, setCurrency] = useState('SCUPH')
  const [jump, setJump] = useState('')
  const pet = petFor(selected)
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

    <div className="pet-gate">
      <button className="mint-lock" disabled aria-describedby="mint-lock-note">🔒 Mint locked · Stage 2</button>
      <p id="mint-lock-note">First: launch $SCUPH on Solana. Then: mint a Robinhood Chain ERC-721 for {COMPANION_PRICE_LABEL} or pay a quoted amount of native SOL. No payments are open here.</p>
    </div>

    <MintFlowPreview pet={pet} currency={currency} setCurrency={setCurrency} />

    <div className="pet-stage">
      <div className="pet-card" style={{ '--tier': pet.tier.color }}>
        <div className="pet-art"><PetPortrait pet={pet} /></div>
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
        <button className="primary-btn" onClick={() => setPreview(value => !value)} aria-expanded={preview}>
          {preview ? 'Hide mint preview' : 'Preview the mint →'}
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
        <PetPortrait pet={pet} className="mint-art" />
        <div>
          <h4>Olympus Companion #{pet.id}</h4>
          <dl className="mint-receipt">
            <div><dt>Collectible</dt><dd>1 {pet.species.name} · {pet.tier.name}</dd></div>
            <div><dt>Delivery</dt><dd>Robinhood Chain · planned</dd></div>
            <div><dt>Payment</dt><dd>{currency === 'SOL' ? 'Native SOL' : '$SCUPH'} on Solana · planned</dd></div>
            <div><dt>Delivery gas</dt><dd>Sponsored by the collection · planned</dd></div>
            <div><dt>Price</dt><dd>{currency === 'SOL' ? 'Quoted per order · SOL price not set' : COMPANION_PRICE_LABEL}</dd></div>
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
          <PetPortrait pet={featured} />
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
      <summary>How a Solana payment could deliver a Robinhood Chain NFT</summary>
      <ol>
        <li>Choose {COMPANION_PRICE_LABEL} or a native SOL quote, then pay the collection treasury on Solana.</li>
        <li>An order service verifies the payment, then mints your companion on Robinhood Chain.</li>
        <li>The NFT is delivered to the Robinhood Chain address you provide, with delivery gas paid by the collection.</li>
      </ol>
      <p>This is a custodial, two-chain order, not a swap. SOL does not turn into an NFT by itself. It needs a payment watcher, a mint service, a funded gas treasury, refunds and support, and legal review. Robinhood Chain is an Ethereum-based L2, so its gas is ETH-based, not SOL. None of this is live in the game.</p>
    </details>

    <p className="pet-disclosure">Olympus Companions are planned digital collectibles. They have no promised value, no cash redemption, and no gameplay effect. This preview is not an offer, a sale, or investment advice.</p>
  </section>
}
