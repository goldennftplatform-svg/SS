import React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import App from './App.jsx'
import SepoliaMint from './components/SepoliaMint.jsx'
import DepositCheckout from './components/DepositCheckout.jsx'
import './styles.css'
import './styles2.css'
import './components/blockWorld.css'
import './components/dispatchChoices.css'
import { audio } from './audio/chiptune.js'
import { challenge, profile } from './game/riders.js'
import { sharedCompanion } from './game/companionCards.js'
import { petFor } from './data/petCollection.js'
import { guardExit } from './game/exitGuard.js'

if(import.meta.env.PROD && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js').then(async (reg) => {
      // Check immediately and hourly so a new deploy replaces the cached build.
      await reg.update().catch(() => {})
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
    }).catch(console.warn)
    navigator.serviceWorker.addEventListener('message', (e) => {
      // Keep the active session open when a new cache is activated. Reloading
      // here sent players back to the splash screen several seconds later.
      if (e.data?.type === 'scuph-update') {
        console.info('[SCŪPH SAFARI] New version ready; keeping the current session open.')
      }
    })
  })
}

const root = document.getElementById('root')
const bootTime = Date.now()
const startButton = document.getElementById('boot-start')
const soundButton = document.getElementById('boot-audio')
function syncSound(){
  soundButton.setAttribute('aria-pressed',String(!audio.muted))
  soundButton.querySelector('span').textContent=audio.muted?'Sound off':'Sound on'
}
syncSound()
soundButton.hidden=false
soundButton.addEventListener('click',()=>{
  audio.toggleMute()
  syncSound()
})
document.getElementById('boot-guide').addEventListener('click',()=>document.getElementById('boot-help').showModal())
const proof = document.getElementById('boot-proof')
proof.addEventListener('click',()=>document.getElementById('cart-proof').showModal())
if (window.everpak) {
  const { root, release, chunks, cached, game, launcher } = window.everpak
  if (/^https?:$/.test(location.protocol)) {
    const base = /\/onchain\/(?:index\.html)?$/.test(location.pathname) ? '../' : './'
    for (const [rel,path] of [['manifest','manifest.webmanifest'], ['apple-touch-icon','icons/apple.png']]) {
      const link = document.createElement('link')
      link.rel = rel
      link.href = base + path
      document.head.append(link)
    }
  }
  proof.textContent = '✓ On-chain · Sepolia'
  document.getElementById('proof-status').textContent = cached
    ? 'This copy was recovered from Sepolia earlier. Its SHA-256 matched the cartridge before launch.'
    : `Checked the manifest, all ${chunks} pieces from Sepolia and the complete game before launch.`
  document.getElementById('proof-sha').textContent = release
  document.getElementById('proof-explorer').href = `https://sepolia.etherscan.io/address/${root}`
  document.getElementById('proof-download').href = game
  document.getElementById('proof-launcher').href = launcher
  document.getElementById('proof-record').hidden = false
  document.getElementById('proof-home').hidden = true
}
const bootStart = performance.getEntriesByName('scuph-boot', 'mark')[0]?.startTime ?? 0
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const bootFailure = (message) => {
  const status = document.getElementById('boot-status')
  const retry = document.getElementById('boot-retry')
  if (status) status.textContent = message
  if (retry) {
    retry.hidden = false
    retry.textContent = 'Reload game'
  }
}
window.addEventListener('error', (event) => {
  if (event.filename && !document.getElementById('root')?.classList.contains('game-ready')) {
    bootFailure('The game could not finish loading. Tap Reload game.')
  }
})
window.addEventListener('unhandledrejection', () => {
  if (!document.getElementById('root')?.classList.contains('game-ready')) {
    bootFailure('The game could not finish loading. Tap Reload game.')
  }
})

startButton.addEventListener('click', async () => {
  guardExit()
  audio.wake()
  audio.select()
  startButton.disabled = true
  const boot = document.getElementById('game-boot')
  if (!reducedMotion && boot.animate) {
    const curtain = document.createElement('div')
    curtain.className = 'boot-iris'
    curtain.setAttribute('aria-hidden', 'true')
    document.body.append(curtain)
    const close = boot.animate([
      { clipPath: 'circle(75vmax)' }, { clipPath: 'circle(0vmax)' },
    ], { duration: 180, easing: 'steps(8, end)', fill: 'forwards' })
    // The curtain sits under the title until the circle has closed.
    await close.finished.catch(() => {})
    flushSync(() => createRoot(root).render(<React.StrictMode><App bootTime={bootTime} /></React.StrictMode>))
    boot.remove()
    const open = curtain.animate([
      { width: '0vmax', height: '0vmax' }, { width: '150vmax', height: '150vmax' },
    ], { duration: 300, easing: 'steps(12, end)', fill: 'forwards' })
    await open.finished.catch(() => {})
    curtain.remove()
  } else {
    boot.remove()
    createRoot(root).render(<React.StrictMode><App bootTime={bootTime} /></React.StrictMode>)
  }
  root.inert = false
  root.classList.add('game-ready')
  root.focus({ preventScroll: true })
}, { once: true })

const mintParams = new URLSearchParams(location.search)
const isScuphExchange = mintParams.get('testmint') === '1' && mintParams.get('mode') !== 'direct'
if (mintParams.get('testmint') === '1') {
  document.getElementById('game-boot').remove()
  root.inert = false
  root.classList.add('game-ready')
  createRoot(root).render(isScuphExchange
    ? <DepositCheckout petId={Math.max(1, Math.min(2222, Number(mintParams.get('pet')) || 1))} />
    : <SepoliaMint />)
} else setTimeout(() => {
  const house = profile().name
  if (house) document.getElementById('boot-greeting').textContent = `Hello, House of ${house}.`
  if (challenge()) startButton.textContent = 'Open friend challenge →'
  else if (sharedCompanion()) {
    const pet=petFor(sharedCompanion())
    document.getElementById('boot-greeting').textContent = `Meet ${pet.name} · #${String(pet.id).padStart(4,'0')}`
  }
  document.getElementById('boot-loading').hidden = true
  document.getElementById('boot-welcome').hidden = false
  const startOnEnter=event=>{
    if(event.key==='Enter' && event.target===document.body)startButton.click()
  }
  window.addEventListener('keydown',startOnEnter)
  startButton.addEventListener('click',()=>window.removeEventListener('keydown',startOnEnter),{once:true})
}, reducedMotion ? 0 : Math.max(0, 350 - (performance.now() - bootStart)))
