export const DAILY_FUEL = 18
const EPOCH = Date.UTC(2026,0,1)
const DAY = 86400000
// Square symmetries preserve the move budget and solvability.
const LAWN = ['..#...','......','......','...#..','#....#','#.##.#'].join('')
const SIZE = 6

export function dailyDispatch(date = new Date()) {
  const day = date.toISOString().slice(0,10)
  const ordinal = Math.floor((Date.parse(day)-EPOCH)/DAY)
  const seed = ((ordinal*5)%8+8)%8
  const city = ((ordinal*7)%20+20)%20
  let initial = 0
  const cells = Array.from(LAWN)
  for(let index=0;index<LAWN.length;index++){
    let x=index%SIZE,y=Math.floor(index/SIZE)
    for(let turn=0;turn<seed%4;turn++) [x,y]=[SIZE-1-y,x]
    if(seed>=4)x=SIZE-1-x
    const target=y*SIZE+x
    cells[target]=LAWN[index]
    if(index===0)initial=target
  }
  return { day, seed, city, initial, fuel:DAILY_FUEL, rows:Array.from({length:SIZE},(_,y)=>cells.slice(y*SIZE,(y+1)*SIZE).join('')) }
}

export function mowPath(rows, position, dx, dy) {
  let x=position%SIZE,y=Math.floor(position/SIZE)
  const path=[]
  while(rows[y+dy]?.[x+dx]==='.'){x+=dx;y+=dy;path.push(y*SIZE+x)}
  return path
}
