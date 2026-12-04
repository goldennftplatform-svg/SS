import { GEAR, GEAR_PACKS, MAX_GEAR_MARKS } from '../data/gear.js'

export function normalizeGearMarks(marks) {
  return Object.fromEntries(GEAR.flatMap(item=>{
    const count = marks?.[item.id]
    return Number.isSafeInteger(count) && count > 0 ? [[item.id, Math.min(count, MAX_GEAR_MARKS)]] : []
  }))
}

export function initialPackPoints(save) {
  if (Object.hasOwn(save,'packPoints')) return Number.isSafeInteger(save.packPoints) && save.packPoints >= 0 ? save.packPoints : 0
  const bests = [...Object.values(save.routeRecords ?? {}), ...Object.values(save.trialRecords ?? {})]
  return bests.reduce((total, score) => Number.isSafeInteger(score) && score > 0
    ? Math.min(Number.MAX_SAFE_INTEGER, total + score) : total, 0)
}

export function buyGearPack(save, itemId, packId, currency) {
  if (currency !== 'coins' && currency !== 'packPoints') return save
  const item = GEAR.find(entry=>entry.id===itemId)
  const pack = GEAR_PACKS.find(entry=>entry.id===packId)
  if (!item || !pack || save.level < item.level || !Number.isFinite(save[currency]) || save[currency] < pack[currency]) return save
  const total = (save.gearMarks[itemId] ?? 0) + pack.marks
  if (total > MAX_GEAR_MARKS) return save
  return { ...save, [currency]:save[currency]-pack[currency], gearMarks:{ ...save.gearMarks, [itemId]:total } }
}
