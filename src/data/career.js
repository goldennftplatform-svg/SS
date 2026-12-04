export const MAX_LEVEL = 50

export const CAREER_RANKS = [
  { level:1, title:'Bedroom Rookie', chapter:'The first kit', story:'A borrowed scoop, a notebook, and one neighborhood to prove yourself.', color:'#d4a779' },
  { level:5, title:'Neighborhood Runner', chapter:'First regulars', story:'A few good jobs turn into familiar gates and a route you can run from memory.', color:'#9fca89' },
  { level:10, title:'Route Builder', chapter:'A full calendar', story:'Group your stops, leave room for delays, and make the weekly route worth repeating.', color:'#a5c9e9' },
  { level:15, title:'Crew Lead', chapter:'More than one bike', story:'Teach the standard you set. A crew can only grow as fast as its best habits.', color:'#c6a0eb' },
  { level:20, title:'Local Operator', chapter:'Out of the bedroom', story:'The notebook gives way to a proper depot, a service schedule, and a reputation to protect.', color:'#ffad7a' },
  { level:25, title:'District Captain', chapter:'The second territory', story:'Run a new district without leaving your first customers behind.', color:'#f3cb72' },
  { level:30, title:'Branch Founder', chapter:'A business of your own', story:'Turn a reliable route into a branch that can keep its promises without you on every stop.', color:'#c4dd83' },
  { level:35, title:'Multi-Town Operator', chapter:'The road network', story:'Several towns, several crews, and one standard for every gate you leave behind.', color:'#7ee0c5' },
  { level:40, title:'Regional Director', chapter:'The South Sound', story:'Build a network that can absorb a bad day and still finish the week strong.', color:'#a4b8ff' },
  { level:45, title:'Franchise Architect', chapter:'The playbook', story:'Build routines another crew can follow, then grow without cutting corners.', color:'#eaade9' },
  { level:50, title:'Olympus Founder', chapter:'The founder’s seal', story:'From one bedroom to a business that has earned its place on Olympus.', color:'#ffdf84' },
]

export function careerRank(level) {
  return CAREER_RANKS.findLast(rank => level >= rank.level) ?? CAREER_RANKS[0]
}

export function xpForLevel(level) {
  const step = level - 1
  return 260 + 45 * Math.min(step, 9) + 19 * Math.max(0, step - 9) + Math.round(.32 * step * step)
}
