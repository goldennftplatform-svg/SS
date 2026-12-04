export const GEAR = [
  { id:'dispatch-cap', slot:'hat', name:'SCUPH Dispatch Cap', level:2, colors:['#32543e','#85cf43','#f0ffba'] },
  { id:'golden-shovel', slot:'tool', name:'Golden Shovel', level:4, colors:['#a45b2c','#f4ba3e','#fff0a0'] },
  { id:'imperial-laurel', slot:'hat', name:'Imperial Laurel', level:6, colors:['#97522e','#e6a43b','#fff096'] },
  { id:'obsidian-scoop', slot:'tool', name:'Obsidian Scooper', level:8, colors:['#584779','#9298bb','#b7fa77'] },
  { id:'champion-crown', slot:'hat', name:'Crown of Olympus', level:10, colors:['#bd752f','#ffcc4f','#ffdfee'] },
]

export function gearForSlot(id, slot, level) {
  return GEAR.find(item => item.id === id && item.slot === slot && level >= item.level)
}
