import React from 'react'
import { OLYMPUS_TRIAL_BONUS } from '../data/gameData.js'

export default function TrialToggle({ enabled, onChange }) {
  return <label className="trial-toggle">
    <input type="checkbox" checked={enabled} onChange={event => onChange(event.target.checked)}/>
    <span><strong>Olympus Trials</strong><small>Tougher dispatches · separate records · +{OLYMPUS_TRIAL_BONUS} coins for an on-time run with 2★ or more</small></span>
  </label>
}
