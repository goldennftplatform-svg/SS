import React, { useEffect, useState } from 'react'
import { COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import { petFor } from '../data/petCollection.js'
import CompanionReveal from './CompanionReveal.jsx'
import { linkedCompanion, pinCompanion } from '../game/companionShuffle.js'
import ScuphProof from './ScuphProof.jsx'
import { solanaCheckoutMessage } from '../game/solanaCheckoutIntent.js'
import './sepoliaMint.css'

const oldKey = 'scuph.devnet.deposit-order.v1'
const endpoint = import.meta.env.VITE_TEST_CHECKOUT_URL || ''
const intentContract = import.meta.env.VITE_CHECKOUT_INTENT_CONTRACT || ''
const configured = /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:|\/|$))/.test(endpoint) &&
  /^0x[0-9a-f]{40}$/i.test(intentContract)
const phases = {
  awaiting_sol: 'Waiting for finalized devnet SOL',
  deposited: 'Deposit received · checking settlement',
  sweeping: 'Moving test SOL to the collection treasury',
  settling: 'Confirming the saved 45,000 test $SCUPH transfer on Solana devnet',
  settled: `45,000 test $SCUPH settled on Solana devnet · queued for automated Sepolia mint`,
  submitted: 'Sponsored Ethereum delivery submitted',
  confirmed: 'ERC-721 delivered to your Ethereum address on Sepolia',
  expired: 'Order expired. Do not send SOL.',
  needs_review: 'Operator review needed. Do not send another payment.',
}
async function api(path, options) {
  const res = await fetch(endpoint.replace(/\/$/, '') + path, { cache: 'no-store', signal: AbortSignal.timeout(30000), ...options })
  const result = await res.json()
  if (!res.ok) throw Object.assign(Error(result.error || 'Checkout unavailable'), { status: res.status })
  return result
}
const post = (path, data) => api(path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
})
function checkOrder(order, expected) {
  if (order.id !== expected.id || order.pet !== expected.pet || order.payer !== expected.payer ||
      order.recipient.toLowerCase() !== expected.recipient.toLowerCase() ||
      order.solanaNetwork !== 'devnet' || order.ethereumNetwork !== 'sepolia' ||
      !Number.isSafeInteger(order.lamports) || order.lamports <= 0 ||
      (expected.deposit && (order.deposit !== expected.deposit || order.lamports !== expected.lamports ||
        order.expires !== expected.expires))) throw Error('Order details changed. Do not send SOL.')
  return order
}
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
function walletProvider() {
  return globalThis.phantom?.solana || (globalThis.solana?.isPhantom ? globalThis.solana : null)
}
async function signIntent(request) {
  const provider = walletProvider()
  if (!provider?.connect || !provider?.signMessage) throw Error('Open this page in Phantom’s browser or install Phantom. This checkout uses the Solana wallet.')
  const connection = await provider.connect()
  const payer = (connection.publicKey || provider.publicKey)?.toString()
  if (!payer) throw Error('Phantom did not return a Solana address.')
  const authorized = { ...request, payer, intentExpires: Date.now() + 10 * 60 * 1000 }
  const signed = await provider.signMessage(new TextEncoder().encode(solanaCheckoutMessage(authorized, intentContract)), 'utf8')
  const signature = '0x' + hex(signed.signature)
  return { ...authorized, signature }
}

function initialCompanion() {
  const linked = linkedCompanion()
  if (linked || !configured) return linked
  // Before shuffle, unnumbered links always opened #1. Preserve recovery.
  try {
    const saved = JSON.parse(localStorage.getItem(`${oldKey}:1`) || localStorage.getItem(oldKey) || 'null')
    if (saved?.pet === 1 && saved.id) return 1
  } catch { return 1 }
  return null
}

async function drawAvailable(excluded) {
  const { pet } = await post('/api/test-companions/draw', { excluded })
  return pet
}

