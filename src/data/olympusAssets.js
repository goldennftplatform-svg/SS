// Age of Olympus visual asset manifest. IDs preserved for save/logic compatibility.
export const OLYMPUS = {
  palette: {
    obsidian:'#101010', lime:'#84F000', gold:'#FFC53D', ivory:'#FFF1D2',
    crimson:'#B51E32', purple:'#603B91', aegean:'#2458A6', sunset:'#FF8736', forest:'#28633B',
  },
  characters: {
    'sir-scoops':       { id:'sir-scoops', name:'Argos the Golden', title:'Hero of Olympus', role:'Signature golden retriever hero', portrait:'/assets/olympus/characters/argos-golden.svg', spriteSheet:null, animations:['idle','walk','run','scoop','victory'], signature:['black Deal With It sunglasses','white/lime checker reflections','golden laurel crown','crimson Roman cape'] },
    'hopscotch':        { id:'hopscotch', name:'Scout the Shepherd', title:'Temple Tracker', role:'German shepherd scout', portrait:'/assets/olympus/characters/scout-shepherd.svg', spriteSheet:null, animations:['idle','walk','run','sniff','victory'] },
    'duchess-litterly': { id:'duchess-litterly', name:'Cleo the Tabby', title:'Oracle of the Litter', role:'Orange tabby cat oracle', portrait:'/assets/olympus/characters/cleo-tabby.svg', spriteSheet:null, animations:['idle','walk','run','calm','victory'] },
    'sir-wags':         { id:'sir-wags', name:'Brutus the Pit', title:'Colosseum Champion', role:'White pit bull champion', portrait:'/assets/olympus/characters/brutus-pit.svg', spriteSheet:null, animations:['idle','walk','run','wag','victory'] },
    'sir-hearthguard':  { id:'sir-hearthguard', name:'Titan the Bulldog', title:'Guardian of the Hearth', role:'Bulldog guardian', portrait:'/assets/olympus/characters/titan-bulldog.svg', spriteSheet:null, animations:['idle','walk','run','shield','victory'] },
    'captain-sunbeam':  { id:'captain-sunbeam', name:'Corgi Caesar', title:'Rally Emperor', role:'Corgi rally leader', portrait:'/assets/olympus/characters/corgi-caesar.svg', spriteSheet:null, animations:['idle','walk','run','rally','victory'] },
  },
  castSlots: [
    { id:'dachshund-messenger', name:'Dachshund Messenger', portrait:'/assets/olympus/characters/dachshund-messenger.svg', status:'placeholder' },
    { id:'owner-greek', name:'Greek Pet Owner', portrait:'/assets/olympus/characters/owner-greek.svg', status:'placeholder' },
    { id:'owner-roman', name:'Roman Pet Owner', portrait:'/assets/olympus/characters/owner-roman.svg', status:'placeholder' },
  ],
  items: {
    wasteRelic:   { id:'waste-relic', name:'Waste Relic', icon:'/assets/olympus/items/waste-relic.svg' },
    scoopTool:    { id:'scoop-tool', name:'Legendary Scooper', icon:'/assets/olympus/items/scoop-tool.svg' },
    wasteBag:     { id:'waste-bag', name:'Sacred Waste Bag', icon:'/assets/olympus/items/waste-bag.svg' },
    laurelReward: { id:'laurel-reward', name:'Laurel Reward', icon:'/assets/olympus/items/laurel-reward.svg' },
    coin:         { id:'ambrosia-coin', name:'Ambrosia Coin', icon:'/assets/olympus/items/ambrosia-coin.svg' },
    bone:         { id:'bone-relic', name:'Bone Relic', icon:'/assets/olympus/items/bone-relic.svg' },
  },
  realms: [
    { id:'gardens-olympus', name:'The Gardens of Olympus', mapsTo:'oak-lane', mood:'lush dawn gardens' },
    { id:'roman-colosseum', name:'The Roman Colosseum', mapsTo:'birch-bend', mood:'arena challenge' },
    { id:'forgotten-temple', name:'The Forgotten Temple', mapsTo:'fox-hollow', mood:'mossy ruins' },
    { id:'valley-gods', name:'The Valley of the Gods', mapsTo:'sunset-estates', mood:'golden valley' },
    { id:'golden-acropolis', name:'The Golden Acropolis', mapsTo:'campaign-mid', mood:'marble heights' },
    { id:'midnight-kingdom', name:'The Midnight Kingdom', mapsTo:'emergency-zone', mood:'moonlit urgent' },
    { id:'imperial-courtyard', name:'The Imperial Courtyard', mapsTo:'yard-hub', mood:'courtyard service' },
    { id:'throne-hercules', name:'The Throne of Hercules', mapsTo:'olympia-finale', mood:'final triumph' },
  ],
}

export function getOlympusCharacter(id){ return OLYMPUS.characters[id] || null }
export function getOlympusPortrait(id){ return OLYMPUS.characters[id]?.portrait || null }
