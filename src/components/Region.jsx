import React, { useRef, useState } from 'react'
import { cities, roads, count, open, owned, neighbors, dividend, flyerCost, nextMarket, revealed, revealRadius, startDist } from '../game/region.js'
import { CHARACTERS, SERVICES } from '../data/gameData.js'
import CharacterSprite from './CharacterSprite.jsx'
import Install from './Install.jsx'
import './region.css'
import colors from '../data/palette.json'
import { getRealmForCity } from '../data/olympusAssets.js'
import TrialToggle from './TrialToggle.jsx'
import { characterById, progressToNextLevel } from '../game/engine.js'
import { businessMoney } from '../game/business.js'
import { isUnlocked } from '../game/firstRun.js'
import './campaign.css'

const missions = { yard: '🚜 Yard refresh', route: '⚡ eBike route', urgent: '🚨 Rush cleanup', mower: '🌱 Mower Maze', walk:'🐕 Pack Walk', fetch:'🎾 Fetch Relay' }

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
  const visible = revealed(save, id)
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
  const suggested = nextMarket(save)
  const left=c.goal-count(save,id)
  const radius = revealRadius(save)
  const revealedCount = cities.filter((n) => revealed(save, n.id)).length
  const home = cities[0]
  const isHome = id === 0
  const fogged = !visible
  const atlas=useRef(null)
  const customer=useRef(null)
  React.useLayoutEffect(()=>{
    atlas.current?.scrollIntoView?.({block:'start'})
  },[])
  function findCustomer(){
    if(!suggested) return
    locate(suggested)
    requestAnimationFrame(()=>{
      customer.current?.focus?.({preventScroll:true})
      customer.current?.scrollIntoView?.({block:'nearest'})
    })
  }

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
    <main ref={atlas} className={(embedded?"atlas atlas-embedded":"atlas")+" campaign realm-bg "+(getRealmForCity(id)?.bgClass||"realm-golden-acropolis")} style={Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--${k}`, v]))}>
      <div className="realm-overlay" aria-hidden="true"/><header>
        <div className="atlas-title">
          <div className="atlas-hero"><CharacterSprite className="scoop-knight" character={characterById(save.activeCharacter)} pose="ride" /></div>
          <div>
            <small><span className="brand-pip" /> SCŪPH SAFARI　/　CAMPAIGN 01</small>
            <h1>Campaign <em>Map</em></h1>
            <p className="atlas-sub">{!suggested?'Region conquered!':owned(save,19)?'Olympia secured. Finish the region.':'Plant your flag in Olympia.'} · +{dividend(save)} coins per job</p>
          </div>
        </div>
        <div className="conquest" aria-label="Campaign progress">
          <b>⚑ {branches.length}/{cities.length} towns conquered · {campaignPct}%</b>
          <div aria-hidden="true">{cities.map(n=><i key={n.id} className={owned(save,n.id)?'won':count(save,n.id)?'started':''}/>)}</div>
        </div>
      </header>

      <section className="atlas-layout">
        <div className="map-shell">
          <div className="customer-guide">
            {suggested?<button type="button" onClick={findCustomer}>Find customer ? {suggested.name}</button>:<b>? All {cities.length} flags planted</b>}
            <span>{suggested?`${suggested.hood} ? ${missions[suggested.special]} ? ${suggested.goal-count(save,suggested.id)} to go`:'Replay any town for rewards.'}</span>
          </div>
          <div className="map-legend" aria-label="Map progress">
            <span className="map-legend-pill start">Start: {home.name}</span>
            <span className="map-legend-pill seen">Revealed {revealedCount}/{cities.length}</span>
            <span className="map-legend-pill level">Scout range Lv {save.level}</span>
            <span className="map-legend-note">{revealedCount<cities.length?`Level up or clear nearby towns to reveal more of the map.`:`Full map revealed.`}</span>
          </div>
          <div className="map-tools">
            <select aria-label="Choose a town" value={id} onChange={e=>locate(cities[Number(e.target.value)])}>
              {cities.map(n=><option key={n.id} value={n.id}>{n.name} · {owned(save,n.id)?'⚑ Conquered':`${count(save,n.id)}/${n.goal}`}</option>)}
            </select>
            <span className="map-tools-note">{zoom > 1 ? 'Drag to explore' : 'Select a town'}</span>
            <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - .5)}>−</button>
            <button aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(zoom + .5)}>+</button>
          </div>
          <div className={`map-scroll${zoom > 1 ? ' is-zoomed' : ''}`} data-zoom={zoom} ref={box}>
            <svg viewBox="0 0 1040 646" style={{ width: `${zoom * 100}%` }} aria-label="Interactive South Sound territory map">
              <defs>
                <pattern id="conquered" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                  <rect width="20" height="20" fill="#176143"/><rect width="7" height="20" fill="#267b4a"/>
                </pattern>
                <pattern id="pines" width="34" height="28" patternUnits="userSpaceOnUse">
                  <path d="M8 19v-3H4l4-5H6l4-7 4 7h-2l4 5h-4v3zm15 5v-3h-4l3-4h-2l4-6 4 6h-2l3 4h-4v3z" fill="#9ab785" opacity=".27"/>
                  <path d="M10 8h1v8h-1zm14 7h1v6h-1z" fill="#d3d5a0" opacity=".22"/>
                </pattern>
                <pattern id="water" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="var(--fjord)" /><circle cx="4" cy="4" r="1" fill="#57759a" /></pattern>
              </defs>
              <rect width="1040" height="646" fill="var(--terrain)" />
              {cities.map((n) => { const seen=revealed(save,n.id); return <polygon key={n.id} points={polygons[n.id]} className={`district ${owned(save,n.id)?'owned':count(save,n.id)?'started':'available'} ${seen?'':'fogged'}`} onClick={() => locate(n)} /> })}
              <polygon points={polygons[id]} className="selected-land" pointerEvents="none"/>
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
                const live = owned(save, a) && owned(save, b)
                const seenRoad = revealed(save,a) || revealed(save,b)
                return <g key={`${a}-${b}`} pointerEvents="none" opacity={seenRoad?1:.18}>
                  <path d={`M${cities[a].x} ${cities[a].y}L${cities[b].x} ${cities[b].y}`} stroke={live ? 'var(--gold)' : seenRoad ? '#a3adba' : '#5f6978'} strokeWidth={live?5:3} strokeDasharray={live ? undefined : '5 7'} />
                </g>
              })}
              {cities.map((n) => {
                const isOwned = owned(save, n.id), isOpen = open(save, n.id)
                const seen = revealed(save, n.id)
                const total=count(save,n.id), lead=suggested?.id===n.id
                const homeTown = n.id===0
                const labelX=n.id===19?58:n.id===14?221:n.x
                const fog = !seen
                return <g key={n.id} className={`town-pin ${id===n.id?'selected':''} ${lead?'lead':''} ${isOwned?'won':''} ${fog?'fogged':''} ${homeTown?'home-town':''}`} tabIndex="0" role="button"
                  aria-pressed={id===n.id} aria-label={`${n.name}${homeTown?', starting town':''}, ${isOwned?'conquered':lead?'next customer':fog?'undiscovered area':isOpen?'available':'locked'}, ${total} of ${n.goal} regulars`}
                  onClick={() => locate(n)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); locate(n) } }}>
                  <g transform={`translate(${n.x} ${n.y})`} opacity={fog?.48:1}>
                    <circle r="32" fill="transparent"/>
                    {homeTown && <><circle r="36" fill="none" stroke="#84f000" strokeWidth="3" strokeDasharray="6 4" opacity=".9"/><text y="-40" textAnchor="middle" className="home-tag">START</text></>}
                    {id===n.id&&<circle r="30" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="14 5"/>}
                    <circle r="21" fill={isOwned?'#ffc53d':lead?'#84f000':fog?'#12131d':'#181827'} stroke={homeTown?'#84f000':'#101010'} strokeWidth="4"/>
                    {isOwned?<path fill="#231729" d="M-10-13H9v5h5v9H-6v13h-4z"/>:lead?
                      <path fill="#101010" d="M-4-14h8v5h2v6H-6v-6h2zM-8 0H8v4h4v9h-24V4h4z"/>:fog?
                      <text y="7" textAnchor="middle" fill="#8c93a3" fontSize="18" fontFamily="system-ui" fontWeight="800">?</text>:
                      <><circle r="20" fill="none" stroke="#9ca8b5" strokeWidth="2"/>
                      <circle r="20" fill="none" stroke="#ff8736" strokeWidth="5" pathLength="100" strokeDasharray={`${total*100/n.goal} 100`} transform="rotate(-90)"/>
                      <text y="6" textAnchor="middle" fill="#fff1d2" fontSize="18" fontFamily="system-ui" fontWeight="800">{n.id===19?'?':total||'?'}</text></>}
                  </g>
                  <text x={labelX} y={n.y+43} textAnchor="middle" className="town-label">{fog?'???':n.name}</text>
                </g>
              })}
            </svg>
          </div>
                    <footer><span>START = Home base</span><span>? Conquered</span><span>? Next customer</span><span>? Fogged / level up to reveal</span></footer>
        </div>

        <aside>
                    <div className={`town-report${claimed?' secured':''}${fogged?' fogged':''}${isHome?' home':''}`} role="status" aria-atomic="true">
            <small>{isHome?'STARTING AREA':claimed?'CONQUERED':suggested?.id===id?'NEXT CUSTOMER':fogged?'UNDISCOVERED AREA':'OPEN TOWN'}</small>
            <h2>{fogged?'???':c.name}</h2>
            <span>{fogged?`Scout farther from ${home.name} to reveal this area.`:`${c.hood} ? ${getRealmForCity(id)?.name}`}</span>
            <div className="regular-pips" aria-hidden="true">{Array.from({length:c.goal},(_,i)=><i key={i} className={i<count(save,id)?'filled':''}>{i<count(save,id)?'?':'?'}</i>)}</div>
            <b>{count(save,id)}/{c.goal} regulars ? {claimed?'Flag planted':isHome && !count(save,id)?'Your first dispatch starts here':`${left} to go`}</b>
            <p>{fogged?`This part of the map is still fogged. Reach Lv ${Math.max(save.level,(startDist(id)-1)*5+1)} / clear nearby towns to scout it.`:claimed?`Branch secured. Your network pays +${dividend(save)} game coins per completed job.`:isHome?`Maple Valley is your home base. Finish jobs here to earn regulars, level up, and reveal more of the South Sound.`:'Finish on time with at least 30% performance. Each star brings one regular. Local demand adds one more.'}</p>
          </div>
          {available ? <>
            {fogged&&<p className="fog-note">Undiscovered area. You can still scout it now, or level up to reveal it on the map.</p>}
            {claimed&&suggested&&<button className="next-town" onClick={findCustomer}>Next customer ? {suggested.name}</button>}
            <button ref={customer} className="dispatch-lead" onClick={()=>onJob(c.special)} disabled={!isUnlocked(save,`mode:${c.special}`)}>
              {missions[c.special]} ?<span>{claimed?'Replay this town':isHome?'Start here ? Local demand +1 regular':'Local demand ? +1 regular'}{save.settings.trials?' ? Trial':''}</span>
            </button>
            <p className="late-warning">A late job costs one regular and can lower your flag.</p>
            {!claimed && id!==0 && <button disabled={save.coins<flyerCost} onClick={onFlyer}>Send flyers · {flyerCost} coins / +1 regular</button>}
            <div className="dispatch-grid">{Object.entries(missions).filter(([type])=>type!==c.special).map(([type,label])=>
              <button key={type} disabled={!isUnlocked(save,`mode:${type}`)} onClick={()=>onJob(type)}>{label}</button>
            )}</div>
            {onTrialChange&&<TrialToggle enabled={save.settings.trials===true} onChange={onTrialChange}/>}
          </> : <p>Dispatch a hero to this realm.</p>}
          <hr/>
          <button className="contract-card" onClick={() => contract && onShowDialogue?.('contractHint', { city: contractCity?.name, goal: contract?.label, reward: contract?.reward })}>
            <small>DAILY CONTRACT</small>
            <b>{contract?.label || 'Scooping contract'}</b>
            <span>{contractCity?.name || 'Maple Valley'} · {contract?.progress || 0}/{contract?.goal || 1}</span>
            <span className="contract-bar"><i style={{width:`${Math.round(((contract?.progress||0)/(contract?.goal||1))*100)}%`}}/></span>
            <strong>+{contract?.reward || 0} game coins</strong>
          </button>
          <p>{save.coins} game coins · {stars} stars · {save.bones} bones</p>
          <p>Lv {save.level} · {careerXp.label} · {save.reputation.toFixed(1)} reputation · {save.streak||1}× streak</p>
          {townBusiness&&<p>Simulated town profit: <strong>{businessMoney(townBusiness.collected-townBusiness.costs)}</strong> across {townBusiness.jobs} jobs</p>}
          <p>{recurring?.active?`Recurring customer · ${recurring.visits} renewals`:`Recurring contract · ${recurring?.modes.length??0}/2 distinct dispatches with 2★ and $35 profit`}</p>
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
          <hr/>
          <div className="atlas-actions">
            <button className="sound-mini" onClick={onToggleSound} aria-label="Toggle sound">{muted ? '🔇' : '🎵'}</button>
            <Install />
            <button onClick={onBoard}>🏆 Rider leaderboard</button>
            <button onClick={onHQ}>Crew & HQ ↗</button>
            {onAcademy&&<button onClick={onAcademy}>Free Business Sprint ↗</button>}
          </div>
        </aside>
      </section>
    </main>
  )
}
