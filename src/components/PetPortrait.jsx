import React, { memo, useMemo, useEffect, useState } from 'react'
import { GRID, petMotion, petPixels, pixelPaths, portraitSky, portraitTimings } from '../game/petArt.js'

function PetPortrait({ pet, className = '', showBackground = true, paused = false }) {
  const [frame,setFrame]=useState(0)
  useEffect(()=>{
    setFrame(0)
    if(paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const holds=portraitTimings(pet)
    let timer, index=0
    const next=()=>{
      timer=setTimeout(()=>{
        index=(index+1)%holds.length
        setFrame(index)
        next()
      },holds[index])
    }
    next()
    return ()=>clearTimeout(timer)
  },[pet.id,paused])
  const paths = useMemo(() => [...pixelPaths(petPixels(pet, frame, showBackground))], [pet.id, frame, showBackground])
  return <svg xmlns="http://www.w3.org/2000/svg" className={`pet-portrait ${className}`.trim()} viewBox={`0 0 ${GRID} ${GRID}`}
    shapeRendering="crispEdges" role="img" aria-label={`${pet.name}, ${pet.species.name}, ${pet.breed.name}, ${pet.tier.name} rarity`}
    data-frame={frame} style={petMotion(pet)}>
    {showBackground && <rect width={GRID} height={GRID} fill={portraitSky(pet)} />}
    <g className="portrait-breathe">
      {paths.map(([color, path]) => <path key={color} fill={color} d={path} />)}
    </g>
  </svg>
}

export default memo(PetPortrait)
