// First-run guidance: a tiny state machine layered over the save file.
// A brand-new player is walked through the core loop; any save written before
// this module existed is migrated as "completed" so nothing changes for it.

export const FIRST_RUN_STEPS = [
  { id: 'job', label: 'Finish one dispatch', hint: 'Take a job from the map or home screen.' },
  { id: 'catch', label: 'Catch a companion', hint: 'Companion World has a catch minigame.' },
  { id: 'log', label: 'Read a Field Log', hint: 'Open a companion Field Log entry.' },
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
    firstRun: { ...(save.firstRun || {}), completed: true, steps: FIRST_RUN_STEPS.map((step) => step.id) },
  }, 'firstRun:skip', now)
}

export function guideHint(save, screen) {
  if (!isGuiding(save)) return null
  const pending = FIRST_RUN_STEPS.filter((step) => !stepDone(save, step.id))
  if (!pending.length) return null
  const byScreen = {
    home: 'Pick a dispatch below - or open the Campaign Map.',
    map: 'Tap a town, then take your first job.',
    route: 'Ride the route. Any finish counts for your first dispatch.',
    gate: 'Arrived. Start the service round.',
    yard: 'Scoop and clear. Any finish counts for your first dispatch.',
    mower: 'Mow the lawn. Any finish counts for your first dispatch.',
    walk: 'Walk the pack. Any finish counts for your first dispatch.',
    fetch: 'Bring the relics home. Any finish counts for your first dispatch.',
    results: 'That is a dispatch in the books. Collect your receipt.',
    token: 'Companions live here - jump into Companion World to catch one.',
    'companion-world': 'Tap the companions to catch them. Every catch counts.',
    characters: 'Open a Field Log entry to read a companion story.',
    academy: 'Lessons are optional - your first dispatch unlocks more.',
  }
  return { line: byScreen[screen] || 'Follow the checklist: dispatch, catch, Field Log.', next: pending[0] }
}

export function streakDay(save) {
  return Math.max(1, Number(save?.streak) || 1)
}
