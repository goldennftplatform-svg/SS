// First-run guidance: a tiny state machine layered over the save file.
// A brand-new player is walked through the core loop; any save written before
// this module existed is migrated as "completed" so nothing changes for it.

export const FIRST_RUN_STEPS = [
  { id: 'job', label: 'Cleanup' },
  { id: 'catch', label: 'Fetch' },
  { id: 'log', label: 'Field Log' },
]

// Screens/features that stay locked until the first dispatch is done.
export const FEATURE_GATES = {
  empire: 'job',
  business: 'job',
  academy: 'job',
  community: 'job',
  fame: 'job',
  'mode:urgent': 'job',
  'mode:mower': 'job',
  'mode:walk': 'job',
  'mode:fetch': 'job',
}

export const isGuiding = (save) => save?.firstRun?.completed !== true

export const stepDone = (save, id) => save?.firstRun?.steps?.includes(id) === true

export function isUnlocked(save, feature) {
  if (!isGuiding(save)) return true
  const gate = FEATURE_GATES[feature]
  return !gate || stepDone(save, gate)
}

export function funnelEvent(save, event, now = Date.now()) {
  const log = Array.isArray(save.funnel) ? save.funnel : []
  if (log[log.length - 1]?.e === event) return save
  return { ...save, funnel: [...log, { e: event, t: now }].slice(-120) }
}

export function markFirstStep(save, id, now = Date.now()) {
  if (!isGuiding(save) || stepDone(save, id)) return save
  const steps = [...(save.firstRun?.steps || []), id]
  const completed = FIRST_RUN_STEPS.every((step) => steps.includes(step.id))
  const next = {
    ...save,
    firstRun: {
      ...(save.firstRun || {}),
      steps,
      completed,
      startedAt: save.firstRun?.startedAt || now,
    },
  }
  const logged = funnelEvent(next, `step:${id}`, now)
  return completed ? funnelEvent(logged, 'firstRun:complete', now) : logged
}

export function completeFirstRun(save, now = Date.now()) {
  if (!isGuiding(save)) return save
  return funnelEvent({
    ...save,
    firstRun: { ...save.firstRun, completed: true },
  }, 'firstRun:skip', now)
}

export function firstAction(save, event, now = Date.now()) {
  if (!isGuiding(save) || save.firstRun.seen[event]) return save
  const firstRun = { ...save.firstRun, seen: { ...save.firstRun.seen, [event]: true } }
  return funnelEvent({ ...save, firstRun }, event, now)
}

// UTC matches the rotating guest. Dispatch performance never changes this streak.
export function startVisit(save, boot, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0,10)
  const previous = save.lastSeenDay
  const yesterday = new Date(now - 86400000).toISOString().slice(0,10)
  const days = previous === day ? streakDay(save) : previous === yesterday ? streakDay(save)+1 : 1
  let next = funnelEvent({ ...save, lastSeenDay: day, visitStreak: days }, 'boot', boot)
  next = funnelEvent(next, 'start', now)
  if(previous) next = funnelEvent(next, 'return', now)
  if(previous && day > previous) next = funnelEvent(next, 'daily:return', now)
  if(isGuiding(next) && !next.firstRun.startedAt){
    next = funnelEvent({...next, firstRun:{...next.firstRun,startedAt:now}},'firstRun:start',now)
  }
  return next
}

export function streakDay(save) {
  return Math.max(1, Math.trunc(Number(save?.visitStreak)) || 1)
}
