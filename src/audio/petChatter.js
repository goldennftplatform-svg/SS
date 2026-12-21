import { audio } from './chiptune.js'

// Wave, pitch in Hz, syllable spacing, pitch bend, melodic steps.
const voices = {
  Dog: ['square', 245, .085, .81, [0, 5, 2, 7]],
  Cat: ['triangle', 435, .095, 1.32, [5, 0, 7, 3]],
  Rabbit: ['sine', 655, .058, .86, [0, 4, 9, 4]],
  Fox: ['square', 365, .067, 1.17, [0, 7, 3, 10]],
  Capybara: ['triangle', 172, .133, .77, [0, 2, -3, 0]],
  Raccoon: ['sawtooth', 215, .076, .68, [3, -2, 5, 0]],
  Axolotl: ['sine', 355, .105, 1.58, [0, 3, 8, 0]],
  Mythic: ['triangle', 295, .121, 1.06, [0, 7, 12, 4]],
  Parrot: ['sawtooth', 480, .063, 1.21, [7, 0, 7, 12]],
  Otter: ['sine', 410, .081, .65, [0, 9, 5, 2]],
}

export function petChatter(id, species, mixer = audio) {
  const [wave, hz, beat, bend, steps] = voices[species] || voices.Dog
  const pitch = hz * (.9 + (id * 137 % 2227) / 11135)
  const pace = beat * (.92 + (id * 31 % 101) / 625)
  const playing = new Set()
  let next = 0, index = 0
  function stop() {
    for (const node of playing) node.stop()
    playing.clear()
    next = index = 0
  }
  function speak(text) {
    const ctx = mixer.ctx
    if (!ctx || mixer.muted || ctx.state !== 'running') return
    next = Math.max(next, ctx.currentTime)
    // Keep bursts short even when a streamed answer arrives in one packet.
    const words = text.match(/[\p{L}\d]+[,.!?:;…]*/gu) || []
    for (const [i, word] of words.entries()) {
      if (next > ctx.currentTime + .32) break
      const last = next + pace > ctx.currentTime + .32 || i === words.length - 1
      const mark = (last ? text.trim() : word).slice(-1)
      const start = next
      const end = start + pace * .76
      const freq = pitch * 2 ** ((steps[index++ % steps.length] + word.length % 3) / 12)
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = wave
      osc.frequency.setValueAtTime(freq, start)
      osc.frequency.exponentialRampToValueAtTime(freq * (mark === '?' ? 1.65 : mark === '!' ? 1.4 : bend), end)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(wave === 'square' ? .12 : .2, start + .005)
      gain.gain.exponentialRampToValueAtTime(.0001, end)
      osc.connect(gain)
      gain.connect(mixer.sfx)
      playing.add(osc)
      osc.onended = () => { playing.delete(osc); osc.disconnect(); gain.disconnect() }
      osc.start(start)
      osc.stop(end)
      next += pace + (/[.!?…]/.test(mark) ? .13 : /[,;:]/.test(mark) ? .07 : 0)
    }
  }
  return { speak, stop }
}
