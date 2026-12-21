import React, { useEffect, useRef, useState } from 'react'
import CharacterSprite from './CharacterSprite.jsx'
import { getRealmForCity } from '../data/olympusAssets.js'
import { SCUPH_ROUTE_BONUS, SCUPH_ROUTE_TARGET } from '../data/gameData.js'
import { audio } from '../audio/chiptune.js'
import './routeArrival.css'

function Property({ night }) {
  return <svg className="arrival-property" viewBox="0 0 320 138" aria-hidden="true" shapeRendering="crispEdges">
    <defs>
      <pattern id="arrival-stone" width="24" height="10" patternUnits="userSpaceOnUse">
        <path fill="#6b4855" d="M0 0h24v10H0z"/>
        <path fill="#b48078" d="M0 0h22v4H0zm0 5h10v4H0zm12 0h12v4H12z"/>
      </pattern>
      <pattern id="arrival-roof" width="12" height="8" patternUnits="userSpaceOnUse">
        <path fill="#703856" d="M0 0h12v8H0z"/>
        <path fill="#ad5266" d="M0 1h10v2H0zm2 4h10v2H2z"/>
      </pattern>
    </defs>
    <path fill={night?'#343e61':'#6473a0'} d="M0 79V64h26v-9h22v-8h17v9h16v9h29v14zm222 0V67h28V54h18V43h14v10h18v10h20v16z"/>
    <path fill={night?'#263b49':'#497454'} d="M0 78h320v60H0z"/>
    <path fill={night?'#344b58':'#608057'} d="M0 93h320v4H0zm0 16h320v4H0z"/>
    <path fill="#68505f" d="M142 78h36l14 42h-64z"/>
    <path fill="#c29c84" d="M145 79h30l13 41h-55z"/>
    <path fill="#262639" d="M85 44h148v44H85z"/>
    <path fill={night?'#bba0a1':'#e7b892'} d="M90 48h138v33H90z"/>
    <path fill="#946477" d="M208 47h20v34h-20zM90 76h138v8H90z"/>
    <path fill="#2c223c" d="M76 43l32-32h101l34 32v7H76z"/>
    <path fill="url(#arrival-roof)" d="M81 43l29-28h97l30 28z"/>
    <path fill="#f5b27c" d="M81 43h156v4H81zm29-28h97v3h-97z"/>
    <path fill="#4f354d" d="M135 47l24-22 25 22v6h-49z"/>
    <path fill="#f8cc99" d="M140 46l19-16 20 16z"/>
    <path fill="#67405b" d="M155 36h8v8h-8z"/>
    <path fill="#342941" d="M101 54h26v21h-26zm89 0h26v21h-26zm-45 0h30v27h-30z"/>
    <path className="arrival-window" fill="#ffe08b" d="M104 57h8v6h-8zm11 0h9v6h-9zm-11 9h8v6h-8zm11 0h9v6h-9zm78-9h8v6h-8zm11 0h9v6h-9zm-11 9h8v6h-8zm11 0h9v6h-9z"/>
    <path fill="#8f4d64" d="M149 57h22v24h-22z"/>
    <path fill="#d3877e" d="M152 59h16v9h-16z"/>
    <path fill="#ffd97c" d="M164 71h3v3h-3z"/>
    <path fill="#ffdfae" d="M135 51h5v30h-5zm45 0h5v30h-5zm-41 29h42v4h-42zm-4 4h50v4h-50z"/>
    <path fill="#203c3c" d="M24 94V62h4V50h6V37h6v13h6v12h5v32zm245 0V64h4V53h5V42h6v11h6v11h5v30z"/>
    <path fill="#4f8460" d="M30 81V58h6V45h4v36zm245 0V63h5V49h4v32z"/>
    <path fill="#4c364c" d="M0 93h130v21H0zm190 0h130v21H190z"/>
    <path fill="url(#arrival-stone)" d="M0 95h130v16H0zm190 0h130v16H190z"/>
    <path fill="#e6b395" d="M0 93h130v3H0zm190 0h130v3H190z"/>
    <path fill="#8f5d69" d="M128 88h11v29h-11zm53 0h11v29h-11z"/>
    <path fill="#f5c391" d="M126 87h15v4h-15zm53 0h15v4h-15z"/>
    <g fill="#db9b6b">
      <path className="arrival-gate-left" d="M139 96h20v3h-20zm0 11h20v3h-20zm2-13h2v19h-2zm5 0h2v19h-2zm5 0h2v19h-2zm5 0h2v19h-2z"/>
      <path className="arrival-gate-right" d="M161 96h20v3h-20zm0 11h20v3h-20zm2-13h2v19h-2zm5 0h2v19h-2zm5 0h2v19h-2zm5 0h2v19h-2z"/>
    </g>
    <path fill={night?'#665164':'#a77e6b'} d="M0 121h320v17H0z"/>
    <path fill="#e2ac81" d="M0 121h320v2H0z"/>
    <path fill="#654758" d="M0 133h70v2H0zm110 0h85v2h-85zm122 0h88v2h-88z"/>
  </svg>
}

