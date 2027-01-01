# Warmarch: notes for Claude

An original browser lane-battle base-builder.

**The game's name is Spawn To Glory** (since v84; "Warmarch" was taken on Google Play). Players see it in the start-screen logo, the page title, the manifest (`short_name` "Spawn To Glory" too: the owner wanted the full name under the icon, even if a phone cuts it short) and the share text in `src/online.js`. The code keeps the old name where players never see it: `WM`, file comments, the repo and its URL (`bigi4ever.github.io/Warmarch`, kept so installed apps keep working), the `warmarch-vNN` cache names, saved-data keys, and the daily seed `'warmarch-daily-'` (changing it would change every daily challenge). Plain JavaScript, no build step. The global namespace is `WM`. The 3D view uses Three.js (`lib/three.min.js`). The game is also an installable PWA (`sw.js`, `manifest.webmanifest`).

## Working with the owner
- **Keep this file up to date.** Whenever the owner sets a new rule or preference, or a new tool, test, workflow or other lasting fact comes up, add it here in the same commit. Correct anything here that has gone stale.
- **Always reply in Hebrew.** Use Hebrew script only, never characters from other scripts. Code, commit messages and comments stay in English.
- The owner tests on:
  - A Samsung S23, held in landscape (about 780×360), as an installed PWA.
  - A desktop at about 1366 wide.
