# Sprite Forge 3D: file formats

Sprite Forge 3D makes units as small voxel models and renders them into isometric pixel sprites in 8 (or 16) directions. Everything is plain JSON, written by hand or by Claude, and rendered by `forge/voxel/core/` in Node or the browser. A game never runs the renderer: it loads the finished sheet with `forge/voxel/loader.js`.

```
forge/voxel/
  templates/<template>.json   skeleton, frame size, directions, anchors, animations
  parts/<template>.json       the parts library for that template, by slot
  models/<unit>.json          a unit: a template, a faction pack and one part per slot
  sheets/<unit>.png, .json    the rendered sheet and its index (made by tools/gen/forge-voxel.mjs)
  sheets/index.json           the list of units
  core/                       shapes, skeleton, parts, render, sheet, unit
  loader.js                   for games: load a sheet, pick a facing, draw a frame
  preview.html, gallery.html  look at units (rendered live, or loaded from sheets)
  index.html, workshop/       the workshop: build, pose, change shapes, export
```

## The workshop

`forge/voxel/index.html` (the 3D button in the Sprite Forge) edits units without touching the files:

- **Units**: New starts a unit on any body (soldier, man-at-arms, hunched beast, flyer, four-legged beast, sea creature, serpent, boat); Copy, Rename and Delete as before.
- **Build**: a part per slot from pictures, an army's colours or the unit's own (a colour per role, each shaded into five steps), small, standard or large size, 8 or 16 directions, and Roll for a random soldier with any slot or the army kept.
- **Pose**: an animation's key poses, a slider for each way each joint turns or moves, when each key lands, frames, speed, looping, and the effects on each frame. Every facing redraws as you drag. Copy a pose and paste it into any key, animation or unit, mirror a pose or paste it mirrored (the second half of a walk), and turn on onion skin to see the frames either side.
- **Shapes**: move, resize or recolour a part's shapes, copy, remove, reorder or add one (a box, a ball, a rod, one voxel or a cut-out, on any bone), start a new part of the unit's own in any slot, or mirror the part.
- **The frame strip** under the player shows every frame of the animation, the key poses edged in gold; tap one to go to it. **Side view** shows the unit as a side-view game would.
- **Export**: the unit file, the sprite sheet and its index, an animated GIF, contact sheets (every animation of the unit, or every unit in its army), a game module (below), or a commit to a repo (the unit file, the sheet, and the unit list the gallery reads).

Work is kept in the browser's local storage until it is exported.

## Model space

x is forward, y is to the unit's left, z is up. The ground is z = 0 and the feet stand round x = y = 0. Voxel (x, y, z) fills the cube from (x, y, z) to (x + 1, y + 1, z + 1). A trench soldier is about 44 voxels tall.

## Shapes

A part is a list of shapes in palette letters, painted in order (later shapes win):

| Shape | Meaning |
| --- | --- |
| `{ "box": [x0, y0, z0, x1, y1, z1], "c": "7" }` | a solid box, corners included |
| `{ "ell": [cx, cy, cz, rx, ry, rz], "c": "7" }` | an ellipsoid (body, head, helmet) |
| `{ "rod": [x0, y0, z0, x1, y1, z1], "r": 1, "c": "d" }` | a rounded rod between two points (limbs, rifles) |
| `{ "rbox": [x0, y0, z0, x1, y1, z1], "r": 0.5, "c": "a" }` | a box with edges rounded by `r`, measured to the fraction like an ellipsoid (a pack, a cartridge box, a shako plate); a `box` fills whole voxels from corner to corner |
| `{ "at": [x, y, z], "c": "K" }` | one voxel (an eye, a button) |
| `{ "cut": <shape> }` | removes voxels (the hollow under a brim) |

Any shape may add `"clip": { "x": [lo, hi], "y": [lo, hi], "z": [lo, hi] }` to keep only the voxels inside those ranges (a belt as a band of the body, a brim as a ring).

## Letters are palette roles

Letters follow the Forge's palette roles, each a ramp from dark to light:

