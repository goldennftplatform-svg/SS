import React from 'react'
import { ScoopKnight } from './CharacterSprite.jsx'

export default function TitleScreen({ onPlay, save }) {
  return (
    <div className="screen title-screen realm-bg realm-golden-acropolis">
      <div className="sunburst" aria-hidden="true" />
      <div className="title-card">
        <div className="title-badge">SCUPH.COM • THE AGE OF OLYMPUS</div>
        <h1 className="game-title">
          <span className="title-scuph">SCUPH</span>
          <span className="title-safari">SAFARI</span>
        </h1>
        <p className="title-tagline">Making the world cleaner, one scoop at a time.</p>
        <div className="title-art">
          <ScoopKnight pose="hero" />
        </div>
        <button className="btn btn-primary big" onClick={onPlay}>
          {save.routesCompleted > 0 ? 'CONTINUE THE QUEST' : 'BEGIN YOUR QUEST'}
        </button>
        <p className="title-footnote">Free to play • Retro pixel myth • Time to SCUPH.</p>
      </div>
    </div>
  )
}
