import React, { useEffect, useState } from 'react'
import { companionCard, companionLink } from '../game/companionCards.js'

export default function CompanionShare({pet,motto,portraitRef}) {
  const [open,setOpen]=useState(false)
  const [card,setCard]=useState(null)
  const [message,setMessage]=useState('')
  const link=companionLink(pet.id)
  const tag=String(pet.id).padStart(4,'0')
  const filename=`EVERPAK-${tag}-${pet.name}.png`
  const title=`Meet ${pet.name} #${tag} · ${pet.species.name} · SCŪPH SAFARI`
  useEffect(()=>{
    if(!open)return
    let current=true, url
    setCard(null)
    setMessage('')
    companionCard(pet,motto,portraitRef.current.querySelector('.fieldlog-art')).then(blob=>{
      if(!current)return
      url=URL.createObjectURL(blob)
      setCard({blob,url})
    }).catch(()=>{if(current)setMessage('Card unavailable. You can still share the link.')})
    return ()=>{current=false;if(url)URL.revokeObjectURL(url)}
  },[open,pet,motto,portraitRef])

  async function copy() {
    try { await navigator.clipboard.writeText(link);setMessage('Companion link copied.') }
    catch { setMessage('Select and copy the link below.') }
  }
  async function share() {
    try {
      const files=[new File([card.blob],filename,{type:'image/png'})]
      await navigator.share({title,text:`${title}\n“${motto}”`,url:link,...(navigator.canShare?.({files})?{files}:{})})
    } catch(error) {
      if(error.name!=='AbortError')setMessage('Use Copy link or Save PNG to share.')
    }
  }
  return <div className="companion-share">
    <button className="ghost-btn" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide card':'Share companion'}</button>
    {open && <>
      {card && <img width="1200" height="630" src={card.url} alt={`${title}. ${motto}`}/>}
      <div>
        <button className="ghost-btn" onClick={copy}>Copy link</button>
        {card && <a className="ghost-btn" href={card.url} download={filename}>Save PNG</a>}
        {card && navigator.share && <button className="ghost-btn" onClick={share}>Share…</button>}
      </div>
      <small role="status">{message || (card?'Only the portrait and public story are shared.':'Drawing portrait…')}</small>
      <input aria-label="Companion link" value={link} readOnly onFocus={e=>e.target.select()}/>
    </>}
  </div>
}
