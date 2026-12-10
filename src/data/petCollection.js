// Olympus Companions: a deterministic, 2,222-piece generative pixel collection.
// Nothing here mints, charges, or connects a wallet. It is a preview of the art and metadata.
import { memeLoreFor } from './memeLore.js'

export const SUPPLY = 2222
export const COLLECTION_NAME = 'Olympus Companions'

const SPECIES = [
  { id:'dog', name:'Dog', weight:46, rarity:0, kind:'canine' },
  { id:'cat', name:'Cat', weight:38, rarity:0, kind:'feline' },
  { id:'fox', name:'Fox', weight:5, rarity:8, kind:'canine' },
  { id:'rabbit', name:'Rabbit', weight:3.5, rarity:10, kind:'rabbit' },
  { id:'raccoon', name:'Raccoon', weight:2.5, rarity:12, kind:'canine' },
  { id:'capybara', name:'Capybara', weight:1.6, rarity:14, kind:'rodent' },
  { id:'axolotl', name:'Axolotl', weight:1.2, rarity:15, kind:'amphibian' },
  { id:'parrot', name:'Parrot', weight:0.8, rarity:16, kind:'bird' },
  { id:'otter', name:'Otter', weight:0.6, rarity:17, kind:'mustelid' },
  { id:'mythic', name:'Mythic', weight:0.3, rarity:30, kind:'mythic' },
]

const BREEDS = {
  dog: [
    { id:'shiba', name:'Shiba', weight:20, ears:'pointy', tail:'curl', build:'small', markings:'none' },
    { id:'corgi', name:'Corgi', weight:16, ears:'pointy', tail:'stub', build:'small', markings:'none' },
    { id:'husky', name:'Husky', weight:14, ears:'pointy', tail:'plume', build:'tall', markings:'mask' },
    { id:'golden', name:'Golden', weight:14, ears:'floppy', tail:'plume', build:'round', markings:'none' },
    { id:'pug', name:'Pug', weight:10, ears:'floppy', tail:'curl', build:'round', markings:'mask' },
    { id:'terrier', name:'Terrier', weight:9, ears:'pointy', tail:'stub', build:'small', markings:'patches' },
    { id:'dachshund', name:'Dachshund', weight:8, ears:'floppy', tail:'stub', build:'long', markings:'none' },
    { id:'dalmatian', name:'Dalmatian', weight:5, ears:'floppy', tail:'plume', build:'tall', markings:'spots' },
    { id:'poodle', name:'Poodle', weight:4, ears:'floppy', tail:'plume', build:'tall', markings:'none' },
  ],
  cat: [
    { id:'tabby', name:'Tabby', weight:22, ears:'pointy', tail:'curl', build:'small', markings:'stripe' },
    { id:'tuxedo', name:'Tuxedo', weight:16, ears:'pointy', tail:'curl', build:'small', markings:'mask' },
    { id:'calico', name:'Calico', weight:14, ears:'pointy', tail:'plume', build:'round', markings:'patches' },
    { id:'siamese', name:'Siamese', weight:12, ears:'pointy', tail:'curl', build:'tall', markings:'mask' },
    { id:'black', name:'Black Cat', weight:12, ears:'pointy', tail:'plume', build:'small', markings:'none' },
    { id:'ginger', name:'Ginger', weight:10, ears:'pointy', tail:'plume', build:'round', markings:'stripe' },
    { id:'maine-coon', name:'Maine Coon', weight:8, ears:'tuft', tail:'plume', build:'tall', markings:'stripe' },
    { id:'sphynx', name:'Sphynx', weight:6, ears:'pointy', tail:'curl', build:'small', markings:'none' },
  ],
  fox: [
    { id:'red', name:'Red Fox', weight:50, ears:'pointy', tail:'bushy', build:'small', markings:'mask' },
    { id:'arctic', name:'Arctic Fox', weight:30, ears:'pointy', tail:'bushy', build:'small', markings:'none' },
    { id:'fennec', name:'Fennec', weight:20, ears:'huge', tail:'bushy', build:'small', markings:'none' },
  ],
  rabbit: [
    { id:'lop', name:'Lop', weight:50, ears:'long', tail:'puff', build:'round', markings:'none' },
    { id:'dutch', name:'Dutch', weight:30, ears:'long', tail:'puff', build:'small', markings:'mask' },
    { id:'angora', name:'Angora', weight:20, ears:'long', tail:'puff', build:'round', markings:'patches' },
  ],
  raccoon: [{ id:'bandit', name:'Bandit', weight:100, ears:'round', tail:'ringed', build:'round', markings:'mask' }],
  capybara: [{ id:'zen', name:'Zen', weight:100, ears:'round', tail:'stub', build:'round', markings:'none' }],
  axolotl: [
    { id:'pink', name:'Pink', weight:60, ears:'gill', tail:'fin', build:'long', markings:'none' },
    { id:'golden', name:'Golden', weight:40, ears:'gill', tail:'fin', build:'long', markings:'spots' },
  ],
  parrot: [
    { id:'macaw', name:'Macaw', weight:55, ears:'tuft', tail:'plume', build:'small', markings:'patches' },
    { id:'cockatiel', name:'Cockatiel', weight:45, ears:'tuft', tail:'plume', build:'small', markings:'stripe' },
  ],
  otter: [{ id:'river', name:'River', weight:100, ears:'round', tail:'fin', build:'long', markings:'none' }],
  mythic: [
    { id:'cerberus', name:'Cerberus Pup', weight:40, ears:'pointy', tail:'plume', build:'tall', markings:'mask' },
    { id:'phoenix', name:'Phoenix Cat', weight:35, ears:'pointy', tail:'plume', build:'tall', markings:'stripe' },
    { id:'golden-hound', name:'Golden Hound', weight:25, ears:'floppy', tail:'plume', build:'tall', markings:'none' },
  ],
}

