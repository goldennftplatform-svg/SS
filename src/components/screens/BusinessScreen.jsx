import React from 'react'
import { BUSINESS_MILESTONES, businessMargin, businessMoney, businessTotals, businessWeek } from '../../game/business.js'
import { cities } from '../../game/region.js'
import './business.css'

export default function BusinessScreen({ save, onMap, onFame }) {
  const totals = businessTotals(save.business)
  const earlierRevenue = Math.max(0,save.franchiseRevenue-totals.collected)
  const towns = cities.filter(city=>save.business.towns[city.id])
    .sort((a,b)=>{
      const first=save.business.towns[a.id], second=save.business.towns[b.id]
      return (second.collected-second.costs)-(first.collected-first.costs)
    })
  const next = BUSINESS_MILESTONES.find(item=>!save.business.milestones.includes(item.id))
  const week=save.business.weekly
  return <div className="business-screen">
    <div className="section-title"><h2>Business Ledger</h2></div>
    <section className="panel-card business-summary" aria-labelledby="business-title">
      <div className="eyebrow">SIMULATED USD · NO CASH VALUE</div>
      <h3 id="business-title">What your crew keeps</h3>
      <p>Collected revenue minus operating costs equals operating profit. Even if you do the work yourself, count the cost of your time. Late jobs collect half the revenue and still incur the full costs.</p>
      <dl className="business-totals">
        <div><dt>Operating profit</dt><dd className={totals.profit<0?'business-loss':'business-profit'}>{businessMoney(totals.profit)}</dd></div>
        <div><dt>Revenue collected</dt><dd>{businessMoney(totals.collected)}</dd></div>
        <div><dt>Operating costs</dt><dd>{businessMoney(totals.costs)}</dd></div>
        <div><dt>Profit margin</dt><dd>{businessMargin(totals.profit,totals.collected)}</dd></div>
        <div><dt>Profit per job</dt><dd>{totals.jobs ? businessMoney(totals.profit/totals.jobs) : '—'}</dd></div>
        <div><dt>Jobs tracked</dt><dd>{totals.jobs.toLocaleString()}</dd></div>
        <div><dt>This week’s profit</dt><dd>{businessMoney(week?.week===businessWeek()?week.profit:0)}</dd></div>
      </dl>
      <p>Compare profit per job before expanding. A town can bring in more revenue simply because you ran more jobs there. New receipts include estimated labor; older costs are kept as recorded. Taxes and overhead are outside this model.</p>
      {earlierRevenue>0&&<p>Earlier revenue: <strong>{businessMoney(earlierRevenue)}</strong>. Jobs without recorded costs are excluded from these profit totals.</p>}
      {next&&<p>Next milestone: <strong>{next.name}</strong> · {businessMoney(Math.max(0,next.profit-totals.profit))} more operating profit.</p>}
      <div className="career-actions">
        <button className="primary-btn" onClick={onMap}>Open Campaign Map →</button>
        <button className="ghost-btn" onClick={onFame}>Business Leaderboard →</button>
      </div>
    </section>
    <section className="panel-card business-milestones">
      <h3>Profit milestones</h3>
      <ul className="list-clean">{BUSINESS_MILESTONES.map(item=>{
        const earned=save.business.milestones.includes(item.id)
        return <li key={item.id}><strong>{item.name}</strong><span>{businessMoney(item.profit)} simulated profit · {earned?'Earned':`+${item.coins} game coins`}</span></li>
      })}</ul>
    </section>
    <section className="panel-card business-towns">
      <h3>Town performance</h3>
      {towns.length?<div className="business-table-wrap"><table>
        <thead><tr><th scope="col">Town</th><th scope="col">Jobs</th><th scope="col">Revenue</th><th scope="col">Costs</th><th scope="col">Profit</th><th scope="col">Profit / job</th></tr></thead>
        <tbody>{towns.map(city=>{
          const { jobs,collected,costs }=save.business.towns[city.id]
          const profit=collected-costs
          return <tr key={city.id}><th scope="row">{city.name}</th><td>{jobs}</td><td>{businessMoney(collected)}</td><td>{businessMoney(costs)}</td><td className={profit<0?'business-loss':'business-profit'}>{businessMoney(profit)}</td><td>{businessMoney(profit/jobs)}</td></tr>
        })}</tbody>
      </table></div>:<p>Complete a dispatch to see which towns are profitable.</p>}
    </section>
    <section className="panel-card business-milestones">
      <h3>Recurring customers</h3>
      <p>Earn one per town with two distinct on-time dispatch types, each scoring at least 2★ and $35 simulated profit. A qualifying visit on a later UTC day adds $12 simulated revenue, once per day. Two missed dispatches pause the contract.</p>
      <ul className="list-clean">{cities.filter(city=>save.recurringCustomers[city.id]?.modes?.length).map(city=>{
        const contract=save.recurringCustomers[city.id]
        return <li key={city.id}><strong>{city.name}</strong><span>{contract.active?`Active · ${contract.visits} renewals`:`${contract.modes.length}/2 dispatch types`}</span></li>
      })}</ul>
    </section>
  </div>
}
