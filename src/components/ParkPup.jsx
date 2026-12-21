import React, { memo } from 'react'
import { petFor } from '../data/petCollection.js'
import { petPixels, pixelPaths } from '../game/petArt.js'
import './park.css'

// Both modes move their actors every frame. Share the art across those redraws.
const sprites = [1,2,7,145].map(id=>{
  const pet=petFor(id)
  return {name:pet.name,paths:[...pixelPaths(petPixels(pet,0,false))]}
})

export default memo(function ParkPup({index,running=true}){
  const {name,paths}=sprites[index]
  return <g className={running?'park-runner':''} aria-label={name} pointerEvents="none">
    <g transform="translate(-20 -20)" shapeRendering="crispEdges">
      {paths.map(([color,d])=><path key={color} fill={color} d={d}/>)}
    </g>
  </g>
})
