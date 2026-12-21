// Personal progress belongs to the player's save, never the collectible's canon.
const activities = {
  classic:'Classic Fetch', obstacle:'the obstacle course', power:'Power-up Fetch',
  route:'the eBike route', urgent:'Rush Cleanup', yard:'Yard Refresh', cleanup:'our first cleanup',
  mower:'Mower Maze', daily:'the daily grove', walk:'Pack Walk', fetch:'Fetch Relay',
}
const milestones = [
  [1,'Familiar','A place beside me'],
  [3,'Friends','Our signal'],
  [6,'Trusted partners','The long way home'],
  [10,'Kindred spirits','The other half of the log'],
]
const number = n => Math.min(99999999, Math.max(0, Math.floor(Number(n)||0)))
export const activeCompanion = save => save?.companionPfp || (save?.companionMastery?.[2]?.rounds ? 2 : 1)

export function savedNotes(mastery) {
  if(!Array.isArray(mastery?.notes))return []
  return mastery.notes.filter(note=>typeof note==='string' && note.trim()).slice(-3).map(note=>note.trim().slice(0,160))
}

function cleanEvent(event) {
  if(!event || typeof event.mode!=='string' || !Object.hasOwn(activities,event.mode))return null
  return {mode:event.mode,score:number(event.score),catches:Math.min(6,number(event.catches)),
    perfect:Math.min(6,number(event.perfect)),stars:Math.min(3,number(event.stars))}
}

export function normalizeBond(value) {
  const moments={}
  for(const [at] of milestones){
    const event=cleanEvent(value?.moments?.[at])
    if(event) moments[at]=event
  }
  const recent=Array.isArray(value?.recent)?value.recent.slice(-4).map(cleanEvent).filter(Boolean):[]
  return {jobs:number(value?.jobs),moments,recent,notes:savedNotes(value)}
}

// Only structured gameplay events may accompany requests to a hosted model.
export function chatProgress(mastery) {
  const {jobs,moments,recent}=normalizeBond(mastery)
  return {jobs,moments,recent,rounds:number(mastery?.rounds),catches:number(mastery?.catches)}
}

export function bondStatus(mastery) {
  const count=number(mastery?.rounds)+number(mastery?.jobs)
  const unlocked=milestones.filter(([at])=>at<=count).length
  const next=milestones[unlocked]
  return {count,unlocked,rank:milestones[unlocked-1]?.[1] || 'Just met',
    next:next ? `${next[0]-count} more ${next[0]-count===1?'game':'games'} for “${next[2]}”` : 'All chapters open',
    announcement:milestones.find(([at])=>at===count)?.[2]}
}

// Called once per settled result, before updating any park counters.
export function rememberGame(mastery={}, result) {
  const event=cleanEvent(result)
  if(!event)return mastery
  const bond=normalizeBond(mastery)
  const park=['classic','obstacle','power'].includes(event.mode)
  const next={...mastery,...bond,rounds:number(mastery.rounds)+Number(park),
    jobs:bond.jobs+Number(!park),recent:[...bond.recent,event].slice(-4)}
  const {count,announcement}=bondStatus(next)
  if(announcement)next.moments[count]=event
  return next
}

function recall(event) {
  if(!event)return ''
  if(['classic','obstacle','power'].includes(event.mode)){
    const catches=event.catches===1?'one catch':`${event.catches} catches`
    return `We played ${activities[event.mode]} together. ${event.catches?`We made ${catches}${event.perfect?`, ${event.perfect} perfect`:''}.`:'We missed all six throws, but you stayed for the whole round.'}`
  }
  return `We finished ${activities[event.mode]} together${event.stars?` with ${event.stars} ${event.stars===1?'star':'stars'}`:''}.${event.score?` We scored ${event.score} points.`:''}`
}

export function bondJournal(canon, mastery) {
  const status=bondStatus(mastery)
  const {recent,moments}=normalizeBond(mastery)
  const seed=parseInt(canon.traitHash?.slice(0,6),16)||canon.tokenId
  const signal=['two taps on a stone','a low, rising whistle','a little circle in the dust','three quiet beats','a soft double click','a slow figure eight'][seed%6]
  const keepsake=['a split reed','a speckled stone','a curl of bark','a feather','a smooth seed','a crooked twig'][Math.floor(seed/6)%6]
  const pages=[
    `When we got back to ${canon.domain}, I stopped at the turn and looked behind me. Usually that’s where I check the trail. This time I was checking whether you were still there. I moved over to make room. We marked the spot with ${keepsake}.`,
    `I tried ${signal} at the fork in the path. You waited. I tried it again and this time we set off together. Let’s keep that one between us. It means “ready when you are.”`,
    `There’s a place on my rounds where I always turn back. Today I gave our signal — ${signal} — and kept going. We came home late enough to see ${canon.domain} in the last light. I’d walked that way so many times without ever seeing it like that.`,
    `Remember the ${keepsake.slice(2)} we left at the turn? It’s still there. I used to write “${canon.motto}” at the bottom of a page and close the book. Tonight I left space underneath. I want to remember what the trail looked like from your side, too. Next time, you give the signal. I’ll follow.`,
  ]
  const chapters=milestones.map(([at,,title],i)=>({
    at,title,text:at<=status.count?[recall(moments[at]),pages[i]].filter(Boolean).join(' '):null,
  }))
  const memories=recent.map(recall).reverse()
  if(!memories.length && mastery?.rounds)memories.push(`We played ${number(mastery.rounds)} park rounds together and made ${number(mastery.catches)} catches.`)
  return {...status,chapters,memories,signal}
}

export function bondReply(canon, mastery, question) {
  if(!/\b(remember me|remember (?:us|our|when|the last)|our (?:bond|signal|friendship|last|first|story|adventures?|memories|relationship)|we (?:friends|played|did|met|do|been|together)|trust me|last time|shared memories|feel about me|know me|did we play|games together|have we done)\b/i.test(question))return ''
  const log=bondJournal(canon,mastery)
  if(!log.count)return `We’ve only just met. Take me to the park or finish a dispatch with me, and we’ll have our first story to tell.`
  if(/our signal/i.test(question))return log.unlocked>=2?log.chapters[1].text:'We haven’t chosen a signal yet. Let’s play three games together to find it.'
  if(/our first|we met/i.test(question))return log.chapters[0].text
  if(/our story|shared memories/i.test(question))return log.chapters.map(c=>c.text).filter(Boolean).join('\n\n')
  const voice=['','I recognize your step now.','Of course, friend. I know our signal by heart.',
    'I trust you to pick the path home.','I’d know you anywhere. I’ve saved you a page in my log.']
  return `${voice[log.unlocked]} ${log.memories[0] || ''} We’ve finished ${log.count} ${log.count===1?'game':'games'} together.`
}
