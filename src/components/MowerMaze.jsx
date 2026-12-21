import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { audio } from '../audio/chiptune.js'
import { getRealmForCity } from '../data/olympusAssets.js'
import { mowPath } from '../game/dailyDispatch.js'
import { campaignLawn } from '../game/campaignLawns.js'
import { MOWER_EXTRA_FUEL, MOWER_PAR } from '../game/dispatchChoices.js'

// A stripe runs until a hedge or edge. Reflections keep the same solvability.
const lawn=['..#...','......','......','...#..','#....#','#.##.#']
const SIZE=lawn.length
const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}
const directionsPad = [['←',-1,0,'left'],['↑',0,-1,'up'],['↓',0,1,'down'],['→',1,0,'right']]
const total=lawn.join('').replaceAll('#','').length
const layouts=[{rows:lawn,initial:0}]
for(let turn=1;turn<4;turn++){
  const previous=layouts[turn-1]
  layouts.push({
    rows:previous.rows.map((_, y) => previous.rows.map((_, x) => previous.rows[SIZE-1-x][y]).join('')),
    initial:(previous.initial%SIZE)*SIZE+SIZE-1-Math.floor(previous.initial/SIZE),
  })
}
export default function MowerMaze({city,cityId,level,trial=false,daily,onFinish,onQuit}) {
  const layout=layouts[trial?1+city%3:0]
  const course = daily ?? (!trial ? campaignLawn(city) : city%2
    ? { rows:layout.rows.map(row=>[...row].reverse().join('')), initial:Math.floor(layout.initial/SIZE)*SIZE+SIZE-1-layout.initial%SIZE }
    : layout)
  const { rows, initial } = course
  const planning = !daily && !trial
  const [pos,setPos]=useState(initial),[cut,setCut]=useState(()=>new Set([initial])),[moves,setMoves]=useState(0)
  const [hint,setHint]=useState('Pick a direction. The chariot stops at a hedge or wall.')
  const busy=useRef(false),timer=useRef(),act=useRef(),done=useRef(false)
  const queued=useRef(null),gesture=useRef(null)
  const directions=useRef('')
  const [turnArrow,setTurnArrow]=useState('')
  const [preview,setPreview]=useState(null)
  const fuel=daily?.fuel ?? (trial?17:20-Math.min(2,Math.floor((level-1)/3)))
  const previewPath = planning && preview && !busy.current ? mowPath(rows,pos,...preview) : []
  act.current=(dx,dy)=>{
    if(done.current)return
    if(busy.current){queued.current=[dx,dy];setTurnArrow(dx<0?'←':dx>0?'→':dy<0?'↑':'↓');return}
    const path=mowPath(rows,pos,dx,dy)
    if(!path.length){setHint('Blocked. Choose another path.');return}
    busy.current=true
    if(daily)directions.current+=dx<0?'L':dx>0?'R':dy<0?'U':'D'
    const next=new Set(cut),turn=moves+1
    setMoves(turn);let i=0
    const step=()=>{
      const tile=path[i++];next.add(tile);setPos(tile);setCut(new Set(next))
      if(i===path.length){
        clearInterval(timer.current);busy.current=false
        const gain=next.size-cut.size
        setHint(gain>=4?`Perfect cut! ${gain} fresh tiles in one pass.`:gain?`Fresh stripe! ${gain} new tiles cleared.`:'Already cleared. Aim for the tall grass.')
        if(gain)audio.scoop()
        const win=next.size===total
        if(win||turn>=fuel){
          done.current=true
          onFinish({directions:directions.current,stripes:planning?turn:undefined,late:!win,mistakes:0,performance:win?Math.max(.65,1-(turn-16)*.025):.45*next.size/total,
            servicePoints:Math.round(next.size/total*1000)+(win?Math.max(0,24-turn)*50:0),serviceLabel:`${next.size}/${total} tiles cleared in ${turn} stripes`})
        }
      }
    }
    timer.current=setInterval(step,78)
    step()
  }
  useLayoutEffect(()=>{
    if(!busy.current && !done.current && queued.current){const dir=queued.current;queued.current=null;setTurnArrow('');act.current(...dir)}
  },[pos,cut])
  useEffect(()=>{
    const key=e=>{const dir=keys[e.key];if(dir){e.preventDefault();if(!e.repeat)act.current(...dir)}}
    window.addEventListener('keydown',key);return()=>{clearInterval(timer.current);window.removeEventListener('keydown',key)}
  },[])
  return <section className={`mow-mode realm-bg ${getRealmForCity(cityId??city)?.bgClass || "realm-gardens-olympus"}`}><div className="realm-overlay" aria-hidden="true"/><header><button onClick={onQuit}>← Map</button><b>SCŪPH · MOWER MAZE</b></header>
    <main><small>{daily?`DAILY DISPATCH · ${daily.day} UTC`:trial?'OLYMPUS TRIAL · 17 STRIPES TOTAL':`LAWN PUZZLE · ${MOWER_PAR}-STRIPE FUEL BUDGET`}</small><h1>Clear the sacred grove.</h1>
    <div className="mow-stats"><b>🌱 {cut.size}/{total} cut</b><b>⚡ {fuel-moves} stripes left</b></div>
    {planning && <p className="dispatch-budget">{moves<MOWER_PAR
      ? `${MOWER_PAR-moves} prepaid · ${fuel-MOWER_PAR} reserve at $${MOWER_EXTRA_FUEL} each`
      : `Reserve · $${(moves-MOWER_PAR)*MOWER_EXTRA_FUEL} spent · $${MOWER_EXTRA_FUEL} per stripe`}</p>}
    <div className="mow-board" aria-label="Grove puzzle" onPointerDown={e=>{if(!e.isPrimary)return;e.currentTarget.setPointerCapture(e.pointerId);gesture.current=[e.clientX,e.clientY]}}
      onPointerCancel={()=>{gesture.current=null}} onPointerMove={e=>{if(!e.isPrimary||!gesture.current)return;const dx=e.clientX-gesture.current[0],dy=e.clientY-gesture.current[1];if(Math.max(Math.abs(dx),Math.abs(dy))<16)return;gesture.current=null;act.current(...(Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)]))}} onPointerUp={()=>{gesture.current=null}}>
      {rows.join('').split('').map((ch,i)=><div key={i} className={`${ch==='#'?'hedge':cut.has(i)?'trim':'tall'}${previewPath.includes(i)?i===previewPath.at(-1)?' mow-preview mow-stop':' mow-preview':''}`}>
      {i===pos?<svg className="grove-tile-art" viewBox="0 0 24 24" role="img" aria-label="Mower"><path fill="#283142" d="M3 8h18v13H3z"/><path fill="#bd5948" d="M6 6h12v13H6z"/><path fill="#ffd18a" d="M7 8h10v4H7z"/><path fill="#64384a" d="M9 13h6v4H9z"/><path fill="#fff0b4" d="M7 6h10v2H7z"/></svg>:ch==='#'||!cut.has(i)?<svg className="grove-tile-art" viewBox="0 0 24 24" aria-hidden="true">{ch==='#'?<><path fill="#508860" d="M2 5h20v13H2z"/><path fill="#72a971" d="M2 5h9v3H2zm13 4h7v3h-7z"/><path fill="#e8a77b" d="M6 11h2v2H6zm11 4h2v2h-2z"/></>:<><path fill="#325d49" d="M4 16h16v3H4z"/><path fill="#9ac66e" d="M4 11h2v5H4zm5-3h2v8H9zm5 4h2v4h-2zm4-3h2v7h-2z"/></>}</svg>:null}</div>)}</div>
    <p role="status">{turnArrow?`Next turn queued: ${turnArrow}`:hint}</p>
    <div className="mow-pad">{directionsPad.map(([s,x,y,label])=><button key={s} aria-label={`Mow ${label}`}
      onMouseEnter={()=>setPreview([x,y])} onMouseLeave={()=>setPreview(null)}
      onFocus={()=>setPreview([x,y])} onBlur={()=>setPreview(null)}
      onClick={()=>act.current(x,y)}>{s}{planning&&<small aria-hidden="true">{mowPath(rows,pos,x,y).filter(tile=>!cut.has(tile)).length} fresh</small>}</button>)}</div>
    <small>Swipe the grove, use arrows/WASD, or tap a direction. Queue one turn ahead.</small></main></section>
}
