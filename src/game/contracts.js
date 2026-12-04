const MODES = ['route','urgent','yard','mower','walk','fetch']

export function normalizeRecurring(raw) {
  return Object.fromEntries(Object.entries(raw??{}).flatMap(([city,account])=>{
    if(!/^(?:[0-9]|1[0-9])$/.test(city)||!Array.isArray(account?.modes))return []
    const modes=[...new Set(account.modes.filter(mode=>MODES.includes(mode)))]
    return [[city,{
      modes,active:account.active===true&&modes.length>=2,
      visits:Number.isSafeInteger(account.visits)&&account.visits>0?account.visits:0,
      lastVisit:/^\d{4}-\d{2}-\d{2}$/.test(account.lastVisit)?account.lastVisit:null,
      strikes:account.strikes===1?1:0,
    }]]
  }))
}

export function updateRecurringContract(previous, { mode, day, profit, stars, late }) {
  const account = previous ?? { modes:[], active:false, visits:0, lastVisit:null, strikes:0 }
  if(account.active && late) {
    const strikes = account.strikes+1
    return strikes>=2
      ? { account:{ ...account, active:false, strikes:0, modes:[] }, bonus:0, message:'Recurring customer paused after two missed dispatches.' }
      : { account:{ ...account, strikes }, bonus:0, message:'Recurring customer warning: recovery requires a profitable dispatch.' }
  }
  if(late || stars<2 || profit<35) return { account, bonus:0 }
  if(account.active) {
    const eligible = account.lastVisit == null || account.lastVisit < day
    return { account:{ ...account, strikes:0, visits:account.visits+Number(eligible), lastVisit:eligible?day:account.lastVisit },
      bonus:eligible?12:0, message:eligible?'Recurring visit renewed · $12 simulated revenue':null }
  }
  const modes=[...new Set([...account.modes,mode])]
  const active=modes.length>=2
  return { account:{ ...account, modes, active, lastVisit:active?day:account.lastVisit },
    bonus:0, message:active?'Recurring customer signed. Return on another day for your first renewal.':null }
}
