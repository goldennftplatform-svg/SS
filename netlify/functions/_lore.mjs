// Shared canon lookup for the hosted Field Log. The shards under public/data
// are the single source of truth; the function bundles them at deploy time so
// the model can only ever see sealed canon.
import s01 from '../../public/data/companion-lore/shards/01.json' with { type: 'json' }
import s02 from '../../public/data/companion-lore/shards/02.json' with { type: 'json' }
import s03 from '../../public/data/companion-lore/shards/03.json' with { type: 'json' }
import s04 from '../../public/data/companion-lore/shards/04.json' with { type: 'json' }
import s05 from '../../public/data/companion-lore/shards/05.json' with { type: 'json' }
import s06 from '../../public/data/companion-lore/shards/06.json' with { type: 'json' }
import s07 from '../../public/data/companion-lore/shards/07.json' with { type: 'json' }
import s08 from '../../public/data/companion-lore/shards/08.json' with { type: 'json' }
import s09 from '../../public/data/companion-lore/shards/09.json' with { type: 'json' }
import s10 from '../../public/data/companion-lore/shards/10.json' with { type: 'json' }
import s11 from '../../public/data/companion-lore/shards/11.json' with { type: 'json' }
import s12 from '../../public/data/companion-lore/shards/12.json' with { type: 'json' }
import s13 from '../../public/data/companion-lore/shards/13.json' with { type: 'json' }
import s14 from '../../public/data/companion-lore/shards/14.json' with { type: 'json' }
import s15 from '../../public/data/companion-lore/shards/15.json' with { type: 'json' }
import s16 from '../../public/data/companion-lore/shards/16.json' with { type: 'json' }
import s17 from '../../public/data/companion-lore/shards/17.json' with { type: 'json' }
import s18 from '../../public/data/companion-lore/shards/18.json' with { type: 'json' }
import s19 from '../../public/data/companion-lore/shards/19.json' with { type: 'json' }
import s20 from '../../public/data/companion-lore/shards/20.json' with { type: 'json' }
import s21 from '../../public/data/companion-lore/shards/21.json' with { type: 'json' }
import s22 from '../../public/data/companion-lore/shards/22.json' with { type: 'json' }
import s23 from '../../public/data/companion-lore/shards/23.json' with { type: 'json' }

export {
  buildLiveMessages as buildMessages,
  isMoneyQuestion,
  moneyRefusal,
  normalizeHistory,
} from '../../src/game/fieldLogPrompt.js'

const SHARDS = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14, s15, s16, s17, s18, s19, s20, s21, s22, s23]

export const CANON = new Map()
for (const shard of SHARDS) {
  if (!Array.isArray(shard)) continue
  for (const entry of shard) {
    if (entry && Number.isInteger(entry.tokenId)) CANON.set(entry.tokenId, entry)
  }
}

export const MODEL = process.env.LORE_MODEL || 'gpt-4.1-mini'

export function canonFor(tokenId) {
  return CANON.get(Number(tokenId)) || null
}