| Role | Letters | Used for |
| --- | --- | --- |
| skin | `0 1 2 3 4` | faces, hands (never shaded below `2`) |
| cloth A | `5 6 7 8 9` | the main uniform colour |
| cloth B | `# $ % & *` | the second colour (puttees, blanket roll) |
| metal | `+ = ? @ ^` | helmets, barrels, bayonets |
| leather | `~ a b c d` | boots, belts, packs, rifle stocks |
| accent | `e f g h i` | buttons, badges, trim |
| coat | `j k l m n` | a horse's hide (cavalry), set per unit in `colours.coat` |
| snow | `P Q R T U` | snow lying on a piece's tops (laid on by `snow: true`, white with a cold shadow) |
| trim | `o p r t v` | a second accent, set per unit in `colours.trim` (a light company's green tuft beside yellow facings, a hussar's busby bag, a plume) |

The renderer lights every face from the top left by stepping up or down its colour's ramp (in the rendered look, strongly lit faces climb two steps and deep creases drop one, so all five shades are used), so a part drawn once wears any army's colours: the same greatcoat is horizon blue in `ww1-france` and field grey in `ww1-germany`. Letters outside the ramps keep their colour: `K` is the outline ink, and `W`, `y`, `O`, `S` and `D` (dust) are the effect colours.

## Templates

```json
{
  "format": "sprite-forge-voxel-template/1",
  "id": "trench-soldier",
  "frame": { "w": 56, "h": 60, "ox": 28, "oy": 52 },
  "frames": { "death": { "w": 76, "h": 70, "ox": 38, "oy": 52 } },
  "directions": 8,
  "skeleton": { "bones": [{ "id": "pelvis", "joint": [0, 0, 17] }, { "id": "chest", "parent": "pelvis", "joint": [0, 0.5, 19] }] },
  "anchors": { "dust": { "bone": "chest", "at": [-4, 0.5, 27] } },
  "speeds": { "idle": 160, "walk": 110 },
  "timelines": { "idle": { "frames": 8, "keys": [{}] } }
}
```

