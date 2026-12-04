const JOB_COSTS = {
  route: { travel:8, supplies:5, labor:16 },
  urgent: { travel:12, supplies:9, labor:24 },
  yard: { travel:8, supplies:14, labor:32 },
  mower: { travel:5, supplies:8, labor:24 },
  walk: { travel:4, supplies:4, labor:18 },
  fetch: { travel:4, supplies:3, labor:14 },
}

const dollars = new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', trailingZeroDisplay:'stripIfInteger' })
const percent = new Intl.NumberFormat('en-US', { style:'percent', maximumFractionDigits:1 })
export const businessMoney = amount => dollars.format(amount)
export const businessMargin = (profit, collected) => collected > 0 ? percent.format(profit / collected) : '—'

export function businessWeek(date=new Date()) {
  const start=new Date(date)
  start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7)
  return start.toISOString().slice(0,10)
}

export const BUSINESS_MILESTONES = [
  { id:'first-surplus', name:'First Surplus', profit:100, coins:30 },
  { id:'profitable-route', name:'Profitable Route', profit:400, coins:60 },
  { id:'self-sustaining', name:'Self-Sustaining Crew', profit:1000, coins:110 },
  { id:'growth-ready', name:'Ready to Expand', profit:2500, coins:200 },
  { id:'regional-business', name:'Regional Business', profit:6000, coins:350 },
]

export function businessReceipt(mode, revenue, late, mistakes, adjustments = []) {
  const { travel, supplies, labor } = JOB_COSTS[mode]
  const collected = Math.round(revenue*(late ? .5 : 1)) + adjustments.reduce((sum, item) => sum + (item.kind === 'revenue' ? item.amount : 0), 0)
  const rework = Math.min(20, Math.max(0, mistakes)*3)
  const costs = travel + supplies + labor + rework + adjustments.reduce((sum, item) => sum + (item.kind === 'cost' ? item.amount : 0), 0)
  return { collected, travel, supplies, labor, rework, adjustments, costs, profit:collected-costs }
}

export function businessTotals(business) {
  const totals = { collected:0, costs:0, jobs:0 }
  for (const town of Object.values(business.towns)) {
    totals.collected += town.collected
    totals.costs += town.costs
    totals.jobs += town.jobs
  }
  return { ...totals, profit:totals.collected-totals.costs }
}

export function recordBusinessJob(business, city, receipt, week=businessWeek()) {
  const previous = business.towns[city] ?? { collected:0, costs:0, jobs:0 }
  const towns = { ...business.towns, [city]:{
    collected:previous.collected+receipt.collected,
    costs:previous.costs+receipt.costs,
    jobs:previous.jobs+1,
  }}
  const { profit } = businessTotals({ towns })
  const reached = BUSINESS_MILESTONES.filter(item=>profit>=item.profit && !business.milestones.includes(item.id))
  const weekly=business.weekly?.week===week?business.weekly:{week,profit:0}
  return {
    business:{ towns, milestones:[...business.milestones,...reached.map(item=>item.id)], weekly:{week,profit:weekly.profit+receipt.profit} },
    reached,
    bonus:reached.reduce((total,item)=>total+item.coins,0),
  }
}

export function normalizeBusiness(raw) {
  const safe = value=>Number.isSafeInteger(value) && value>=0 ? value : 0
  const towns = Object.fromEntries(Object.entries(raw?.towns??{}).filter(([,town])=>town&&safe(town.jobs)>0)
    .map(([city,town])=>[city,{ collected:safe(town.collected), costs:safe(town.costs), jobs:safe(town.jobs) }]))
  const milestones = BUSINESS_MILESTONES.filter(item=>Array.isArray(raw?.milestones)&&raw.milestones.includes(item.id)).map(item=>item.id)
  const weekly=/^\d{4}-\d{2}-\d{2}$/.test(raw?.weekly?.week)&&Number.isSafeInteger(raw.weekly.profit)?raw.weekly:null
  return { towns, milestones, weekly }
}
