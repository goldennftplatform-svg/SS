import React, { useState } from 'react'
import { ACADEMY_MODULES } from '../../data/academy.js'
import { academyProgress } from '../../game/progression.js'
import { completeAcademyLesson } from '../../game/progression.js'

export default function AcademyScreen({save,onSave}){
  const [activeMod,setActiveMod]=useState(ACADEMY_MODULES[0].id)
  const [quizPick,setQuizPick]=useState(null)
  const [scenarioPick,setScenarioPick]=useState(null)
  const mod = ACADEMY_MODULES.find(m=>m.id===activeMod)
  const lesson = mod.lessons[0]
  const done = !!save.academy?.[mod.id]?.lessons?.[lesson.id]
  const prog = academyProgress(save)
  const submit = ()=>{
    if(quizPick===lesson.quiz.answer && scenarioPick===lesson.scenarioAnswer){
      onSave(completeAcademyLesson(save, mod.id, lesson.id, 35))
    }
  }
  return <div>
    <div className="section-title"><h2>SCUPH Academy</h2><span className="badge">{prog.done}/{prog.total} lessons complete</span></div>
    <div className="notice" style={{marginBottom:12}}>Educational content for gameplay and general learning only. Not formal certification or official company operating policy. No specific company pricing is published here.</div>
    <div className="grid-2">
      <div className="panel-card">
        <h3>Learning Paths</h3>
        <div className="list-clean">{ACADEMY_MODULES.map(m=>{ const mDone=!!save.academy?.[m.id]?.completed; return <li key={m.id}><button className="ghost-btn" style={{width:'100%'}} onClick={()=>{setActiveMod(m.id);setQuizPick(null);setScenarioPick(null)}}>{mDone?'?':'??'} {m.title}<div className="small">{m.desc}</div></button></li> })}</div>
      </div>
      <div className="panel-card">
        <div className="eyebrow">MODULE</div><h3>{mod.title}</h3><p>{mod.desc}</p>
        <div className="notice"><strong>{lesson.title}</strong><p className="small">{lesson.intro}</p><p className="small"><strong>Example:</strong> {lesson.example}</p><p className="small"><strong>Practical:</strong> {lesson.practical}</p></div>
        <div style={{marginTop:12}}><strong>Quiz:</strong> {lesson.quiz.q}{lesson.quiz.options.map((o,i)=><label key={i} style={{display:'block',margin:'6px 0'}}><input type="radio" name="q" checked={quizPick===i} onChange={()=>setQuizPick(i)}/> {o}</label>)}</div>
        <div style={{marginTop:12}}><strong>Scenario:</strong> {lesson.scenario}{lesson.scenarioOptions.map((o,i)=><label key={i} style={{display:'block',margin:'6px 0'}}><input type="radio" name="s" checked={scenarioPick===i} onChange={()=>setScenarioPick(i)}/> {o}</label>)}</div>
        <div style={{display:'flex',gap:8,marginTop:12,alignItems:'center'}}>
          <button className="primary-btn" onClick={submit} disabled={quizPick==null||scenarioPick==null}>Complete Lesson (+35 XP)</button>
          {done && <span className="badge">Completed</span>}
        </div>
        {quizPick!=null && scenarioPick!=null && !(quizPick===lesson.quiz.answer && scenarioPick===lesson.scenarioAnswer) && <p className="small" style={{color:'var(--danger)'}}>Check your answers and try again.</p>}
      </div>
    </div>
  </div>
}
