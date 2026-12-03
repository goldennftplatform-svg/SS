import { ACHIEVEMENTS } from '../data/achievements.js'
import { ACADEMY_MODULES } from '../data/academy.js'
import { migrateSave, unlockAchievements } from './engine.js'

export function completeAcademyLesson(save, moduleId, lessonId, xpReward = 35) {
  const next = migrateSave(save)
  const academy = { ...(next.academy || {}) }
  const mod = { ...(academy[moduleId] || { lessons: {}, completed: false }) }
  const lessons = { ...(mod.lessons || {}) }
  const already = !!lessons[lessonId]
  lessons[lessonId] = true
  const moduleDef = ACADEMY_MODULES.find(m => m.id === moduleId)
  const doneCount = Object.values(lessons).filter(Boolean).length
  mod.lessons = lessons
  mod.completed = !!moduleDef && doneCount >= moduleDef.lessons.length
  academy[moduleId] = mod
  next.academy = academy
  if (!already) {
    next.xp += xpReward
    next.coins += 10
    next.eventLog = [{ text:`🎓 Academy: ${moduleDef?.title || moduleId} lesson complete · +${xpReward} XP`, at:Date.now() }, ...(next.eventLog||[])].slice(0,6)
  }
  return unlockAchievements(next)
}

export function academyProgress(save){
  const total = ACADEMY_MODULES.reduce((a,m)=>a+m.lessons.length,0)
  const done = ACADEMY_MODULES.reduce((a,m)=>a+Object.values(save.academy?.[m.id]?.lessons||{}).filter(Boolean).length,0)
  return { done, total, pct: total?Math.round(done/total*100):0 }
}

export function achievementProgress(save){
  const unlocked = new Set(save.achievements||[])
  return ACHIEVEMENTS.map(a=>({ ...a, unlocked: unlocked.has(a.id) }))
}
