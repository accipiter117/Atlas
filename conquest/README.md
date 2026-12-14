# Conquest

A turn-based world conquest game on a pixel-art map of the Earth, kept here beside Atlas as a separate page (like the Sprite Forge in `forge/`). It does not use the Atlas engine, rules or saves, and the service worker leaves this folder alone.

Play it: https://accipiter117.github.io/Atlas/conquest/

## The game

- 42 territories on six continents (North America +5, South America +2, Europe +5, Africa +3, Asia +7, Australia +2), joined by land borders and dashed sea lanes, with Alaska and Kamchatka linked across the edge of the map.
- Up to four commanders, one per faction: Iron Legion, People's Directorate, Pacific Imperial Compact and Commonwealth Federation. Each slot can be a human (pass and play) or an easy, normal or hard computer commander.
- Turns go deploy, attack (up to three dice against two, ties to the defender, single rolls or Blitz), then one fortify move. Cards for a capture each turn, sets worth 4, 6, 8, 10, 12, 15 and then 5 more each time.
- Diplomacy: pacts, alliances, joint wars, tribute and trades of armies, cards and territories. Computer commanders have a temperament and an opinion of each rival, and breaking a treaty costs reputation.
- Armies on the map: one soldier for each point of strength, a bigger soldier with a pennant for 5, and the biggest with a banner for 10. The plate under each stack shows the exact total. Soldiers shoot and fall in battle and run across the map when troops move. Each soldier is a random model from his faction, for variety only.
- Laptop first, with a sidebar, hover details and keyboard shortcuts; it also plays on a phone. Saves to the browser between visits.

## Files

- `index.html`: the whole game (HTML, CSS and script in one page).
- `art/ground.png`: the painted map without its trees. `art/trees-0.png`, `trees-1.png`, `trees-2.png`: the trees at rest, leaning one way and leaning the other, so the woods can sway in the wind tile by tile. `art/earth.png`: ground plus resting trees, for the setup screen. `art/territories.png`: which territory each map pixel belongs to (0 is sea, 255 is land outside the game). `data/scenery.json`: where the volcanoes smoke.
- `art/bare.png`: the ground with no mountains or trees, and `art/pieces.png`: a sheet of every mountain and tree frame. On the globe each mountain and tree stands up as its own piece; `data/scenery.json` lists where each one stands.
- `art/crow.png`, `art/gull.png`: birds for the living map.
- `art/units/full/*.png`, `art/units/*.png` (half) and `art/units/quarter/*.png` with `data/units.json`: every unit's animations in 8 facings at three sizes, trimmed and packed. The game draws soldiers at a whole-number scale of whichever size fits the zoom, so the pixels stay sharp. Only the quarter size loads at start; the half and close-up sheets load when a soldier of that kind is first drawn big enough to need them.
- Armies: Iron Legion 7 units; People's Directorate 8 (infantry, heavy, officer, grenadier, machine gunner, anti-armour, mortar, engineer); Pacific Imperial Compact 9 (line infantry, sniper, engineer, samurai, ninja, anti-armour, medic, drone operator, recon drone); Commonwealth Federation 8 (infantry, officer, special ops, heavy, recon, anti-armour, medic, engineer). Each army is a random mix; the big bannered soldier for 10 is always the faction's line rifleman.
- `data/earth.json`: territories, continents, borders, sea lanes and the spots where soldiers stand.
- `tools/`: the Python scripts that made the files above (`build_map.py`, then `paint_map.py`, then `bake_units.py`). They only need running again to change the map or add units (`bake_units.py` takes the first sci-fi export folder and then any later ones, such as the Coalition armies export).

## Credits

- Country shapes: Natural Earth (public domain), through the world-atlas package.
- Soldiers: Sprite Forge 3D sci-fi armies (original art, MIT, accipiter117).
- Mountains, trees (with their sway frames), crows and gulls: the Woodland world map pieces from accipiter117/Root (original art, MIT), with Woodland's colour palette for water, grass, sand and snow.
- Clouds, boats, water glints and volcano smoke are drawn by the game's own code.
