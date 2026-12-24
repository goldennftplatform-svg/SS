import React, { useEffect, useRef, useState } from 'react'
import { rideRenderer } from '../game/rideRenderer.js'
import { characterById } from '../game/engine.js'
import { audio } from '../audio/chiptune.js'
import { getRealmForCity } from '../data/olympusAssets.js'
import { gearColors, gearForSlot, gearGrade } from '../data/gear.js'
import { GEAR_SHAPES } from './GearArt.jsx'
import { SHORTCUT_REPAIR, SHORTCUT_SAVINGS } from '../game/dispatchChoices.js'

const LENGTH = 75
const GAPS = [14, 38, 64]
const PAWS = [-.7, .7, 0]
// Work fences can't be jumped. Each leaves one full bike-width open.
const FENCES = [{ at: 6, side: 1 }, { at: 20, side: -1 }, { at: 30, side: 1 }, { at: 44, side: -1 }, { at: 56, side: 1 }, { at: 70, side: -1 }]
const MIRRORED_FENCES = FENCES.map(fence => ({ ...fence, side: -fence.side }))
const MIRRORED_PAWS = PAWS.map(lane => -lane)
const SHORTCUT_GAPS = [12, 29, 48]
const SHORTCUT_FENCES = [5, 18, 24, 36, 42, 55].map((at, index) => ({ at, side: FENCES[index].side }))
const MIRRORED_SHORTCUT_FENCES = SHORTCUT_FENCES.map(fence => ({ ...fence, side: -fence.side }))
const lift = t => t > 0 && t < .95 ? 4 * (t/.95) * (1-t/.95) : 0
const clamp = v => Math.max(-1, Math.min(1,v))
const serviceDelay = (mistakes, shortcut) => Math.min(4, shortcut ? 2*mistakes-3 : mistakes)
const haptic = pattern => {
  try {
    if (navigator.vibrate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(pattern)
  } catch {}
}

export default function RouteGame({ market, cityId=0, characterId, gear, gearMarks, urgency, upgrades, level, record, trial=false, chooseRoute=false, onFinish, onQuit }) {
  const char = characterById(characterId)
  const [shortcut, setShortcut] = useState(false)
  const length = shortcut ? 61 : LENGTH
  const gaps = shortcut ? SHORTCUT_GAPS : GAPS
  const progress = distance => `${distance / length * 100}%`
  const speed = (urgency ? 7.1 : 5.9) + Math.min(1.8,(level-1)*.08 + (upgrades.bike || 0)*.22) + (trial ? .6 : 0)
  const opening = (urgency ? .62 : .50) + (trial ? .06 : 0) + (shortcut ? .16 : 0)
  const clearance = (urgency ? .82 : .70) + (trial ? .07 : 0) + (shortcut ? .16 : 0)
  const fences = shortcut ? (cityId % 2 ? MIRRORED_SHORTCUT_FENCES : SHORTCUT_FENCES) : (cityId % 2 ? MIRRORED_FENCES : FENCES)
  const paws = cityId % 2 ? MIRRORED_PAWS : PAWS
  const run = useRef({ distance:0, x:0, t:0, jump:-10, gaps:0, badges:0, mistakes:0, gapIndex:0, coneIndex:0, message:'',cells:2,assistUntil:0,bonus:0,chain:0,bestChain:0,skims:0,lean:0,landTime:-10,district:0,heat:0 }).current
  const assist=()=>{
    if(!started || !run.cells || run.t<run.assistUntil)return
    run.cells--
    run.assistUntil=run.t+2
    audio.sfxTone(140,.32,'triangle',.2,0,740)
  }
  const keys = useRef({})
  const swipe = useRef(null)
  const [started, start] = useState(false)
  const [, frame] = useState(0)
  const canvas=useRef(null), painter=useRef(null)
  const hat=gearForSlot(gear?.hat,'hat',level)
  const hatMarks=gearMarks?.[hat?.id]
  useEffect(()=>{
    const colors=hat&&gearColors(hat,hatMarks)
    const hatLayers=hat&&GEAR_SHAPES[hat.art??hat.id].map((shape,index)=>({shape,color:index===0?'#22172b':colors[index],
      outline:index===0&&gearGrade(hatMarks).level>=3?colors[0]:null}))
    const rider=new Image()
    rider.src=char.portrait
    const draw=rideRenderer(canvas.current,{market,night:urgency,gaps,paws,fences,opening,length,lift,hatLayers,rider,speed,clearance})
    rider.onload=()=>draw(run)
    painter.current=draw;draw(run)
    const observer=new ResizeObserver(()=>draw(run));observer.observe(canvas.current)
    return ()=>{rider.onload=null;observer.disconnect();painter.current=null}
  },[run,urgency,opening,clearance,speed,char,market,paws,fences,gaps,length,hat,hatMarks])
  const finish = useRef(onFinish); finish.current = onFinish
  const hop = () => {
    if(!started)return
    if(run.t-run.jump>=1.15){run.jump=run.t;haptic(12)}
    else if(run.t-run.jump>=.86)run.hopQueued=true
  }
  const steerSwipe = direction => {
    if (!started) return
    // Aim just inside the safe lane, leaving the gold edge for manual steering.
    keys.current.target = (direction === 'left' ? -1 : 1)*Math.min(1,opening+.18)
  }
  const beginSwipe = event => {
    if (event.target.closest('button') || !event.isPrimary) return
    event.currentTarget.setPointerCapture(event.pointerId)
    swipe.current = { x: event.clientX, y: event.clientY, moved:false }
  }
  const moveSwipe = event => {
    if (!swipe.current || !event.isPrimary) return
    const dx = event.clientX - swipe.current.x
    const dy = event.clientY - swipe.current.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    swipe.current.moved = true
    swipe.current = null
    if (Math.abs(dx) > Math.abs(dy)) { steerSwipe(dx < 0 ? 'left' : 'right'); haptic(10) }
    else if (dy < 0) hop()
  }
  const endSwipe = () => {
    // Quick tap anywhere on the road jumps — the most natural one-thumb move on mobile.
    if (swipe.current && !swipe.current.moved) hop()
    swipe.current = null
  }
  useEffect(() => {
    if (!started) return
    const key = (e, down) => {
      const k = e.key.toLowerCase()
      if (!['arrowleft','arrowright','a','d',' ','shift'].includes(k)) return
      e.preventDefault()
      if (k === ' ' && down && !e.repeat)hop()
      if(k==='shift' && down && !e.repeat)assist()
      keys.current[k]=down
    }
    const down=e=>key(e,true), up=e=>key(e,false), blur=()=>{keys.current={}}
    window.addEventListener('keydown',down); window.addEventListener('keyup',up); window.addEventListener('blur',blur)
    function clearObstacle(label, points) {
      run.chain++
      run.bestChain=Math.max(run.bestChain,run.chain)
      const charged=run.chain%3===0
      if(charged){
        run.cells++
        run.bonus+=25
        audio.combo(Math.min(3,Math.ceil(run.chain/3)))
        audio.phase()
        haptic([12,18,20])
      } else if(points>=75){ audio.coin(); haptic(16) }
      else if(points) { audio.coin(); haptic(8) }
      else audio.tap()
      run.message=`${label}${charged?' · +1 boost':''}${points || charged?` · +${points+(charged?25:0)} pts`:''}`
      run.messageUntil=run.t+(charged?1:.62)
    }
    let last=performance.now(), hud=0, id
    const tick=now=>{
      const dt=Math.max(0,Math.min(.06,(now-last)/1000)); last=now
      run.t+=dt
      if(run.hopQueued && run.t-run.jump>=1.15){run.hopQueued=false;run.jump=run.t}
      const k=keys.current
      const manual=(k.arrowright||k.d?1:0)-(k.arrowleft||k.a?1:0)
      if(manual)delete k.target
      const steer=manual || Math.sign((k.target??run.x)-run.x)
      if(k.target!=null && Math.abs(k.target-run.x)<=dt*2.5){
        run.x=k.target
        delete k.target
      } else run.x=clamp(run.x+steer*dt*2.5)
      run.lean+=(steer-run.lean)*Math.min(1,dt*12)
      const boosted=run.t<run.assistUntil
      run.distance+=dt*speed*(boosted?1.38:1)
      const height=lift(run.t-run.jump)
      const wasAir=run.wasAir||false
      if(height===0&&wasAir){run.landTime=run.t;run.wasAir=false}
      else if(height>0)run.wasAir=true
      const district=Math.min(2,Math.floor(run.distance/length*3))
      if(district!==run.district && run.messageUntil<=run.t){
        run.district=district
        run.message=`✦ ${['Gardens Path','Marble Steps','Olympus View'][district]}`
        run.messageUntil=run.t+1.1
        audio.blip(1.3)
      }
      if (run.distance>=gaps[run.gapIndex]) {
        const lane=paws[run.gapIndex++]
        if (height>=clearance) {
          run.gaps++
          const paw=height>.80 && Math.abs(lane-run.x)<.24
          if (paw) run.badges++
          if(boosted)run.bonus+=25
          clearObstacle(paw?'🐾 Brass paw':'Gap clear',75+(paw?50:0)+(boosted?25:0))
        } else { run.chain=0; run.mistakes++; run.message=`HIT: road gap #${run.gapIndex} · ${height===0?'wheels on ground':'jump too low'}`; run.hitUntil=run.t+.45; audio.hurt(); haptic([45,25,45]) }
        run.messageUntil=run.t+1.1
        run.fx={time:run.t,lane:run.x,height,kind:height<clearance?'hit':height>.80&&Math.abs(lane-run.x)<.24?'paw':'clear'}
      }
      const fence=fences[run.coneIndex]
      if (fence && run.distance>=fence.at) {
        run.coneIndex++
        const margin=run.x*fence.side-opening
        if (margin<0) {
          run.chain=0
          run.mistakes++
          run.message=`HIT: work fence #${run.coneIndex} · opening was ${fence.side>0?'RIGHT':'LEFT'}`
          run.messageUntil=run.t+1.25
          run.hitUntil=run.t+.45
          run.fx={time:run.t,lane:run.x,height,kind:'hit'}
          audio.hurt(); haptic([45,25,45])
        } else if(margin<.14) {
          run.skims++
          run.bonus+=15
          run.fx={time:run.t,lane:run.x,height,kind:'clear'}
          clearObstacle('Fence skim',15)
        } else clearObstacle('Clean pass',0)
      }
      if (run.distance>=length) {
        audio.fanfare(); haptic([20,20,40])
        finish.current({ points:run.gaps*75+run.badges*50+run.bonus, gaps:run.gaps, badges:run.badges,
          bestChain:run.bestChain, skims:run.skims, mistakes:run.mistakes, shortcut, delay:serviceDelay(run.mistakes,shortcut) })
      } else {
        painter.current?.(run)
        if(now-hud>=80){frame(v=>v+1);hud=now}
        id=requestAnimationFrame(tick)
      }
    }
    id=requestAnimationFrame(tick)
    return ()=>{cancelAnimationFrame(id);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)}
  },[started,run,speed,opening,clearance,paws,fences,gaps,length,shortcut])
  const gap=gaps[run.gapIndex], boostLeft=Math.max(0,run.assistUntil-run.t)
  const baseTime=(gap-run.distance)/speed
  const eta=baseTime-Math.min(boostLeft,baseTime/1.38)*.38
  const fence=fences[run.coneIndex], steerNext=fence && fence.at<(gap??Infinity)
  const jumpNow=!steerNext && run.t-run.jump>=1.15 && lift(eta)>=clearance
  const lane=paws[run.gapIndex]
  const side=lane<0?'left':lane>0?'right':'center'
  const district=Math.min(2,Math.floor(run.distance/length*3))
  const clockDelay=serviceDelay(run.mistakes,shortcut)
  const realm = getRealmForCity(cityId)?.bgClass || (urgency?"realm-midnight-kingdom":"realm-gardens-olympus")
  const heat=Math.min(9,run.chain)
  return <div className={`ride-game block-${district} realm-bg ${realm} ${urgency?'urgent':''} ${boostLeft?'is-boosted':''} ${heat>=6?'is-hot':''}`}><div className="realm-overlay" aria-hidden="true"/>
    <div className="ride-hud"><button className="hud-quit" onClick={onQuit}>← Map</button><strong>{market}</strong><span className="ride-hud-right">{started?`${Math.round(speed*3.6*(boostLeft?1.38:1))} km/h · ${run.chain}/9 clean`:'⚡ eBike'}</span></div>
    {started && <div className="ride-streak" aria-hidden="true"><span className="ride-streak-fill" style={{width:`${heat/9*100}%`}}/><i>{heat>=6?'🔥 ON FIRE':heat>=3?'⚡ STREAK':'CLEAN CHAIN'}</i></div>}
    <div className="ride-minimap"><div className="ride-mini-track">
      <i className="ride-mini-fill" style={{width:progress(run.distance)}}/>
      {gaps.map(at=><span key={at} className="ride-mini-house" style={{left:progress(at)}}>∧</span>)}
      <span className="ride-mini-house" style={{left:'98%'}}>🏡</span><b className="ride-mini-bike" style={{left:progress(run.distance)}}>🚲</b>
    </div></div>
    <div className="stop-order"><small>{trial?'OLYMPUS TRIAL':shortcut?'RIDGE SHORTCUT':'SCŪPH DISPATCH'} · LEG 1/2 · {['Gardens Path','Marble Steps','Olympus View'][district]}</small>
      <strong>{!started?(chooseRoute?'Choose your route to the customer.':'Read the barricades. Time your jumps.'):steerNext?`Fence ahead · stay ${fence.side>0?'RIGHT ▶':'◀ LEFT'}`:jumpNow?'Jump now!':gap?`Gap ahead · bonus paw ${side}`:'Customer’s gate ahead'}{!started && record>0 && ` · Best ${record}`}</strong>
       <span>{!started?'Tap road to jump · swipe ← → to steer · Boost Shift · 3 clean = +1 boost · Skim gold edges for +15':`Next: ${Math.ceil(Math.max(0,(steerNext?fence.at:gap??length)-run.distance))} m · ${run.gaps*75+run.badges*50+run.bonus} pts · Service clock ${clockDelay>0?'−':'+'}${Math.abs(clockDelay)}s`}</span></div>
     <div className="ride-viewport" onPointerDown={beginSwipe} onPointerMove={moveSwipe} onPointerUp={endSwipe} onPointerCancel={endSwipe}><canvas className="courier-scene" ref={canvas} aria-label="South Sound bike ride. Follow dispatch cues to steer and jump."/>
      {run.messageUntil>run.t&&<div className="ride-banner">{run.message}</div>}
      <div className="ride-controls">{!started?chooseRoute?<div className="dispatch-options">
        <button onClick={()=>{audio.scoop();haptic(15);start(true)}}><strong>🚲 Main road →</strong><small>Wider openings · standard service clock</small></button>
        <button onClick={()=>{audio.scoop();haptic(15);setShortcut(true);start(true)}}><strong>⚡ Ridge shortcut →</strong><small>Tighter jumps · +3s clean · saves ${SHORTCUT_SAVINGS} travel · ${SHORTCUT_REPAIR} repair per hit</small></button>
      </div>:<button className="ride-scoop" onClick={()=>{audio.scoop();haptic(15);start(true)}}>🚲 Ride to {market} →</button>:<>
        <button className="ride-boost" onClick={assist} disabled={!run.cells || run.t<run.assistUntil}>⚡ {run.t<run.assistUntil?'Boosting':`Boost ×${run.cells}`}</button>
        {['left','jump','right'].map(dir=>dir==='jump'?<button key={dir} className={`ride-jump ${jumpNow?'lit':''}`} onClick={hop}>↑ Jump</button>:<button key={dir} className={`ride-steer ride-steer-${dir}`} aria-label={`Steer ${dir}`} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);keys.current['arrow'+dir]=true;haptic(8)}} onPointerUp={()=>{keys.current['arrow'+dir]=false}} onPointerCancel={()=>{keys.current['arrow'+dir]=false}} onLostPointerCapture={()=>{keys.current['arrow'+dir]=false}}>{dir==='left'?'◀':'▶'}</button>)}
      </>}</div>
    </div>
  </div>
}
