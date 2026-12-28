import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CompanionPortrait from './ListingBadges.jsx'
import CompanionShare from './CompanionShare.jsx'
import { oracleReply, oracleSuggestions } from '../game/fieldLogOracle.js'
import { personalReply } from '../game/companionVoice.js'
import { bondJournal, bondReply, chatProgress, savedNotes } from '../game/companionBond.js'
import { buildLiveMessages, isMoneyQuestion, normalizeHistory, wantsDepth } from '../game/fieldLogPrompt.js'
import { checkPublicUplink, streamPublicReply } from '../game/fieldLogUplink.js'
import { petChatter } from '../audio/petChatter.js'
import { audio } from '../audio/chiptune.js'
import './companionFieldLog.css'

const BASE = import.meta.env.BASE_URL
const LIVE_BASE = String(import.meta.env.VITE_LORE_API_URL || `${BASE}api/lore`).replace(/\/+$/, '')
// Netlify builds set VITE_LORE_API_URL to the same-origin function. A purely
// static host (GitHub Pages) falls back to a public hosted model, so the live
// chat still works online without Ollama or a machine of ours staying awake.
const CONFIGURED_LIVE = Boolean(import.meta.env.VITE_LORE_API_URL)
const PUBLIC_LIVE = !CONFIGURED_LIVE && import.meta.env.PROD
const FUNCTION_LIVE = CONFIGURED_LIVE || import.meta.env.DEV
const offlineLore = document.getElementById('offline-lore')
let bundled
const LIVE_ENABLED = !offlineLore && (FUNCTION_LIVE || PUBLIC_LIVE)
const tokenUrl = id => `${BASE}data/companion-lore/shards/${String(Math.floor((id - 1) / 100) + 1).padStart(2, '0')}.json`
const manifestUrl = `${BASE}data/companion-lore/manifest.json`

