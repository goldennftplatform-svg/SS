export const SAVE_VERSION = 2

export const ACHIEVEMENTS = [
  { id:'first-scoop', name:'First Scoop', desc:'Complete your first job.', check:s=>s.routesCompleted>=1, icon:'🧹' },
  { id:'clean-sweep', name:'Clean Sweep', desc:'Earn a 3-star result.', check:s=>s.totalStars>=3 || (s.bestStars||0)>=3, icon:'✨' },
  { id:'route-master', name:'Route Master', desc:'Complete 10 total jobs.', check:s=>s.routesCompleted>=10, icon:'🚲' },
  { id:'safari-explorer', name:'Safari Explorer', desc:'Open 5 campaign markets.', check:s=>Object.keys(s.territories||{}).filter(k=>(s.territories[k]||0)>0).length>=5, icon:'🗺️' },
  { id:'perfect-yard', name:'Perfect Yard', desc:'Complete a yard refresh with 3 stars.', check:s=>(s.perfectYards||0)>=1, icon:'🏡' },
  { id:'academy-graduate', name:'Academy Graduate', desc:'Complete all Academy modules.', check:s=>Object.values(s.academy||{}).filter(m=>m?.completed).length>=7, icon:'🎓' },
  { id:'campaign-completion', name:'Campaign Completion', desc:'Secure Olympia and complete the campaign.', check:s=>(s.territories?.[19]||0)>=8, icon:'🏁' },
  { id:'high-score-5000', name:'High Score 5000', desc:'Reach 5,000 lifetime points across records.', check:s=>Object.values(s.routeRecords||{}).reduce((a,b)=>a+Number(b||0),0)>=5000, icon:'🏆' },
]

export function evaluateAchievements(save){
  const owned = new Set(save.achievements||[])
  const unlocked = []
  for(const a of ACHIEVEMENTS){
    if(!owned.has(a.id) && a.check(save)){ owned.add(a.id); unlocked.push(a.id) }
  }
  return { achievements:[...owned], unlocked }
}
