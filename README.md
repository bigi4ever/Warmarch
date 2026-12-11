# Warmarch

A two-base lane battle game for the browser. Each side has a builder who raises buildings in its territory. Every building runs on its own timer: it produces soldiers (or gold) the moment it is built, then again each time its timer fills. Kills pay gold, gold buys more buildings and upgrades, and the first side to lose every building loses.

## Play

Open `index.html` in a browser. No build step, no dependencies.

Each side has its keep at the far end of the map, with the build courtyard in front of it and the open battlefield between the courtyards.

## Languages

The game is available in English and Hebrew (right-to-left). Switch with the language button in the top bar or on the start screen; the choice is remembered. Text lives in `src/i18n.js`.

## Setup

Before the battle each side places its keep (2×2 tiles) anywhere in its 7×12 territory: at the back behind its buildings, in the middle to build around it, or at the front as a shield. The computer picks its spot hidden in the fog. When both keeps stand, a three-second countdown starts the battle.

## Controls

- **A / D** or arrow keys, **drag** the map (mouse or finger), a sideways trackpad swipe, or click the **minimap**: move the camera along the road
- **Pinch** (phone) or the **mouse wheel** (computer): zoom in and out (in 3D you can zoom further out)
- **1–9, 0, −** or click a card: choose a building, then click a tile in your blue courtyard
- **Click a building**: see its stats, upgrade (**U**) or sell (**X**)
- **H** / Base button: jump to your base · **F** / Front button: jump to your front line
- **Space**: pause · **Esc**: cancel · speed button: 1× / 2× / 3× · Sound button: mute

The map is three screens long. The enemy base starts hidden in fog; your soldiers, buildings and builder reveal what is around them, and explored ground stays dimly visible.

## Peoples

Pick your people on the start screen. The enemy's people is random. Every people uses the same building slots and costs, but trains different soldiers, and each one counters another:

**Kingdom beats Undead, Undead beats Orcs, Orcs beat Kingdom.**

- **Kingdom**: armoured soldiers, knights and healing clerics. Holy damage (knights, mages, clerics) hits the undead hard, and clerics cure plague.
- **Orcs**: no armour, but their axes pierce armour. Blood Pit warriors cleave several foes at once, War Drums make nearby orcs hit 25% harder and heal, grunts and wolf riders smash buildings. Wolf riders, axe throwers, shamans with fireballs, vultures and boulder throwers.
- **Undead**: cheap skeletons that come in numbers, and plague that drains a share of max HP (so it hurts big orcs most). Ghouls and wraiths steal life, necromancers raise fallen soldiers as skeletons. Undead are immune to plague.

The table below shows the Kingdom names. Orcs and Undead have their own name for each slot (for example, the Barracks is a War Camp or a Crypt).

## Music

Background music is synthesised live in the browser (no audio files). By default you hear the theme of your people:

- Kingdom: **Royal Anthem** (brass, strings and timpani)
- Orcs: **Horde Drums** (war horns over heavy drums)
- Undead: **Dirge of the Dead** (organ, ghostly choir and harpsichord)

Four more tracks can be picked: War March, Battle Fury, Tavern Jig and Dark Mist. Tap the ♪ button on the start screen or in the top bar to go through them: your people's theme, tracks 1 to 4, then off. Your choice is remembered, and the Sound button mutes music too.

The music follows the battle: when many soldiers fight, or enemies come near your base, it grows louder and brighter and war drums in the style of the track join in. It calms down again when the fighting stops.

## 3D view

The game is drawn in 3D by default: a sand road winds through an autumn forest between the two territories. The battle rules are the same as in the 2D view; only the picture bends the straight battlefield into a winding path. Tap the **3D / 2D** button in the top bar to switch views (your choice is remembered). If the device has no WebGL, the game stays in 2D.

Three maps can be picked with the map button at the bottom of the start screen: **Autumn Woods** (golden birches), **Green Forest** (oaks, pines, flowers and bushes) and **Haunted Lands** (dead trees, graves, bones and glowing mushrooms under a purple sky). Each map moves: autumn leaves drift down, birds and butterflies fly over the green forest, and mist creeps over the haunted lands under flitting bats.

To see the frame rate, open the game with `?fps` at the end of the address.

## Buildings

| Building | Cost | Produces (timer) |
|---|---|---|
| Barracks | 100 | every 22 s: 2 Footmen (melee, shield) |
| Archery Range | 120 | every 22 s: 2 Archers (ranged) |
| Market | 120 | every 20 s: gold |
| Pike Yard | 130 | every 22 s: 2 Spearmen (2.5× damage to riders) |
| Watchtower | 140 | — shoots attackers |
| Temple | 160 | every 26 s: 1 Cleric (heals allies) |
| Stable | 180 | every 26 s: 1 Knight (fast, armoured rider) |
| War Lodge | 200 | every 26 s: 1 Berserker (fast, hits hard, no armour) |
| Mage Tower | 220 | every 28 s: 1 Mage (splash damage) |
| Siege Workshop | 260 | every 34 s: 1 Catapult (long range, ×3 vs buildings) |
| Gryphon Aerie | 320 | every 32 s: 1 Gryphon Rider (flies over buildings) |

The keep pays base income every 20 s. Each building upgrades twice (stronger unit tier). The Blacksmith sells global Weapons and Armor upgrades.

## Code

- `src/config.js` — balance numbers and layout
- `src/i18n.js` — English and Hebrew text
- `src/game.js` — simulation (units, combat, waves, economy, fog of war)
- `src/ai.js` — computer opponent (uses the same commands as the player)
- `src/audio.js` — sound effects synthesised with Web Audio
- `src/sprites-buildings.js` — building and castle art
- `src/sprites-units.js` — soldier art
- `src/render.js` — terrain, camera, fog and effects (2D view)
- `src/render3d.js` — the 3D view (Three.js): winding road, forest, models built from simple shapes, fog of war
- `lib/three.min.js` — Three.js r187 (MIT licence, see `lib/THREE-LICENSE.txt`)
- `src/main.js` — input, camera, HUD, minimap and game loop
