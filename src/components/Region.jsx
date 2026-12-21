import React, { useRef, useState } from 'react'
import { cities, roads, count, open, owned, neighbors, dividend, flyerCost } from '../game/region.js'
import { CHARACTERS, SERVICES } from '../data/gameData.js'
import CharacterSprite from './CharacterSprite.jsx'
import Install from './Install.jsx'
import './region.css'
import colors from '../data/palette.json'
import { getRealmForCity } from '../data/olympusAssets.js'
import TrialToggle from './TrialToggle.jsx'
import { characterById, progressToNextLevel } from '../game/engine.js'
import { businessMoney } from '../game/business.js'

const missions = { yard: '🚜 Yard refresh', route: '⚡ eBike route', urgent: '🚨 Rush cleanup', mower: '🌱 Mower Maze', walk:'🐕 Pack Walk', fetch:'🎾 Fetch Relay' }
const emojiFor = { yard: '🍂', route: '🚲', urgent: '🚨' }

// Bisect the atlas between towns to draw adjoining claimable districts.
function district(c) {
  let p = [[0, 0], [1040, 0], [1040, 646], [0, 646]]
  for (const d of cities.filter((x) => x !== c)) {
    const side = ([x, y]) => (x - (c.x + d.x) / 2) * (d.x - c.x) + (y - (c.y + d.y) / 2) * (d.y - c.y)
    p = p.flatMap((a, i) => {
      const b = p[(i + 1) % p.length], u = side(a), v = side(b)
      return [...(u <= 0 ? [a] : []), ...(u * v < 0 ? [[a[0] + (b[0] - a[0]) * u / (u - v), a[1] + (b[1] - a[1]) * u / (u - v)]] : [])]
    })
  }
  return p.map((v) => v.join(',')).join(' ')
}
const polygons = cities.map(district)

