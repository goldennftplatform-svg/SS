import { ACHIEVEMENTS } from '../data/achievements.js'
import { ACADEMY_MODULES } from '../data/academy.js'
import { advanceXp, migrateSave, unlockAchievements } from './engine.js'
import { MAX_LEVEL } from '../data/career.js'

export function completeAcademyLesson(save, moduleId, lessonId, xpReward = 35) {
  const next = migrateSave(save)
  const academy = { ...(next.academy || {}) }
  const mod = { ...(academy[moduleId] || { lessons: {}, completed: false }) }
  const lessons = { ...(mod.lessons || {}) }
  const already = !!lessons[lessonId]
  lessons[lessonId] = true
  const moduleDef = ACADEMY_MODULES.find(m => m.id === moduleId)
  mod.lessons = lessons
  mod.completed = !!moduleDef && moduleDef.lessons.every(lesson => lessons[lesson.id])
  academy[moduleId] = mod
  next.academy = academy
  if (!already) {
    const earnedXp = next.level < MAX_LEVEL ? xpReward : 0
    advanceXp(next, earnedXp)
    next.coins += 10
    next.eventLog = [{ text:`🎓 Academy: ${moduleDef?.title || moduleId} lesson complete · ${earnedXp?`+${earnedXp} XP`:'+10 game coins'}`, at:Date.now() }, ...(next.eventLog||[])].slice(0,6)
  }
  return unlockAchievements(next)
}

export function academyProgress(save){
  const total = ACADEMY_MODULES.reduce((a,m)=>a+m.lessons.length,0)
  const done = ACADEMY_MODULES.reduce((a,m)=>a+m.lessons.filter(lesson=>save.academy?.[m.id]?.lessons?.[lesson.id]).length,0)
  return { done, total, pct: total?Math.round(done/total*100):0 }
}

export function achievementProgress(save){
  const unlocked = new Set(save.achievements||[])
  return ACHIEVEMENTS.map(a=>({ ...a, unlocked: unlocked.has(a.id) }))
}
