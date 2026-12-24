import React from 'react'
import RewardDisclosure, { GAME_REWARD_NOTICE } from '../RewardDisclosure.jsx'
import PetCollection from '../PetCollection.jsx'
import { activeCompanion, bondStatus } from '../../game/companionBond.js'
import { petFor } from '../../data/petCollection.js'
import WalletLinkPanel from '../WalletLinkPanel.jsx'
import SaveAnchorPanel from '../SaveAnchorPanel.jsx'
import '../companionLevel.css'

const COIN = {
  name: '$SCUPH',
  network: 'Solana',
  mint: '5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
  trix: 'https://trix.market/coin/5CtD6uGSjSXj4jmGZZ3eBjymfvekinm2ksinCtaXTRiX',
}

export default function TokenScreen({ save, onRestore, onPlayWorld, onEquip, onSaveNotes, ltcvmAdapter = globalThis.scuphLtcvmPreview }){
  const token=activeCompanion(save)
  const mastery=save.companionMastery[token]
  const bond=bondStatus(mastery)
  const copy = async () => { try { await navigator.clipboard.writeText(COIN.mint) } catch {} }
  return <div className="token-screen">
    <div className="section-title"><h2>Game Rewards &amp; $SCUPH</h2></div>

    <section className="panel-card reward-policy" aria-labelledby="game-rewards-title">
      <div className="eyebrow">Player disclosure</div>
      <h3 id="game-rewards-title">Game coins are not $SCUPH</h3>
      <p className="notice token-disclaimer"><strong>{GAME_REWARD_NOTICE}</strong></p>
      <RewardDisclosure/>
    </section>

      <div className="grid-2">
      <div className="panel-card">
        <h3>$SCUPH Community Collectable</h3>
        <p>$SCUPH is a community token on Solana. Wallet linking is optional. The game does not sell tokens or process purchases.</p>
        <ul className="list-clean">
          <li><strong>Name / Symbol:</strong> {COIN.name}</li>
          <li><strong>Network:</strong> {COIN.network}</li>
          <li><strong>Mint:</strong> <code style={{wordBreak:'break-all'}}>{COIN.mint}</code></li>
        </ul>
        <div className="hero-actions" style={{marginTop:12}}>
          <a className="ghost-btn" href={COIN.trix} target="_blank" rel="noopener noreferrer" style={{textDecoration:'none',display:'inline-block'}}>View on Trix ↗</a>
          <button className="ghost-btn" onClick={copy}>Copy Mint</button>
        </div>
        <p className="small" style={{marginTop:10}}>Trix is a third-party site with its own terms. Verify the network and mint address before interacting.</p>
      </div>

      <div className="panel-card">
        <h3>Share a companion card</h3>
        <p>Open a companion’s Field Log and choose Share companion to save a pixel card or send a friend their story.</p>
        <h3 style={{marginTop:16}}>Risk Disclosure</h3>
        <p className="small">$SCUPH can be volatile, hard to sell, or lose all value. There is no promise of returns, liquidity, or future utility. Holding it does not grant equity, ownership, revenue sharing, profit rights, or a claim on the SCUPH service business. Nothing on this page is investment advice.</p>
      </div>
      </div>

      <SaveAnchorPanel save={save} onRestore={onRestore} />
      <WalletLinkPanel ltcvmAdapter={ltcvmAdapter} mint={COIN.mint} />
      <section className="panel-card companion-world-launch">
        <div>
          <div className="eyebrow">Playable companion world · free sample</div>
          <h3>Gardens Dog Park</h3>
          <p>Classic Fetch is the main Companion Play level: pull the frisbee, release, and watch your pet chase it through a living dog park. No NFT or wallet required.</p>
          <p className="small"><strong>{petFor(token).name} #{token} · {bond.rank}</strong> · {bond.next}</p>
          <p className="small">Personal best: <strong>{mastery?.bestScore || 0}</strong> · Park rounds: <strong>{mastery?.rounds || 0}</strong> · Mastery: <strong>Lv {mastery?.level || 1}</strong></p>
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
