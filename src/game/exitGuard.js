// Install only after a deliberate Start. Keep the address (including share links)
// unchanged, and leave the previous site reachable with a second Back.
export function guardExit() {
  const prior = history.state?.safariBack
  const standalone = prior?.standalone ?? (history.length === 1)
  const mark = step => ({...history.state,safariBack:{step,standalone}})
  const push = () => history.pushState(mark('play'),'')
  try {
    if (prior?.step !== 'play') {
      history.replaceState(mark('base'),'')
      push()
    }
  } catch { return } // Some embedded browsers disallow session history changes.

  const toast = document.createElement('div')
  toast.className = 'exit-notice'
  toast.setAttribute('role','status')
  toast.hidden = true
  const stay = document.createElement('button')
  stay.textContent = 'Keep playing'
  toast.append('Press Back again to exit. ',stay)
  document.body.append(toast)
  let timer
  const reset = () => {
    clearTimeout(timer)
    toast.hidden = true
    if (history.state?.safariBack?.step === 'base') push()
  }
  stay.onclick = reset
  window.addEventListener('popstate',event=>{
    const step = event.state?.safariBack?.step
    if (step !== 'base') {
      clearTimeout(timer)
      toast.hidden = true
      return
    }
    if (standalone && !toast.hidden) {
      // A new tab has no previous site. Leave the running session for the title.
      clearTimeout(timer)
      location.reload()
      return
    }
    if (standalone) push()
    toast.hidden = false
    timer = setTimeout(reset,3000)
  })
  window.addEventListener('pageshow',event=>{if(event.persisted)reset()})
}
