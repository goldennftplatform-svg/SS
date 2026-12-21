import React, { useEffect, useState } from 'react'
import { onlineRanks, profile, validName } from '../../game/riders.js'
import { empireAccount, empireProfile, empireRankings, empireSignIn, empireSignOut } from '../../game/empireOnline.js'
import { dailyDispatch } from '../../game/dailyDispatch.js'
import { businessMoney } from '../../game/business.js'
import { cities } from '../../game/region.js'
import Headquarters from './Headquarters.jsx'
import HouseNameForm from '../HouseNameForm.jsx'
import './empire.css'

const boards={ lifetime:'Lifetime profit', weekly:'This week’s profit', margin:'Profit margin', dispatch:'Dispatch high score', daily:'Today’s dispatch', town:'Town profit' }

export default function EmpireScreen({ save, onDaily, onLedger, onMap, onForge, onCrew, onRestore, dailyResult, dailyPending }) {
  const daily=dailyDispatch()
  const [account,setAccount]=useState(empireAccount)
  const [cloud,setCloud]=useState(null)
  const [houseName,setHouseName]=useState(() => profile().name)
  const [status,setStatus]=useState('')
  const [pending,setPending]=useState(false)
  const [metric,setMetric]=useState('lifetime')
  const [town,setTown]=useState(daily.city)
  const [rankings,setRankings]=useState({status:'loading',rows:[]})

  useEffect(()=>{
    if(!onlineRanks||!account)return
    let active=true
    empireProfile().then(value=>{if(active)setCloud(value)}).catch(()=>{if(active)setStatus('Could not load your profile. Sign out and sign in to reconnect.')})
    return ()=>{active=false}
  },[account])
  useEffect(()=>{
    if(!onlineRanks)return
    let active=true
    setRankings({status:'loading',rows:[]})
    empireRankings(metric,metric==='town'?town:null).then(rows=>{
      if(active)setRankings({status:'ready',rows})
    }).catch(()=>{if(active)setRankings({status:'error',rows:[]})})
    return ()=>{active=false}
  },[metric,town,dailyPending])

  async function perform(action) {
    if(pending)return
    setPending(true)
    setStatus('')
    try { await action() }
    catch(error) {setStatus(error.message || 'Request failed. Your local campaign is still here.')}
    finally { setPending(false) }
  }

  return <div className="empire-screen">
    <section className="empire-panel empire-daily" aria-labelledby="daily-title">
      <div><div className="eyebrow">{daily.day} · UTC</div><h2 id="daily-title">Daily Dispatch</h2>
        <p>{cities[daily.city].name} · Mower Maze · {daily.fuel} stripes. Same layout and fuel for everyone.</p>
        {save.dailyRecords[daily.day]!=null&&<p>Local best: {save.dailyRecords[daily.day]} stripes.</p>}
        {dailyResult&&<p role="status">{dailyResult}</p>}
      </div>
      <button className="primary-btn" disabled={dailyPending} onClick={()=>onDaily(daily)}>{dailyPending?'Checking result…':'Start Daily Dispatch →'}</button>
    </section>
    <section className="empire-panel" aria-labelledby="house-title">
      <h2 id="house-title">{houseName ? `House of ${houseName}` : 'Name your house'}</h2>
      <p>Pick a name for your crew. It’s saved in this browser and used in the Hall of Fame and friend challenges.</p>
      <HouseNameForm records={save.routeRecords} onSave={rider => setHouseName(rider.name)}/>
    </section>
    <Headquarters save={save} onMap={onMap} onLedger={onLedger} onForge={onForge} onCrew={onCrew}/>
    <section className="empire-panel">
      <h2>Verified rankings</h2>
      <p>Only Daily Dispatch runs replayed by the server count. Profit is simulated; each date contributes at most one result.</p>
      <div className="empire-filters">
        <label>Ranking <select value={metric} onChange={event=>setMetric(event.target.value)}>{Object.entries(boards).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        {metric==='town'&&<label>Town <select value={town} onChange={event=>setTown(Number(event.target.value))}>{cities.map(city=><option key={city.id} value={city.id}>{city.name}</option>)}</select></label>}
      </div>
      {!onlineRanks?<p>Shared rankings aren’t connected. You can still play today’s board and keep a local record.</p>:
        rankings.status==='loading'?<p role="status">Loading rankings…</p>:
        rankings.status==='error'?<p role="status">Couldn’t load verified rankings.</p>:
        rankings.rows.length?<ol className="empire-rankings">{rankings.rows.map((row,index)=><li key={`${row.nickname}-${index}`}><span>{row.nickname}</span>
          <strong>{metric==='margin'?`${Number(row.margin)}%`:metric==='dispatch'||metric==='daily'?`${row.score} pts`:businessMoney(row.profit)}</strong></li>)}</ol>:
        <p>No verified runs in this category yet.</p>}
    </section>
    {onlineRanks&&<section className="empire-panel">
      <h2 id="empire-account">Empire profile</h2>
      <p>Back up this browser’s campaign and restore it on another device. Backup data never contributes to verified scores.</p>
      {!account?<form className="empire-account" onSubmit={event=>{
        event.preventDefault()
        const fields=new FormData(event.currentTarget)
        const signup=event.nativeEvent.submitter?.value==='signup'
        perform(async()=>{
          const signedIn=await empireSignIn(fields.get('email'),fields.get('password'),signup)
          if(signedIn)setAccount(empireAccount())
          else setStatus('Check your email to confirm your account, then sign in here.')
        })
      }}>
        <label>Email <input name="email" type="email" autoComplete="username" required/></label>
        <label>Password <input name="password" type="password" minLength={8} required/></label>
        <div className="career-actions"><button className="primary-btn" disabled={pending}>Sign in</button><button className="ghost-btn" value="signup" disabled={pending}>Create account</button></div>
      </form>:<>
        {cloud&&!cloud.nickname&&<form className="empire-account" onSubmit={event=>{
          event.preventDefault()
          const nickname = new FormData(event.currentTarget).get('nickname').trim()
          if(!validName(nickname)){setStatus('Use 2–16 letters, numbers, spaces, dashes or underscores.');return}
          perform(async()=>setCloud(await empireProfile({p_name:nickname})))
        }}>
          <label>Public nickname <input name="nickname" defaultValue={houseName} maxLength={16} required/></label>
          <button className="primary-btn" disabled={pending}>Create ranked profile</button>
        </form>}
        {cloud?.nickname&&<><p>Signed in as <strong>{cloud.nickname}</strong>.</p><div className="career-actions">
          <button className="primary-btn" disabled={pending} onClick={()=>{
            if(cloud.campaign&&!window.confirm('Replace your cloud backup with this browser’s campaign?'))return
            perform(async()=>{setCloud(await empireProfile({p_save:save,p_revision:cloud.revision}));setStatus('Campaign backup saved.')})
          }}>Back up this campaign</button>
          <button className="ghost-btn" disabled={!cloud.campaign||pending} onClick={()=>{
            if(window.confirm('Replace this browser’s campaign with the cloud backup?')){onRestore(cloud.campaign);setStatus('Cloud campaign restored.')}
          }}>Restore cloud backup</button>
        </div></>}
        <button className="ghost-btn" disabled={pending} onClick={()=>{empireSignOut();setAccount(null);setCloud(null);setStatus('Signed out. Your local campaign is still here.')}}>Sign out</button>
      </>}
      <p role="status">{status}</p>
    </section>}
  </div>
}
