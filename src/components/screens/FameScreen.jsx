import React, { useMemo } from 'react'
import { achievementProgress } from '../../game/progression.js'
import { profile } from '../../game/riders.js'
import { MAX_LEVEL, careerRank } from '../../data/career.js'

const DEMO_LEADERS = [
  { name: 'Meme Caesar', score: 98240, level: 18, badge: 'OLYMPUS' },
  { name: 'Scoop Dogg', score: 87410, level: 16, badge: 'GOLDEN PAW' },
  { name: 'Pixel Praetor', score: 76880, level: 15, badge: 'ROUTE KING' },
  { name: 'Corgi Maximus', score: 69420, level: 14, badge: 'PARK LEGEND' },
  { name: 'The Clean One', score: 58750, level: 12, badge: 'THREE STAR' },
  { name: 'Bones Malone', score: 49380, level: 11, badge: 'BONE HOARDER' },
  { name: 'Aurelia Paws', score: 38760, level: 9, badge: 'GOLD LEASH' },
  { name: 'Duke of Dumps', score: 28190, level: 8, badge: 'STREET CREW' },
  { name: 'Pawblo Picasso', score: 19440, level: 6, badge: 'CARD COLLECTOR' },
  { name: 'Lil Scooper', score: 12100, level: 4, badge: 'ROOKIE' },
]

const number = value => Number(value || 0).toLocaleString()

export default function FameScreen({ save, onPlay, onBusiness, onRanked }) {
  const house = profile()
  const achievements = achievementProgress(save).filter(item => item.unlocked)
  const localScore = Math.round(
    (save.totalStars || 0) * 250
    + (save.routesCompleted || 0) * 100
    + (save.yardJobsCompleted || 0) * 140
    + (save.level || 1) * 100
    + (save.companionPlay?.bestScore || 0)
    + (save.companionPlay?.perfectCatches || 0) * 75,
  )
  const board = useMemo(() => {
    const you = {
      name: house.name || 'YOUR HOUSE',
      score: localScore,
      level: save.level || 1,
      badge: 'YOUR RECORD',
      you: true,
    }
    const all = [...DEMO_LEADERS, you].sort((a, b) => b.score - a.score)
    return { all, top: all.slice(0, 10), you }
  }, [house.name, localScore, save.level])
  const rank = board.all.findIndex(row => row.you) + 1
  const rows = board.top.some(row => row.you) ? board.top : [...board.top, board.you]

  return <div className="fame-screen">
    <header className="fame-hero">
      <div>
        <div className="eyebrow">SCŪPH COMMUNITY · SEASON 01</div>
        <h2>Hall of Fame</h2>
        <p>Ten houses. One board. Build your record and take the top spot.</p>
      </div>
      <div className="fame-hero-mark" aria-hidden="true">★</div>
    </header>

    <section className="fame-snapshot" aria-label="Your Hall of Fame snapshot">
      <div className="fame-you-card">
        <span className="fame-label">YOUR HOUSE</span>
        <strong>{house.name || 'Name your house in Empire HQ'}</strong>
        <small>{careerRank(save.level).title} · Level {save.level}/{MAX_LEVEL}</small>
      </div>
      <div className="fame-stat"><span>RANK</span><b>{rank ? `#${rank}` : '—'}</b></div>
      <div className="fame-stat"><span>FAME SCORE</span><b>{number(localScore)}</b></div>
      <div className="fame-stat"><span>ACHIEVEMENTS</span><b>{achievements.length}</b></div>
    </section>

    <section className="fame-board-card" aria-labelledby="fame-board-title">
      <div className="fame-board-head">
        <div>
          <span className="fame-label">SEASON SHOWCASE</span>
          <h3 id="fame-board-title">Top 10 SCŪPH'rs</h3>
        </div>
        <span className="fame-board-status"><i /> SHOWCASE + LOCAL</span>
      </div>
      <ol className="fame-leaderboard">
        {rows.map((row, index) => <li key={`${row.name}-${index}`} className={row.you ? 'is-you' : ''}>
          <span className={`fame-rank rank-${index + 1}`}>{row.you && index === 10 ? `#${rank}` : index + 1}</span>
          <span className="fame-avatar" aria-hidden="true">{row.name.slice(0, 1)}</span>
          <span className="fame-rider"><b>{row.name}{row.you && <em> YOU</em>}</b><small>LVL {row.level} · {row.badge}</small></span>
          <strong className="fame-score">{number(row.score)}</strong>
        </li>)}
      </ol>
      <p className="fame-board-note">Rivals are showcase data. Your row and score use this browser’s saved campaign record.</p>
    </section>

    <div className="fame-actions">
      <button className="primary-btn" onClick={() => onPlay?.('route')}>PLAY FOR FAME →</button>
      <button className="ghost-btn" onClick={onRanked}>VERIFIED DAILY BOARD →</button>
      <button className="ghost-btn" onClick={onBusiness}>OPEN LEDGER</button>
    </div>
  </div>
}
