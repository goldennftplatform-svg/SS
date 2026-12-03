# Olympus Art Manifest

## Pipeline
- **Format**: SVG placeholders now (crisp, small); replace with PNG sprite sheets for final art.
- **Rendering**: `image-rendering: pixelated;` / nearest-neighbor in CSS. Do not scale with smoothing.
- **Grid**: 32x32 base tile; character portraits 64x64; sprites 32x32 or 32x48; UI icons 16x16/24x24.
- **Palette**: Obsidian #101010, Lime #84F000, Imperial Gold #FFC53D, Marble Ivory #FFF1D2, Roman Crimson #B51E32, Olympus Purple #603B91, Aegean Blue #2458A6, Sunset Orange #FF8736, Forest Green #28633B.
- **Signature hero**: Golden retriever, black pixelated "Deal With It" sunglasses, white/lime checkerboard reflections, golden laurel crown, flowing crimson Roman cape.

## Directory
- `public/assets/olympus/characters/` - character portraits/sprites
- `public/assets/olympus/items/` - collectibles, tools, powerups, artifacts
- `public/assets/olympus/ui/` - icons, badges, frames
- `public/assets/olympus/backgrounds/` - layered realm backgrounds/parallax
- `public/assets/olympus/sheets/` - final sprite sheets

## Characters (IDs preserved for save compatibility)
| ID | Olympus Name | Role | File | Status |
|---|---|---|---|---|
| sir-scoops | Argos the Golden | Signature hero golden retriever | `characters/argos-golden.svg` | placeholder |
| hopscotch | Scout the Shepherd | German shepherd scout | `characters/scout-shepherd.svg` | placeholder |
| duchess-litterly | Cleo the Tabby | Orange tabby cat oracle | `characters/cleo-tabby.svg` | placeholder |
| sir-wags | Brutus the Pit | White pit bull champion | `characters/brutus-pit.svg` | placeholder |
| sir-hearthguard | Titan the Bulldog | Bulldog guardian | `characters/titan-bulldog.svg` | placeholder |
| captain-sunbeam | Corgi Caesar | Corgi rally leader | `characters/corgi-caesar.svg` | placeholder |

## Additional Required Cast (asset slots)
| Slot | Description | File | Status |
|---|---|---|---|
| dachshund-messenger | Dachshund messenger | `characters/dachshund-messenger.svg` | placeholder |
| owner-greek | Classical Greek pet owner | `characters/owner-greek.svg` | placeholder |
| owner-roman | Classical Roman pet owner | `characters/owner-roman.svg` | placeholder |

## Items
| ID | Name | File | Status |
|---|---|---|---|
| waste-relic | Pet waste collectible/relic | `items/waste-relic.svg` | placeholder |
| scoop-tool | Legendary scooper tool | `items/scoop-tool.svg` | placeholder |
| waste-bag | Bright green waste bag | `items/waste-bag.svg` | placeholder |
| laurel-reward | Laurel reward | `items/laurel-reward.svg` | placeholder |
| ambrosia-coin | Coin/currency | `items/ambrosia-coin.svg` | placeholder |
| bone-relic | Bone/currency relic | `items/bone-relic.svg` | placeholder |

## Realms (background slots)
| Realm | Maps to existing area | File prefix | Status |
|---|---|---|---|
| Gardens of Olympus | Oak Lane / early route | `backgrounds/gardens-olympus` | slot |
| Roman Colosseum | Birch Bend / challenge | `backgrounds/roman-colosseum` | slot |
| Forgotten Temple | Fox Hollow | `backgrounds/forgotten-temple` | slot |
| Valley of the Gods | Sunset Estates | `backgrounds/valley-gods` | slot |
| Golden Acropolis | Campaign mid/high | `backgrounds/golden-acropolis` | slot |
| Midnight Kingdom | Emergency/night/urgent | `backgrounds/midnight-kingdom` | slot |
| Imperial Courtyard | Yard/service hub | `backgrounds/imperial-courtyard` | slot |
| Throne of Hercules | Olympia/finale | `backgrounds/throne-hercules` | slot |

## Naming
- kebab-case files, stable IDs in code.
- Sprite sheet convention: `<name>-sheet.png` with `<name>.json` frame map (future).


## Sprite Sheet Frame Maps (added)
- Character sheets: `public/assets/olympus/sheets/<name>.json` (128x192, 32x48 frames, idle/walk/run/victory). Replace `<name>-sheet.png` with final pixel art.
- Item sheet: `public/assets/olympus/sheets/olympus-items.json` (128x64, 32x32 frames).
- Runtime currently uses SVG portraits/placeholders; frame maps are ready for a sprite-sheet renderer when final PNG sheets land.
