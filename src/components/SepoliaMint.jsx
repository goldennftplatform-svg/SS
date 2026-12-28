import React, { useEffect, useRef, useState } from 'react'
import '../game/trixSepoliaWallet.js'
import { petFor, SUPPLY } from '../data/petCollection.js'
import PetPortrait from './PetPortrait.jsx'
import { companionMetadata, utf8Bytes } from '../game/companionMedia.js'

const CONTRACT = import.meta.env.VITE_TEST_MINT_CONTRACT || '0xF71ac12001100462143c1DE39816e32Ee43a533e'
const RPC = import.meta.env.VITE_SEPOLIA_RPC_URL || 'https://sepolia.drpc.org'
const SEPOLIA = '0xaa36a7'
const ZERO = /^0x0{40}$/i
const validHash = value => /^0x[0-9a-f]{64}$/i.test(value ?? '')
const DEEP_LINKED = new URLSearchParams(location.search).has('pet')

function pad32(hex){ return hex.replace(/^0x/,'').padStart(64,'0') }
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
function isMinted(owner){ return Boolean(owner) && !ZERO.test(owner) }

async function eth(provider, method, params){ return provider.request({ method, params }) }

async function rpcBatch(requests, timeoutMs=8000){
  const controller = new AbortController()
  const timer = setTimeout(()=>controller.abort(), timeoutMs)
  try {
    const res = await fetch(RPC, {
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify(requests),
      signal:controller.signal,
    })
    if(!res.ok) throw Error('Sepolia RPC returned '+res.status)
    const json = await res.json()
    return Array.isArray(json) ? json : [json]
  } finally { clearTimeout(timer) }
}

const unmintedRevert = text => /execution reverted|nonexistent token|erc721/i.test(String(text || ''))

