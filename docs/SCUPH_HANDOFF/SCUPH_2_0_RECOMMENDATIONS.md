# SCUPH 2.0 Recommendations

## Priority 0 - Preserve / Stabilize

1. **Preserve core identity and fun loops.** Keep eBike ride→park→service, Mower Maze standalone puzzle, Pack Walk formation skill, and Fetch Relay parallel assignment. These modes are already distinct.
2. **Lock save compatibility.** Version save schema explicitly (`saveVersion`) and add migration for `routeRecords`, contract shapes, and legacy mower scores.
3. **Clarify scoring contracts.** Add typed/JSDoc payload schemas for each mode `onFinish` and a single scoring adapter in `App`/`engine`. Verify Rush Cleanup urgency multiplier end-to-end.
4. **Remove dead or wire intentionally.** Decide on `TitleScreen.jsx` and unused `RoutePanel` in `Hub.jsx`; dead code creates handoff ambiguity.

## Priority 1 - Game Feel / Polish

1. **Onboarding pass.** Short first-time tutorial cards per mode; current game has depth but relies on text prompts.
2. **Feedback consistency.** Standardize success/fail/bonus cues across modes (audio, VFX, haptics where supported, score receipt).
3. **Difficulty ramp.** Add explicit per-mode difficulty curves and city modifiers; expose “recommended” mode on map based on player level/contract.
4. **Accessibility.** Add reduced-motion toggles beyond media query where possible, color contrast checks, larger touch targets, and screen-reader labels for key HUD elements.
5. **Mobile performance.** Audit Canvas resolution, DOM overlays, and Recast navmesh initialization cost on low-end phones. Consider lazy-loading Fetch Relay/Recast bundle.

## Priority 2 - Architecture / Maintainability

1. **Modularize App orchestration.** `App.jsx` is central but dense; extract mode completion adapters, progression reducers, and dialogue orchestration.
2. **Introduce typed domain models.** TypeScript or JSDoc typedefs for Save, Rewards, JobConfig, ModeResult, Character, Contract. Prevent payload drift.
3. **Automated tests.** Add unit tests for engine scoring/progression/migrations, region graph rules, rider challenge parsing, and contract logic. Add smoke E2E for mode start/complete/reset.
4. **Asset pipeline.** Convert large PNGs to optimized formats, generate responsive sizes, and define runtime fallback strategy. Wire `CHARACTER_ART` when final art is approved.
5. **PWA hardening.** Add update banner ("New version ready") instead of immediate reload during active play; test SW cache invalidation carefully.

## Priority 3 - Platform / Growth

1. **Leaderboard 2.0.** If keeping casual: add moderation, rate limiting, and clearer "unverified" labeling. If competitive/prized: move to server-authoritative score submission and signed runs.
2. **Cross-device progression.** Optional account/profile sync; preserve local-first no-login default.
3. **Analytics with privacy.** Minimal privacy-safe eventing: mode start/complete, quit, install, retention, performance. No unnecessary PII.
4. **Content cadence.** Seasonal South Sound events, new neighborhoods, cosmetic unlocks, and challenge contracts - all earnable/free-first.

## SCUPH 2.0 Suggested Milestones

| Milestone | Scope | Exit criteria |
|---|---|---|
| M1 - Audit Baseline | Preserve current gameplay, add schema/versioning/tests | Save migration tests pass; no gameplay regressions in 6 modes |
| M2 - UX Polish | Tutorial, accessibility, UI consistency, mobile QA | First-play completion improves; no critical accessibility blockers |
| M3 - Platform | Optional backend/profile/leaderboard hardening | Chosen identity model implemented; leaderboard policy documented |
| M4 - Content/Launch | New art/audio/content pipeline, release QA | Installable PWA release candidate with rollback plan |

## Do-Not-Regress List

- SCUPH.COM brand, Scūphr terminology, real services/prices.
- Free-to-play, earn-first progression.
- Local save/offline-friendly play.
- Mower Maze distinct from eBike.
- Pack Walk and Fetch Relay as skill-based standalone experiences.
- No exposed secrets/credentials in client builds.
