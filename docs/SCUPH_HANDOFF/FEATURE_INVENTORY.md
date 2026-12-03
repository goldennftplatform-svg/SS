# Feature Inventory

**Legend:** `Verified` = confirmed in source; `Partial` = implemented but limited/unconfigured/unverified in runtime; `Assumed` = inferred, not executed/externally confirmed.

| Feature | Status | Evidence | Notes |
|---|---|---|---|
| React+Vite SPA shell | Verified | `package.json`, `index.html`, `src/main.jsx`, `src/App.jsx` | React 18, Vite 5, `base: './'`. |
| Title/splash screen component | Partial | `src/components/TitleScreen.jsx`, `src/App.jsx` | Component exists but App routes start at `map` or `board`; no active route renders TitleScreen. |
| Campaign atlas map (20 South Sound cities) | Verified | `src/game/region.js`, `src/components/Region.jsx`, `src/data/gameData.js` NEIGHBORHOODS unused? | 20 cities, roads graph, district polygons, zoom, locate, branch/regular progress. |
| Bike dispatch briefing flow | Verified | `App.jsx` `briefJob`, `screen==='route'/'gate'` | Dispatch dialogue, route start, gate card before yard service for route/yard/urgent. |
| eBike Route mode | Verified | `RouteGame.jsx`, `rideRenderer.js`, `routeScenery.js` | Auto-pedal, steer, jump gaps, fences, brass paws, 2 assist charges, delay calculation. |
| Rush Cleanup / urgent variant | Verified | `App.jsx`, `RouteGame.jsx`, `engine.scoreRoute` | Urgency affects speed/clearance visuals/scoring multiplier (`scoreRoute` has urgency coin mult; App passes urgency to scoreRoute only via scoreRoute args in normal path? verify: `completeJob` calls `scorer(result)`; for route it uses `scoreRoute`; result includes `urgency:jobConfig.urgency` in yard? route/yard calls pass urgency in complete? RouteGame finish gives ride only; gate/yard uses jobConfig. `scoreRoute` supports urgency. App.completeJob does not set urgency except yard branch includes `urgency:jobConfig.urgency`; route path may omit. Mark nuance). |
| Yard refresh / scoop-only yard phase | Verified | `YardJob.jsx`, `App.jsx` | 4-phase full yard or scoop-only after route; timer, combos, chaos, truck dump, departure penalty. |
| Mower Maze standalone mode | Verified | `MowerMaze.jsx`, `App.jsx`, `README.md` | Direct launch, swipe/queued turns, stripe budget, efficiency scoring, tip for <=20 stripes equivalent. |
| Pack Walk standalone mode | Verified | `PackWalk.jsx`, `App.jsx` | 4 dogs join, lane steering, heel whistle, puddle/squirrel/bridge obstacles, 5/9 clear, 8/9 tip. |
| Fetch Relay standalone mode | Verified | `FetchRelay.jsx`, `fetchPark.js`, `App.jsx`, `package.json` | Recast navmesh/DetourCrowd, 3 dogs, 6 balls, 60s, parallel assignment, tip on 6/6. |
| Roguelite perk selection on level-up | Verified | `engine.js`, `PerkScreen.jsx`, `data/gameData.js` | 8 perks, pick 1 of 3; applied in YardJob behavior. |
| Characters/crew roster | Verified | `data/gameData.js`, `Hub.jsx`, `CharacterSprite.jsx` | 6 characters, unlock levels, active character selection. |
| Services upsell tree | Verified | `data/gameData.js`, `Hub.jsx` | 6 real SCUPH services/prices displayed; unlock by level. |
| HQ upgrades | Verified | `data/gameData.js`, `engine.js`, `Hub.jsx` | 5 upgrades, cost scaling, max levels, buy flow. |
| Story beats / business lessons | Verified | `data/gameData.js`, `Hub.jsx` | 5 story beats unlocked by level. |
| Dialogue/callout system | Verified | `data/dialogue.js`, `Dialogue.jsx`, `App.jsx` | Intro/dispatch/reactions/branch/contract/level-up scripts; callout throttling. |
| Procedural chiptune music + SFX | Verified | `src/audio/chiptune.js`, `src/main.jsx` | Main/route/yard/urgent tracks, intensity by level, mute persisted. |
| Local save persistence | Verified | `engine.js`, `App.jsx` | `scuph-safari-save-v1`; merge with defaults; reset removes key. |
| Daily/rotating contract | Verified | `engine.js`, `Region.jsx`, `App.jsx` | Contract generated, progress updated, bonus reward, contract hint dialogue. |
| Campaign progression/dividends/flyers | Verified | `region.js`, `Region.jsx`, `App.jsx` | Open/owned/neighbor rules, dividend 6 coins/branch, flyer cost 45 for +1 regular. |
| Rider Club nickname/local bests | Verified | `riders.js`, `RiderBoard.jsx`, `App.jsx` | Nickname validation, per-mode local best, challenge link copy. |
| Async challenge links | Verified | `riders.js`, `RiderBoard.jsx` | Hash params `rider/mode/pts`; validated; share/copy. |
| Optional shared top 20 leaderboard | Partial | `riders.js`, `docs/leaderboard.sql`, `pages.yml`, `README.md` | Code present; requires Supabase project, anon auth, RLS/RPC, and `VITE_RANKS_URL`/`VITE_RANKS_KEY`. Not configured/verified live in this audit. |
| PWA install/offline | Verified/Partial | `manifest.webmanifest`, `main.jsx`, `scripts/build-worker.mjs`, `Install.jsx` | Manifest/icons/SW registration present; offline behavior assumed from code/build scripts, not runtime-tested in audit. |
| Offline single-file pack | Verified | `scripts/pack-offline.mjs`, `README.md` | Packs dist into `release/SCUPH-SAFARI.html`; inlines logo/CSS/JS/chunks as data URLs. |
| GitHub Pages deployment | Verified/Partial | `.github/workflows/pages.yml` | Workflow configured; actual latest run success not API-verified in this audit (user context states success). |
| Credits/prizes local sandbox | Partial/Dev | `tools/credits-sandbox/*`, `Hub.jsx` dev link | Local Node server, Square Sandbox env, SQLite ledger, Sepolia wallet flow. Dev-only link behind `VITE_CREDITS_PILOT`. Not production game flow. |
| Accessibility/responsiveness basics | Partial | components/CSS | Buttons/labels/aria in some places; no formal accessibility audit performed. |
| Analytics/telemetry | Not observed | repo search | No GA/analytics SDK in game runtime; workspace root has marketing scripts but separate. |

## Notable Gaps / Mismatches (Verified by code inspection)

- `TitleScreen.jsx` is not routed by `App.jsx`.
- `RoutePanel` function exists in `Hub.jsx` but is never rendered.
- README mentions "Ride eBike slaloms..." and old control table includes some legacy wording; current modes include Fetch Relay/Pack Walk beyond older descriptions.
- `scoreRoute` has urgency multiplier, but `App.completeJob` route/yard completion path always passes result to scorer; urgency flag is included in yard job score object (`urgency:jobConfig.urgency`) but route finish object from RouteGame does not include urgency. Effect on coins should be treated as **needs verification**.
- `riders.js` validates challenge points `<=1425`; game scoring may evolve - hard cap could reject legitimate future scores.
- Shared leaderboard is explicitly client-reported; no server-side score validation.
