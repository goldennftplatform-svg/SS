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
    try { await fn() } catch (error) { setMessage(error.message || 'Save backup failed.') }
    finally { setBusy(false); setStatus(await anchorStatus(save)) }
  }

  // Retain the browser copy first, then confirm on Sepolia when a wallet is ready.
  const anchor = () => run(async () => {
    const queued = await queueSave(save, { player: getAnchorPlayer(), ...saveAnchorConfig() })
    const confirmed = await flushOutbox(saveAnchorConfig())
    if (confirmed?.saveHash) setAnchorPlayer(confirmed.player)
    else if (queued?.player) setAnchorPlayer(queued.player)
    setMessage(confirmed?.saveHash ? `Backed up on Sepolia · snapshot #${confirmed.seq}` : 'Signed and sent! Your browser keeps the save until Sepolia confirms it.')
  })

  const confirmPending = () => run(async () => {
    const confirmed = await flushOutbox(saveAnchorConfig())
    if (confirmed?.saveHash) {
      setAnchorPlayer(confirmed.player)
      setMessage(`Backed up on Sepolia · snapshot #${confirmed.seq}`)
    } else setMessage('Still confirming. Your browser keeps the save until it lands.')
  })

  const recover = () => run(async () => {
    const accounts = await globalThis.ethereum?.request?.({ method: 'eth_requestAccounts' }) || []
    if (!accounts[0]) throw Error('Connect the Ethereum wallet you used to back up this campaign.')
    setAnchorPlayer(accounts[0]); setPlayer(accounts[0])
    const found = await recoverFromChain({ player: accounts[0], txHash: status.txHash || readOutbox()?.txHash, ...saveAnchorConfig() })
    setRecovery(found)
    setMessage(`Found your campaign on Sepolia · snapshot #${found.seq || 1}`)
  })

  const label = {
    local: 'Saved in this browser',
    queued: 'Saved in browser · backup ready',
    pending: 'Backup sent · confirming on Sepolia',
    confirmed: '✓ Backed up on Sepolia',
    mismatch: 'Browser save is newer than backup',
  }[status.mode]

  return <section className="panel-card save-anchor-panel" aria-labelledby="save-anchor-title">
    <div className="eyebrow">Free play · save backup</div>
    <h3 id="save-anchor-title">Keep your campaign forever</h3>
    <p className="small">Your campaign saves automatically in this browser. Want a backup you can restore on another device? Send one snapshot to the Sepolia testnet — playing is always free, no wallet needed.</p>
    <div className="save-anchor-status" data-mode={status.mode}>
      <strong>{label}</strong>
      <small>One snapshot per milestone, so repeat play never spams the testnet
        {status.snapshotCount > 0 && ` · ${status.snapshotCount} Sepolia snapshot${status.snapshotCount === 1 ? '' : 's'}`}</small>
      {status.mode === 'mismatch' && <small>One backup brings Sepolia up to date; everything you played since is included.</small>}
    </div>
    <div className="save-anchor-actions">
      {(status.mode === 'local' || status.mode === 'mismatch' || status.mode === 'queued' ||
        (status.mode === 'confirmed' && status.milestoneAnchored === false)) &&
        <button className="primary-btn" disabled={busy || !contract} onClick={anchor}>
          {status.mode === 'queued' ? 'Confirm backup on Sepolia →' : 'Back up save to Sepolia →'}
        </button>}
      {status.mode === 'pending' && <button className="primary-btn" disabled={busy} onClick={confirmPending}>Check Sepolia backup</button>}
      <button className="ghost-btn" disabled={busy || !contract} onClick={recover}>Restore from Sepolia</button>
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
    <details className="token-fold save-anchor-tech">
      <summary>How the backup works</summary>
      <p className="small">Sepolia is a testnet: your browser copy stays authoritative. A snapshot stores your full compressed campaign so it can be recovered on any device. {relayerUrl ? 'Gas is sponsored by the house wallet.' : 'Your wallet submits the Sepolia transaction; gas is fractions of a cent.'}</p>
      <p className="small">{contract ? `Registry ${short(contract)} · Sepolia` : 'Registry not configured'}
        {player && ` · Wallet ${short(player)}`}{status.txHash && ` · Tx ${short(status.txHash)}`}</p>
    </details>
  </section>
}
