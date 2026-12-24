import React, { useCallback, useEffect, useRef, useState } from 'react'
import Region from './components/Region.jsx'
import Hub from './components/Hub.jsx'
import RouteGame from './components/RouteGame.jsx'
import RouteArrival from './components/RouteArrival.jsx'
import MowerMaze from './components/MowerMaze.jsx'
import PackWalk from './components/PackWalk.jsx'
import FetchRelay from './components/FetchRelay.jsx'
import RiderBoard from './components/RiderBoard.jsx'
import Shell from './components/Shell.jsx'
import HomeScreen from './components/screens/HomeScreen.jsx'
import CareerScreen from './components/screens/CareerScreen.jsx'
import BusinessScreen from './components/screens/BusinessScreen.jsx'
import EmpireScreen from './components/screens/EmpireScreen.jsx'
import CharactersScreen from './components/screens/CharactersScreen.jsx'
import AcademyScreen from './components/screens/AcademyScreen.jsx'
import CommunityScreen from './components/screens/CommunityScreen.jsx'
import FameScreen from './components/screens/FameScreen.jsx'
import TokenScreen from './components/screens/TokenScreen.jsx'
import { autoAnchor, getAnchorPlayer, saveAnchorConfig } from './game/saveAnchor.js'
import CompanionPlay from './components/CompanionPlay.jsx'
import CompanionFieldLog from './components/CompanionFieldLog.jsx'
import { sharedCompanion } from './game/companionCards.js'
import { activeCompanion, bondStatus, rememberGame } from './game/companionBond.js'
import { petFor } from './data/petCollection.js'
import {BUSINESS_BOARD,challenge,recordScore,syncBoard,profile,onlineRanks} from './game/riders.js'
import YardJob from './components/YardJob.jsx'
import Results from './components/Results.jsx'
import PerkScreen from './components/PerkScreen.jsx'
import FirstRunGuide from './components/FirstRunGuide.jsx'
import { completeFirstRun, firstAction, isGuiding, isUnlocked, markFirstStep, startVisit } from './game/firstRun.js'
import { Dialogue, Callout } from './components/Dialogue.jsx'
import { audio } from './audio/chiptune.js'
import { buildLines } from './data/dialogue.js'
import { PERKS, OLYMPUS_TRIAL_BONUS, SCUPH_ROUTE_BONUS, SCUPH_ROUTE_TARGET } from './data/gameData.js'
import { GEAR, gearForSlot } from './data/gear.js'
import { MAX_LEVEL, careerRank } from './data/career.js'
import { buyGearPack } from './game/gearPacks.js'
import { businessReceipt, businessTotals, recordBusinessJob } from './game/business.js'
import { dispatchAdjustments } from './game/dispatchChoices.js'
import { headquartersProgress, headquartersTitles } from './game/headquarters.js'
import { submitDaily } from './game/empireOnline.js'
import { updateRecurringContract } from './game/contracts.js'
import { FIELDWORK } from './data/fieldwork.js'
import { cities, open, owned, count, expand, dividend, canvass, neighbors } from './game/region.js'
import {
  loadSave, migrateSave, persistSave, readSavedGame, saveStorageKey, applyRewards, buyUpgrade, upgradeCost, scoreRoute, scoreYardJob, characterById,
  grantPerk, rollPerkChoices, makeContract, updateContract, logEvent, markDialogue, advanceXp,
} from './game/engine.js'

function withPerkOffer(next) {
  if (next.perkChoices?.length) return next
  return { ...next, perkChoices: rollPerkChoices(next).map(p => p.id) }
}

