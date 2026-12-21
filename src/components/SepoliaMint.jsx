import React, { useEffect, useRef, useState } from 'react'
// TRIXmoji / DOSWAPZ: trix-hunt/testnet/wallet.js (Sepolia switch/add and account approval).
import '../game/trixSepoliaWallet.js'
import { checkWallet, inscriptionTag, ether, prepareInscription, receiptKey } from '../game/testInscription.js'
import { petFor, SUPPLY } from '../data/petCollection.js'
import { COMPANION_PRICE, COMPANION_PRICE_LABEL } from '../data/mintPrice.js'
import { settleTestOrder } from '../game/testSettlement.js'
import PetPortrait from './PetPortrait.jsx'
import DepositCheckout from './DepositCheckout.jsx'

const validHash = value => /^0x[0-9a-f]{64}$/i.test(value ?? '')
const records = () => JSON.parse(localStorage.getItem(receiptKey) || '{}')
function save(tag, row) {
  const rows = records()
  if (row) rows[tag] = row
  else delete rows[tag]
  localStorage.setItem(receiptKey, JSON.stringify(rows))
}

function walletKind(provider) {
  if (!provider) return ''
  const isPhantom = Boolean(provider.isPhantom)
  const isMetaMask = Boolean(provider.isMetaMask) && !isPhantom
  if (isPhantom) return 'Phantom (Ethereum mode)'
  if (isMetaMask) return 'MetaMask'
  if (provider.isCoinbaseWallet) return 'Coinbase Wallet'
  if (provider.isRabby) return 'Rabby'
  return 'Ethereum wallet'
}

