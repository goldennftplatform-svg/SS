import {test,expect} from '@playwright/test'

test('drag aims the marker and release carries the disc through a visible arc',async({page,isMobile})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('scuph-rider-v1',JSON.stringify({name:'Cedar Fox'}))
    localStorage.setItem('scuph-safari-save-v1',JSON.stringify({dialogueSeen:['intro','dispatch']}))
  })
  await page.goto('/')
  for(const name of [/start game/i,/choose companion/i,/view lucky, token 777/i,/play fetch with lucky/i]){
    await page.getByRole('button',{name}).click()
  }
  const disc=page.locator('.frisbee-disc')
  await disc.scrollIntoViewIfNeeded()
  const center=async locator=>{
    const box=await locator.boundingBox()
    return {x:box.x+box.width/2,y:box.y+box.height/2}
  }
  const start=await center(disc)
  const end=await center(page.locator('.catch-zone'))
  const cdp=isMobile?await page.context().newCDPSession(page):null
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
  if(isMobile){
    await touch('touchStart',start)
    await touch('touchMove',end)
  }else{
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    await page.mouse.move(end.x,end.y,{steps:5})
  }
  await expect(page.locator('.landing-preview')).toBeVisible()
  expect(Math.abs((await center(disc)).x-start.x)).toBeLessThan(2)
  await disc.evaluate(el=>{
    window.framesSeen=[]
    function sample(){
      const rect=el.getBoundingClientRect()
      window.framesSeen.push({x:rect.x+rect.width/2,y:rect.y+rect.height/2,bank:new DOMMatrix(getComputedStyle(el).transform).a})
      if(!document.querySelector('.throw-result'))requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  if(isMobile)await touch('touchEnd')
  else await page.mouse.up()
  await expect(page.locator('.throw-result')).toBeVisible()
  const frames=await page.evaluate(()=>window.framesSeen)
  const path=frames.map(f=>({...f,t:(f.x-start.x)/(end.x-start.x)}))
  for(const quarter of [0,.25,.5,.75]){
    expect(path.some(f=>f.t>=quarter&&f.t<quarter+.25)).toBe(true)
  }
  expect(path.some(f=>f.t>.35&&f.t<.7&&f.y<end.y-20)).toBe(true)
  expect(path.every(f=>f.bank>.9)).toBe(true)
  expect(path.some(f=>Math.hypot(f.x-end.x,f.y-end.y)<5)).toBe(true)
})
