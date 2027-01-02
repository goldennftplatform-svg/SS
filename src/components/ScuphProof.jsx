import React, { useRef } from 'react'
import { SCUPH_PROOF } from '../data/scuphProof.js'
import './scuphProof.css'

const short = (value, head = 5, tail = 4) =>
  value && value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value
const solTx = sig => `https://solscan.io/tx/${sig}?cluster=devnet`
const ethTx = hash => `https://sepolia.etherscan.io/tx/${hash}`

function CoinIcon() {
  return <svg className="scuph-proof-coin" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#7a4b00" d="M4 1h8v1h2v2h1v8h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2z" />
    <path fill="#ffc53d" d="M4 2h8v1h2v10h-2v1H4v-1H2V3h2z" />
    <path fill="#ffe68a" d="M4 3h7v1h1v2h-1V4H5v8h5v-2h1v3H4z" />
    <path fill="#4a2c00" d="M7 4h2v1h1v1H8v1h2v3H8v1H7v-1H6V9h1V8h2V7H6V5h1z" />
    <path fill="#84f000" d="M11 11h1v1h-1zM12 12h1v1h-1zM11 13h1v1h-1zM10 12h1v1h-1z" />
  </svg>
}

export default function ScuphProof() {
  const dialog = useRef(null)
  const close = () => dialog.current?.close()

  return <>
    <button type="button" className="scuph-proof-btn" aria-haspopup="dialog"
      aria-label="View $SCUPH proof dashboard" title="$SCUPH proof dashboard"
      onClick={() => dialog.current?.showModal()}>
      <CoinIcon /><span>PROOF</span>
    </button>

    <dialog ref={dialog} className="scuph-proof-dialog" aria-labelledby="scuph-proof-title"
      onClick={event => { if (event.target === dialog.current) close() }}>
      <div className="scuph-proof-head">
        <div className="scuph-proof-heading">
          <CoinIcon />
          <div>
            <p className="scuph-proof-eyebrow">✓ VERIFIED TESTNET RECEIPTS</p>
            <h2 id="scuph-proof-title">$SCUPH PROOF</h2>
          </div>
        </div>
        <button type="button" className="scuph-proof-close" aria-label="Close proof dashboard" onClick={close}>✕</button>
      </div>

      <div className="scuph-proof-body">
        <div className="scuph-proof-kpis" aria-label="Proof summary">
          <div className="scuph-proof-kpi">
            <strong>{SCUPH_PROOF.scuphAmountHuman.toLocaleString()}</strong>
            <span>test $SCUPH per exchange</span>
            <small>{SCUPH_PROOF.scuphAmountBaseUnits} base · {SCUPH_PROOF.scuphDecimals} dec</small>
          </div>
          <div className="scuph-proof-kpi">
            <strong>{SCUPH_PROOF.receipts.length}</strong>
            <span>Sepolia mints</span>
            <small>#{SCUPH_PROOF.receipts.map(r => r.pet).join(' · #')}</small>
          </div>
          <div className="scuph-proof-kpi">
            <strong>100%</strong>
            <span>on-chain art</span>
            <small>GIF + Field Log</small>
          </div>
        </div>

        <p className="scuph-proof-flow">DEVNET SOL <b>→</b> 45,000 $SCUPH <b>→</b> SEPOLIA ERC-721</p>

        <h3 className="scuph-proof-section">Verified deliveries</h3>
        <div className="scuph-proof-list">
          {SCUPH_PROOF.receipts.map(receipt => <article key={receipt.id} className="scuph-proof-row">
            <div className="scuph-proof-row-top">
              <span className="scuph-proof-badge">✓ #{receipt.pet}</span>
              <strong>{receipt.title}</strong>
              <span className="scuph-proof-tag">{receipt.amount}</span>
            </div>
            <p className="scuph-proof-to">To <code>{short(receipt.recipient, 8, 6)}</code> · <code>{short(receipt.contract)}</code></p>
            <div className="scuph-proof-links">
              {receipt.paymentSig && <a href={solTx(receipt.paymentSig)} target="_blank" rel="noopener noreferrer">
                SOL payment ↗
              </a>}
              {receipt.solanaSig && <a href={solTx(receipt.solanaSig)} target="_blank" rel="noopener noreferrer">
                {receipt.paymentSig ? 'Settlement' : `Solscan ${short(receipt.solanaSig, 4, 4)}`} ↗
              </a>}
              <a href={ethTx(receipt.sepoliaHash)} target="_blank" rel="noopener noreferrer">
                Etherscan {short(receipt.sepoliaHash, 4, 4)} ↗
              </a>
            </div>
            <p className="scuph-proof-note">{receipt.note}</p>
          </article>)}
        </div>

        <details className="scuph-proof-details">
          <summary>Devnet $SCUPH fixture &amp; token accounts</summary>
          <dl>
            <dt>Fake $SCUPH mint</dt>
            <dd><a href={`https://solscan.io/token/${SCUPH_PROOF.fakeScuphMint}?cluster=devnet`} target="_blank" rel="noopener noreferrer"><code>{SCUPH_PROOF.fakeScuphMint}</code> ↗</a></dd>
            <dt>Source ATA</dt>
            <dd><code>{SCUPH_PROOF.sourceAta}</code></dd>
            <dt>Treasury ATA</dt>
            <dd><code>{SCUPH_PROOF.treasuryAta}</code></dd>
          </dl>
        </details>

        <p className="scuph-proof-foot">Recorded verification: {SCUPH_PROOF.verifiedAt}. Static test receipts, not your current order or live balances. Solana devnet + Ethereum Sepolia only. The checkout server settles the test SPL transfer and submits the sponsored Ethereum mint. Tap a receipt to check it on the block explorer.</p>
      </div>
    </dialog>
  </>
}
