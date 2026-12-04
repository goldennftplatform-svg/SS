import React from 'react'
import { CAREER_RANKS } from '../data/career.js'
import './career.css'

export default function CareerBadge({ rank }) {
  const chapter = CAREER_RANKS.indexOf(rank)
  return <svg className="career-badge" viewBox="0 0 36 40" aria-hidden="true" shapeRendering="crispEdges" style={{'--rank-color':rank.color}}>
    <path fill="#120e19" d="M5 2h26v4h4v21h-4v5h-5v4h-5v3h-6v-3h-5v-4H5v-5H1V6h4z"/>
    <path fill="var(--rank-color)" d="M6 3h24v4h4v19h-4v5h-5v4h-5v3h-4v-3h-5v-4H6v-5H2V7h4z"/>
    <path fill="#302242" d="M8 5h20v4h4v15h-4v5h-5v4h-5v2h-1v-2h-4v-4H8v-5H4V9h4z"/>
    {chapter===0?<path fill="var(--rank-color)" d="M9 14h2v9h15v-4h2v8h-2v-2H11v2H9zm3 2h4v2h-4zm0 3h12v3H12z"/>:
      <g fill="var(--rank-color)">
        {chapter>4?<path d="M7 12h4v2h4v-4h2V7h2v3h2v4h4v-2h4v6h-2v3H9v-3H7z"/>:<path d="M13 10h10v3h4v4h-4v4H13v-4H9v-4h4z"/>}
        {Array.from({length:Math.min(chapter,5)},(_,i)=><rect key={i} x={10+i*4} y="25" width="3" height="3"/>)}
      </g>}
    {chapter>=8&&<path fill="#fff0b5" d="M5 9h2v2H5zm24 0h2v2h-2zM17 10h2v5h-2z"/>}
  </svg>
}