const COATS = [
  { id:'maple', name:'Maple', weight:18, rarity:0, colors:{ outline:'#2b1b27', shadow:'#6d4432', base:'#a86a43', light:'#d39a63', cream:'#f4d8ae' } },
  { id:'onyx', name:'Onyx', weight:14, rarity:1, colors:{ outline:'#191522', shadow:'#33303d', base:'#4a4656', light:'#6f6a7c', cream:'#d8d2c2' } },
  { id:'cream', name:'Cream', weight:14, rarity:0, colors:{ outline:'#2f2430', shadow:'#b58f6b', base:'#e3c49b', light:'#f6e3c2', cream:'#fff6e4' } },
  { id:'ginger', name:'Ginger', weight:12, rarity:1, colors:{ outline:'#2d1a22', shadow:'#8f472c', base:'#d0743f', light:'#eda463', cream:'#f8d9ae' } },
  { id:'snow', name:'Snow', weight:12, rarity:1, colors:{ outline:'#2a2433', shadow:'#a9a6b4', base:'#dcdae2', light:'#f4f2f7', cream:'#ffffff' } },
  { id:'charcoal', name:'Charcoal', weight:10, rarity:1, colors:{ outline:'#1c1a24', shadow:'#3e3b4b', base:'#5b5868', light:'#85818f', cream:'#d6d1c6' } },
  { id:'lilac', name:'Lilac', weight:8, rarity:3, colors:{ outline:'#2a1e31', shadow:'#7a5c86', base:'#a987b5', light:'#c9acd3', cream:'#f0e1f2' } },
  { id:'sage', name:'Sage', weight:7, rarity:3, colors:{ outline:'#232a26', shadow:'#5f7a63', base:'#8aa883', light:'#b3caa6', cream:'#e8f0d9' } },
  { id:'golden', name:'Golden', weight:5, rarity:5, colors:{ outline:'#33230f', shadow:'#a4762a', base:'#e0ad4f', light:'#f7d486', cream:'#fff1c4' } },
]