export default function SepoliaMint() {
  const initial = Number(new URLSearchParams(location.search).get('pet')) || 1
  const [number, setNumber] = useState(String(Math.max(1, Math.min(SUPPLY, Math.trunc(initial)))))
  const [options, setOptions] = useState([])
  const [chosen, choose] = useState('')
  const [account, setAccount] = useState('')
  const [recipient, setRecipient] = useState('')
  const [currency, setCurrency] = useState('SCUPH')
  const [plan, setPlan] = useState(null)
  const [row, setRow] = useState(null)
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)
  const art = useRef(null)
  const tokenId = Number(number)
  const validId = Number.isInteger(tokenId) && tokenId >= 1 && tokenId <= SUPPLY
  const pet = petFor(validId ? tokenId : 1)
  const selected = options.find(entry => entry.id === chosen) ?? options[0]
  const provider = selected?.provider

  useEffect(() => {
    function add(id, name, wallet) {
      if (!wallet?.request) return
      setOptions(all => all.some(item => item.provider === wallet) ? all : [...all, { id, name, provider: wallet }])
    }
    const announce = ({ detail }) => { if (detail?.info) add(detail.info.uuid, detail.info.name, detail.provider) }
    window.addEventListener('eip6963:announceProvider', announce)
    window.dispatchEvent(new Event('eip6963:requestProvider'))
    for (const [index, wallet] of (window.ethereum?.providers ?? [window.ethereum]).entries()) {
      const name = walletKind(wallet)
      add(`extension-${index}`, name === 'Ethereum wallet' ? `Browser wallet ${index + 1}` : name, wallet)
    }
    return () => window.removeEventListener('eip6963:announceProvider', announce)
  }, [])

  useEffect(() => {
    function reset() { setAccount(''); setPlan(null); report('Wallet changed. Reconnect on Sepolia.') }
    for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.on?.(event, reset)
    return () => {
      for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.removeListener?.(event, reset)
    }
  }, [provider])

  async function run(action) {
    setBusy(true)
    report('')
    try { await action() } catch (error) { report(error.message || String(error)) }
    finally { setBusy(false) }
  }

  async function connect() {
    if (!provider) throw Error('Enable an Ethereum wallet extension or open this page in the MetaMask browser. Sepolia gas requires test ETH.')
    const address = await globalThis.TrixSepoliaWallet.connect(provider, undefined, report)
    setAccount(address); setRecipient(address); setPlan(null); setRow(null)
    report('Connected on Sepolia. Your connected wallet pays test gas.')
  }

  async function review() {
    setPlan(null); setRow(null); report('')
    const settlement = settleTestOrder(currency, [{ kind: currency === 'SOL' ? 'swap-output' : 'transfer',
      currency: 'SCUPH', amount: COMPANION_PRICE }])
    const existing = records()[inscriptionTag(pet.id, account, recipient.trim())]
    if (existing) {
      setRow(existing)
      report(existing.hash ? 'This inscription was submitted. Check the receipt below.' : 'A wallet request was started. Check wallet activity before retrying.')
      return
    }
    const next = await prepareInscription({ provider, from: account, to: recipient.trim(), pet, portrait: art.current.querySelector('svg') })
    setPlan({ ...next, settlement })
    report('Review the recipient and gas allowance, then approve the transaction in your wallet.')
  }

  async function mint() {
    await navigator.locks.request(receiptKey, async () => {
      const existing = records()[plan.tag]
      if (existing) { setRow(existing); setPlan(null); throw Error('This inscription already has a wallet request.') }
      await checkWallet(provider, plan.tx.from)
      if (Date.now() >= plan.expires) { setPlan(null); throw Error('Gas quote expired. Review again.') }
      const entry = { tag: plan.tag, from: plan.tx.from, to: plan.tx.to, data: plan.tx.data, hash: '' }
      save(plan.tag, entry)
      let hash
      try { hash = await provider.request({ method: 'eth_sendTransaction', params: [plan.tx] }) }
      catch (error) {
        if (Number(error.code) === 4001) save(plan.tag, null)
        else setRow(entry)
        setPlan(null)
        throw error
      }
      setPlan(null)
      if (!validHash(hash)) { setRow(entry); throw Error('No hash returned. Check wallet activity.') }
      entry.hash = hash
      setRow(entry); save(entry.tag, entry)
      report('Submitted to Sepolia. Check the receipt, then view the Ethscriptions index.')
    })
  }

  async function checkReceipt() {
    await checkWallet(provider, row.from)
    const hash = row.hash || document.getElementById('recovery-hash').value.trim()
    if (!validHash(hash)) throw Error('Enter the transaction hash from your wallet activity.')
    const [tx, receipt] = await Promise.all(['eth_getTransactionByHash', 'eth_getTransactionReceipt'].map(method =>
      provider.request({ method, params: [hash] })))
    if (!tx || !receipt) throw Error('Pending or not found on Sepolia. Do not resubmit.')
    if (tx.from?.toLowerCase() !== row.from.toLowerCase() || tx.to?.toLowerCase() !== row.to.toLowerCase() ||
        tx.input?.toLowerCase() !== row.data || BigInt(tx.value) !== 0n) throw Error('Transaction does not match this inscription.')
    if (receipt.status === '0x0') {
      save(row.tag, null); setRow(null); throw Error('Transaction reverted. Review again to retry.')
    }
    if (receipt.status !== '0x1') throw Error('No confirmed receipt yet.')
    setRow({ ...row, hash }); save(row.tag, { ...row, hash })
    report('Confirmed on Sepolia. Open the Ethscriptions index to verify that the portrait was recognized.')
  }

  return <main className="panel-card" style={{maxWidth:660, margin:'24px auto', padding:20, overflowWrap:'anywhere'}}>
    <a href="./">← Back to SCŪPH SAFARI</a>
    <p className="eyebrow">OLYMPUS COMPANIONS · ETHEREUM SEPOLIA</p>
    <h1>Test mint</h1>
    <p>Preview a companion and test on Ethereum Sepolia. No mainnet payments. The $SCUPH purchase is simulated.</p>
    <div ref={art} style={{width:150}}><PetPortrait pet={pet}/></div>
    <p><strong>{pet.name}</strong> · {pet.breed.name}</p>
    <label>Companion # <input disabled={busy} type="number" min="1" max={SUPPLY} value={number} onChange={e=>{setNumber(e.target.value);setPlan(null);setRow(null);report('')}}/></label>
    <DepositCheckout petId={tokenId}/>
    <h2>Test a portrait on Ethereum Sepolia</h2>
    <p><strong>SOL in Phantom and Sepolia test ETH in MetaMask?</strong> Choose MetaMask below. This test uses only Sepolia test ETH. Leave your SOL in Phantom.</p>
    <p>The portrait inscription does not mint an ERC-721 or grant ownership.</p>
    <fieldset disabled={busy} style={{display:'grid', gap:12}}>
      <label>Simulated checkout <select value={currency} onChange={e=>{setCurrency(e.target.value);setPlan(null);setRow(null);report('')}}>
        <option value="SCUPH">{COMPANION_PRICE_LABEL} directly</option>
        <option value="SOL">Buy {COMPANION_PRICE_LABEL} with SOL</option>
      </select></label>
      {options.length > 1 && <label>Ethereum wallet for Sepolia gas <select value={chosen || options[0].id} onChange={e=>{choose(e.target.value);setAccount('');setRecipient('');setPlan(null);setRow(null);report('')}}>
        {options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      {(provider?.isPhantom || /phantom/i.test(selected?.name)) && <p role="note"><strong>Phantom selected.</strong> This connects your Phantom Ethereum address (0x…). Your Solana account stays separate.</p>}
      <button className="primary-btn" onClick={()=>run(connect)}>Connect Ethereum gas wallet (Sepolia)</button>
      {account && <><small>Connected Ethereum wallet (Sepolia gas / 0x address): {account}</small>
        <label>Ethereum recipient (0x address that receives the art) <input style={{width:'100%'}} placeholder="0x... Ethereum address only" value={recipient} onChange={e=>{setRecipient(e.target.value);setPlan(null);setRow(null);report('')}}/></label>
        <button className="ghost-btn" disabled={!validId} onClick={()=>run(review)}>Review gas &amp; recipient</button></>}
      {plan && <div><p>Simulated settlement: {plan.settlement.inputCurrency === 'SOL' ? 'SOL → ' : ''}{COMPANION_PRICE_LABEL} credited to treasury.</p>
        <p>#{pet.id} → {plan.tx.to}<br/>Gas tank: {ether(plan.balance)} Sepolia ETH<br/>Requested gas allowance: {ether(plan.maxCost)} Sepolia ETH</p>
        <button className="primary-btn" onClick={()=>run(mint)}>Inscribe test portrait</button></div>}
      {row && <div>{validHash(row.hash) ? <p><a href={`https://sepolia.etherscan.io/tx/${row.hash}`}>View transaction</a> · <a href={`https://sepolia.ethscriptions.com/ethscriptions/${row.hash}`}>View Ethscription</a></p>
        : <label>Recover wallet transaction hash <input id="recovery-hash"/></label>}
        <button className="ghost-btn" disabled={!account} onClick={()=>run(checkReceipt)}>Check receipt</button></div>}
    </fieldset>
    <p role="status">{message}</p>
    {message.startsWith('Confirmed on Sepolia.') && row && <div style={{border:'2px solid #76e8bc',padding:14,background:'#162a31',color:'#baffdd'}}>
      <strong>✓ SEPOLIA · PORTRAIT CONFIRMED</strong>
      <p>{pet.name} #{String(tokenId).padStart(4,'0')} · Test inscription only. ERC-721 ownership is separate.</p>
    </div>}
  </main>
}
