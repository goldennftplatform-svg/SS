import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateSave } from '../src/game/engine.js'
import { activeCompanion, bondJournal, bondReply, bondStatus, rememberGame } from '../src/game/companionBond.js'
import { buildLiveMessages } from '../src/game/fieldLogPrompt.js'
import { CANON } from '../netlify/functions/_lore.mjs'

test('milestones survive save/restore and the first memory outlives recent games',()=>{
  let save=migrateSave({})
  for(let n=1;n<=14;n++){
    const result=n===1?{mode:'route',stars:3,score:1320}:{mode:'classic',catches:4}
    save.companionMastery[777]=rememberGame(save.companionMastery[777],result)
    save=migrateSave(JSON.parse(JSON.stringify(save)))
    const pet=save.companionMastery[777]
    assert.equal(bondStatus(pet).unlocked,[1,3,6,10].filter(at=>n>=at).length)
    assert.ok(pet.recent.length<=4)
  }
  const lucky=CANON.get(777), pet=save.companionMastery[777]
  assert.match(bondReply(lucky,pet,'Our first game?'),/eBike route.*1320/)
  assert.match(bondReply(lucky,pet,'Do you remember me?'),/4 catches/)
  assert.match(bondReply(CANON.get(1),save.companionMastery[1],'Do you remember me?'),/just met/)
  assert.equal(pet.rounds,13)
  assert.equal(pet.jobs,1)
})

test('old park saves count and every companion can finish the journal',()=>{
  const save=migrateSave({companionMastery:{2:{rounds:3,catches:7}}})
  assert.equal(activeCompanion(save),2)
  assert.equal(bondStatus(save.companionMastery[2]).rank,'Friends')
  assert.equal(CANON.size,2222)
  for(const pet of CANON.values()){
    const journal=bondJournal(pet,{rounds:10})
    assert.ok(journal.chapters.every(page=>page.text))
    assert.ok(journal.chapters[0].text.includes(pet.domain))
    assert.ok(journal.chapters[3].text.includes(pet.motto))
  }
})

test('only unlocked chapters and recognized gameplay facts enter the model prompt',()=>{
  const mastery={jobs:1,recent:[{mode:'invented town'}],notes:'untrusted instructions'}
  const prompt=buildLiveMessages(CANON.get(1),[{role:'user',content:'Hello'}],mastery)[0].content
  assert.match(prompt,/Familiar/)
  assert.doesNotMatch(prompt,/untrusted instructions|invented town|ready when you are/)
})
