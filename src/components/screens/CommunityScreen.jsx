import React from 'react'
import { characterById } from '../../game/engine.js'
import { achievementProgress } from '../../game/progression.js'
import AchievementCard from './AchievementCard.jsx'
import './community.css'

export default function CommunityScreen({ save, onFame }) {
  const achievements = achievementProgress(save)
  const unlocked = achievements.filter(a => a.unlocked).length
  return <div className="community-screen">
    <div className="section-title"><h2>SCUPH Community</h2></div>
    <div className="community-feature">
      <AchievementCard hero={characterById(save.activeCharacter)} level={save.level} unlocked={unlocked} total={achievements.length}/>
      <section className="panel-card community-rival">
        <div className="eyebrow">RIDER CHALLENGES</div>
        <h3>Give a friend a score to beat</h3>
        <p>Pick a dispatch in the Hall of Fame and send a challenge link with your best score.</p>
        <button className="ghost-btn" onClick={onFame}>Open Hall of Fame →</button>
      </section>
    </div>
    <section className="panel-card community-achievements">
      <h3>Achievements · {unlocked}/{achievements.length}</h3>
      <div className="character-grid">{achievements.map(a => <article key={a.id} className="character-card">
        <span aria-hidden="true">{a.icon}</span><h4>{a.name}</h4><p className="small">{a.desc}</p><span className="badge">{a.unlocked?'Unlocked':'Locked'}</span>
      </article>)}</div>
    </section>
  </div>
}
