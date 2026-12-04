import React, { useState } from 'react'
import { profile, saveName } from '../game/riders.js'
import './houseName.css'

export default function HouseNameForm({ records, onSave }) {
  const [savedName, setSavedName] = useState(() => profile().name)
  const [name, setName] = useState(savedName)
  const [notice, setNotice] = useState('')

  function submit(event) {
    event.preventDefault()
    try {
      const rider = saveName(name.trim(), records)
      setSavedName(rider.name)
      setName(rider.name)
      setNotice(`House of ${rider.name} saved.`)
      onSave?.(rider)
    } catch (error) {
      setNotice(error.message)
    }
  }

  return <>
    <form className="house-name-form" onSubmit={submit}>
      <label>
        House of
        <input aria-label="House name" placeholder="Cedar Fox" value={name}
          required maxLength={16} autoComplete="off"
          onChange={event => { setName(event.target.value); setNotice('') }}/>
      </label>
      <button className="ghost-btn" disabled={name.trim() === savedName}>Save house name</button>
    </form>
    {notice && <p role="status">{notice}</p>}
  </>
}
