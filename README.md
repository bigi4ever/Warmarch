# Warmarch

A two-base lane battle game for the browser. Each side has a builder who raises buildings in its courtyard. Every 20 seconds each building sends soldiers marching at the enemy. Kills pay gold, gold buys more buildings and upgrades, and the first side to lose every building loses.

## Play

Open `index.html` in a browser. No build step, no dependencies.

Each side has its keep at the far end of the map, with the build courtyard in front of it and the open battlefield between the courtyards.

## Languages

The game is available in English and Hebrew (right-to-left). Switch with the language button in the top bar or on the start screen; the choice is remembered. Text lives in `src/i18n.js`.

## Setup

Before the battle each side places its keep (2×2 tiles) anywhere in its 7×12 territory: at the back behind its buildings, in the middle to build around it, or at the front as a shield. The computer picks its spot hidden in the fog. When both keeps stand, a three-second countdown starts the battle.

## Controls

- **A / D** or arrow keys, **drag** the map (mouse or finger), mouse wheel, or click the **minimap**: move the camera along the road
- **1–9, 0, −** or click a card: choose a building, then click a tile in your blue courtyard
- **Click a building**: see its stats, upgrade (**U**) or sell (**X**)
- **H** / Base button: jump to your base · **F** / Front button: jump to your front line
- **Space**: pause · **Esc**: cancel · speed button: 1× / 2× / 3× · Sound button: mute

The map is three screens long. The enemy base starts hidden in fog; your soldiers, buildings and builder reveal what is around them, and explored ground stays dimly visible.

## Buildings

| Building | Cost | Sends each wave |
|---|---|---|
| Barracks | 100 | 2 Footmen (melee, shield) |
| Archery Range | 120 | 2 Archers (ranged) |
| Pike Yard | 130 | 2 Spearmen (2.5× damage to riders) |
| War Lodge | 200 | 1 Berserker (fast, hits hard, no armour) |
| Stable | 180 | 1 Knight (fast, armoured rider) |
| Mage Tower | 220 | 1 Mage (splash damage) |
| Temple | 160 | 1 Cleric (heals allies) |
| Gryphon Aerie | 320 | 1 Gryphon Rider (flies over buildings) |
| Siege Workshop | 260 | 1 Catapult (long range, ×3 vs buildings) |
| Watchtower | 140 | — shoots attackers |
| Market | 120 | — extra gold every wave |

Each building upgrades twice (stronger unit tier). The Blacksmith sells global Weapons and Armor upgrades.

## Code

- `src/config.js` — balance numbers and layout
- `src/i18n.js` — English and Hebrew text
- `src/game.js` — simulation (units, combat, waves, economy, fog of war)
- `src/ai.js` — computer opponent (uses the same commands as the player)
- `src/audio.js` — sound effects synthesised with Web Audio
- `src/sprites-buildings.js` — building and castle art
- `src/sprites-units.js` — soldier art
- `src/render.js` — terrain, camera, fog and effects
- `src/main.js` — input, camera, HUD, minimap and game loop
