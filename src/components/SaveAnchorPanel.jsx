import React, { useEffect, useState } from 'react'
import { anchorStatus, flushOutbox, getAnchorPlayer, queueSave, readOutbox,
  recoverFromChain, saveAnchorConfig, setAnchorPlayer } from '../game/saveAnchor.js'
import './saveAnchor.css'

const short = a => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : ''

export default function SaveAnchorPanel({ save, onRestore }) {
  const [status, setStatus] = useState({ mode: 'local', matchesCurrent: true })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [recovery, setRecovery] = useState(null)
  const { contract, relayerUrl } = saveAnchorConfig()
  const [player, setPlayer] = useState(getAnchorPlayer)

  useEffect(() => {
    let active = true
    anchorStatus(save).then(s => { if (active) setStatus(s) })
    return () => { active = false }
  }, [save.rev])

  const run = async (fn) => {
    setBusy(true); setMessage('')
    try { await fn() } catch (error) { setMessage(error.message || 'Sepolia save failed.') }
    finally { setBusy(false); setStatus(await anchorStatus(save)) }
  }

  // Retain the browser copy first, then confirm on Sepolia when a wallet is ready.
  const anchor = () => run(async () => {
    const queued = await queueSave(save, { player: getAnchorPlayer(), ...saveAnchorConfig() })
    const confirmed = await flushOutbox(saveAnchorConfig())
    if (confirmed?.saveHash) setAnchorPlayer(confirmed.player)
    else if (queued?.player) setAnchorPlayer(queued.player)
    setMessage(confirmed?.saveHash ? `Confirmed on Sepolia · seq ${confirmed.seq}` : 'Signed and submitted. Awaiting Sepolia confirmation; your browser keeps the save until it lands.')
  })

  const confirmPending = () => run(async () => {
    const confirmed = await flushOutbox(saveAnchorConfig())
    if (confirmed?.saveHash) {
      setAnchorPlayer(confirmed.player)
      setMessage(`Confirmed on Sepolia · seq ${confirmed.seq}`)
    } else setMessage('Submitted. Awaiting Sepolia confirmation; your browser keeps the save until it lands.')
  })

  const recover = () => run(async () => {
    const accounts = await globalThis.ethereum?.request?.({ method: 'eth_requestAccounts' }) || []
    if (!accounts[0]) throw Error('Connect the Ethereum wallet you used to anchor this campaign.')
    setAnchorPlayer(accounts[0]); setPlayer(accounts[0])
    const found = await recoverFromChain({ player: accounts[0], txHash: status.txHash || readOutbox()?.txHash, ...saveAnchorConfig() })
    setRecovery(found)
    setMessage(`Found campaign #${found.seq || 1} on Sepolia · block ${found.blockNumber}`)
  })

  const label = {
    local: 'Local browser save', queued: 'Saved in browser · Sepolia snapshot ready',
    pending: 'Submitted to Sepolia · confirming', confirmed: '✓ Confirmed on Sepolia',
    mismatch: 'Local save is newer than Sepolia',
  }[status.mode]

  return <section className="panel-card save-anchor-panel" aria-labelledby="save-anchor-title">
    <div className="eyebrow">Free play · permanent save</div>
    <h3 id="save-anchor-title">Keep your campaign forever</h3>
    <p className="small">Playing is always free with no wallet or login. Your browser keeps a compressed copy of every save; snapshots to Sepolia are coalesced by progression milestone with a cooldown and daily cap, so playing again in the same browser never spams the testnet. Anchoring stores the full compressed campaign for recovery on any device.</p>
    <div className="save-anchor-status" data-mode={status.mode}>
      <strong>{label}</strong>
      <small>{contract ? `Registry ${short(contract)} · Sepolia` : 'Registry not configured'}
        {player && ` · Wallet ${short(player)}`}{status.txHash && ` · Tx ${short(status.txHash)}`}
        {status.snapshotCount > 0 && ` · ${status.snapshotCount} Sepolia snapshot${status.snapshotCount === 1 ? '' : 's'}`}</small>
      {status.mode === 'mismatch' && <small>One snapshot brings Sepolia up to date; all saves since are included.</small>}
    </div>
    <div className="save-anchor-actions">
      {(status.mode === 'local' || status.mode === 'mismatch' || status.mode === 'queued' ||
        (status.mode === 'confirmed' && status.milestoneAnchored === false)) &&
        <button className="primary-btn" disabled={busy || !contract} onClick={anchor}>
          {status.mode === 'queued' ? 'Sign & confirm on Sepolia →' : 'Anchor save to Sepolia →'}
        </button>}
      {status.mode === 'pending' && <button className="primary-btn" disabled={busy} onClick={confirmPending}>Check Sepolia confirmation</button>}
      <button className="ghost-btn" disabled={busy || !contract} onClick={recover}>Recover from Sepolia</button>
    </div>
    {message && <p className="small save-anchor-msg" role="status">{message}</p>}
    {recovery && <div className="save-anchor-recovery">
      <strong>On-chain campaign found</strong>
      <span>Lv {recovery.save.level} · {recovery.save.coins ?? 0} coins · rev {recovery.save.rev ?? 1}</span>
      <button className="primary-btn" disabled={busy} onClick={() => {
        onRestore?.(recovery.save)
        setMessage('Restored from Sepolia.')
        setRecovery(null)
      }}>Restore this campaign</button>
    </div>}
    <p className="small">Sepolia is a testnet: your browser copy stays authoritative. {relayerUrl ? 'Gas is sponsored by the house wallet.' : 'Your wallet submits the Sepolia transaction; gas on Sepolia is fractions of a cent.'}</p>
  </section>
}
