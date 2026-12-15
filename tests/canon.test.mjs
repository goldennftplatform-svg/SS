import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { CANON } from '../netlify/functions/_lore.mjs'

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const json=async path=>JSON.parse(await readFile(path,'utf8'))

test('all shipped Field Logs match the seal, hosted lookup and approved histories',async()=>{
  const root='public/data/companion-lore'
  const approved='artifacts/companion-histories'
  const manifest=await json(`${root}/manifest.json`)
  const files=new Set((await readdir(approved)).filter(name=>name.endsWith('.json')))
  assert.equal(files.size,manifest.historyCount)
  assert.equal(manifest.supply,2222)
  assert.equal(manifest.shardSize,100)
  assert.equal(manifest.shardCount,23)
  const tokens=[]
  for(let shard=1;shard<=23;shard++){
    const entries=await json(`${root}/shards/${String(shard).padStart(2,'0')}.json`)
    for(const entry of entries){
      const {tokenId,history}=entry
      assert.equal(tokenId,tokens.length+1)
      assert.equal(shard,Math.ceil(tokenId/100))
      assert.deepEqual(entry,CANON.get(tokenId))
      if(history){
        const file=`${String(tokenId).padStart(4,'0')}.json`
        assert.ok(files.delete(file),`Unapproved history ${file}`)
        const draft=await json(`${approved}/${file}`)
        assert.equal(draft.tokenId,tokenId)
        assert.equal(draft.sourceHash,hash({...entry,history:undefined}))
        assert.equal(history.length,3)
        assert.deepEqual(history,draft.chapters)
      }
      tokens.push({tokenId,shard,sha256:hash(entry)})
    }
  }
  assert.equal(files.size,0)
  assert.equal(tokens.length,manifest.supply)
  assert.equal(tokens.length,manifest.tokenCount)
  assert.equal(hash(tokens),manifest.manifestHash)
})
