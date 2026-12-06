# Warmarch

A two-base lane battle game for the browser. Each side has a builder who raises buildings in its courtyard. Every 20 seconds each building sends soldiers marching at the enemy. Kills pay gold, gold buys more buildings and upgrades, and the first side to lose every building loses.

## Play

Open `index.html` in a browser. No build step, no dependencies.

Each side has its keep at the far end of the map, with the build courtyard in front of it and the open battlefield between the courtyards.

## Controls

- **1–8** or click a card: choose a building, then click a tile in your blue courtyard
- **Click a building**: see its stats, upgrade (**U**) or sell (**X**)
- **Click empty courtyard**: move your builder
- **Space**: pause · **Esc**: cancel · speed button: 1× / 2× / 3×

## Buildings

| Building | Cost | Sends each wave |
|---|---|---|
| Barracks | 100 | 2 Footmen (melee) |
| Archery Range | 120 | 2 Archers (ranged) |
| Stable | 180 | 1 Knight (fast, armoured) |
| Mage Tower | 220 | 1 Mage (splash damage) |
| Temple | 160 | 1 Cleric (heals allies) |
| Siege Workshop | 260 | 1 Catapult (long range, ×3 vs buildings) |
| Watchtower | 140 | — shoots attackers |
| Market | 120 | — extra gold every wave |

Each building upgrades twice (stronger unit tier). The Blacksmith sells global Weapons and Armor upgrades.

## Code

- `src/config.js` — balance numbers and layout
- `src/game.js` — simulation (units, combat, waves, economy)
- `src/ai.js` — computer opponent (uses the same commands as the player)
- `src/render.js` — canvas drawing
- `src/main.js` — input, HUD and game loop