- Every screen must fit at 780×360 without scrolling, in both English and Hebrew (RTL).
- Selecting a building (`updateBubbles` in `src/main.js`):
  - Its floating buttons appear above the roof, clamped to stay on screen (the keep's sit at the top edge). Keep them above, never below.
  - Dragging or pinching the map keeps the building selected. The buttons stay attached above its roof and move with it (they used to stay put on the screen, which left them hanging over empty ground; the owner asked to fix that).
  - The selection clears once the building has left the screen.
  - No ring is drawn around the selected building. Only a tower's range circle is shown.
- For a visual change, show screenshots of the result. For a big change of look, show samples first and let the owner choose.
- Ignore the 2D renderer (`src/render.js`, the sprite files). The 3D view is what is played.
- Online play (`src/online.js`, `src/net.js`, `src/lockstep.js`, `server/`) may be worked on by a separate session.
  - Avoid editing those files.
  - Style the online screen from `style.css` instead.
  - Tell the owner when `src/game.js` changes, because online play depends on it.

- The story campaign ("The Last Horn") is built by its own session on the branch `claude/campaign`. The main session merges it to `main` and releases it once the owner approves.

## Files
| File | What it holds |
|---|---|
| `src/game.js` | The simulation. It must stay deterministic: no `Math.random`, no wall-clock time. |
| `src/ai.js` | The computer opponent, which issues the same commands as a player. |
| `src/main.js` | UI, the game loop, the start and end screens, the first-battle tutorial, and the live battle behind the start screen (`newPreview` / `tickPreview`). |
| `src/render3d.js` | The Three.js renderer. |
| `src/missions.js` | The story campaign's battles: data only (rules, stars, map position). Also loads in Node. |
| `src/campaign.js` | The campaign's screens: map, mission card, conversations, portraits, stars, and all its text in both languages. |
| `src/i18n.js` | All English and Hebrew text, as `data-t="key"` in HTML and `WM.t('key')` in JS. |
| `style.css` | All styles. The start screen is under "start screen: a live battle…". |

`src/render3d.js` in more detail:
- Unit models are built from parts in `person()`, `horse()`, `wolf()` and `flyer()`.
- A part is `P(geo, colour, x, y, z, sx, sy, sz, rx, ry, rz, anim, kind)`. The geometries are box, sph, head, cap, torso, cyl, cone, pyr, disc and others.
- `PIVOT` gives each animation group's pivot. `drawModel` animates the groups.
- `UNIT_SPEC` describes each unit's look.
- Positive `rz` swings a hanging arm forward (+x).
- `R3._model(type)`, `R3._GEO` and `R3._clearModels()` are exposed for tests. Clear the cache after changing a model setting such as `R3.wolfBack`.
- `limb(geo, colour, a, b, width, anim)` makes a capsule from point a to point b.
- A part can swing from a moved pivot: append `'@'` to its anim and set `p[13] = [dx, dy, dz, scale]` (see the wolf's hind legs and the horse's tail).
- Riders (`model.ride`): their arms hold the reins and only bounce with the gallop. Their legs straddle the mount (`person` with `mounted`).
- The wolf's back half is shortened by `R3.wolfBack` (0.72, the owner's choice). The undead death rider's horse is plain black with green eyes: the owner turned down both the white ribs and a full skeleton horse.
- `test/attach.js` checks tails too (since v80; the gryphon now has a lion's tail swinging from its root).
- The gryphon (`flyer('gryphon')`, v81): an eagle's front (white head, plain yellow beak with no extra tip, which the owner turned down), a lion's body with tail, talons in front and clawed paws behind, and wings of overlapping feathers. Wing parts must sit at the shoulder's height (y 1.2): a wing flaps around each part's own y.
- Flyers (v82): `featherWings(out, inner, f1, f2, k)` builds feathered wings for the gryphon and the orc vulture (bald pink head, white ruff, ragged dark wings). The undead wraith is a hooded robe with glowing eyes, tattered strips and bony fingers. No box-shaped flyers are left.
- Hit flash (v82): a red wash (`r*0.84+0.16`, g and b ×0.84; since v83), not white. The owner wanted the unit's own colours to show through; ×0.92 was too faint in play.

## The detailed look (on for everyone)
- Soldiers, beasts, engines, builders, buildings, land, scenery and effects in a detailed style; the owner agreed to turn it on for everyone. The player switches it with the 🏰 button (start screen and pause screen; `wm-detail` in localStorage, `R3.setDetail`). Not drawn at low graphics quality, and nothing is fetched until it is drawn.
- It starts off by itself (`D.mode` in `src/detail3d.js`) on a device with under 4 GB, after two starts that crashed (`wm-hd-start`), or after two visits that were too slow (`wm-hd-slow`). On automatic graphics a slow phone first loses the detailed look, then goes to low. Phones start on medium, so only a player who picks high himself gets high there.
- `?hd=1` and `?hd=0` overrule everything; `?hd=1` also shows the frames a second, graphics level and soldiers on screen. `?hd=2`: every second pair of soldiers, to compare. Run `test/online-browser.js` with `WM_URL='http://localhost:8765/?hd=0'`: two detailed pages at once are too slow for its time limits without a graphics chip. Before its files arrive, and without them, the plain look is drawn: keep both working.
- **After any change under `assets/models` or `assets/world` run `node tools/art.js`** (it writes fingerprints into `src/art.js`; `--check` tests it). The service worker keeps these files in its own cache (`stg-art`) across versions, by fingerprint: without the new one players keep the old file. The rest is fetched quietly 15 seconds after the start (not with data saving on).
- Models and surfaces are made by Python scripts (numpy, Pillow; Blender's `bpy` 5.3 only bakes the soft shadows). They load on demand. Sizes: soldiers about 15 MB, world about 12 MB.
- **Soldiers.** `tools/soldiers/`: `units.py` (all people), `beasts.py` (mounts and engines), `kit.py` (bodies, clothes, weapons), `paint.py` (surfaces), `common.py` (export). Run `OUT=folder python units.py NAME`; the result goes to `assets/models/NAME/`. Axes: x forward, y up, z right.
  - `src/detail3d.js`: one mesh per type, all its soldiers in one draw call (the bones go to the GPU in a float texture). `TYPES` says how each one fights and what he rides. `pose()` makes the movements. The gryphon and the vulture stay at their height when they strike (the owner turned the swoop down: it hid the rider): the rider (`air: 1`) thrusts or chops downwards, and the neck stabs slowly with the beak, once a blow (`jab`, `coil`, `stab` in `beast()`; faster was turned down). They fly lower while they fight (`d.low` in `src/render3d.js`) so that beak and weapon reach the foe. Only the wraith still swoops a little. Looks only.
  - `mix.webp`: red = where the army's colour dyes, green = roughness, blue = metal. The alpha of `color.webp` is glow (1 = none).
  - Each file holds a full mesh and a light one (a quarter of the triangles). Full only on high and close up (`R3.near`); shadows and the glow pass always use the light one.
- **Buildings and scenery.** `tools/world/`: `tiles.py` (16 surfaces shared by everything, in `color/normal/mix.webp`), `shapes.py` (building blocks and the file format), `buildings.py OUTDIR kingdom|orcs|undead`, `scenery.py OUTDIR`. Axes: x right, y up, z front (the door). Each point carries its surface, tint, soft shadow, dye, glow, and movement (1 spins, 2 bobs, 3 is a plant, 4 circles round the building). Naming single buildings on the command line rebuilds only those and keeps the rest of the file.
  - `src/world3d.js` (`WM.World`): `put` (buildings, every frame), `scatter` (plants and rocks, placed once in strips), `land` (ground, road and yard materials), `fx` and `burn` (fire, smoke, sparks: two draw calls in all).
  - `buildTerrain()` lays the land again when the surfaces arrive, and when the graphics level goes to or from low.
- Things out of the camera's sight are skipped (`R3.sees`). `R3._gl()` gives the renderer, to count triangles: about 2.7 million on high for 120 soldiers and 34 buildings (1 million in the plain look).
- Seen from above a soldier must still read as its army's colour: hence the dyed mantles. The road stays plain for the same reason.

## Zoomed out with the detailed look
- The owner measured 27 fps on the phone at the widest zoom in a big battle, 50 to 60 from close up. The load is triangles on the graphics chip, not the script (about 2 ms a frame on a desktop).
- `R3.far` (`look()` in `src/render3d.js`, a man under 70 pixels high): the shadow and the glow are drawn anew in turns, one in each frame, and both use coarse shapes. Under 50 pixels the soldiers and buildings themselves are coarse too (`R3.man`).
- The coarse shapes are made while loading (`D.coarse` in `src/detail3d.js`, also used by `geometry()` in `src/world3d.js`): only a further list of triangles, no new files. Triangles at the widest zoom with 80 soldiers and 32 buildings fell from 2.8 to 1.4 million a frame.

## Who can hit a flyer (the owner's rule)
- Only arrows, thrown axes, spells (casters, healers, necromancers and the player's own), towers, the keep and other flyers. Hand weapons and siege stones cannot, not even with a splash. Flyers hit everything. `air` on each entry of `WM.UNITS` says so (worked out in `src/config.js`); `findTarget` and `splash` in `src/game.js` obey it. The computer builds more shooters when the enemy has flyers.
- Measured: a side that builds almost only flyers still loses most battles, so their numbers were left as they were.

## Battle feel
- `R3.timeScale` slows the 3D effects (not the simulation). `R3.bigShake(k)` shakes the camera. `R3.lastFall` is the last building that fell.
- When a battle ends, `finish()` starts the finale: slow motion and a shake, then `tickFinale` glides the camera to the last fallen building. The end screen opens 2.4 s later.
- `buzz(pattern)` in `src/main.js` vibrates the phone (skipped when sound is muted): a building finishes, your keep is hit (at most every 1.5 s), victory or defeat.
- Buildings under construction show scaffolding, dust and hammer sparks. A dust ring bursts when they finish.

## Features added in v74
- **Zoom:** touch screens may zoom in up to ×3 (`MAX_ZOOM`); the desktop stays at ×1.7.
- **Speed:** one tap on the speed button flips ×1/×2 (the S key also reaches ×3). A pulsing badge on the battlefield shows the speed; tapping it goes back to ×1. Online is always ×1.
- **Replay:** the end screen's "Replay" button replays the last offline battle from its seed and command log (`lastBattle`, `replay` in `src/main.js`), fast (×4), with no fog and no player input. The camera follows the fighting unless the player drags (then it waits 4 s). Skip returns to the end screen.
- **Long press (480 ms)** on a soldier or building on the map, or on a build card in the dock, opens a card (`#infoCard`, `infoHtml`): numbers, what it is strong against (`WM.COUNTERS`) and weak against. Any next touch closes it.
- **Auto graphics** (`R3.gfx = 'auto'`, the default): `R3.q` is the level actually drawn. Frame rate is measured in 3 s windows; two slow ones (< 40 fps) step down, a long run of smooth ones steps back up (at most twice).
- **Dynamic music** (`src/music.js`): calm music is softer and muffled, a fierce battle opens it up and speeds it up slightly; synthesized war drums come in above a third of the heat. Heat comes from `musicHeat()` in `src/main.js`.
- **Weather** (`R3.weather`: clear, rain, fog, snow) is drawn for each battle, for looks only. Force it with `?wx=rain` in the URL. The time of day was already there (a full day is 10 minutes).
- **Start screen on the phone** (max-height 500px): the scenery button (`#mapBtn2`) stands above the music button in the same corner, so the daily challenge button in the middle has room (v86).
- **Spells** (`WM.SPELLS` in `src/config.js`: bolt, heal, freeze). Three round buttons in the corner of the battlefield (`#spells`): tap one and then the map, or drag it onto the map. Keys Q, W, E.
  - The command is `{ t: 'spell', k, x, y }` (`castSpell` in `src/game.js`). A spell that reaches nobody keeps its charge.
  - `game.spells` holds the recharge timers, and is null in battles without spells: online, the daily challenge (equal terms for everyone) and, by the owner's choice, the campaign.
  - Saves and replays carry a `spells` flag. The checksum covers spells only when a battle has them.
  - `test/spells.js` checks them. `--balance` (about 90 s) measures how much they help: they should help, not decide. The owner set the bolt to 50 damage (it was 200): it softens a group and no longer kills a healthy soldier.
  - Looks, by the owner's choice: no drawn circles or outlines ("childish"). A tap sends out a soft wave like a mage's blast; then frozen soldiers turn icy blue with mist and rime on the ground, and healed ones glow green. Lightning must look real: a jagged, branching bolt that flickers while the sky darkens.
  - In `src/render3d.js`: `spellGround()` paints soft textures with `decal()` (on the ground) and `puff()` (facing the camera), both kept out of the bloom pass, where they would hide the soldiers. `boltPath()` shapes the lightning, which is drawn on the 2D overlay.
  - Planned next, agreed with the owner: collecting spells as cards after battles, levels from copies, then ads by choice and maybe a shop. None of it may give an edge online or in the daily challenge.
- **Daily challenge:** a gold button in its own row under "Battle a friend" (`.st-pair`, placed just above `#startScreen .keys`, so it does not depend on when online.js builds its row). The UTC date hashes to the seed, both peoples, difficulty, map theme and weather (`dailyInfo`), so everyone plays the same battle. Best time is kept in `localStorage['wm-daily']`. The shared table uses `GET/POST ${WM.SERVER}/daily` (live on the server since v75; test with `test/server-daily.mjs`). It falls back to the local time when the server cannot be reached.
- **Player identity:** `WM.player()` returns `{pid, name}` from `localStorage['wm-pid']` / `['wm-name']`. The online rating (Elo, server side) uses the same `wm-pid`.
- **Online quick chat and rating** were added by the online session (in `src/online.js` and `server/`).

## Story campaign ("The Last Horn"; chapter 1 released in v89, new chapters are built on `claude/campaign`)
- The plan the owner approved: 15 battles in 3 chapters of 5 (Kingdom, Orcs, Undead), and at the end the player chooses to reunite the horn or destroy it. Only chapter 1 is built; chapters 2 and 3 show as locked until the owner has played it.
- Everything in the story must be original: no names, characters or looks from other games. The orc warchief is Dorga (a woman), not the name first pitched.
- **Look:** the owner turned down a cartoon map and cartoon portraits as childish. The campaign is realistic: painted portraits and a realistic landscape (`assets/campaign/*.webp`), dark leather and old gold (`.cp` in `style.css`).
  - The land is rendered with Blender (`tools/campaign-map.py`, `pip install bpy`), which also prints where the road and the battles stand on the picture. The map was then painted over with `tools/campaign-art.py`, which holds the prompts; it runs an open image model on the CPU, about 90 s a picture. `tools/campaign-compose.py` joins the painted land, fortress and camp and adds the mist. The owner chose this painted map over the plain render.
  - The people are the owner's own pictures, made with Google Gemini (photo-like): Elin, Tobin, King Adric, Mira (scholar), Rowan (knight), Talia (archer), Halvar (axe fighter from the north), Kael (scout), and the orcs Dorga, Captain Murgo and Ushna (seer). The voice in the wind is the undead priest (`later/dead-priest.webp`) darkened until only the eyes show, so chapter 3 can reveal him. New people must match this photo-like look. `assets/campaign/later/` holds the owner's pictures that the story does not use yet (five humans, five orcs, seven undead); they are not in `sw.js`. It also holds the owner's three story scenes: `horn-broken`, and the two endings `end-reunited` and `end-destroyed`.
  - Check banners, shields and buckles for emblems too: the image maker put a famous game's emblem on orc banners (Dorga, the orc king, the orc archer). `tools/campaign-flags.py` wipes them to plain cloth.
  - Check every portrait against known characters and actors. `later/shieldmaiden.webp` recalls a character from a TV series: use `later/shieldbearer.webp`, made to replace her, instead.
- Missions have no spells for now (the owner's choice): `start()` in `src/main.js` leaves them out.
- A mission's rules are `scn` in the `Game` constructor (documented at `setupScn` in `src/game.js`): allowed buildings, gold, standing buildings, waves, a time to hold, a kind of building to raze, a time limit. It is `null` in every other battle and must then change nothing (same checksums, no extra random draws).
- `WM.startGame({ mission: id })` starts one. Saves (`mis`), replays and rematches carry the mission id, so the same rules are rebuilt from it.
- The AI asks `can(type)` before it plans a building.
- Progress is in `localStorage['wm-camp']`: `{ stars: { id: [won, second, third] } }`. A replay never counts.
- **Hard, not easy** (the owner found v89's battles almost without challenge): the 'hard' computer in the player's seat should win about two battles in three, the first battle nearly always, and the 'easy' one should mostly lose from the fourth battle on. The knobs are `gold`, `income`, `diff` and the waves; income moves it most (0.1 is a lot).
- **Conversations:** the owner likes them and asked for more of them. About 7 speeches before and after each battle, each at most two lines on the phone.
- **Voices:** the owner makes them with ElevenLabs, in English only for now, on the FREE plan: a visible credit is required (`.st-credit`, "Voices: elevenlabs.io", small in the bottom corner of the start screen, where the owner wants it) and commercial use is not allowed. Before any ads, shop or sale, make them again on a paid plan. Files are `assets/campaign/voice/<lang>/<mission>-<pre|post>-<n>.mp3`; add the count to `VOICED` in `src/campaign.js` and the files to `sw.js`. The written line must match what is said (check it with speech recognition). Prepare each file with ffmpeg: trim the silence, `loudnorm=I=-17:TP=-1.5`, mono, 80 kb/s. Changing a voiced line needs a new recording.
- After changing a mission or the balance, run `node test/missions.js` (`--v` lists each battle, `--seeds=N`).

## Saved battles (vs the computer)
- A save is the seed plus the player's commands with the step each came at (`localStorage['wm-save']`). Resuming replays them all, because the simulation and the AI are deterministic.
- The save holds a checksum to compare after the replay. It is dropped when the `.ver` label differs, so every release invalidates old saves.
- Every player command must go through `act()`, or it is not recorded. The offline loop must call `game.update` and then `ai.update`, then count the step.
- Online battles are not saved. They rejoin through the server's turn log instead.

## Every release
1. Bump `VERSION` in `sw.js` (`'warmarch-vNN'`).
2. Bump the start-screen label `<span class="ver">vNN</span>` in `index.html` to the same number.
3. Run `node test/determinism.js`. It must print `all passed`.
   If `src/game.js` or the spells changed, also run `node test/spells.js`.
4. If unit models changed, run `node test/attach.js`. It must print `all parts attached`.
5. Commit, then push the working branch and `HEAD:main`. Pushing `main` deploys GitHub Pages at https://bigi4ever.github.io/Warmarch/. The push prints "repository moved", but it works.
6. If you have the artifact tools, update the Claude artifact copy as well.
   - Its slug is `b8360835-8975-4c96-82f1-8c42adfffb4c`.
   - Republish only the changed files, each with its served path (for example `src/main.js`).
   - When talking to the owner, say "updated", never "published".

## Code review
- A full review is in `REVIEW.md` on the branch `claude/code-review` (28 findings, in Hebrew).
- Fixed in v67: findings 2, 7, 8, 9, 10, 11, 13 (cache key and rejection only), 15 (part), 16, 17, 18, 19, 21, 23 and 25.
- Fixed in v73 by the online session: findings 1, 3, 4, 5, 6, 12, 14, 20 and 22 (all the online ones).
  - Messages are delivered reliably across reconnects. The server is the referee for absence: 60 s gone or frozen ends the battle the same way on both screens.
  - An online battle survives a page reload (it rejoins from `sessionStorage`).
- **v74 review** (`REVIEW.md` on `claude/code-review`, commit 602fde2, 17 findings):
  - Fixed in v76 (client): 4 (the daily map no longer replaces the player's own: `R3.setTheme(name, false)`, `ownLook()` / `dailyLook()`), 5 (starting a battle no longer deletes a saved one; `finish` clears only its own save), 6 (client part: `steps` is a whole step count), 7, 8, 9, 15, 17.
  - Online and server findings 1, 2, 3, 10, 11, 12, 13, 14 went to the online session. The server check of daily times (6) is still open.
  - 16 (the 9-second SW timeout) is kept on purpose, as below.
- **v77 review** (`REVIEW.md` on `claude/code-review`, commit c787c8d): fixed in v78 (client): 4 (starting a battle over a saved one asks first: the first tap on the start button or "Fight!" says the save will be lost, a second goes ahead: `overSave()`), 5 (a replay, and a resumed save, keep the battle's weather). Server findings 1, 2, 3, 6, 7 went to the online session.
- The online findings of the v74 review (online chat, rating and server) were fixed by the online session. Server rules:
  - A battle ends when both players report the same winner, or when the referee rules an abandon. A lone or mismatched report is never rated.
  - Unrated: battles under 900 turns (about 60 s), and more than 3 a day for the same pair of players. A new player (fewer than 5 battles) does not move an established opponent's rating.
  - `/daily` refuses a time that does not agree with the step count.
  - Turn numbers must arrive one by one (`n === lastN + 1`) and no faster than real time since the start; anything else is dropped. "Short" is also measured on the server's clock (60 s).
  - A lone end report counts after the other player has sent nothing for 20 s, but only if the reporter is not the one holding the battle up. A player who reports and then leaves loses.
- Finding 13's 9-second network timeout is kept on purpose. It stops a phone from mixing files from two versions.
- The game loop books the next frame before it runs (`frame` → `frameStep`), so one error never freezes the game.

## Tests
- `node test/determinism.js`: the same seed must give the same game. This is required for online lockstep.
- `node test/attach.js`: no part of any unit model floats. Every part must touch a part that moves with it, or the body.
- `node test/missions.js`: every campaign mission can be won by the computer held to its buildings, plays the same twice, and replays from its command log.
- `node test/balance.js`: AI-versus-AI balance runs, written to `test/balance-report.md`.
- `test/online-browser.js` and `test/online-e2e.js`: online play through the live server.
  - `NODE_USE_ENV_PROXY=1 node test/online-e2e.js` runs the quick cases. Add `--long` for the two 60-second absence rulings (about 3 minutes more).
  - `WM_URL='http://localhost:8765/?nosw=1' node test/online-browser.js` runs two browsers with the 3D view. Without `WM_URL` it opens `file://`, where Three.js cannot load.
- `node test/server-room.mjs` and `node test/server-daily.mjs`: the server's room, rating and daily-table rules, run locally with fake sockets (no network).
- Online players must run the same release: the version check uses the start-screen label (`<span class="ver">`), so bumping it each release is also what keeps different versions out of one room.
- The online server (`server/`) is deployed with wrangler from that folder to `warmarch.liorbig.workers.dev`. Deploy it whenever `server/worker.js` changes.

## Browser checks with Playwright
- Serve the folder with `python3 -m http.server 8765`, then open `http://localhost:8765/?nosw=1`.
- Launch Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` so WebGL works headless.
- The language is stored in `localStorage['wm-lang']` (`'he'` or `'en'`).
- To inspect units:
  1. Hide `#startScreen` by adding the `hidden` class, not with `display:none`.
  2. Spawn units into `WM.preview` with `spawnUnit`.
  3. Zoom in with `WM.R3.dz` (about 0.15–0.25), and aim with `WM.view.camX = WM.R3.camXFor(x, WM.view)` and `WM.view.camY`.
- To start a real game, click `#startBtn`. Tests can also call `WM.startGame()`.
