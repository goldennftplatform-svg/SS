import React from 'react'
import { BUSINESS_MILESTONES, businessTotals } from '../../game/business.js'
import { cities } from '../../game/region.js'
import './business.css'

export default function BusinessScreen({ save, onMap }) {
  const totals = businessTotals(save.business)
  const earlierRevenue = Math.max(0,save.franchiseRevenue-totals.collected)
  const towns = cities.filter(city=>save.business.towns[city.id])
    .sort((a,b)=>{
      const first=save.business.towns[a.id], second=save.business.towns[b.id]
      return (second.collected-second.costs)-(first.collected-first.costs)
    })
  const next = BUSINESS_MILESTONES.find(item=>!save.business.milestones.includes(item.id))
  return <div className="business-screen">
    <div className="section-title"><h2>Business Ledger</h2></div>
    <section className="panel-card business-summary" aria-labelledby="business-title">
      <div className="eyebrow">CAMPAIGN SIMULATION · NO CASH VALUE</div>
      <h3 id="business-title">What your crew brings in</h3>
      <p>Finish jobs to collect simulated revenue. Travel, supplies, and rework come out of each job. Late jobs collect half the revenue, but costs still count.</p>
      <dl className="business-totals">
        <div><dt>Revenue collected</dt><dd>{totals.collected.toLocaleString()}</dd></div>
        <div><dt>Operating costs</dt><dd>{totals.costs.toLocaleString()}</dd></div>
        <div><dt>Net profit</dt><dd className={totals.profit<0?'business-loss':'business-profit'}>{totals.profit.toLocaleString()}</dd></div>
        <div><dt>Jobs tracked</dt><dd>{totals.jobs.toLocaleString()}</dd></div>
      </dl>
      {earlierRevenue>0&&<p>Earlier revenue: <strong>{earlierRevenue.toLocaleString()}</strong>. Older jobs didn’t track costs, so they’re excluded from these profit totals.</p>}
      {next&&<p>Next milestone: <strong>{next.name}</strong> · {Math.max(0,next.profit-totals.profit).toLocaleString()} more net profit.</p>}
      <button className="primary-btn" onClick={onMap}>Open Campaign Map →</button>
    </section>
    <section className="panel-card business-milestones">
      <h3>Profit milestones</h3>
      <ul className="list-clean">{BUSINESS_MILESTONES.map(item=>{
        const earned=save.business.milestones.includes(item.id)
        return <li key={item.id}><strong>{item.name}</strong><span>{item.profit.toLocaleString()} net profit · {earned?'Earned':`+${item.coins} game coins`}</span></li>
      })}</ul>
    </section>
    <section className="panel-card business-towns">
      <h3>Town performance</h3>
      {towns.length?<div className="business-table-wrap"><table>
        <thead><tr><th scope="col">Town</th><th scope="col">Jobs</th><th scope="col">Revenue</th><th scope="col">Costs</th><th scope="col">Net</th></tr></thead>
        <tbody>{towns.map(city=>{
          const { jobs,collected,costs }=save.business.towns[city.id]
          return <tr key={city.id}><th scope="row">{city.name}</th><td>{jobs}</td><td>{collected.toLocaleString()}</td><td>{costs.toLocaleString()}</td><td className={collected<costs?'business-loss':'business-profit'}>{(collected-costs).toLocaleString()}</td></tr>
        })}</tbody>
      </table></div>:<p>Complete a dispatch to see which towns are profitable.</p>}
    </section>
  </div>
}
