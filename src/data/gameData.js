// SCUPH SAFARI - canonical game data
// Brand facts pulled from SCUPH.COM (Maple Valley pet waste & pet care).

export const CHARACTERS = [
  {
    id: 'sir-scoops',
    name: 'Argos the Golden',
    title: 'The Knight Scuphr',
    perk: 'Wide scoop radius. Slow, steady, thorough.',
    perkShort: 'Wide Scoop',
    unlockLevel: 1,
    color: '#FFC53D',
    accent: '#B51E32',
    sprite: '🗡️',
    perkEffect: { scoopRadius: 1.6, speed: 0.9 },
  },
  {
    id: 'hopscotch',
    name: 'Scout the Shepherd',
    title: 'Temple Tracker',
    perk: 'Sniffs out hidden piles and hazards early.',
    perkShort: 'Sniffer',
    unlockLevel: 2,
    color: '#8B5A2B',
    accent: '#603B91',
    sprite: '🐕',
    perkEffect: { visibility: 1.5, speed: 1.0 },
  },
  {
    id: 'duchess-litterly',
    name: 'Cleo the Tabby',
    title: 'Oracle of the Litter',
    perk: 'Litter-box combo bonus. Cats stay calm.',
    perkShort: 'Cat Calm',
    unlockLevel: 3,
    color: '#FF8736',
    accent: '#603B91',
    sprite: '🐈',
    perkEffect: { litterBonus: 2, speed: 1.0 },
  },
  {
    id: 'sir-wags',
    name: 'Brutus the Pit',
    title: 'Colosseum Champion',
    perk: 'Friendly dogs wave back — double walking tips.',
    perkShort: 'Wag Master',
    unlockLevel: 4,
    color: '#FFF1D2',
    accent: '#2458A6',
    sprite: '🐕‍🦺',
    perkEffect: { waveTips: 2, speed: 1.05 },
  },
  {
    id: 'sir-hearthguard',
    name: 'Titan the Bulldog',
    title: 'Guardian of the Hearth',
    perk: 'Overnight shield protects your combo streak.',
    perkShort: 'Hearth Shield',
    unlockLevel: 5,
    color: '#c9a46c',
    accent: '#28633B',
    sprite: '🏰',
    perkEffect: { comboShield: true, speed: 0.95 },
  },
  {
    id: 'captain-sunbeam',
    name: 'Corgi Caesar',
    title: 'Rally Emperor',
    perk: 'Speed burst on the final stretch. Leads the crew.',
    perkShort: 'Rally Speed',
    unlockLevel: 6,
    color: '#FFC53D',
    accent: '#B51E32',
    sprite: '🦁',
    perkEffect: { finalSpeed: 1.5, speed: 1.1 },
  },
]

// Real services from SCUPH.COM, ordered as the business-lesson upsell tree.
export const SERVICES = [
  { id: 'waste-removal', name: 'Waste Removal', price: 40, blurb: 'Yard cleanup service. The job that starts it all.', icon: '🧹', unlockLevel: 1 },
  { id: 'waste-care', name: 'Waste Care / Litter Box', price: 25, blurb: 'Litter maintenance & feeding. Happy cats, happy homes.', icon: '🐱', unlockLevel: 2 },
  { id: 'pet-walking', name: 'Pet Walking', price: 25, blurb: 'GPS-tracked walks with photo updates. Adventure time!', icon: '🦮', unlockLevel: 3 },
  { id: 'boarding', name: 'Boarding / Daycare Drop-In', price: 35, blurb: 'Short stays or long periods. Safe and happy pets.', icon: '🏠', unlockLevel: 4 },
  { id: 'house-sitting', name: 'House Sitting', price: 80, blurb: 'We come to your home. Pets stay in their own space.', icon: '🛏️', unlockLevel: 5 },
  { id: 'complete-care', name: 'Complete Care Bundle', price: 149, blurb: 'All services included — Best Value!', icon: '🏆', unlockLevel: 6 },
]

export const NEIGHBORHOODS = [
  { id: 'oak-lane', name: 'Oak Lane', unlockLevel: 1, color: '#8fbf6a' },
  { id: 'birch-bend', name: 'Birch Bend', unlockLevel: 2, color: '#6fa85c' },
  { id: 'fox-hollow', name: 'Fox Hollow', unlockLevel: 3, color: '#d18a4a' },
  { id: 'sunset-estates', name: 'Sunset Estates', unlockLevel: 4, color: '#c96f5a' },
  { id: 'emergency-zone', name: 'Emergency Zone', unlockLevel: 5, color: '#b34a4a' },
]

