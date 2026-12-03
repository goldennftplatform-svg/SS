# SCUPH SAFARI - Project Map

**Audit date:** 2026-12-02  
**Audit scope:** Read-only inspection of `C:\Users\PreSafu\Desktop\ScuphAUTOBOT\SCUPH-SAFARI` and relevant workspace-root context. No gameplay code modified.

## Verified Summary

- **Product:** SCUPH SAFARI, a free-to-play browser game for SCUPH.COM brand/play. React 18 + Vite SPA with Canvas/DOM gameplay, procedural Web Audio chiptunes/SFX, localStorage persistence, PWA/service worker support, and static GitHub Pages deployment.
- **Repo (game):** `SCUPH-SAFARI/` inside workspace `ScuphAUTOBOT`. Git repo present.
- **Branch/remote:** `main` tracking `origin/main` (`https://github.com/goldennftplatform-svg/SS.git`).
- **HEAD:** `4a37b52 Add Fetch Relay with Recast navmeshes and DetourCrowd dog AI`.
- **Working tree:** clean at audit time (`git status --short --branch` returned `## main...origin/main` with no file changes).
- **Live URL (from README):** `https://goldennftplatform-svg.github.io/SS/`.
- **Latest gameplay commits (git log):** `4a37b52`, `ccde1b0`, `e8ac50b`, `ce822df`, `47b1279`, `9092a37`, `1136ed5`, `fac2c0c`.

## Workspace Layout (Relevant)

| Path | Purpose | Notes |
|---|---|---|
| `SCUPH-SAFARI/` | Game application | Primary audit target |
| `SCUPH-SAFARI/src/` | React UI, game logic, audio, data | Runtime source |
| `SCUPH-SAFARI/public/` | Static assets, manifest, icons, brand/character art | Copied to dist by Vite |
| `SCUPH-SAFARI/docs/` | GDD, art direction, leaderboard SQL, palette | Existing docs; handoff added under `docs/SCUPH_HANDOFF/` |
| `SCUPH-SAFARI/scripts/` | Build worker generation, offline single-file packer | Build/post-build |
| `SCUPH-SAFARI/tools/credits-sandbox/` | Local Square Sandbox + Sepolia prize pilot | Separate local Node app; not deployed to Pages |
| `SCUPH-SAFARI/.github/workflows/pages.yml` | GitHub Pages publish | Deploys `dist` on push to `main` |
| `SCUPH-SAFARI/dist/` | Build output | Generated; excluded from handoff zip |
| `SCUPH-SAFARI/release/` | Offline single-file build artifact | Generated; excluded from handoff zip |
| `SCUPH-SAFARI/node_modules/` | Dependencies | Generated; excluded |
| Workspace root `.env.example`, `scripts/`, `docs/` | AUTOBOT marketing/automation | Not SCUPH-SAFARI runtime; names-only env captured separately |

## Runtime Architecture

```text
index.html -> src/main.jsx -> src/App.jsx (screen router/state orchestration)
  -> components/* (Title/Region/Hub/Route/Yard/Mower/PackWalk/FetchRelay/Results/Perk/Dialogue/RiderBoard/Install)
  -> game/engine.js (save, scoring, rewards, perks, contracts, upgrades)
  -> game/region.js (20-city campaign graph/progression)
  -> game/riders.js (nickname, local bests, challenge links, optional Supabase sync)
  -> game/rideRenderer.js + routeScenery.js (canvas ride visuals/contact bursts)
  -> game/fetchPark.js (Recast navmesh/DetourCrowd for Fetch Relay)
  -> audio/chiptune.js (procedural music/SFX, mute state)
  -> data/gameData.js + data/dialogue.js + data/palette.json
```

## Build / Deploy / PWA

- **Dev:** `npm run dev` (`vite --host 0.0.0.0`, port 5174).
- **Build:** `npm run build` = `vite build && node scripts/build-worker.mjs && node scripts/pack-offline.mjs`.
- **Post-build:** `build-worker.mjs` creates `dist/sw.js` with hashed cache and precached assets; `pack-offline.mjs` creates `release/SCUPH-SAFARI.html` single-file offline edition.
- **Deploy:** GitHub Actions `Publish installable game` on push to `main` / manual dispatch. Uses Node 22, `npm ci`, `npm run build`, uploads `dist` to Pages. Optional env vars `VITE_RANKS_URL`, `VITE_RANKS_KEY` from repository Actions variables.
- **PWA:** `public/manifest.webmanifest`, icons in `public/icons`, service worker registered only in production on http/https (`src/main.jsx`). Update check on load + hourly; SW message triggers reload.

## Data / Persistence

- **Local save:** `localStorage` key `scuph-safari-save-v1` (`src/game/engine.js`).
- **Rider profile/local bests:** `scuph-rider-v1` (`src/game/riders.js`).
- **Anonymous Supabase session:** `scuph-rider-session-v1` (`src/game/riders.js`), only when online ranks configured.
- **Mute:** `scuph-safari-muted` (`src/audio/chiptune.js`).
- **No backend required for core gameplay.** Optional shared leaderboard uses Supabase REST/Auth RPC with publishable/anon key.

## Git Status / Uncommitted Summary

- **Status:** clean working tree; no staged or unstaged changes.
- **Uncommitted files:** none.
- **Audit artifact note:** This handoff creates new files under `SCUPH-SAFARI/docs/SCUPH_HANDOFF/`; those will appear uncommitted after generation and are intentionally not committed by this audit.

## Key Risks / Assumptions

- **Assumed live deploy state:** README and workflow indicate GitHub Pages; this audit did not hit the live URL or GitHub Actions API.
- **Optional leaderboard:** client-reported scores; anonymous browser session; not prize-eligible/anti-cheat.
- **Legacy/unused paths:** `TitleScreen.jsx` exists but `App.jsx` currently starts at map/board; `RoutePanel` defined inside `Hub.jsx` is unused. Verified by code inspection.
- **Credits sandbox:** local/dev pilot with SQLite and env secrets; not part of static Pages deploy. `pilot.sqlite` exists in tools dir and should be treated as local/sensitive runtime data; excluded from zip.
- **Large media assets:** several large PNG/WEBP/GIF brand assets in `public/assets/brand`; impact load size/offline cache. Not performance-profiled here.
- **No tests observed:** no test script in `SCUPH-SAFARI/package.json`; credits sandbox has `ledger.test.js`. No automated game test run in this audit.
