import React from 'react'
import { GEAR, gearColors, gearGrade } from '../data/gear.js'
import './gear.css'

// Pixel silhouettes are also drawn over the on-road rider.
export const GEAR_SHAPES = {
  'dispatch-cap': [
    'M3 10h2V7h3V5h9v2h3v4h3v4H1v-4h2z',
    'M5 10h2V8h3V7h7v2h2v3h3v1H3v-1h2z',
    'M10 8h5v1h-4v1h4v2h-5v-1h4v-1h-4z',
  ],
  'imperial-laurel': [
    'M1 5h4v3h5v3h4V8h5V5h4v8h-4v3H5v-3H1z',
    'M2 6h2v3h4v2h3v3H6v-2H3zm20 0h-2v3h-4v2h-3v3h5v-2h3z',
    'M4 8h2v2H4zm14 0h2v2h-2zm-7 5h2v1h-2z',
  ],
  'champion-crown': [
    'M1 5h5v3h4V3h4v5h4V5h5v5h-2v6H3v-6H1z',
    'M2 6h3v3h6V4h2v5h6V6h3v3h-2v5H4V9H2z',
    'M11 9h2v3h-2zm-5 3h3v1H6zm9 0h3v1h-3z',
  ],
  'golden-shovel': [
    'M16 0h7v2h1v5h-2v2h-3v3h-3v3h-2v5h-3v3H7v1H1v-2H0v-6h2v-4h4v-2h6V8h3V5h1z',
    'M17 2h5v4h-3l-8 9v4H9v2H6v1H2v-5h2v-3h4v-2h2l7-7z',
    'M18 3h3v2h-3zM3 17h2v2H3zm3-2h3v1H6z',
  ],
  'obsidian-scoop': [
    'M17 0h5v2h2v4h-2v3h-3v3h-3v2h2v5h-3v3H4v-2H1v-3H0v-4h2v-2h11V9h3V5h1z',
    'M18 2h4v3h-2v2h-2v3h-3v2h-2v3H3v-2h10v-2h2V8h2V5h1zm-2 14h-2v3H5v-2H3v-2H1v2h2v3h11v-1h2z',
    'M19 3h2v2h-2zM6 13h7v1H6z',
  ],
}

export function GearArt({ id, marks=0, className='', label }) {
  const item = GEAR.find(entry=>entry.id===id)
  if (!item) return null
  const [shadow, fill, shine] = GEAR_SHAPES[item.art??id]
  const [trim, base, highlight] = gearColors(item,marks)
  const { level } = gearGrade(marks)
  return <svg className={`gear-art ${className}`} viewBox="0 0 24 24" role={label?'img':undefined} aria-label={label} aria-hidden={!label||undefined} shapeRendering="crispEdges">
    <path d={shadow} fill="#22172b" stroke={level>=3?trim:undefined}/>
    <path d={fill} fill={base}/><path d={shine} fill={highlight}/>
    {item.slot==='hat'&&<path d="M5 13h14v1H5z" fill={trim}/>}
    {level>=5&&<path d="M4 1h1v2h2v1H5v2H4V4H2V3h2zm15 17h1v2h2v1h-2v2h-1v-2h-2v-1h2z" fill={highlight}/>}
  </svg>
}

export function GearOverlay({ characterId, gear, marks, tool = true }) {
  return <span className="gear-overlay" data-gear-hero={characterId} aria-hidden="true">
    <GearArt id={gear?.hat} marks={marks?.[gear?.hat]} className="gear-overlay-hat"/>
    {tool&&<GearArt id={gear?.tool} marks={marks?.[gear?.tool]} className="gear-overlay-tool"/>}
  </span>
}
