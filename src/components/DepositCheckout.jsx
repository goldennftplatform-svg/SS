import React, { useEffect, useState } from 'react'
import { COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import { petFor } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import ScuphProof from './ScuphProof.jsx'
import './sepoliaMint.css'

const key = 'scuph.devnet.deposit-order.v1'
const endpoint = import.meta.env.VITE_TEST_CHECKOUT_URL || ''
const intentContract = import.meta.env.VITE_CHECKOUT_INTENT_CONTRACT || ''
const phases = {
  awaiting_sol: 'Waiting for finalized devnet SOL',
  deposited: 'Deposit received · checking settlement',
  sweeping: 'Moving test SOL to the collection treasury',
  settling: 'Confirming the saved 45,000 test $SCUPH transfer on Solana devnet',
  settled: `45,000 test $SCUPH settled on Solana devnet · queued for automated Sepolia mint`,
  submitted: 'Sepolia inscription queued or submitted',
  confirmed: 'Inscription confirmed on Sepolia · delivered to your ETH wallet',
  expired: 'Order expired. Do not send SOL.',
  needs_review: 'Operator review needed. Do not send another payment.',
}
async function api(path, options) {
  const res = await fetch(endpoint.replace(/\/$/, '') + path, { cache: 'no-store', ...options })
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Checkout unavailable')
  return result
}
function walletProvider() {
  const providers = globalThis.ethereum?.providers
  return providers?.find(p => p?.isMetaMask) || providers?.[0] || globalThis.ethereum
}
async function signIntent(request) {
  const provider = walletProvider()
  if (!provider?.request) throw Error('Connect MetaMask or Phantom (Ethereum mode) to authorize this reservation.')
  const accounts = await provider.request({ method: 'eth_requestAccounts' })
  const account = accounts?.[0]
  if (!account || account.toLowerCase() !== request.recipient.toLowerCase()) {
    throw Error('The connected wallet must match the Ethereum recipient.')
  }
  if (!/^0x[0-9a-f]{40}$/i.test(intentContract || '')) {
    throw Error('Checkout authorization is not configured on this site yet.')
  }
  const chainHex = await provider.request({ method: 'eth_chainId' })
  if (BigInt(chainHex) !== 11155111n) {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0xaa36a7' }] })
  }
  const expiresAt = Date.now() + 10 * 60 * 1000
  const typed = {
    types: {
      OrderIntent: [
        { name: 'orderId', type: 'string' }, { name: 'pet', type: 'uint256' },
        { name: 'recipient', type: 'address' }, { name: 'expiresAt', type: 'uint256' },
      ],
    },
    primaryType: 'OrderIntent',
    domain: { name: 'Olympus Checkout', version: '1', chainId: '11155111', verifyingContract: intentContract },
    message: { orderId: request.id, pet: request.pet, recipient: request.recipient, expiresAt },
  }
  const signature = await provider.request({ method: 'eth_signTypedData_v4', params: [account, JSON.stringify(typed)] })
  return { ...request, signature, intentExpires: expiresAt }
}

export default function DepositCheckout({ petId }) {
  const [recipient, setRecipient] = useState('')
  const [order, setOrder] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const pet = petFor(petId)
  useEffect(() => {
    if (!endpoint) return
    let active = true
    async function refresh() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null')
        if (!saved || saved.pet !== petId) return
        const latest = await api('/api/test-orders/' + saved.id)
        if (active) { setOrder(latest); setMessage('') }
        if (['confirmed', 'expired', 'needs_review'].includes(latest.state)) localStorage.removeItem(key)
      } catch { if (active) setMessage('Order status unavailable. Do not pay again; status will refresh.') }
    }
    void refresh()
    const timer = setInterval(refresh, 8000)
    return () => { active = false; clearInterval(timer) }
  }, [petId])
  async function open() {
    setBusy(true)
    setMessage('')
    try {
      const existing = JSON.parse(localStorage.getItem(key) || 'null')
      const request = (existing && existing.pet === petId)
        ? existing
        : { pet: petId, recipient: recipient.trim(), id: crypto.randomUUID() }
      if (!/^0x[0-9a-f]{40}$/i.test(request.recipient)) throw Error('Enter the Ethereum address that should receive the art.')
      const authorized = request.signature ? request : await signIntent(request)
      localStorage.setItem(key, JSON.stringify(authorized))
      const latest = await api('/api/test-orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(authorized) })
      setOrder(latest); setMessage('')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <main className="panel-card mint-studio sepolia-mint" style={{maxWidth:720, margin:'24px auto', padding:24}}>
    <div className="mint-topbar">
      <a className="ghost-btn mint-back" href="./">← Back to SCUPH SAFARI</a>
      <ScuphProof />
    </div>
    <p className="eyebrow">SOLANA DEVNET → ETHEREUM SEPOLIA · 45,000 TEST $SCUPH</p>
    <h1 style={{margin:'6px 0 8px'}}>45,000 test $SCUPH = automated mint</h1>
    <p className="mint-lead">
      One bare devnet SOL deposit settles <strong>{COMPANION_PRICE_LABEL} (test SPL)</strong> on Solana devnet, then the sponsor
      automatically mints <strong>{pet.name} #{String(pet.id).padStart(4,'0')}</strong> as an ERC-721 to your Ethereum wallet.
      Test networks only; no real SOL, $SCUPH, or ETH is used.
    </p>
    <div className="mint-preview-grid">
      <div className="mint-portrait-wrap"><PetPortrait pet={pet} /></div>
      <div className="mint-picker">
        <p className="mint-picker-label">Reserved companion</p>
        <p className="mint-picker-name"><strong>{pet.name}</strong> <span>#{String(pet.id).padStart(4,'0')}</span></p>
        <a className="ghost-btn" href={`?testmint=1&pet=${petId}`}>Free direct mint instead →</a>
      </div>
    </div>

    {!endpoint ? <div className="mint-no-wallet" role="note">
      <strong>The 45,000 test $SCUPH checkout service isn’t connected to this site yet.</strong>
      <p style={{margin:'6px 0 10px'}}>No devnet deposit address is being issued. You can still claim with the free direct one-tap Sepolia mint.</p>
      <a className="primary-btn" href={`?testmint=1&pet=${petId}`}>Use free direct mint →</a>
    </div> : !order ? <div className="mint-cta-bar" style={{display:'grid', gap:12}}>
      <label style={{display:'grid', gap:6}}>Ethereum recipient for automated delivery (0x address)
        <input style={{width:'100%'}} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="0x..." autoComplete="off" />
      </label>
      <button className="primary-btn mint-primary" disabled={busy} onClick={open}>
        {busy ? 'Authorizing...' : 'Hookup wallet & get devnet deposit address'}
      </button>
      <small style={{opacity:.8}}>MetaMask or Phantom (Ethereum mode) signs a free Sepolia reservation; no gas, no ETH spent.</small>
    </div> : <div className="mint-cta-bar" style={{display:'grid', gap:10}}>
      <p style={{margin:0}}>Companion #{order.pet} → <code style={{fontSize:12}}>{order.recipient}</code></p>
      <strong role="status">{phases[order.state] || order.state}</strong>
      {order.state === 'awaiting_sol' && Date.now() < order.expires && <div style={{display:'grid', gap:8}}>
        <p style={{margin:0}}>Send exactly <b>{order.lamports / 1e9} SOL on Solana devnet only</b> (from Phantom/Solflare) before {new Date(order.expires).toLocaleTimeString()}.</p>
        <code style={{fontSize:12, wordBreak:'break-all'}}>{order.deposit}</code>
        <button className="ghost-btn" onClick={()=>navigator.clipboard.writeText(order.deposit).then(()=>setMessage('Address copied.'),()=>setMessage('Select and copy the address above.'))}>Copy deposit address</button>
        <p className="small" style={{margin:0}}><strong>Do NOT send SOL to an 0x address. Do NOT send ETH here.</strong></p>
      </div>}
      {order.hash && <a href={`https://sepolia.etherscan.io/tx/${order.hash}`} target="_blank" rel="noreferrer">View Sepolia transaction ↗</a>}
      {['confirmed','expired'].includes(order.state) && <button className="ghost-btn" onClick={()=>{localStorage.removeItem(key);setOrder(null);setMessage('')}}>New order</button>}
    </div>}
    <p role="status" className="mint-status">{message}</p>
    <p className="mint-footnote">Test networks only. Bare devnet SOL deposit → 45,000 fake $SCUPH settled on Solana devnet → sponsored Sepolia ERC-721 delivery to your ETH wallet.</p>
  </main>
}
