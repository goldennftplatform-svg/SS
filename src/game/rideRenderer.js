// A cached painted backdrop plus a small, depth-sorted foreground. World units
// are independent of device pixels; the same contacts drive art and physics.
import { scenery, contactBurst } from './routeScenery.js'
import { resizePixelCanvas } from './pixelCanvas.js'

export function rideRenderer(canvas, {market,night, gaps, paws, fences, opening, length, lift, rider, hatLayers, speed=6, clearance=.7}) {
  const terrain=scenery(market), motion=window.matchMedia('(prefers-reduced-motion: reduce)')
  const g=canvas.getContext('2d',{alpha:false}), sky=document.createElement('canvas')
  const bg=sky.getContext('2d')
  const hat=hatLayers?.map(({shape,color,outline})=>({path:new Path2D(shape),color,outline}))
  let w=1,h=1
  function poly(c,ink,...v){c.fillStyle=ink;c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.closePath();c.fill()}
  function stroke(c,ink,width,...v){c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.stroke()}
  function oval(c,ink,x,y,rx,ry){c.fillStyle=ink;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
  const sAt=(p,w,h)=>Math.min(w,h)/220*(.08+.92*p)
  function pine(c,x,y,size,ink){
    c.save();c.translate(x,y);c.scale(size,size)
    poly(c,ink,-.04,0,.04,0,.04,-.16,.33,-.12,.16,-.37,.25,-.32,.11,-.6,.18,-.55,0,-1,-.15,-.56,-.1,-.59,-.24,-.34,-.16,-.38,-.32,-.15,-.04,-.17)
    c.restore()
  }
  function resize(){
    w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight)
    resizePixelCanvas(canvas,g,w,h)
    resizePixelCanvas(sky,bg,w,h)
    const bands=night?['#1d2146','#2b315e','#3c4071','#505384','#6b6589','#a07c9a']:['#2865a5','#387ab5','#4f93c9','#70aad0','#a3c6d5','#f7c4a0']
    bands.forEach((color,i)=>{
      bg.fillStyle=color;bg.fillRect(0,Math.floor(i*sky.height*.06)*h/sky.height,w,h)
    })
    if(night)for(let i=0;i<65;i++){bg.fillStyle=i%4?'#c4d4e04a':'#eee6ce95';bg.fillRect(((i*359)%997)/997*w,((i*71)%239)/239*h*.24,1,1)}
    oval(bg,night?'#e0eafa':'#ffe096',w*.77,h*.12,h*.033,h*.033)
    // Glaciated summit, broken rock faces, then two ridges of Douglas fir.
    bg.save();bg.scale(w,h)
    poly(bg,night?'#56627a':'#99a9a8',0,.33,.10,.26,.17,.28,.34,.18,.39,.20,.50,.105,.535,.097,.56,.123,.59,.119,.68,.21,.77,.22,.84,.18,1,.27,1,.43,0,.43)
    poly(bg,night?'#a5b8c5':'#e3ddd1',.397,.198,.50,.105,.535,.097,.56,.123,.59,.119,.646,.178,.584,.146,.595,.167,.552,.137,.541,.15,.511,.126,.486,.16,.469,.154)
    poly(bg,night?'#374962':'#788d93',.535,.099,.56,.123,.59,.119,.68,.21,.72,.25,.61,.199,.57,.159,.58,.181)
    bg.restore()
    for(let layer=0;layer<2;layer++){
      bg.fillStyle=(night?['#465769','#394e59']:['#859997','#708780'])[layer]
      bg.beginPath();bg.moveTo(0,h*.42)
      for(let i=0;i<=96;i++)bg.lineTo(w*i/96,h*(.31+.038*layer-.145*terrain.ridge(i/16,layer)))
      bg.lineTo(w,h*.42);bg.closePath();bg.fill()
    }
    for(let layer=0;layer<2;layer++){
      const ink=(night?['#334957','#203d41']:['#718780','#475f55'])[layer]
      for(let i=-2;i<=100;i++){
        const y=h*(.36+layer*.045-.064*terrain.ridge(i/14,layer+2))
        pine(bg,i*w/96,y,h*(.037+.044*terrain.hash(i,layer)),ink)
        bg.fillStyle=ink;bg.fillRect(i*w/96,y-2,w/96+1,h-y+3)
      }
    }
  }
  const props=[]
  for(let at=0;at<length+27;at+=3){
    const n=at/3
    const pick=terrain.hash(n,12)
    props.push({at:at+terrain.hash(n,10),side:terrain.hash(n,11)>.5?1:-1,kind:pick<.22?'cabin':pick<.4?'lamp':'pine'})
  }
  fences.forEach(f=>props.push({...f,kind:'fence'}))
  gaps.forEach((at,i)=>props.push({at,side:paws[i],kind:'gap'}))
  props.push({at:length,side:1,kind:'client'})
  props.sort((a,b)=>b.at-a.at)
  function critter(x,y,s,t,client){
    const bob=client?Math.abs(Math.sin(t*7)):Math.abs(Math.sin(t*4+x))*.4
    g.save();g.translate(x,y-bob*s);g.scale(s,s)
    poly(g,'#2b2230',-4,0,-4,-9,-2,-12,2,-12,4,-9,4,0)
    poly(g,'#f0d39a',-4,-8,-6,-13,-2,-10,2,-10,6,-13,4,-8)
    g.fillStyle='#2b2230';g.fillRect(-2,-8,1.5,1.5);g.fillRect(1,-8,1.5,1.5)
    if(client){g.fillStyle='#ffd35a';g.fillRect(-1,-6,2,2)}
    g.restore()
  }
  function cabin(x,y,s,client){
    g.save();g.translate(x,y);g.scale(s,s)
    const wall=night?'#7d7d9c':'#efd5a5'
    poly(g,'#46354d',-23,0,11,0,26,-5,26,-9,11,-5,-23,-5)
    poly(g,'#917486',9,-5,23,-9,23,-24,9,-21)
    g.fillStyle='#524158';g.fillRect(-19,-21,28,16)
    for(let j=0;j<4;j++){
      g.fillStyle=wall;g.fillRect(-19+j*8,-21,4,16)
      g.fillStyle='#a78c8d';g.fillRect(-16+j*8,-20,1,15)
    }
    poly(g,'#643b59',-24,-21,-5,-34,22,-33,27,-23,10,-19)
    poly(g,'#ca675e',-23,-23,-5,-35,12,-23)
    poly(g,'#f4ad7a',-23,-23,-5,-35,-5,-31,-17,-23)
    if(client){g.fillStyle='#e5c17d';g.fillRect(-29,-12,3,12);g.fillRect(-33,-13,10,5)}
    g.restore()
  }
  function paint(r){
    if(w!==canvas.clientWidth||h!==canvas.clientHeight)resize()
    g.setTransform(1,0,0,1,0,0);g.drawImage(sky,0,0)
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
    // Cloud bands drift at independent speeds above the static mountains.
    for(let i=0;i<6;i++){
      const unit=Math.max(2,Math.min(w,h)/100), span=w+32*unit
      const speed=motion.matches?0:1.4+i*.45
      const x=((span+ i*span/6-r.distance*speed)%span)-16*unit
      const top=h*(.065+terrain.hash(i,31)*.12)
      g.fillStyle=night?'#a1a6d158':'#e0def1'
      g.fillRect(x,top+unit*2,unit*22,unit*2);g.fillRect(x+unit*4,top,unit*7,unit*3)
      g.fillRect(x+unit*10,top+unit,unit*8,unit*2)
      g.fillStyle=night?'#8580ad55':'#a6b4d8'
      g.fillRect(x+unit*2,top+unit*4,unit*17,unit)
    }
    const horizon=h*.37, foot=h*.81
    const center=p=>w*(.5+.105*Math.sin(r.distance*.055+.6)*(1-p)**2)
    const y=p=>horizon+(foot-horizon)*p, road=p=>w*(.018+.415*p)
    const point=(p,k)=>center(p)+road(p)*k
    g.fillStyle=night?'#263c45':'#467755';g.fillRect(0,horizon,w,h-horizon)
    for(const [k,col] of [[1.12,night?'#987890':'#dfab70'],[1,night?'#39334e':'#926051'],[.966,night?'#51435d':'#b78365']]){
      g.fillStyle=col;g.beginPath();g.moveTo(point(0,-k),y(0))
      for(let i=1;i<=28;i++)g.lineTo(point(i/20,-k),y(i/20))
      for(let i=28;i>=0;i--)g.lineTo(point(i/20,k),y(i/20))
      g.closePath();g.fill()
    }
    // Project paving courses in world space so their spacing closes up
    // toward the horizon and their speed tracks the chariot exactly.
    for(let at=Math.floor((r.distance-6)/2)*2;at<r.distance+30;at+=2){
      const p=(1-(at-r.distance)/30)**2, back=p+.018*p
      poly(g,night?'#655375':'#c39574',point(p,-.963),y(p),point(p,.963),y(p),
        point(back,.963),y(back),point(back,-.963),y(back))
      const seam=(at%4===0?-.32:.32)
      stroke(g,night?'#44384f':'#a97458',Math.max(1,p*1.7),point(p,seam),y(p),point(p+.095*p,seam),y(p+.095*p))
    }
    for(let at=Math.floor(r.distance/3)*3;at<r.distance+30;at+=3){
      const p=(1-(at-r.distance)/30)**2
      stroke(g,night?'#b59e69':'#d1b079',Math.max(.7,p*w*.005),center(p),y(p),center(p+.028*p),y(p+.028*p))
    }
    // Small road imperfections and grass tufts are fixed to world positions.
    const first=Math.floor(r.distance*5)
    for(let i=first;i<first+150;i++){
      const p=(1-(i/5-r.distance)/30)**2, sign=i%2?1:-1
      const x=point(p,sign*(.13+(i*47%79)/100)), yy=y(p)
      g.fillStyle=i%3?'#d2d5cd18':'#19252237';g.fillRect(x,yy,Math.max(1,p*w*.009),Math.max(.55,p*1.5))
      const gx=point(p,sign*(1.15+(i*17%59)/37))
      stroke(g,night?'#72937726':'#b7bf8e60',Math.max(.5,p*1.4),gx,yy,gx+p*3,yy-p*4)
    }
    // Lane guide + jump-timing cue: makes the next move readable at phone size.
    // Purely visual; contacts and scoring stay in RouteGame.
    const nextGap=gaps.findIndex(at=>at>=r.distance)
    const nextFence=fences.findIndex(f=>f.at>=r.distance)
    const gapZ=nextGap>=0?gaps[nextGap]-r.distance:Infinity
    const fenceZ=nextFence>=0?fences[nextFence].at-r.distance:Infinity
    const fenceFirst=fenceZ<gapZ
    const cueZ=fenceFirst?fenceZ:gapZ
    if(cueZ<11){
      const p=(1-cueZ/30)**2, cy=y(p), cx=center(p), pulse=.65+.35*Math.sin(r.t*9)
      if(fenceFirst){
        const f=fences[nextFence]
        const laneAt=q=>cx+f.side*(opening+.16)*w*(.012+.248*q)
        g.save();g.globalAlpha=.35+.45*pulse
        for(let q=Math.max(.06,p);q<=.96;q+=.14){
          const q2=Math.min(.99,q+.07)
          stroke(g,'#84f000',Math.max(1.5,q*w*.008),laneAt(q),y(q),laneAt(q2),y(q2))
        }
        const ax=laneAt(Math.max(.08,p)), ay=y(Math.max(.08,p))-10*p
        poly(g,'#84f000',ax+f.side*8*p,ay,ax-f.side*5*p,ay-6*p,ax-f.side*5*p,ay+6*p)
        g.restore()
      } else {
        const lane=paws[nextGap], bx=cx+lane*w*(.012+.248*p), by=cy-19*sAt(p,w,h)
        g.save();g.globalAlpha=.5+.5*pulse
        oval(g,'#ffd35a55',bx,by,(7+4*pulse)*sAt(p,w,h),(7+4*pulse)*sAt(p,w,h))
        stroke(g,'#ffe68c',Math.max(1.5,2.4*sAt(p,w,h)),bx-6*sAt(p,w,h),by+9*sAt(p,w,h),bx,by+15*sAt(p,w,h),bx+6*sAt(p,w,h),by+9*sAt(p,w,h))
        g.restore()
        const eta=gapZ/speed
        if(eta>0 && lift(eta)>=clearance){
          g.save();g.globalAlpha=.5+.5*pulse
          stroke(g,'#ffe68c',Math.max(2,w*.008),cx-road(p)*.82,cy+2,cx+road(p)*.82,cy+2)
          g.restore()
        }
      }
    }
    for(const o of props){
      const z=o.at-r.distance;if(z<-.9||z>30)continue
      const t=1-z/30,p=t*t, cy=y(p),cx=center(p), rw=road(p), s=Math.min(w,h)/220*(.08+.92*p)
      const x=cx+rw*o.side*1.13
      if(o.kind==='pine'){pine(g,x,cy,74*s,night?'#152d2e':'#28483d');pine(g,x+6*s,cy+2*s,45*s,night?'#234039':'#35584a')}
      else if(o.kind==='lamp'){
        if(night){
          oval(g,'#f1ce8721',cx+rw*o.side*.82,cy,24*s,4*s)
          poly(g,'#ecd39c0b',x-o.side*9*s,cy-62*s,x-o.side*28*s,cy,x+o.side*8*s,cy)
        }
        stroke(g,'#524e42',2.1*s,x,cy,x,cy-61*s,x-o.side*9*s,cy-63*s)
        oval(g,'#ffe2a6',x-o.side*9*s,cy-62*s,3*s,1.5*s)
      }else if(o.kind==='cabin'||o.kind==='client'){
        cabin(x,cy,s*1.45,o.kind==='client')
        if(o.kind==='client'||terrain.hash(o.at,17)>.55)critter(x-o.side*32*s,cy,s*1.1,r.t,o.kind==='client')
      }
      else if(o.kind==='fence'){
        const left=cx-o.side*rw,end=cx+o.side*opening*w*(.012+.248*p), top=cy-12*s
        for(const px of [left,end])stroke(g,'#313638',2.4*s,px,cy,px,top-2*s)
        stroke(g,'#592f42',9*s,left,top,end,top)
        stroke(g,'#cc674f',6*s,left,top,end,top)
        for(let j=0;j<10;j++){const u=left+(end-left)*(j+.2)/10;stroke(g,'#ffe0a2',3*s,u,top+2*s,u+2*s,top-2*s)}
        const edge=cx+o.side*(opening+.14)*w*(.012+.248*p)
        stroke(g,'#49263a',5*s,end,cy,edge,cy)
        stroke(g,'#ffdf52',3*s,end,cy,edge,cy)
        const pass=cx+o.side*Math.max(.82,opening+.17)*w*(.012+.248*p)
        stroke(g,'#a5e7be',2*s,pass-4*s,cy+2*s,pass,cy-2*s,pass+4*s,cy+2*s)
      }else{
        poly(g,'#20292c',cx-rw,cy-2*s,cx+rw,cy-2*s,cx+rw,cy+3*s,cx-rw,cy+3*s)
        stroke(g,'#e9bf72',1.6*s,cx-rw,cy+3*s,cx+rw,cy+3*s)
        const bx=cx+o.side*w*(.012+.248*p),by=cy-19*s
        oval(g,'#bf924b',bx,by,5*s,6*s);oval(g,'#f7d99a',bx,by,3*s,4*s)
        oval(g,'#67502f',bx,by+s,1.6*s,1.2*s)
        for(let i=-1;i<=1;i++)oval(g,'#67502f',bx+i*1.35*s,by-(i===0?1.8:1)*s,.56*s,.75*s)
      }
    }
    // Finish gate bunting — the customer's gate becomes visible as you close in.
    const finZ=length-r.distance
    if(finZ>0&&finZ<26){
      const p=(1-finZ/30)**2, cy=y(p), cx=center(p), rw=road(p), s=sAt(p,w,h)
      stroke(g,'#46354d',2.4*s,cx-rw,cy,cx-rw,cy-54*s,cx+rw,cy-54*s,cx+rw,cy)
      for(let i=0;i<9;i++){
        const u=i/8, bx=cx-rw+2*rw*u, by=cy-54*s+Math.sin(u*Math.PI)*6*s
        poly(g,i%2?'#ffc53d':'#84f000',bx-4*s,by,bx+4*s,by,bx,by+9*s)
      }
    }
    // Pedals stay animated independently of the drawn rider.
    const j=lift(r.t-r.jump),rx=w*(.5+.26*r.x),scale=Math.min(w*.0028,h*.0025,1.8)
    const air=Math.min(1,j), boosting=r.t<r.assistUntil
    if(!motion.matches && (boosting || r.chain>=6)){
      for(let i=0;i<(boosting?8:4);i++){
        const side=i%2?1:-1, px=side*w*(.06+(i*37)%23)/100
        stroke(g,boosting?'#c5fff488':'#ffd35a55',Math.max(1,scale*(boosting?2:1)),px,h*(.22+(i*17)%48)/100,px+side*scale*6,h*(.22+(i*17)%48)/100+scale*14)
      }
    }
    const landAge=r.t-(r.landTime??-10)
    if(!motion.matches && landAge>=0 && landAge<.42){
      const a=1-landAge/.42
      for(const side of [-1,1])for(let i=0;i<3;i++){
        g.save();g.globalAlpha=a*.7
        oval(g,night?'#8c9ab0':'#ebd7b3',rx+side*(8+i*9+landAge*45)*scale,foot-scale*(3+i*4),scale*(3+landAge*14),scale*(2+landAge*5))
        g.restore()
      }
    }
    if(boosting && !motion.matches){
      for(const side of [-1,1]){
        for(let i=0;i<8;i++){
          const p=((r.distance*.11+i*.137)%1)
          const lane=side*(1.16+(i%3)*.38)
          stroke(g,'#c5fff499',1+2*p,point(p,lane),y(p),point(p+.13,lane),y(p+.13))
        }
        const x=rx+side*7*scale
        poly(g,'#35f9dfaa',x-3*scale,foot,x+3*scale,foot,x+side*9*scale,foot+scale*(26+6*Math.sin(r.t*30)))
      }
    }
    oval(g,'#24303380',rx,foot,18*scale,4*scale)
    g.save();g.translate(rx,foot-j*44*scale);g.scale(scale,scale)
    if(!motion.matches)g.rotate(r.lean*.14-air*.20)
    const pedal=Math.sin(r.t*11)*4
    oval(g,'#212b2d',0,-12,4,14);stroke(g,'#99aaa1',1,0,-23,0,0)
    stroke(g,'#d9ad68',2,-8,-26,0,-8,9,-28,-8,-26)
    stroke(g,'#384346',5,-6,-37,-10,-24+pedal,-5,-15+pedal)
    stroke(g,'#293739',5,6,-37,10,-24-pedal,6,-15-pedal)
    const flutter=motion.matches?0:Math.floor(r.t*12)%3
    poly(g,'#681936',-6,-43,-12-flutter,-29,-4,-31,3,-39)
    if(rider.complete && rider.naturalWidth){
      g.imageSmoothingEnabled=false
      g.drawImage(rider,-24,-80,48,48)
    }
    if(hat){
      g.save();g.translate(-12,-88)
      for(const {path,color,outline} of hat){
        if(outline){g.strokeStyle=outline;g.lineWidth=2;g.stroke(path)}
        g.fillStyle=color;g.fill(path)
      }
      g.restore()
    }
    for(const a of [-1,1]){poly(g,'#33574e',a*4,-23,a*14,-22,a*13,-9,a*5,-8);stroke(g,'#d3af75',1.6,a*5,-20,a*13,-19)}
    g.fillStyle='#182d31';g.fillRect(-4,-32,8,12);g.fillStyle=r.t<r.assistUntil?'#a9fff1':'#83cbb1';g.fillRect(-2,-30,4,2+r.cells*2)
    oval(g,'#f39c77',0,-24,2.3,1.3);g.restore()
    if(!motion.matches)contactBurst(g,r.fx,r.t,w,h)
    if(r.hitUntil>r.t){g.strokeStyle='#eb8459';g.lineWidth=5;g.strokeRect(2,2,w-4,h-4)}
  }
  resize()
  return paint
}
