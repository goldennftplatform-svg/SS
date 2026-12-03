# Routes and Screens

This is a single-page app with internal screen state in `src/App.jsx` (`screen`), not URL routes.

## Screen Map

| Screen/state | Component | Entry | Exit | Primary purpose |
|---|---|---|---|---|
| `map` | `Region.jsx` | default, after dialogues/results/quit | dispatch job, open HQ, open board | Campaign atlas, dispatch, progress, contracts. |
| `board` | `RiderBoard.jsx` | initial if URL hash has challenge, or map button | back to map, play mode | Nickname, local/shared leaderboard, challenge links. |
| `hub` | `Hub.jsx` | map Crew & HQ button | back to map, buy/select/reset | Crew, services, upgrades, story, dev credits link. |
| `route` | `RouteGame.jsx` | dispatch for route/urgent/yard after briefing | finish to gate, quit to map | eBike travel/obstacle leg. |
| `gate` | inline JSX in `App.jsx` | after route finish | start yard service | Leg 1 receipt and service handoff. |
| `yard` | `YardJob.jsx` | after gate, or after route as service phase | finish to results flow, quit to map | Scoop-only or full yard refresh. |
| `mower` | `MowerMaze.jsx` | dispatch mower | finish to results, quit to map | Standalone lawn puzzle. |
| `walk` | `PackWalk.jsx` | dispatch walk | finish to results, quit to map | Standalone pack walk. |
| `fetch` | `FetchRelay.jsx` | dispatch fetch | finish to results, quit to map | Standalone Fetch Relay. |
| `results` | `Results.jsx` | after completion dialogue | continue to perk or map | Rewards summary. |
| `perk` | `PerkScreen.jsx` | after results when leveled up with choices | pick perk to map | Roguelite perk pick. |

## Modal/Overlay Components

| Component | Used by | Purpose |
|---|---|---|
| `Dialogue.jsx` | App | Tap-to-advance scripted dialogue overlay. |
| `Callout.jsx` | App | Short transient in-game callouts. |
| `Install.jsx` | Region | PWA install prompt/help. |

## Navigation/State Notes

- `App.jsx` owns canonical save, job config, rewards, dialogue queue, mute state.
- `briefJob(type)` gates on `open(save,city)`; mower/walk/fetch go direct; route/yard/urgent go through dialogue then route.
- `completeJob` is the central reward/save/progression transition.
- Reset save confirms via `window.confirm`, clears `scuph-safari-save-v1`, recreates fresh save/contract, returns to map.
- `TitleScreen.jsx` exists but is not currently wired into screen router. **Verified gap/candidate cleanup or reuse.**

## URL/Deep Link Behavior

- No client-side router paths. Challenge deep link uses URL hash parsed by `riders.challenge()`.
- On load, App sets initial screen to `board` if challenge hash present and valid, else `map`.
- Challenge params: `rider`, `mode`, `pts`.

## External Links

- README links to live Pages URL and SCUPH.COM.
- Hub has dev-only local sandbox link `http://127.0.0.1:8787` when `import.meta.env.DEV && VITE_CREDITS_PILOT==='1'`.
- Install component provides browser install instructions; no external navigation required.
