import React from 'react'
import { petFor } from '../data/petCollection.js'
import YardJob from './YardJob.jsx'
import './companionWorld.css'

// The public Companion sample uses the same real service loop as SCŪPH SAFARI:
// discover, scoop, carry, unload, and clear the yard under pressure.
export default function CompanionWorld({ tokenId = 2, onQuit }) {
  const pet = petFor(tokenId)
  return <YardJob
    market={`${pet.name}'s Olympus Yard`}
    cityId={0}
    characterId="sir-scoops"
    gear={{ hat: null, tool: null }}
    gearMarks={{}}
    perks={[]}
    upgrades={{}}
    level={1}
    scoopOnly
    companionMode
    companionPet={pet}
    onQuit={onQuit}
    onCallout={() => {}}
    onFinish={() => {}}
  />
}
