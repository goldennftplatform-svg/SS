import React, { useEffect, useState } from 'react'
import { profile, saveName, riderBests, modes, leaderboardModes, BUSINESS_BOARD, challenge, challengeURL, syncBoard, onlineRanks } from '../game/riders.js'
import { businessMargin, businessMoney } from '../game/business.js'

export default function RiderBoard({ back, play, records, business, onBusiness, embedded = false }) {
  const rival = challenge()
  const [rider, setRider] = useState(profile)
  const [name, setName] = useState(rider.name)
  const [mode, setMode] = useState(rival?.mode || BUSINESS_BOARD)
  const [board, setBoard] = useState({ rows: [], state: 'loading' })
  const [notice, setNotice] = useState('')
  const [link, setLink] = useState('')
  const bests = riderBests(records, rider.best)
  const businessMode = mode === BUSINESS_BOARD
  const profit = business?.jobs > 0 ? business.profit : undefined
  const currentScore = businessMode ? profit : bests[mode]
  const format = amount => businessMode ? businessMoney(amount) : `${amount.toLocaleString()} pts`
  const challengeScore = rival?.mode === mode ? rival : null

  useEffect(() => {
    if (!onlineRanks) return
    let active = true
    setBoard({ rows: [], state: 'loading' })
    syncBoard(mode, records, profit).then(rows => {
      if (active) setBoard({ rows, state: 'ready' })
    }).catch(() => {
      if (active) setBoard({ rows: [], state: 'error' })
    })
    return () => { active = false }
  }, [mode, records, rider, profit])

  function chooseBoard(id) { setMode(id); setLink(''); setNotice('') }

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
    const url = challengeURL(mode, currentScore)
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

      <h2>Business leaderboard</h2>
      <p>Ranked by total profit after operating costs. Losses reduce your ranking. Figures are simulated, with no cash value.</p>
      <ul className="rider-records"><li>
        <button aria-pressed={businessMode} onClick={()=>chooseBoard(BUSINESS_BOARD)}>
          <span>Lifetime operating profit · simulated USD</span>
          <strong>{profit == null ? 'No business results yet' : businessMoney(profit)}</strong>
          {profit!=null&&<small>{business.jobs} jobs · {businessMargin(profit,business.collected)} margin · {businessMoney(profit/business.jobs)} per job</small>}
        </button>
      </li></ul>
      <h2>Dispatch personal bests</h2>
      <ul className="rider-records">
        {Object.entries(modes).map(([id, label]) => <li key={id}>
          <button aria-pressed={mode === id} onClick={() => chooseBoard(id)}>
            <span>{label}</span><strong>{bests[id] == null ? 'No score yet' : `${bests[id].toLocaleString()} pts`}</strong>
          </button>
        </li>)}
      </ul>
      {challengeScore && <p>Friend challenge: <strong>{challengeScore.nickname} · {format(challengeScore.points)}{businessMode?' simulated profit':''}</strong></p>}
      {onlineRanks && <>
        <h2>Community top 20 · {leaderboardModes[mode]}</h2>
        <p>Community scores are self-reported. Use Empire HQ for verified Daily Dispatch rankings.</p>
        {board.state === 'loading' ? <p>Loading rankings…</p>
          : board.state === 'error' ? <p>Shared rankings could not load. Your score is saved here.</p>
          : board.rows.length ? <ol>{board.rows.map((row, index) => <li key={index}>{row.nickname} <b>{format(row.points)}</b></li>)}</ol>
          : <p>No scores posted for this mode yet.</p>}
      </>}
      <div className="rider-actions">
        {businessMode ? onBusiness&&<button onClick={onBusiness}>Open Business Ledger →</button> : <button onClick={() => play(mode)}>Play {modes[mode]} →</button>}
        <button disabled={!rider.name || currentScore == null} onClick={share}>Challenge a friend ↗</button>
        {!embedded && <button onClick={back}>Back to dispatch</button>}
      </div>
      {link && <input aria-label="Challenge link" value={link} readOnly onFocus={e => e.target.select()}/>}
      <p role="status">{notice}</p>
    </main>
  </section>
}
