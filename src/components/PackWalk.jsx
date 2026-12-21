import React,{useEffect,useRef,useState} from 'react'
import {audio} from '../audio/chiptune.js'
import { getRealmForCity } from '../data/olympusAssets.js'
import { WALK_PACK_PREMIUM, WALK_SLOW_LABOR } from '../game/dispatchChoices.js'
import ParkPup from './ParkPup.jsx'

const dogs=[
  {name:'Maple',pull:9,pace:3.4},
  {name:'Pepper',pull:15,pace:3},
  {name:'Waffles',pull:20,pace:2.7},
  {name:'Fern',pull:13,pace:3.8},
]
// Coordinates are percentages across the path. More noses mean a wider
// formation; a recall closes the formation for one obstacle.
const trail=[
  ['puddle',74],['squirrel',24],['puddle',25],['bridge',64],
  ['squirrel',76],['bridge',35],['puddle',72],['squirrel',22],['bridge',67],
]
const icons={puddle:'💧',squirrel:'🐿️',bridge:'🌉'}
const lanes=[25,50,75]
const BRIDGE_HALF_WIDTH=14
const HAZARD_RADIUS=20
const WHISTLES=5
const reverseTrail=trail.map(([kind,at])=>[kind,100-at])
const pupIds=[0,1,3,2]
const leashColors=['#ffce48','#90e8ff','#ffabc4','#aeff75']
export default function PackWalk({level,market,cityId=0,trial=false,upgrades={},onFinish,onQuit}){
  const crewPoints=useRef(Math.max(0,Math.min(3,(Math.trunc(upgrades.crew)||1)-1))*25).current
  const perPass=150+crewPoints
  const r=useRef({time:0,leg:0,elapsed:0,lane:1,x:[50],clear:0,bridgesClear:0,whistles:WHISTLES,heel:false,used:false,feedback:'',finished:false,passes:[]}).current
  const [plan,start]=useState(null),[,paint]=useState(0)
  const started=plan!==null
  const finish=useRef(onFinish);finish.current=onFinish
  const duration=3.3-Math.min(.5,(level-1)*.07)-(r.x.length-1)*.16-(trial ? .35 : 0)+(plan==='steady'?.8:0)
  const bridgeHalfWidth=BRIDGE_HALF_WIDTH-(trial?1.5:0)
  const required=trial?7:6
  const course=trial&&cityId%2?reverseTrail:trail
  const draw=()=>paint(v=>v+1)
  const steer=delta=>{if(started&&!r.finished){r.lane=Math.max(0,Math.min(2,r.lane+delta));draw()}}
  const recall=()=>{
    if(!started||r.finished||r.used||(!trial&&r.whistles===0))return
    if(!trial)r.whistles--
    r.used=true;r.heel=true;r.until=r.time+1.4;audio.select();draw()
  }
  useEffect(()=>{
    if(!started||r.finished)return
    const down=e=>{if(!['ArrowLeft','ArrowRight','a','d',' '].includes(e.key))return;e.preventDefault();if(e.repeat)return
      if(e.key===' ')recall();else steer(['ArrowLeft','a'].includes(e.key)?-1:1)}
    window.addEventListener('keydown',down);let prev=performance.now(),id
    const tick=now=>{
      const dt=Math.max(0,Math.min(.06,(now-prev)/1000));prev=now;r.time+=dt;r.elapsed+=dt
      const [kind,at]=course[r.leg],lead=lanes[r.lane]
      r.heel=r.heel&&r.time<r.until
      r.x=r.x.map((x,i)=>{
        const spread=(i-(r.x.length-1)/2)*(r.heel?1.8:11.5)
        const tug=r.heel?0:kind==='squirrel'?Math.sign(at-lead)*dogs[i].pull:Math.sin(r.time*2+i)*dogs[i].pull*.24
        return x+(lead+spread+tug-x)*Math.min(1,dt*(r.heel?5:dogs[i].pace))
      })
      if(r.elapsed>=duration){
        const bad=r.x.findIndex(x=>kind==='bridge'?Math.abs(x-at)>bridgeHalfWidth:Math.abs(x-at)<HAZARD_RADIUS)
        r.passes.push(bad===-1)
        if(bad===-1){
          r.clear++
          if(kind==='bridge')r.bridgesClear++
          r.feedback=`${r.heel&&kind==='bridge'?'Tight formation! Every paw on the boards':'Clean pass'} · +${perPass} pts${crewPoints?` (includes +${crewPoints} crew)`:''}`;audio.coin()
        }
        else {r.feedback=`${dogs[bad].name} ${kind==='bridge'?'stepped off the boards':kind==='squirrel'?'chased a squirrel':'splashed a puddle'} · no points`;audio.hurt()}
        r.elapsed=0;r.leg++;r.used=false;r.heel=false
        if(r.leg===course.length){
          r.finished=true;const late=r.clear<required
          finish.current({late,points:r.clear*perPass,mistakes:course.length-r.clear,performance:r.clear/course.length,
            packPlan:trial?null:plan,cleanPasses:r.clear,bridgesClear:r.bridgesClear,
            serviceLabel:`${r.x.length} dogs walked · ${r.clear}/${course.length} clean passes`,tip:r.clear>=8?25:0});return
        }
                if([2,4,6].includes(r.leg)){r.feedback+=` + ${dogs[r.x.length].name} joined!`;r.x.push(lead);audio.dog()}
      }
      draw();id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    return()=>{cancelAnimationFrame(id);window.removeEventListener('keydown',down)}
  },[started,r,duration,bridgeHalfWidth,required,course,plan,trial,perPass,crewPoints])
  const [kind,at]=course[Math.min(r.leg,course.length-1)],dir=kind==='bridge'?(at<50?'LEFT':'RIGHT'):(at<50?'RIGHT':'LEFT')
  const y=8+59*Math.min(1,r.elapsed/duration)
  const heelNow=!r.used && (trial||r.whistles>0) && duration-r.elapsed<=1.3 && duration-r.elapsed>=.45
  const bridge=kind==='bridge'
  const safe=dir==='LEFT'?0:2
  const together=r.x.every(x=>bridge?Math.abs(x-at)<=bridgeHalfWidth:Math.abs(x-at)>=HAZARD_RADIUS)
  const cue=started&&heelNow&&r.x.length>1&&(bridge||!together)
  return <section className={`mow-mode pack-walk leash-game realm-bg ${getRealmForCity(cityId)?.bgClass || "realm-valley-gods"}`}><div className="realm-overlay" aria-hidden="true"/><header><button onClick={onQuit}>← Map</button><b>SCŪPH · PACK WALK</b></header><main>
    {!started&&<><small>{market} / {trial?'OLYMPUS TRIAL':'DOG WALKING'}</small><h1>Lead the pack through Olympus.</h1></>}
    <div className="mow-stats"><b>🐾 {r.x.length}/4 dogs</b><b>{r.clear}/9 clean passes</b></div>
    {!trial&&<p className="dispatch-budget">Whistles {r.whistles}/{WHISTLES} · Bridges {r.bridgesClear}/3 · {started?`${required} passes to win`:`$${WALK_PACK_PREMIUM} premium for all bridges and 8 clean passes`}</p>}
    {started&&<div className="trail-steps" aria-label={`Obstacle ${Math.min(9,r.leg+1)} of 9`}>{course.map(([type],i)=><span key={i} aria-current={i===r.leg?'step':undefined} data-clear={r.passes[i]}>{i<r.leg?r.passes[i]?'✓':'×':type==='bridge'?'≡':i+1}</span>)}</div>}
    <p className="pack-order">{!started?'Guide Maple home. Three more dogs join along the trail.':`${icons[kind]} ${kind==='bridge'?'Narrow bridge':kind==='squirrel'?'Squirrel ahead':'Puddle ahead'} · move ${dir}${kind==='bridge'&&r.x.length>1&&!r.used&&(trial||r.whistles>0)?(heelNow?' · HEEL NOW!':duration-r.elapsed>1.3?' · wait to whistle':''):''}`}</p>
    {started&&<progress className="pack-timing" aria-label="Time until the obstacle" value={Math.max(0,duration-r.elapsed)} max={duration}/>}
    <svg className="pack-trail" viewBox="0 0 100 90" role="img" aria-label={`Trail with ${r.x.length} leashed dogs. ${kind} ahead.`}
      onPointerDown={e=>{if(!started||r.finished)return;const box=e.currentTarget.getBoundingClientRect();r.lane=Math.max(0,Math.min(2,Math.floor((e.clientX-box.left)/box.width*3)));draw()}}>
      <defs><pattern id="trail-meadow" width="8" height="9" patternUnits="userSpaceOnUse"><rect width="8" height="9" fill="#426e51"/><path d="M1 5h1V3h1v3H1zm5 2h1v1H6z" fill="#659566"/></pattern></defs>
      <rect width="100" height="90" fill="url(#trail-meadow)"/><path d="M9 0h82l5 90H4z" fill="#664c55"/><path d="M11 0h78l5 90H6z" fill="#bd9a70"/>
      {started&&<g pointerEvents="none">
        <rect x={lanes[safe]-12} y="0" width="24" height="90" fill="#84f000" opacity=".22"/>
        <path d={`M${lanes[safe]-5} 15l5-5 5 5m-10 5 5-5 5 5`} stroke="#285331" fill="none" strokeWidth="1.5"/>
      </g>}
      {[17,50,82].map(x=><path key={x} d={`M${x} 0v90`} stroke="#ead7aa" strokeDasharray="1 5" strokeDashoffset={-r.time*9} opacity=".5"/>)}
      {kind==='bridge'?<g><rect y={y-4} width="100" height="8" fill="#53858a"/><rect x={at-bridgeHalfWidth} y={y-5} width={2*bridgeHalfWidth} height="10" fill="#745638"/>{[0,1,2,3,4].map(i=><path key={i} d={`M${at-bridgeHalfWidth+1} ${y-4+i*2}h${2*bridgeHalfWidth-2}`} stroke="#c4a57b"/>)}</g>:<g><ellipse cx={at} cy={y} rx={HAZARD_RADIUS} ry="5" fill={kind==='puddle'?'#487e85':'#a78355'}/><text x={at} y={y+2} textAnchor="middle" fontSize="9">{icons[kind]}</text></g>}
      {r.x.map((x,i)=><g key={i}>
        <path d={`M${lanes[r.lane]} 81Q${(x+lanes[r.lane])/2} 78 ${x} 67`} fill="none" stroke="#382735" strokeWidth="1.8"/>
        <path d={`M${lanes[r.lane]} 81Q${(x+lanes[r.lane])/2} 78 ${x} 67`} fill="none" stroke={leashColors[i]} strokeWidth=".85"/>
      </g>)}
      {r.x.map((x,i)=><g key={i} transform={`translate(${x} ${r.heel?67-(r.x.length-1-i)*6:64+i%2*4}) scale(${r.heel ? .24 : .34})`}>
        <ellipse cy="15" rx="14" ry="4" fill="#33243b66"/>
        <ParkPup index={pupIds[i]} running={started}/>
      </g>)}
      <circle cx={lanes[r.lane]} cy="81" r="4" fill={together?'#244c46':'#a8223a'} stroke="#fff1d2"/>
      <text x={lanes[r.lane]} y="83" fontSize="5" textAnchor="middle" fill="#fff1d2">{together?'✓':'!'}</text>
      {r.heel&&<text x={lanes[r.lane]} y="44" textAnchor="middle" fill="#20362c" fontSize="3.6" fontWeight="bold">AT HEEL</text>}
    </svg>
    <small>{dogs.slice(0,r.x.length).map(d=>d.name).join(' · ')}</small>
    {!started?trial?<button onClick={()=>start('brisk')}>Leash up & walk →</button>:<div className="dispatch-options">
      <button onClick={()=>start('brisk')}><strong>Brisk walk →</strong><small>Standard labor · less time to line up</small></button>
      <button onClick={()=>start('steady')}><strong>Steady walk →</strong><small>More time at each obstacle · ${WALK_SLOW_LABOR} extra labor</small></button>
    </div>:<div className="mow-pad"><button className={safe===0&&r.lane!==safe?'recommended':''} aria-label="Walk left" onClick={()=>steer(-1)}>←</button><button className={cue?'recommended':''} disabled={r.used||(!trial&&r.whistles===0)} onClick={recall}>{r.heel?'Pack at heel':r.used?'Whistle resting':!trial&&r.whistles===0?'No whistles left':cue?'Heel! Now':'Heel!'}</button><button className={safe===2&&r.lane!==safe?'recommended':''} aria-label="Walk right" onClick={()=>steer(1)}>→</button></div>}
    <p role="status">{r.feedback||'Tap a lane or steer with ← →. Heel (Space) brings everyone close for 1.4 seconds.'}</p>
    {!started&&<p>Save whistles for bridges and squirrels. Clear {required} for a clean run; 8 earn the tip.</p>}
  </main></section>
}
