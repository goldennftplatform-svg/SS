import mainThemeUrl from '../assets/audio/main-theme.ogg?inline'
import gameThemeUrl from '../assets/audio/game-theme.ogg?inline'

// Procedural 8-bit SFX. Music uses two small compressed loops (v2 main, v1 game).
const MUTE_KEY = 'scuph-safari-muted'
const TRACKS = {
  main: mainThemeUrl,
  route: gameThemeUrl,
  yard: gameThemeUrl,
  urgent: gameThemeUrl,
}

class Chiptune {
  constructor() {
    this.ctx = null
    this.music = null
    this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1'
    this.trackName = 'main'
    this.listeners = new Set()
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  emit() { this.listeners.forEach((fn) => fn(this.muted)) }

  init() {
    if (this.ctx || typeof window === 'undefined') return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.5
    this.master.connect(this.ctx.destination)
    this.sfx = this.ctx.createGain()
    this.sfx.gain.value = 0.55
    this.sfx.connect(this.master)
    const len = Math.floor(this.ctx.sampleRate * 0.4)
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  }

  ensureMusic() {
    if (this.music || typeof Audio === 'undefined') return
    this.music = new Audio()
    this.music.loop = true
    this.music.preload = 'auto'
    this.music.volume = 1.0 // volume baked to ~60% in the audio files
    this.music._track = ''
    this.setMusicSrc(this.trackName)
  }

  setMusicSrc(name) {
    if (!this.music) return
    const next = TRACKS[name] ? name : 'main'
    if (this.music._track === next) return
    this.music._track = next
    this.music.src = TRACKS[next]
    this.music.currentTime = 0
  }

  wake() {
    this.init()
    if (!this.ctx) return
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    if (!this.muted) this.playMusic()
  }

  toggleMute() {
    this.muted = !this.muted
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0') } catch { /* ignore */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02)
    if (this.muted) this.stopMusic(); else this.playMusic()
    this.emit()
  }

  // main = v2, route/yard/urgent (game modes) = v1
  setTrack(name) {
    const next = TRACKS[name] ? name : 'main'
    if (next === this.trackName) return
    this.trackName = next
    if (!this.music) return
    const wasPlaying = !this.music.paused
    this.setMusicSrc(next)
    if (wasPlaying && !this.muted) this.music.play().catch(() => {})
  }

  setLevel() { /* intensity handled by track selection */ }

  playMusic() {
    this.ensureMusic()
    if (!this.music || this.muted) return
    this.setMusicSrc(this.trackName)
    if (this.music.paused) this.music.play().catch(() => {})
  }

  stopMusic() {
    if (this.music && !this.music.paused) this.music.pause()
  }

  // ---- sound effects (no samples, no voices) ----
  voice(freq, at, dur, type = 'square', vol = 0.2, bus = this.sfx, glide = null) {
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, at)
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + dur)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(vol, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(bus)
    o.start(at)
    o.stop(at + dur + 0.02)
  }

  hit(at, dur = 0.05, vol = 0.12, highpass = 6000) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const f = this.ctx.createBiquadFilter()
    f.type = 'highpass'; f.frequency.value = highpass
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(vol, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    src.connect(f).connect(g).connect(this.sfx)
    src.start(at); src.stop(at + dur + 0.01)
  }

  sfxTone(freq, dur, type = 'square', vol = 0.22, delay = 0, glide = null) {
    if (!this.ctx || this.muted) return
    this.voice(freq, this.ctx.currentTime + delay, dur, type, vol, this.sfx, glide)
  }

  blip(pitch = 1) { this.sfxTone(360 * pitch, 0.045, 'square', 0.09) }
  scoop() { [466, 622, 784].forEach((f, i) => this.sfxTone(f, 0.07, 'square', 0.16, i * 0.045)) }
  coin() { [784, 1175].forEach((f, i) => this.sfxTone(f, 0.11, 'square', 0.15, i * 0.07)) }
  tap() { this.sfxTone(520, 0.035, 'square', 0.08) }
  phase() { [523, 659, 784, 1047].forEach((f, i) => this.sfxTone(f, 0.09, 'triangle', 0.15, i * 0.06)) }
  combo(tier = 1) { const base = 500 + tier * 90; [base, base * 1.25, base * 1.5].forEach((f, i) => this.sfxTone(f, 0.1, 'square', 0.13, i * 0.05)) }
  hurt() { this.sfxTone(240, 0.2, 'sawtooth', 0.18, 0, 80) }
  dog() { this.sfxTone(700, 0.08, 'square', 0.14); this.sfxTone(560, 0.1, 'square', 0.12, 0.09) }
  fanfare() { [466, 587, 698, 932, 1175].forEach((f, i) => this.sfxTone(f, 0.18, i % 2 ? 'triangle' : 'square', 0.16, i * 0.1)) }
  select() { this.sfxTone(660, 0.06, 'square', 0.12); this.sfxTone(880, 0.08, 'square', 0.1, 0.05) }
}

export const audio = new Chiptune()
