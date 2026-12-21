import React, { useEffect, useRef, useState } from 'react'
import { FIRST_RUN_STEPS, guideHint, isGuiding, stepDone } from '../game/firstRun.js'
import { audio } from '../audio/chiptune.js'
import './firstRun.css'

export default function FirstRunGuide({ save, screen, onSkip }) {
  const [open, setOpen] = useState(true)
  const [flash, setFlash] = useState(null)
  const steps = save.firstRun?.steps || []
  const doneCount = steps.length
  const prevCount = useRef(doneCount)

  useEffect(() => {
    if (doneCount > prevCount.current) {
      audio.fanfare()
      const newest = steps[doneCount - 1]
      setFlash(newest)
      const timer = setTimeout(() => setFlash(null), 2400)
      prevCount.current = doneCount
      return () => clearTimeout(timer)
    }
    prevCount.current = doneCount
  }, [doneCount]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isGuiding(save)) return null
  const hint = guideHint(save, screen)
  const total = FIRST_RUN_STEPS.length
  return (
    <div className="firstrun">
      {hint && <div className="firstrun-bubble" role="status">
        <span className="firstrun-who">SCOOPS</span>
        <p>{hint.line}</p>
      </div>}
      <div className="firstrun-card">
        <button className="firstrun-toggle" onClick={() => setOpen(value => !value)} aria-expanded={open}>
          FIRST STEPS <b>{doneCount}/{total}</b> <span aria-hidden="true">{open ? '▾' : '▸'}</span>
        </button>
        {open && <>
          <ol className="firstrun-list">
            {FIRST_RUN_STEPS.map(step => {
              const ok = stepDone(save, step.id)
              return <li key={step.id} className={ok ? 'done' : flash === step.id ? 'flash' : ''}>
                <span aria-hidden="true">{ok ? '✓' : '○'}</span> {step.label}
              </li>
            })}
          </ol>
          <div className="firstrun-bar"><i style={{ width: `${(doneCount / total) * 100}%` }} /></div>
          <button className="firstrun-skip" onClick={onSkip}>I know the game - skip</button>
        </>}
      </div>
    </div>
  )
}
