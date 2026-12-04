export const GEAR = [
  { id:'dispatch-cap', slot:'hat', name:'SCUPH Dispatch Cap', level:2, colors:['#32543e','#85cf43','#f0ffba'] },
  { id:'golden-shovel', slot:'tool', name:'Golden Shovel', level:4, colors:['#a45b2c','#f4ba3e','#fff0a0'] },
  { id:'imperial-laurel', slot:'hat', name:'Imperial Laurel', level:6, colors:['#97522e','#e6a43b','#fff096'] },
  { id:'obsidian-scoop', slot:'tool', name:'Obsidian Scooper', level:8, colors:['#584779','#9298bb','#b7fa77'] },
  { id:'champion-crown', slot:'hat', name:'Crown of Olympus', level:10, colors:['#bd752f','#ffcc4f','#ffdfee'] },
  { id:'crew-chief-cap', slot:'hat', art:'dispatch-cap', name:'Crew Chief Cap', level:15, colors:['#654c92','#bd99ef','#fff2ca'] },
  { id:'captain-spade', slot:'tool', art:'golden-shovel', name:'Captain’s Brass Spade', level:25, colors:['#955b46','#ecc98b','#fff1d1'] },
  { id:'emerald-laurel', slot:'hat', art:'imperial-laurel', name:'Emerald Laurel', level:35, colors:['#2b6b5e','#6cdda2','#e6ffd2'] },
  { id:'architect-scoop', slot:'tool', art:'obsidian-scoop', name:'Architect’s Opal Scooper', level:45, colors:['#624573','#d8acf4','#fff0f3'] },
  { id:'founder-crown', slot:'hat', art:'champion-crown', name:'Founder’s Crown', level:50, colors:['#8d5366','#fff09e','#97ffdc'] },
]

export function gearForSlot(id, slot, level) {
  return GEAR.find(item => item.id === id && item.slot === slot && level >= item.level)
}

const GEAR_STEPS = [0, 1, 3, 6, 10]
export const MAX_GEAR_MARKS = GEAR_STEPS.at(-1)

export const GEAR_PACKS = [
  { id:'single', name:'Workshop Pack', marks:1, coins:75, packPoints:750 },
  { id:'triple', name:'Forge Pack', marks:3, coins:195, packPoints:1950 },
]

export function gearGrade(marks=0) {
  const next = GEAR_STEPS.findIndex(step => step > marks)
  return { level:next<0?GEAR_STEPS.length:next, next:next<0?null:GEAR_STEPS[next] }
}

export function gearColors(item, marks) {
  const [trim, fill, shine] = item.colors
  const { level } = gearGrade(marks)
  return [level>=3?'#e9ac55':trim, fill, level>=5?'#faffce':shine]
}
