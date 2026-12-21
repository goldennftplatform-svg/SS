import { CHARACTERS, SERVICES, PERKS, pickPerkChoices } from '../data/gameData.js'
import { open } from './region.js'
import { evaluateAchievements, ACHIEVEMENTS } from '../data/achievements.js'
import { gearForSlot } from '../data/gear.js'
import { MAX_LEVEL, xpForLevel } from '../data/career.js'
import { initialPackPoints, normalizeGearMarks } from './gearPacks.js'
import { normalizeBusiness } from './business.js'
import { normalizeRecurring } from './contracts.js'
import { normalizeBond } from './companionBond.js'
import { FIRST_RUN_STEPS } from './firstRun.js'
import { migrateLegacyCharacter } from '../data/players.js'

const SAVE_KEY = 'scuph-safari-save-v1'
export const SAVE_VERSION = 4

export const defaultSave = () => ({
  saveVersion: SAVE_VERSION,
  rev: 0,
  updatedAt: 0,
  firstRun: { completed: false, steps: [], seen: {}, startedAt: 0 },
  funnel: [],
  lastSeenDay: '',
  visitStreak: 1,
  coins: 120,
  bones: 0,
  xp: 0,
  level: 1,
  reputation: 3.0,
  streak: 1,
  unlockedCharacters: ['cyrus-vale'],
  activeCharacter: 'cyrus-vale',
  companionPfp: null,
  companionPlay: { bestScore: 0, bestCombo: 0, rounds: 0, catches: 0, perfectCatches: 0 },
  parkPerks: { spins: 0, pity: 0, claimed: [] },
  companionMastery: {},
  unlockedServices: ['waste-removal'],
  upgrades: { bike: 0, scoop: 0, bag: 0, crew: 1, service: 0 },
  perks: [],
  perkChoices: [],
  routesCompleted: 0,
  yardJobsCompleted: 0,
  totalStars: 0,
  franchiseRevenue: 0,
  business: { towns:{}, milestones:[] },
  dailyRecords: {},
  recurringCustomers: {},
  fieldwork: {},
  storySeen: [],
  dialogueSeen: [],
  eventLog: [],
  contract: null,
  territories: {},
  routeRecords: {},
  trialRecords: {},
  gear: { hat: null, tool: null },
  gearMarks: {},
  packPoints: 0,
  lastCity: 0,
  achievements: [],
  achievementStats: { bestStars: 0, perfectYards: 0 },
  academy: {},
  settings: { seenIntro: false, trials: false },
})

