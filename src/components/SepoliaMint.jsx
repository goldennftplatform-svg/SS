import React, { useEffect, useRef, useState } from 'react'
// TRIXmoji / DOSWAPZ: trix-hunt/testnet/wallet.js (Sepolia switch/add and account approval).
import '../game/trixSepoliaWallet.js'
import { checkWallet, inscriptionTag, ether, prepareInscription, receiptKey } from '../game/testInscription.js'
import { petFor, SUPPLY } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'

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
    if (!provider) throw Error('Open this page with an Ethereum wallet (MetaMask recommended). This test uses Sepolia test ETH for gas only.')
    const address = await globalThis.TrixSepoliaWallet.connect(provider, undefined, report)
    setAccount(address); setRecipient(address); setPlan(null); setRow(null)
    report('Wallet connected on Sepolia.')
  }

  async function review() {
    setPlan(null); setRow(null); report('')
    const existing = records()[inscriptionTag(pet.id, account, recipient.trim())]
    if (existing) {
      setRow(existing)
      report(existing.hash ? 'This inscription was already submitted. Check the receipt below.' : 'A wallet request was started. Check wallet activity before retrying.')
      return
    }
    const next = await prepareInscription({ provider, from: account, to: recipient.trim(), pet, portrait: art.current.querySelector('svg') })
    setPlan(next)
    report('Review the details, then confirm in your wallet.')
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
      if (!validHash(hash)) { setRow(entry); throw Error('No transaction hash returned. Check wallet activity.') }
      entry.hash = hash
      setRow(entry); save(entry.tag, entry)
      report('Submitted to Sepolia. Check the receipt below.')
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
    report('Confirmed on Sepolia.')
  }

  const step = !account ? 1 : !plan && !row?.hash ? 2 : row?.hash ? 4 : 3

  return <main className="panel-card mint-studio" style={{maxWidth:720, margin:'24px auto', padding:24, overflowWrap:'anywhere'}}>
    <a className="ghost-btn" href="./" style={{display:'inline-block', marginBottom:16}}>Back to SCŪPH SAFARI</a>
    <p className="eyebrow">Olympus Companions · Sepolia Test</p>
    <h1 style={{margin:'6px 0 8px'}}>Companion Portrait Inscription</h1>
    <p style={{maxWidth:560, opacity:.86, marginTop:0}}>
      Preview a companion portrait and inscribe a test record on Ethereum Sepolia. No real tokens, no mainnet ETH, and no purchase required.
      Permanent collection home: <strong>Ethereum mainnet</strong> (announced at launch).
    </p>

    <div style={{display:'grid', gridTemplateColumns:'minmax(140px,180px) 1fr', gap:20, alignItems:'start', margin:'20px 0'}}>
      <div ref={art} style={{width:'100%', maxWidth:180}}><PetPortrait pet={pet}/></div>
      <div>
        <p style={{margin:'0 0 4px', fontSize:12, opacity:.7, letterSpacing:'.08em', textTransform:'uppercase'}}>Selected companion</p>
        <p style={{margin:0, fontSize:22}}><strong>{pet.name}</strong> <span style={{opacity:.75}}>#{String(pet.id).padStart(4,'0')}</span></p>
        <p style={{margin:'4px 0 14px', opacity:.8}}>{pet.breed.name}</p>
        <label style={{display:'grid', gap:6, maxWidth:220}}>
          <span>Companion number</span>
          <input disabled={busy} type="number" min="1" max={SUPPLY} value={number} onChange={e=>{setNumber(e.target.value);setPlan(null);setRow(null);report('')}}/>
        </label>
      </div>
    </div>

    <div style={{display:'grid', gap:10, margin:'18px 0 6px'}}>
      {['Connect wallet', 'Review inscription', 'Confirm in wallet', 'Receipt'].map((label, i) => (
        <div key={label} style={{display:'flex', alignItems:'center', gap:10, opacity: step === i + 1 ? 1 : .55}}>
          <span style={{width:24,height:24,borderRadius:999,display:'inline-grid',placeItems:'center',fontSize:12,border:'1px solid currentColor',background: step > i + 1 ? 'currentColor' : 'transparent', color: step > i + 1 ? '#111' : 'inherit'}}>{step > i + 1 ? '✓' : i + 1}</span>
          <span>{label}</span>
        </div>
      ))}
    </div>

    <fieldset disabled={busy} style={{display:'grid', gap:14, marginTop:18, padding:16, border:'1px solid rgba(255,255,255,.14)', borderRadius:12}}>
      <legend style={{padding:'0 8px'}}>Sepolia test inscription</legend>
      <p style={{margin:0, opacity:.8}}>Gas is paid with Sepolia test ETH only. Your Solana assets are not used.</p>

      {options.length > 1 && <label style={{display:'grid', gap:6}}>Ethereum wallet
        <select value={chosen || options[0].id} onChange={e=>{choose(e.target.value);setAccount('');setRecipient('');setPlan(null);setRow(null);report('')}}>
          {options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}

      {(provider?.isPhantom || /phantom/i.test(selected?.name)) && <p role="note" style={{margin:0, padding:10, borderRadius:8, background:'rgba(255,255,255,.06)'}}>
        <strong>Phantom selected.</strong> This uses Phantom’s Ethereum address (0x…). Your Solana address and SOL balance are not used here.
      </p>}

      <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
        <button className="primary-btn" onClick={()=>run(connect)}>{account ? 'Reconnect wallet' : 'Connect Sepolia wallet'}</button>
      </div>

      {account && <>
        <div style={{display:'grid', gap:6}}>
          <small style={{opacity:.7}}>Connected wallet (Sepolia)</small>
          <code style={{fontSize:12, wordBreak:'break-all'}}>{account}</code>
        </div>
        <label style={{display:'grid', gap:6}}>Recipient address (receives the inscription)
          <input style={{width:'100%'}} placeholder="0x..." value={recipient} onChange={e=>{setRecipient(e.target.value);setPlan(null);setRow(null);report('')}}/>
        </label>
        <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
          <button className="ghost-btn" disabled={!validId} onClick={()=>run(review)}>Review inscription</button>
        </div>
      </>}

      {plan && <div style={{display:'grid', gap:8, padding:14, borderRadius:10, background:'rgba(255,255,255,.05)'}}>
        <p style={{margin:0}}><strong>Ready to inscribe</strong></p>
        <p style={{margin:0, opacity:.85}}>Companion #{pet.id} · {pet.name}</p>
        <p style={{margin:0, opacity:.85}}>Recipient: <code style={{fontSize:12}}>{plan.tx.to}</code></p>
        <p style={{margin:0, opacity:.85}}>Wallet balance: {ether(plan.balance)} Sepolia ETH</p>
        <p style={{margin:0, opacity:.85}}>Max gas allowance: {ether(plan.maxCost)} Sepolia ETH</p>
        <p style={{margin:0, fontSize:12, opacity:.7}}>This creates a Sepolia test inscription. It does not mint an ERC-721 or transfer ownership.</p>
        <div><button className="primary-btn" onClick={()=>run(mint)}>Inscribe test portrait</button></div>
      </div>}

      {row && <div style={{display:'grid', gap:8, padding:14, borderRadius:10, background:'rgba(255,255,255,.05)'}}>
        {validHash(row.hash) ? <p style={{margin:0}}>
          <a href={`https://sepolia.etherscan.io/tx/${row.hash}`} target="_blank" rel="noreferrer">View transaction</a>
          {' · '}
          <a href={`https://sepolia.ethscriptions.com/ethscriptions/${row.hash}`} target="_blank" rel="noreferrer">View Ethscription</a>
        </p>
        : <label style={{display:'grid', gap:6}}>Recover transaction hash
            <input id="recovery-hash" placeholder="0x..."/>
          </label>}
        <div><button className="ghost-btn" disabled={!account} onClick={()=>run(checkReceipt)}>Check receipt</button></div>
      </div>}
    </fieldset>

    {message && <p role="status" style={{marginTop:14, padding:'10px 12px', borderRadius:8, background:'rgba(255,255,255,.06)'}}>{message}</p>}

    {message === 'Confirmed on Sepolia.' && row && <div style={{marginTop:14, border:'1px solid rgba(118,232,188,.45)', padding:16, borderRadius:12, background:'rgba(22,42,49,.8)'}}>
      <strong style={{color:'#baffdd'}}>Portrait inscription confirmed</strong>
      <p style={{margin:'8px 0 0', opacity:.9}}>{pet.name} #{String(tokenId).padStart(4,'0')} was inscribed on Sepolia as a test record. ERC-721 ownership remains separate from this test inscription.</p>
    </div>}

    <p style={{marginTop:18, fontSize:12, opacity:.6}}>Test network only. No mainnet transaction will be requested by this flow.</p>
  </main>
}
