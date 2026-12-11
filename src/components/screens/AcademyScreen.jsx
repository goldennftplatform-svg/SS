import React, { useState } from 'react'
import { ACADEMY_MODULES } from '../../data/academy.js'
import { MAX_LEVEL } from '../../data/career.js'
import { FIELDWORK } from '../../data/fieldwork.js'
import { academyProgress, completeAcademyLesson } from '../../game/progression.js'

export default function AcademyScreen({save,onSave,onMap,onPractice}){
  const [activeMod,setActiveMod]=useState(ACADEMY_MODULES[0].id)
  const [activeLesson,setActiveLesson]=useState(0)
  const [quizPick,setQuizPick]=useState(null)
  const [scenarioPick,setScenarioPick]=useState(null)
  const [attempted,setAttempted]=useState(false)
  const mod = ACADEMY_MODULES.find(m=>m.id===activeMod)
  const lesson = mod.lessons[activeLesson]
  const done = !!save.academy?.[mod.id]?.lessons?.[lesson.id]
  const fieldwork = FIELDWORK[lesson.id]
  const prog = academyProgress(save)
  const selectLesson = (moduleId,index) => {
    setActiveMod(moduleId)
    setActiveLesson(index)
    setQuizPick(null)
    setScenarioPick(null)
    setAttempted(false)
  }
  const submit = ()=>{
    setAttempted(true)
    if(quizPick===lesson.quiz.answer && scenarioPick===lesson.scenarioAnswer){
      onSave(completeAcademyLesson(save, mod.id, lesson.id, 35))
    }
  }
  return <div className="academy-screen">
    <div className="section-title"><h2>SCUPH Academy</h2><span className="badge">{prog.done}/{prog.total} lessons complete</span></div>
    <div className="notice" style={{marginBottom:12}}><strong>Start a franchise: free business sprint</strong><p>Plan your first route, work out the numbers, close an invoice, and turn a good job into repeat business. Play and learn for free. Academy prices and fees are practice examples.</p></div>
    <div className="grid-2">
      <div className="panel-card">
        <h3>Learning Paths</h3>
        <ul className="list-clean">{ACADEMY_MODULES.map(m=>{
          const count=m.lessons.filter(item=>save.academy?.[m.id]?.lessons?.[item.id]).length
          const next=m.lessons.findIndex(item=>!save.academy?.[m.id]?.lessons?.[item.id])
          return <li key={m.id}><button className="ghost-btn" style={{width:'100%'}} aria-pressed={m.id===activeMod} onClick={()=>selectLesson(m.id,Math.max(0,next))}>{m.title} · {count}/{m.lessons.length}<span className="small" style={{display:'block'}}>{m.desc}</span></button></li>
        })}</ul>
      </div>
      <div className="panel-card">
        <div className="eyebrow">MODULE</div><h3>{mod.title}</h3><p>{mod.desc}</p>
        {mod.lessons.length>1 && <div className="academy-steps" aria-label="Business sprint stops">{mod.lessons.map((item,index)=><button key={item.id} className="ghost-btn" aria-pressed={index===activeLesson} aria-label={item.title} onClick={()=>selectLesson(mod.id,index)}>{save.academy?.[mod.id]?.lessons?.[item.id]?'✓ ':''}{index+1}</button>)}</div>}
        <div className="notice"><strong>{lesson.title}</strong><p className="small">{lesson.intro}</p><p className="small"><strong>Example:</strong> {lesson.example}</p><p className="small"><strong>Practical:</strong> {lesson.practical}</p></div>
        <div style={{marginTop:12}}><strong>Quiz:</strong> {lesson.quiz.q}{lesson.quiz.options.map((o,i)=><label key={i} style={{display:'block',margin:'6px 0'}}><input type="radio" name="q" checked={quizPick===i} onChange={()=>setQuizPick(i)}/> {o}</label>)}</div>
        <div style={{marginTop:12}}><strong>Scenario:</strong> {lesson.scenario}{lesson.scenarioOptions.map((o,i)=><label key={i} style={{display:'block',margin:'6px 0'}}><input type="radio" name="s" checked={scenarioPick===i} onChange={()=>setScenarioPick(i)}/> {o}</label>)}</div>
        <div style={{display:'flex',gap:8,marginTop:12,alignItems:'center'}}>
          {done?<span className="badge">Completed</span>:<button className="primary-btn" onClick={submit} disabled={quizPick==null||scenarioPick==null}>{save.level<MAX_LEVEL?'Complete Lesson (+35 XP)':'Complete Lesson'}</button>}
          {done&&activeLesson+1<mod.lessons.length&&<button className="primary-btn" onClick={()=>selectLesson(mod.id,activeLesson+1)}>Next stop →</button>}
          {done&&mod.id==='business'&&activeLesson===mod.lessons.length-1&&<button className="primary-btn" onClick={onMap}>Practice on the map →</button>}
        </div>
        {attempted&&!done&&<p className="small" role="status">Check your answers and try again.</p>}
        {fieldwork&&<section className="academy-fieldwork">
          <strong>{save.fieldwork[lesson.id]?'Fieldwork complete':'Fieldwork'}</strong>
          <p>{fieldwork.goal}</p>
          <button className="ghost-btn" onClick={()=>onPractice(fieldwork.mode,lesson.id)}>Start practice dispatch →</button>
        </section>}
      </div>
    </div>
    <div className="panel-card" style={{marginTop:16}}>
      <div className="eyebrow">REAL-WORLD OPPORTUNITY</div><h3>Service your area with SCUPH</h3>
      <p>Ready to take what you learned outside the game? Apply to join SCUPH and help serve pet owners in your area. SCUPH handles invoicing. Ask the team about same-day payouts in cash or crypto and the terms for your area.</p>
      <p className="small">This application is separate from the game. In-game jobs and rewards do not count as real work, invoices, or payouts.</p>
      <a className="primary-btn academy-join" href="https://scuph.com/join" target="_blank" rel="noopener noreferrer">Apply to Join SCUPH ↗</a>
    </div>
  </div>
}
