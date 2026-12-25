import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { CANON } from '../netlify/functions/_lore.mjs'

const model = process.env.OLLAMA_MODEL || 'qwen2.5:7b-instruct'
const folder = 'artifacts/history-drafts'
const audit = process.argv[2]==='--audit'
const ids = audit || process.argv[2]==='--all' ? [...CANON.keys()] : process.argv.slice(2).map(Number)
if (!ids.length || ids.some(id => !CANON.has(id))) throw Error('Pass token IDs, e.g. npm run lore:expand -- 1 777')
if(!audit)await mkdir(folder, {recursive:true})
const keys = ['firstMemory','turningPoint','legacy']
const format = {type:'object',required:keys,additionalProperties:false,
  properties:Object.fromEntries(keys.map(key=>[key,{type:'string'}]))}
const motifs = ['an echo mistaken for a reply','a familiar path after rain','a sound that stops too soon',
  'a trail that doubles back','a reflection broken by a visitor','a mark that fades by morning',
  'a shortcut that costs more time','an overlooked hiding place','a tiny interruption to a daily ritual',
  'a signal misunderstood at first','a difficult wait in silence','an unexpected second attempt']
const system = `Write three connected first-person memories for a family adventure game. Speak as "I" in EVERY paragraph. Never refer to yourself by name. You are the animal in the record. Expand the existing origin with one new fictional incident that explains today's habit. Keep every recorded fact intact. No appearance descriptions (even from the brief), scars, new powers, names, family, owners, dates, ranks, money, rewards, tokens, or real-world claims. No headings or markdown. Prefer small mishaps and clever solutions to threats and rescues. Avoid cliches like "little did I know", "a reminder", "I learned", "a testament" and "ever since".
Each JSON field must be a complete paragraph of 80-100 words, in plain vivid English:
firstMemory: start in action before the role was earned. Show an ordinary need and a specific sensory detail.
turningPoint: something goes wrong. Describe a choice, its cost and its immediate consequence. Use the animal's perspective.
legacy: return to that same detail during today's patrol. Show how the choice explains the motto without quoting or explaining it. End with a concrete action.
Use the exact domain name at least once. No generic moral, no introductions or summaries. Forbidden words: motto, owner, coin, token, marketplace, reward, price, rarity, rare, legendary, mythic (except in the place name Mythic Aura), fur, coat, collar, accessory, bandana, scarf, breed, tattoo, power.`
const seen = new Set()
function issue(entry,chapters) {
  if(!Array.isArray(chapters)||chapters.length!==3||chapters.some(c=>typeof c!=='string'))return 'chapters'
  const text=chapters.join(' ')
  const count=text.split(/\s+/).length
  if(count<175 || count>330)return `length ${count}`
  if(!text.toLowerCase().includes(entry.domain.toLowerCase()))return 'domain'
  if(new Set(chapters).size!==3 || chapters.some(c=>seen.has(c)||!/\b(I|my|me)\b/i.test(c)||c.split(/\s+/).length<40||!/[.!?]["”’]?$/.test(c)))return 'voice or structure'
  const prose=entry.domain==='Mythic Aura'?text.replace(/\bMythic Aura\b/gi,''):text
  return prose.match(/[$#`]|[0-9]|\b(owners?|owned|wallets?|prices?|rarity|rare|legendary|mythic|tokens?|nfts?|coins?|rewards?|collars?|fur|coats?|breed|accessor(?:y|ies)|bandana|scarf|minting|airdrop|marketplace|scars?|motto|tattoos?|powers?)\b/i)?.[0]
}
let failed=0
let checked=0
for (const id of new Set(ids)) {
  const {history, ...entry}=CANON.get(id)
  if(history?.length)continue
  const sourceHash=createHash('sha256').update(JSON.stringify(entry)).digest('hex')
  const file=`${folder}/${String(id).padStart(4,'0')}.json`
  const saved=await readFile(file,'utf8').then(JSON.parse).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(audit){
    const error=!saved?'missing':saved.tokenId!==id||saved.sourceHash!==sourceHash?'source mismatch':
      saved.review!=='model'?'review pending':issue(entry,saved.chapters)
    if(error){console.warn(`#${id}: ${error}`);failed++;continue}
    saved.chapters.forEach(text=>seen.add(text))
    checked++
    continue
  }
  if(saved?.sourceHash===sourceHash) {
    saved.chapters.forEach(text=>seen.add(text))
    continue
  }
  const start=Date.now()
  let accepted=false
  const reasons=[]
  for(let attempt=0;attempt<8;attempt++){
    const motif=motifs[(parseInt(entry.traitHash.slice(0,6),16)+attempt)%motifs.length]
    const response=await fetch(process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat',{
      method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(180000),
      body:JSON.stringify({model,stream:false,format,think:false,
        messages:[{role:'system',content:system},{role:'user',content:JSON.stringify({
          species:entry.traits.species,domain:entry.domain,temperament:entry.temperament,
          title:entry.title,origin:entry.origin,patrol:entry.fieldLog,motto:entry.motto,motif
        })+`\nWrite as the ${entry.traits.species} now, not as a narrator. Begin each paragraph with "I" or "My". In the FIRST sentence include the exact place name "${entry.domain}" verbatim. Each paragraph must be 80-100 words. Total must be 240-300 words. Do not mention colors, clothing, eyes, body, appearance, equipment, owners, rewards, money, or rarity. Never use the word "motto". Describe actions and senses only.`+
        (reasons.some(r=>r.startsWith('length'))?' IMPORTANT: total was too short/long before. Write exactly 80-100 words per paragraph (count carefully), with 2-3 concrete actions in each.':'')+
        (reasons.includes('continuity')?' Keep facts consistent with the record and avoid appearance/equipment/biography claims not in the record.':'')+
        (reasons.length && !reasons.every(r=>r.startsWith('length')||r==='continuity'||r==='domain'||r==='voice or structure')?` Avoid these forbidden/conflicting words: ${[...new Set(reasons.filter(r=>!r.startsWith('length')&&r!=='continuity'&&r!=='domain'&&r!=='voice or structure'&&r!=='invalid review'))].join(', ')}.`:'')}],
        options:{num_ctx:4096,num_predict:650,temperature:.78,repeat_penalty:1.1,seed:id+200000+attempt*10000}})
    })
    if(!response.ok)throw Error(await response.text())
    const result=await response.json()
    if(result.done_reason==='length')continue
    let draft
    try{draft=JSON.parse(result.message.content)}catch{continue}
    const chapters=keys.map(key=>String(draft[key]||'').trim().replace(/\s+/g,' '))
    const error=issue(entry,chapters)
    if(error){reasons.push(error);continue}
    const count=chapters.join(' ').split(' ').length
    {
      const review=await fetch(process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat',{
        method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(180000),
        body:JSON.stringify({model,stream:false,think:false,format:{type:'object',required:['verdict'],properties:{verdict:{type:'string',enum:['pass','reject']}}},
          messages:[{role:'system',content:`Check a fictional animal memoir against its record. Allow new events, but reject contradictory biography, wrong species or anatomy, descriptions of the narrator's appearance or equipment, new supernatural abilities, financial claims, or third-person narration. Otherwise pass.`},
          {role:'user',content:JSON.stringify({record:entry,chapters})}],options:{temperature:0,num_ctx:4096,num_predict:32}})
      })
      if(!review.ok)throw Error(await review.text())
      const verdict=await review.json()
      try {
        if(JSON.parse(verdict.message.content).verdict!=='pass'){reasons.push('continuity');continue}
      } catch {reasons.push('invalid review');continue}
    }
    const record={tokenId:id,sourceHash,model,chapters,review:'model'}
    await writeFile(file+'.tmp',JSON.stringify(record,null,2)+'\n')
    await rename(file+'.tmp',file)
    chapters.forEach(c=>seen.add(c))
    console.log(`#${id}: ${count} words · ${((Date.now()-start)/1000).toFixed(1)}s`)
    accepted=true
    break
  }
  if(!accepted){console.warn(`Review #${id}: no draft passed (${reasons.join(', ')})`);failed++}
}
if(audit)console.log({checked,failed,uniqueChapters:seen.size,published:CANON.size-checked-failed})
if(failed)process.exitCode=1
