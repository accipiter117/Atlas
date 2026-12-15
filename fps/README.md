# Frontier Strike

A first-person shooter in the browser: the Iron Legion against the Coalition, ten a side, against bots. It lives in Atlas as its own page and shares Atlas's fonts, tools and tests, but not its engine.

Play it: https://accipiter117.github.io/Atlas/fps/

## How it is put together

- `rules/`: every number and word. `game.json` (movement, health, stances, grenades), `classes.json` (six classes, 18 weapons and the abilities), `loadouts.json` (what each class may carry: weapons, sidearms, gadgets, perks, plus the downed and revive timings), `modes.json` (conquest and team deathmatch), `bots.json` (three difficulties and how bots think), `factions.json` (which Sprite Forge soldiers each side uses per class), `terrain.json` (jumping, falls, ladders, wall types and breakable cover), `conditions.json` (weather and time of day: sight, hearing, light, particles, torches and flares), `maps/*.json` (colony, refinery, outpost and ridge, made by `tools/fps-make-maps.py`: tiles, corner heights, decks, edge walls and ladders), `text/en-GB.json`.
- `src/sim/`: the rules, 60 ticks a second. No screen, clock or loose dice: a match replays exactly from its seed and command log, which is what online play will need.
- `src/ai/bots.js`: bots read only what they could see or hear and send the same commands as your keys. `src/ai/nav.js` plans their routes over every level, with jumps and ladders.
- `src/render/`: three.js. The colony is built from the map grid in code; soldiers are Sprite Forge billboards (8 facings, Doom style); your gun is drawn from blocks.
- `src/ui/`: keyboard and mouse, the HUD and menus.
- `vendor/three.min.js`: three.js r128, copied in (see `vendor/README.md`).

## Adding things

- A soldier look: export from the Sprite Forge, list the unit in `rules/factions.json`, run `python3 tools/fps-pack-sprites.py <export folder>`.
- A class or weapon: data only, in `rules/classes.json` plus its words in `rules/text/en-GB.json`; list it in the class's options in `rules/loadouts.json`.
- An attachment: an item in `rules/loadouts.json` under `attachments.items` (its slot, the weapon families it fits, `mods` for the numbers, `look` for the drawing) plus `attach.<id>` and `attach.<id>.blurb` text. No code unless it needs a new kind of look.
- A perk: a `mods` object in `rules/loadouts.json` (keys ending in Mul multiply, true or false switches combine, other numbers add), no code.
- A map: add its west half, theme, ground shape (hills, craters, ravines as functions of position) and extras (buildings from `building()`, decks, ladders) to `tools/fps-make-maps.py` and run it; the tool turns it all round for the east half, so it is fair by construction.

Useful addresses: `?seed=anything` for a repeatable match; `?autostart&map=outpost&mode=tdm&side=1&class=medic` to skip the menu.
