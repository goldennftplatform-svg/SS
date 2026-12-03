import React from 'react'
import { BlockArt } from './BlockArt.jsx'
import { getOlympusPortrait } from '../data/olympusAssets.js'

export function ScoopKnight({ pose = 'ride' }) {
  const src = getOlympusPortrait('sir-scoops')
  if (src) return <img src={src} alt="Argos the Golden" className={`scoop-knight knight-${pose} pixel-art`} draggable="false" />
  return <BlockArt kind="worker" pose={pose} className={`scoop-knight knight-${pose}`} label="Argos the Golden"/>
}

export default function CharacterSprite({ character, pose = 'work', className = '' }) {
  const src = getOlympusPortrait(character?.id)
  if (src) return <img src={src} alt={character?.name || 'Character'} className={`character-sprite knight-${pose} pixel-art ${className}`.trim()} draggable="false" />
  if (character?.id === 'sir-scoops') return <ScoopKnight pose={pose} />
  return <BlockArt kind="worker" character={character} pose={pose} className={`scoop-knight knight-${pose} ${className}`.trim()} label={character?.name}/>
}
