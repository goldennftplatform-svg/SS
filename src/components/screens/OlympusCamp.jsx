import React from 'react'
import { GearOverlay } from '../GearArt.jsx'
import { getOlympusPortrait } from '../../data/olympusAssets.js'
import { isPlayerId } from '../../data/players.js'

export default function OlympusCamp({ heroId, gear, gearMarks }) {
  const heroPortrait = isPlayerId(heroId) ? getOlympusPortrait(heroId) : null
  return <div className="olympus-camp" aria-hidden="true">
    <svg viewBox="0 0 320 156" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
      <defs>
        <pattern id="camp-grass" width="25" height="12" patternUnits="userSpaceOnUse">
          <path fill="#507a50" d="M0 0h25v12H0z"/><path fill="#75a061" d="M3 4h2V2h2v4H3zm13 4h4v2h-4z"/><path fill="#365f48" d="M1 7h8v1H1zm11-4h6v1h-6z"/>
        </pattern>
      </defs>
      <path fill="#434976" d="M0 0h320v156H0z"/><path fill="#64638e" d="M0 29h320v75H0z"/><path fill="#9283a3" d="M0 46h320v45H0z"/><path fill="#d89e9b" d="M0 62h320v25H0z"/>
      <path fill="#ffd797" d="M230 19h20v4h7v7h4v17h-4v7h-7v4h-20v-4h-7v-7h-4V30h4v-7h7z"/>
      <g className="camp-clouds" fill="#e0bdd0"><path d="M13 31h10v-4h18v4h12v4H13zm150 14h10v-4h14v3h10v4h-34zm99-18h16v-4h19v4h12v4h-47z"/></g>
      <path fill="#665578" d="M0 74l28-24 10 4 17-17 50 41 40-20 31 23 61-15 29 10 30-28 24 21v44H0z"/>
      <path fill="#4a526f" d="M0 80l18-9 25 11 37-17 47 17 34-8 28 9 37-11 35 9 27-14 32 12v37H0z"/>
      <path fill="#314d4b" d="M0 91h320v34H0z"/>
      <path fill="#3e6852" d="M0 97h320v40H0z"/>
      <path fill="url(#camp-grass)" d="M0 106h320v50H0z"/>
      <path fill="#7c5b65" d="M133 99h53l-7 17 35 19h106v21H71l55-21 25-16z"/>
      <path fill="#bd8b71" d="M136 100h47l-9 17 40 22h106v17H90l44-19 23-18z"/>
      <path fill="#8f6564" d="M158 126h22v2h-22zm36 16h48v2h-48zm-51 7h37v2h-37z"/>
      <path fill="#362c4a" d="M112 91h93v15h-93zm9-37h75v36h-75z"/>
      <path fill="#a98791" d="M118 95h81v5h-81zm-6 6h93v5h-93z"/>
      <path fill="#f4cca4" d="M124 59h8v34h-8zm18 0h8v34h-8zm25 0h8v34h-8zm18 0h8v34h-8z"/>
      <path fill="#ca9b92" d="M130 60h2v32h-2zm18 0h2v32h-2zm25 0h2v32h-2zm18 0h2v32h-2z"/>
      <path fill="#7e4660" d="M111 55l47-26 48 26v6h-95z"/><path fill="#ffc37d" d="M120 53l38-21 38 21z"/><path fill="#a85d69" d="M135 51l23-13 23 13z"/>
      <path fill="#fbe2b4" d="M116 56h85v4h-85z"/>
      <path fill="#2c5147" d="M42 108V85h5V72h5V60h7v12h5v13h5v23zm210 4V87h5V73h6V62h7v11h4v14h5v25z"/>
      <path fill="#76a465" d="M50 91V77h4V65h4v26zm211 2V80h4V68h4v25z"/>
      <path fill="#f8bb76" d="M13 128h3v3h-3zm22 16h3v3h-3zm61-32h3v3h-3zm145 7h4v3h-4zm55 9h4v3h-4z"/>
      <g className="camp-birds" fill="#302a48">
        <path d="M0 3h4v2h3V3h4v2H8v2H3V5H0zm22 7h4v2h3v-2h4v2h-3v2h-5v-2h-3z"/>
      </g>
      <g transform="translate(263 139)"><g className="camp-rabbit">
        <path fill="#473647" d="M0 0h6v-4h3v-9h4v6h4v-6h4v13h3v6H0z"/>
        <path fill="#d6b4aa" d="M4 0h8v-4h2v-7h2v9h3v-9h2v12h2v3H4z"/>
        <path fill="#503946" d="M18-1h2v2h-2z"/><path fill="#f8dec7" d="M1-1h4v4H1z"/>
      </g></g>
      <g className="camp-birds camp-birds-high" fill="#302a48">
        <path d="M76 18h5v2h3v-2h5v2h-4v2h-5v-2h-4zm74 12h4v2h3v-2h4v2h-3v2h-5v-2h-3z"/>
      </g>
    </svg>
    <span className="camp-wildlife camp-dog-a"><span className="pixel-hero-frame" data-hero="sir-wags"/></span>
    <span className="camp-wildlife camp-dog-b"><span className="pixel-hero-frame" data-hero="captain-sunbeam"/></span>
    <span className="camp-leaf camp-leaf-a" aria-hidden="true" />
    <span className="camp-leaf camp-leaf-b" aria-hidden="true" />
    <span className="camp-leaf camp-leaf-c" aria-hidden="true" />
    <span className="camp-animal camp-scout"><span className="pixel-hero-frame" data-hero="hopscotch"/></span>
    <span className="camp-animal camp-cleo"><span className="pixel-hero-frame" data-hero="duchess-litterly"/></span>
    <span className="camp-animal camp-lead">{heroPortrait
      ? <span className="camp-hero-portrait"><img src={heroPortrait} alt="" className="pixel-art"/><GearOverlay characterId={heroId} gear={gear} marks={gearMarks}/></span>
      : <span className="pixel-hero-frame" data-hero={heroId}><GearOverlay characterId={heroId} gear={gear} marks={gearMarks}/></span>}</span>
  </div>
}
