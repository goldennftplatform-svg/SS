# SCUPH 2.0 Roadmap

## Guardrails
- Preserve all existing playable modes: eBike Route/Rush Cleanup, Yard Refresh, Mower Maze, Pack Walk, Fetch Relay.
- Preserve save keys and backward compatibility; migrate old saves without data loss.
- No payment/Square/CRM/scheduling/franchise ops. No token purchase/transaction flow. No fake live data.
- Keep deployment static/PWA compatible; do not publish.

## Sprint 0 - Audit (complete baseline)
- [x] Inspect repo, build, scripts, deploy, assets, saves, backend, PWA.
- [x] Record baseline build pass / missing tests.
- [x] Create audit, roadmap, regression checklist docs.
- [ ] Capture baseline screenshots (defer until UI stable; record gap if not captured).

## Sprint 1 - Visual Foundation / Game Hub
- Build SCUPH design tokens, typography, buttons/cards/modals/nav/progress/notification primitives.
- Create immersive hub with player identity, XP/level, currencies, campaign/achievement summary, next challenge.
- Navigation: Play, Campaign Map, Characters, Academy, Community, Hall of Fame; compact profile.
- Keep SCUPH logo as asset; create SCUPH King mascot presentation (asset placeholder if art missing).

## Sprint 2 - Game Polish
- Add mode briefs/instructions, pause/retry/finish states, clearer HUD/feedback, best-score display, replay.
- Improve controls/mobile layout without changing core scoring physics unless documented.
- Verify urgency/rush scoring wiring; fix only with evidence.

## Sprint 3 - Campaign Map
- Preserve 20-city South Sound map/progression/unlocks.
- Upgrade city node presentation, mission indicators, rewards, locked/completed states.
- Add mission variety metadata/presentation using existing mode mechanics; no fake geography.

## Sprint 4 - Characters / Progression
- Character gallery: portrait, name, personality, bio, specialty, unlock, selection, mastery/progress.
- XP/level-up feedback, achievements, lifetime stats, personal bests.
- Save migration for new fields; keep old save intact.

## Sprint 5 - Academy
- Learning paths/modules A-G with lesson, illustrated example, practical explanation, quiz, scenario, badge, XP.
- Educational disclaimer; no official company pricing/policy claims.

## Sprint 6 - Community / Hall of Fame
- Community hub: character gallery, challenge board, meme showcase concept, achievements/share cards.
- Leaderboards: preserve Supabase integration; show local/demo state when unavailable; never fake live data.
- Sanitize/moderate any user-submitted text; no unsafe HTML.

## Sprint 7 - Token Info
- Separate $SCUPH info page: independent community meme coin, Solana, confirmed/pending fields only.
- Include selected token settings (1B supply, 6 decimals, fair launch, fixed supply, revoke mint authority after mint). Mark unconfirmed fields pending.
- Clear risk disclosure; no buy button, no price predictions, no wallet tx, no ownership/revenue claims.

## Sprint 8 - QA / Delivery
- Run build/tests/smoke checks; mobile/PWA/console/pass regression checklist.
- Create implementation report, test results, deployment guide; capture required screenshots or document blockers.
- Final report with honest incomplete items and approval needs.
