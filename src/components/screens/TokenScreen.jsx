import React, { useState } from 'react'
import RewardDisclosure, { GAME_REWARD_NOTICE } from '../RewardDisclosure.jsx'
import PetCollection from '../PetCollection.jsx'
import { activeCompanion, bondStatus } from '../../game/companionBond.js'
import { petFor } from '../../data/petCollection.js'
import WalletLinkPanel from '../WalletLinkPanel.jsx'
import SaveAnchorPanel from '../SaveAnchorPanel.jsx'
import ScuphProof from '../ScuphProof.jsx'
import '../companionLevel.css'
import '../tokenScreen.css'

const COIN = {
  name: '$SCUPH',
  network: 'Solana',
  mint: '5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
  trix: 'https://trix.market/coin/5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
}

const jumpTo = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

export default function TokenScreen({ save, onRestore, onPlayWorld, onEquip, onSaveNotes, ltcvmAdapter = globalThis.scuphLtcvmPreview }){
  const token=activeCompanion(save)
  const pet=petFor(token)
  const mastery=save.companionMastery[token]
  const bond=bondStatus(mastery)
  const [copiedClaim, setCopiedClaim] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(COIN.mint) } catch {} }
  const checkoutConfigured = Boolean(import.meta.env.VITE_TEST_CHECKOUT_URL)
  const mintHref = checkoutConfigured ? `?testmint=1&mode=scuph&pet=${token}` : `?testmint=1&pet=${token}`
  const copyClaim = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}${mintHref}`)
      setCopiedClaim(true)
      setTimeout(() => setCopiedClaim(false), 2500)
    } catch {}
  }
  return <div className="token-screen">
    <div className="section-title"><h2>Game Rewards &amp; $SCUPH</h2></div>

    <section className="panel-card token-claim" aria-label="Claim a test companion">
      <div className="eyebrow">{checkoutConfigured ? 'Testnet · 45,000 test $SCUPH → auto-mint' : 'Testnet · free · 1 click'}</div>
      <h3>Claim your companion</h3>
      <p className="token-claim-lead">{checkoutConfigured
        ? <>Pay <strong>45,000 test $SCUPH</strong> on Solana devnet to automatically mint <strong>{pet.name} #{String(token).padStart(4,'0')}</strong> to your Ethereum wallet on Sepolia. Sponsored gas, no real funds.</>
        : <>Mint <strong>{pet.name} #{String(token).padStart(4,'0')}</strong> to your wallet on Sepolia. 100% on-chain, one tap, free (test gas only).</>}</p>
      <div className="token-claim-actions">
        <ScuphProof />
        <a className="primary-btn token-claim-btn" href={mintHref}>{checkoutConfigured ? `Claim with 45,000 test $SCUPH →` : `Mint ${pet.name} now →`}</a>
        <button className="ghost-btn" onClick={() => jumpTo('pet-collection-title')}>Pick another companion</button>
        <button className="ghost-btn" onClick={copyClaim}>🔗 Copy claim link</button>
        {copiedClaim && <small className="token-claim-copied" role="status">Claim link copied - send it to a friend.</small>}
      </div>
      <div className="token-claim-steps" aria-label="How it works">
        <span><strong>1.</strong> {checkoutConfigured ? 'Hookup wallet' : 'Tap mint'}</span>
        <span><strong>2.</strong> {checkoutConfigured ? 'Deposit devnet SOL' : 'Connect wallet'}</span>
        <span><strong>3.</strong> {checkoutConfigured ? '45,000 $SCUPH settles & auto-mints' : 'Confirm'}</span>
      </div>
      <p className="small token-claim-note">{checkoutConfigured
        ? 'MetaMask / Phantom + devnet SOL. 45,000 fake $SCUPH settles on Solana devnet, then Sepolia ERC-721 delivers to your ETH wallet. Mainnet opens later.'
        : 'MetaMask / Phantom (Ethereum). No $SCUPH or real ETH needed. Mainnet opens later.'}</p>
    </section>

    <section className="panel-card token-glance" aria-label="At a glance">
      <div className="token-glance-chips">
        <span className="token-chip">🎮 Free to play</span>
        <span className="token-chip">🪙 $SCUPH on Solana</span>
        <span className="token-chip">💾 Saved in this browser</span>
      </div>
      <p><strong>Game coins are rewards, not $SCUPH.</strong> No wallet or sign-in to play.</p>
      <div className="token-glance-actions">
        <button className="ghost-btn" onClick={() => jumpTo('save-anchor-title')}>💾 Back up my save</button>
        <button className="ghost-btn" onClick={() => jumpTo('wallet-link-title')}>🔗 Optional wallets</button>
      </div>
      <details className="token-fold">
        <summary>Full player disclosure · game coins vs $SCUPH</summary>
        <p className="notice token-disclaimer"><strong>{GAME_REWARD_NOTICE}</strong></p>
        <RewardDisclosure/>
      </details>
    </section>

    <section className="panel-card token-strip" aria-label="$SCUPH community token">
      <div>
        <div className="eyebrow">Community token</div>
        <h3>🪙 {COIN.name} · {COIN.network}</h3>
        <p className="small">Optional. The game never sells tokens or processes purchases.</p>
      </div>
      <div className="token-strip-actions">
        <a className="ghost-btn" href={COIN.trix} target="_blank" rel="noopener noreferrer">View on Trix ↗</a>
        <button className="ghost-btn" onClick={copy}>Copy mint</button>
      </div>
      <details className="token-fold">
        <summary>Mint address &amp; risk note</summary>
        <ul className="list-clean">
          <li><strong>Name / Symbol:</strong> {COIN.name}</li>
          <li><strong>Network:</strong> {COIN.network}</li>
          <li><strong>Mint:</strong> <code>{COIN.mint}</code></li>
        </ul>
        <p className="small">Trix is a third-party site with its own terms. Verify the network and mint address before interacting.</p>
        <p className="small"><strong>Risk Disclosure:</strong> $SCUPH can be volatile, hard to sell, or lose all value. There is no promise of returns, liquidity, or future utility. Holding it does not grant equity, ownership, revenue sharing, profit rights, or a claim on the SCUPH service business. Nothing on this page is investment advice.</p>
        <p className="small"><strong>Share a companion card:</strong> Open a companion’s Field Log and choose Share companion to save a pixel card or send a friend their story.</p>
      </details>
    </section>

    <SaveAnchorPanel save={save} onRestore={onRestore} />
    <WalletLinkPanel ltcvmAdapter={ltcvmAdapter} mint={COIN.mint} />

    <section className="panel-card companion-world-launch">
      <div>
        <div className="eyebrow">Free playable sample</div>
        <h3>🐾 Gardens Dog Park</h3>
        <p>Classic Fetch: pull the frisbee, release, and watch your pet chase it. No NFT or wallet required.</p>
        <p className="small"><strong>{petFor(token).name} #{token} · {bond.rank}</strong> · Best {mastery?.bestScore || 0} · Lv {mastery?.level || 1}</p>
      </div>
      <div className="companion-level-buttons">
        <button className="primary-btn" onClick={() => onPlayWorld('classic')}>Play classic fetch →</button>
        <button className="ghost-btn" onClick={() => onPlayWorld('obstacle')}>Obstacle course</button>
        <button className="ghost-btn" onClick={() => onPlayWorld('power')}>Power-up mode</button>
      </div>
    </section>
    <PetCollection save={save} active={token} onEquip={onEquip} onPlayWorld={onPlayWorld} onSaveNotes={onSaveNotes} />
  </div>
}