- `frame` is the box every frame is drawn in; `ox, oy` is the ground point under the feet. `frames` gives an animation a bigger box of its own (a man lying full length needs more room than a man standing).
- `directions` is 8 (E, SE, S, SW, W, NW, N, NE) or 16. Models may override it.
- Bones are listed parents first. Each turns about its `joint`.
- `shadow`: `false` for no ground shadow (things in water), or `{ "rx", "ry" }` for a bigger one (a horse).
- `water: true`: the surface of the sea is z = 0. Voxels below it are hidden and foam is drawn where the body breaks the surface. Sea templates add `rise` and `dive` animations.
- `anchors` are named points on a bone that effects start from. Parts may add their own (a rifle's `muzzle`, with a `dir` to point the flash along the barrel).

## Animations

A timeline is a few key poses. The Forge fills in the frames between them.

```json
"shoot": {
  "frames": 8, "loop": false, "at": [0, 2, 3, 4, 7],
  "keys": [{}, { "bones": { "arms": [0, 12, -22, 1, 0, 2.5] } }, ...],
  "fx": { "3": ["flash"], "4": ["smoke:0"], "5": ["smoke:1"] }
}
```

- A pose turns bones by `[about x, about y, about z]` degrees, optionally followed by a shift `[dx, dy, dz]` and a scale `[sx, sy, sz]` about the joint (1 is full size; a bone scaled to nothing is not drawn: a portal tearing open from a slit, a light spilling out), and may move the whole body with `"root": [dx, dy, dz]`.
- Two bones with no parts hide things: `gate` hides everything behind the plane across x at its joint, `gate2` everything beyond it, except bones whose names begin with `fx`, so a ship can sail out of a portal or into one (their joints rest far away).
- `at` gives the frame each key lands on; without it keys are spread evenly. `eased: false` gives even motion (a walk) instead of easing into each key.
- `loop: false` plays once; a game holds the last frame (a body stays down).
- `fx` adds effects to single frames: `flash`, `spark` (a small, suppressed flash), `blast:0` and `blast:1` (a shotgun spitting a tongue of flame, then its dying flame) and `smoke:0` to `smoke:2` at the muzzle, `dust:0` and `dust:1` on the ground under the `dust` anchor, `hit`, which lights the whole figure for one frame (a hit with no blood), `fire:0` to `fire:2` and `frost:0` to `frost:2` at the `flame` or `frost` anchor (a cast spell, a torch), and on water `wave:0` to `wave:3` (ripples spreading round the `ripple` anchor) and `splash:0` to `splash:2` (spray thrown up at the `splash` anchor). `snow:0` to `snow:11` is snow blowing off the `snow` anchor (one seamless loop). `cloud:0` to `cloud:6` is a billowing cloud of dust and smoke on the ground that grows with the number (a building falling), sized with the unit. `puffs:0` to `puffs:7` is powder smoke: a line of small round puffs thrown out of the muzzle at 0, then carried back past the shooter and up, swelling and thinning away by 7; `puffs*3` makes them three times the size (a cannon). Give it a fixed anchor (a root-level bone with no shapes, posed where the muzzle was when it fired) so the smoke hangs in the air while the shooter moves on: `puffs@smoke:3`.
- Any effect can be sent to another anchor with `@`: `smoke@chimney2:1`, `fire@brazier:0`, `cloud@a3:4`. A piece with two chimneys or three fire bowls names an anchor for each.

The trench soldier has idle, walk, shoot, hurt and death.

## The templates

| Template | For | Bones | Animations |
| --- | --- | --- | --- |
| `trench-soldier` | WW1 infantry (Over the Top) | pelvis, thighs and shins, chest, head, one `arms` bone holding the weapon in both hands | idle, walk, shoot, hurt, death, run, charge (bayonet levelled), reload, prone (goes down and holds, ready to fire), crawl |
| `man-at-arms` | medieval foot soldiers (the Witcher armies) | the same, with the arms split into `armR` (the weapon) and `armL` (the shield) | idle, walk, attack, hurt, death |
| `beast` | hunched, clawed monsters (nekker, ghoul, drowner, hag) | pelvis, bent legs, a chest leaning forward, head, two long arms | idle, walk, attack (a rake with both claws), hurt, death |
| `flyer` | winged monsters on two legs (harpy, fleder) | the soldier's legs and body, with `wingL`/`wingR` and their tips `wingL2`/`wingR2` | idle (hovering), walk (flying), attack (a clawed dive), hurt, death (falls to the ground) |
| `beast4` | four-legged beasts (hound, horse and rider, griffin) | `hips` and `chest`, neck, head, tail, two-part legs, optional wings and a `rider` with a `riderArm` | idle, walk (a trot), attack (a lunge), hurt, death (falls on its side) |
| `sea` | a siren rising from the waves | a fish tail (`tail1`, `tail2`, `body`), `waist`, `chest`, head, arms and fin-wings | idle, walk (swimming), attack, hurt, death (sinks), rise, dive |
| `serpent` | a sea serpent | ten body segments `s0` to `s9` and a head | idle, walk, attack, hurt, death, rise, dive |
| `vehicle` | tanks and lorries | `hull`, `treads` (the track links or wheel spokes, stepped back and forth while driving), `turret`, `gun` | idle (turret scanning), walk (driving, dust), shoot (recoil, flash, smoke), hurt, death (turret thrown, the wreck burns) |
| `building` | houses, farms, bunkers | `base` (walls), `roof`, `flag`, `rubble` (below ground until it falls), `build` (no parts: how far it is built) | idle (chimney smoke), walk is **Build** (course by course), attack is **Burning**, hurt, death (collapses into rubble) |
| `piece` | Woodland buildings, forts, tokens, markers and build effects | `base` (most of it), and `spin`, `spin2`, `arm`, `sway`, `sway2`, `drop`, `fig`, `fig2` and `ring` for the parts that live (a winch wheel, a crane jib, a hanging sign, a felled tree, scaffolding faces), each piece setting their joints | idle only (or `build`, `destroy` for the effects) |
| `scenery` | world map mountains, hills and trees, drawn a voxel to a pixel and seen from the front (no turn) with a lower light from the left | `base`, and `sway` for a tree's lean | walk (the still picture the map paints) and idle (a tree's sway: rest, lean, lean the other way) |
| `flag` | a faction flag on a short pole | `pole` and six cloth strips `c0` (by the pole) to `c5` (the flying end), each turning a little more than the last so a wave runs along it | idle (waving) |
| `cavalry` | a rider on a horse (mounted witchers, knights, officers) | the horse (`hHips`, `hChest`, `hNeck`, `hHead`, `hTail`, two-part legs `legFL`/`legFL2` and so on) with a man-at-arms seated on `hChest` | idle, walk (a trot), attack (a cut from the saddle), hurt, death (horse and rider fall) |
| `ruler` | the Continent's rulers (Woodland's Witcher campaign) | the man-at-arms' body with elbows (`foreR`, `foreL`), a prop in each hand (`propR`, `propL`) with two moving bits each (`gadR`, `gadR2`, `gadL`, `gadL2`), a `skirt` for robes and gowns, a `cape`, and effect bones `fxA` to `fxC` (petals, leaves) | idle (16), walk (8), command (10, held), speak (6, looping), hurt (4), kneel (8, held) |
| `ghostship` | the Wild Hunt's Naglfar and its portal | `carry` (moves it all), `ship` (bob), `fore` and `aft` (the hull's halves, to break apart), three masts and four sail bones, `ramp` and `figR` (the gangway and riders), `mist`, `mist2`, `ice`, two wake bones, and `fx` bones for the portal, spray, shards, splinters and the door's light | idle, walk (sailing over sea or land), arrive (out of a portal), depart (into one), deploy (riders down the gangway), hurt, death (breaks up and sinks into the mist) |
| `boat` | barges and longships | `hull`, `mast`, `sail`, `oarsL`, `oarsR` | idle (riding the swell), walk (rowing), attack (a surge), hurt, death (sinks) |