async function readOwners(ids, provider){
  const owners = new Array(ids.length).fill('')
  const calls = ids.map((id, index)=>({ jsonrpc:'2.0', id:index+1, method:'eth_call', params:[{to:CONTRACT,data:encodeOwnerOf(id)},'latest'] }))
  // Free drpc allows batches of up to 3 requests. ERC721 ownerOf reverts for unminted tokens, so treat that as free.
  for(let i=0;i<calls.length;i+=3){
    const chunk = calls.slice(i,i+3)
    let results
    try {
      results = await rpcBatch(chunk)
      if(!Array.isArray(results)) results = [results]
    } catch {
      if(!provider?.request) throw Error('Sepolia RPC is unavailable. Check your connection and try again.')
      results = []
      for(const call of chunk){
        try { results.push({ id:call.id, result: await eth(provider,'eth_call',call.params) }) }
        catch(error){ if(unmintedRevert(error?.message)) results.push({ id:call.id, result:'0x' }); else throw error }
      }
    }
    for(let j=0;j<chunk.length;j++){
      const item = results.find(entry=>entry?.id===chunk[j].id) || results[j] || {}
      if(item.error && !unmintedRevert(item.error.message)) throw Error(item.error.message || 'Sepolia RPC error')
      owners[i+j] = decodeAddress(item.result)
    }
  }
  return owners
}
async function checkOwner(id, provider){
  const [owner] = await readOwners([id], provider)
  return owner || ''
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

function friendlyError(error){
  const message = String(error?.shortMessage || error?.reason || error?.message || error || '')
  const code = Number(error?.code || error?.data?.originalError?.code)
  if(code===4001 || /user rejected|user denied|rejected the request/i.test(message))
    return Error('The wallet request was cancelled. Confirm the mint in your wallet when ready.')
  if(code===-32002 || /already has a request open/i.test(message))
    return Error('Your wallet already has a request open. Finish or reject it in the wallet extension, then try again.')
  if(/insufficient funds|not enough.*(eth|gas)|exceeds the balance/i.test(message))
    return Error('Not enough Sepolia test ETH for gas. Add free Sepolia ETH from a faucet, then try again.')
  if(/execution reverted|revert/i.test(message) && !/already minted/i.test(message))
    return Error('The contract rejected this mint. The companion may already be minted, or the art exceeds the on-chain limit. Check availability and try another number.')
  if(/wallet_addEthereumChain|wallet_switchEthereumChain|wrong network|chainId|chain id|unrecognized chain|switch.*network/i.test(message))
    return Error('Could not switch your wallet to Ethereum Sepolia (11155111). Add or select Sepolia in your wallet, then connect again.')
  return Error(message || 'Something went wrong. Try again.')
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
  const [availability, setAvailability] = useState('unknown')
  const [checkedOwner, setCheckedOwner] = useState('')
  const [walletChain, setWalletChain] = useState('')
  const [balanceEth, setBalanceEth] = useState(null)
  const jumped = useRef(false)
  const tokenId = Number(number)
  const validId = Number.isInteger(tokenId) && tokenId >= 1 && tokenId <= SUPPLY
  const pet = petFor(validId ? tokenId : 1)
  const selected = options.find(entry => entry.id === chosen) ?? options[0]
  const provider = selected?.provider
  const wrongNetwork = Boolean(account) && Boolean(walletChain) && walletChain.toLowerCase() !== SEPOLIA
  const lowBalance = balanceEth !== null && balanceEth < 0.005
  const alreadyMinted = availability === 'minted' || isMinted(owner)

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
    function reset() { setAccount(''); setOwner(''); setWalletChain(''); setBalanceEth(null); report('Wallet changed. Reconnect on Sepolia.') }
    for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.on?.(event, reset)
    return () => { for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) provider?.removeListener?.(event, reset) }
  }, [provider])

  // Auto-check availability on load and whenever the companion number changes (read-only, no wallet prompt).
  useEffect(() => {
    if(!validId){ setAvailability('unknown'); setCheckedOwner(''); return }
    let cancelled = false
    setAvailability('checking')
    setCheckedOwner('')
    const timer = setTimeout(async () => {
      try {
        const o = await checkOwner(tokenId, provider)
        if(cancelled) return
        setCheckedOwner(o)
        setAvailability(isMinted(o) ? 'minted' : 'free')
        if(isMinted(o)) setOwner(o)
      } catch { if(!cancelled) setAvailability('unknown') }
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [tokenId, validId, provider])

  async function run(action) {
    setBusy(true); report('')
    try { await action() } catch (error) { report(friendlyError(error).message) }
    finally { setBusy(false) }
  }

  async function inspectWallet(address, prov){
    try {
      const chain = await eth(prov,'eth_chainId',[])
      setWalletChain(chain)
      const bal = await eth(prov,'eth_getBalance',[address,'latest'])
      setBalanceEth(Number(BigInt(bal)) / 1e18)
    } catch { setWalletChain(''); setBalanceEth(null) }
  }

  async function connect() {
    if (!provider) throw Error('Open this page with an Ethereum wallet (MetaMask recommended). This uses Sepolia testnet.')
    const address = await globalThis.TrixSepoliaWallet.connect(provider, undefined, report)
    setAccount(address); setRecipient(address); setOwner(''); setTxHash(''); setPlan(null)
    await inspectWallet(address, provider)
    report('Wallet connected on Sepolia.')
  }

  async function refreshOwner() {
    try {
      const o = await checkOwner(tokenId, provider)
      setAvailability(isMinted(o) ? 'minted' : 'free')
      setCheckedOwner(o)
      if(!isMinted(o)) { setOwner(''); report('This companion is available to mint on Sepolia.'); return }
      setOwner(o)
      report(o.toLowerCase() === account?.toLowerCase() ? 'You own this companion on Sepolia.' : 'This companion is already minted on Sepolia.')
    } catch {
      setAvailability('unknown')
      setOwner('')
      report('Could not reach Sepolia to check availability. Try again.')
    }
  }

  async function findAvailable(startAt){
    const start = startAt ?? (validId ? tokenId : 1)
    const ids = Array.from({length:15}, (_,i)=>((start+i-1)%SUPPLY)+1)
    const owners = await readOwners(ids, provider)
    const free = ids.find((_,i)=>!isMinted(owners[i]))
    if(!free) throw Error('All 15 companions in this range are already minted. Try another number.')
    setNumber(String(free)); setOwner(''); setCheckedOwner(''); setTxHash(''); setPlan(null)
    setAvailability('free')
    report('Companion #'+free+' is available on Sepolia.')
    return free
  }

  // If no specific companion was linked, automatically step past an already-minted ID.
  useEffect(() => {
    if(DEEP_LINKED || jumped.current || availability !== 'minted' || busy) return
    jumped.current = true
    run(() => findAvailable(tokenId + 1).then(free => report('Companion #'+tokenId+' is taken - picked available #'+free+'.')))
  }, [availability, busy, tokenId])

  async function review() {
    if(!account) throw Error('Connect your wallet first.')
    const to = (recipient || '').trim()
    if(!/^0x[0-9a-fA-F]{40}$/.test(to)) throw Error('Enter a valid recipient address.')
    if(wrongNetwork) throw Error('Your wallet is not on Sepolia. Click "Switch to Sepolia" and try again.')
    const o = await checkOwner(tokenId, provider)
    setAvailability(isMinted(o) ? 'minted' : 'free')
    setCheckedOwner(o)
    if(isMinted(o)){ setOwner(o); throw Error('Companion #'+tokenId+' is already minted on Sepolia. Pick an available number.') }
    setPlan({ tokenId, to, name: pet.name })
    report('Ready to inscribe. Confirm in your wallet.')
  }

  async function mint({ to, expectedAccount } = {}) {
    await navigator.locks.request('scuph-sepolia-public-mint', async () => {
      const who = (expectedAccount || account || '').toLowerCase()
      const accounts = await eth(provider,'eth_accounts',[])
      const addr = (accounts?.[0]||'').toLowerCase()
      if (!who || addr !== who) throw Error('Wallet changed. Reconnect.')
      const chain = await eth(provider,'eth_chainId',[])
      if (String(chain).toLowerCase() !== SEPOLIA) {
        setWalletChain(chain)
        throw Error('Your wallet is not on Sepolia (chain '+chain+'). Switch to Sepolia before minting.')
      }
      // Final availability check before building metadata, so we never waste work on a taken ID.
      report('Step 2/4 · Checking companion #'+tokenId+' on Sepolia...')
      const o = await checkOwner(tokenId, provider)
      setAvailability(isMinted(o) ? 'minted' : 'free')
      setCheckedOwner(o)
      if(isMinted(o)) { setOwner(o); setPlan(null); throw Error('Companion #'+tokenId+' is already minted on Sepolia. Pick an available number.') }
      report('Step 3/4 · Building on-chain art + Field Log in your browser...')
      const bytes = window.__SCUPH_TEST_MINT_BYTES__
        ? new Uint8Array(window.__SCUPH_TEST_MINT_BYTES__)
        : utf8Bytes(await companionMetadata(tokenId))
      if (bytes.length > 24575) throw Error('Metadata too large (' + bytes.length + ' bytes). Pick another companion.')
      report('Step 4/4 · Confirm the mint in your wallet (Sepolia gas only)...')
      const data = encodePublicMint(tokenId, bytes)
      const tx = { from: who, to: CONTRACT, data, value: '0x0', chainId: SEPOLIA }
      const hash = await eth(provider,'eth_sendTransaction',[tx])
      if(!validHash(hash)) throw Error('No transaction hash returned.')
      setTxHash(hash); setPlan(null)
      report('Submitted: ' + hash.slice(0,10) + '... waiting for Sepolia confirmation...')
      let receipt = null
      for(let i=0;i<120;i++){
        await new Promise(r=>setTimeout(r, 2500))
        receipt = await eth(provider,'eth_getTransactionReceipt',[hash])
        if(receipt) break
      }
      if(!receipt) { report('Submitted (tx ' + hash.slice(0,10) + '...). Check Etherscan for confirmation.'); return }
      if(receipt.status !== '0x1') throw Error('Transaction reverted on-chain. (It may already be minted.)')
      try {
        const finalOwner = decodeAddress(await checkOwner(tokenId, provider))
        // RPC can lag a confirmed receipt by a block; the recipient is known from our own tx.
        const confirmedOwner = isMinted(finalOwner) ? finalOwner : (to || who)
        setOwner(confirmedOwner); setCheckedOwner(confirmedOwner)
        setAvailability('minted')
        await inspectWallet(who, provider)
      } catch {
        setOwner(to || who)
        setAvailability('minted')
      }
      report('Minted on-chain! Companion #' + tokenId + ' delivered to your wallet.')
    })
  }

  async function quickMint() {
    if (!provider) throw Error('Open this page with an Ethereum wallet (MetaMask recommended). This uses Sepolia testnet.')
    let who = account
    if (!who || wrongNetwork) {
      report('Step 1/4 · Connect your wallet and approve Sepolia...')
      who = await globalThis.TrixSepoliaWallet.connect(provider, undefined, report)
      setAccount(who); setRecipient(recipient || who); setTxHash(''); setPlan(null)
      await inspectWallet(who, provider)
    }
    const to = (recipient || who).trim()
    if(!/^0x[0-9a-fA-F]{40}$/.test(to)) throw Error('Enter a valid recipient address.')
    await mint({ to, expectedAccount: who })
  }

  const buttonLabel = busy
    ? (message || 'Working...')
    : account ? `Mint companion #${tokenId} (1 click)` : `Connect & mint #${tokenId} (1 click)`

  return <main className="panel-card mint-studio" style={{maxWidth:720, margin:'24px auto', padding:24, overflowWrap:'anywhere'}}>
    <a className="ghost-btn" href="./" style={{display:'inline-block', marginBottom:16}}>Back to SCUPH SAFARI</a>
    <p className="eyebrow">Olympus Companions  - Sepolia Test (100% on-chain)</p>
    <h1 style={{margin:'6px 0 8px'}}>Mint a Companion (testnet)</h1>
    <p style={{maxWidth:600, opacity:.86, marginTop:0}}>
      100% on-chain test mint on Ethereum Sepolia. Your wallet mints directly to the contract - the animated GIF + Field Log metadata are written on-chain (no server).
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
          <input disabled={busy} type="number" min="1" max={SUPPLY} value={number} onChange={e=>{setNumber(e.target.value);setOwner('');setCheckedOwner('');setTxHash('');setPlan(null);setAvailability('unknown');report('')}}/>
        </label>
        <div style={{display:'flex', gap:8, flexWrap:'wrap', alignItems:'center', marginTop:10}}>
          {availability==='checking' && <small style={{opacity:.75}}>Checking Sepolia...</small>}
          {availability==='free' && <small style={{color:'#baffdd'}}>Available on Sepolia</small>}
          {availability==='minted' && <small style={{color:'#ffd28a'}}>Already minted on Sepolia - pick another number</small>}
          <button className="ghost-btn" disabled={busy} onClick={()=>run(()=>findAvailable())} style={{padding:'6px 10px', fontSize:12}}>Find available companion</button>
        </div>
      </div>
    </div>

    <fieldset disabled={busy} style={{display:'grid', gap:14, marginTop:18, padding:16, border:'1px solid rgba(255,255,255,.14)', borderRadius:12}}>
      <legend style={{padding:'0 8px'}}>Direct on-chain mint (Sepolia)</legend>
      <p style={{margin:0, opacity:.8}}>Gas is paid with Sepolia test ETH only. Art + metadata are stored on-chain. No server, no $SCUPH needed.</p>

      {options.length > 1 && <label style={{display:'grid', gap:6}}>Ethereum wallet
        <select value={chosen || options[0].id} onChange={e=>{choose(e.target.value);setAccount('');setRecipient('');setPlan(null);setOwner('');setTxHash('');setWalletChain('');setBalanceEth(null);report('')}}>
          {options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}

      {(provider?.isPhantom || /phantom/i.test(selected?.name)) && <p role="note" style={{margin:0, padding:10, borderRadius:8, background:'rgba(255,255,255,.06)'}}>
        <strong>Phantom selected.</strong> This uses Phantom's Ethereum address (0x...). Your Solana address and SOL balance are not used here.
      </p>}

      {wrongNetwork && <p role="alert" style={{margin:0, padding:'10px 12px', borderRadius:8, background:'rgba(255,120,90,.14)', border:'1px solid rgba(255,120,90,.45)'}}>
        <strong>Wrong network.</strong> Your wallet is on chain {walletChain}, not Sepolia ({SEPOLIA}). The mint button will prompt you to switch.
      </p>}

      {lowBalance && !wrongNetwork && <p role="alert" style={{margin:0, padding:'10px 12px', borderRadius:8, background:'rgba(255,190,90,.12)', border:'1px solid rgba(255,190,90,.4)'}}>
        <strong>Low Sepolia ETH.</strong> This wallet has {balanceEth.toFixed(5)} test ETH. Writing the full on-chain GIF + Field Log typically needs ~0.001-0.005 Sepolia ETH. Add free test ETH from a Sepolia faucet.
      </p>}

      <div style={{display:'flex', gap:10, flexWrap:'wrap', alignItems:'center'}}>
        <button className="primary-btn" style={{fontSize:16, padding:'12px 18px'}} disabled={!validId || alreadyMinted} onClick={()=>run(quickMint)}>{buttonLabel}</button>
        {account && <small style={{opacity:.7}}>Wallet: <code>{account.slice(0,6)}...{account.slice(-4)}</code></small>}
      </div>

      <details className="mint-advanced">
        <summary style={{cursor:'pointer', fontSize:13, opacity:.8}}>Advanced: manual steps, custom recipient &amp; wallet</summary>
        <div style={{display:'grid', gap:12, marginTop:12}}>
          <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
            <button className="primary-btn" onClick={()=>run(connect)}>{account ? 'Reconnect wallet' : 'Connect Sepolia wallet'}</button>
            {wrongNetwork && <button className="ghost-btn" onClick={()=>run(connect)}>Switch to Sepolia</button>}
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
              <button className="ghost-btn" disabled={!validId || alreadyMinted || wrongNetwork} onClick={()=>run(review)}>Review inscription</button>
              <button className="ghost-btn" disabled={!validId} onClick={()=>run(refreshOwner)}>Check availability</button>
            </div>
          </>}
          {plan && <div style={{display:'grid', gap:8, padding:14, borderRadius:10, background:'rgba(255,255,255,.05)'}}>
            <p style={{margin:0}}><strong>Ready to inscribe</strong></p>
            <p style={{margin:0, opacity:.85}}>Companion #{pet.id} - {pet.name}</p>
            <p style={{margin:0, opacity:.85}}>Recipient: <code style={{fontSize:12}}>{plan.to}</code></p>
            <p style={{margin:0, fontSize:12, opacity:.7}}>This mints the companion 100% on-chain on Sepolia (full art + metadata written to contract). No server.</p>
            <div><button className="primary-btn" disabled={alreadyMinted || wrongNetwork} onClick={()=>run(()=>mint({to:plan.to}))}>Inscribe test portrait</button></div>
          </div>}
        </div>
      </details>

      {(owner || checkedOwner) && <p style={{margin:0}}>Owner: <code style={{fontSize:12}}>{owner || checkedOwner}</code>{account && (owner || checkedOwner).toLowerCase()===account.toLowerCase() ? ' (you)' : ''}</p>}
      {validHash(txHash) && <p style={{margin:0}}>
        <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">View transaction</a>
      </p>}
    </fieldset>

    {message && <p role="status" style={{marginTop:14, padding:'10px 12px', borderRadius:8, background:'rgba(255,255,255,.06)'}}>{message}</p>}

    {owner && account && owner.toLowerCase() === account.toLowerCase() && <div style={{marginTop:14, border:'1px solid rgba(118,232,188,.55)', padding:16, borderRadius:12, background:'rgba(22,42,49,.85)'}}>
      <strong style={{color:'#baffdd', fontSize:16}}>Companion minted on-chain</strong>
      <p style={{margin:'8px 0 0', opacity:.9}}>{pet.name} #{String(tokenId).padStart(4,'0')} is owned by your wallet on Sepolia. The animated art + Field Log are stored on-chain (tokenURI).</p>
      <div style={{display:'flex', gap:12, flexWrap:'wrap', marginTop:12}}>
        <a href={`https://sepolia.etherscan.io/token/${CONTRACT}?a=${tokenId}`} target="_blank" rel="noreferrer">View token on Etherscan</a>
        <a href={`./?companion=${tokenId}`}>View companion card</a>
        <button className="ghost-btn" disabled={busy} onClick={()=>run(()=>findAvailable(tokenId + 1))}>Mint another companion</button>
      </div>
    </div>}

    <p style={{marginTop:18, fontSize:12, opacity:.6}}>Test network only. Direct contract mint - no server. Gas = Sepolia test ETH.</p>
  </main>
}
