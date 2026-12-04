import React from 'react'
import { businessMoney, businessTotals } from '../../game/business.js'
import { cities, count, owned } from '../../game/region.js'
import { characterById } from '../../game/engine.js'
import CharacterSprite from '../CharacterSprite.jsx'

function Depot({ x, y, tower=false, forge=false }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill="#24313b" d="M-4 39h61v9H-4z"/>
    <path fill="#d0ad8b" d="M1 16h51v25H1z"/>
    <path fill="#8a6e76" d="M41 16h11v25H41z"/>
    <path fill="#315671" d="M-4 18 13 0h26l17 18z"/>
    <path fill="#64939e" d="M0 15 14 2h24l12 13h-6L36 6H16L5 15z"/>
    <path fill="#447c8d" d="M8 12h36v2H8zm5-5h29v2H13z"/>
    <path fill="#bd967c" d="M4 34h16v2H4zm31-2h15v2H35zm3 5h13v2H38zM6 20h12v2H6z"/>
    <path fill="#263c4c" d="M21 23h13v18H21zM6 23h9v9H6zm33 0h8v9h-8z"/>
    <path fill="#f4ca79" d="M8 25h5v5H8zm33 0h4v5h-4z"/>
    <path fill="#e4b984" d="M12 17h4v23h-4zm23 0h4v23h-4z"/>
    <path fill="#9a7c77" d="M19 39h17v2H19zm-2 3h21v2H17z"/>
    {forge&&<><path fill="#563b50" d="M38 0h7v12h-7z"/><path fill="#bd8a77" d="M37 0h10v2H37zm1 4h4v2h-4z"/><path fill="#efa65e" d="M23 33h9v6h-9z"/></>}
    {tower&&<><path fill="#dbc18f" d="M23 9v-24h10V9z"/><path fill="#5395a2" d="M19-15l9-11 9 11z"/><path fill="#b94f61" d="M28-26v-8h11v5h-9v3z"/></>}
  </g>
}

export default function Headquarters({ save, onLedger, onMap, onForge, onCrew }) {
  const regulars=cities.reduce((sum,town)=>sum+count(save,town.id),0)
  const branches=cities.filter(town=>owned(save,town.id)).length
  const customers=Object.values(save.recurringCustomers).filter(entry=>entry?.active).length
  const { profit }=businessTotals(save.business)
  const stage=branches>=3&&customers>=2&&profit>=1000?3:branches>=1&&regulars>=10&&profit>=350?2:regulars>=3||profit>=100?1:0
  const titles=['Bedroom workshop','Neighborhood depot','Regional headquarters','Olympus headquarters']
  const targets=['Serve 3 regulars or earn $100 profit.','Build 1 branch, reach 10 regulars, and earn $350 profit.','Build 3 branches, sign 2 recurring customers, and earn $1,000 profit.']
  return <section className="empire-panel" aria-labelledby="hq-title">
    <div className="eyebrow">BUILD YOUR EMPIRE</div><h2 id="hq-title">{titles[stage]}</h2>
    <div className="empire-scene">
    <svg viewBox="0 0 320 132" role="img" aria-label={`${titles[stage]} beneath evergreen foothills`} shapeRendering="crispEdges">
      <defs><pattern id="hq-meadow" width="22" height="10" patternUnits="userSpaceOnUse">
        <path fill="#608166" d="M2 4h7v1H2zm12 3h5v1h-5z"/><path fill="#456957" d="M5 6h8v1H5zm12-4h3v1h-3z"/>
      </pattern></defs>
      <path fill="#657da0" d="M0 0h320v132H0z"/><path fill="#a1b0be" d="M0 40h320v45H0z"/>
      <path fill="#5c6984" d="M0 77l60-29 33 14 66-52 58 49 27-13 76 27v30H0z"/>
      <path fill="#e2dbd4" d="M124 38l35-28 35 30-23-9-12 10-7-10z"/>
      <path fill="#949cad" d="M160 13l25 23-14-5-12 10 5-15-4-2z"/>
      <path fill="#c6c5ba" d="M31 22h11v-3h27v3h12v2H31zm177 10h17v-3h26v3h12v2h-55z"/>
      <path fill="#344e57" d="M0 69l67 7 41-11 43 16 63-11 50 6 56-5v45H0z"/>
      <path fill="#53765e" d="M0 91h320v41H0z"/><path fill="#a58a71" d="M0 117h320v15H0z"/>
      <path fill="url(#hq-meadow)" d="M0 91h320v26H0z"/><path fill="#ba9a7a" d="M0 122h320v2H0zm24 6h35v1H24zm183-2h40v1h-40z"/>
      {[12,34,58,259,283,308].map((x,i)=><path key={x} transform={`translate(${x} ${i%2?0:7})`} fill={i%2?'#254b46':'#376557'} d="M-3 98v-15h-9l7-11h-5l10-17 10 17H5l7 11H3v15z"/>)}
      <Depot x={132} y={stage===0?66:58} tower={stage>=2}/>
      {stage>=1&&<Depot x={62} y={70} forge/>}
      {stage>=2&&<Depot x={207} y={70}/>}
      {stage>=3&&<path fill="#e4bb72" d="M118 72h6v45h-6zm78 0h6v45h-6zm-78 0h84v5h-84z"/>}
      <path fill="#252e44" d="M148 113h24v11h-24z"/><path fill="#b3d071" d="M151 116h18v2h-18zm0 4h18v1h-18z"/>
    </svg>
    <div className="empire-scene-hero"><CharacterSprite character={characterById(save.activeCharacter)} gear={save.gear} gearMarks={save.gearMarks}/></div>
    </div>
    <p>{regulars} regulars · {customers} recurring contracts · {branches} branches · {businessMoney(profit)} simulated profit</p>
    <p>{targets[stage] ?? 'Your Olympus headquarters is fully developed.'}</p>
    <div className="career-actions"><button className="primary-btn" onClick={onMap}>Dispatch from HQ →</button><button className="ghost-btn" onClick={onLedger}>Business Ledger</button><button className="ghost-btn" onClick={onForge}>Visit the Forge</button><button className="ghost-btn" onClick={onCrew}>Crew &amp; upgrades</button></div>
  </section>
}
