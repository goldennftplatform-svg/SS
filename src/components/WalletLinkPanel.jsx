import React, { useState } from 'react'
import { previewLtcvm } from '../game/ltcvm.js'
import { clearLinkedWallets, linkedWallets, linkEthereum, linkSolana, verifyOwnedToken } from '../game/walletLink.js'

const PFP_CONTRACT = import.meta.env.VITE_PFP_VERIFY_CONTRACT || '0x79fC9E0eFed1908F72053c2C395384a51319EaCB'

const walletChoice = 'scuph-wallet-choice-v1'
const previewMessages = {
  unavailable: 'LTCvm support is pending. This preview uses no wallet connection.',
  'no-ltc': 'This wallet cannot send Litecoin.',
  'no-token': 'This wallet cannot receive Solana $SCUPH. A Litecoin address alone cannot receive it.',
  supported: 'Wallet support reported. Quotes and exchanges are still disabled.',
  error: 'Could not check wallet support. No funds moved.',
}

function BasicWallet({ adapter, mint }) {
  const [result, setResult] = useState('')
  async function check() {
    setResult('checking')
    try { setResult(await previewLtcvm(adapter, mint)) }
    catch { setResult('error') }
  }
  return <section aria-label="LTCvm preview">
    <h4>LTC → $SCUPH · Preview only</h4>
    <p>Keep your basic LTCvm wallet — no Phantom or MetaMask connection needed.</p>
    <p><strong>Do not send funds.</strong> Exchanges are disabled.</p>
    <button className="ghost-btn" disabled={result === 'checking'} onClick={check}>Check wallet support</button>
    <p role="status">{result === 'checking' ? 'Checking…' : previewMessages[result]}</p>
    <details className="token-fold">
      <summary>How the preview works</summary>
      <ol>
        <li>Start with LTC on Litecoin in LTCvm.</li>
        <li>Review the exchange rate, fees and minimum $SCUPH you would receive.</li>
        <li>Receive $SCUPH in the Solana account of that same LTCvm wallet, if supported.</li>
      </ol>
      <p>This preview grants no game coins or Ethereum Companion.</p>
    </details>
  </section>
}

export default function WalletLinkPanel({ ltcvmAdapter, mint }) {
  const [basic, setBasic] = useState(() => {
    try { return localStorage.getItem(walletChoice) === 'ltcvm' } catch { return false }
  })
  function selectBasic(value) {
    setBasic(value)
    try {
      if (value) localStorage.setItem(walletChoice, 'ltcvm')
      else localStorage.removeItem(walletChoice)
    } catch { /* Keep the choice for this visit when storage is blocked. */ }
  }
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
    <div className="eyebrow">Optional · free to play</div>
    <h3 id="wallet-link-title">🔗 Wallet options</h3>
    <div className="wallet-link-actions" role="group" aria-label="Wallet preference">
      <button className={basic ? 'primary-btn' : 'ghost-btn'} disabled={busy} aria-pressed={basic} onClick={()=>selectBasic(true)}>LTCvm basic · Preview</button>
      <button className={basic ? 'ghost-btn' : 'primary-btn'} disabled={busy} aria-pressed={!basic} onClick={()=>selectBasic(false)}>External wallets</button>
    </div>
    {basic ? <BasicWallet adapter={ltcvmAdapter} mint={mint}/> : <>
    <p>Only needed for $SCUPH and Companion checks. Linking moves no funds.</p>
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
        : 'Connect MetaMask to check Companion ownership. Phantom is optional until checkout opens.'}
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
    </>}
  </section>
}