function shortHash(hash) {
  if (!hash) return ''
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`
}

export default function CompanionFieldLog({ pet, mastery, active, onEquip, onClose, onSaveNotes }) {
  const [canon, setCanon] = useState(null)
  const [canonState, setCanonState] = useState('loading')
  const [sealed, setSealed] = useState('')
  const [messages, setMessages] = useState([])
  const voice = useMemo(()=>petChatter(pet.id, pet.species.name), [pet.id, pet.species.name])
  const spoken = useRef({turn:0, text:''})
  useEffect(()=>{
    const unsubscribe = audio.onChange(muted=>{ if (muted) voice.stop() })
    return ()=>{ unsubscribe(); voice.stop() }
  }, [voice])
  useEffect(()=>{
    const reply = messages.at(-1)
    const text = reply?.role === 'assistant' ? reply.content : ''
    const previous = spoken.current
    const continuing = previous.turn === messages.length && text.startsWith(previous.text)
    if (!continuing) voice.stop()
    spoken.current = {turn:messages.length, text}
    if (text) voice.speak(text.slice(continuing ? previous.text.length : 0))
  }, [messages, voice])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [uplink, setUplink] = useState('checking')
  const [notice, setNotice] = useState(null)
  const [copied, setCopied] = useState(false)

  const streamRef = useRef(null)
  const revealRef = useRef(null)
  const logRef = useRef(null)
  const portraitRef = useRef(null)
  const closeRef = useRef(null)
  const mountedRef = useRef(true)
  const canonRef = useRef(null)

  // Canon is a static file, so the log always renders with no model running.
  useEffect(() => {
    let active = true
    canonRef.current = null
    setCanon(null)
    setCanonState('loading')
    setMessages([])
    setDraft('')
    setNotice(null)
    setSending(false)

    if(offlineLore){
      bundled ??= JSON.parse(offlineLore.textContent)
      const entry=bundled.entries.find(item=>item.tokenId===pet.id)
      canonRef.current=entry
      setCanon(entry)
      setCanonState(entry?'ready':'unavailable')
      setSealed(bundled.manifest.manifestHash)
      return
    }
    fetch(tokenUrl(pet.id), { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then(list => {
        const data = Array.isArray(list) ? list.find(entry => entry.tokenId === pet.id) : list
        if (!data) throw new Error('missing token')
        if (!active) return
        canonRef.current = data
        setCanon(data)
        setCanonState('ready')
      })
      .catch(() => {
        if (active) setCanonState('unavailable')
      })

    fetch(manifestUrl, { cache: 'no-store' })
      .then(response => (response.ok ? response.json() : null))
      .then(data => { if (active && data?.manifestHash) setSealed(data.manifestHash) })
      .catch(() => {})

    return () => { active = false }
  }, [pet.id])

  // A live uplink is optional. Without one the Field Log answers locally from
  // the sealed canon, so the feature still works on a static host.
  useEffect(() => {
    let active = true
    if (!LIVE_ENABLED) {
      setUplink('oracle')
      return undefined
    }
    setUplink('checking')
    const controller = new AbortController()
    const timer = window.setTimeout(() => { if (active) setUplink('oracle') }, 3500)
    const probe = PUBLIC_LIVE
      ? checkPublicUplink(controller.signal).then(ok => ({ ok }))
      : fetch(`${LIVE_BASE}/health`, { cache: 'no-store', signal: controller.signal })
        .then(response => (response.ok ? response.json() : null))
        .then(data => ({ ok: Boolean(data?.ok && data?.ollama !== false) }))
    probe
      .then(result => {
        if (!active) return
        window.clearTimeout(timer)
        setUplink(result.ok ? 'live' : 'oracle')
      })
      .catch(() => {
        if (!active) return
        window.clearTimeout(timer)
        setUplink('oracle')
      })
    return () => { active = false; window.clearTimeout(timer); controller.abort() }
  }, [pet.id])

  useEffect(() => {
    closeRef.current?.focus()
  }, [])
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      streamRef.current?.abort()
      if (revealRef.current) window.clearInterval(revealRef.current)
    }
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [messages])

  const suggestions = useMemo(() => oracleSuggestions(canon), [canon])
  const journal=useMemo(()=>canon && bondJournal(canon,mastery),[canon,mastery])
  const notes=savedNotes(mastery)
  const uploadLabel = uplink === 'live' ? 'Live uplink' : uplink === 'checking' ? 'Checking uplink' : 'Canon oracle'

  const appendOracle = useCallback((answer, delay = 260) => {
    if (revealRef.current) window.clearInterval(revealRef.current)
    setSending(true)
    setMessages(current => [...current, { role: 'assistant', content: '' }])
    const words = answer.split(' ')
    let shown = 0
    const start = () => {
      revealRef.current = window.setInterval(() => {
        shown = Math.min(words.length, shown + Math.max(3,Math.ceil(words.length/35)))
        const partial = words.slice(0, shown).join(' ')
        if (!mountedRef.current) {
          window.clearInterval(revealRef.current)
          return
        }
        setMessages(current => {
          const next = current.slice()
          next[next.length - 1] = { role: 'assistant', content: partial }
          return next
        })
        if (shown >= words.length) {
          window.clearInterval(revealRef.current)
          revealRef.current = null
          setSending(false)
        }
      }, 55)
    }
    window.setTimeout(() => { if (mountedRef.current) start() }, delay)
  }, [])

  const send = useCallback(async text => {
    const question = text.trim()
    if (!question || sending) return
    const activeCanon = canonRef.current
    if (!activeCanon) return
    audio.wake()

    // Notes are intentional, campaign-only memories. Never replay either side
    // of this exchange as context for a subsequent provider request.
    const noteCommand=question.match(/^remember that\b[\s,:-]*(.*)$/is)
    const recallNotes=/\b(what (?:did i (?:tell|ask) you|do you remember about me)|my notes|what have i told you)\b/i.test(question)
    if(noteCommand || recallNotes){
      const saved=savedNotes(mastery)
      let answer=saved.length?`You told me:\n${saved.map(note=>`“${note}”`).join('\n')}`:'I haven’t saved any notes yet. Start with “Remember that…”'
      if(noteCommand){
        const note=noteCommand[1].trim()
        if(!note || note.length>160)answer='Give me a note of 1–160 characters after “Remember that”.'
        else if(isMoneyQuestion(note))answer='I keep our notes about the story, not prices or ownership.'
        else if(saved.includes(note))answer='I already have that in our journal.'
        else if(saved.length>=3)answer='My three notes are full. Forget one in Our Story first.'
        else {
          onSaveNotes(pet.id,[...saved,note])
          answer='I’ll remember that. Ask me “What did I tell you?” next time.'
        }
      }
      setMessages([...messages,{role:'user',content:question,private:true},{role:'assistant',content:answer,private:true}])
      setDraft('')
      setNotice(null)
      return
    }
    const history = [...messages, { role: 'user', content: question }]
    setMessages(history)
    setDraft('')
    setNotice(null)
    const turn = Math.floor(history.length / 2)

    // Money questions are answered by the deterministic oracle on every path,
    // so no hosted model can invent a price or ownership claim.
    const memory=!isMoneyQuestion(question) && (bondReply(activeCanon,mastery,question) || personalReply(activeCanon,question,messages))
    if (memory || uplink !== 'live' || isMoneyQuestion(question)) {
      appendOracle(memory || oracleReply(activeCanon, question, turn))
      return
    }

    // Live path: stream from the optional model uplink, then degrade to the
    // local oracle if it fails mid-answer instead of leaving a dead bubble.
    setSending(true)
    setMessages([...history, { role: 'assistant', content: '' }])
    const controller = new AbortController()
    streamRef.current = controller
    let answer = ''
    let failed = false
    let timedOut = false
    const deadline = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, wantsDepth(question) ? 48000 : 28000)

    const applyDelta = delta => {
      answer += delta
      setMessages(current => {
        const next = current.slice()
        next[next.length - 1] = { role: 'assistant', content: answer }
        return next
      })
    }

    try {
      const recent=normalizeHistory(history.filter(message=>!message.private))
      if (!recent) throw new Error('Invalid conversation')
      if (PUBLIC_LIVE) {
        answer = await streamPublicReply(buildLiveMessages(activeCanon, recent, mastery), applyDelta, controller.signal)
      } else {
        const response = await fetch(`${LIVE_BASE}/${pet.id}/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ messages: recent, mastery:chatProgress(mastery) }),
          signal: controller.signal,
        })
        if (!response.ok || !response.body) throw new Error(`uplink ${response.status}`)
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let newline
          while ((newline = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, newline).trim()
            buffer = buffer.slice(newline + 1)
            if (!line) continue
            let packet
            try { packet = JSON.parse(line) } catch { continue }
            if (packet.delta) applyDelta(packet.delta)
            if (packet.error) throw new Error(packet.error)
          }
        }
      }
      if (!answer.trim()) failed = true
    } catch (caught) {
      if (caught.name !== 'AbortError' || timedOut) failed = true
    } finally {
      window.clearTimeout(deadline)
      streamRef.current = null
    }

    if (failed) {
      setUplink('oracle')
      setNotice('The live uplink dropped, so this answer came from the sealed canon on your device.')
      setMessages(history)
      appendOracle(oracleReply(activeCanon, question, turn), 120)
    } else {
      setSending(false)
    }
  }, [appendOracle, messages, pet.id, sending, uplink, mastery,onSaveNotes])

  const copyCanon = async () => {
    if (!canon) return
    const text = [
      `${pet.name} — ${canon.title}${canon.epithet ? `, ${canon.epithet}` : ''} · #${String(canon.tokenId).padStart(4, '0')}`,
      `Domain: ${canon.domain}`,
      `Temperament: ${canon.temperament}`,
      '',
      canon.origin,
      ...(canon.history || []).map(chapter=>`\n${chapter}`),
      '',
      canon.fieldLog,
      '',
      `Motto: ${canon.motto}`,
      sealed ? `Canon seal: ${sealed}` : '',
    ].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setNotice('Copying is blocked in this browser. Select the text instead.')
    }
  }

  return <div className="fieldlog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose?.() }}>
    <section className="fieldlog" role="dialog" aria-modal="true" aria-labelledby="fieldlog-title">
      <header className="fieldlog-head">
        <div>
          <div className="fieldlog-eyebrow">FIELD LOG · #{String(pet.id).padStart(4, '0')}</div>
          <h3 id="fieldlog-title">{pet.name}</h3>
          {canon && <p className="fieldlog-epithet">{canon.title}{canon.epithet ? ` · ${canon.epithet}` : ''}</p>}
        </div>
        <div className="fieldlog-head-actions">
          <span className={`fieldlog-uplink ${uplink}`} title={uplink === 'live' ? 'Connected to a live model uplink' : 'Answers composed from the sealed canon on this device'}>
            <i aria-hidden="true" />
            {uploadLabel}
          </span>
          <button className="ghost-btn" onClick={onClose} ref={closeRef}>Close</button>
        </div>
      </header>

      <div className="fieldlog-body">
        <div className="fieldlog-canon" ref={portraitRef}>
          <CompanionPortrait pet={pet} className="fieldlog-art" />

          {canonState === 'loading' && <p className="fieldlog-note">Opening the sealed canon…</p>}
          {canonState === 'unavailable' && <p className="fieldlog-note">
            This bundle does not include the sealed canon yet. Run <code>npm run lore:export</code>, then reload.
          </p>}

          {canon && <>
            <CompanionShare key={pet.id} pet={pet} motto={canon.motto} portraitRef={portraitRef}/>
            <section className="bond-book" aria-label="Our story">
              <div className="fieldlog-eyebrow">OUR STORY · {journal.unlocked}/4</div>
              <strong>{journal.rank} · {journal.count} {journal.count===1?'game':'games'}</strong>
              <div className="bond-track" aria-hidden="true">{journal.chapters.map(page=><i key={page.at} className={page.text?'earned':''}/>)}</div>
              <p className="fieldlog-note">{journal.next}. Finish a park round or an on-time job with {pet.name}.</p>
              {!active && <button className="ghost-btn" onClick={onEquip}>Choose {pet.name} as companion</button>}
              {journal.chapters.map((page,i)=>page.text?
                <details key={page.at}><summary>{i+1}. {page.title}</summary><p className="fieldlog-entry">{page.text}</p></details>:
                <span key={page.at}>{i+1}. {page.title} · {page.at} {page.at===1?'game':'games'}</span>)}
              {journal.memories.length>0 && <details>
                <summary>Recent memories</summary>
                {journal.memories.map((memory,i)=><p className="fieldlog-entry" key={i}>{memory}</p>)}
              </details>}
              <details>
                <summary>Your notes · {notes.length}/3</summary>
                <p className="fieldlog-entry">Type “Remember that…” in chat. Ask “What did I tell you?” to recall your notes. Saved with your campaign, including backups. Notes stay out of live model requests.</p>
                {notes.map((note,i)=><p key={i} className="fieldlog-entry">{note} <button className="ghost-btn" disabled={sending} onClick={()=>{
                  onSaveNotes(pet.id,notes.filter((_,index)=>index!==i))
                  setMessages(current=>current.filter(message=>!message.private))
                }}>Forget</button></p>)}
              </details>
              <small>Personal journal · saved with your campaign</small>
            </section>
            <dl className="fieldlog-facts">
              <div><dt>Domain</dt><dd>{canon.domain}</dd></div>
              <div><dt>Temperament</dt><dd>{canon.temperament}</dd></div>
              <div><dt>Traits</dt><dd>{[canon.traits?.species, canon.traits?.breed, canon.traits?.coat].filter(Boolean).join(' · ')}</dd></div>
            </dl>
            <blockquote className="fieldlog-quote">{canon.origin}</blockquote>
            {canon.history?.length>0 && <details className="fieldlog-history">
              <summary>Read {pet.name}’s origin story</summary>
              {canon.history.map((chapter,i)=><section key={i}>
                <h4>{['First memory','The turning point','What stayed with me'][i]}</h4>
                <p className="fieldlog-entry">{chapter}</p>
              </section>)}
            </details>}
            <p className="fieldlog-entry">{canon.fieldLog}</p>
            <p className="fieldlog-motto">“{canon.motto}”</p>
            {!!canon.tags?.length && <ul className="fieldlog-tags">
              {canon.tags.map(tag => <li key={tag}>{tag}</li>)}
            </ul>}
            <div className="fieldlog-provenance">
              <span>Canon seal</span>
              <code title={sealed || 'manifest unavailable'}>{sealed ? shortHash(sealed) : 'unavailable'}</code>
            </div>
            <button className="ghost-btn fieldlog-copy" onClick={copyCanon}>{copied ? 'Copied ✓' : 'Copy canon'}</button>
          </>}
        </div>

        <div className="fieldlog-chat">
          <div className="fieldlog-chat-head">
            <span className="fieldlog-eyebrow">ASK YOUR COMPANION</span>
            <small>{uplink === 'live' ? 'Companion voice + live chat.' : 'Companion voice · offline'}</small>
          </div>

          <div className="fieldlog-log" ref={logRef} role="log" aria-live="polite">
            {!messages.length && <div className="fieldlog-empty">
              <p>{canon ? personalReply(canon,'hello') : 'The trailhead is quiet.'}</p>
              <p className="fieldlog-note">Try one of these:</p>
              <div className="fieldlog-prompts">
                {['Do you remember me?',...suggestions].map(prompt => <button key={prompt} className="fieldlog-prompt" onClick={() => send(prompt)} disabled={sending}>{prompt}</button>)}
              </div>
            </div>}
            {messages.map((message, index) => <div key={index} className={`fieldlog-msg ${message.role}`}>
              <span>{message.role === 'user' ? 'You' : pet.name}</span>
              <p>{message.content || ''}</p>
            </div>)}
          </div>

          {notice && <div className="fieldlog-notice" role="status">{notice}</div>}

          <form className="fieldlog-compose" onSubmit={event => { event.preventDefault(); send(draft) }}>
            <label htmlFor="fieldlog-input">Your question</label>
            <div>
              <input id="fieldlog-input" value={draft} maxLength={1200}
                placeholder="Ask about the trail…"
                onChange={event => setDraft(event.target.value)} disabled={sending || canonState !== 'ready'} />
              <button className="primary-btn" disabled={sending || !draft.trim() || canonState !== 'ready'}>{sending ? 'Reading…' : 'Send'}</button>
            </div>
          </form>
          <p className="fieldlog-note fieldlog-disclaimer">
            {uplink === 'live'
              ? PUBLIC_LIVE ? 'Live chat sends recent messages to OVHcloud or AI Horde volunteers. Keep personal details private.' : 'Live replies use a hosted model and the sealed canon. Do not share personal information.'
              : 'Favorites are part of the game, separate from verified collectible traits.'}
          </p>
        </div>
      </div>
    </section>
  </div>
}
