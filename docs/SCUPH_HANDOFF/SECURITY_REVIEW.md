# Security Review

**Scope:** Static SCUPH-SAFARI game, optional Supabase leaderboard, local credits sandbox. Read-only audit; no secrets exposed.

## Findings Summary

| Severity | Finding | Status | Evidence |
|---|---|---|---|
| Medium | Client-reported leaderboard scores | Known/accepted design | `riders.js`, `README.md`, `leaderboard.sql` |
| Medium | Local progression/save is client-editable | Expected for offline casual game | `engine.js` localStorage save |
| Low | Anonymous browser-bound identity loss on storage clear | Documented behavior | `README.md`, `riders.js` |
| Low | Challenge links contain nickname/mode/score in URL hash | Acceptable but privacy-aware | `riders.js` |
| Low | Service worker/cache staleness risk | Mitigated partially | `main.jsx`, `build-worker.mjs` |
| Low | Local credits sandbox SQLite file present in tools dir | Dev artifact; exclude from handoff | `tools/credits-sandbox/pilot.sqlite` |
| Info | No hardcoded production secrets found in game source | Verified by grep/read | env names only in docs/config |
| Info | Dev-only sandbox link guarded by DEV+env flag | Acceptable | `Hub.jsx` |

## Detailed Notes

### 1. Secrets / Credentials Handling
- **Verified:** Game uses `import.meta.env.VITE_RANKS_URL` and `VITE_RANKS_KEY` for optional leaderboard. README/workflow indicate publishable/anon key only.
- **Verified:** No `.env` files with values found in `SCUPH-SAFARI`; workspace root has `.env.example` with empty names only.
- **Verified:** Credits sandbox reads server env vars `SQUARE_SANDBOX_TOKEN`, `SQUARE_SANDBOX_LOCATION`, optional `SCUPH_LEDGER_DB`; secrets are not VITE_*.
- **Recommendation:** Keep all secrets in deployment secret manager / local shell env; never commit `.env*` values. Ensure Supabase service_role key is never used client-side.

### 2. Data Privacy
- Core game stores progress locally in browser storage; no account required.
- Rider Club nickname is user-entered; validation limits to 2-16 chars `[A-Za-z0-9][A-Za-z0-9 _-]{1,15}`.
- Challenge URLs include nickname/mode/points in hash. Hash is not sent to server by default HTTP request, but can be shared/copied by user.
- Shared leaderboard uses anonymous Supabase auth; identity tied to browser storage.

### 3. Leaderboard Integrity
- Scores are client-reported. README states "Scores are client-reported for friendly play, not verified prize eligibility."
- SQL enforces mode allowlist, nickname format, points range 0-1425, and per-user per-mode row via RPC upsert with greatest(points).
- **Risk:** motivated users can submit fabricated scores within constraints. Acceptable for casual leaderboard; not acceptable for prizes.

### 4. PWA / Supply Chain / Runtime
- Service worker caches same-scope assets; fetch falls through to network on miss. Cache is hashed by build.
- External fonts loaded from Google Fonts in `index.html`; this creates third-party request at runtime/first load. For strict offline/privacy, self-host fonts.
- `recast-navigation` WASM/JS assets are bundled; pack-offline script inlines JS chunks as data URLs. Large package surface area; keep dependencies updated.

### 5. Credits Sandbox (Local Pilot)
- Separate Node app under `tools/credits-sandbox`; not deployed to GitHub Pages. Uses official Square SDK, SQLite, ethers wallet signature flow, Sepolia chain constant.
- `pilot.sqlite` exists - local runtime data; may contain test entries. Exclude from public handoff zip.
- Portal binds to local workflow per README; review CORS/auth/origin checks before any non-local exposure. Not audited for production.

### 6. Exclusions / Redactions Applied

- No secret values copied.
- No `.env*` value files included.
- No keys/credentials/wallet private keys included.
- Handoff zip excludes `.git`, `node_modules`, `dist`, `release`, `.env*`, keys/credentials/secrets, `pilot.sqlite`.

## Recommended Hardening (SCUPH 2.0)

- Add server-authoritative score submission if prizes/competitive integrity matter.
- Add privacy notice for nickname/leaderboard/challenge links.
- Self-host fonts and pin/cache critical assets for deterministic offline behavior.
- Add CSP/report-only in hosting layer where possible (GitHub Pages limits headers; consider alternate hosting for stricter controls).
- Add dependency audit in CI (`npm audit`/SCA) and periodic updates.
- Add automated smoke tests for save migration, mode completion, and PWA install/update.
