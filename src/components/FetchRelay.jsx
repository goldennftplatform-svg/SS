import React,{useState,useEffect,useRef} from 'react'
import {openPark,kennels,toys,beds} from '../game/fetchPark.js'
import {audio} from '../audio/chiptune.js'
import { getRealmForCity } from '../data/olympusAssets.js'
import ParkPup from './ParkPup.jsx'

const names=['Maple','Pepper','Fern'],colors=['#ffe49c','#abe5ff','#ffbda9']
export const RELAY_LIMIT = 35
export const TRIAL_RELAY_LIMIT = 28
const TIP_AT = 12
const CHAIN_WINDOW = 3
const CHAIN_POINTS = 25
const MEET_DISTANCE = 2.2
const MEET_COOLDOWN = 4.5
const PARK_MOODS = [
  (a,b)=>`${a} and ${b} do a happy little zoomie spin!`,
  (a,b)=>`${a} gives ${b} a friendly nose boop.`,
  (a,b)=>`${b} barks and ${a} barks back!`,
  (a,b)=>`${a} and ${b} swap a speedy play bow.`,
  (a,b)=>`${b} wiggles past ${a} with a silly tail wag.`,
  (a,b)=>`${a} sniffs ${b}'s trail and gets the giggles.`,
  (a,b)=>`${a} and ${b} race for the same patch of grass!`,
  (a,b)=>`${b} does a tiny hop and ${a} copies it.`,
]
const PARK_BUBBLES = ['💫','🐾','💨','🎾','✨','💛','🐶','🌼']

function Relic({ number, color = '#f5db65' }) {
  return <g shapeRendering="crispEdges" aria-hidden="true">
    <path d="M-5-9h10v2h3v3h2v8H8v3H5v2H-5V7h-3V4h-2v-8h2v-3h3z" fill="#263044"/>
    <path d="M-5-7h10v2h3v10H5v2H-5V5h-3V-5h3z" fill={color}/>
    <path d="M-5-7h10v2H-5z" fill="#fff2be"/>
    <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1e2232">{number}</text>
  </g>
}

