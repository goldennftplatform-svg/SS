# Game Mechanics

## Core Loop (Verified)

1. **Map dispatch:** Player selects open city on South Sound atlas and launches a mode (`route`, `urgent`, `yard`, `mower`, `walk`, `fetch`).
2. **Mode play:** Player completes mode-specific objective under constraints (time, mistakes, stripes, obstacles, balls).
3. **Scoring/rewards:** `App.completeJob` computes rewards via `scoreRoute` or `scoreYardJob`, applies bonuses/penalties, updates save, contract, territory progress, streak, records.
4. **Results/perk:** Results screen shows stars/coins/xp/rep/bones/contract bonus; level-up may trigger perk selection.
5. **Progression:** Spend coins on HQ upgrades, unlock characters/services/story by level, expand campaign map by earning regulars and establishing branches.

## Modes

### eBike Route / Rush Cleanup (`RouteGame.jsx`, `rideRenderer.js`)
- **Goal:** Ride to customer gate, clear gaps, avoid work-fence hits, collect brass paws, then park and perform service.
- **Controls:** Left/right steer, Space jump, Shift/Boost assist. Touch buttons for mobile.
- **Mechanics:** Auto-pedaling forward; 2 assist charges, 2s boost; hop buffering; 3 gaps with paw lanes; fences with left/right openings; contact bursts and hit feedback.
- **Scoring:** Gap clear +75, brass paw +50, boosted gap clear bonus +25 in ride points; mistakes add delay (`min(4, mistakes)`) affecting service budget. Route receipt combines ride + delivered piles*200.
- **Rush:** `urgency=true` increases speed/clearance parameters; visual night treatment; scoreRoute supports 2x coin multiplier (see inventory note for wiring verification).

### Yard Job / Scoop Service (`YardJob.jsx`)
- **Goal:** Complete yard service before departure clock. Scoop-only after route or full 4-phase yard refresh.
- **Phases:** Find, Scoop, Mow, Rake (full yard) or scoop-only variant.
- **Mechanics:** Player movement, pickup radius, truck unload, combo window, chaos events (sprinkler/dog/gust), phase bonuses, departure timer. Perks alter behavior (magnet bag, turbo mower, leaf blower, golden scoop, super sniffer, hearth shield, rally timer, combo keeper).
- **Penalty:** Late finish halves coins, reduces XP, -0.3 rep delta, loses a regular customer.

### Mower Maze (`MowerMaze.jsx`)
- **Goal:** Mow every grass square by sliding until hedge/fence.
- **Controls:** Arrow/WASD/buttons, swipe, queued turn.
- **Mechanics:** 6x6 lawn layout mirrored by city parity; obstacles fixed; move count/fuel budget (`26 - min(4, level-1)`); efficiency scoring.
- **Reward:** 25-coin tip if service points reach 1200 target (`!late && servicePoints>=1200`).

### Pack Walk (`PackWalk.jsx`)
- **Goal:** Guide expanding dog pack through 9 obstacles; finish with enough clean passes.
- **Controls:** Tap/arrow/A/D lane change; Space/Heel button whistle.
- **Mechanics:** 4 dogs join over checkpoints; formation width based on active dogs; heel compresses pack for 1.4s, resets on next obstacle; obstacle types puddle/squirrel/bridge with lane rules.
- **Reward:** Clear threshold 5/9, perfect-ish tip threshold 8/9 gives +25 coins.

### Fetch Relay (`FetchRelay.jsx`, `fetchPark.js`)
- **Goal:** Retrieve all 6 balls in 60 seconds using 3 dogs.
- **Controls:** Select dog, select ball, assign; reassign after return.
- **Mechanics:** Recast navmesh generated over 21x15 grid excluding hedge beds; DetourCrowd steers 3 agents with separation/radius/speed params. Dogs fetch assigned ball and return to kennel.
- **Reward:** 6/6 gives +25 coin tip and high score based on time/points.

## Scoring and Economy (`engine.js`)

- **Route score:** stars by performance (>=0.93:3, >=0.68:2, else 1), base coins `35 + performance*70`, urgency x2, waveTips +10, xp `30 + performance*55`, bones 1 on 3 stars.
- **Yard score:** stars same thresholds; coins `(50 + performance*85)*(1 + perks.length*0.05)`; xp `45 + performance*70`; bones 2/1/0; yard flag.
- **Leveling:** `XP_PER_LEVEL = 100 + (level-1)*60`; level-up unlocks characters/services at matching unlock levels.
- **Contracts:** rotating city/type contract; progress by stars; completion grants reward and replacement contract.
- **Campaign:** regular customers per city; quality jobs add stars+special bonus; branch ownership opens neighbors; dividend `ownedBranches * 6`; flyers cost 45 for +1 regular where eligible.
- **Records:** `routeRecords` keyed by `${city}:${type}` stores best points; legacy records may include older formulas (README note).

## Difficulty/Skill Signals (Verified)

- Fence openings alternate and require lane discipline.
- Gap timing + optional brass paw alignment adds skill ceiling.
- Boost management (2 charges) creates route optimization.
- Yard combo window and chaos events reward movement/planning.
- Mower has finite stripe budget and sliding movement puzzle.
- Pack Walk adds formation management/heel timing.
- Fetch Relay adds assignment/scheduling under concurrent agent movement.

## Assumptions / Unverified

- Exact balance feel (fun/difficulty) not playtested in this audit.
- Mobile touch ergonomics verified only by code presence, not device QA.
- Determinism: Fetch/Recast and some random elements may vary by runtime; not profiled.
