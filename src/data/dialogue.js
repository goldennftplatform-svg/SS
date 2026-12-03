// Full in-game dialogue. Placeholders are filled from game state at display time.
export const SPEAKERS = {
  narrator: { name: 'THE FIELD LOG', color: '#603B91', icon: '📜' },
  scoops: { name: 'ARGOS THE GOLDEN', color: '#FFC53D', icon: '🦮', knight: true },
  hopscotch: { name: 'SCOUT THE SHEPHERD', color: '#8B5A2B', icon: '🐕‍🦺' },
  duchess: { name: 'CLEO THE TABBY', color: '#FF8736', icon: '🐈' },
  wags: { name: 'BRUTUS THE PIT', color: '#2458A6', icon: '🐕' },
  hearthguard: { name: 'TITAN THE BULLDOG', color: '#28633B', icon: '🛡️' },
  captain: { name: 'CORGI CAESAR', color: '#FFC53D', icon: '👑' },
  customer: { name: 'YOUR CUSTOMER', color: '#FFF1D2', icon: '🏛️' },
  mascot: { name: 'A VERY SMALL PILE', color: '#8B5A2B', icon: '💩' },
  dispatch: { name: 'DISPATCH ORACLE', color: '#84F000', icon: '📯' },
}

const L = (speaker, text) => ({ speaker, text })

export const SCRIPTS = {
  intro: [
    L('narrator', 'The Gardens of Olympus. A quiet path. A very not-quiet mess.'),
    L('mascot', 'Excuse me. I have been left unattended. Again.'),
    L('scoops', 'Fear not, citizen. Argos the Golden has arrived.'),
    L('scoops', 'My scoop is legendary. My shades are on. My cape is immaculate.'),
    L('narrator', 'One realm. One scoop. One legend. Tap anywhere to begin.'),
  ],
  dispatch: [
    L('dispatch', 'New work in {city}! The {job} request just came in.'),
    L('customer', 'Oh! You found it. I was about to get the rake. No rush, hero.'),
  ],
  routeStart: [
    L('dispatch', 'Your chariot has two boost charges. Use Shift or Boost before a gap for extra points. Follow the opening arrows at work fences.'),
    L('dispatch', 'Ride to the courtyard, park, then scuph on foot. Jump gaps for glory. Haul five relics back to your chariot. Finish on time with 1,200 points for 25 extra coins.'),
  ],
  mowerStart: [L('dispatch','Ride to the grove, then clear every stripe. Your mower goes straight until it reaches a hedge. Leave room to turn!')],
  yardStart: [
    L('customer', 'Bushes, relics, grass, leaves — your chariot is the dump point.'),
    L('scoops', 'Carry only what you can haul. Keep moving or the chain dies. No farming.'),
  ],
  hotStreak: [L('scoops', 'HOT STREAK! The crowd is starting to notice.')],
  storm: [L('dispatch', 'SCUPH STORM! Keep that chain alive!')],
  legend: [L('narrator', 'LEGENDARY SCUPHR. Somewhere, a tiny laurel salutes you.')],
  comboLost: [L('dispatch', 'Chain broken! No time for daydreams out there.')],
  sprinkler: [L('mascot', 'SPRINKLER! I was peaceful one moment ago!')],
  dog: [L('customer', 'Loose dog! Quick, give them a wave!')],
  found: [L('scoops', 'Found you. No pile escapes the visor.')],
  phase: [L('dispatch', 'Phase clear. Advance to the next station!')],
  gust: [L('mascot', 'WIND! I did not consent to be airborne!')],
  onTime: [L('dispatch', 'Departure made! The next realm awaits.')],
  late: [L('dispatch', 'You missed the departure! The referral is lost.')],
  perfect: [
    L('customer', 'Spotless. Absolutely spotless. Did you polish the marble too?'),
    L('scoops', 'Only the marble that required it.'),
  ],
  good: [L('customer', 'A glorious improvement. Thank you, hero!')],
  rough: [L('customer', 'A valiant start! A few stragglers remain, but the realm breathes easier.')],
  branch: [
    L('dispatch', 'Realm secured in {city}! Your banner rises.'),
    L('captain', 'That is how a route becomes an empire. Onward!'),
  ],
  olympia: [
    L('narrator', 'Olympia secured. The throne knows the name SCUPH.'),
    L('scoops', 'We came. We scuphed. We left a cleaner kingdom.'),
  ],
  levelUp: [
    L('narrator', 'LEVEL {level}! A new chapter opens for the heroes.'),
    L('scoops', 'A bigger scooper is fine, but a sharper shade game is better.'),
  ],
  contract: [L('dispatch', 'Daily decree complete: {goal}. Bonus {reward} coins deposited!')],
  contractHint: [L('dispatch', 'Current decree: {goal} in {city}. Finish it for {reward} bonus coins.')],
  cat: [L('duchess', 'I scouted the whole realm. Everything smells like opportunity.')],
  litter: [L('duchess', 'And a little like ancient litter. We should charge extra.')],
  unlock: [L('dispatch', 'New heroes and services unlocked. Check Crew & HQ!')],
}

export function buildLines(key, ctx = {}) {
  const lines = SCRIPTS[key] || []
  return lines.map((line) => ({
    ...line,
    text: line.text.replace(/\{(\w+)\}/g, (_, k) => String(ctx[k] ?? `{${k}}`)),
  }))
}
