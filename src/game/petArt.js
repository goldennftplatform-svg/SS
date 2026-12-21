// Both the square portraits and the little park sprites use the same face,
// palette and wardrobe. No draw consumes randomness from the collection.
export const GRID = 40
const ink = '#1b1529', white = '#fff9df', gold = '#ffcb38', bronze = '#b56026'
const fabrics = [
  ['#df3049','#811e47','#ff7d68'], ['#297bdb','#283581','#72e4fc'],
  ['#8348cb','#46287e','#c99bfd'], ['#1caa91','#136163','#79f5bb'],
  ['#383854','#1a1831','#77799a'], ['#f8862f','#af3d3a','#ffe073'],
  ['#f45d9c','#932f67','#ffb8d5'], ['#f5ebd2','#a1a0bf','#ffffff'],
]
const skies = {
  meadow:['#83dfa6','#a4e978','#7be5ca'], temple:['#98baff','#b6a6ff','#89dafa'],
  sunset:['#ff94aa','#ffac73','#ff8b80'], night:['#8384e0','#9871ce','#6380ce'],
  gold:['#ffd05a','#ffbd58','#ffe582'], pond:['#62dbdc','#75c5ff','#7ce6be'],
  aura:['#dc91fb','#ffa4dc','#ac9aff'],
}
export const portraitSky = pet => skies[pet.background.id][pet.id % 3]
export const portraitTimings = pet => [1480+(pet.id%7)*110, 160, 130, 310]

export function petMotion(pet) {
  const seed = pet.id * 7919 + pet.breed.id.length * 131
  return {
    '--pet-breathe': `${2.4 + (seed % 19) / 10}s`,
    '--pet-idle': `${1.35 + (seed % 17) / 10}s`,
    '--pet-life': `${1.4 + (seed % 9) / 5}s`,
    '--pet-accent': `${0.75 + (seed % 8) / 10}`,
    '--pet-phase': `${-((seed % 23) / 10)}s`,
    '--pet-lift': `${-(0.35 + (seed % 8) / 20)}px`,
    '--pet-squash': `${1 + (0.006 + (seed % 8) / 1000)}`,
  }
}

// Independent, stable visual variations. The original collectible's traits,
// odds, name, rarity and canon stay exactly as rolled.
export function wardrobe(pet) {
  const seed = Math.imul(pet.id, 0x6c8e9cf5) >>> 0
  const accessory = pet.accessory.id
  const hat = ['crown','leaf','halo'].includes(accessory) ? accessory
    : pet.id === 1 ? 'crest' : pet.id === 2 ? 'phones' : pet.id === 3 ? 'cap'
    : pet.id === 777 || pet.breed.id === 'phoenix' ? 'bare'
    : ['cap','knit','crest','bucket','bare','phones','bare','wing','cap','knit','bare','band'][seed % 12]
  const glasses = accessory === 'goggles' ? 'goggles' : pet.id === 1 ? 'shades'
    : pet.id <= 4 || pet.eyes.second || pet.id === 2222 ? 'bare'
    : ['bare','bare','round','shades','bare','stereo','visor','bare','round','bare'][(seed >>> 12) % 10]
  return { hat, glasses, cloth: fabrics[pet.id === 1 ? 0 : (seed >>> 23) % fabrics.length] }
}