export function migrateSave(raw){
  const base = defaultSave()
  const s = raw && typeof raw === 'object' ? raw : {}
  const merged = {
    ...base,
    ...s,
    saveVersion: SAVE_VERSION,
    upgrades: { ...base.upgrades, ...(s.upgrades || {}) },
    territories: { ...base.territories, ...(s.territories || {}) },
    routeRecords: { ...base.routeRecords, ...(s.routeRecords || {}) },
    trialRecords: { ...base.trialRecords, ...(s.trialRecords || {}) },
    achievements: Array.isArray(s.achievements) ? s.achievements : base.achievements,
    achievementStats: { ...base.achievementStats, ...(s.achievementStats || {}) },
    companionPlay: { ...base.companionPlay, ...(s.companionPlay || {}) },
    parkPerks: { ...base.parkPerks, ...(s.parkPerks || {}) },
    companionMastery: { ...base.companionMastery, ...(s.companionMastery || {}) },
    academy: { ...base.academy, ...(s.academy || {}) },
    settings: { ...base.settings, ...(s.settings || {}) },
    business: normalizeBusiness(s.business),
    dailyRecords: Object.fromEntries(Object.entries(s.dailyRecords??{}).filter(([day,moves])=>
      /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isInteger(moves)&&moves>=1&&moves<=18)),
    recurringCustomers: normalizeRecurring(s.recurringCustomers),
    fieldwork: { ...base.fieldwork, ...s.fieldwork },
  }
  // First-run guide: any save written before this field existed is a veteran
  // save, so it is marked complete and its UI/flow is untouched.
  const legacySave = s.firstRun === undefined && Object.keys(s).length > 0
  const rawFirstRun = s.firstRun && typeof s.firstRun === 'object' ? s.firstRun : null
  merged.firstRun = {
    completed: rawFirstRun ? rawFirstRun.completed === true : legacySave,
    steps: rawFirstRun && Array.isArray(rawFirstRun.steps)
      ? [...new Set(rawFirstRun.steps.filter(id => FIRST_RUN_STEPS.some(step => step.id === id)))]
      : legacySave ? FIRST_RUN_STEPS.map(step => step.id) : [],
    seen: rawFirstRun && rawFirstRun.seen && typeof rawFirstRun.seen === 'object' ? rawFirstRun.seen : {},
    startedAt: Math.max(0, Math.floor(Number(rawFirstRun?.startedAt) || 0)),
  }
  if (merged.firstRun.steps.length === FIRST_RUN_STEPS.length) merged.firstRun.completed = true
  merged.funnel = Array.isArray(s.funnel)
    ? s.funnel
      .filter(entry => entry && typeof entry.e === 'string')
      .map(entry => ({ e: entry.e.slice(0, 60), t: Math.max(0, Math.floor(Number(entry.t) || 0)) }))
      .slice(-120)
    : []
  merged.lastSeenDay = typeof s.lastSeenDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastSeenDay) ? s.lastSeenDay : ''
  merged.visitStreak = Math.max(1, Math.min(99999, Math.trunc(Number(s.visitStreak)) || 1))
  // normalize known fields
  merged.rev = Math.max(0, Math.floor(Number(s.rev ?? merged.rev) || 0))
  merged.updatedAt = Math.max(0, Math.floor(Number(s.updatedAt ?? merged.updatedAt) || 0))
  merged.level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(Number(merged.level))||1))
  merged.gearMarks = normalizeGearMarks(s.gearMarks)
  merged.packPoints = initialPackPoints(s)
  merged.gear = {
    hat: gearForSlot(s.gear?.hat, 'hat', merged.level)?.id ?? null,
    tool: gearForSlot(s.gear?.tool, 'tool', merged.level)?.id ?? null,
  }
  merged.coins = Math.max(0, Number(merged.coins)||0)
  merged.bones = Math.max(0, Number(merged.bones)||0)
  merged.xp = Math.max(0, Number(merged.xp)||0)
  if (merged.level === MAX_LEVEL) merged.xp = 0
  merged.reputation = Math.max(0, Math.min(5, Number(merged.reputation)||0))
  merged.streak = Math.max(1, Number(merged.streak)||1)
  merged.activeCharacter = migrateLegacyCharacter(merged.activeCharacter) || merged.activeCharacter
  if(!CHARACTERS.some(c=>c.id===merged.activeCharacter)) merged.activeCharacter = base.activeCharacter
  const companionPfp = Number(merged.companionPfp)
  merged.companionPfp = Number.isInteger(companionPfp) && companionPfp >= 1 && companionPfp <= 2222 ? companionPfp : null
  merged.companionPlay = {
    bestScore: Math.max(0, Math.floor(Number(merged.companionPlay.bestScore) || 0)),
    bestCombo: Math.max(0, Math.floor(Number(merged.companionPlay.bestCombo) || 0)),
    rounds: Math.max(0, Math.floor(Number(merged.companionPlay.rounds) || 0)),
    catches: Math.max(0, Math.floor(Number(merged.companionPlay.catches) || 0)),
    perfectCatches: Math.max(0, Math.floor(Number(merged.companionPlay.perfectCatches) || 0)),
  }
  merged.parkPerks = {
    spins: Math.max(0, Math.floor(Number(merged.parkPerks.spins) || 0)),
    pity: Math.max(0, Math.min(3, Math.floor(Number(merged.parkPerks.pity) || 0))),
    claimed: [...new Set(Array.isArray(merged.parkPerks.claimed) ? merged.parkPerks.claimed.filter(value => typeof value === 'string') : [])],
  }
  merged.companionMastery = Object.fromEntries(Object.entries(merged.companionMastery).map(([id, value]) => [id, {
    ...normalizeBond(value),
    rounds: Math.max(0, Math.floor(Number(value?.rounds) || 0)),
    catches: Math.max(0, Math.floor(Number(value?.catches) || 0)),
    bestScore: Math.max(0, Math.floor(Number(value?.bestScore) || 0)),
    level: Math.max(1, Math.min(5, Math.floor(Number(value?.level) || 1))),
  }]))
  merged.unlockedCharacters = Array.isArray(merged.unlockedCharacters)
    ? merged.unlockedCharacters.map(id => migrateLegacyCharacter(id) || id).filter(id=>CHARACTERS.some(c=>c.id===id))
    : base.unlockedCharacters
  // Saves from the old pet roster keep whatever their level had already earned.
  merged.unlockedCharacters = [...new Set([...merged.unlockedCharacters, ...CHARACTERS.filter(c=>c.unlockLevel<=merged.level).map(c=>c.id)])]
  if(!merged.unlockedCharacters.includes(base.activeCharacter)) merged.unlockedCharacters.unshift(base.activeCharacter)
  merged.unlockedServices = Array.isArray(merged.unlockedServices)?merged.unlockedServices.filter(id=>SERVICES.some(sv=>sv.id===id)):base.unlockedServices
  if(!merged.unlockedServices.includes('waste-removal')) merged.unlockedServices.unshift('waste-removal')
  merged.perks = Array.isArray(merged.perks)?merged.perks.filter(Boolean):[]
  merged.perkChoices = [...new Set(Array.isArray(s.perkChoices) ? s.perkChoices : [])]
    .filter(id => PERKS.some(p => p.id === id) && !merged.perks.includes(id)).slice(0, 3)
  merged.storySeen = Array.isArray(merged.storySeen)?merged.storySeen:[]
  merged.dialogueSeen = Array.isArray(merged.dialogueSeen)?merged.dialogueSeen:[]
  merged.eventLog = Array.isArray(merged.eventLog)?merged.eventLog.slice(0,6):[]
  const evald = evaluateAchievements(merged)
  merged.achievements = evald.achievements
  return merged
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw)
    return migrateSave(parsed)
  } catch {
    return defaultSave()
  }
}

