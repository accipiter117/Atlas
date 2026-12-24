# A Not So Fragile Antiquity

A real-time ancient command battle seen as a tabletop of painted miniatures: a Roman army of 225 BC against the
Gauls. Built from Over the Top: 1815 and kept in its own folder. This is an early build (see CHANGELOG.md for what is still to come).

`index.html` is the game, `preview.html` the same battle played by the computer on both sides.
Add `?seed=21` to the address for a fixed field, and `&ground=country` or `&ground=villages` to choose the ground.

## Controls
- Click a unit, its card or 1 to 9 to command it. Shift-click makes a group, B takes the whole line.
- Drag on the ground to draw a line, click to march, Shift-click to queue stops, click an enemy to close with him.
- X charge, E relieve the line, L line, C column, T testudo, Q orbis, H hold pila, Z halt, R reinforce.
- Right-drag or WASD to look around, scroll to zoom, F follow, Space pause, M sound, U hide the interface.

## How it is made
- `game.js` (battle, commander, camera, lens, HUD), `map.js` (the field), `scenery.js` and `crews.js` (scenery and engine crews, the same
  files as in Over the Top: 1815), `audio.js` (all sound, made live), `meta.js` (sprite index).
- Rebuild the sprites: `node tools/gen/ancient-units.mjs`, then `node tools/gen/forge-voxel.mjs --only antiquity-<unit>` for each,
  then `python3 tools/gen/antiquity-pack.py`.
- `preview.html` is `index.html` with `window.ANTIQUITY_DEMO = true` and its own title. Change both together.

## Art and credits
- Every soldier and house is a Sprite Forge 3D sheet from this repo, original designs, MIT.
- Horns, war cries, blows and music are synthesised in the browser. The march is original.
- Grunts in `voices/grunt-1.mp3` to `grunt-4.mp3`: phatphrogstudio, Pixabay numbers 544355, 582547, 520933 and 520841 (Pixabay
  Content Licence), supplied by Matthew, trimmed and levelled.
- `voices/march.mp3`: kave_msri, Pixabay 377667. `voices/river.mp3`: freesound_community, Pixabay 16868 (a stream from a Roman
  bath in Spain), cut to a 20 second loop. All Pixabay Content Licence, supplied by Matthew.
- Fonts: Cinzel and EB Garamond (SIL Open Font Licence, texts in `fonts/`).