const EYES = [
  { id:'amber', name:'Amber', weight:30, rarity:0, color:'#f2b84b' },
  { id:'green', name:'Green', weight:26, rarity:0, color:'#9fd16a' },
  { id:'blue', name:'Blue', weight:20, rarity:0, color:'#86c9e8' },
  { id:'copper', name:'Copper', weight:14, rarity:1, color:'#d17a4a' },
  { id:'odd', name:'Odd Eyes', weight:4, rarity:6, color:'#f2b84b', second:'#86c9e8' },
]

const COLLARS = [
  { id:'none', name:'None', weight:35, rarity:0, color:null },
  { id:'leather', name:'Leather', weight:30, rarity:0, color:'#8a4f3a' },
  { id:'gold', name:'Gold', weight:18, rarity:2, color:'#e8b95f' },
  { id:'lime', name:'Lime', weight:12, rarity:2, color:'#b9dd6a' },
  { id:'teal', name:'Teal', weight:5, rarity:4, color:'#58a9a1' },
]

const ACCESSORIES = [
  { id:'none', name:'None', weight:38, rarity:0 },
  { id:'bandana', name:'Bandana', weight:16, rarity:1, color:'#c25a52' },
  { id:'flower', name:'Flower', weight:12, rarity:2, color:'#f2b6c8' },
  { id:'scarf', name:'Scarf', weight:10, rarity:2, color:'#d9a45b' },
  { id:'goggles', name:'Goggles', weight:8, rarity:3, color:'#7fa8b8' },
  { id:'star', name:'Star Charm', weight:6, rarity:3, color:'#f4d06f' },
  { id:'leaf', name:'Laurel', weight:5, rarity:3, color:'#9fbf6a' },
  { id:'crown', name:'Crown', weight:3, rarity:6, color:'#f0c35c' },
  { id:'halo', name:'Halo', weight:2, rarity:7, color:'#ffe9a0' },
]

const BACKGROUNDS = [
  { id:'meadow', name:'Olympus Meadow', weight:35, rarity:0 },
  { id:'temple', name:'Marble Temple', weight:25, rarity:0 },
  { id:'sunset', name:'Cascade Sunset', weight:18, rarity:1 },
  { id:'night', name:'Starry Grove', weight:12, rarity:1 },
  { id:'gold', name:'Golden Acropolis', weight:6, rarity:4 },
  { id:'pond', name:'Moonlit Pond', weight:2, rarity:5 },
  { id:'aura', name:'Mythic Aura', weight:4, rarity:6 },
]

const NAMES = [
  'Biscuit','Mochi','Juniper','Cedar','Pepper','Waffles','Fern','Maple','Clover','Poppy',
  'Nori','Miso','Saffron','Willow','Basil','Hazel','Olive','Comet','Pebble','Rune',
  'Sage','Truffle','Wren','Yuzu','Ziggy','Acorn','Bloom','Cinder','Dune','Echo',
  'Fig','Ginger','Honey','Indigo','Jasper','Kite','Lark','Moss','Nutmeg','Opal',
  'Pine','Quill','Rain','Sorrel','Thyme','Uma','Vesper','Wisp','Yarrow','Zinnia',
]

const SPECIALS = {
  1: { name:'Maple', species:'dog', breed:'shiba', coat:'maple', eyes:'amber', collar:'lime', accessory:'bandana', background:'meadow', tier:'Legendary', note:'Pack leader' },
  2: { name:'Pepper', species:'dog', breed:'husky', coat:'charcoal', eyes:'blue', collar:'teal', accessory:'goggles', background:'night', tier:'Legendary', note:'Trail scout' },
  3: { name:'Waffles', species:'cat', breed:'ginger', coat:'ginger', eyes:'green', collar:'gold', accessory:'scarf', background:'sunset', tier:'Legendary', note:'Sun chaser' },
  4: { name:'Fern', species:'cat', breed:'maine-coon', coat:'sage', eyes:'amber', collar:'leather', accessory:'leaf', background:'temple', tier:'Legendary', note:'Grove keeper' },
  777: { name:'Lucky', species:'axolotl', breed:'golden', coat:'golden', eyes:'odd', collar:'gold', accessory:'star', background:'pond', tier:'Mythic', note:'Seven-seven-seven · Pond Oracle' },
  2222: { name:'Argos Eternal', species:'mythic', breed:'golden-hound', coat:'golden', eyes:'odd', collar:'gold', accessory:'halo', background:'aura', tier:'Mythic', note:'Final companion' },
}