export function stampSave(save) {
  const next = migrateSave(save)
  next.rev = Math.max(0, Math.floor(Number(next.rev) || 0)) + 1
  next.updatedAt = Date.now()
  return next
}

export function persistSave(save, { expectedRev = null, force = false } = {}) {
  const next = stampSave(save)
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (raw && !force) {
      const stored = migrateSave(JSON.parse(raw))
      const storedRev = Math.max(0, Math.floor(Number(stored.rev) || 0))
      if (expectedRev != null && storedRev !== expectedRev) {
        return { ok: false, stale: true, save: stored, error: new Error('stale-save') }
      }
      // If caller didn't pass expectedRev (legacy), still block obvious regressions.
      if (expectedRev == null && storedRev > 0 && Math.max(0, Number(next.rev) || 0) <= storedRev) {
        next.rev = storedRev + 1
      }
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(next))
    return { ok: true, save: next }
  } catch (error) {
    return { ok: false, save: next, error }
  }
}

export function saveStorageKey() { return SAVE_KEY }

export function readSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    return migrateSave(JSON.parse(raw))
  } catch {
    return null
  }
}

export function characterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]
}

export function serviceById(id) {
  return SERVICES.find((s) => s.id === id) || SERVICES[0]
}

export function upgradeCost(upgrade, currentLevel) {
  return Math.round(upgrade.baseCost * Math.pow(1.6, currentLevel))
}

export function progressToNextLevel(xp, level) {
  if (level >= MAX_LEVEL) return { current: 0, need: 0, pct: 100, label: 'MAX LEVEL' }
  const need = xpForLevel(level)
  return { current: xp, need, pct: Math.min(100, (xp / need) * 100), label:`${xp.toLocaleString()} / ${need.toLocaleString()} XP` }
}

export function advanceXp(next, amount) {
  if (next.level >= MAX_LEVEL) return next
  const previousLevel = next.level
  next.xp += amount
  while (next.level < MAX_LEVEL && next.xp >= xpForLevel(next.level)) {
    next.xp -= xpForLevel(next.level)
    next.level += 1
  }
  if (next.level === MAX_LEVEL) next.xp = 0
  if (next.level > previousLevel) {
    const unlockedHere = item => item.unlockLevel > previousLevel && item.unlockLevel <= next.level
    next.unlockedCharacters = [...new Set([...next.unlockedCharacters, ...CHARACTERS.filter(unlockedHere).map(c=>c.id)])]
    next.unlockedServices = [...new Set([...next.unlockedServices, ...SERVICES.filter(unlockedHere).map(s=>s.id)])]
  }
  return next
}

export function scoreRoute({ performance, urgency = false, character, mistakes = 0, upgrades = {} }) {
  const stars = performance >= 0.93 ? 3 : performance >= 0.68 ? 2 : 1
  const baseCoins = Math.round(35 + performance * 70)
  const coinMult = urgency ? 2 : 1
  const serviceBonus = 1 + Math.min(0.20, Math.max(0, upgrades.service || 0) * 0.04)
  const coins = Math.round((baseCoins * coinMult + (character?.perkEffect?.waveTips ? 10 : 0)) * serviceBonus)
  const xp = Math.round(30 + performance * 55)
  const bones = stars === 3 ? 1 : 0
  const repDelta = +((stars - 2) * 0.12 - Math.min(0.15, mistakes * 0.03)).toFixed(2)
  const revenue = Math.round((urgency ? 90 : Math.round(35 + performance * 50)) * serviceBonus)
  return { stars, coins, xp, bones, repDelta, revenue }
}

