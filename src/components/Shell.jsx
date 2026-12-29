import React, {useEffect,useRef,useState} from 'react'
import {onlineRanks,profile} from '../game/riders.js'
import {empireAccount} from '../game/empireOnline.js'
import {anchorStatus} from '../game/saveAnchor.js'
import './playerMenu.css'
import { progressToNextLevel } from '../game/engine.js'
import { BRAND_ART, CHARACTERS } from '../data/gameData.js'
import { getOlympusPortrait } from '../data/olympusAssets.js'
import { achievementProgress, academyProgress } from '../game/progression.js'
import { careerRank } from '../data/career.js'
import { isUnlocked } from '../game/firstRun.js'

const NAV = [
  ['home','Play'],['empire','Empire HQ'],['map','Campaign Map'],['characters','Characters'],['academy','Academy'],['community','Community'],['fame','Hall of Fame'],['token','$SCUPH']
]

function PlayerMenu({active,save,setScreen,screen,muted,onToggleSound}){
  const [opened,setOpened]=useState(false)
  const [house,setHouse]=useState(()=>profile().name)
  const [cloud,setCloud]=useState(()=>Boolean(onlineRanks&&empireAccount()?.access_token))
  const [anchor,setAnchor]=useState(()=>({mode:'local'}))
  const root=useRef(null)
  const trigger=useRef(null)
  useEffect(()=>{
    if(!opened)return
    let active=true
    anchorStatus(save).then(s=>{if(active)setAnchor(s)}).catch(()=>{})
    return ()=>{active=false}
  },[opened,save.rev])
  useEffect(()=>{
    const refresh=()=>{
      setHouse(profile().name)
      setCloud(Boolean(onlineRanks&&empireAccount()?.access_token))
    }
    window.addEventListener('storage',refresh)
    window.addEventListener('safari-house',refresh)
    window.addEventListener('safari-account',refresh)
    return ()=>{
      window.removeEventListener('storage',refresh)
      window.removeEventListener('safari-house',refresh)
      window.removeEventListener('safari-account',refresh)
    }
  },[])
  useEffect(()=>setOpened(false),[screen])
  useEffect(()=>{
    if(!opened)return
    const outside=e=>{if(!root.current?.contains(e.target))setOpened(false)}
    const escape=e=>{
      if(e.key==='Escape'){setOpened(false);trigger.current?.focus()}
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    document.addEventListener('keydown',escape)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
      document.removeEventListener('keydown',escape)
    }
  },[opened])
  function go(id,anchor){
    setOpened(false)
    setScreen(id)
    requestAnimationFrame(()=>{
      const target=document.getElementById(anchor) || document.querySelector('.shell-main')
      if(!target)return
      target.tabIndex=-1
      target.focus({preventScroll:true})
      target.scrollIntoView({block:'start'})
    })
  }
  return <div className="player-menu" ref={root}>
    <button ref={trigger} className="player-toggle" aria-label={`Player account: ${house||active.name}`} aria-expanded={opened} aria-controls="player-options" onClick={()=>setOpened(!opened)}>
      <img src={getOlympusPortrait(active.id)} alt="" width="42" height="42"/>
      <span><strong>{house?`House of ${house}`:active.name}</strong><small>Lv {save.level} · {cloud?'Tracked account':'Local profile'}</small></span>
      <span aria-hidden="true">{opened?'▴':'▾'}</span>
    </button>
    <div id="player-options" hidden={!opened}>
      <div className="player-menu-status" data-account={cloud?'tracked':'local'}>
        <strong>{cloud?'✓ Permanently tracked account':'Local browser account'}</strong>
        <small>{cloud?'Signed in to cloud backup · campaign can be restored on another device.':'Saved on this device only · free play needs no wallet or sign-in.'}</small>
        <small className="player-menu-chain">{anchor.mode==='confirmed'?'✓ Sepolia save confirmed':
          anchor.mode==='pending'?'Sepolia snapshot submitted · awaiting confirmation':
          anchor.mode==='queued'?'Browser save retained · Sepolia snapshot ready from $SCUPH':
          'Browser save retained · one Sepolia snapshot per milestone from $SCUPH'}
          {anchor.snapshotCount>0?` · ${anchor.snapshotCount} on Sepolia`:''}</small>
      </div>
      <button className="player-menu-scuph" onClick={()=>go('token')}>🪙 $SCUPH &amp; save backup</button>
      <div className="player-menu-sep">Profile</div>
      <button onClick={()=>go('empire','house-title')}>{house?'Edit house name':'Name your house'}</button>
      <button onClick={()=>go('characters')}>Switch rider</button>
      <button onClick={()=>go('locker')}>Gear locker</button>
      <button onClick={()=>go('career')}>My career</button>
      {onlineRanks&&<button className="player-menu-account" onClick={()=>go('empire','empire-account')}>{cloud?'Cloud account & backup':'Create a permanent account'}</button>}
      <div className="player-menu-sep">Settings</div>
      <button onClick={onToggleSound}>{muted?'Turn sound on':'Turn sound off'}</button>
    </div>
  </div>
}

export default function Shell({save,screen,setScreen,children,onToggleSound,muted,notice}){
  const active = CHARACTERS.find(c=>c.id===save.activeCharacter) || CHARACTERS[0]
  const xp = progressToNextLevel(save.xp, save.level)
  const ach = achievementProgress(save).filter(a=>a.unlocked).length
  const ap = academyProgress(save)
  return <div className="scuph-shell">
    <aside className="scuph-nav" aria-label="Main navigation">
      <div className="brand-lockup">
        <h1><img src={BRAND_ART.logo} alt="SCŪPH SAFARI — The Age of Olympus" width="240" height="96"/></h1>
      </div>
      <div className="profile-mini">
        <PlayerMenu {...{active,save,setScreen,screen,muted,onToggleSound}}/>
        <button className="rank-nav" onClick={()=>{setScreen('career');window.scrollTo(0,0)}} aria-label={`Career ranks: ${careerRank(save.level).title}`}>{careerRank(save.level).title} ↗</button>
        <div className="xpbar" aria-label={xp.label}><i style={{width:`${xp.pct}%`}}/></div>
        <div className="row" style={{marginTop:8}}><span>{save.coins.toLocaleString()} game coins</span><span>🦴 {save.bones}</span><span>🏆 {ach}</span></div>
        <div className="small" style={{marginTop:6}}>Academy {ap.done}/{ap.total}</div>
      </div>
      <nav className="nav-links">
        {NAV.map(([id,label])=>{
          const locked = !isUnlocked(save, id)
          return <button key={id} aria-label={label.toUpperCase()} disabled={locked}
            title={locked ? 'Finish your first dispatch to unlock' : undefined}
            className={`${(screen===id || (screen==='locker'&&id==='characters'))?'active':''}${id==='token'?' nav-scuph':''}`}
            onClick={()=>setScreen(id)}>{label}{locked?' 🔒':''}</button>
        })}
      </nav>
      <div style={{display:'grid',gap:8}}>
        {notice ? <div className="result-toast" role="status" style={{margin:0,fontSize:12}}>{notice}</div> : null}
        <button className="ghost-btn" onClick={onToggleSound}>{muted?'🔇 Sound off':'🔊 Sound on'}</button>
        <div className="reward-nav-note">Game rewards have no cash value.</div>
        <button className="reward-policy-link" onClick={()=>{setScreen('token');window.scrollTo(0,0)}}>Game rewards &amp; $SCUPH disclosure</button>
      </div>
    </aside>
    <main className="shell-main">{children}</main>
  </div>
}