export default function DepositCheckout() {
  const [petId, setPetId] = useState(initialCompanion)
  const [drawing, setDrawing] = useState(false)
  const key = `${oldKey}:${petId}`
  const [recipient, setRecipient] = useState('')
  const [order, setOrder] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(configured && Boolean(petId))
  const [statusUnavailable, setStatusUnavailable] = useState(false)
  const pet = petId ? petFor(petId) : null
  const complete = ['confirmed', 'expired', 'needs_review'].includes(order?.state)
  const delivered = order?.state === 'confirmed'
  const locked = busy || checking || statusUnavailable || Boolean(order && !delivered && order.state !== 'expired')
  function pick(id) {
    pinCompanion(id)
    if (delivered) setRecipient(order.recipient)
    setOrder(null)
    setMessage('')
    setStatusUnavailable(false)
    setChecking(configured)
    setPetId(id)
  }
  useEffect(() => {
    if (!configured || !petId || busy || complete) return
    let active = true
    let timer
    async function refresh() {
      try {
        const legacy = JSON.parse(localStorage.getItem(oldKey) || 'null')
        if (legacy?.pet === petId && !localStorage.getItem(key)) {
          localStorage.setItem(key, JSON.stringify(legacy))
          localStorage.removeItem(oldKey)
        }
        const saved = JSON.parse(localStorage.getItem(key) || 'null')
        if (!saved || saved.pet !== petId) return
        const latest = checkOrder(await api('/api/test-orders/' + saved.id), saved)
        if (!active) return
        setStatusUnavailable(false)
        setOrder(latest)
        setMessage(current => current.startsWith('Order status unavailable') || latest.paymentSig ? '' : current)
      } catch {
        if (active) {
          setStatusUnavailable(true)
          setMessage('Order status unavailable. Do not pay again; status will refresh.')
        }
      } finally {
        if (active) setChecking(false)
      }
      if (active) timer = setTimeout(refresh, 8000)
    }
    void refresh()
    return () => { active = false; clearTimeout(timer) }
  }, [petId, key, busy, complete])
  async function open() {
    if (drawing || checking || busy || !petId) return
    setBusy(true)
    setMessage('')
    try {
      const existing = JSON.parse(localStorage.getItem(key) || 'null')
      if (existing?.deposit) {
        setOrder(checkOrder(await api('/api/test-orders/' + existing.id), existing))
        setStatusUnavailable(false)
        return
      }
      const request = (existing && existing.pet === petId)
        ? existing
        : { pet: petId, recipient: recipient.trim(), id: crypto.randomUUID() }
      if (!/^0x[0-9a-f]{40}$/i.test(request.recipient)) throw Error('Enter the Ethereum address that should receive the art.')
      const authorized = request.payer && request.signature && request.intentExpires > Date.now() + 30000
        ? request : await signIntent(request)
      localStorage.setItem(key, JSON.stringify(authorized))
      const latest = checkOrder(await post('/api/test-orders', authorized), authorized)
      localStorage.setItem(key, JSON.stringify(latest))
      setStatusUnavailable(false)
      setOrder(latest); setMessage('')
    } catch (error) {
      if (error.status === 409) localStorage.removeItem(key)
      setMessage(error.message)
    }
    finally { setBusy(false) }
  }
  async function pay() {
    if (drawing || busy || statusUnavailable || order.paymentSig || order.state !== 'awaiting_sol') return
    setBusy(true)
    setMessage('')
    try {
      const provider = walletProvider()
      if (!provider?.signTransaction) throw Error('Open this page in Phantom and select Solana devnet.')
      const wallet = await provider.connect()
      if ((wallet.publicKey || provider.publicKey)?.toString() !== order.payer) {
        throw Error('Select the Phantom account that signed this reservation.')
      }
      const { phantomTransfer } = await import('../../mint/phantomTransfer.mjs')
      const path = `/api/test-orders/${order.id}/payment`
      const offer = await post(path, { action: 'prepare' })
      const latest = checkOrder(offer.order, order)
      setOrder(latest)
      if (latest.paymentSig || latest.state !== 'awaiting_sol') return
      const tx = phantomTransfer(order, offer.blockhash)
      const signed = await provider.signTransaction(tx)
      if (signed.signature?.length !== 64) throw Error('Phantom did not return a signed payment.')
      const approval = { action: 'approve', blockhash: offer.blockhash, signature: hex(signed.signature) }
      // A lost response may mean SQLite already committed the payment. Retry
      // the same signature once. Never request a second wallet approval here.
      const accepted = await post(path, approval).catch(error => {
        if (error.status) throw error
        return post(path, approval)
      })
      setOrder(checkOrder(accepted.order, order))
    } catch (error) {
      setMessage(error.code === 4001 ? 'Payment cancelled in Phantom.' : error.message)
    } finally { setBusy(false) }
  }
  return <main className="panel-card mint-studio sepolia-mint">
    <div className="mint-topbar">
      <a className="ghost-btn mint-back" href="./">← SCŪPH SAFARI</a>
      <ScuphProof />
    </div>
    <p className="eyebrow">Solana devnet → Ethereum Sepolia</p>
    <h1>Companion shuffle</h1>
    <p className="mint-lead">{!configured ? 'See who turns up in the tall grass. Explore all 2,222 companions for free.' :
      delivered ? 'Your companion is on-chain. Open its card below or reveal another.' :
      order ? 'This order is for one companion. The sponsor handles Ethereum gas.' :
      'Shuffle for free. When you find a favorite, reserve it with Phantom.'}</p>
    <CompanionReveal pet={pet} pick={configured ? drawAvailable : undefined} onPick={pick}
      setDrawing={setDrawing} auto={!petId} disabled={locked} delivered={delivered} preview={!configured} />

    {!configured ? <div className="mint-no-wallet" role="note">
      <strong>The 45,000 test $SCUPH checkout service isn’t connected to this site yet.</strong>
      <p>These are collection previews. No orders or payments are open.</p>
      <button className="primary-btn" disabled>Phantom checkout · not connected yet</button>
    </div> : !pet ? null : !order ? <div className="mint-cta-bar" style={{display:'grid', gap:12}}>
      <label style={{display:'grid', gap:6}}>Ethereum recipient for automated delivery (0x address)
        <input style={{width:'100%'}} disabled={busy || checking || drawing} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="0x..." autoComplete="off" />
      </label>
      <button className="primary-btn mint-primary" disabled={busy || checking || drawing} onClick={open}>
        {drawing ? 'Revealing…' : checking ? 'Checking orders…' : busy ? 'Authorizing in Phantom…' : statusUnavailable ? 'Recover reservation' : 'Connect Phantom · reserve companion'}
      </button>
      <small>Sign a free reservation for {pet.name} #{petId}, then approve one devnet SOL payment for 45,000 test $SCUPH. Sepolia gas is sponsored.</small>
      <a href={`https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`}>Open in Phantom mobile ↗</a>
    </div> : <div className="mint-cta-bar" style={{display:'grid', gap:10}}>
      <p style={{margin:0}}>Companion #{order.pet} → <code style={{fontSize:12, overflowWrap:'anywhere'}}>{order.recipient}</code></p>
      <strong role="status">{order.state === 'awaiting_sol' && !order.paymentSig && order.phantomOnly
        ? 'Reserved · review your payment' : phases[order.state] || order.state}</strong>
      {order.state === 'awaiting_sol' && !order.paymentSig && order.phantomOnly && <div style={{display:'grid', gap:8}}>
        {Date.now() + 90000 < order.expires ? <>
          <p style={{margin:0}}>Solana devnet only · {order.lamports / 1e9} SOL plus the network fee. Check the recipient above before approving.</p>
          <button className="primary-btn mint-primary" disabled={busy || statusUnavailable} onClick={pay}>
            {busy ? 'Waiting for Phantom…' : `Pay ${order.lamports / 1e9} devnet SOL in Phantom`}
          </button>
        </> : <p>Payment window closed. Wait for the final order status.</p>}
      </div>}
      {(order.paymentSig || order.payment) && <a href={`https://solscan.io/tx/${order.paymentSig || order.payment}?cluster=devnet`} target="_blank" rel="noreferrer">View devnet SOL payment ↗</a>}
      {order.scuphSig && <a href={`https://solscan.io/tx/${order.scuphSig}?cluster=devnet`} target="_blank" rel="noreferrer">View test $SCUPH settlement ↗</a>}
      {order.hash && <a href={`https://sepolia.etherscan.io/tx/${order.hash}`} target="_blank" rel="noreferrer">View Sepolia transaction ↗</a>}
      {order.state === 'needs_review' && <small>Order reference: {order.id}</small>}
      {order.state === 'expired' && <button className="ghost-btn" disabled={drawing} onClick={()=>{localStorage.removeItem(key);setOrder(null);setMessage('')}}>New order</button>}
    </div>}
    {message && <p role="status" className="mint-status">{message}</p>}
    <p className="mint-footnote">Test networks only · Devnet SOL → {COMPANION_PRICE_LABEL} (test SPL) → sponsored Sepolia ERC-721. Never transfer funds manually.</p>
  </main>
}
