import test from 'node:test'
import assert from 'node:assert/strict'
import {defaultSave, migrateSave, applyRewards, scoreYardJob, buyUpgrade, upgradeCost, rollPerkChoices, grantPerk} from '../src/game/engine.js'
import {GEAR,GEAR_PACKS,MAX_GEAR_MARKS} from '../src/data/gear.js'
import {UPGRADES,PERKS} from '../src/data/gameData.js'
import {MAX_LEVEL,xpForLevel} from '../src/data/career.js'
import {buyGearPack} from '../src/game/gearPacks.js'
import {rememberGame,bondStatus} from '../src/game/companionBond.js'
import {SUPPLY} from '../src/data/petCollection.js'

const restore=s=>migrateSave(JSON.parse(JSON.stringify(s)))
test('career reaches every level and caps XP across repeated saves',t=>{
  let s=defaultSave(),jobs=0
  const levels=new Set([1])
  while(s.level<MAX_LEVEL && jobs<2000){
    const next=restore(applyRewards(s,scoreYardJob({performance:1})))
    assert.equal(next.routesCompleted,++jobs)
    assert.equal(next.coins,s.coins+135)
    assert.ok(next.xp>=0 && next.xp<xpForLevel(next.level))
    if(next.level>s.level){
      levels.add(next.level)
      const perk=rollPerkChoices(next)[0]
      if(perk)Object.assign(next,grantPerk(next,perk.id))
    }
    s=next
  }
  assert.equal(levels.size,MAX_LEVEL)
  assert.equal(new Set(s.perks).size,PERKS.length)
  assert.equal(applyRewards(s,scoreYardJob({performance:1})).xp,0)
  t.diagnostic(`${jobs} scored jobs`)
})

test('gear pack limits, exact cost and insufficient funds at every level',t=>{
  let n=0
  for(let level=1;level<=MAX_LEVEL;level++)for(const item of GEAR)for(const pack of GEAR_PACKS)
    for(const currency of ['coins','packPoints'])for(const offset of [-1,0])
      for(const marks of [0,MAX_GEAR_MARKS-pack.marks,MAX_GEAR_MARKS-pack.marks+1]){
        const s={...defaultSave(),level,[currency]:pack[currency]+offset,gearMarks:{[item.id]:marks}}
        const next=buyGearPack(s,item.id,pack.id,currency)
        if(level>=item.level && !offset && marks+pack.marks<=MAX_GEAR_MARKS){
          assert.equal(next[currency],0)
          assert.equal(next.gearMarks[item.id],marks+pack.marks)
        }else assert.equal(next,s)
        n++
      }
  t.diagnostic(`${n} purchase cases`)
})

test('upgrade prices, insufficient funds and caps',t=>{
  let s=defaultSave(),spent=0
  for(const u of UPGRADES){
    const initial=spent
    while(s.upgrades[u.id]<u.max){
      const price=upgradeCost(u,s.upgrades[u.id])
      assert.equal(buyUpgrade({...s,coins:price-1},u.id,u).ok,false)
      const result=buyUpgrade({...s,coins:price},u.id,u)
      assert.ok(result.ok)
      assert.equal(result.save.upgrades[u.id],s.upgrades[u.id]+1)
      s=restore(result.save)
      assert.equal(s.coins,0)
      spent+=price
    }
    assert.equal(buyUpgrade({...s,coins:99999},u.id,u).reason,'maxed')
    t.diagnostic(`${u.name}: ${spent-initial} coins`)
  }
})

test('all perk subsets with every hat/tool pair survive save and restore',t=>{
  let n=0
  for(let mask=0;mask<2**PERKS.length;mask++){
    const perks=PERKS.filter((_,i)=>mask&(1<<i)).map(p=>p.id)
    for(const hat of GEAR.filter(g=>g.slot==='hat'))for(const tool of GEAR.filter(g=>g.slot==='tool')){
      const gear={hat:hat.id,tool:tool.id}
      const s=restore({level:MAX_LEVEL,perks,gear})
      assert.deepEqual(s.gear,gear)
      assert.deepEqual(s.perks,perks)
      assert.ok(rollPerkChoices(s).every(p=>!perks.includes(p.id)))
      n++
    }
  }
  t.diagnostic(`${n} combinations`)
})

test('whole collection keeps distinct notes and first memories in a shared save',t=>{
  const s=defaultSave()
  for(let id=1;id<=SUPPLY;id++)s.companionMastery[id]={notes:[`note ${id}`]}
  for(let round=0;round<10;round++)for(let id=1;id<=SUPPLY;id++){
    s.companionMastery[id]=rememberGame(s.companionMastery[id],{mode:round%2?'mower':'classic',score:id+round})
  }
  const restored=restore(s)
  for(let id=1;id<=SUPPLY;id++){
    const pet=restored.companionMastery[id]
    assert.equal(bondStatus(pet).unlocked,4)
    assert.equal(pet.notes[0],`note ${id}`)
    assert.equal(pet.moments[1].score,id)
    assert.equal(pet.recent.length,4)
  }
  t.diagnostic(`${SUPPLY*10} memories; ${JSON.stringify(restored).length} characters`)
})
