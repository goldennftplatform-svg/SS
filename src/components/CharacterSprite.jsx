import React from 'react'
import { BlockArt } from './BlockArt.jsx'
import { getOlympusPortrait } from '../data/olympusAssets.js'
import { GearOverlay } from './GearArt.jsx'

export function ScoopKnight({ pose = 'ride' }) {
  const src = getOlympusPortrait('sir-scoops') || './assets/olympus/characters/argos-golden.png'
  return <img src={src} alt="Argos the Golden" className={`scoop-knight knight-${pose} pixel-art`} draggable="false" />
}

export default function CharacterSprite({ character, pose = 'work', className = '', gear, gearMarks, gearTool=true }) {
  const src = getOlympusPortrait(character?.id)
  if (src) {
    const image = <img src={src} alt={character?.name || 'Character'} className={`character-sprite knight-${pose} pixel-art ${className}`.trim()} draggable="false"/>
    return gear?<span className="gear-avatar">{image}<GearOverlay characterId={character.id} gear={gear} marks={gearMarks} tool={gearTool}/></span>:image
  }
  if (character?.id === 'sir-scoops') return <ScoopKnight pose={pose} />
  return <BlockArt kind="worker" character={character} pose={pose} className={`scoop-knight knight-${pose} ${className}`.trim()} label={character?.name}/>
}
