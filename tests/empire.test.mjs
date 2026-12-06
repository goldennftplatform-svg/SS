import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyDispatch, mowPath } from '../src/game/dailyDispatch.js'
import { migrateSave } from '../src/game/engine.js'
import { updateRecurringContract } from '../src/game/contracts.js'
import { businessReceipt, businessTotals, businessWeek, recordBusinessJob } from '../src/game/business.js'
import { campaignLawn } from '../src/game/campaignLawns.js'
import { dispatchAdjustments, MOWER_PAR } from '../src/game/dispatchChoices.js'
import { SUPPLY, collectionSummary, petFor } from '../src/data/petCollection.js'
import { petAscii, petPixels, pixelRuns } from '../src/game/petArt.js'

function shortestRun({ rows, initial, fuel }) {
  let target=0n
  rows.join('').split('').forEach((tile,index)=>{if(tile==='.')target|=1n<<BigInt(index)})
  const queue=[[initial,1n<<BigInt(initial),0]], seen=new Set()
  for(const [position,cut,moves] of queue){
    if(cut===target)return moves
    if(moves===fuel)continue
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const path=mowPath(rows,position,dx,dy)
      if(!path.length)continue
      const next=path.at(-1), mask=path.reduce((bits,tile)=>bits|1n<<BigInt(tile),cut)
      const key=`${next}:${mask}`
      if(!seen.has(key)){seen.add(key);queue.push([next,mask,moves+1])}
    }
  }
}

test('all daily seeds are deterministic and solvable within the shared fuel budget',()=>{
  const seeds=new Set()
  for(let day=1;day<=8;day++){
    const date=new Date(Date.UTC(2026,0,day))
    const dispatch=dailyDispatch(date)
    assert.deepEqual(dispatch,dailyDispatch(new Date(date.getTime()+86399999)))
    seeds.add(dispatch.seed)
    assert.equal(shortestRun(dispatch),16)
  }
  assert.equal(seeds.size,8)
})

test('all campaign lawn layouts and their mirrors have a 16-stripe solution', () => {
  for (let city = 0; city < 6; city++) {
    assert.equal(shortestRun({ ...campaignLawn(city), fuel: MOWER_PAR }), MOWER_PAR)
  }
})

test('dispatch decisions change simulated profit and flow into the ledger', () => {
  const receipt = (mode, result, ride) => businessReceipt(mode, 155, !!result.late, 0, dispatchAdjustments(mode, result, ride))
  assert.equal(receipt('route', {}, { shortcut: true, mistakes: 0 }).profit, receipt('route', {}).profit + 4)
  assert.equal(receipt('route', {}, { shortcut: true, mistakes: 2 }).profit, receipt('route', {}).profit - 2)
  assert.equal(receipt('mower', { stripes: 18 }).profit, receipt('mower', { stripes: 16 }).profit - 6)
  const walk = receipt('walk', { packPlan: 'steady', cleanPasses: 8, bridgesClear: 3 })
  assert.equal(walk.profit, receipt('walk', {}).profit + 3)
  assert.equal(receipt('walk', { packPlan: 'brisk', late: true, cleanPasses: 8, bridgesClear: 3 }).adjustments.length, 0)
  const { business } = recordBusinessJob({ towns:{}, milestones:[] }, 0, walk)
  assert.equal(businessTotals(business).profit, walk.profit)
})

test('a recurring customer requires distinct profitable jobs and pays once per later day',()=>{
  const attempt=(account, changes)=>updateRecurringContract(account,{mode:'route',day:'2026-12-04',profit:60,stars:2,late:false,...changes})
  const first=attempt(undefined)
  assert.equal(attempt(first.account).account.active,false)
  assert.equal(attempt(first.account,{mode:'mower',profit:34}).account.active,false)
  const signed=attempt(first.account,{mode:'mower'})
  assert.equal(signed.account.active,true)
  assert.equal(attempt(signed.account).bonus,0)
  const renewed=attempt(signed.account,{day:'2026-12-05'})
  assert.equal(renewed.bonus,12)
  assert.equal(attempt(renewed.account,{day:'2026-12-05'}).bonus,0)
  assert.equal(attempt(attempt(renewed.account,{late:true}).account,{late:true}).account.active,false)
})

test('existing campaign balances, ledger entries and unlocks survive migration',()=>{
  const prior={level:8,coins:417,packPoints:321,unlockedCharacters:['sir-scoops','captain-sunbeam'],gear:{tool:'golden-shovel'},gearMarks:{'golden-shovel':5},
    achievements:['first-scoop'],academy:{business:{lessons:{launch:true}}},routeRecords:{'0:mower':1400},
    business:{towns:{0:{collected:155,costs:37,jobs:1}},milestones:['first-surplus']}}
  const next=migrateSave(prior)
  for(const key of ['level','coins','packPoints','achievements','unlockedCharacters','gearMarks','academy','routeRecords'])assert.deepEqual(next[key],prior[key])
  assert.equal(next.gear.tool,'golden-shovel')
  assert.equal(businessTotals(next.business).profit,118)
  assert.deepEqual(next.dailyRecords,{})
  assert.deepEqual(next.recurringCustomers,{})
  assert.equal(businessWeek(new Date('2026-12-06T23:59:00Z')),'2026-11-30')
  const current=recordBusinessJob(next.business,0,{collected:60,costs:30,profit:30},'2026-11-30').business
  assert.deepEqual(current.weekly,{week:'2026-11-30',profit:30})
  assert.equal(recordBusinessJob(current,0,{collected:15,costs:20,profit:-5},'2026-12-07').business.weekly.profit,-5)
})

test('the companion collection is deterministic, bounded, and pet-heavy', () => {
  assert.deepEqual(petFor(1234), petFor(1234))
  assert.equal(petFor(0).id, 1)
  assert.equal(petFor(99999).id, SUPPLY)
  const summary = collectionSummary()
  assert.ok(summary.pets / SUPPLY > .78)
  for (const name of ['Fox','Rabbit','Raccoon','Capybara','Axolotl','Parrot','Otter','Mythic']) assert.ok(summary.species[name] > 0)
  assert.equal(petFor(1).name, 'Maple')
  assert.equal(petFor(2222).tier.name, 'Mythic')
  assert.ok(Object.values(summary.tiers).every(count => count > 0))
})

test('companion art is a deterministic 40x40 pixel portrait', () => {
  const pet = petFor(42)
  const pixels = petPixels(pet)
  assert.equal(pixels.length, 40)
  assert.ok(pixels.every(row => row.length === 40))
  assert.ok(pixels.flat().filter(Boolean).length > 300)
  assert.ok(pixelRuns(pixels).length > 20)
  assert.deepEqual(petPixels(petFor(42)), pixels)
  assert.equal(petAscii(pet).split('\n').length, 40)
})
