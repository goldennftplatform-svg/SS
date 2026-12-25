import React, { useEffect, useState } from 'react'
import '../game/trixSepoliaWallet.js'
import { petFor, SUPPLY } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import { companionMetadata, utf8Bytes } from '../game/companionMedia.js'

const CONTRACT = import.meta.env.VITE_TEST_MINT_CONTRACT || '0xF71ac12001100462143c1DE39816e32Ee43a533e'
const SEPOLIA = '0xaa36a7'
const validHash = value => /^0x[0-9a-f]{64}$/i.test(value ?? '')

function pad32(hex){ return hex.replace(/^0x/,'').padStart(64,'0') }
function toHexBytes(u8){ return '0x'+Array.from(u8,b=>b.toString(16).padStart(2,'0')).join('') }
function encodePublicMint(tokenId, metadataBytes){
  const selector='0x0ed89c01' // publicMint(uint256,bytes)
  const id = pad32(BigInt(tokenId).toString(16))
  const offset = pad32((64).toString(16))
  const len = pad32(metadataBytes.length.toString(16))
  const data = Array.from(metadataBytes,b=>b.toString(16).padStart(2,'0')).join('')
  const dataPadded = data.padEnd(Math.ceil(data.length/64)*64,'0')
  return selector + id + offset + len + dataPadded
}
function encodeOwnerOf(tokenId){ return '0x6352211e' + pad32(BigInt(tokenId).toString(16)) }
function decodeAddress(hex){ const h=(hex||'').replace(/^0x/,''); return h.length>=40 ? ('0x'+h.slice(-40)) : '' }

