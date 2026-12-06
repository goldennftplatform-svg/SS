import React, { useEffect, useState } from 'react'

const key = 'scuph.devnet.deposit-order.v1'
const endpoint = import.meta.env.VITE_TEST_CHECKOUT_URL
const phases = {
  awaiting_sol: 'Waiting for finalized devnet SOL',
  deposited: 'Deposit received',
  sweeping: 'Moving test SOL to the collection treasury',
  settled: '45,000 test $SCUPH credited (simulated). Queued for sponsored delivery.',
  submitted: 'Sepolia inscription queued or submitted',
  confirmed: 'Inscription transaction confirmed on Sepolia',
  expired: 'Order expired. Do not send SOL.',
  needs_review: 'Operator review needed. Do not send another payment.',
}
async function api(path, options) {
  const res = await fetch(endpoint.replace(/\/$/, '') + path, { cache: 'no-store', ...options })
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Checkout unavailable')
  return result
}
export default function DepositCheckout({ petId }) {
  const [recipient, setRecipient] = useState('')
  const [order, setOrder] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!endpoint) return
    let active = true
    async function refresh() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null')
        if (!saved) return
        const latest = await api('/' + saved.id)
        if (active) { setOrder(latest); setMessage('') }
      } catch { if (active) setMessage('Order status unavailable. Do not pay again; status will refresh.') }
    }
    void refresh()
    const timer = setInterval(refresh, 12000)
    return () => { active = false; clearInterval(timer) }
  }, [])
  async function open() {
    setBusy(true)
    try {
      const existing = JSON.parse(localStorage.getItem(key) || 'null')
      const request = existing ?? { pet: petId, recipient: recipient.trim(), id: crypto.randomUUID() }
      if (!/^0x[0-9a-f]{40}$/i.test(request.recipient)) throw Error('Enter the Ethereum address that should receive the art.')
      localStorage.setItem(key, JSON.stringify(request))
      const latest = await api('', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) })
      setOrder(latest); setMessage('')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <section className="mint-panel" aria-label="Sponsored deposit checkout">
    <h2>Deposit SOL · backend pays gas</h2>
    <p>One devnet SOL transfer. No memo, swap screen, or ETH required from the buyer.</p>
    {!endpoint ? <p>The deposit service isn’t connected to this site yet. No deposit address is being issued. You can still test the inscription below.</p>
      : !order ? <><label>Ethereum recipient <input value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
        <button className="primary-btn" disabled={busy} onClick={open}>Get devnet deposit address</button></>
      : <><p>Companion #{order.pet} → {order.recipient}</p><strong>{phases[order.state]}</strong>
        {order.state === 'awaiting_sol' && Date.now() < order.expires && <div>
          <p>Send exactly <b>{order.lamports / 1e9} SOL on Solana devnet only</b> before {new Date(order.expires).toLocaleTimeString()}.</p>
          <code>{order.deposit}</code> <button onClick={()=>navigator.clipboard.writeText(order.deposit).then(()=>setMessage('Address copied.'),()=>setMessage('Select and copy the address above.'))}>Copy address</button>
        </div>}
        {order.hash && <a href={`https://sepolia.etherscan.io/tx/${order.hash}`}> View Sepolia transaction</a>}
        {order.state === 'confirmed' && <a href={`https://sepolia.ethscriptions.com/ethscriptions/${order.hash}`}> · Check indexed art</a>}
        {['confirmed','expired'].includes(order.state) && <button onClick={()=>{localStorage.removeItem(key);setOrder(null);setMessage('')}}>New order</button>}
      </>}
    <p role="status">{message}</p>
  </section>
}