The cavalry parts library has every man-at-arms part (so any rider kit fits) plus horse legs, body (plain, caparison, barding), head (plain, chanfron, light mane), tail and tack, drawn in the coat letters.

**Secondary motion.** A template's `follow` list makes loose parts trail the body: each entry names a `bone` (a cape, plume or tail), a `gain`, a `max` angle, a `lag` in frames and whether it swings `up` or `hangs`; `moving` gives each animation a speed (walk 1.1 for soldiers, 1.4 for beasts). `posesOf(u, anim)` adds the swing to the hand-posed keys, so a cloak flies out behind a running man and settles when he stops.

The man-at-arms has a taller frame (60 by 64) so a sword raised overhead fits, and its attack is a sword cut; units may replace it with their own (a spear thrust, a crossbow shot). Its parts library adds a `shield` slot after the weapon.

## Parts libraries

```json
{
  "format": "sprite-forge-voxel-parts/1",
  "template": "trench-soldier",
  "slots": ["legs", "boots", "kit", "body", "head", "headgear", "arms", "weapon"],
  "parts": {
    "headgear": {
      "adrian": { "name": "Adrian helmet", "text": "...", "pieces": [{ "bone": "head", "shapes": [] }] }
    },
    "weapon": {
      "lebel": { "name": "Lebel rifle", "pieces": [], "anchors": { "muzzle": { "bone": "arms", "at": [16.5, 2.4, 28.8], "dir": [1, 0.4, 0.3] } } }
    }
  }
}
```