export default function RouteArrival({ city, character, gear, gearMarks, ride, urgency, refresh, trial, onStart }) {
  const [entering, setEntering] = useState(false)
  const timer = useRef(null)
  const realm = getRealmForCity(city.id)
  useEffect(() => () => clearTimeout(timer.current), [])

  function enter() {
    if (entering) return
    setEntering(true)
    audio.select()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onStart()
    else timer.current = setTimeout(onStart, 580)
  }

  return <section className={`route-arrival${entering?' is-entering':''}`} aria-labelledby="arrival-title">
    <div className="arrival-shell">
      <div className={`arrival-scene realm-bg ${realm.bgClass}`}>
        <span className="arrival-address">{city.name} · {realm.name}</span>
        <Property night={urgency}/>
        <div className="arrival-rider" aria-hidden="true">
          <CharacterSprite character={character} pose="idle" gear={gear} gearMarks={gearMarks}/>
          <svg className="arrival-bike" viewBox="0 0 40 20" shapeRendering="crispEdges">
            <path fill="#241c2b" d="M1 11h3V8h7v3h3v6h-3v3H4v-3H1zm25 0h3V8h7v3h3v6h-3v3h-7v-3h-3z"/>
            <path fill="#d1bc9c" d="M5 12h5v4H5zm25 0h5v4h-5z"/>
            <path fill="#e5a05d" d="M8 13h9v3H8zm8-7h4v8h-4zm3 4h12v3H19zm8-8h3v10h-3z"/>
            <path fill="#f6d59e" d="M13 4h9v3h-9zM26 0h8v3h-8z"/>
          </svg>
        </div>
      </div>
      <div className="arrival-brief">
        <small>{trial?'OLYMPUS TRIAL':'DISPATCH'} · {ride.bestChain===9?'PERFECT RUN':`BEST STREAK ${ride.bestChain}/9`} · {ride.skims} SKIMS</small>
        <h2 id="arrival-title">At the customer’s gate</h2>
        <p>{refresh?'Inspect, scoop, mow, and rake. Unload at your parked bike.':'Collect five piles and unload them at your parked bike.'}</p>
        <div className="arrival-stats"><span>{ride.points} ride pts</span><span>{ride.delay<0?`+${-ride.delay}s on the service clock`:ride.delay>0?`${ride.delay}s off the service clock`:'Full service time'}</span></div>
        <p className="scuph-bonus-prompt"><strong>SCŪPH BONUS</strong> <span>Finish on time with {SCUPH_ROUTE_TARGET.toLocaleString()} combined points for +{SCUPH_ROUTE_BONUS} game coins.</span></p>
        <button className="btn btn-primary" disabled={entering} onClick={enter}>{entering?'Opening the gate…':'Open gate & start service →'}</button>
      </div>
    </div>
  </section>
}