export const UPGRADES = [
  { id: 'bike', name: 'Bike Speed', icon: '🚲', max: 5, baseCost: 60, desc: 'Ride faster through the route.' },
  { id: 'scoop', name: 'Scooper Pro', icon: '🥄', max: 5, baseCost: 75, desc: 'Reach yard targets from farther away with each level.' },
  { id: 'bag', name: 'Bag Capacity', icon: '🎒', max: 5, baseCost: 50, desc: '+1 carry slot per level. Levels 3–5 also let you unload farther from the bike.' },
  { id: 'crew', name: 'Crew Slots', icon: '👥', max: 4, baseCost: 120, desc: 'Each extra slot adds 25 points per clean walk pass and 15 per relic brought home.' },
  { id: 'service', name: 'Service Level', icon: '⭐', max: 5, baseCost: 100, desc: '+4% base job coins and simulated revenue per level, up to +20%.' },
]

export const STORY_BEATS = [
  { level: 1, title: 'Your First Route', text: 'One small job, done well. That is how every business starts.' },
  { level: 2, title: 'A Happy Customer', text: 'A happy customer tells a friend. That is how a route becomes a business.' },
  { level: 3, title: 'More Than Poop', text: 'Clean yards earn trust. Trust lets you offer more care.' },
  { level: 4, title: 'The Finish Line', text: 'Reliability is a habit. Show up, finish strong, repeat.' },
  { level: 5, title: 'Scuph Franchise', text: 'You built this from a bedroom dream into a Maple Valley crew.' },
]


// Yard Job phases - a full customer visit, not just a drive-by scoop.
export const YARD_PHASES = [
  { id: 'find', label: 'FIND', icon: '🔍', hint: 'Ride into bushes to uncover hidden piles!', duration: 14 },
  { id: 'scoop', label: 'SCOOP', icon: '🧹', hint: 'Scoop piles on contact. Chain combos!', duration: 14 },
  { id: 'mow', label: 'MOW', icon: '🚜', hint: 'Mow grass strips by riding through them!', duration: 14 },
  { id: 'rake', label: 'RAKE', icon: '🍂', hint: 'Rake leaves into tidy piles before departure!', duration: 14 },
]

// Roguelite level-up rewards. Pick 1 of 3 after every level up.
export const PERKS = [
  { id: 'magnet-bag', name: 'Bigger Haul', icon: '🎒', desc: 'Carry 2 more items before dumping at the truck.', color: '#7fc6a0' },
  { id: 'turbo-mower', name: 'Turbo Mower', icon: '⚡', desc: 'Each mow also clears one nearby strip.', color: '#f2d05a' },
  { id: 'leaf-blower', name: 'Leaf Blower 3000', icon: '🍃', desc: 'Each rake also clears one nearby pile.', color: '#8fbf6a' },
  { id: 'golden-scoop', name: 'Golden Scoop', icon: '🪙', desc: 'Double points from every poop scooped.', color: '#f2c14e' },
  { id: 'super-sniffer', name: 'Super Sniffer', icon: '🐽', desc: 'Reveals one extra nearby bush per search.', color: '#e88b5a' },
  { id: 'hearth-shield', name: 'Hearth Shield', icon: '🛡️', desc: 'Hazards give +40 instead of costing time and combo.', color: '#e07b7b' },
  { id: 'rally-timer', name: 'Rally Timer', icon: '⏱️', desc: '+7 seconds on the whole shift.', color: '#b58ce0' },
  { id: 'combo-keeper', name: 'Combo Keeper', icon: '🔥', desc: 'Hazards no longer break your chain. Timing still matters.', color: '#e0694f' },
]

export function pickPerkChoices(owned = [], count = 3) {
  const pool = PERKS.filter((p) => !owned.includes(p.id))
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

// Age of Olympus: character portraits/sprites live in public/assets/olympus/characters.
// IDs preserved for save compatibility. Sprite sheets/animations are planned slots.
export const CHARACTER_ART = {
  'sir-scoops': './assets/olympus/characters/argos-golden.png',
  'hopscotch': './assets/olympus/characters/scout-shepherd.png',
  'duchess-litterly': './assets/olympus/characters/cleo-tabby.png',
  'sir-wags': './assets/olympus/characters/brutus-pit.png',
  'sir-hearthguard': './assets/olympus/characters/titan-bulldog.png',
  'captain-sunbeam': './assets/olympus/characters/corgi-caesar.png',
}

export const BRAND_ART = {
  logo: './assets/brand/olympus-crest.svg',
  keyArt: null,
  rally: null, // legacy asset removed from Olympus direction
  lineup: null, // legacy asset removed from Olympus direction
  olympusManifest: '/docs/OLYMPUS_ASSET_MANIFEST.md',
}
export const SCUPH_ROUTE_TARGET = 1200
export const SCUPH_ROUTE_BONUS = 25
export const OLYMPUS_TRIAL_BONUS = 40