async function eth(provider, method, params){ return provider.request({ method, params }) }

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
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)
  const [txHash, setTxHash] = useState('')
  const [owner, setOwner] = useState('')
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
    function reset() { setAccount(''); setOwner(''); report('Wallet changed. Reconnect on Sepolia.') }
    for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.on?.(event, reset)
    return () => { for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.removeListener?.(event, reset) }
  }, [provider])

  async function run(action) {
    setBusy(true); report('')
    try { await action() } catch (error) { report(error?.shortMessage || error?.reason || error?.message || String(error)) }
    finally { setBusy(false) }
  }

  async function connect() {
    if (!provider) throw Error('Open this page with an Ethereum wallet (MetaMask recommended). This uses Sepolia testnet.')
    const address = await globalThis.TrixSepoliaWallet.connect(provider, undefined, report)
    setAccount(address); setRecipient(address); setOwner(''); setTxHash(''); setPlan(null)
    report('Wallet connected on Sepolia.')
  }

  async function refreshOwner() {
    try {
      const res = await eth(provider,'eth_call',[{to:CONTRACT,data:encodeOwnerOf(tokenId)},'latest'])
      const o = decodeAddress(res)
      if(!o || /^0x0{40}$/i.test(o)) { setOwner(''); report('This companion is available to mint on Sepolia.'); return }
      setOwner(o)
      report(o.toLowerCase() === account.toLowerCase() ? 'You own this companion on Sepolia.' : 'This companion is already minted on Sepolia.')
    } catch {
      setOwner('')
      report('This companion is available to mint on Sepolia.')
    }
  }

  async function review() {
    if(!account) throw Error('Connect your wallet first.')
    const to = (recipient || '').trim()
    if(!/^0x[0-9a-fA-F]{40}$/.test(to)) throw Error('Enter a valid recipient address.')
    await refreshOwner()
    setPlan({ tokenId, to, name: pet.name })
    report('Ready to inscribe. Confirm in your wallet.')
  }

  async function mint() {
    await navigator.locks.request('scuph-sepolia-public-mint', async () => {
      const accounts = await eth(provider,'eth_accounts',[])
      const addr = (accounts?.[0]||'').toLowerCase()
      if (!addr || addr !== account.toLowerCase()) throw Error('Wallet changed. Reconnect.')
      // check not minted
      try {
        const res = await eth(provider,'eth_call',[{to:CONTRACT,data:encodeOwnerOf(tokenId)},'latest'])
        const o = decodeAddress(res)
        if(o && !/^0x0{40}$/i.test(o)) { setOwner(o); throw Error('Token #' + tokenId + ' is already minted to ' + o.slice(0,6) + '...' + o.slice(-4)) }
      } catch(e){ if(String(e?.message||'').includes('already minted')) throw e }
      report('Building on-chain art + metadata (GIF + Field Log) in your browser...')
      const bytes = window.__SCUPH_TEST_MINT_BYTES__
        ? new Uint8Array(window.__SCUPH_TEST_MINT_BYTES__)
        : utf8Bytes(await companionMetadata(tokenId))
      if (bytes.length > 24575) throw Error('Metadata too large (' + bytes.length + ' bytes). Pick another companion.')
      report('Confirm the mint in your wallet (Sepolia gas only). This writes the art on-chain...')
      const data = encodePublicMint(tokenId, bytes)
      const tx = { from: account, to: CONTRACT, data, value: '0x0', chainId: SEPOLIA }
      const hash = await eth(provider,'eth_sendTransaction',[tx])
      if(!validHash(hash)) throw Error('No transaction hash returned.')
      setTxHash(hash); setPlan(null)
      report('Submitted: ' + hash.slice(0,10) + '... waiting for confirmation...')
      // poll receipt
      let receipt = null
      for(let i=0;i<120;i++){
        await new Promise(r=>setTimeout(r, 2500))
        receipt = await eth(provider,'eth_getTransactionReceipt',[hash])
        if(receipt) break
      }
      if(!receipt) { report('Submitted (tx ' + hash.slice(0,10) + '...). Check Etherscan for confirmation.'); return }
      if(receipt.status !== '0x1') throw Error('Transaction reverted on-chain. (It may already be minted.)')
      try { const o = decodeAddress(await eth(provider,'eth_call',[{to:CONTRACT,data:encodeOwnerOf(tokenId)},'latest'])); setOwner(o) } catch {}
      report('Minted on-chain! Companion #' + tokenId + ' delivered to your wallet.')
    })
  }

  return <main className="panel-card mint-studio" style={{maxWidth:720, margin:'24px auto', padding:24, overflowWrap:'anywhere'}}>
    <a className="ghost-btn" href="./" style={{display:'inline-block', marginBottom:16}}>Back to SCUPH SAFARI</a>
    <p className="eyebrow">Olympus Companions  - Sepolia Test (100% on-chain)</p>
    <h1 style={{margin:'6px 0 8px'}}>Mint a Companion (testnet)</h1>
    <p style={{maxWidth:600, opacity:.86, marginTop:0}}>
      100% on-chain test mint on Ethereum Sepolia. Your wallet mints directly to the contract � the animated GIF + Field Log metadata are written on-chain (no server).
      No real tokens, no mainnet ETH.
    </p>
    <p style={{fontSize:12,opacity:.65,marginTop:-6}}>Contract: <code style={{fontSize:11}}>{CONTRACT}</code></p>

    <div style={{display:'grid', gridTemplateColumns:'minmax(140px,180px) 1fr', gap:20, alignItems:'start', margin:'20px 0'}}>
      <div style={{width:'100%', maxWidth:180}}><PetPortrait pet={pet}/></div>
      <div>
        <p style={{margin:'0 0 4px', fontSize:12, opacity:.7, letterSpacing:'.08em', textTransform:'uppercase'}}>Selected companion</p>
        <p style={{margin:0, fontSize:22}}><strong>{pet.name}</strong> <span style={{opacity:.75}}>#{String(pet.id).padStart(4,'0')}</span></p>
        <p style={{margin:'4px 0 14px', opacity:.8}}>{pet.breed.name}</p>
        <label style={{display:'grid', gap:6, maxWidth:220}}>
          <span>Companion number</span>
          <input disabled={busy} type="number" min="1" max={SUPPLY} value={number} onChange={e=>{setNumber(e.target.value);setOwner('');setTxHash('');report('')}}/>
        </label>
      </div>
    </div>

    <fieldset disabled={busy} style={{display:'grid', gap:14, marginTop:18, padding:16, border:'1px solid rgba(255,255,255,.14)', borderRadius:12}}>
      <legend style={{padding:'0 8px'}}>Direct on-chain mint (Sepolia)</legend>
      <p style={{margin:0, opacity:.8}}>Gas is paid with Sepolia test ETH only. Art + metadata are stored on-chain. No server, no $SCUPH needed.</p>

      {options.length > 1 && <label style={{display:'grid', gap:6}}>Ethereum wallet
        <select value={chosen || options[0].id} onChange={e=>{choose(e.target.value);setAccount('');setRecipient('');setPlan(null);setOwner('');setTxHash('');report('')}}>
          {options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}

      {(provider?.isPhantom || /phantom/i.test(selected?.name)) && <p role="note" style={{margin:0, padding:10, borderRadius:8, background:'rgba(255,255,255,.06)'}}>
        <strong>Phantom selected.</strong> This uses Phantom's Ethereum address (0x...). Your Solana address and SOL balance are not used here.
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
          <input style={{width:'100%'}} placeholder="0x..." value={recipient} onChange={e=>{setRecipient(e.target.value);setPlan(null);setOwner('');report('')}}/>
        </label>
        <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
          <button className="ghost-btn" disabled={!validId} onClick={()=>run(review)}>Review inscription</button>
          <button className="ghost-btn" disabled={!validId} onClick={()=>run(refreshOwner)}>Check availability</button>
        </div>
      </>}

      {plan && <div style={{display:'grid', gap:8, padding:14, borderRadius:10, background:'rgba(255,255,255,.05)'}}>
        <p style={{margin:0}}><strong>Ready to inscribe</strong></p>
        <p style={{margin:0, opacity:.85}}>Companion #{pet.id} - {pet.name}</p>
        <p style={{margin:0, opacity:.85}}>Recipient: <code style={{fontSize:12}}>{plan.to}</code></p>
        <p style={{margin:0, fontSize:12, opacity:.7}}>This mints the companion 100% on-chain on Sepolia (full art + metadata written to contract). No server.</p>
        <div><button className="primary-btn" onClick={()=>run(mint)}>Inscribe test portrait</button></div>
      </div>}

      {owner && <p style={{margin:0}}>Owner: <code style={{fontSize:12}}>{owner}</code>{account && owner.toLowerCase()===account.toLowerCase() ? ' (you)' : ''}</p>}
      {validHash(txHash) && <p style={{margin:0}}>
        <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">View transaction</a>
      </p>}
    </fieldset>

    {message && <p role="status" style={{marginTop:14, padding:'10px 12px', borderRadius:8, background:'rgba(255,255,255,.06)'}}>{message}</p>}

    {owner && account && owner.toLowerCase() === account.toLowerCase() && <div style={{marginTop:14, border:'1px solid rgba(118,232,188,.45)', padding:16, borderRadius:12, background:'rgba(22,42,49,.8)'}}>
      <strong style={{color:'#baffdd'}}>Companion minted on-chain</strong>
      <p style={{margin:'8px 0 0', opacity:.9}}>{pet.name} #{String(tokenId).padStart(4,'0')} is owned by your wallet on Sepolia. The animated art + Field Log are stored on-chain (tokenURI).</p>
    </div>}

    <p style={{marginTop:18, fontSize:12, opacity:.6}}>Test network only. Direct contract mint � no server. Gas = Sepolia test ETH.</p>
  </main>
}
