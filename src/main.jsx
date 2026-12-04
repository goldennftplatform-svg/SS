import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import './styles2.css'
import './components/blockWorld.css'
import { audio } from './audio/chiptune.js'
import { challenge, profile } from './game/riders.js'

if(import.meta.env.PROD && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js').then(async (reg) => {
      // Check immediately and hourly so a new deploy replaces the cached build.
      await reg.update().catch(() => {})
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
    }).catch(console.warn)
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'scuph-update') location.reload()
    })
  })
}

const root = document.getElementById('root')
const startButton = document.getElementById('boot-start')
const bootStart = performance.getEntriesByName('scuph-boot', 'mark')[0]?.startTime ?? 0
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

startButton.addEventListener('click', () => {
  audio.wake()
  audio.select()
  document.getElementById('game-boot').remove()
  root.inert = false
  root.classList.add('game-ready')
  root.focus({ preventScroll: true })
  createRoot(root).render(<React.StrictMode><App /></React.StrictMode>)
}, { once: true })

setTimeout(() => {
  const house = profile().name
  if (house) document.getElementById('boot-greeting').textContent = `Hello, House of ${house}.`
  if (challenge()) startButton.textContent = 'Open friend challenge →'
  document.getElementById('boot-loading').hidden = true
  document.getElementById('boot-welcome').hidden = false
  startButton.focus({ preventScroll: true })
}, reducedMotion ? 0 : Math.max(0, 1150 - (performance.now() - bootStart)))