export default function Region({ save, id, select, onJob, onFlyer, onHQ, onBoard,onShowDialogue, onAcademy, onBusiness, onTrialChange, muted, onToggleSound, embedded=false }) {
  const [zoom, setZoom] = useState(1)
  const box = useRef(null)
  const c = cities[id]
  const available = open(save, id)
  const claimed = owned(save, id)
  const branches = cities.filter((n) => owned(save, n.id))
  const stars = save.totalStars || 0
  const nextChar = CHARACTERS.find((x) => x.unlockLevel > save.level)
  const nextService = SERVICES.find((x) => x.unlockLevel > save.level)
  const nextUnlock = nextChar || nextService
  const careerXp = progressToNextLevel(save.xp,save.level)
  const campaignPct = Math.round((branches.length / cities.length) * 100)
  const contract = save.contract
  const contractCity = contract ? cities[contract.city] : null
  const townBusiness = save.business?.towns[id]
  const recurring = save.recurringCustomers?.[id]

  function locate(n) {
    select(n.id)
    const el = box.current
    if (el && zoom > 1) el.scrollTo({ left: el.scrollWidth * n.x / 1040 - el.clientWidth / 2, top: el.scrollHeight * n.y / 646 - el.clientHeight / 2 })
  }
  React.useEffect(() => {
    const el = box.current
    if (el && zoom > 1) { el.scrollLeft = el.scrollWidth * c.x / 1040 - el.clientWidth / 2; el.scrollTop = el.scrollHeight * c.y / 646 - el.clientHeight / 2 }
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className={(embedded?"atlas atlas-embedded":"atlas")+" realm-bg "+(getRealmForCity(id)?.bgClass||"realm-golden-acropolis")} style={Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--${k}`, v]))}>
      <div className="realm-overlay" aria-hidden="true"/><header>
        <div className="atlas-title">
          <div className="atlas-hero"><CharacterSprite className="scoop-knight" character={characterById(save.activeCharacter)} pose="ride" /></div>
          <div>
            <small><span className="brand-pip" /> SCŪPH SAFARI　/　CAMPAIGN 01</small>
            <h1>Age of <em>Olympus</em></h1>
            <p className="atlas-sub">Eight realms. One heroic cleanup. No mess left behind.</p>
          </div>
        </div>
        <div className="atlas-actions">
          <button className="sound-mini" onClick={onToggleSound} aria-label="Toggle sound">{muted ? '🔇' : '🎵'}</button>
          <Install />
          <button onClick={onBoard}>🏆 Rider leaderboard</button>
          <button onClick={onHQ}>Crew & HQ ↗</button>
          {onAcademy&&<button onClick={onAcademy}>Free Business Sprint ↗</button>}
        </div>
      </header>

      <section className="tracker-strip" aria-label="Campaign progress">
        <div className="tracker-main">
          <span className="tracker-label">🏁 CAMPAIGN PROGRESS</span>
          <div className="tracker-bar"><i style={{ width: `${campaignPct}%` }} /></div>
          <b>{branches.length}/{cities.length} branches · {campaignPct}%</b>
        </div>
        <div className="tracker-chip"><span>⭐</span><b>Lv {save.level}</b><small>{careerXp.label}</small></div>
        <div className="tracker-chip"><span>🪙</span><b>{save.coins}</b><small>game coins</small></div>
        <div className="tracker-chip"><span>🌟</span><b>{save.reputation.toFixed(1)}</b><small>reputation</small></div>
        <div className="tracker-chip"><span>🔥</span><b>{save.streak || 1}×</b><small>streak</small></div>
        <div className="tracker-chip"><span>⭐</span><b>{stars}</b><small>stars</small></div>
        <div className="tracker-chip"><span>🦴</span><b>{save.bones}</b><small>bones</small></div>
      </section>

      <section className="atlas-layout">
        <div className="map-shell">
          <div className="map-tools">
            <b>🗺️ WASHINGTON · FIELD ATLAS</b>
            <span className="map-tools-note">{zoom > 1 ? 'Scroll the zoomed map · − to fit' : 'Tap a town to dispatch'}</span>
            <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - .5)}>−</button>
            <button aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(zoom + .5)}>+</button>
          </div>
          <div className={`map-scroll${zoom > 1 ? ' is-zoomed' : ''}`} ref={box}>
            <svg viewBox="0 0 1040 646" style={{ width: `${zoom * 100}%` }} aria-label="Interactive South Sound territory map">
              <defs>
                <pattern id="pines" width="34" height="28" patternUnits="userSpaceOnUse">
                  <path d="M8 19v-3H4l4-5H6l4-7 4 7h-2l4 5h-4v3zm15 5v-3h-4l3-4h-2l4-6 4 6h-2l3 4h-4v3z" fill="#9ab785" opacity=".27"/>
                  <path d="M10 8h1v8h-1zm14 7h1v6h-1z" fill="#d3d5a0" opacity=".22"/>
                </pattern>
                <pattern id="water" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="var(--fjord)" /><circle cx="4" cy="4" r="1" fill="#57759a" /></pattern>
              </defs>
              <rect width="1040" height="646" fill="var(--terrain)" />
              {cities.map((n) => <polygon key={n.id} points={polygons[n.id]} className={owned(save, n.id) ? 'district owned' : open(save, n.id) ? 'district available' : 'district'} onClick={() => select(n.id)} />)}
              <path d="M0 0H458L402 79 419 116 389 162 404 202 352 263 330 237 346 190 310 208 280 274 237 263 251 211 216 239 181 324 135 355 157 392 108 458 81 439 117 373 93 370 53 456 62 520 36 573 27 548 29 489 0 510Z" fill="url(#water)" stroke="#51678e" strokeWidth="2" />
              <g pointerEvents="none">
                <path d="M1040 300 995 330 942 390 855 423 802 475 687 512 566 646h474Z" fill="url(#pines)" />
                <path d="M768 578l46-32 16 12 40-45 48 36 22-20 66 54v28H768z" fill="#61596f" opacity=".65"/>
                <path d="M848 538l22-25 29 22-18-2-10-7-10 10z" fill="#c1bac1" opacity=".63"/>
                <path d="M1040 371l-70 17-29 36-48 13-31 27-68 9" fill="none" stroke="#719ca5" strokeWidth="4" opacity=".62"/>
              </g>
              <text x="98" y="148" transform="rotate(-22 98 148)" className="geo-label">PUGET SOUND</text>
              <text x="730" y="544" className="geo-label">CASCADE FOOTHILLS</text>
              <g className="compass" transform="translate(976 96)"><circle r="30" fill="none" stroke="var(--border)" /><path d="M0-24 6 0 0 24-6 0Z" fill="var(--lime)" /><text y="-36" textAnchor="middle" className="geo-label">N</text></g>
              {roads.map(([a, b]) => {
                const live = owned(save, a) || owned(save, b)
                return <g key={`${a}-${b}`}>
                  <path d={`M${cities[a].x} ${cities[a].y}L${cities[b].x} ${cities[b].y}`} stroke={live ? 'var(--mint)' : '#71809e'} strokeWidth="2.5" strokeDasharray={live ? undefined : '4 5'} />
                  <text x={(cities[a].x + cities[b].x) / 2} y={(cities[a].y + cities[b].y) / 2 + 5} textAnchor="middle" className="road-paw">{live ? '🐾' : '·'}</text>
                </g>
              })}
              {cities.map((n) => {
                const isOwned = owned(save, n.id), isOpen = open(save, n.id)
                const progress = count(save, n.id) / n.goal
                return <g key={n.id} className={`town-pin ${id === n.id ? 'selected' : ''}`} tabIndex="0" role="button"
                  aria-label={`${n.name}, ${isOwned ? 'branch' : isOpen ? 'available' : 'locked'}`}
                  onClick={() => select(n.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.id) } }}>
                  <circle cx={n.x} cy={n.y} r="24" fill="transparent" />
                  {id === n.id && <circle cx={n.x} cy={n.y} r="18" fill="none" stroke="var(--iris)" strokeWidth="3" className="pin-ring" />}
                  {isOpen && !isOwned && <text x={n.x + 20} y={n.y - 16} className="pin-spark">✨</text>}
                  {isOwned && <text x={n.x + 17} y={n.y - 14} className="pin-flag">🚩</text>}
                   <g transform={`translate(${n.x},${n.y})`} fill={isOwned ? 'var(--mint)' : isOpen ? 'var(--lime)' : 'var(--mist)'}>
                     <path d="M-10-7 0-12 11-7 1-2z"/><path d="M-10-7 1-2v13l-11-5z"/><path d="M1-2 11-7V6L1 11z"/><path d="M1-2 11-7V6L1 11z" fill="#19253a" opacity=".4"/>
                   </g>
                  <text x={n.x} y={n.y + 4} textAnchor="middle" fill="var(--midnight)" fontSize="12">{isOwned ? '⚑' : n.id === 19 ? '★' : '•'}</text>
                  <circle cx={n.x} cy={n.y} r="13" fill="none" stroke={isOwned ? 'var(--mint)' : 'var(--lime)'} strokeWidth="2.5"
                    strokeDasharray={`${progress * 82} 82`} transform={`rotate(-90 ${n.x} ${n.y})`} opacity={isOpen ? 1 : 0} />
                  <text x={n.x} y={n.y + 34} textAnchor="middle" className="town-label">{n.name}</text>
                  {isOpen && <text x={n.x} y={n.y + 47} textAnchor="middle" className="town-need">{emojiFor[n.special]} {count(save, n.id)}/{n.goal}</text>}
                </g>
              })}
            </svg>
          </div>
          <footer><span>● Open market</span><span>⚑ Your branch</span><span>• Unreached</span><span>◎ Selected</span><span>🐾 Active road</span></footer>
        </div>

        <aside>
          <div className="contract-card" onClick={() => contract && onShowDialogue?.('contractHint', { city: contractCity?.name, goal: contract?.label, reward: contract?.reward })} role="button" tabIndex="0">
            <small>📋 DAILY CONTRACT</small>
            <b>{contract?.label || 'Scooping contract'}</b>
            <span>{contractCity?.name || 'Maple Valley'} · {contract?.progress || 0}/{contract?.goal || 1}</span>
            <div className="contract-bar"><i style={{ width: `${Math.round(((contract?.progress || 0) / (contract?.goal || 1)) * 100)}%` }} /></div>
            <strong>+{contract?.reward || 0} 🪙 bonus</strong>
          </div>

            <small>🚲 BIKE DISPATCH · RIDE → PARK → SERVICE</small>
          <div className="ledger"><b>{branches.length}/{cities.length} branches</b><b>{save.coins} game coins</b></div>
          <p>{owned(save, 19) ? '★ Olympia secured! Fill the remaining districts to own the whole region.' : 'Campaign goal: claim the Throne of Hercules in Olympia.'}</p>

          <hr />
          <small>{(getRealmForCity(id)?.name || "REALM").toUpperCase()} · {claimed ? 'SECURED' : available ? 'HERO DISPATCH' : 'READY'}</small>
          <h2>{c.name} <span className="h2-emoji">{emojiFor[c.special]}</span></h2>
          <i>{c.hood}</i>
          <p className="realm-tag">🏛️ {getRealmForCity(id)?.name}</p>
          <p>{count(save, id)} / {c.goal} regular customers</p>
          <progress value={count(save, id)} max={c.goal} />
          {townBusiness&&<p>Simulated town profit: <strong>{businessMoney(townBusiness.collected-townBusiness.costs)}</strong> across {townBusiness.jobs} jobs</p>}
          <p>{recurring?.active?`Recurring customer · ${recurring.visits} renewals`:`Recurring contract · ${recurring?.modes.length??0}/2 distinct dispatches with 2★ and $35 profit`}</p>
          {available ? <>
            <p>{claimed ? `Your network awards ${dividend(save)} bonus game coins per completed job.` : `Win ${c.goal - count(save, id)} more to plant a flag. Each star earns a regular.`}</p>
            {onTrialChange&&<TrialToggle enabled={save.settings.trials===true} onChange={onTrialChange}/>}
            {Object.entries(missions).sort(([a], [b]) => Number(b === c.special) - Number(a === c.special)).map(([type, label]) => (
              <button key={type} onClick={() => onJob(type)}>{label}{type === c.special ? ' · Local demand +1' : ''} →</button>
            ))}
            {!claimed && id !== 0 && <button disabled={save.coins < flyerCost} onClick={onFlyer}>📣 Send flyers · {flyerCost} coins / +1 regular</button>}
          </> : <p>Dispatch a hero to this realm.</p>}
          {onBusiness&&<button onClick={onBusiness}>Business Ledger ↗</button>}

          {nextUnlock && <><hr /><small>NEXT UNLOCK · LEVEL {nextUnlock.unlockLevel}</small>
            <div className="unlock-row"><span>{nextChar ? nextChar.sprite : nextService.icon}</span><b>{nextChar?.name || nextService.name}</b></div>
            <div className="unlock-bar"><i style={{ width: `${careerXp.pct}%` }} /></div></>}

          <hr /><small>RECENT DISPATCHES</small>
          <ul className="event-log">
            {(save.eventLog || []).length === 0 && <li>No dispatches yet. Your legend starts here.</li>}
            {(save.eventLog || []).slice(0, 3).map((e, i) => <li key={`${e.at}-${i}`}>{e.text}</li>)}
          </ul>

          <hr /><small>CONNECTING REALMS</small>
          <div className="road-links">{neighbors(id).map((i) => <button key={i} onClick={() => locate(cities[i])}>{cities[i].name} ↗</button>)}</div>
        </aside>
      </section>
    </main>
  )
}
