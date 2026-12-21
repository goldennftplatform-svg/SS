import { PLAYERS } from './players.js'

// Age of Olympus visual asset manifest. IDs preserved for save/logic compatibility.
export const OLYMPUS = {
  palette: {
    obsidian:'#101010', lime:'#84F000', gold:'#FFC53D', ivory:'#FFF1D2',
    crimson:'#B51E32', purple:'#603B91', aegean:'#2458A6', sunset:'#FF8736', forest:'#28633B',
  },
  characters: {
    // The playable SCUPH'rs are people. Dogs and cats below are companions only.
    ...Object.fromEntries(PLAYERS.map(p => [p.id, {
      id: p.id, name: p.name, title: p.title, role: p.role,
      portrait: `./assets/olympus/characters/${p.id}.png`,
      animations: ['idle', 'walk', 'run', 'scoop', 'victory'],
    }])),
    'sir-scoops':       { id:'sir-scoops', name:'Argos the Golden', title:'Hero of Olympus', role:'Signature golden retriever hero', portrait:'./assets/olympus/characters/argos-golden.png', spriteSheet:'./assets/olympus/sheets/argos-golden.json', animations:['idle','walk','run','scoop','victory'], signature:['black Deal With It sunglasses','white/lime checker reflections','golden laurel crown','crimson Roman cape'] },
    'hopscotch':        { id:'hopscotch', name:'Scout the Shepherd', title:'Temple Tracker', role:'German shepherd scout', portrait:'./assets/olympus/characters/scout-shepherd.png', spriteSheet:'./assets/olympus/sheets/scout-shepherd.json', animations:['idle','walk','run','sniff','victory'] },
    'duchess-litterly': { id:'duchess-litterly', name:'Cleo the Tabby', title:'Oracle of the Litter', role:'Orange tabby cat oracle', portrait:'./assets/olympus/characters/cleo-tabby.png', spriteSheet:'./assets/olympus/sheets/cleo-tabby.json', animations:['idle','walk','run','calm','victory'] },
    'sir-wags':         { id:'sir-wags', name:'Brutus the Pit', title:'Colosseum Champion', role:'White pit bull champion', portrait:'./assets/olympus/characters/brutus-pit.png', spriteSheet:'./assets/olympus/sheets/brutus-pit.json', animations:['idle','walk','run','wag','victory'] },
    'sir-hearthguard':  { id:'sir-hearthguard', name:'Titan the Bulldog', title:'Guardian of the Hearth', role:'Bulldog guardian', portrait:'./assets/olympus/characters/titan-bulldog.png', spriteSheet:'./assets/olympus/sheets/titan-bulldog.json', animations:['idle','walk','run','shield','victory'] },
    'captain-sunbeam':  { id:'captain-sunbeam', name:'Corgi Caesar', title:'Rally Emperor', role:'Corgi rally leader', portrait:'./assets/olympus/characters/corgi-caesar.png', spriteSheet:'./assets/olympus/sheets/corgi-caesar.json', animations:['idle','walk','run','rally','victory'] },
  },
  castSlots: [
    { id:'dachshund-messenger', name:'Dachshund Messenger', portrait:'./assets/olympus/characters/dachshund-messenger.svg', status:'placeholder' },
    { id:'owner-greek', name:'Greek Pet Owner', portrait:'./assets/olympus/characters/owner-greek.svg', status:'placeholder' },
    { id:'owner-roman', name:'Roman Pet Owner', portrait:'./assets/olympus/characters/owner-roman.svg', status:'placeholder' },
  ],
  items: {
    wasteRelic:   { id:'waste-relic', name:'Waste Relic', icon:'./assets/olympus/items/waste-relic.png' },
    scoopTool:    { id:'scoop-tool', name:'Legendary Scooper', icon:'./assets/olympus/items/scoop-tool.png' },
    wasteBag:     { id:'waste-bag', name:'Sacred Waste Bag', icon:'./assets/olympus/items/waste-bag.png' },
    laurelReward: { id:'laurel-reward', name:'Laurel Reward', icon:'./assets/olympus/items/laurel-reward.png' },
    coin:         { id:'ambrosia-coin', name:'Ambrosia Coin', icon:'./assets/olympus/items/ambrosia-coin.png' },
    bone:         { id:'bone-relic', name:'Bone Relic', icon:'./assets/olympus/items/bone-relic.png' },
  },
  realms: [
    { id:'gardens-olympus', name:'The Gardens of Olympus', mapsTo:'oak-lane', cityIds:[0,1,2], mood:'lush dawn gardens', bgClass:'realm-gardens-olympus' },
    { id:'roman-colosseum', name:'The Roman Colosseum', mapsTo:'birch-bend', cityIds:[3,4], mood:'arena challenge', bgClass:'realm-roman-colosseum' },
    { id:'forgotten-temple', name:'The Forgotten Temple', mapsTo:'fox-hollow', cityIds:[5,6,7], mood:'mossy ruins', bgClass:'realm-forgotten-temple' },
    { id:'valley-gods', name:'The Valley of the Gods', mapsTo:'sunset-estates', cityIds:[8,9,10], mood:'golden valley', bgClass:'realm-valley-gods' },
    { id:'golden-acropolis', name:'The Golden Acropolis', mapsTo:'campaign-mid', cityIds:[11,12,13], mood:'marble heights', bgClass:'realm-golden-acropolis' },
    { id:'midnight-kingdom', name:'The Midnight Kingdom', mapsTo:'emergency-zone', cityIds:[14,15,16], mood:'moonlit urgent', bgClass:'realm-midnight-kingdom' },
    { id:'imperial-courtyard', name:'The Imperial Courtyard', mapsTo:'yard-hub', cityIds:[17,18], mood:'courtyard service', bgClass:'realm-imperial-courtyard' },
    { id:'throne-hercules', name:'The Throne of Hercules', mapsTo:'olympia-finale', cityIds:[19], mood:'final triumph', bgClass:'realm-throne-hercules' },
  ],
}

export function getOlympusCharacter(id){ return OLYMPUS.characters[id] || null }
export function getOlympusPortrait(id){ return OLYMPUS.characters[id]?.portrait || null }
export function getRealmForCity(cityId){
  return OLYMPUS.realms.find(r => (r.cityIds||[]).includes(Number(cityId))) || OLYMPUS.realms[0]
}
