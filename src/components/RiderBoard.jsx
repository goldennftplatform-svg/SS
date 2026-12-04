import React, { useEffect, useState } from 'react'
import { profile, saveName, riderBests, modes, challenge, challengeURL, syncBoard, onlineRanks } from '../game/riders.js'

export default function RiderBoard({ back, play, records, embedded = false }) {
  const rival = challenge()
  const [rider, setRider] = useState(profile)
  const [name, setName] = useState(rider.name)
  const [mode, setMode] = useState(rival?.mode || 'route')
  const [board, setBoard] = useState({ rows: [], state: 'loading' })
  const [notice, setNotice] = useState('')
  const [link, setLink] = useState('')
  const bests = riderBests(records, rider.best)
  const challengeScore = rival?.mode === mode ? rival : null

  useEffect(() => {
    if (!onlineRanks) return
    let active = true
    setBoard({ rows: [], state: 'loading' })
    syncBoard(mode, records).then(rows => {
      if (active) setBoard({ rows, state: 'ready' })
    }).catch(() => {
      if (active) setBoard({ rows: [], state: 'error' })
    })
    return () => { active = false }
  }, [mode, records, rider])

  function submit(event) {
    event.preventDefault()
    try {
      const next = saveName(name.trim(), records)
      setRider(next)
      setName(next.name)
      setLink('')
      setNotice(`Saved as ${next.name}.`)
    } catch (error) { setNotice(error.message) }
  }

  async function share() {
    const url = challengeURL(mode, bests[mode])
    setLink(url)
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Challenge link copied.')
    } catch { setNotice('Copy the challenge link below.') }
  }

  return <section className={embedded ? 'mow-mode rider-board rider-embedded' : 'mow-mode rider-board'}>
    <header><button onClick={back}>← Map</button><b>SCUPH · RIDER CLUB</b></header>
    <main>
      <h1>{rider.name ? `${rider.name}’s record` : 'Name your rider'}</h1>
      <form onSubmit={submit}>
        <label>Rider nickname <input required minLength={2} maxLength={16} value={name} placeholder="e.g. CedarFox" autoComplete="off" onChange={e => setName(e.target.value)}/></label>
        <button>{rider.name ? 'Save nickname' : 'Save rider'}</button>
      </form>
      <p>{onlineRanks ? 'Your nickname is public once you post a score.' : 'Your nickname and records are saved in this browser. Shared rankings are offline.'}</p>

      <h2>Personal bests</h2>
      <ul className="rider-records">
        {Object.entries(modes).map(([id, label]) => <li key={id}>
          <button aria-pressed={mode === id} onClick={() => { setMode(id); setLink(''); setNotice('') }}>
            <span>{label}</span><strong>{bests[id] == null ? 'No score yet' : `${bests[id].toLocaleString()} pts`}</strong>
          </button>
        </li>)}
      </ul>
      {challengeScore && <p>Friend challenge: <strong>{challengeScore.nickname} · {challengeScore.points.toLocaleString()} pts</strong></p>}
      {onlineRanks && <>
        <h2>Shared top 20 · {modes[mode]}</h2>
        {board.state === 'loading' ? <p>Loading rankings…</p>
          : board.state === 'error' ? <p>Shared rankings could not load. Your score is saved here.</p>
          : board.rows.length ? <ol>{board.rows.map((row, index) => <li key={index}>{row.nickname} <b>{row.points.toLocaleString()} pts</b></li>)}</ol>
          : <p>No scores posted for this mode yet.</p>}
      </>}
      <div className="rider-actions">
        <button onClick={() => play(mode)}>Play {modes[mode]} →</button>
        <button disabled={!rider.name || bests[mode] == null} onClick={share}>Challenge a friend ↗</button>
        {!embedded && <button onClick={back}>Back to dispatch</button>}
      </div>
      {link && <input aria-label="Challenge link" value={link} readOnly onFocus={e => e.target.select()}/>}
      <p role="status">{notice}</p>
    </main>
  </section>
}
