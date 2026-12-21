import { SUPPLY } from '../data/petCollection.js'

export function sharedCompanion(search=location.search) {
  const ids=new URLSearchParams(search).getAll('companion')
  if(ids.length!==1 || !/^\d{1,4}$/.test(ids[0])) return null
  const id=Number(ids[0])
  return id>=1 && id<=SUPPLY ? id : null
}

// Step through every ID once per cycle. The stride is coprime to 2,222.
export const trailGuest = (now=Date.now()) => 1 + ((Math.floor(now/86400000)*997 % SUPPLY + SUPPLY) % SUPPLY)

export function companionLink(id) {
  const url=new URL(document.querySelector('link[rel=canonical]').href)
  url.searchParams.set('companion',id)
  return url.href
}

async function image(src) {
  const img=new Image()
  img.src=src
  await img.decode()
  return img
}

// Draw only public in-game art and canon. Never capture the journal, player
// profile, current URL, wallet, or the rest of the page.
export async function companionCard(pet, motto, portrait) {
  const svg=portrait.cloneNode(true)
  svg.setAttribute('width','400')
  svg.setAttribute('height','400')
  svg.querySelector('style')?.remove()
  const [scene,hero,crest]=await Promise.all([
    image('./assets/brand/olympus-dusk-wide.png'),
    image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))),
    image('./assets/brand/olympus-crest.svg'),
    document.fonts.load('36px "Press Start 2P"'),
    document.fonts.load('900 34px Nunito'),
    document.fonts.load('42px VT323'),
  ])
  const canvas=document.createElement('canvas')
  canvas.width=1200
  canvas.height=630
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  const text=(label,font,color,x,y,width)=>{
    ctx.font=font
    ctx.fillStyle=color
    ctx.fillText(label,x,y,width)
  }
  ctx.drawImage(scene,0,-22,1200,675)
  fill('#130d28',46,78,440,450)
  fill('#ffdc89',50,70,432,432)
  fill('#34244b',56,76,420,420)
  ctx.drawImage(hero,66,86,400,400)
  fill('#130d28ed',492,70,658,432)
  ctx.drawImage(crest,536,102,280,112)
  text('#'+String(pet.id).padStart(4,'0'),'48px VT323','#9bf1ca',972,164,150)
  text(pet.name,'40px "Press Start 2P"','#ffdb86',540,293,565)
  text(`${pet.species.name}  /  ${pet.breed.name}  /  ${pet.tier.name}`,'38px VT323','#f2c5f3',540,347,565)
  ctx.font='900 30px Nunito'
  const lines=['']
  for(const word of `“${motto}”`.split(' ')){
    const line=(lines.at(-1)+' '+word).trim()
    if(ctx.measureText(line).width>555 && lines.length<2)lines.push(word)
    else lines[lines.length-1]=line
  }
  lines.forEach((line,i)=>text(line,'900 30px Nunito','#fff5d9',540,414+i*40,565))
  fill('#100d27ed',0,536,1200,94)
  text('EVERPAK','26px "Press Start 2P"','#ffda78',54,596,230)
  text('EP-0001  /  FIELD LOG','36px VT323','#e4d4ff',310,594,460)
  text('SS.AISP.LIVE','42px VT323','#9bf1ca',928,594,220)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob ? resolve(blob) : reject(Error('PNG unavailable')),'image/png'))
}
