# Deployment Guide

## Verified Deployment Model

SCUPH SAFARI is a static Vite build deployed to GitHub Pages by GitHub Actions.

- **Workflow:** `.github/workflows/pages.yml` (`Publish installable game`)
- **Triggers:** push to `main`, `workflow_dispatch`
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`
- **Concurrency:** group `pages`, `cancel-in-progress: false`
- **Environment:** `github-pages`

## Build Steps (from workflow)

1. `actions/checkout@v4`
2. `actions/setup-node@v4` with Node 22 and npm cache
3. `npm ci`
4. `npm run build` with env:
   - `VITE_RANKS_URL: ${{ vars.VITE_RANKS_URL }}`
   - `VITE_RANKS_KEY: ${{ vars.VITE_RANKS_KEY }}`
5. `actions/configure-pages@v5`
6. `actions/upload-pages-artifact@v3` path `dist`
7. `actions/deploy-pages@v4`

## Local Build

```bash
cd SCUPH-SAFARI
npm install
npm run dev
npm run build
npm run preview
```

Build outputs:
- `dist/` - production web app, service worker, assets.
- `release/SCUPH-SAFARI.html` - packed offline single-file edition.

## PWA / Caching Notes

- `scripts/build-worker.mjs` generates `dist/sw.js` after Vite build.
- Cache name includes scope + hash of precached files.
- Precached: root/index/manifest/logo/icons and built JS/CSS assets detected from HTML; also adds all JS assets in dist/assets.
- Fetch strategy: cache-first for same-scope GET; navigate requests fall back to cached `./index.html`.
- Update flow: SW checks update on load and hourly; posts `scuph-update` message; client reloads.

## Configuration / Secrets

### Required for core game
None. Core gameplay runs static with localStorage.

### Optional shared leaderboard
Set repository Actions **variables** (not secrets in code) used at build:
- `VITE_RANKS_URL` - Supabase project URL
- `VITE_RANKS_KEY` - Supabase publishable/anon key only

Also apply `docs/leaderboard.sql` in Supabase and enable anonymous sign-ins. **Do not use service_role keys.**

### Local credits sandbox (not Pages)
Server-side env vars in local shell/process:
- `SQUARE_SANDBOX_TOKEN`
- `SQUARE_SANDBOX_LOCATION`
- optional `SCUPH_LEDGER_DB`

Optional dev-only game link: `VITE_CREDITS_PILOT=1` for Vite dev.

## Deployment Checklist

- [ ] Confirm `main` is clean and intended commit is pushed.
- [ ] Run `npm run build` locally if possible.
- [ ] Confirm Pages workflow green.
- [ ] Verify install prompt/manifest on mobile browsers.
- [ ] Verify service worker updates do not trap old cache badly.
- [ ] If leaderboard enabled, verify anon auth/RLS/RPC and no secret keys exposed.
- [ ] Verify `release/SCUPH-SAFARI.html` opens offline for standalone distribution.

## Rollback

- Revert offending commit on `main` and push; Pages workflow redeploys.
- For urgent rollback, redeploy prior known-good commit via workflow dispatch from that commit/ref if configured.

## Audit Observations

- GitHub Pages latest run was reported successful in prior context; not independently verified by API.
- No environment files with secrets found in game repo; root `.env.example` contains names only.
- `dist/`, `release/`, `node_modules/` are build/runtime artifacts and should not be handoff-packaged as source secrets.
