# Over the Top: 1815

A real-time Napoleonic command battle seen as a tabletop of painted miniatures. You lead a British
division (two infantry brigades with Highlanders, the 95th Rifles and the 52nd light companies, the
Royal Dragoons and two regiments of light dragoons, and three batteries) against a French division
with voltigeurs, grenadiers, cuirassiers, hussars, a grand battery and the Old Guard in reserve.

Choose a Skirmish (a brigade each, a small field, 15 minutes) or a Battle (a division each, a big field,
25 minutes) on the start screen. Every battle is fought on a new field of farms, a chateau, a village, woods, hedgerows, a stream with
bridges and fords, and a ridge for each army. Hold the farms and the village to score points every
minute until nightfall (25 minutes), or break the French army first.

Open `over-the-top-1815/` on the Atlas GitHub Pages site. Laptop first.

## Controls
- Click a regiment, its card or keys 1 to 9 to command it; the camera follows it. Shift-click to
  make a group, click a brigade's name (or B) for the whole brigade; orders go to the whole group.
- Click a farm, the chateau or a village building with infantry selected to garrison it.
- Click the map in the corner to look there.
- Hover over any regiment or any ground to see what it is doing: cover, concealment, disorder,
  line of sight to the guns. Woods keep out horse and guns and favour skirmishers.
- Drag on the ground to form its line there: the length sets the frontage, dragging left to right faces north.
- Click the ground to march there, click an enemy to engage it (cavalry charge).
- L line, C column, Q square, K skirmish, X charge, H hold fire, Z halt, R reinforce from the reserve.
- Right-drag or WASD to look around, scroll to zoom, F to follow again, Space to pause, M for sound.

## How it is made
- Plain scripts, no build: `meta.js` (sprite index), `map.js` (the field generator and the questions
  the battle asks of the ground: what is here, how fast, can I see you, where do I cross), `audio.js` (all sound made live with Web Audio,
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
- Grunts in `voices/grunt-1.mp3` to `grunt-4.mp3`: phatphrogstudio, Pixabay numbers 544355, 582547, 520933 and 520841 (Pixabay
  Content Licence), supplied by Matthew, trimmed and levelled.
- `voices/march.mp3`: kave_msri, Pixabay 377667. `voices/river.mp3`: freesound_community, Pixabay 16868 (a stream from a Roman
  bath in Spain), cut to a 20 second loop. `voices/musket.mp3`: tuomas_data, Pixabay 176892. All Pixabay Content Licence, supplied by Matthew.
- Cries of pain, fleeing yells and charge roars are synthesised voices (Web Audio formant filters).
- Terrain, trees, blood, smoke, flags and the HUD are drawn in code. Fonts: IM Fell English SC and
  Libre Franklin from Google Fonts (SIL Open Font Licence).
