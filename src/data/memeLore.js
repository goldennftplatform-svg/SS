// Crypto-native campfire lore for the Companions. These are fictional in-game
// references and do not imply affiliation, endorsement, or token utility.
const LEGENDS = [
  ['Pepe', 'the green signal keeper who taught Olympus to laugh at the dip'],
  ['Nakamoto', 'the quiet cartographer who hid the first map inside a block'],
  ['Scoopmarshal', 'the block-by-block keeper who keeps every scoop honest'],
  ['Pond', 'the liquidity frog who routes every lost wag back home'],
  ['Pork', 'the oinker of the mempool who sniffs out bad transactions'],
  ['Shib', 'the pack scout who turns one bark into a thousand headlights'],
  ['Litecoin', 'the silver courier who never misses the morning dispatch'],
  ['Bitcoin', 'the orange sun that keeps the whole kennel honest'],
  ['Zcash', 'the masked monk who protects the private path through the grass'],
  ['Doge', 'the good-boy governor who approves every ridiculous quest'],
  ['XRP', 'the river runner who delivers the scoop before the bell rings'],
]

const MOODS = [
  'clean hands, loud paws',
  'no rug pulls in the dog park',
  'proof of scoop, proof of heart',
  'fast paws, final settlement',
  'meme first, mess last',
]

export function memeLoreFor(tokenId) {
  const id = Math.max(1, Math.trunc(Number(tokenId) || 1))
  if (id === 777) return {
    legend: 'Pond',
    role: 'the liquidity frog who routes every lost wag home through the moonlit reeds',
    mood: 'seven ripples, one clean signal',
    line: 'Pond knows: the deepest liquidity is quiet. Motto: “seven ripples, one clean signal.”',
  }
  if (id === 2222) return {
    legend: 'Bitcoin',
    role: 'the orange sun whose final hound keeps the whole kennel honest',
    mood: 'proof of scoop, proof of heart',
    line: 'Bitcoin knows: the final block still needs a clean yard. Motto: “proof of scoop, proof of heart.”',
  }
  const [legend, role] = LEGENDS[(id - 1) % LEGENDS.length]
  const mood = MOODS[(id * 7) % MOODS.length]
  return {
    legend,
    role,
    mood,
    line: `${legend} knows: ${role}. Motto: “${mood}.”`,
  }
}