export default function FetchRelay({cityId=0,trial=false,upgrades={},onQuit,onFinish}){
  const crewPoints = useRef(Math.max(0, Math.min(3, (Math.trunc(upgrades.crew) || 1) - 1)) * 15).current
  const perRelic = 150 + crewPoints
  const limit=trial?TRIAL_RELAY_LIMIT:RELAY_LIMIT
  const chainWindow=trial?2.25:CHAIN_WINDOW
  const tipThreshold=trial?8:TIP_AT
  const park=useRef(),finish=useRef(onFinish);finish.current=onFinish
  const game=useRef({jobs:[null,null,null],bank:new Set(),time:0,started:false,elapsed:0,lastDelivery:-Infinity,chain:0,chainBonus:0,meetCooldowns:{},meets:[]}).current
  const [dog,pick]=useState(0),[status,say]=useState('Opening the park...'),[,paint]=useState(0)
  function dispatch(runner,n){
    if(!park.current.send(runner,toys[n])){say(`${names[runner]} couldn't reach relic ${n+1}. Try another dog.`);return}
    game.started=true
    game.jobs[runner]={toy:n,back:false}
    audio.select()
    say(`${names[runner]} is after relic ${n+1}.`)
    const next=game.jobs.findIndex(j=>!j)
    if(next>=0)pick(next)
    paint(v=>v+1)
  }
  useEffect(()=>{
    let active=true,id,last
    openPark().then(p=>{
      if(!active){p.close();return}park.current=p;say('Choose a hero, then a relic. Send all three out at once!')
      function frame(now){
        const dt=Math.min(.05,(now-(last??now))/1000);last=now
        if(game.started){
          game.time+=dt;p.step(dt)
          game.jobs.forEach((job,i)=>{
            if(!job)return
            const pos=p.agents[i].position(),[x,z]=job.back?kennels[i]:toys[job.toy]
            const dist=Math.hypot(pos.x-x,pos.z-z)
            if(dist<=.85){
              if(job.back){
                game.bank.add(job.toy);game.jobs[i]=null
                const linked=game.time-game.lastDelivery<=chainWindow
                game.chain=linked?game.chain+1:1
                game.lastDelivery=game.time
                if(linked) game.chainBonus+=CHAIN_POINTS
                audio.coin()
                say(linked?`${game.chain}x relay chain! +${perRelic + CHAIN_POINTS} pts`:`${names[i]} banked relic ${job.toy+1}. +${perRelic} pts. Chain window open!`)
                paint(v=>v+1)
              } else if(p.send(i,kennels[i])){
                job.back=true; job.retryAt=0; job.stuck=0; job.lastDist=Infinity
                audio.select()
                say(`${names[i]} grabbed relic ${job.toy+1}.`)
                paint(v=>v+1)
              } else {
                job.retryAt = (job.retryAt||0) + dt
                if(job.retryAt>1.5){ game.jobs[i]=null; say(`Relic ${job.toy+1} is available again. Try another dog.`); paint(v=>v+1) }
              }
              return
            }
            // If crowd path stalls, re-request the target before giving up.
            const progress = (job.lastDist ?? Infinity) - dist
            if(progress > 0.02){ job.stuck=0; job.lastDist=dist }
            else {
              job.stuck=(job.stuck||0)+dt
              if(job.stuck>0.9){
                job.stuck=0; job.lastDist=dist
                const ok=p.send(i,[x,z])
                if(!ok && job.back){ job.retryAt=(job.retryAt||0)+dt; if(job.retryAt>2){ game.jobs[i]=null; say(`Relic ${job.toy+1} is available again. Try another dog.`); paint(v=>v+1) } }
              }
            }
          })
          // Playful pet-to-pet moments when pups pass close by.
          for(const m of game.meets) m.ttl-=dt
          game.meets=game.meets.filter(m=>m.ttl>0)
          for(let i=0;i<p.agents.length;i++){
            for(let j=i+1;j<p.agents.length;j++){
              const a=p.agents[i].position(), b=p.agents[j].position()
              if(Math.hypot(a.x-b.x,a.z-b.z)>MEET_DISTANCE) continue
              const key=`${i}-${j}`
              if(game.time < (game.meetCooldowns[key]||0)) continue
              game.meetCooldowns[key]=game.time + MEET_COOLDOWN + Math.random()*2.5
              const mood=PARK_MOODS[(i*7+j*13+game.bank.size+Math.floor(game.time*2))%PARK_MOODS.length]
              const bubble=PARK_BUBBLES[(i*3+j*5+Math.floor(game.time))%PARK_BUBBLES.length]
              game.meets.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,text:bubble,ttl:1.2+Math.random()*.6})
              // Give the passerby a tiny playful swerve so meetings feel alive.
              if(game.jobs[i] && Math.random()>.45){
                const [tx,tz]=game.jobs[i].back?kennels[i]:toys[game.jobs[i].toy]
                p.send(i,[tx+(Math.random()-.5)*1.2, tz+(Math.random()-.5)*1.2])
              }
              // Keep the status line fun without interrupting delivery/chain callouts.
              if(game.time-game.lastDelivery>1.2){
                say(mood(names[i],names[j]))
                audio.tap()
              }
              paint(v=>v+1)
            }
          }
          const free=game.jobs.findIndex(j=>!j)
          if(game.queue!=null&&free>=0&&game.time<limit){
            const queued=game.queue
            game.queue=null
            dispatch(free,queued)
          }
          if(game.bank.size===toys.length||game.time>=limit){
            const count=game.bank.size,late=count<toys.length,bonus=late?0:Math.max(0,Math.floor(limit-game.time))
            finish.current({points:count*perRelic+bonus*10+game.chainBonus,late,tip:bonus>=tipThreshold?25:0,performance:count/toys.length,mistakes:toys.length-count,serviceLabel:`${count}/${toys.length} relics fetched · ${Math.ceil(game.time)}s`});return
          }
        }
        if(game.started) paint(v=>v+1)
        id=requestAnimationFrame(frame)
      }
      id=requestAnimationFrame(frame)
    }).catch(()=>{if(active)say('The park could not open. Return to the map and try again.')})
    return()=>{active=false;cancelAnimationFrame(id);park.current?.close();park.current=null}
  },[game,limit,tipThreshold,chainWindow,perRelic])
  const assigned=toys.map((_,n)=>game.jobs.findIndex(j=>j?.toy===n))
  const readyDog=game.jobs[dog]?game.jobs.findIndex(j=>!j):dog
  const chainTime=Math.max(0,chainWindow-(game.time-game.lastDelivery))
  const activeDogs=game.jobs.filter(Boolean).length
  const remaining=Math.max(0,limit-game.time)
  function send(n){
    const runner=game.jobs[dog]?game.jobs.findIndex(j=>!j):dog
    if(!park.current||game.bank.has(n)||game.jobs.some(j=>j?.toy===n))return
    if(runner<0){
      game.queue=game.queue===n?null:n
      say(game.queue==null?'Queue cleared.':`Next dog → relic ${n+1}. Tap again to cancel.`)
      paint(v=>v+1)
    }else dispatch(runner,n)
  }
  return <section className={`mow-mode pack-walk relay-mode realm-bg ${getRealmForCity(cityId)?.bgClass || "realm-roman-colosseum"}`}><div className="realm-overlay" aria-hidden="true"/><header><button onClick={onQuit}>← Map</button><b>SCŪPH · DOG PARK</b></header><main>
    <h1>{trial?'Trial · ':''}Relic Relay</h1>
    <div className="mow-stats relay-hud"><b>{game.bank.size}/{toys.length} home</b><b>{activeDogs}/3 running</b><b className={remaining<=8?'relay-low':''}>{remaining>0&&remaining<1?'<1':Math.floor(remaining)}s left</b></div>
    <div className="relay-chain"><span>{chainTime>0?`${game.chain}× chain`:'Relay chain'}</span>
      <progress aria-label="Time left to chain a delivery" value={chainTime} max={chainWindow}/>
      <span>+{game.chainBonus} pts</span>
    </div>
    <svg viewBox="0 0 210 150" className="relay-arena" aria-label="Fenced relic arena">
      <defs><pattern id="relay-lawn" width="14" height="12" patternUnits="userSpaceOnUse"><rect width="14" height="12" fill="#54825d"/><path d="M2 7h3V5h2v3H2zm9 3h2v1h-2z" fill="#6a996c"/></pattern></defs>
      <rect width="210" height="150" fill="url(#relay-lawn)"/>
      {beds.map(([x,z,w,h])=><g key={x} shapeRendering="crispEdges"><rect x={10*x} y={10*z} width={10*w} height={10*h} fill="#355750" stroke="#e0bc88" strokeWidth="2"/><path d={`M${10*x+5} ${10*z+3}v${10*h-6}m7 0v-${10*h-6}`} stroke="#7ea36b" strokeWidth="3" strokeDasharray="5 3"/></g>)}
      <rect x="8" y="98" width="30" height="43" rx="8" fill="#c6aa77"/><text x="12" y="106" fontSize="6">HOME</text>
      {toys.map(([x,z],n)=>{
        const runner=assigned[n]
        if(game.bank.has(n)||game.jobs[runner]?.back)return null
        return <g className={runner<0?'relay-pickup':''} key={n} onClick={()=>send(n)} transform={`translate(${10*x} ${10*z})`}>
          <circle r="12" fill="transparent"/>
          {runner>=0&&<circle r="11" fill="none" stroke={colors[runner]} strokeWidth="2" strokeDasharray="3 2"/>}
          {game.queue===n&&<circle r="12" fill="#101010" stroke="#84f000" strokeWidth="2"/>}
          <Relic number={n+1} color={game.queue===n?'#84f000':colors[runner]}/>
        </g>
      })}
      {kennels.map(([x,z],i)=>{const pos=park.current?.agents[i].position(),job=game.jobs[i];return <g key={i} pointerEvents="none" transform={`translate(${10*(pos?.x??x)} ${10*(pos?.z??z)})`}>
        <ellipse cy="5" rx="7" ry="3" fill={colors[i]} stroke={i===readyDog?'#84f000':'#493f32'}/>
        <g transform="scale(.44)"><ParkPup index={i} running={!!job}/></g>
        {job?.back&&<g transform="translate(0 -12) scale(.65)"><Relic number={job.toy+1} color={colors[i]}/></g>}</g>})}
      {game.meets.map((m,idx)=><g key={idx} className="relay-meet" pointerEvents="none" transform={`translate(${10*m.x} ${10*m.z - 10})`}>
        <text textAnchor="middle" fontSize="8">{m.text}</text>
      </g>)}
    </svg>
    <div className="relay-team">{names.map((name,i)=>{
      const job=game.jobs[i]
      return <button key={name} aria-pressed={readyDog===i} disabled={!!job} onClick={()=>pick(i)} style={{'--runner-color':colors[i]}}>
        <strong>{name}</strong><small>{job?`${job.back?'Returning':'Fetching'} #${job.toy+1}`:readyDog===i?'Next up':'Ready'}</small>
      </button>
    })}</div>
    <div className="relay-relics">{toys.map((_,i)=>{
      const runner=assigned[i], banked=game.bank.has(i)
      const state=banked?'Home':game.queue===i?'Next':runner<0?'Field':game.jobs[runner].back?'Carried':'Marked'
      return <button key={i} disabled={!park.current||banked||runner>=0} data-state={state} aria-label={`Relic ${i+1}, ${state}`} onClick={()=>send(i)}><strong>{i+1}</strong><small>{state}</small></button>
    })}</div>
    <p role="status">{status}{readyDog<0&&game.queue==null?' Tap a relic to queue it.':''}</p><small>{perRelic} pts per relic{crewPoints>0?` (includes +${crewPoints} crew)`:''}. Bring six relics home in {limit}s. Link returns within {chainWindow}s for +{CHAIN_POINTS} points. Finish with {tipThreshold}s left for a tip.</small>
  </main></section>
}