export function petPixels(pet, frame = 0, portrait = false) {
  const cells = Array.from({ length: GRID }, () => Array(GRID).fill(null))
  const { base, light, cream, shadow } = pet.coat.colors
  const { hat, glasses, cloth:[cloth, fold, sheen] } = wardrobe(pet)
  const { id:breed, ears, markings, build } = pet.breed
  const species = pet.species.id
  const cat = species === 'cat' || breed === 'phoenix'
  const bird = species === 'parrot', gills = species === 'axolotl'
  const floppy = ears === 'floppy' || breed === 'lop'
  const pink = '#fa8891', blue = '#6adfff'
  const set = (x,y,c) => { if (cells[y] && x >= 0 && x < GRID) cells[y][x] = c }
  const rect = (x,y,w,h,c) => {
    for(let i=y; i<y+h; i++) for(let j=x; j<x+w; j++) set(j,i,c)
  }
  const box = (x,y,w,h,c) => {
    rect(x+1,y,w-2,h,c)
    rect(x,y+1,w,h-2,c)
  }
  // Stamps are drawn at native resolution, including mirrored ears and wings.
  const palette = { '#':ink, b:base, l:light, c:cream, s:shadow, p:pink, w:white,
    g:gold, d:bronze, r:cloth, f:fold, h:sheen }
  const stamp = (x,y,rows,flip=false) => rows.forEach((row,i)=>{
    for(let j=0;j<row.length;j++) if(palette[row[j]]) set(x+(flip?-j:j), y+i, palette[row[j]])
  })
  const pair = (x,y,rows) => { stamp(x,y,rows);stamp(40-x,y,rows,true) }
  const shine = (x,y,c=white) => {rect(x-1,y,3,1,c);rect(x,y-1,1,3,c)}
  const bounce = frame % 4 === 1 ? 1 : 0
  const acc = pet.accessory.id
  if(portrait){
    // Tiny location cues leave an uninterrupted field of color around the face.
    const sky = pet.background.id
    if(sky==='night'||sky==='pond')stamp(3,3,['.www','www','ww','ww','www..w','.wwww'])
    if(sky==='gold'||sky==='sunset')box(29,2,8,8,'#ffec9b')
    if(sky==='temple')pair(0,27,['.wwwww','..ccc','..wc.','..wc.','..wc.','..wc.','..wc.','..wc.','..wc.','..wc.','..wc.','..wc.','.wwwww'])
    if(sky==='meadow')pair(0,36,['..w','w.w.','www.w','wwwww'])
    if(sky==='pond')pair(0,34,['wwww..','...www','ww....'])
    if(sky==='aura'||sky==='gold'){shine(4,14);shine(36,28);shine(32,4)}
    set(36,10,white);set(5,26,white)
  }

  // Shoulders, cloak and ruff. Field sprites have smaller bodies, tails and feet.
  if(!portrait){
    if(pet.breed.tail!=='stub'){
      const tailY = 24 + bounce
      box(27,tailY+6,9,6,ink);box(32,tailY,6,10,ink)
      box(28,tailY+7,7,4,shadow);rect(33,tailY+2,4,6,base)
      rect(33,tailY+1,4,3,cream)
      if(pet.breed.tail==='ringed')rect(33,tailY+5,4,2,ink)
    }
    box(10,23,21,15,ink);box(11,24,19,13,base);box(15,28,11,9,cream)
    for(const x of [11,22]){
      const y=35+(x===11?bounce:-bounce)
      box(x,y,8,5,ink);box(x+1,y,6,4,cream);rect(x+3,y+2,1,2,shadow)
    }
  } else {
    for(let i=0;i<13;i++){
      const w = Math.min(15,8+i)
      rect(20-w,27+i,2*w+1,1,ink)
      rect(21-w,27+i,2*w-1,1,i<6?fold:cloth)
      rect(22-w,27+i,2,1,sheen);rect(16+w,27+i,4,1,fold)
      rect(12+Math.floor(i/2),27+i,17-i,1,cream)
    }
    pair(9,36,['.g','gg','gd','d'])
  }
  const band = pet.collar.color
  if(band){
    box(10,28,21,5,ink);rect(11,29,19,3,band)
    for(const x of [13,16,24,27])set(x,31,white)
    box(18,31,5,5,ink);box(19,32,3,3,gold);set(20,32,white)
  }
  if(acc==='scarf'||acc==='bandana'){
    const color = acc==='scarf'?'#ff9e2e':'#f23d46'
    const shade = acc==='scarf'?'#bd4e24':'#9a1943'
    box(9,30,23,5,ink);box(10,30,21,4,color);rect(12,33,17,1,shade)
    if(acc==='scarf'){
      box(23,31,6,9,ink);rect(24,32,4,7,color);rect(24,36,4,1,white);rect(24,38,4,1,white)
    }else for(let i=0;i<6;i++){
      rect(13+i,33+i,15-i*2,1,ink);rect(14+i,33+i,13-i*2,1,i===4?shade:color)
    }
    shine(20,34,white)
  } else if(acc==='star'){
    pair(11,30,['gg','..gg','....gg','......gg'])
    stamp(16,31,['....#','...#g#','...#w#','###gwg###','.#gwggg#','..#ggd#','..#gdg#','.#gd#dg#','.##...##'])
  } else if(!band) {
    pair(11,31,['gg','..gg','....gg','......gg']);box(18,34,5,4,bronze);box(19,34,3,3,gold)
  }

  // Distinct ear silhouettes: folded hounds, pricked cats, long rabbits,
  // feathery gills and rounded ears each cut a different outline.
  if(ears==='long'&&!floppy){
    pair(7,1+bounce,['..###','.#llb#','#lclbb#','#lppsb#','#lppps#','#lppps#','#lppps#','#bppps#','#bppps#','#bsssb#','#bbbbbb#','#bbbbbbb#','.#bbbbbb#','..#bbbbb#'])
  } else if(ears==='round'){
    for(const x of [3,28]){box(x,7+bounce,10,10,ink);box(x+1,8+bounce,8,8,light);box(x+2,9+bounce,6,6,shadow)}
  } else if(gills){
    pair(0,10+bounce,['...##','..#ll#','..#lpp#','...#ppp#','....#ppp#','.##..#ppp#','#ll##pppp#','#pppppppp#','.###ppppp#','....#pppp#','..##pppp#','.#lpppp#','.#ppp##','..###'])
  } else if(bird){
    stamp(16,2,['....##...##','...#gl###l#','...#gllbl#','.###gglbl#','#ggggllb#','.#gggglb#','..#ggggbb#','...#gggbb#'])
  } else if(!floppy){
    const wide = ears==='huge'||breed==='sphynx'||breed==='corgi'
    const x = wide ? 3 : cat ? 6 : 7
    pair(x, (wide?2:cat?5:4)+bounce, [
      '.##','.#l##','.#lll#','#llbbl#','#lssbbl#','#lsppsb#','#lspppsb#','#bspppsbb#',
      '#bspppsbbb#','#bsssssbbbb#','#bbbbbbbbbbb#','.#bbbbbbbbbb#','..#bbbbbbbbb#','...#bbbbbbbb#',
    ])
    if(breed==='maine-coon')pair(5,2,['#','##','.#l#','.#ll#'])
  }
  const width = (build==='round'||gills||cat) ? 14 : build==='long'?11:13
  // Each row is inked once to keep a solid, stepped contour at icon size.
  const profile=[6,9,10,11,12,12,13,13,13,13,13,13,13,13,13,13,13,12,12,11,10,8,6]
  profile.forEach((span,i)=>{
    const y=9+i, w=span+width-13, edge=20-w
    rect(edge,y,2*w+1,1,ink)
    if(i===0||i===22)return
    rect(edge+1,y,2*w-1,1,base)
    rect(edge+1,y,2,1,light);rect(18+w,y,2,1,shadow)
    if(i===1)rect(edge+1,y,2*w-1,1,light)
    if(i>16)rect(edge+2,y,2*w-3,1,cream)
    if(i===21)rect(edge+1,y,2*w-1,1,shadow)
  })
  if(floppy){
    pair(breed==='pug'?6:4,11+bounce,[
      '...#####','..#lllbb#','.#llbbbb#','.#lbbbbb#','#lbbbbs#','#lbbbbs#','#lbbbbs#','#bbbbs#','#bbbbs#','#bbbbs#','#bbbbs#','#bbbss#','.#bss#','..###',
    ].slice(0,breed==='pug'?9:14))
    if(breed==='pug')pair(6,19+bounce,['#bsss#','.####'])
    if(breed==='poodle')for(const x of [3,30]){box(x,17,8,9,ink);box(x+1,18,6,7,light);box(x+2,19,5,6,base)}
  }
  if(cat||species==='fox')pair(4,21,['.##..b','.#lbbb','..#lbb','.#llcc','#llccc','.##ccc','...##c','.....#'])
  if(markings==='mask'){
    pair(9,14,['....ssss','..sssssss','.sssssssss','ssssssssss','ssssssssss','ssssssssss','.ssssssss','...ssss'])
    rect(19,13,3,9,cream)
  }else if(markings==='stripe'){
    for(const x of [15,19,23])rect(x,11,2,x===19?6:4,shadow)
    pair(7,21,['sss','.s','ssss'])
  }else if(markings==='spots'){
    for(const [x,y] of [[14,12],[23,14],[10,21],[28,22],[24,10],[12,26]])box(x,y,3,3,shadow)
  }else if(markings==='patches'){
    box(10,12,8,10,shadow);box(24,19,7,7,light);box(13,13,5,3,light)
  }else if(breed==='corgi'||breed==='shiba'||breed==='golden-hound'){
    stamp(17,12,['...cc','...cc','...cc','..lcc','..lcc','..lcc','..ccc','..cccc','..cccc','..cccc'])
    pair(12,15,['.ccc','ccc'])
  }
  // Bright eyes, brows and a tiny muzzle offset towards the right.
  const smile = pet.id%5
  for(const [x,color] of [[12,pet.eyes.color],[24,pet.eyes.second??pet.eyes.color]]){
    const y=18
    box(x,y,6,6,ink);rect(x+1,y+1,4,4,color)
    rect(x+2,y+1,cat?2:3,3,ink);rect(x+1,y+1,2,2,white);set(x+4,y+4,white)
    if((smile===2||species==='capybara')&&!pet.eyes.second){rect(x,y,6,2,base);rect(x,y+2,6,1,ink)}
    else if(smile===3){rect(x,y-2,5,1,ink);set(x+(x<20?5:0),y-1,ink)}
    else if(cat){rect(x,y,6,1,ink);set(x+(x<20?-1:6),y-1,ink)}
    else rect(x+1,y-2,3,1,cream)
    rect(x+(x<20?-1:3),y+6,3,1,pink)
  }
  if(bird){
    pair(8,23,['.rrr','rrrr','.rrr'])
    stamp(17,22,['..#####','.#wwggg#','#ggggggg#','###ddggg#','..#ddgg#','...#dg#','....##'])
  }
  else if(gills)stamp(16,24,['#.......#','.#######'])
  else if(species==='capybara'){
    box(13,22,15,7,shadow)
    stamp(15,23,['.##.....##.','...........','.....#.....','..#######..'])
  }
  else {
    const snout = cat || species==='rabbit' ? 4 : 6
    box(21-snout,22,snout*2,6,breed==='pug'?shadow:cream)
    const nose = cat||species==='rabbit' ? pink : ink
    rect(19,23,4,2,nose);rect(20,25,2,1,ink);set(19,23,nose===ink?'#927987':white)
    if(smile===0 || species==='capybara')rect(18,26,6,1,ink)
    else stamp(17,25,['#..##..#','.##..##'])
    if(species==='rabbit')stamp(19,27,['w#w','w#w'])
    if((species==='dog'||species==='fox')&&(smile===1||smile===4))stamp(19,26,['####','#pp#','#pp#','.##'])
    if(cat||species==='otter')pair(4,24,['######','....','..#####'])
    if(species==='otter')pair(15,24,['s.s','.s.'])
  }
  // Frames and reflections, including true two-tone lenses on odd-eyed pets.
  if(glasses!=='bare'){
    rect(8,18,25,2,ink)
    for(const [x,iris] of [[10,pet.eyes.color],[22,pet.eyes.second??pet.eyes.color]]){
      if(glasses==='round'||glasses==='goggles'){
        box(x+1,16,8,9,ink);box(x,17,10,7,ink)
        box(x+1,17,8,7,glasses==='goggles'?blue:gold)
        box(x+2,18,6,5,ink);rect(x+3,19,4,3,iris);rect(x+4,19,2,2,ink)
        rect(x+2,18,2,2,white);set(x+7,21,white)
      } else {
        const stereo=glasses==='stereo', visor=glasses==='visor'
        rect(x,17,10,5,ink);rect(x+1,22,8,1,ink);rect(x+2,23,6,1,ink)
        rect(x+1,18,8,4,stereo?(x===10?'#fc3d70':blue):visor?fold:'#302953')
        rect(x+2,21,6,1,visor?sheen:'#6b61be')
        stamp(x+2,18,['.ww.w','ww.w','w'])
        rect(x+6,20,2,2,iris)
        if(visor){rect(9,17,24,1,sheen);rect(19,18,4,4,fold);rect(19,21,4,1,sheen)}
      }
    }
  }
  if(hat==='cap'||hat==='knit'||hat==='bucket'||hat==='wing'){
    const knit=hat==='knit', bucket=hat==='bucket'
    for(let i=0;i<10;i++){
      const w=bucket?9+Math.floor(i/3):[5,8,10,11,11,12,12,12,12,12][i]
      rect(20-w,4+i,2*w+1,1,ink)
      if(i){rect(21-w,4+i,2*w-1,1,cloth);rect(21-w,4+i,3,1,sheen);rect(17+w,4+i,3,1,fold)}
    }
    if(knit){
      for(let i=12;i<31;i+=3)rect(i,7,1,5,fold)
      box(6,11,29,5,ink);rect(7,12,27,3,fold);rect(7,12,27,1,sheen)
      rect(24,12,5,3,white);rect(25,13,3,1,cloth)
    }else{
      box(bucket?4:14,12,bucket?33:24,4,ink);rect(bucket?5:15,13,bucket?31:22,2,fold)
      rect(bucket?6:17,13,bucket?29:19,1,sheen)
      stamp(20,6,['.ggg.','gw..g','.ggg.','...wg','gggg.'])
    }
    if(hat==='wing')pair(2,6,['####','#www###','.#cwwww#','..#cccw#','..#wwwc#','...###g#'])
  }else if(hat==='crest'){
    stamp(12,1,['.....########','...##hhrrrrrr##','..#hrrrrrrrrrrf#','.#hrrffffffffff#','#hrrff#########','#rrf##ggggggg#','#ff#ggwwgggggg#','###gwgggggggdd#'])
    box(9,8,23,7,ink);box(10,9,21,5,gold);rect(12,9,12,1,white);rect(11,12,19,2,bronze)
    pair(9,13,['#gggggggggggg','#gd##########','#gd#','#gd#','###'])
    stamp(18,11,['.###','#grg#','#grg#','.#g#','..#'])
  }else if(hat==='phones'){
    rect(12,5,17,4,ink);rect(13,6,15,2,fold);rect(14,6,12,1,sheen)
    pair(6,6,['....###','...#hh#','..#hr#','.#hr#','.#rf#','#hr#','#rf#','#rf#','#rf#'])
    pair(4,14,['..####','.#hrrf#','#hrrrf#','#hrrrf#','#rggrf#','#rggrf#','#rrrff#','.#rff#','..###'])
  }else if(hat==='band'){
    box(7,11,27,5,ink);rect(8,12,25,3,cloth);rect(10,12,20,1,sheen);shine(22,13,gold)
  }else if(hat==='crown'){
    stamp(11,2,['.........#','........#g#','#...#...#w#...#...#','#g.#g#.#ggg#.#g#..#','#g##gg##ggg##gg##g#','#gwggggggwgggggggg#','.#ggggggggggggggd#','.#ddddddddddddddd#','.#gwgggggwggggggg#','.#gggrgggrgggrggd#','.#ggggggggggggggd#','..###############'])
  }else if(hat==='halo'){
    box(10,2,21,5,bronze);rect(11,3,19,3,gold);rect(13,3,15,1,white)
    rect(13,4,15,1,portrait?portraitSky(pet):null);shine(12,3)
  }
  if(hat==='leaf'||pet.id===2222){
    for(let i=0;i<5;i++)for(const x of [8+i*2,29-i*2]){
      box(x,5+i,4,5,'#2e543c');rect(x+1,6+i,2,3,'#86cd42');set(x+1,6+i,'#e6ff7c')
    }
    shine(20,12,gold)
  }
  if(acc==='flower'){
    for(const [x,y] of [[6,9],[3,12],[9,12],[6,15]]){box(x,y,5,5,ink);box(x+1,y+1,3,3,'#ff76ad')}
    box(6,12,5,5,gold);rect(7,13,2,2,white)
  }
  // Keep the rolled collar visible even with a scarf or a bandana.
  if(band){
    for(const x of [11,24]){
      rect(x,31,6,2,band);rect(x+1,31,2,1,white)
    }
  }
  if(bird)stamp(14,frame===1?0:1,['.....#..#','..#.#g##g#','.#g#gwgg#','#ggwggg#','.ggggg#'])
  if(breed==='phoenix')stamp(14,frame===1?0:1,['.....g','.....gg','..g..gg...g','..gg.gwg.gg','g.gggwwgggg','ggggwwwwgggg','dggwwwwwwggd','ddggggggggdd','.dddddddddd'])
  if(breed==='cerberus')pair(0,25,['.#....#','##.##.##','#ssbbss#','#sgssgs#','#ss##ss#','.#sccs#','..####'])
  if(pet.id===777){shine(5,6);shine(14,6,gold);shine(31,8);shine(35,30);shine(6,29,gold)}
  if(frame){
    if(frame===2 && glasses==='bare'){
      for(const x of [12,24]){
        rect(x,18,6,6,markings==='mask'?shadow:base)
        rect(x,21,6,1,ink);set(x,20,ink);set(x+5,20,ink)
      }
    }else if(glasses!=='bare'){
      for(const x of [10,22])for(let y=0;y<4;y++)set(x+frame*2+1-y,18+y,white)
    }
    shine(frame===3?35:4,frame===3?8:6,frame===2?gold:white)
    if(frame===2)shine(35,29)
    if(pet.tier.id==='legendary'||pet.tier.id==='mythic'){
      shine(4,32-frame*3,gold)
      shine(36,21-frame*3)
    }
    // A one-pixel nod, with the bottom edge anchored to the card.
    if(portrait && (frame===1 || frame===2)){
      for(let y=30;y>0;y--)cells[y]=cells[y-1].slice()
    }
  }
  return cells
}

export function pixelRuns(cells) {
  const runs=[]
  for(let y=0;y<GRID;y++){
    for(let x=0;x<GRID;){
      const color=cells[y][x]
      let width=1
      while(x+width<GRID && cells[y][x+width]===color)width++
      if(color)runs.push({x,y,width,color})
      x+=width
    }
  }
  return runs
}

// One path per color keeps the 2,222 SVG files and in-game DOM small.
export function pixelPaths(cells){
  const paths=new Map()
  for(const {x,y,width,color} of pixelRuns(cells)){
    paths.set(color,(paths.get(color)||'')+`M${x} ${y}h${width}v1h-${width}z`)
  }
  return paths
}

export function petAscii(pet) {
  return petPixels(pet).map(row=>row.map(cell=>cell?'#':'.').join('')).join('\n')
}
