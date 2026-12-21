import React, { useEffect, useState } from 'react'
import { getOlympusPortrait } from '../../data/olympusAssets.js'
import { makeAchievementCard } from '../../game/achievementCard.js'

export default function AchievementCard({ hero, level, unlocked, total }) {
  const [card, setCard] = useState(null)
  const [error, setError] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const caption = `${hero.name} · Level ${level} · ${unlocked}/${total} achievements in SCŪPH SAFARI: The Age of Olympus. EVERPAK EP-0001 · https://ss.aisp.live/`

  useEffect(() => {
    let active = true
    let url
    setCard(null)
    setError(false)
    makeAchievementCard({ portrait: getOlympusPortrait(hero.id), name: hero.name, level, unlocked, total })
      .then(({ still, blob }) => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setCard({ still, url })
      })
      .catch(() => { if (active) setError(true) })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [hero.id, hero.name, level, unlocked, total])

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption)
      setCopyStatus('Caption copied.')
    } catch { setCopyStatus('Select and copy the caption below.') }
  }

  return <section className="panel-card community-share" aria-labelledby="community-share-title">
    <div className="eyebrow">RIDER TROPHY CARD</div>
    <h3 id="community-share-title">Share your run</h3>
    <div className="trophy-preview">
      {card ? <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={card.still}/>
        <img src={card.url} width="320" height="176" alt={`${hero.name}’s trophy card: level ${level}, ${unlocked} of ${total} achievements`}/>
      </picture> : <p role="status">{error ? 'Couldn’t create the GIF. Your caption is still available.' : `Creating ${hero.name}’s card…`}</p>}
    </div>
    <div className="trophy-actions">
      {card && <a className="primary-btn" href={card.url} download={`scuph-${hero.id}-level-${level}.gif`}>Download GIF ↓</a>}
      <button className="ghost-btn" onClick={copyCaption}>Copy caption</button>
    </div>
    {copyStatus && <p className="small" role="status">{copyStatus}</p>}
    {copyStatus.startsWith('Select') && <input className="trophy-caption" aria-label="Share caption" readOnly value={caption} onFocus={event=>event.target.select()}/>}
  </section>
}
