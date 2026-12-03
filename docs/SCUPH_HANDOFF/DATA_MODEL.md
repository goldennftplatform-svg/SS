# Data Model

## Persistence Keys (Verified)

| Key | Owner | Shape | Notes |
|---|---|---|---|
| `scuph-safari-save-v1` | `src/game/engine.js` | Save object JSON | Main campaign/profile save. |
| `scuph-rider-v1` | `src/game/riders.js` | `{name:string,best:{[mode]:number}}` | Local rider nickname + bests. |
| `scuph-rider-session-v1` | `src/game/riders.js` | Supabase anonymous session object | Only when online ranks used; browser-bound identity. |
| `scuph-safari-muted` | `src/audio/chiptune.js` | `'1'` or absent | Audio mute preference. |

## Main Save Schema (`defaultSave`, engine.js)

| Field | Type | Default | Purpose |
|---|---|---|---|
| `coins` | number | 120 | Spendable currency. |
| `bones` | number | 0 | Premium-lite earnable currency. |
| `xp` | number | 0 | Progress to next level. |
| `level` | number | 1 | Player level/unlocks. |
| `reputation` | number | 3.0 | 0-5 clamped reputation. |
| `streak` | number | 1 | Consecutive good-job streak. |
| `unlockedCharacters` | string[] | `['sir-scoops']` | Crew unlocks. |
| `activeCharacter` | string | `sir-scoops` | Selected leader. |
| `unlockedServices` | string[] | `['waste-removal']` | Service tree unlocks. |
| `upgrades` | object | `{bike:0,scoop:0,bag:0,crew:1,service:0}` | Upgrade levels. |
| `perks` | string[] | `[]` | Earned roguelite perks. |
| `routesCompleted` | number | 0 | Total completed routes/jobs counted by `applyRewards`. |
| `yardJobsCompleted` | number | 0 | Yard jobs count. |
| `totalStars` | number | 0 | Lifetime stars. |
| `franchiseRevenue` | number | 0 | Cumulative revenue tracker. |
| `storySeen` | string[] | `[]` | Present in defaults; story UI uses level checks; `storySeen` mutation not obvious. |
| `dialogueSeen` | string[] | `[]` | One-time dialogue keys. |
| `eventLog` | array | `[]` | Recent dispatch log, capped 6. |
| `contract` | object/null | null | Active daily/rotating contract. |
| `lastCity` | number | set by App | Last selected/played city id. |
| `territories` | object map id->count | implicit | Regular customers per city. |
| `routeRecords` | object map `${city}:${type}`->points | implicit | Best scores by city/mode. |

## Contract Object (`makeContract/updateContract`)

```js
{
  city: number,        // city id
  type: 'yard'|'route'|'urgent'|special,
  goal: number,        // target stars/progress units
  progress: number,
  reward: number,      // coins
  label: string
}
```

## Reward/Result Shapes (Observed)

- `scoreRoute({performance, urgency, character, mistakes}) -> {stars, coins, xp, bones, repDelta, revenue}`
- `scoreYardJob({performance, character, perks, mistakes}) -> {stars, coins, xp, bones, repDelta, revenue, yard:true}`
- Route/Yard/Mower/Walk/Fetch `onFinish` payloads vary by mode; `App.completeJob` normalizes into rewards and dispatch/receipt strings. **Assumption:** payload contracts are stable by convention, not TypeScript-enforced.

## Static Data Models

### City (`region.js`)
`{id,name,x,y,goal,hood,special}` where `special` in observed values `yard|route|urgent`.

### Character (`gameData.js`)
`{id,name,title,perk,perkShort,unlockLevel,color,accent,sprite,perkEffect}`.

### Service (`gameData.js`)
`{id,name,price,blurb,icon,unlockLevel}`.

### Upgrade (`gameData.js`)
`{id,name,icon,max,baseCost,desc}`.

### Perk (`gameData.js`)
`{id,name,icon,desc,color}`.

### Dialogue line
`{speaker,text}` in script; `buildLines` adds `id,text` interpolation.

## External/Optional Leaderboard Data

- Supabase table `public.rider_scores` (`docs/leaderboard.sql`): `rider uuid, mode text, nickname text, points int`, PK `(rider,mode)`.
- Allowed modes in SQL: `route,yard,urgent,mower,walk,fetch`.
- RPC: `post_rider_best(m text,n text,v int)`.
- Client sends bests through Supabase REST/Auth; anonymous session stored in localStorage.

## Credits Sandbox Data (`tools/credits-sandbox/ledger.js`)

Local SQLite (`pilot.sqlite` default): `challenge`, `member`, `sale`, `entry`, `prize`. Append-only-ish entries via triggers preventing update/delete. Separate from game save.

## Integrity / Security Notes

- All core progression is client-side/localStorage and editable by user; not authoritative.
- Shared leaderboard is client-reported; RPC validates mode/nickname/points range at DB level, but not gameplay legitimacy.
- No PII required for core game. Nickname is user-chosen; challenge links encode nickname/mode/points in URL hash.
