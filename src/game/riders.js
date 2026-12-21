const KEY='scuph-rider-v1', AUTH='scuph-rider-session-v1'
export const modes={route:'eBike route',urgent:'Rush cleanup',yard:'Yard refresh',mower:'Mower Maze',walk:'Pack Walk',fetch:'Fetch Relay'}
export const BUSINESS_BOARD = 'business'
export const leaderboardModes = { [BUSINESS_BOARD]:'Business Profit', ...modes }
export const validName=n=>typeof n==='string' && /^[A-Za-z0-9][A-Za-z0-9 _-]{1,15}$/.test(n)
export function profile(){
  try {
    const saved=JSON.parse(localStorage.getItem(KEY))
    return {name:validName(saved?.name)?saved.name:'',best:saved?.best??{}}
  } catch {return {name:'',best:{}}}
}
export function riderBests(records, best=profile().best){
  const scores={}
  for(const [mode,points] of Object.entries(best))if(Object.hasOwn(modes,mode)&&Number.isSafeInteger(points)&&points>=0)scores[mode]=points
  for(const [record,points] of Object.entries(records??{})){
    const mode=record.split(':')[1]
    if(Object.hasOwn(modes,mode)&&Number.isSafeInteger(points)&&points>=0)scores[mode]=Math.max(scores[mode]??0,points)
  }
  return scores
}
export function saveName(name,records){
  if(!validName(name))throw Error('Use 2–16 letters, numbers, spaces, dashes or underscores.')
  const next={name,best:riderBests(records)}
  localStorage.setItem(KEY,JSON.stringify(next))
  window.dispatchEvent(new Event('safari-house'))
  return next
}
export function recordScore(mode,points){
  if(!Object.hasOwn(modes,mode)||!Number.isSafeInteger(points)||points<0)return
  const p=profile()
  if(p.best[mode]>=points)return
  localStorage.setItem(KEY,JSON.stringify({...p,best:{...p.best,[mode]:points}}))
}
const url=import.meta.env.VITE_RANKS_URL,key=import.meta.env.VITE_RANKS_KEY
export const onlineRanks=Boolean(url && key)
export async function ranksRequest(path,token,body){
  const response=await fetch(url.replace(/\/$/,'')+path,{method:body?'POST':'GET',headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(9000)})
  if(!response.ok)throw Error('Shared board unavailable. Your browser score is saved.')
  const text=await response.text();return text?JSON.parse(text):null
}
const api = ranksRequest
async function session(){
  let s
  try{s=JSON.parse(localStorage.getItem(AUTH)||'null')}catch{s=null}
  if(s?.expires_at>Date.now()/1000+60)return s
  const next=s?await api('/auth/v1/token?grant_type=refresh_token',null,{refresh_token:s.refresh_token}):await api('/auth/v1/signup',null,{data:{}})
  if(!next.access_token)throw Error('Anonymous rider sign-in is not enabled.')
  localStorage.setItem(AUTH,JSON.stringify(next));return next
}
let posting=Promise.resolve()
export async function syncBoard(mode,records,profit){
  if(!onlineRanks||!Object.hasOwn(leaderboardModes,mode))return []
  const post=posting.then(async()=>{
    const p=profile()
    if(!p.name)return
    const s=await session()
    // Read the latest nickname when the queued write begins, so a rename
    // cannot be overwritten by an older sync completing out of order.
    if(mode===BUSINESS_BOARD){
      if(isBusinessScore(profit))await api('/rest/v1/rpc/post_rider_best',s.access_token,{m:mode,n:p.name,v:profit})
    }else{
      for(const [m,v] of Object.entries(riderBests(records,p.best)))await api('/rest/v1/rpc/post_rider_best',s.access_token,{m,n:p.name,v})
    }
    return s.access_token
  })
  posting=post.catch(()=>{})
  const token=await post
  return api(`/rest/v1/rider_scores?select=nickname,points&mode=eq.${mode}&order=points.desc,nickname.asc&limit=20`,token)
}
const isBusinessScore = points => Number.isInteger(points) && points >= -2147483648 && points <= 2147483647

export function challenge(){
  const q=new URLSearchParams(location.hash.slice(1)),name=q.get('rider'),mode=q.get('mode'),raw=q.get('pts')
  const points=Number(raw)
  const validPoints=mode===BUSINESS_BOARD
    ? /^-?\d{1,10}$/.test(raw)&&isBusinessScore(points)
    : Object.hasOwn(modes,mode)&&/^\d{1,4}$/.test(raw)&&points<=1425
  return validName(name)&&validPoints?{nickname:name,mode,points}:null
}
export function challengeURL(mode,points){
  const p=profile(),u=new URL(location.href)
  u.hash=new URLSearchParams({rider:p.name,mode,pts:points}).toString();return u.href
}
