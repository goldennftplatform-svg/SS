import React, { useState } from 'react'
import { clearLinkedWallets, linkedWallets, linkEthereum, linkSolana, verifyOwnedToken } from '../game/walletLink.js'

const PFP_CONTRACT = import.meta.env.VITE_PFP_VERIFY_CONTRACT || '0x79fC9E0eFed1908F72053c2C395384a51319EaCB'

export default function WalletLinkPanel() {
  const [links, setLinks] = useState(linkedWallets)
  const [tokenId, setTokenId] = useState('1')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action) {
    setBusy(true)
    setStatus('')
    try {
      const result = await action()
      if (result?.links) setLinks(result.links)
      else if (result?.tokenId) setStatus(`Verified Companion #${result.tokenId} belongs to the linked Ethereum wallet.`)
    } catch (error) {
      setStatus(error.message || 'Wallet action failed.')
    } finally { setBusy(false) }
  }

  function disconnect() {
    clearLinkedWallets()
    setLinks({})
    setStatus('Wallet links cleared from this browser.')
  }

  const solanaSynced = Boolean(links.solana)
  const ethereumSynced = Boolean(links.ethereum)
  const ready = ethereumSynced

  return <section className="panel-card wallet-link-panel" aria-labelledby="wallet-link-title">
    <div className="eyebrow">COMPANION SYNC · TESTNET</div>
    <h3 id="wallet-link-title">Sync your wallets</h3>
    <p>Connect the wallet you use for SOL and the wallet that holds your Ethereum Companion. Nothing moves.</p>
    <div className="wallet-link-actions">
      <button className={`wallet-sync-card ${solanaSynced ? 'synced' : ''}`} disabled={busy} onClick={() => run(linkSolana)}>
        <span className="wallet-sync-icon">🟣</span><span><strong>Phantom</strong><small>{solanaSynced ? '✓ Synced' : 'Optional payment wallet'}</small></span>
      </button>
      <button className={`wallet-sync-card ${ethereumSynced ? 'synced' : ''}`} disabled={busy} onClick={() => run(linkEthereum)}>
        <span className="wallet-sync-icon">🦊</span><span><strong>MetaMask</strong><small>{ethereumSynced ? '✓ Synced' : 'Connect Ethereum wallet'}</small></span>
      </button>
      {(links.solana || links.ethereum) && <button className="ghost-btn" disabled={busy} onClick={disconnect}>Disconnect links</button>}
    </div>
    <p className={`wallet-sync-summary ${ready ? 'ready' : ''}`} role="status">
      {ready
        ? `✓ Ethereum synced · ready to verify your Companion${solanaSynced ? ' · Solana synced' : ''}`
        : 'Connect MetaMask to verify your Ethereum Companion. Phantom is optional until checkout opens.'}
    </p>
    {ethereumSynced && <div className="wallet-pfp-check">
      <label htmlFor="wallet-pfp-token">Check Companion ownership</label>
      <input id="wallet-pfp-token" type="number" min="1" max="2222" value={tokenId} onChange={event => setTokenId(event.target.value)} />
      <button className="primary-btn" disabled={busy || !PFP_CONTRACT}
        onClick={() => run(() => verifyOwnedToken(PFP_CONTRACT, tokenId))}>Check PFP</button>
    </div>}
    {!PFP_CONTRACT && ethereumSynced && <small>Ownership checking is not configured on this test build.</small>}
    <details className="wallet-technical">
      <summary>Technical details</summary>
      <dl className="wallet-link-status">
        <div><dt>Solana wallet</dt><dd>{links.solana?.address || 'Not synced'}</dd></div>
        <div><dt>Ethereum wallet</dt><dd>{links.ethereum?.address || 'Not synced'}</dd></div>
      </dl>
      <small>Signatures authorize linking only. Production will verify them server-side.</small>
    </details>
    <p role="status">{status}</p>
  </section>
}
