import { onlineRanks, ranksRequest } from './riders.js'

const ACCOUNT_KEY = 'scuph-empire-account-v1'
let refresh

export function empireAccount() {
  try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? 'null') }
  catch { return null }
}

function store(account) {
  localStorage.setItem(ACCOUNT_KEY,JSON.stringify(account))
  window.dispatchEvent(new Event('safari-account'))
  return account
}

async function token() {
  const account=empireAccount()
  if(!account?.refresh_token) throw new Error('Sign in to your Empire profile first.')
  if(account.expires_at>Date.now()/1000+60) return account.access_token
  refresh ??= ranksRequest('/auth/v1/token?grant_type=refresh_token',null,{refresh_token:account.refresh_token})
    .then(next=>{
      if(empireAccount()?.refresh_token!==account.refresh_token) throw new Error('Account changed. Sign in again.')
      return store(next).access_token
    }).finally(()=>{ refresh=null })
  return refresh
}

export async function empireSignIn(email,password,signup) {
  const response=await ranksRequest(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',null,{email,password})
  if(response.access_token)store(response)
  return Boolean(response.access_token)
}

export function empireSignOut() {
  localStorage.removeItem(ACCOUNT_KEY)
  window.dispatchEvent(new Event('safari-account'))
}
export async function empireProfile(args={}) {
  return ranksRequest('/rest/v1/rpc/empire_profile',await token(),args)
}
export async function submitDaily(day,moves) {
  if(!onlineRanks||!empireAccount())return null
  return ranksRequest('/rest/v1/rpc/empire_submit',await token(),{p_day:day,p_moves:moves})
}
export function empireRankings(metric,town) {
  return ranksRequest('/rest/v1/rpc/empire_rankings',null,{p_metric:metric,p_town:town})
}