const TIERS = [
  { id:'common', name:'Common', min:0, color:'#cfc4b0' },
  { id:'uncommon', name:'Uncommon', min:3, color:'#a9cf7a' },
  { id:'rare', name:'Rare', min:7, color:'#78b9dd' },
  { id:'epic', name:'Epic', min:13, color:'#bf8fe0' },
  { id:'legendary', name:'Legendary', min:21, color:'#f0c35c' },
  { id:'mythic', name:'Mythic', min:30, color:'#ff9f73' },
]

function mulberry32(seed) {
  let a = seed >>> 0
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick(list, roll) {
  const total = list.reduce((sum, item) => sum + item.weight, 0)
  let left = roll * total
  for (const item of list) {
    if ((left -= item.weight) <= 0) return item
  }
  return list[list.length - 1]
}

function byId(list, id) {
  return list.find(item => item.id === id) ?? list[0]
}

function tierFor(points) {
  let tier = TIERS[0]
  for (const item of TIERS) if (points >= item.min) tier = item
  return tier
}

export function petFor(id) {
  const token = Math.max(1, Math.min(SUPPLY, Math.trunc(Number(id) || 1)))
  const rng = mulberry32(token * 0x9e3779b1 + 0x85ebca6b)
  const species = pick(SPECIES, rng())
  const breed = pick(BREEDS[species.id], rng())
  const coat = pick(COATS, rng())
  const eyes = pick(EYES, rng())
  const collar = pick(COLLARS, rng())
  const accessory = pick(ACCESSORIES, rng())
  const background = pick(BACKGROUNDS, rng())
  const name = NAMES[Math.floor(rng() * NAMES.length)]
  const points = species.rarity + coat.rarity + eyes.rarity + collar.rarity + accessory.rarity + background.rarity
  const special = SPECIALS[token]
  const lore = memeLoreFor(token)
  const resolved = special ? {
    species: byId(SPECIES, special.species),
    breed: byId(BREEDS[special.species], special.breed),
    coat: byId(COATS, special.coat),
    eyes: byId(EYES, special.eyes),
    collar: byId(COLLARS, special.collar),
    accessory: byId(ACCESSORIES, special.accessory),
    background: byId(BACKGROUNDS, special.background),
  } : { species, breed, coat, eyes, collar, accessory, background }
  const tier = special ? byId(TIERS, special.tier.toLowerCase()) : tierFor(points)
  const pet = {
    id: token,
    name: special?.name ?? name,
    ...resolved,
    tier,
    points,
    note: special?.note ?? null,
    lore,
    traits: [
      { label:'Species', value:resolved.species.name },
      { label:'Breed', value:resolved.breed.name },
      { label:'Coat', value:resolved.coat.name },
      { label:'Eyes', value:resolved.eyes.name },
      { label:'Collar', value:resolved.collar.name },
      { label:'Accessory', value:resolved.accessory.name },
      { label:'Background', value:resolved.background.name },
      { label:'Meme Canon', value:lore.legend },
      { label:'Motto', value:lore.mood },
    ],
  }
  return pet
}

let summary
export function collectionSummary() {
  if (summary) return summary
  const species = {}
  const tiers = Object.fromEntries(TIERS.map(tier => [tier.name, 0]))
  let canine = 0
  let feline = 0
  for (let id = 1; id <= SUPPLY; id++) {
    const pet = petFor(id)
    species[pet.species.name] = (species[pet.species.name] ?? 0) + 1
    tiers[pet.tier.name]++
    if (pet.species.id === 'dog') canine++
    if (pet.species.id === 'cat') feline++
  }
  summary = { species, tiers, canine, feline, pets: canine + feline }
  return summary
}

export function rarityBands() {
  return TIERS.map(tier => ({ ...tier }))
}
