import React, { useId } from 'react'
import { GRID, petMotion, petPixels, pixelRuns } from '../game/petArt.js'

function Backdrop({ kind, id }) {
  const bg = `${id}-bg`
  const glow = `${id}-glow`
  if (kind === 'temple') {
    return <>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#6b5a83" /><stop offset="1" stopColor="#2c2438" />
        </linearGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${bg})`} />
      <rect y="30" width={GRID} height="10" fill="#b9a88f" />
      <rect y="30" width={GRID} height="1" fill="#e5d6bd" />
      {[2, 35].map(x => <g key={x}>
        <rect x={x} y="6" width="3" height="25" fill="#e3d4bb" />
        <rect x={x} y="6" width="1" height="25" fill="#fff3dc" />
        <rect x={x - 1} y="5" width="5" height="2" fill="#c9b391" />
      </g>)}
      <path d="M5 6h30v2H5z" fill="#c9b391" />
      <path d="M17 3h6l2 3H15z" fill="#d9c39d" />
    </>
  }
  if (kind === 'sunset') {
    return <>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#f0a35e" /><stop offset=".6" stopColor="#b45f68" /><stop offset="1" stopColor="#402c4c" />
        </linearGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${bg})`} />
      <circle cx="29" cy="12" r="5" fill="#ffd98b" />
      <path d="M0 31l8-6 6 3 8-7 7 5 5-3 6 4v13H0z" fill="#3a2d47" />
      <path d="M0 35h40v5H0z" fill="#2b2136" />
    </>
  }
  if (kind === 'night') {
    return <>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2a3257" /><stop offset="1" stopColor="#111424" />
        </linearGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${bg})`} />
      <circle cx="30" cy="9" r="4" fill="#f2e7c4" />
      <circle cx="32" cy="8" r="4" fill="#232a4b" />
      {[[6, 7], [12, 4], [20, 9], [26, 16], [5, 17], [15, 14], [35, 20]].map(([x, y]) =>
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#e9e4c8" />)}
      <path d="M0 33l10-5 8 4 9-6 13 7v7H0z" fill="#171c2e" />
    </>
  }
  if (kind === 'gold') {
    return <>
      <defs>
        <radialGradient id={glow}>
          <stop stopColor="#a8813c" /><stop offset=".65" stopColor="#4a3524" /><stop offset="1" stopColor="#241a20" />
        </radialGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${glow})`} />
      {Array.from({ length: 12 }, (_, i) => {
        const angle = i / 12 * Math.PI * 2
        return <rect key={i} x={20 + Math.cos(angle) * 12} y={18 + Math.sin(angle) * 12} width="1" height="1" fill="#ffdc8c" />
      })}
      <circle cx="20" cy="18" r="13" fill="none" stroke="#f0c35c" strokeWidth="1" opacity=".35" />
    </>
  }
  if (kind === 'pond') {
    return <>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#377f91" /><stop offset=".55" stopColor="#244c62" /><stop offset="1" stopColor="#17283e" />
        </linearGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${bg})`} />
      <circle cx="30" cy="8" r="4" fill="#ffe5a0" />
      <circle cx="29" cy="7" r="4" fill="#377f91" />
      <ellipse cx="20" cy="31" rx="15" ry="4" fill="none" stroke="#64cfc2" strokeWidth="1" opacity=".75" />
      <ellipse cx="20" cy="35" rx="9" ry="2" fill="none" stroke="#8de5d0" strokeWidth="1" opacity=".55" />
      {[[5, 8], [10, 5], [34, 14], [7, 25], [34, 29]].map(([x, y]) =>
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#b9f2df" />)}
    </>
  }
  if (kind === 'aura') {
    return <>
      <defs>
        <radialGradient id={glow}>
          <stop stopColor="#6f4b8c" /><stop offset=".6" stopColor="#392a51" /><stop offset="1" stopColor="#191327" />
        </radialGradient>
      </defs>
      <rect width={GRID} height={GRID} fill={`url(#${glow})`} />
      <circle cx="20" cy="18" r="12" fill="none" stroke="#c9a6e6" strokeWidth="1" opacity=".5" />
      <circle cx="20" cy="18" r="16" fill="none" stroke="#8f6fb0" strokeWidth="1" opacity=".35" />
      {[[7, 9], [32, 6], [9, 27], [33, 25], [20, 2]].map(([x, y]) =>
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#f0d9ff" />)}
    </>
  }
  return <>
    <defs>
      <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#9cba82" /><stop offset="1" stopColor="#4c6e52" />
      </linearGradient>
    </defs>
    <rect width={GRID} height={GRID} fill={`url(#${bg})`} />
    <circle cx="31" cy="8" r="4" fill="#f7e2a0" />
    <path d="M0 29h40v11H0z" fill="#3d5c44" />
    <path d="M0 33l8-3 7 2 9-4 8 3 8-2v11H0z" fill="#4a6b4e" />
    {[4, 11, 18, 25, 33].map(x => <path key={x} d={`M${x} 36v-3h-1v-1h2v1h-1v3z`} fill="#7fa06a" />)}
  </>
}

export default function PetPortrait({ pet, className = '' }) {
  const id = useId().replace(/:/g, '')
  const runs = pixelRuns(petPixels(pet))
  return <svg xmlns="http://www.w3.org/2000/svg" className={`pet-portrait ${className}`.trim()} viewBox={`0 0 ${GRID} ${GRID}`}
    shapeRendering="crispEdges" role="img"
    aria-label={`${pet.name}, ${pet.species.name}, ${pet.breed.name}, ${pet.tier.name} rarity`} style={petMotion(pet)}>
    <style>{`.portrait-breathe{transform-box:fill-box;transform-origin:center bottom;animation:scuph-breathe var(--pet-breathe) ease-in-out infinite var(--pet-phase)}@keyframes scuph-breathe{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(calc(var(--pet-accent) * -.6px)) scaleY(calc(1 + var(--pet-accent) * .012))}}`}</style>
    <Backdrop kind={pet.background.id} id={id} />
    <g className="portrait-breathe">
      {runs.map((run, index) =>
        <rect key={index} x={run.x} y={run.y} width={run.width} height="1" fill={run.color} />)}
    </g>
  </svg>
}
