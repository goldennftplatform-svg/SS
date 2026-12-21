import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyDispatch, mowPath } from '../src/game/dailyDispatch.js'
import { applyRewards, migrateSave, scoreYardJob } from '../src/game/engine.js'
import { updateRecurringContract } from '../src/game/contracts.js'
import { businessReceipt, businessTotals, businessWeek, recordBusinessJob } from '../src/game/business.js'
import { campaignLawn } from '../src/game/campaignLawns.js'
import { dispatchAdjustments, MOWER_PAR } from '../src/game/dispatchChoices.js'
import { SUPPLY, collectionSummary, petFor } from '../src/data/petCollection.js'
import { petAscii, petPixels, pixelRuns } from '../src/game/petArt.js'
import {
  createMintOrder, paymentSeen, confirmPayment, authorizeMint, recordMint,
  mintFailed, requestRefund, recordRefund, expireOrder, cancelOrder, mintAuthorization,
} from '../src/game/mintOrders.js'

test('three stars must come from one run and Perfect Yard requires a refresh', () => {
  let save = migrateSave({})
  for(let i=0;i<3;i++) save=applyRewards(save,scoreYardJob({performance:.5}))
  assert.ok(!save.achievements.includes('clean-sweep'))
  const perfect=scoreYardJob({performance:1})
  save=applyRewards(save,{...perfect,yardRefresh:false})
  assert.ok(save.achievements.includes('clean-sweep'))
  assert.ok(!save.achievements.includes('perfect-yard'))
  save=applyRewards(save,{...perfect,yardRefresh:true})
  assert.ok(save.achievements.includes('perfect-yard'))
})

test('every companion has a continuous neck and solid pointed ear bases', () => {
  for (let id = 1; id <= SUPPLY; id++) {
    const pet = petFor(id)
    const pixels = petPixels(pet)
    assert.ok(pixels.slice(20, 32).every(row => row[20]), `Open neck on #${id}`)
    if (['pointy', 'huge'].includes(pet.breed.ears)) {
      for (const row of pixels.slice(10, 16)) {
        assert.ok(row.slice(11, 30).every(Boolean), `Open ear base on #${id}`)
      }
    }
  }
})

test('Maple’s ears taper into the cheeks without a shelf or notch', () => {
  const rows = petPixels(petFor(1)).slice(10, 19)
  for (const row of rows) {
    const left = row.findIndex(Boolean)
    const right = row.findLastIndex(Boolean)
    assert.ok(row.slice(left, right + 1).every(Boolean))
  }
  for (let y = 1; y < rows.length; y++) {
    for (const edge of ['findIndex', 'findLastIndex']) {
      assert.ok(Math.abs(rows[y][edge](Boolean) - rows[y - 1][edge](Boolean)) <= 1)
    }
  }
})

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
  for(const key of ['level','coins','packPoints','achievements','gearMarks','academy','routeRecords'])assert.deepEqual(next[key],prior[key])
  // Pet-era unlocks migrate onto the human roster at the same unlock level.
  assert.ok(next.unlockedCharacters.includes('cyrus-vale'))
  assert.ok(next.unlockedCharacters.includes('cato-sunbeam'))
  assert.equal(next.unlockedCharacters.length, 8)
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

const MINT_NOW = Date.UTC(2026, 11, 6)
const CONTRACT = '0x' + 'b2'.repeat(20)
const RECIPIENT = '0x' + 'a1'.repeat(20)

function newOrder(changes = {}) {
  return createMintOrder({
    id: 'ord_cedar_1', house: 'CedarFox', recipient: RECIPIENT,
    amount: 1200, currency: 'SCUPH', now: MINT_NOW, ...changes,
  })
}

