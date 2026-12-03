# SCUPH 2.0 Regression Checklist

## Build / Boot
- [x] `npm run build` passes (baseline 2026-12-03).
- [ ] `npm run dev` boots without console error.
- [ ] PWA manifest/icons load.
- [ ] Service worker registers in production build.
- [ ] No regression in offline pack generation.

## Save / Migration
- [ ] Fresh save initializes correctly.
- [ ] Existing `scuph-safari-save-v1` loads without loss.
- [ ] Older partial/malformed save falls back safely.
- [ ] `scuph-rider-v1`, `scuph-rider-session-v1`, `scuph-safari-muted` still respected.
- [ ] Reset save clears only intended keys and recreates defaults.

## Existing Modes
- [ ] eBike Route: steer/jump/fence/gap/boost/service/gate/results.
- [ ] Rush Cleanup: urgency visuals/timer/score behavior verified.
- [ ] Yard Refresh: full 4-phase flow, chaos events, truck dump, late penalty.
- [ ] Mower Maze: direct launch, swipe/queue, hedge stops, completion/scoring.
- [ ] Pack Walk: 4 dogs join, heel whistle, obstacles, scoring/tip.
- [ ] Fetch Relay: navmesh loads, 3 dogs, 6 balls, 60s, return/score.

## Progression / UI
- [ ] Coins/bones/XP/rep/streak update correctly.
- [ ] Level-up/perk selection works.
- [ ] Upgrades purchasable and capped.
- [ ] Contracts progress and reward.
- [ ] Campaign map open/owned/neighbor/flyer/dividend rules unchanged.
- [ ] Character selection persists.

## New 2.0 Surfaces
- [ ] Game Hub renders identity/progress/next challenge.
- [ ] Characters gallery works.
- [ ] Academy lessons/quizzes/badges award XP and persist.
- [ ] Community shows local/demo state when backend unavailable.
- [ ] Hall of Fame shows local/global distinction; no fake live data.
- [ ] Token page shows confirmed/pending fields and risk disclosure; no buy/tx.

## Responsive / Accessibility
- [ ] Desktop/laptop/tablet/mobile layouts.
- [ ] Touch targets >= usable size.
- [ ] Keyboard focus visible.
- [ ] Reduced-motion respected.
- [ ] No horizontal overflow.

## Release Safety
- [ ] No secrets/credentials added.
- [ ] No DNS/deploy/publish actions.
- [ ] No service-business ops/payments/Square/CRM/scheduling changes.
- [ ] No token ownership/revenue/investment claims.
