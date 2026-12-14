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

Pick your people on the start screen. The enemy's people is random. Every people uses the same building slots and costs and fields the same nine kinds of soldier, so no people is built to beat another. Counters go by kind of soldier and are the same for everyone:

| Soldier | Strong against |
|---|---|
| Infantry (Barracks) | pikes ×1.5 |
| Archers (Archery Range) | flyers ×1.75 |
| Pikes (Pike Yard) | riders ×2.5 |
| Brutes (War Lodge) | infantry ×1.5, and their blows ignore armour |
| Riders (Stable) | archers, casters and healers ×1.75 |
| Casters (Mage Tower) | brutes ×1.5; blasts hit groups and burn a share of health |
| Flyers (Aerie) | siege ×2 |
| Siege (Workshop) | buildings ×3 |

Each people has its own style:

- **Kingdom**: armour. Small blows barely hurt; clerics heal and cure burns.
- **Orcs**: big health pools and heavy blows, little armour. Bloodragers cleave several foes at once, War Drums make nearby orcs hit 25% harder and heal.
- **Undead**: numbers and stolen life. Skeletons come three at a time, bone archers, ghouls and wraiths drain life, necromancers raise fallen soldiers as skeletons.

`node test/balance.js` measures how fair the peoples are (see Balance below).

The table below shows the Kingdom names. Orcs and Undead have their own name for each slot (for example, the Barracks is a War Camp or a Crypt).

## Music and sound

Four recorded battle tracks play in the background: **Steel and Fire**, **The Long March**, **Banners at Dawn** and **The Last Stand**. By default they play one after another. Tap the ♪ button on the start screen or in the top bar to go through them: all tracks, tracks 1 to 4 on repeat, then off. Your choice is remembered, and the Sound button mutes music too.

The music follows the battle: when many soldiers fight, or enemies come near your base, it grows louder and brighter, and it calms down again when the fighting stops. It softens under the victory or defeat fanfare.

Sound effects are recorded clips: sword clashes, axe blows, arrows in flight and striking home, spells, explosions, a wolf's howl when wolf riders ride out and hooves for knights. Each plays one of several takes at a slightly random pitch, so a big fight does not sound repetitive.

All sounds come from [Pixabay](https://pixabay.com/) (see `assets/CREDITS.md`).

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
- `src/audio.js` — sound effects: recorded clips from `assets/sfx`, with synthesised fallbacks
- `src/sprites-buildings.js` — building and castle art
- `src/sprites-units.js` — soldier art
- `src/render.js` — terrain, camera, fog and effects (2D view)
- `src/render3d.js` — the 3D view (Three.js): winding road, forest, models built from simple shapes, fog of war
- `lib/three.min.js` — Three.js r187 (MIT licence, see `lib/THREE-LICENSE.txt`)
- `src/main.js` — input, camera, HUD, minimap and game loop

## Balance

`node test/balance.js` lets the AI play itself in every pairing of peoples, from both sides of the map, and prints win rates with 95% ranges plus per-soldier figures. Both sides earn the same, as in a match between two players. Options: `--games=100` per pairing and side, `--difficulty=hard`, `--minutes=15`, `--jobs=4`, `--out=report.md`, and `--set=bonearcher.plague=0,knight.hp=300` to try a change without editing the game.
