# Over the Top: 1815

A real-time Napoleonic command battle seen as a tabletop of painted miniatures. You lead a British
brigade (the 44th and 28th Foot, the 92nd Gordon Highlanders, two companies of the 95th Rifles, the
1st Royal Dragoons and Sandham's battery of 9-pounders) against a French division with cuirassiers,
a battery of 8-pounders and the Old Guard in reserve. Break the French army before yours breaks.

Open `over-the-top-1815/` on the Atlas GitHub Pages site. Laptop first.

## Controls
- Click a regiment, its card or keys 1 to 6 to command it; the camera follows it.
- Drag on the ground to form its line there: the length sets the frontage, dragging left to right faces north.
- Click the ground to march there, click an enemy to engage it (cavalry charge).
- L line, C column, Q square, K skirmish, X charge, H hold fire, Z halt, R reinforce from the reserve.
- Right-drag or WASD to look around, scroll to zoom, F to follow again, Space to pause, M for sound.

## How it is made
- Plain scripts, no build: `meta.js` (sprite index), `audio.js` (all sound made live with Web Audio,
  including an original fife-and-drum march), `game.js` (battle, AI, camera, lens and HUD).
- The miniature look: a WebGL2 lens shader (depth of field that grows with distance from the
  followed regiment, a slight fish-eye bulge, a vignette and a hard-sun grade) over a 2D canvas
  scene with cast shadows made from sprite silhouettes. The scene drops its resolution on slow
  machines (Quality: Auto under Settings).
- This page is a standalone game, not part of the Atlas engine: it does not use the seeded rules,
  commands or saves.

## Art and credits
- Every soldier, gun and the farmhouse are Sprite Forge 3D sheets from this repo
  (`forge/voxel/models/napoleonic-*`, original designs after the uniforms of 1815, MIT),
  rendered at standard size with only the animations the battle uses, at 16 frames for loops,
  and packed as lossless WebP in `sprites/`. Rebuild with `tools/gen/over-the-top-1815-sprites.md`.
- Voices in `voices/` (CC BY 4.0, from Freesound, re-encoded to MP3; credited in the game's Controls panel):
  "Yes Sir - British Male" (freesound.org/s/402020) and "I need to fall back at once!" (freesound.org/s/397302)
  by theuncertainman, and "Oui (yes) - French Male" (freesound.org/s/575724) by Iceofdoom. The 2 to 4 takes are
  pitch and pace variants of the same recordings. Taken from Matthew's TravelBattle: Field Command repo, whose
  other sound files have no recorded source or licence and so are not used here.
- Cries of pain, fleeing yells, charge roars and melee shouts are synthesised voices (Web Audio formant filters).
- Terrain, trees, blood, smoke, flags and the HUD are drawn in code. Fonts: IM Fell English SC and
  Libre Franklin from Google Fonts (SIL Open Font Licence).