export function scoreYardJob({ performance, character, perks = [], mistakes = 0, upgrades = {} }) {
  const stars = performance >= 0.93 ? 3 : performance >= 0.68 ? 2 : 1
  const perkBonus = perks.length * 0.05
  const serviceBonus = 1 + Math.min(0.20, Math.max(0, upgrades.service || 0) * 0.04)
  const coins = Math.round((50 + performance * 85) * (1 + perkBonus) * serviceBonus)
  const xp = Math.round(45 + performance * 70)
  const bones = stars === 3 ? 2 : stars === 2 ? 1 : 0
  const repDelta = +((stars - 2) * 0.15 - Math.min(0.15, mistakes * 0.03)).toFixed(2)
  const revenue = Math.round((60 + performance * 95) * serviceBonus)
  return { stars, coins, xp, bones, repDelta, revenue, yard: true }
}

export function grantPerk(save, perkId) {
  if (!perkId || save.perks.includes(perkId)) return save
  return { ...save, perks: [...save.perks, perkId], perkChoices: [] }
}

export function rollPerkChoices(save) {
  return pickPerkChoices(save.perks || [], 3)
}

export function unlockAchievements(save){
  const evald = evaluateAchievements(save)
  return { ...save, achievements: evald.achievements, newlyUnlockedAchievements: evald.unlocked }
}

export function applyRewards(save, rewards) {
  const next = migrateSave({ ...save, upgrades: { ...save.upgrades }, achievementStats: { ...save.achievementStats } })
  next.coins += rewards.coins
  next.bones += rewards.bones
  next.totalStars += rewards.stars
  next.routesCompleted += 1
  if (rewards.yard) next.yardJobsCompleted = (next.yardJobsCompleted || 0) + 1
  next.franchiseRevenue += rewards.revenue
  next.reputation = Math.max(0, Math.min(5, +(next.reputation + rewards.repDelta).toFixed(2)))
  next.achievementStats.bestStars = Math.max(next.achievementStats.bestStars||0, rewards.stars||0)
  if((rewards.yardRefresh ?? rewards.yard) && rewards.stars===3) next.achievementStats.perfectYards = (next.achievementStats.perfectYards||0)+1

  return unlockAchievements(advanceXp(next,rewards.xp))
}

export function makeContract(save, cities) {
  const available = cities.filter((c) => open(save, c.id))
  const pool = available.length ? available : cities.slice(0, 1)
  const city = pool[Math.floor(Math.random() * pool.length)]
  const goals = { yard: 4, route: 5, urgent: 3 }
  const rewards = { yard: 35, route: 45, urgent: 60 }
  return { city: city.id, type: city.special, goal: goals[city.special] || 4, progress: 0, reward: rewards[city.special] || 35, label: city.special === 'yard' ? 'Yard Refreshes' : city.special === 'urgent' ? 'Rush cleanups' : 'Bike routes' }
}

export function updateContract(save, cities, result) {
  const contract = save.contract || makeContract(save, cities)
  const matches = contract.city === result.city && (contract.type === result.type || contract.type === result.jobType)
  if (!matches) return { save: { ...save, contract }, completed: false }
  const progress = Math.min(contract.goal, contract.progress + Math.max(1, result.stars))
  const done = progress >= contract.goal
  const next = {
    ...save,
    contract: done ? makeContract({ ...save, coins: save.coins + contract.reward }, cities) : { ...contract, progress },
    coins: save.coins + (done ? contract.reward : 0),
  }
  return { save: next, completed: done, reward: done ? contract.reward : 0, label: contract.label }
}

export function logEvent(save, text) {
  return { ...save, eventLog: [{ text, at: Date.now() }, ...(save.eventLog || [])].slice(0, 6) }
}

export function markDialogue(save, key) {
  if (save.dialogueSeen?.includes(key)) return save
  return { ...save, dialogueSeen: [...(save.dialogueSeen || []), key] }
}

export function buyUpgrade(save, upgradeId, upgradeDef) {
  const level = save.upgrades[upgradeId] || 0
  if (level >= upgradeDef.max) return { save, ok: false, reason: 'maxed' }
  const cost = upgradeCost(upgradeDef, level)
  if (save.coins < cost) return { save, ok: false, reason: 'coins' }
  return { ok: true, save: { ...save, coins: save.coins - cost, upgrades: { ...save.upgrades, [upgradeId]: level + 1 } } }
}

