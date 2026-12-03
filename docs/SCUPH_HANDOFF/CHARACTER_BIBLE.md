# Character Bible

Source of truth: `src/data/gameData.js`, `src/data/dialogue.js`, `src/components/CharacterSprite.jsx`, `src/components/BlockArt.jsx` (where used).

## Player Crew / Characters

| ID | Name | Title | Unlock | Perk (data) | Gameplay effect in data | Visual |
|---|---|---:|---:|---|---|---|
| `sir-scoops` | Sir Scoops-a-Lot | The Knight Scūphr | 1 | Wide scoop radius. Slow, steady, thorough. | `scoopRadius:1.6, speed:0.9` | Emoji sprite `🗡️`; custom `ScoopKnight` art in some screens; `CHARACTER_ART` null. |
| `hopscotch` | Hopscotch Hound | The Pointer | 2 | Sniffs out hidden piles and hazards early. | `visibility:1.5, speed:1.0` | `🐕`; CHARACTER_ART null. |
| `duchess-litterly` | Duchess Litterly | The Cat Whisperer | 3 | Litter-box combo bonus. Cats stay calm. | `litterBonus:2, speed:1.0` | `🐈`; CHARACTER_ART null. |
| `sir-wags` | Sir Wags-a-Lot | The Walker | 4 | Friendly dogs wave back — double walking tips. | `waveTips:2, speed:1.05` | `🐕‍🦺`; CHARACTER_ART null. |
| `sir-hearthguard` | Sir Hearthguard | The House Knight | 5 | Overnight shield protects your combo streak. | `comboShield:true, speed:0.95` | `🏰`; CHARACTER_ART null. |
| `captain-sunbeam` | Captain Sunbeam | The Rally Leader | 6 | Speed burst on the final stretch. Leads the crew. | `finalSpeed:1.5, speed:1.1` | `🦁`; CHARACTER_ART null. |

## Dialogue Speakers (`data/dialogue.js`)

| Speaker key | Display name | Role/voice | Notes |
|---|---|---|---|
| `narrator` | THE FIELD LOG | Story/campaign narration | Intro, legendary, level-up flavor. |
| `scoops` | SIR SCOOPS-A-LOT | Lead knight Scūphr | Confident, playful heroic voice. |
| `hopscotch` | HOPSCOTCH HOUND | Crew | Map/hub flavor. |
| `duchess` | DUCHESS LITTERLY | Crew | Cat/litter flavor. |
| `wags` | SIR WAGS-A-LOT | Crew | Defined as speaker; limited/no direct script lines observed. |
| `hearthguard` | SIR HEARTHGUARD | Crew | Defined; limited/no direct script lines observed. |
| `captain` | CAPTAIN SUNBEAM | Crew leader | Branch/campaign encouragement. |
| `customer` | YOUR CUSTOMER | Service recipient | Reactions, job setup. |
| `mascot` | A VERY SMALL PILE | Comic antagonist/motif | Humor; hazard/personality lines. |
| `dispatch` | DISPATCH RADIO | Operational instructions | Mission briefings, contract, warnings. |

## NPC/World Entities (Gameplay)

| Entity | Appears in | Behavior | Notes |
|---|---|---|---|
| Work fences | eBike Route | Require passing through opening side | Collision causes mistake/delay. |
| Road gaps | eBike Route | Jumpable hazards with brass paw lane bonus | Timing/position skill. |
| Brass paws | eBike Route | Airborne collectible lane marker | Bonus points. |
| Customer/home | Route/Yard/Region | Service target and narrative recipient | Gate/house context. |
| Yard chaos: sprinkler, loose dog, leaf gust | YardJob | Combo/time/interaction events | Hearth shield/combo keeper perks interact. |
| Pack Walk dogs: Maple, Pepper, Waffles, Fern | PackWalk | Join pack over time; formation width matters | Distinct coat/pull/pace values. |
| Fetch Relay dogs: Maple, Pepper, Fern | FetchRelay | DetourCrowd agents fetch balls | Colors/names in component. |
| Tennis balls / kennels / hedge beds | FetchRelay | Assignment targets, return points, nav obstacles | Defined in `fetchPark.js`. |

## Brand / Terminology (Must Preserve)

- **SCUPH.COM / Scūph / Scūphr** branding and terminology.
- **Promise:** “Making the world cleaner, one scoop at a time.”
- **Real services/prices:** Waste Removal $40, Waste Care/Litter $25, Pet Walking $25, Boarding/Daycare $35, House Sitting $80/night, Complete Care Bundle $149/week.
- Maple Valley origin/South Sound takeover framing; Olympia campaign goal.

## Canon Gaps / Assumptions

- Full character backstories beyond short titles/perks are not defined in code; GDD has broader flavor.
- Several speakers exist without extensive script coverage (`wags`, `hearthguard`) - **content expansion opportunity, not a bug claim**.
- `CHARACTER_ART` mappings are null; emoji/fallback sprites are canonical in current runtime.
