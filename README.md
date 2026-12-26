# SCŪPH SAFARI — The Age of Olympus

**[Play SCŪPH SAFARI](https://goldennftplatform-svg.github.io/SS/)** for free. No wallet required. Choose **On-chain · Sepolia** on the title screen to check the cartridge, save the game for offline play, or download a launcher that can recover it without GitHub.

EVERPAK EP-0001 is stored on Ethereum Sepolia, a testnet with no guaranteed lifetime. GitHub Pages serves the launcher. Both game links open the same verified cartridge and preserve their separate browser saves. [How to verify and recover the game](scripts/forever/SPECIAL.md).

**Install:** In iPhone/iPad Safari use Share → Add to Home Screen. In Android Chrome use the browser menu → Install app. After caching completes you can reopen the game offline.

**New in this build:** a full in-game dialogue cast (intro, dispatch, combo callouts, customer reactions, branch/level celebrations), a procedural **instrumental 8-bit soundtrack** — main map theme plus `route`, `yard` and `urgent` loops, with extra layers unlocking at levels 3 and 5 — generated at the reference track's ~112 BPM in E♭ minor. No vocals, no samples, no downloads. Tap-to-advance dialogue blips, scoop/coin/fanfare SFX, and a mute button are included. The map now has a campaign tracker, daily contract, next-unlock meter, activity log, animated flags/paws/sparkles and per-town customer progress rings. Streaks of 3+ clean jobs pay a bonus. Yard Jobs are now real action sprints: the knight moves and collects on contact while a departure clock threatens your pay, reputation and regulars.

**Current campaign: Age of Olympus.** Start on the interactive 20-city realm atlas. Dispatch a job, win regular customers, and secure realms on the road to Olympia. Each flag opens neighboring markets and pays six coins on future jobs. Choose your road to Olympia, reinvest spare coins in local flyers, or build out every district. The atlas is a schematic inspired by western Washington, not a navigation map. Open `release/SCUPH-SAFARI.html` for the standalone build.

> **Making the world cleaner, one scoop at a time.**

A free-to-play web game: **Paperboy meets dog-poop pickup meets a Clash-style service empire builder.** Built on the real SCŪPH brand and services — play at [SCUPH.ETH.LIMO](https://scuph.eth.limo) or [SS.AISP.LIVE](https://ss.aisp.live). Designed to show kids (and grown-ups) how a business grows from one small job done well into a real franchise — while having a blast.

**Repo name:** `SCUPH SAFARI`
**Art direction:** "DuckTales meets Looney Tunes" — vintage cartoon frogs/knights/safari crew at heraldic sunset. The provided reference images are the canonical art source; this prototype uses emoji placeholders until real art is wired into `public/assets/`.

---

## Run it

```bash
cd SCUPH-SAFARI
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5174`).

- `npm run build` → production build in `dist/`
- `npm run preview` → preview the production build

No backend, no accounts, no wallet needed to play. Progress saves in `localStorage`.

---

## What's in the prototype (v1)

- **Title → HQ hub → Route → Results → Upgrade** full loop
- **🚲 Bike Route:** ride to one client's gate, park, and clean five piles on foot. Unload at the bike to count the haul.
- **🚨 Rush Cleanup:** the same street ride at night — 2× rewards, faster bike, tighter clock.
- **🏡 Yard refresh:** after the ride, find and scoop hidden piles, mow and rake. Return to the bike when the bag fills.
- **Roguelite perk cards:** every level-up offers 3 of 8 perks (Bigger Haul, Turbo Mower, Leaf Blower 3000, Golden Scoop, Super Sniffer, Hearth Shield, Rally Timer, Combo Keeper). **Earned, never bought.**
- **6 characters** with unique perks and unlock levels (Argos the Golden, Scout the Shepherd, Cleo the Tabby, Brutus the Pit, Titan the Bulldog, Corgi Caesar)
- **The Upsell Tree:** all 6 real SCUPH services with real prices, unlocked as your reputation grows
- **Economy:** coins, bones, XP, reputation stars, day streak, franchise revenue, Clash-style HQ upgrades
- **Story + Business Lessons:** "Your First Route" → "Scūph Franchise"
- **Responsive:** touch steering, jump button and yard D-pad.

See [`docs/GDD.md`](docs/GDD.md) for the full design.

---

## How to play (controls)

**Fetch Relay:** pick a dog and tap a numbered tennis ball. Send three dogs out in parallel, then reassign each as soon as it gets home. Retrieve all six balls in 60 seconds. The park uses [Recast & Detour](https://github.com/recastnavigation/recastnavigation) through [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js): Recast builds walkable polygons excluding the hedge beds, and DetourCrowd finds routes and steers each dog around its teammates at runtime.

**Pack Walk:** start directly on the trail with Maple. Pepper, Waffles and Fern join at checkpoints. Change lanes with arrows/A/D or touch. Use Space or Heel to bunch the pack for 1.4 seconds; the whistle resets at the next obstacle. Guide every dog past squirrels and puddles and onto narrow bridges. Five clean passes complete the walk, eight award a 25-coin tip.

**Rider Club:** open the map's Rider leaderboard and pick a nickname (no email). On-time scores are saved per mode on this browser. Share a challenge link to send a friend a score to beat; links work on Pages without a backend. This is asynchronous competition, not simultaneous races. Campaign progress is local to the device.

For the optional shared top 20, apply `docs/leaderboard.sql` to a Supabase project, enable anonymous sign-ins, then set repository Actions variables `VITE_RANKS_URL` and `VITE_RANKS_KEY` (project URL and **publishable/anon** key only) and redeploy. The board uses a browser-bound anonymous session; clearing browser storage loses that identity. Scores are client-reported for friendly play, not verified prize eligibility.

The Business Profit board ranks current lifetime simulated operating profit, so a loss can lower a rider’s standing. Reapply `docs/leaderboard.sql` if upgrading an existing shared board. Real payments and payouts are outside the leaderboard.

### Olympus Companions preview

The `$SCUPH` page includes a Stage 2 preview of **Olympus Companions**, a planned 2,222-piece generative pixel collection. The art and metadata are deterministic from the token ID (`src/data/petCollection.js` and `src/game/petArt.js`); dogs and cats make up roughly 85% of the supply. The mint button is locked and the mint receipt is a mock: there is no wallet connection, payment, mint, or NFT delivery in the game.

A cross-chain sale would be a custodial order, not a swap: a buyer pays `$SCUPH` or SOL on Solana, an order service verifies the payment, and a mint service delivers the NFT on Robinhood Chain with sponsored gas. That needs a backend, a funded gas treasury, refunds and support, and legal review before it is real.

### Build Your Empire

Run `npx playwright install chromium` once, then `npm run test:e2e` to check the title screen and winning and losing dispatches on desktop and narrow touch layouts.

The reward burst sprite sheet (`public/assets/brand/olympus-burst.png`) is a 12 fps export of [pixelfx’s Collect burst](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/src/fx/pickups/collect-burst.js), recolored for Olympus. Its MIT notice ships alongside the sheet.

Daily Dispatch uses a UTC date, a shared Mower Maze layout, and a fixed 18-stripe budget. It works locally without an account. To enable ranked play and campaign backups, apply `docs/empire.sql` to the same Supabase project as `docs/leaderboard.sql`, enable email sign-up and confirmation, configure the hosted game URL as an allowed redirect, and set the two public build variables above. Do not publish a service-role key. If testing locally, use separate build variables for a test project.

Empire profiles use email sign-in and a public nickname. **Back up this campaign** imports the existing browser save into the account; **Restore cloud backup** replaces the selected browser save only after confirmation. Cloud backups are never used as ranking inputs. Ranked submissions contain only the UTC date and mower moves. The database replays those moves, derives the result and keeps one best run per account per day. Verified lifetime profit, weekly profit, margin, dispatch score, and town rankings cover those ranked runs only. Existing campaign earnings and legacy dispatch scores remain in the Business Ledger and Hall of Fame.

**eBike:** two motor-assist charges per trip (Shift or Boost). A boosted gap clear earns 25 extra points. **Mower Maze:** starts directly on the lawn. Use arrows/WASD or the direction buttons to mow until a hedge stops you. Trim every square; finish in 20 stripes or fewer for 25 extra coins.

| Action | Keyboard | Mobile |
|---|---|---|
| Start the bike dispatch | Activate Pedal button | Tap Pedal |
| Steer the auto-pedaling bike | ← → / A D | ◀ ▶ buttons |
| Jump a striped gap (+75 points) | Space | ↑ Jump |
| Walk / scoop on contact | WASD / arrows | D-pad |

**One job ticket:** clear gaps (+75), line up airborne paw badges (+50), and unload piles (+200 each). Finish service on time with 1,200 points for 25 extra coins. The service clock starts when you dismount.

---

## Project structure

```
SCUPH-SAFARI/
├── docs/GDD.md              # full game design document
├── public/assets/
│   ├── characters/          # drop character art here (placeholder now)
│   └── brand/               # logo, olympus art/sheets, etc.
├── src/
│   ├── data/gameData.js     # characters, services, upgrades, story (single source of truth)
│   ├── game/engine.js       # pure logic: scoring, rewards, save, upgrades
│   ├── components/
│   │   ├── TitleScreen.jsx
│   │   ├── Hub.jsx           # HQ: routes, crew, services, upgrades, story
│   │   ├── RouteGame.jsx     # the playable Paperboy-style route
│   │   ├── YardJob.jsx       # 4-phase full-visit yard job + chaos + combos
│   │   ├── Results.jsx
│   │   └── PerkScreen.jsx    # roguelite level-up card selection
│   ├── App.jsx              # screen router
│   └── styles.css
├── index.html
├── vite.config.js
└── package.json
```

The Olympus Companions **Field Log** (sealed lore, on-device oracle, and live
hosted chat with no key in the browser) is documented in
[`docs/FIELD_LOG.md`](docs/FIELD_LOG.md).

---

## Wiring in your existing platform tech

The architecture keeps game logic pure (`src/game/engine.js`) so your other projects plug in as adapters:

| Your tech | Where it plugs in |
|---|---|
| **Hopcity multiplayer rails** | Co-op routes, neighborhood leaderboards, crew clubs. Reuse room/matchmaking/state-sync behind a `IMultiplayerProvider`. |
| **29 Cribbage** | "Cribbage Corner" at HQ — cross-promote, win coins/bones. Wrap as a mini-game component. |
| **LTCvm basic wallet** | Optional read-only preview under $SCUPH → Wallet options. Free players never need it. |
| **Skullbond FPS server mechanics** | Authoritative netcode + anti-cheat for route leaderboards and urgent-route races. |

**Token guiding principles (future):** earn-first, cosmetic-first, no pay-to-win, no real-money gambling, kids-first compliance review before any launch. The prototype has zero token/wallet code — that's intentional.

---

## Swapping in the real art

1. Put final Olympus pixel-art sheets into `public/assets/olympus/` following `docs/OLYMPUS_ASSET_MANIFEST.md`.
2. In `src/data/gameData.js`, add an `image` field to each character (e.g. `image: '/assets/characters/sir-scoops.png'`).
3. In `Hub.jsx` / `RouteGame.jsx`, replace the emoji sprite with `<img src={char.image} />`.
4. Keep the `color`/`accent` values for card trim — they're tuned to the sunset palette.

---

## Brand truth used in-game

- Company: **Scūph** (Maple Valley, WA) — dog waste removal & pet care
- Certified crew member = **Scūphr**
- Real services & prices: Waste Removal $40, Waste Care/Litter $25, Pet Walking $25, Boarding/Daycare $35, House Sitting $80/night, Complete Care Bundle $149/week
- Urgent service: "Emergency Poop Cleanup" — 2× base + $10, 2-hour contact guarantee
- Promise: *"Making the world cleaner, one scoop at a time."*
