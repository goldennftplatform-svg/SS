import React, { useState } from 'react'
import { COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import PetPortrait from './PetPortrait.jsx'
import './mintFlow.css'

const STEPS = [
  { id: 'connect', label: 'Connect', title: 'Connect your wallet' },
  { id: 'verify', label: 'Verify', title: 'Confirm your companion' },
  { id: 'pay', label: 'Pay', title: 'Pay in $SCUPH or native SOL' },
  { id: 'deliver', label: 'Mint', title: 'Mint ERC-721 on Ethereum' },
]

const SOURCES = [
  { id: 'litecrib', name: 'LITEcrib', detail: 'Desktop wallet', art: 'desktop' },
  { id: 'trixmoji', name: 'TRIXmoji', detail: 'ETH rails', art: 'coin' },
  { id: 'address', name: 'Ethereum address', detail: 'Paste it manually', art: 'wallet' },
]

function SourceArt({ kind }) {
  return <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
    {kind === 'desktop' ? <>
      <path fill="#2a2333" d="M2 3h20v14H2z" />
      <path fill="#8fb3b8" d="M4 5h16v10H4z" />
      <path fill="#33525c" d="M6 8h7v2H6zm0 4h11v1H6z" />
      <path fill="#d9b06b" d="M7 11h3v1H7z" />
      <path fill="#6d5a70" d="M10 17h4v3h-4zM7 20h10v2H7z" />
    </> : kind === 'coin' ? <>
      <path fill="#3a2c47" d="M12 1l9 6v10l-9 6-9-6V7z" />
      <path fill="#e8b95f" d="M12 3l7 5v8l-7 5-7-5V8z" />
      <path fill="#ffe6a8" d="M12 6l4 3v5l-4 3-4-3V9z" />
      <path fill="#a4762a" d="M12 9l2 1.5v3L12 15l-2-1.5v-3z" />
    </> : <>
      <path fill="#2a2333" d="M2 6h20v14H2z" />
      <path fill="#8a5a43" d="M3 7h18v12H3z" />
      <path fill="#d9a06c" d="M3 7h18v3H3z" />
      <path fill="#f4d06f" d="M15 12h6v5h-6z" />
      <path fill="#fff2b8" d="M17 13h2v3h-2z" />
      <path fill="#5d4337" d="M5 11h7v1H5zm0 3h6v1H5z" />
    </>}
  </svg>
}

export default function MintFlowPreview({ pet, currency, setCurrency }) {
  const [step, setStep] = useState(0)
  const [source, setSource] = useState(null)
  const current = STEPS[step]
  const canAdvance = step > 0 || source != null
  const next = () => setStep(value => value === STEPS.length - 1 ? 0 : value + 1)
  const chosen = SOURCES.find(item => item.id === source)
  return <section className="mint-flow" aria-label="Mint flow preview">
    <div className="mint-flow-head">
      <div><div className="eyebrow">STAGE 2 · LOCKED</div><h4>Mint flow preview</h4></div>
      <span className="mint-flow-badge">🔒 Not live</span>
    </div>
    <ol className="mint-steps">
      {STEPS.map((item, index) => <li key={item.id}
        className={index === step ? 'active' : index < step ? 'done' : ''}
        aria-current={index === step ? 'step' : undefined}>
        <span>{index + 1}</span>{item.label}
      </li>)}
    </ol>
    <div className="mint-panel">
      <h5>{current.title}</h5>
      {step === 0 && <>
        <p>Choose where your wallet lives. These are preview options until each integration is confirmed.</p>
        <div className="mint-sources" role="group" aria-label="Wallet source">
          {SOURCES.map(item => <button key={item.id} type="button" aria-pressed={source === item.id}
            className={source === item.id ? 'selected' : ''} onClick={() => setSource(item.id)}>
            <SourceArt kind={item.art} />
            <strong>{item.name}</strong>
            <small>{item.detail}</small>
          </button>)}
        </div>
      </>}
      {step === 1 && <>
        <p>Sign once to link this wallet to your House. The game never holds your keys.</p>
        <dl className="mint-rows">
          <div><dt>House</dt><dd>Your saved House name</dd></div>
          <div><dt>Wallet</dt><dd>{chosen?.name ?? 'Wallet'} · 0x1234…abcd <small>(example)</small></dd></div>
          <div><dt>Network</dt><dd>Ethereum mainnet · planned</dd></div>
          <div><dt>Signature</dt><dd>Preview only · not requested</dd></div>
        </dl>
      </>}
      {step === 2 && <>
        <p>The order service watches Solana for your payment. The browser never confirms it.</p>
        <div role="group" aria-label="Preview payment currency">
          {['SCUPH', 'SOL'].map(value => <button key={value} className="ghost-btn" aria-pressed={currency === value}
            onClick={() => setCurrency(value)}>{value === 'SOL' ? 'Native SOL' : '$SCUPH'}</button>)}
        </div>
        <dl className="mint-rows">
          <div><dt>Pay in</dt><dd>{currency === 'SOL' ? 'Native SOL' : '$SCUPH'} on Solana</dd></div>
          <div><dt>Price per ERC-721</dt><dd>{currency === 'SOL' ? `Exact SOL quote before payment to buy ${COMPANION_PRICE_LABEL}` : COMPANION_PRICE_LABEL}</dd></div>
          <div><dt>Reference</dt><dd>Unique per order</dd></div>
          <div><dt>Delivery gas</dt><dd>Collection gas tank · ETH on Ethereum</dd></div>
        </dl>
      </>}
      {step === 3 && <>
        <p>After the $SCUPH payment is final, the gas wallet submits the authorized ERC-721 mint and sends the token directly to the recipient.</p>
        <div className="mint-delivered">
          <PetPortrait pet={pet} />
          <dl className="mint-rows">
            <div><dt>Companion</dt><dd>{pet.name}</dd></div>
            <div><dt>Token</dt><dd>Assigned at mint</dd></div>
            <div><dt>Recipient</dt><dd>{chosen?.name ?? 'Wallet'} · 0x1234…abcd</dd></div>
            <div><dt>Status</dt><dd>Preview delivered</dd></div>
          </dl>
        </div>
      </>}
    </div>
    <div className="mint-flow-foot">
      <button className="primary-btn" onClick={next} disabled={!canAdvance}>
        {step === STEPS.length - 1 ? 'Restart preview' : 'Preview next step →'}
      </button>
      {step > 0 && <button className="ghost-btn" onClick={() => setStep(0)}>Back to connect</button>}
    </div>
    <p className="pet-small">Preview only: no wallet connects, nothing is signed, and no funds move. LITEcrib and TRIXmoji integration details are still to be confirmed.</p>
  </section>
}
