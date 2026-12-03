# SCUPH 2.0 Audit

**Date:** 2026-12-03  
**Branch:** `scuph-2.0` (created from `main` at `4a37b52`)  
**Audit type:** Read-only inspection + baseline build. No gameplay behavior changed before this audit.

## Baseline

- **Build:** `npm run build` passed on Node/npm environment present. Vite build succeeded; post-build scripts generated `dist/sw.js` and `release/SCUPH-SAFARI.html`. Warning: large chunk (`recast-navigation.wasm-compat`, ~729 kB minified) and main JS ~283 kB.
- **Tests:** No `test` script in `SCUPH-SAFARI/package.json`. `npm test` fails with missing script. `tools/credits-sandbox` has `ledger.test.js` but is separate local pilot.
- **Git:** clean before audit artifacts; audit/handoff files currently uncommitted.

## Stack / Entry Points

| Area | Finding |
|---|---|
| Framework | React 18.3.1 + Vite 5.4.11, `@vitejs/plugin-react` |
| Entry | `index.html` -> `src/main.jsx` -> `src/App.jsx` |
| Routing | No URL router. Screen state in `App.jsx` (`map`, `board`, `hub`, `route`, `gate`, `yard`, `mower`, `walk`, `fetch`, `results`, `perk`) |
| Build scripts | `dev`, `build`, `preview`; build runs Vite + `scripts/build-worker.mjs` + `scripts/pack-offline.mjs` |
| Deploy | `.github/workflows/pages.yml` deploys `dist` to GitHub Pages on push to `main` / dispatch. Node 22, `npm ci`. |
| PWA | `public/manifest.webmanifest`, icons in `public/icons`, SW registered in prod by `src/main.jsx`, generated SW in build-worker. |

## Existing Playable Modes (Verified)

| Mode | Entry | Core mechanic | Scoring/notes |
|---|---|---|---|
| eBike Route | Map dispatch `route`/`urgent` -> RouteGame -> gate -> YardJob scoop-only | Auto-pedal ride, steer L/R, jump gaps, avoid fences, 2 boost charges, brass paws; then park and scoop service | Ride points + delivered piles*200; mistakes add delay; 1200-point tip target. Urgent has faster/tighter params and night styling. |
| Rush Cleanup | Dispatch `urgent` | Same eBike+service structure with urgency flag | `scoreRoute` supports urgency 2x coin multiplier; end-to-end wiring needs verification during revamp. |
| Yard Refresh | Dispatch `yard` -> RouteGame -> gate -> YardJob full | Full yard visit: find/scoop/mow/rake phases, timer, combos, chaos, truck dump | `scoreYardJob`; late penalty halves coins, XP reduction, rep penalty, loses regular. |
| Mower Maze | Dispatch `mower` direct | Slide-until-hedge lawn puzzle; swipe/queued turns; stripe budget | Efficiency score; tip for strong performance. |
| Pack Walk | Dispatch `walk` direct | Expanding 4-dog pack, lane steering, heel whistle compresses formation | 5/9 clear, 8/9 tip. |
| Fetch Relay | Dispatch `fetch` direct | 3 DetourCrowd dogs fetch 6 balls in 60s on Recast navmesh | Parallel assignment, return-to-kennel loop; 6/6 tip. |

## Characters / Progression / Systems

- **Characters:** 6 in `src/data/gameData.js`: Sir Scoops-a-Lot, Hopscotch Hound, Duchess Litterly, Sir Wags-a-Lot, Sir Hearthguard, Captain Sunbeam. Unlock levels 1-6. `CHARACTER_ART` all null; runtime uses emoji/BlockArt/ScoopKnight.
- **Services:** 6 real SCUPH services/prices in data.
- **Upgrades:** bike/scoop/bag/crew/service; cost scaling via `upgradeCost`.
- **Perks:** 8 roguelite perks, pick 1 of 3 on level-up.
- **Contracts:** rotating contract tied to city/type; bonus reward on completion.
- **Campaign:** 20 South Sound cities in `src/game/region.js`, road graph, open/owned/neighbor rules, dividends, flyers, regular customers.
- **Achievements:** No explicit achievement system found; only progression stats, story beats, records, contracts.
- **Currencies:** coins, bones, XP, reputation, stars, streak, franchise revenue. No $SCUPH game currency.

## Assets / Media

- **Brand:** `public/assets/brand/scuph-logo.png` used by Hub and packed offline. Other brand images present (large PNG/GIF/WEBP) but mostly not wired to runtime.
- **Character art files:** 6 webp files in `public/assets/characters` (captain, lookout, pilot, scout, tracker, warden) present but gitignored by pattern and not mapped in `CHARACTER_ART`.
- **Icons/manifest:** PWA icons present.
- **Audio:** Procedural Web Audio in `src/audio/chiptune.js`; no binary audio assets.
- **Art direction docs:** `docs/ART-DIRECTION.md`, `docs/GDD.md`, palette svg/json.

## Save / Persistence / Backend

| Key | Purpose |
|---|---|
| `scuph-safari-save-v1` | Main save JSON (`engine.js`) |
| `scuph-rider-v1` | Rider nickname + local bests (`riders.js`) |
| `scuph-rider-session-v1` | Anonymous Supabase session (`riders.js`) |
| `scuph-safari-muted` | Audio mute (`chiptune.js`) |

- **Save shape:** coins, bones, xp, level, reputation, streak, unlocked/active character, unlocked services, upgrades, perks, routes/yard counts, totalStars, franchiseRevenue, storySeen, dialogueSeen, eventLog, contract, lastCity/territories/routeRecords added during play.
- **Backward compatibility risk:** no explicit save version/migration. `loadSave` merges defaults shallowly and upgrades object; unknown/missing fields mostly tolerated but needs formal migration before 2.0 additions.
- **Supabase leaderboard:** optional. Uses `VITE_RANKS_URL`/`VITE_RANKS_KEY`; RPC/table defined in `docs/leaderboard.sql`; anon auth/browser-bound session. Client-reported scores; not verified live. Env vars not configured in audit.

## PWA / Mobile / Responsiveness

- PWA manifest and SW registration present. SW precaches core assets and built JS/CSS; update check on load + hourly; client reloads on `scuph-update`.
- Responsive styles exist but many screens are dense; mobile QA not executed in audit.
- Touch controls exist in Route/Yard/Mower/PackWalk/Fetch Relay. Accessibility is partial.

## Defects / Risks Observed (Baseline)

1. **No automated tests/game smoke harness.**
2. **Large bundle warning:** Recast nav chunk ~729 kB minified; main chunk ~283 kB.
3. **Dead/unwired UI:** `TitleScreen.jsx` not routed; `RoutePanel` in `Hub.jsx` unused.
4. **Character art not wired:** `CHARACTER_ART` null; existing webp assets ignored by gitignore and unmapped.
5. **No explicit save version/migration.**
6. **Leaderboard integrity:** client-reported, optional backend; challenge URL score cap `<=1425` may be stale.
7. **Possible urgency scoring wiring gap:** needs targeted verification.
8. **External font dependency:** Google Fonts in `index.html`.
9. **PWA update behavior:** immediate reload on SW update message may interrupt gameplay.
10. **Accessibility gaps:** inconsistent focus/ARIA/reduced-motion coverage; some text has encoding artifacts in source/history.

## Files/Areas Expected to Change in 2.0

- `src/App.jsx`, `src/styles.css`, `src/components/*`, `src/data/*`, `src/game/engine.js` (careful migration-compatible additions), docs.
- New docs: audit/roadmap/regression/implementation/test/deployment.
- No deployment/config publish changes. No service-business operations.