Slots paint in the order listed, so a later slot wins where two overlap (the helmet over the head). A part can hang pieces on several bones (a greatcoat's body on the chest and its skirts on the pelvis).

## Units

```json
{
  "format": "sprite-forge-voxel/2",
  "id": "ww1-france-poilu",
  "name": "French poilu (1916)",
  "template": "trench-soldier",
  "pack": "ww1-france",
  "licence": "Original art by the owner of Atlas, MIT",
  "credits": "Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode",
  "parts": { "legs": "puttees", "boots": "ankle-boots", "kit": "pack-m1893", "body": "greatcoat", "head": "face-moustache", "headgear": "adrian", "arms": "rifle-ready", "weapon": "lebel" }
}
```

A unit may also give:

- `extra`: pieces of its own, painted after every slot;
- `ownParts`: `{ slot: { partId: part } }`, its own copies of parts, looked up before the library's (the workshop's Shapes tab makes these, so an edited helmet changes only this unit);
- `timelines` and `speeds`: its own animations (the workshop's Pose tab makes these);
- `size`: `"large"` draws the unit half as big again, for games that show units at game size (frames, scale and shadow all grow by 1.5); `"hd"` draws it three times as big (twice large), for drawing at half scale on high-density screens;
- `frame`, `frames` or `directions` (8 or 16);
- `rim`: `{ "bones": ["head"], "inner": 1, "outer": 2 }`, a firmer line round chosen bones: their own edge pixels `inner` steps darker where they meet empty space or something behind them, and the outline outside them `outer` steps darker still (a monster's head standing out from its shoulders);
- `stretch`: `[sx, sy, sz]`, the whole figure scaled along its own axes after posing: `[1.16, 1.16, 0.76]` makes a dwarf short and broad, `[1.12, 1.12, 1.1]` a big jarl. Frames and the shadow grow to fit;
- `aura`: `["fire"]` or `["frost"]`, flames or ice glints that flicker on every frame of every animation, at the part's `flame` or `frost` anchor (or the weapon tip);
- `anchors`: anchors of its own, `{ name: { bone, at } }`, beside the parts' anchors;
- `style`: the look, `"classic"` (cube-lit voxels, ink outline, round shadow) or `"rendered"` (voxels half the size, smooth shading from each shape's own curve, darker creases, edges in each colour's own darker shade instead of ink, metal that glints, and a shadow cast in the unit's own outline), or your own mix: `{ "detail": 2, "smooth": true, "ao": true, "edges": "self", "cast": true }` (`edges` is `ink`, `self` or `none`; `"exact": true` also scales cones, half-spaces and `and` shapes with the detail, which detail above 1 needs for them to land where drawn: the map art uses it, older sheets were drawn without it);
- `team`: a role (`"clothA"`, `"clothB"` or `"accent"`) that games paint in each player's colour; the sheet gets a mask beside it (`<unit>-team.png`) and `team` in its index;
- `layers: true`: on a template with a `split` (the vehicle's turret), also write the base and the layer as sheets of their own, so a game can turn the turret separately (`split` in the index gives their names and the turret's pivot for each facing; the loader's `u.layers.draw(ctx, anim, hullDir, turretDir, i, x, y, scale)` does the rest);
- `colours`: its own palette, `{ role: "#base" }` for any of the six roles (or five colours, dark to light), so a monster, a beast or a boat needs no army pack of its own. Picking an army's colours in the workshop replaces them.

Pieces (the `piece` and `flag` templates, and anything else) may also give:

- `hd: true`: the generator also writes sharper sheets for high-density screens: the unit at size `hd`, one sheet per animation in `sheets/hd/<unit>/<anim>.png` (so no image grows past what a phone will decode), listed in `sheets/hd/<unit>.json` with `drawScale: 0.5`. Drawn at half scale they show at the large size with twice the detail. `node tools/gen/forge-voxel.mjs --hd [ids]` makes only these.
- `snow: true`: the winter version (or `{ "above": z, "flat": k }`: only higher than z, a snow-capped peak, and only where the surface faces up by k or more, so cliffs stay bare). Every voxel with open sky above it on its own bone (a roof, a log pile, a wall's coping) turns to snow, a little thick on wide tops; walls, undersides, glass, flames and water keep their colours;
- `spots`: `{ name: [x, y, z] }` in model space (or a list of points), the places a game animates or pins things to: `flag`, `smoke`, `glow`. `spotsOf(u)` in `core/unit.js` turns them into `[x, y]` art pixels from the foot, y negative going up, seen facing right;
- `joints`: `{ bone: [x, y, z] }`, joints of its own for the template's bones (a winch wheel turns about its axle wherever the piece puts it);
- `bones`: `[{ id, parent, joint }]`, bones of its own added after the template's, each after its parent (the Iron Legion's right arm, which leaves the rifle to throw or stab, and a grenade and a knife hung out of sight inside the body until a key pose puts them in the hand);
- `yaw`: a set turn in degrees (the `piece` template turns every piece 45 degrees and has one facing, so it is seen from the south east);
- `anims`: only these animations (`["build"]` for an effect that is nothing but a build);
- `fit`: `[w, h]` pixels the drawing must fill (without its shadow); `tools/gen` scales the model and sizes its frame to match (the world map buildings are fitted to the sprites they replace);
- `light`: `[x, y, z]` towards the light, for a piece that wants it lower and more from the left (the `scenery` template, so a peak's right face falls into shade);
- `face`: one facing drawn in every direction (`1`, the south-east view), for a piece that always faces the viewer, such as a portal;
- `shadow` and `pitch`: its own ground shadow (`false` for none) and camera angle (the `flag` template looks from 12 degrees, nearly side on, so the emblem reads).

`pack` is any Forge army pack in `forge/presets/packs/` that has the six palette roles. Packs without smoke or orange (the medieval armies) get the standard effect colours.

## Sheets

`node tools/gen/forge-voxel.mjs` renders every unit in `models/` to `sheets/<unit>.png` (an indexed PNG) and `sheets/<unit>.json`:

```json
{
  "format": "sprite-forge-voxel-sheet/2",
  "unit": "ww1-france-poilu", "name": "French poilu (1916)",
  "directions": ["E", "SE", "S", "SW", "W", "NW", "N", "NE"],
  "anims": {
    "walk": { "ms": 110, "length": 8, "loop": true, "y": 480, "frame": { "w": 56, "h": 60 }, "origin": { "x": 28, "y": 52 } }
  },
  "size": { "w": 760, "h": 2480 }, "image": "ww1-france-poilu.png",
  "licence": "...", "credits": "..."
}
```

Each animation is a band of the sheet starting at pixel row `y`: one row of frames per direction, clockwise on screen from facing right. A sheet is never part of a game's first load.

**Format 3** saves space two ways, and `frameRect` and the loader handle both:

- `anims[a].cols`: the column each frame is drawn from. A frame identical to an earlier one in the same animation (a held pose) is stored once: `"cols": [0, 1, 2, 3, 4, 5, 6, 0]`.
- `rows` and `mirror`: a unit with `"mirror": true` stores only the east half of its facings (`"rows": ["E", "SE", "S", "N", "NE"]`) and the game draws the rest flipped left to right (`"mirror": { "SW": "SE", "W": "E", "NW": "NE" }`), as Age of Empires did. About 40 percent smaller. A flipped facing holds its weapon in the other hand and is lit from the other side, so it is set per unit: on for the creatures, boats and the tank, off for soldiers. `frameRect` returns `flip: true` for those, with `ox` measured from the right edge.

A sheet without either stays format 2. Format 3 may also carry `team` (player colours: the loader's `u.inColour('#2050c0')` repaints them), `split` (layers) and `animNames` (what the animations mean on that body: a building's walk is Build).

## In a game

```js
import { loadUnit, directionFor } from './forge/voxel/loader.js';
const poilu = await loadUnit('ww1-france-poilu');
const dir = directionFor(dx, dy, poilu.dirs); // dx, dy: his movement on screen
poilu.draw(ctx, 'walk', dir, poilu.frameAt('walk', msSinceHeStarted), x, y, 2); // feet at (x, y), 2x
```

### A game module

For games that use the 2D Forge's sprite modules (the Woodland format: `idleHref`, `walkHref`, `attackHref`, `hurtHref`, `deathHref`, `animHref`, `dims`, `unitIds` and the `_MS` and `_LEN` constants), Export makes a module from the open unit or its whole army: `core/module.js` builds it from rendered sheets, embedding them as PNGs. Unit ids are the end of each unit's id (`witcher-hunt-hound` is `hound`). It also has `dirHref(id, anim, dir, i)` for every facing, `directionFor(dx, dy)`, `riseHref` and `diveHref` for sea creatures, `unitInfo(id).map.water` and `.flying`, and `ready`, a promise for the images.

- **Isometric**: facing right is the south-east view, with all 8 facings.
- **Side view** (`sideView(u)` in `core/unit.js`): the camera drops from 30 degrees to 12, one facing, facing right, for a side-on map. The frames grow 15 percent taller at the top.

- **Pieces** (`gameModule(title, entries, { pieces: true, px: 4 })`): one facing, the south-east view, mirrored by the game for facing left. `px` is the map units an art pixel covers (8 for units like the Woodland sprites; 4 for pieces drawn at double detail). `moduleEntry(key, u, frames, index, png, { map: spotsOf(u) })` puts a piece's spots in `unitInfo(id).map`.

Soldiers report the Woodland body box (24 by 32 at the small size); creatures, boats and pieces report what their first idle frame covers (an effect with no idle, the middle frame of its animation).

`directionFor` turns movement on screen back into the ground plane (the isometric ground is squashed 2:1), so a man walking down-right at 2:1 faces south-east.
