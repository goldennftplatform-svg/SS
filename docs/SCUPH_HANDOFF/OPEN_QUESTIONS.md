# Open Questions

## Product / Gameplay

1. **Title screen intent:** `TitleScreen.jsx` exists but is not routed. Should SCUPH 2.0 restore a title/splash flow or remove dead component?
2. **RoutePanel in Hub:** `Hub.jsx` defines `RoutePanel` but never renders it. Legacy or planned feature?
3. **Urgency scoring wiring:** `scoreRoute` supports urgency x2 coins, but route completion payload/wiring should be verified end-to-end. Is Rush Cleanup intended to pay 2x in all reward paths?
4. **Score cap in challenge links:** `riders.js` rejects `pts > 1425`. Is this cap still valid with new modes/scoring changes?
5. **Legacy records semantics:** README notes old mower records may include ride-inclusive points. Should SCUPH 2.0 migrate/normalize `routeRecords`?
6. **Character perk effects:** Several character `perkEffect` fields exist in data; not all are clearly consumed in gameplay logic. Which are active, cosmetic, or planned?
7. **Story seen tracking:** `storySeen` exists in save defaults but story UI appears level-based. Is `storySeen` needed?
8. **Mode balance targets:** What are intended completion rates, session length, and difficulty curves for Mower/Pack Walk/Fetch Relay?

## Leaderboard / Backend

9. **Supabase project ownership:** Who owns the intended production Supabase project and where are `VITE_RANKS_URL`/`VITE_RANKS_KEY` managed?
10. **Leaderboard moderation:** Any need for nickname filtering/reporting/admin removal beyond format validation?
11. **Anti-cheat expectation:** Is client-reported casual board sufficient, or does SCUPH 2.0 require authoritative scoring?
12. **Identity model:** Anonymous browser session is current. Should 2.0 support account linking, family profiles, or cross-device sync?

## Deployment / Platform

13. **Canonical live domain:** GitHub Pages URL is in README; is there a custom SCUPH.COM subdomain planned?
14. **PWA update UX:** Current SW reloads on update message. Is immediate reload acceptable during gameplay?
15. **Offline scope:** Should offline include all brand art/audio/fonts, or allow online-first enhancements?
16. **Asset budget:** Large PNG brand images exist. Should 2.0 optimize/compress/convert to WebP/AVIF and lazy-load?

## Credits / Monetization / Legal

17. **Credits sandbox future:** Is `tools/credits-sandbox` a prototype for real rewards, or should it remain isolated/dev-only?
18. **Prize eligibility/compliance:** If real prizes/cash value are considered, what jurisdictions/age gates/legal review apply?
19. **Square integration source of truth:** Sandbox README asks for existing Square/Rails repo and payment model. Where is that system?

## SCUPH 2.0 Handoff

20. **Source-of-truth design assets:** Which character art files/map the final canonical crew? `CHARACTER_ART` is all null.
21. **Audio direction:** Keep procedural chiptune only, or add licensed music/SFX pipeline?
22. **Analytics:** Any privacy-safe analytics desired (installs, retention, mode completion) while keeping kid/family trust?
23. **Testing target:** Minimum QA matrix/devices/browsers and acceptance criteria for 2.0 release?