export default function App({bootTime}) {
  const [companionLevel, setCompanionLevel] = useState('classic')
  const [visitor,setVisitor] = useState(()=>challenge() ? null : sharedCompanion())
  const [save, setSaveState] = useState(() => {
    const s = loadSave()
    return s.contract ? s : { ...s, contract: makeContract(s, cities) }
  })
  const perkChoices = save.perkChoices.map(id => PERKS.find(p => p.id === id))
  const [screen, setScreen] = useState(()=>perkChoices.length?'perk':challenge()?'fame':isGuiding(save)?'guide':'home')
  const [city, setCity] = useState(() => cities[save.lastCity]?.id ?? 0)
  const [currentJob, setJobConfig] = useState(null)
  const jobConfig = screen==='guide' ? {city:0,type:'route',intro:true,trial:false,ride:{points:0,mistakes:0}} : currentJob
  const [lastRewards, setLastRewards] = useState(null)
  const [daily,setDaily] = useState(null)
  const [dailyResult,setDailyResult] = useState('')
  const [dailyPending,setDailyPending] = useState(false)
  const [leveledUp, setLeveledUp] = useState(false)
  const [perkReturn, setPerkReturn] = useState(()=>challenge()?'fame':'map')
  const [dialogue, setDialogue] = useState(null)
  const [callout, setCallout] = useState(null)
  const [muted, setMuted] = useState(audio.muted)
  const [saveNotice, setSaveNotice] = useState(null)
  const afterDialogue = useRef(null)
  const lastCallout = useRef(0)
  const currentSave = useRef(save)
  const [retryJob,setRetryJob] = useState(null)
  const adoptSave = useCallback(latest => {
    currentSave.current = latest
    setSaveState(latest)
  }, [])

  useEffect(() => audio.onChange(setMuted), [])
  useEffect(() => { audio.setLevel(save.level) }, [save.level])
  // Browser retention outbox: every local save is compressed into localStorage
  // right away, coalesced to one Sepolia snapshot per progression milestone
  // (debounced, cooldown + daily capped) so repeat play never spams the testnet.
  useEffect(() => {
    if (!saveAnchorConfig().contract) return
    const timer = setTimeout(() => {
      autoAnchor(save, { player: getAnchorPlayer(), ...saveAnchorConfig() })
        .catch(err => console.warn('save outbox', err))
    }, 600)
    return () => clearTimeout(timer)
  }, [save.rev])
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== (window.specialStorage?.prefix ?? '') + saveStorageKey()) return
      const latest = readSavedGame()
      if (!latest) return
      if (latest.rev > currentSave.current.rev) {
        adoptSave(latest)
        setCity(cities[latest.lastCity]?.id ?? 0)
        setSaveNotice('Another tab updated this save. Loaded the latest save.')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [adoptSave])

  // Commit outside React state updaters, which React may replay. Callers can
  // now wait for a successful write before showing a receipt or promotion.
  const setSaveSafe = useCallback((updater, expectedRev = currentSave.current.rev) => {
    const prev = currentSave.current
    const next = typeof updater === 'function' ? updater(prev) : updater
    const res = persistSave({...next,rev:expectedRev}, {expectedRev})
    if (res.ok) {
      adoptSave(res.save)
      setSaveNotice(null)
      return true
    }
    if (res.stale) {
      adoptSave(res.save)
      setCity(cities[res.save.lastCity]?.id ?? 0)
      setSaveNotice('Another tab changed this save. Your last action was not applied.')
    } else setSaveNotice('Could not save. Storage is full or blocked. Free some space or allow storage and try again.')
    return false
  }, [adoptSave])
  const restoreFromSepolia = useCallback((recovered) => {
    if (setSaveSafe(() => recovered)) {
      setCity(cities[recovered.lastCity]?.id ?? 0)
      setSaveNotice('Campaign restored from Sepolia.')
    }
  }, [setSaveSafe])
  useEffect(() => {
    const gameModes = new Set(['route', 'yard', 'mower', 'walk', 'fetch', 'guide', 'companion-world'])
    const track = gameModes.has(screen) ? (jobConfig?.urgency ? 'urgent' : 'route') : 'main'
    audio.setTrack(track)
  }, [screen, jobConfig?.urgency])

  const showDialogue = useCallback((key, ctx, after) => {
    const lines = buildLines(key, ctx)
    if (!lines.length) { after?.(); return }
    afterDialogue.current = after
    setDialogue({ lines, key })
  }, [])

  const calloutLine = useCallback((key, ctx) => {
    const now = Date.now()
    if (now - lastCallout.current < 4000) return
    lastCallout.current = now
    const line = buildLines(key, ctx)[0]
    if (line) setCallout(line)
  }, [])

  const started = useRef(false)
  useEffect(() => {
    if(started.current)return
    started.current=true
    setSaveSafe(s=>startVisit(isGuiding(s)?markDialogue(markDialogue(s,'intro'),'dispatch'):s,bootTime))
  }, [bootTime,setSaveSafe])
  useEffect(()=>{
    if(screen==='guide' && !isGuiding(save))setScreen(perkChoices.length?'perk':'home')
  },[screen,save,perkChoices.length])

  const briefJob = (type, lessonId) => {
    if (!open(save, city) || !isUnlocked(save,`mode:${type}`)) return
    const market = cities[city]
    const jobType = type
    const config = { city, type: jobType, urgency: type === 'urgent', trial: save.settings.trials === true, lessonId }
    setJobConfig(config)
    audio.select()
    if(['mower','walk','fetch'].includes(type)){setScreen(type);return}
    if (save.dialogueSeen?.includes('dispatch')) { setScreen('route'); return }
    const lines = [
      ...buildLines('dispatch', { city: market.name, job: jobType === 'yard' ? 'courtyard service' : 'chariot run' }),
      ...buildLines('routeStart', {}),
    ]
    afterDialogue.current = () => {
      setSaveSafe((s) => markDialogue(s, 'dispatch'))
      setScreen('route')
    }
    setDialogue({ lines, key: 'dispatch' })
  }

  const setTrials = (enabled) => setSaveSafe(current => ({
    ...current, settings: { ...current.settings, trials: enabled },
  }))

  const equipGear = (slot, id) => {
    if (slot !== 'hat' && slot !== 'tool') return
    audio.select()
    setSaveSafe(current => {
      const item = gearForSlot(id, slot, current.level)
      if (id !== null && !item) return current
      return { ...current, gear: { ...current.gear, [slot]: item?.id ?? null } }
    })
  }

  const equipCompanion = (tokenId) => {
    const id = Math.max(1, Math.min(2222, Math.trunc(Number(tokenId) || 1)))
    audio.select()
    setSaveSafe(current => ({ ...current, companionPfp: id }))
  }

  const saveNotes=(id,notes)=>setSaveSafe(current=>({
    ...current,companionMastery:{...current.companionMastery,[id]:{...current.companionMastery[id],notes}},
  }))

  const markLogStep = () => !isGuiding(currentSave.current) || setSaveSafe(current => markFirstStep(current, 'log'))
  const recordAction = useCallback(event=>{
    const next=firstAction(currentSave.current,event)
    if(next!==currentSave.current)setSaveSafe(next)
  },[setSaveSafe])

  const openGearPack = (itemId, packId, currency) => {
    audio.coin()
    setSaveSafe(current=>buyGearPack(current,itemId,packId,currency))
  }

  const playDaily = (dispatch) => {
    if(dailyPending)return
    setDaily(dispatch)
    setDailyResult('')
    audio.select()
    setScreen('daily')
  }

  const finishDaily = async (result) => {
    setScreen('empire')
    if(result.late){setDailyResult('Dispatch incomplete. Try again for a recorded finish.');return}
    const moves=result.directions.length
    const saved = setSaveSafe(current=>{
      const token=activeCompanion(current)
      return {...current,companionMastery:{...current.companionMastery,[token]:rememberGame(current.companionMastery[token],{mode:'daily'})},
        dailyRecords:{...current.dailyRecords,[daily.day]:Math.min(moves,current.dailyRecords[daily.day]??moves)}}
    })
    if(!saved){setDailyResult('Dispatch not saved. No result submitted.');return}
    setDailyResult(`Grove cleared in ${moves} stripes. Local result saved.`)
    setDailyPending(true)
    try {
      const verified=await submitDaily(daily.day,result.directions)
      if(verified)setDailyResult(`Verified best: ${verified.moves} stripes · ${verified.score} points.`)
      else if(onlineRanks)setDailyResult(`Grove cleared in ${moves} stripes. Sign in with a ranked profile before playing to post a verified result.`)
    } catch {setDailyResult('Local result saved, but verification failed. Check your profile and retry today’s dispatch.')}
    finally {setDailyPending(false)}
  }

  const completeJob = (result, scorer) => {
    const rewards = scorer({ ...result, upgrades: save.upgrades })
    // Several modes share the yard scoring formula, but only a refresh counts as a perfect yard.
    rewards.yardRefresh = jobConfig.type==='yard' && !result.late
    if (!jobConfig.intro && !result.late && rewards.stars >= 2) {
      const offers = {
        yard: { service: 'Waste Care add-on', prompt: 'The customer asks: “Could you add a weekly waste-care visit while you are already here?”', offer: 'Offer the recurring add-on', decline: 'Keep today’s job focused', coins: 35, xp: 45 },
        walk: { service: 'Photo-update upgrade', prompt: 'The customer asks: “Could we add photo updates to every walk?”', offer: 'Offer the photo-update upgrade', decline: 'Do not upsell this visit', coins: 30, xp: 40 },
        mower: { service: 'Seasonal yard plan', prompt: 'The customer asks: “Can you keep the lawn on a seasonal schedule?”', offer: 'Offer the seasonal plan', decline: 'Leave the next service for later', coins: 30, xp: 40 },
        fetch: { service: 'Boarding/daycare inquiry', prompt: 'The customer asks: “Do you also help with daycare drop-ins?”', offer: 'Offer a daycare consultation', decline: 'Stay with the booked service', coins: 25, xp: 35 },
      }
      rewards.upsell = offers[jobConfig.type] || offers.yard
    }
    if (save.level >= MAX_LEVEL) rewards.xp = 0
    const recordKey = `${jobConfig.city}:${jobConfig.type}`
    const recordType = jobConfig.trial ? 'trialRecords' : 'routeRecords'
    const previousBest = save[recordType]?.[recordKey]
    const newBest = !jobConfig.intro && !result.late && (previousBest == null || result.points > previousBest)
    rewards.trial = jobConfig.trial
    {
      rewards.coins += result.tip
      rewards.routeCard = jobConfig.intro ? 'First cleanup · 3 piles delivered' : jobConfig.type==='fetch'
        ? `${result.serviceLabel} · ${result.points} relay pts${result.tip?' · +25 game coins for speedy returns':''}`
        : jobConfig.type==='walk'
        ? `${result.serviceLabel} · ${result.points} walk pts${result.tip?' · +25 game coins for a happy pack':''}`
        : jobConfig.type==='mower'
        ? `${result.serviceLabel} · ${result.points} lawn pts${result.tip?' · +25 game coins for efficient mowing':''}`
        : `Ride ${jobConfig.ride.points} + service ${result.points-jobConfig.ride.points} = ${result.points} pts · ${result.delivered}/5 piles hauled · ${result.late ? 'Service incomplete · ' : ''}${result.badges}/3 brass paws`
      if (jobConfig.ride && !result.late) rewards.scuphBonus = result.tip
      rewards.routeCard += newBest ? ` · New ${jobConfig.trial?'trial':'town'} best!` : previousBest!=null ? ` · Best: ${previousBest}` : ''
    }
    const late = !!result.late
    rewards.packPoints = !late && Number.isSafeInteger(result.points) && result.points > 0 ? result.points : 0
    if (late) {
      rewards.coins = Math.round(rewards.coins * 0.5)
      rewards.xp = Math.round(rewards.xp * 0.6)
      rewards.repDelta = +(rewards.repDelta - 0.3).toFixed(2)
      rewards.late = true
    }
    const id = jobConfig.city
    const market = cities[id]
    const errors = (result.mistakes ?? 0) + (jobConfig.ride?.mistakes ?? 0)
    const adjustments = dispatchAdjustments(jobConfig.type, result, jobConfig.ride)
    rewards.businessReceipt = businessReceipt(jobConfig.type,rewards.revenue,late,errors,adjustments)
    const recurring=updateRecurringContract(save.recurringCustomers[id],{
      mode:jobConfig.type, day:new Date().toISOString().slice(0,10),profit:rewards.businessReceipt.profit, stars:rewards.stars, late,
    })
    rewards.recurringMessage=recurring.message
    rewards.customerSigned = recurring.account.active && !save.recurringCustomers[id]?.active
    rewards.businessReceipt.collected+=recurring.bonus
    rewards.businessReceipt.profit+=recurring.bonus
    const businessUpdate = recordBusinessJob(save.business,id,rewards.businessReceipt)
    rewards.revenue = rewards.businessReceipt.collected
    rewards.businessMilestones = businessUpdate.reached
    const bonus = dividend(save)
    const streakBonus = !late && (save.streak || 1) >= 3 ? 15 : 0
    rewards.trialBonus = jobConfig.trial && !late && rewards.stars >= 2 ? OLYMPUS_TRIAL_BONUS : 0
    rewards.coins += bonus + streakBonus + rewards.trialBonus + businessUpdate.bonus

    const contract = updateContract(save, cities, {
      city: id, type: jobConfig.type, jobType: market.special, stars: rewards.stars,
    })
    rewards.contractBonus = contract.reward || 0
    rewards.contractLabel = contract.label

    const quality = !late && result.performance >= 0.3
    let next = expand(applyRewards(contract.save, rewards), id, quality ? rewards.stars + Number(market.special === jobConfig.type) : 0)
    if(!late){
      const token=activeCompanion(next)
      const mastery=rememberGame(next.companionMastery[token],{mode:jobConfig.intro?'cleanup':jobConfig.type,stars:rewards.stars,score:result.points})
      next.companionMastery={...next.companionMastery,[token]:mastery}
      const bond=bondStatus(mastery)
      rewards.bond=`${petFor(token).name} · ${bond.rank} · ${bond.announcement?`New Field Log chapter: ${bond.announcement}`:bond.next}`
    }
    next.business = businessUpdate.business
    next.recurringCustomers = { ...next.recurringCustomers, [id]:recurring.account }
    const lesson=FIELDWORK[jobConfig.lessonId]
    if(lesson){
      const passed=!late && rewards.businessReceipt.profit>=(lesson.profit??-Infinity)
      if(passed)next.fieldwork={...next.fieldwork,[jobConfig.lessonId]:true}
      rewards.fieldwork=passed?'Academy fieldwork complete.':`Fieldwork goal: ${lesson.goal}`
    }
    next.packPoints = Math.min(Number.MAX_SAFE_INTEGER,next.packPoints+rewards.packPoints)
    // Missing the departure window costs a regular, not just a worse grade.
    if (late) next = { ...next, territories: { ...next.territories, [id]: Math.max(0, count(next, id) - 1) } }
    const headquartersStage = headquartersProgress(next).stage
    if (headquartersStage > headquartersProgress(save).stage) rewards.headquartersUpgrade = headquartersTitles[headquartersStage]
    next.lastCity = id
    if (newBest) next[recordType] = { ...next[recordType], [recordKey]: result.points }
    next.streak = !late && rewards.stars >= 2 ? (save.streak || 1) + 1 : 1
    const won = !owned(save, id) && owned(next, id)
    const newMarkets = neighbors(id).filter((i) => !open(save, i) && open(next, i)).map((i) => cities[i].name)
    const delta = count(next, id) - count(save, id)
    const regulars = delta < 0 ? 'Lost a regular' : `+${delta} regular${delta === 1 ? '' : 's'}`
    rewards.dispatch = `${market.name}: ${regulars}. ${won ? (id === 19 ? 'Olympia secured! Campaign won. ' : 'Branch established! ') : ''}${newMarkets.length ? 'Roads opened: ' + newMarkets.join(', ') + '. ' : ''}${bonus ? 'Network bonus: +' + bonus + ' game coins. ' : ''}${streakBonus ? 'Streak bonus: +' + streakBonus + ' game coins. ' : ''}${late ? ' LATE: game rewards and reputation reduced. ' : ''}${!quality && !late ? ' More completed work earns referrals.' : ''}`
    next = logEvent(next, `${late ? '⏰' : won ? '🏁' : '🧹'} ${market.name} ${jobConfig.type} · ${rewards.stars}★ · +${rewards.coins}🪙${late ? ' · LATE' : ''}`)
    if(!late) next = markFirstStep(next, 'job')

    const didLevel = next.level > save.level
    rewards.gearUnlocks = GEAR.filter(item=>item.level>save.level && item.level<=next.level)
    const promotedRank = careerRank(next.level)
    rewards.promotion = promotedRank !== careerRank(save.level) ? promotedRank : null
    if (didLevel) next = withPerkOffer(next)
    const commitJob = () => {
      if (!setSaveSafe(next,save.rev)) {
        setRetryJob(()=>currentSave.current.rev===save.rev ? commitJob : null)
        setScreen('unsaved')
        return
      }
      setRetryJob(null)
      if(jobConfig.intro){
        setLastRewards(rewards)
        setScreen(isGuiding(next)?'guide':next.perkChoices.length?'perk':'home')
        audio.coin()
        return
      }
      if(!late && !jobConfig.trial){
        try { recordScore(jobConfig.type,result.points) }
        catch { setSaveNotice('Dispatch saved. The local leaderboard could not be updated.') }
        if(onlineRanks && profile().name)syncBoard(jobConfig.type,next.routeRecords).catch(()=>{})
      }
      if (onlineRanks && profile().name) syncBoard(BUSINESS_BOARD,undefined,businessTotals(businessUpdate.business).profit).catch(()=>{})
      setLeveledUp(didLevel)
      setLastRewards(rewards)
      audio.coin()
      const lines = [
        ...(won ? buildLines(id === 19 ? 'olympia' : 'branch', { city: market.name }) : []),
        ...(contract.completed ? buildLines('contract', { goal: contract.label, reward: contract.reward }) : []),
      ]
      if (won) audio.fanfare()
      setScreen('results')
      if (lines.length) setDialogue({ lines, key: 'dispatch' })
    }
    commitJob()
  }

  const buy = (id, def) => {
    const price = upgradeCost(def, save.upgrades[id] || 0)
    const res = buyUpgrade(save, id, def)
    if (res.ok) {
      if (setSaveSafe(res.save,save.rev)) audio.coin()
      else audio.hurt()
    }
    else { audio.hurt(); setSaveNotice(res.reason === 'maxed' ? 'That upgrade is already maxed.' : res.reason === 'locked' ? 'That upgrade is locked.' : `Not enough coins (${price} needed).`) }
  }

  const afterResults = () => {
    if (leveledUp && perkChoices.length > 0) {
      audio.fanfare()
      setPerkReturn('map')
      setScreen('perk')
    } else setScreen('map')
  }

  const pickPerk = (id) => {
    audio.select()
    if (id && !setSaveSafe((s) => grantPerk(s, id))) return
    setScreen(perkReturn)
  }

  const saveLesson = (next) => {
    if (next.level <= save.level) { if(setSaveSafe(next,save.rev)) audio.coin(); return }
    if(!setSaveSafe(withPerkOffer(next),save.rev)) return
    audio.fanfare()
    setPerkReturn('academy')
    setScreen('perk')
  }

  const reset = () => {
    if (window.confirm('Reset all SCŪPH SAFARI progress? This cannot be undone.')) {
      const fresh = startVisit(markDialogue(markDialogue(migrateSave({}),'intro'),'dispatch'),Date.now())
      if(!setSaveSafe({ ...fresh, contract: makeContract(fresh, cities) },save.rev)) return
      setCity(0)
      setLastRewards(null)
      setScreen('guide')
      setLeveledUp(false)
      setDialogue(null)
    }
  }

  const finishDialogue = () => {
    const next = afterDialogue.current
    afterDialogue.current = null
    setDialogue(null)
    next?.()
  }

  const gameProps = {
    onCallout: calloutLine,
    onToggleSound: () => audio.toggleMute(),
    muted,
  }

  const playMode = (mode)=>{ setScreen('map'); if(open(save,city)) briefJob(mode) }
  if (visitor) return <>
    <CompanionFieldLog pet={petFor(visitor)} mastery={save.companionMastery[visitor]} active={activeCompanion(save)===visitor}
      onEquip={()=>equipCompanion(visitor)} onSaveNotes={saveNotes} onClose={()=>{
        const url=new URL(location.href)
        url.searchParams.delete('companion')
        if (location.protocol!=='file:') history.replaceState(history.state,'',url)
        setVisitor(null)
      }}/>
    {saveNotice && <p role="alert" style={{position:'fixed',top:0,zIndex:102,background:'#291d32'}}>{saveNotice}</p>}
  </>
  const screenIsGame = ['guide','route','gate','yard','mower','walk','fetch','daily','results','unsaved','perk','board-old','companion-world'].includes(screen)
  return (
    <div className="app">
      {screenIsGame ? (
        <>
      {screen==='guide' && <FirstRunGuide save={save} rewards={lastRewards} notice={saveNotice} {...gameProps}
        onSkip={()=>{if(setSaveSafe(completeFirstRun))setScreen(perkChoices.length?'perk':'home')}}
        onAction={recordAction}
        onFinish={result=>completeJob({...result,points:result.delivered*200,tip:0,badges:0},scoreRoute)}
        onCatch={result=>setSaveSafe(current=>{
          const token=activeCompanion(current)
          const old=current.companionMastery[token]||{}
          const mastery=rememberGame(old,{mode:'classic',catches:1,score:result.points,perfect:Number(result.perfect)})
          mastery.catches=(old.catches||0)+1
          mastery.level=Math.min(5,1+Math.floor(mastery.catches/5))
          const play=current.companionPlay
          return markFirstStep({...current,companionPfp:token,companionMastery:{...current.companionMastery,[token]:mastery},
            companionPlay:{...play,rounds:play.rounds+1,catches:play.catches+1,perfectCatches:play.perfectCatches+Number(result.perfect)}},'catch')
        })}
        onLog={()=>{if(markLogStep()){setVisitor(activeCompanion(save));setScreen(perkChoices.length?'perk':'home')}}}
      />}
      {screen==='unsaved' && <div className="screen results-screen dispatch-results realm-bg realm-golden-acropolis">
        <div className="results-card">
          <h2>Dispatch not saved</h2>
          <p role="alert">{saveNotice}</p>
          <p>No rewards or penalties were applied.</p>
          {retryJob && <button className="btn btn-primary" onClick={retryJob}>Retry save</button>}
          <button className="ghost-btn" onClick={()=>{setRetryJob(null);setScreen('map')}}>Discard result &amp; return to Atlas</button>
        </div>
      </div>}
      {saveNotice && ['perk','companion-world'].includes(screen) && <p role="alert" style={{position:'fixed',top:0,zIndex:9999,background:'#291d32',color:'white',padding:10,pointerEvents:'none'}}>{saveNotice}</p>}
      {screen==='daily'&&daily&&<MowerMaze city={daily.city} level={1} daily={daily} onFinish={finishDaily} onQuit={()=>setScreen('empire')}/>}
      {screen === 'companion-world' && <CompanionPlay
        tokenId={activeCompanion(save)}
        bond={bondStatus(save.companionMastery[activeCompanion(save)])}
        level={companionLevel}
        bestScore={save.companionPlay?.bestScore || 0}
        masteryLevel={save.companionMastery[activeCompanion(save)]?.level || 1}
        parkPerks={save.parkPerks}
        onQuit={() => setScreen('token')}
        onFinish={result => {
           return setSaveSafe(current => {
          const perkReward = result.parkPerkReward || {}
          const previousPerks = current.parkPerks || { spins: 0, pity: 0, claimed: [] }
          const wonPerk = result.parkPerk
          const claimed = wonPerk && !previousPerks.claimed.includes(wonPerk)
            ? [...previousPerks.claimed, wonPerk]
            : previousPerks.claimed
          const rewarded = advanceXp({
            ...current,
            coins: current.coins + (Number(perkReward.coins) || 0),
            bones: current.bones + (Number(perkReward.bones) || 0),
            parkPerks: {
              spins: Math.max(0, previousPerks.spins + 1 - (result.parkPerkAction === 'spin' ? 1 : 0)),
              pity: wonPerk ? 0 : Math.min(3, previousPerks.pity + 1),
              claimed,
            },
          }, Number(perkReward.xp) || 0)
          const token = activeCompanion(current)
          const previous = rewarded.companionPlay || {}
          const oldMastery = rewarded.companionMastery?.[token] || {}
          const catches = (oldMastery.catches || 0) + result.catches
          const level = Math.min(5, 1 + Math.floor(catches / 5))
           return migrateSave({
             ...(result.catches>0 ? markFirstStep(rewarded,'catch') : rewarded),
            companionPlay: {
              ...previous,
              bestScore: Math.max(previous.bestScore || 0, result.score),
              bestCombo: Math.max(previous.bestCombo || 0, result.combo),
              rounds: (previous.rounds || 0) + 1,
              catches: (previous.catches || 0) + result.catches,
              perfectCatches: (previous.perfectCatches || 0) + result.perfectCatches,
            },
            companionMastery: {
              ...(rewarded.companionMastery || {}),
              [token]: {
                ...rememberGame(oldMastery,{mode:companionLevel,score:result.score,catches:result.catches,perfect:result.perfectCatches}),
                catches,
                bestScore: Math.max(oldMastery.bestScore || 0, result.score),
                level,
              },
            },
          })
          })
        }}
      />}
      {screen==='board-old' && <RiderBoard records={save.routeRecords} business={businessTotals(save.business)} onBusiness={()=>setScreen('business')} back={()=>setScreen('home')} play={playMode}/>}
      {screen === 'route' && jobConfig && (
        <RouteGame market={cities[jobConfig.city].name} cityId={jobConfig.city} characterId={save.activeCharacter} gear={save.gear} gearMarks={save.gearMarks} urgency={jobConfig.urgency} trial={jobConfig.trial} chooseRoute={jobConfig.type==='route'&&!jobConfig.trial}
          record={(jobConfig.trial?save.trialRecords:save.routeRecords)?.[`${jobConfig.city}:${jobConfig.type}`]}
          upgrades={save.upgrades} level={save.level} onCallout={calloutLine}
          onFinish={(ride) => { setJobConfig({...jobConfig, ride}); setScreen('gate') }}
          onQuit={() => setScreen('map')} />
      )}
      {screen === 'gate' && jobConfig && <RouteArrival city={cities[jobConfig.city]}
        character={characterById(save.activeCharacter)} gear={save.gear} gearMarks={save.gearMarks} ride={jobConfig.ride}
        urgency={jobConfig.urgency} refresh={jobConfig.type==='yard'} trial={jobConfig.trial} onStart={()=>setScreen('yard')}/>}
      {screen==='mower' && <MowerMaze city={jobConfig.city} cityId={jobConfig.city} level={save.level} trial={jobConfig.trial} onQuit={()=>setScreen('map')} onFinish={result=>{
        completeJob({...result,points:result.servicePoints,tip:!result.late && result.servicePoints>=1200?25:0},scoreYardJob)
      }}/>}
      {screen==='walk' && <PackWalk level={save.level} cityId={jobConfig.city} market={cities[jobConfig.city].name} trial={jobConfig.trial} upgrades={save.upgrades} onQuit={()=>setScreen('map')} onFinish={r=>completeJob(r,scoreRoute)}/>}
      {screen==='fetch' && <FetchRelay market={cities[jobConfig.city].name} cityId={jobConfig.city} trial={jobConfig.trial} upgrades={save.upgrades} onQuit={()=>setScreen('map')} onFinish={r=>completeJob(r,scoreRoute)}/>}
      {screen === 'yard' && jobConfig && (
        <YardJob market={cities[jobConfig.city].name} cityId={jobConfig.city} characterId={save.activeCharacter} gear={save.gear} gearMarks={save.gearMarks} perks={save.perks} upgrades={save.upgrades} level={save.level}
          scoopOnly={jobConfig.type !== 'yard'} rush={jobConfig.urgency} trial={jobConfig.trial} delay={jobConfig.ride.delay} ridePoints={jobConfig.ride.points} onCallout={calloutLine}
          onFinish={(result) => {
            const ride=jobConfig.ride, points=ride.points+result.delivered*200
            completeJob({...result, points, badges:ride.badges, urgency:jobConfig.urgency, tip:!result.late && points>=SCUPH_ROUTE_TARGET?SCUPH_ROUTE_BONUS:0,
              performance:Math.min(1,result.performance*.85+.15*Math.max(0,1-ride.mistakes*.15))},jobConfig.type==='yard'?scoreYardJob:scoreRoute)
          }}
          onQuit={() => setScreen('map')} />
      )}
      {screen === 'results' && lastRewards && (
        <Results rewards={lastRewards} save={save} saveNotice={saveNotice} leveledUp={leveledUp} needsPerk={leveledUp&&perkChoices.length>0} celebrate={!dialogue}
          onUpsell={(choice) => {
            if (!choice.accepted) return
            const next = advanceXp({ ...save, coins: save.coins + choice.coins }, choice.xp)
            const promoted = next.level > save.level
            if(!setSaveSafe(promoted ? withPerkOffer(next) : next,save.rev)) return false
            setLastRewards(current => ({ ...current, coins: current.coins + choice.coins, xp: current.xp + choice.xp }))
            if (promoted) setLeveledUp(true)
            return true
          }}
          onContinue={afterResults} onLocker={()=>setScreen('locker')} onBusiness={()=>setScreen('business')} onHeadquarters={()=>setScreen('empire')}
          onReplay={leveledUp&&perkChoices.length>0?undefined:()=>briefJob(jobConfig.type,jobConfig.lessonId)} />
      )}
      {screen === 'perk' && (
        <PerkScreen choices={perkChoices} newLevel={save.level} onPick={pickPerk} />
      )}
        </>
      ) : (
        <Shell save={save} screen={screen} setScreen={setScreen} onToggleSound={()=>audio.toggleMute()} muted={muted} notice={saveNotice}>
          {screen==='home' && <HomeScreen save={save} onSaveNotes={saveNotes} onFieldLog={markLogStep} onEquip={equipCompanion} cityId={city} onPlay={(mode)=>{ if(open(save,city)) briefJob(mode); else setScreen('map') }} onNavigate={setScreen} onTrialChange={setTrials} />}
          {screen==='empire' && <EmpireScreen save={save} onDaily={playDaily} dailyResult={dailyResult} dailyPending={dailyPending}
            onRestore={backup=>{const restored=migrateSave(backup);if(!setSaveSafe(restored,save.rev))return;setCity(cities[restored.lastCity]?.id??0);if(restored.perkChoices.length){setPerkReturn('empire');setScreen('perk')}}}
            onLedger={()=>setScreen('business')} onMap={()=>setScreen('map')} onForge={()=>setScreen('locker')} onCrew={()=>setScreen('hub')}/>}
          {screen==='career' && <CareerScreen save={save} onLocker={()=>setScreen('locker')} onMap={()=>setScreen('map')} onBusiness={()=>setScreen('business')}/>}
          {screen==='business' && <BusinessScreen save={save} onMap={()=>setScreen('map')} onFame={()=>setScreen('fame')}/>}
          {screen==='map' && <Region save={save} id={city} select={(i)=>{audio.tap(); setCity(i)}} onHQ={()=>setScreen('empire')} onBoard={()=>setScreen('fame')} onAcademy={()=>setScreen('academy')} onBusiness={()=>setScreen('business')} onFlyer={()=>{audio.tap(); setSaveSafe(s=>canvass(s,city))}} onJob={briefJob} onShowDialogue={showDialogue} onTrialChange={setTrials} {...gameProps} />}
           {(screen==='characters'||screen==='locker') && <CharactersScreen save={save} lockerFirst={screen==='locker'} onEquip={equipGear} onBuyPack={openGearPack} onEquipCompanion={equipCompanion} onSelect={(id)=>{audio.select(); setSaveSafe(s=>({...s,activeCharacter:id}))}} />}
          {screen==='academy' && <AcademyScreen save={save} onSave={saveLesson} onMap={()=>setScreen('map')} onPractice={briefJob} />}
          {screen==='community' && <CommunityScreen save={save} onFame={()=>setScreen('fame')} />}
          {screen==='fame' && <FameScreen save={save} onPlay={playMode} onBusiness={()=>setScreen('business')} onRanked={()=>setScreen('empire')} />}
            {screen==='token' && <TokenScreen save={save} onRestore={restoreFromSepolia} onSaveNotes={saveNotes} onEquip={equipCompanion} onPlayWorld={level => { setCompanionLevel(level); setScreen('companion-world') }} />}
           {screen==='hub' && <Hub save={save} onMap={()=>setScreen('map')} onBuyUpgrade={buy} onSelectCharacter={(id)=>{audio.select(); setSaveSafe(s=>({...s,activeCharacter:id}))}} onEquipCompanion={equipCompanion} onReset={reset} />}
          {screen==='board' && <RiderBoard records={save.routeRecords} business={businessTotals(save.business)} onBusiness={()=>setScreen('business')} back={()=>setScreen('fame')} play={playMode} />}
        </Shell>
      )}

      {callout && <Callout line={callout} onDone={() => setCallout(null)} />}
      {dialogue && <Dialogue lines={dialogue.lines} onDone={finishDialogue} />}
      {!['guide','route','yard','mower','walk','fetch','moment'].includes(screen) && <button className="global-sound" onClick={() => audio.toggleMute()} title={muted ? 'Turn sound on' : 'Turn sound off'} aria-label="Toggle sound">
        {muted ? '🔇' : '🔊'}
      </button>}
    </div>
  )
}