test('a mint order needs one finalized payment and delivers at most once', () => {
  const payment = { signature: '5'.repeat(88), amount: 1200, currency: 'SCUPH', slot: 42 }
  let order = newOrder()
  assert.throws(() => authorizeMint(order, { tokenId: 42, nonce: 1, contract: CONTRACT, chainId: 31337 }), /Payment must be confirmed/)
  order = paymentSeen(order, payment, MINT_NOW + 1000)
  assert.equal(order.state, 'payment_seen')
  assert.equal(paymentSeen(order, payment, MINT_NOW + 2000), order)
  assert.throws(() => paymentSeen(order, { ...payment, signature: '6'.repeat(88) }), /different payment/)
  assert.throws(() => confirmPayment(order, { signature: payment.signature, confirmations: 1 }, 2), /not final/)
  assert.throws(() => confirmPayment(order, { signature: '7'.repeat(88), confirmations: 3 }), /does not match/)
  order = confirmPayment(order, { signature: payment.signature, confirmations: 2 }, 2)
  assert.equal(order.state, 'paid')
  order = authorizeMint(order, { tokenId: 42, nonce: 1, contract: CONTRACT, chainId: 31337 })
  assert.equal(order.state, 'minting')
  assert.throws(() => authorizeMint(order, { tokenId: 43, nonce: 2, contract: CONTRACT, chainId: 31337 }), /already has a mint/)
  assert.deepEqual(mintAuthorization(order).message, { orderId: 'ord_cedar_1', recipient: RECIPIENT, tokenId: 42, nonce: 1 })
  order = recordMint(order, { txHash: '0x' + 'c3'.repeat(32), tokenId: 42 })
  assert.equal(order.state, 'delivered')
  assert.throws(() => recordMint(order, { txHash: '0x' + 'd4'.repeat(32), tokenId: 42 }), /No mint/)
  assert.equal(order.history.at(-1).state, 'delivered')
})

test('late or mismatched payments become refunds, never mints', () => {
  let order = newOrder({ id: 'ord_late_2', ttl: 1000 })
  assert.throws(() => expireOrder(order, MINT_NOW + 999), /not expired/)
  order = expireOrder(order, MINT_NOW + 1000)
  const late = paymentSeen(order, { signature: '7'.repeat(88), amount: 1200, currency: 'SCUPH' }, MINT_NOW + 2000)
  assert.equal(late.state, 'refund_due')
  assert.match(late.reason, /expired/)
  order = recordRefund(late, { signature: '8'.repeat(88) })
  assert.equal(order.state, 'refunded')
  assert.throws(() => paymentSeen(order, { signature: '9'.repeat(88), amount: 1200, currency: 'SCUPH' }), /refunded/)

  const short = paymentSeen(newOrder({ id: 'ord_short_3' }), { signature: '9'.repeat(88), amount: 1199, currency: 'SCUPH' })
  assert.equal(short.state, 'refund_due')
  assert.match(short.reason, /did not match/)

  const cancelled = cancelOrder(newOrder({ id: 'ord_cancel_4' }))
  assert.equal(cancelled.state, 'cancelled')
  assert.throws(() => paymentSeen(cancelled, { signature: '2'.repeat(88), amount: 1200, currency: 'SCUPH' }), /cancelled/)
})

test('a failed mint returns to the refund path without a second mint', () => {
  const payment = { signature: '3'.repeat(88), amount: 1200, currency: 'SCUPH' }
  let order = paymentSeen(newOrder({ id: 'ord_retry_5' }), payment)
  order = confirmPayment(order, { signature: payment.signature, confirmations: 1 })
  order = authorizeMint(order, { tokenId: 7, nonce: 5, contract: CONTRACT, chainId: 31337 })
  order = mintFailed(order, 'RPC timeout')
  assert.equal(order.state, 'mint_failed')
  order = requestRefund(order)
  assert.equal(order.state, 'refund_due')
  assert.throws(() => recordMint(order, { txHash: '0x' + 'e5'.repeat(32), tokenId: 7 }), /No mint/)
  order = recordRefund(order, { signature: '4'.repeat(88) })
  assert.equal(order.state, 'refunded')
})
