import React, { useEffect, useState } from 'react'

const key = 'scuph.devnet.deposit-order.v1'
const endpoint = import.meta.env.VITE_TEST_CHECKOUT_URL
const intentContract = import.meta.env.VITE_CHECKOUT_INTENT_CONTRACT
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
async function signIntent(request) {
  const provider = globalThis.ethereum
  if (!provider?.request) throw Error('Connect the Ethereum recipient wallet to authorize this reservation.')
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
    throw Error('Switch the recipient wallet to Ethereum Sepolia before authorizing checkout.')
  }
  const expiresAt = Date.now() + 10 * 60 * 1000
  const typed = {
    types: { EIP712Domain: [
      { name: 'name', type: 'string' }, { name: 'version', type: 'string' },
      { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' },
    ], OrderIntent: [
      { name: 'orderId', type: 'string' }, { name: 'pet', type: 'uint256' },
      { name: 'recipient', type: 'address' }, { name: 'expiresAt', type: 'uint256' },
    ] },
    primaryType: 'OrderIntent',
    domain: { name: 'Olympus Checkout', version: '1', chainId: BigInt(chainHex).toString(), verifyingContract: intentContract },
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
       const authorized = request.signature ? request : await signIntent(request)
       localStorage.setItem(key, JSON.stringify(authorized))
       const latest = await api('', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(authorized) })
      setOrder(latest); setMessage('')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <section className="mint-panel" aria-label="Sponsored deposit checkout">
    <h2>Optional SOL deposit · Solana devnet</h2>
    <p>Use Phantom’s Solana account only for a devnet SOL deposit. The sponsor pays Ethereum gas. Never send SOL to the Ethereum recipient.</p>
    {!endpoint ? <p>The deposit service isn’t connected to this site yet. No deposit address is being issued. You can still test the inscription below.</p>
      : !order ? <><label>Ethereum recipient for delivery (0x address) <input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="0x... Ethereum address"/></label>
        <button className="primary-btn" disabled={busy} onClick={open}>Get devnet SOL deposit address</button></>
      : <><p>Companion #{order.pet} → {order.recipient}</p><strong>{phases[order.state]}</strong>
        {order.state === 'awaiting_sol' && Date.now() < order.expires && <div>
          <p>Send exactly <b>{order.lamports / 1e9} SOL on Solana devnet only</b> (from Phantom/Solflare Solana wallet) before {new Date(order.expires).toLocaleTimeString()}. <strong>Do NOT send SOL to an 0x address. Do NOT send ETH here.</strong></p>
          <code>{order.deposit}</code> <button onClick={()=>navigator.clipboard.writeText(order.deposit).then(()=>setMessage('Address copied.'),()=>setMessage('Select and copy the address above.'))}>Copy address</button>
        </div>}
        {order.hash && <a href={`https://sepolia.etherscan.io/tx/${order.hash}`}> View Sepolia transaction</a>}
        {order.state === 'confirmed' && <a href={`https://sepolia.ethscriptions.com/ethscriptions/${order.hash}`}> · Check indexed art</a>}
        {['confirmed','expired'].includes(order.state) && <button onClick={()=>{localStorage.removeItem(key);setOrder(null);setMessage('')}}>New order</button>}
      </>}
    <p role="status">{message}</p>
  </section>
}
