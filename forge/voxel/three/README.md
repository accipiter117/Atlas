# Sprite Forge 3D soldiers for three.js

The same voxel models that make the 2D sprites, exported as real 3D soldiers for three.js games
(Frontier Strike first). One asset pipeline serves both looks.

- Make them: `node tools/gen/forge-voxel-3d.mjs` (the whole Frontier Strike roster from
  `fps/rules/factions.json`, into `fps/assets/models/`), or `node tools/gen/forge-voxel-3d.mjs <id> ...`.
  The workshop's Export dialog has a "3D model (three.js)" download, and the repo export can send it.
- Look at them: `forge/voxel/three-viewer.html` (unit and animation pickers, a 1.8 m post, 10 to 40 m
  views, team colours, aim, a 20-soldier crowd, triangle and draw-call counts).
- Load them: `voxel3d.js` (below). `pose.js` poses a file without three.js (tests, measuring).
- How they are made: `../core/mesh3d.js`. The crouch animations come from `crouch.json`.

## Loader

```js
import { build, load } from '../../forge/voxel/three/voxel3d.js';
const s = build(THREE, json, { teamColour: '#d0452f' });   // or await load(THREE, url, opts)
scene.add(s.object);
s.play('walk', msIntoAnimation);   // each frame; loops wrap, the rest hold their last frame
s.setAim(radians);                 // + aims up; turns the chest (head and arms with it)
s.anchor('muzzle');                // an Object3D on the bone: getWorldPosition, getWorldDirection (+z)
s.fxAt('shoot', ms);               // ['flash'] on the frame the shot fires, else null
s.setTeamColour('#3f8fd6'); s.dispose();
```

`s.anims` lists every animation with frames, ms per frame, loop and duration. Options: `teamColour`,
`material`, `castShadow`, `receiveShadow` (both default on), `aimBone` (default chest), `brighten`.

## File (`sprite-forge-voxel-mesh/1`)

- Axes: y up, facing +z, his left towards +x, metres, feet at y = 0 (standing 1.8 m to the top of the head).
- `voxel`: metres per voxel. `stretch`: a whole-body scale (the loader puts it on `object.scale`).
- `palette`: one flat colour per entry (the letter's own colour, no light baked in). `letters`: the Forge letter of each.
  `team.colours`: the entries that take the team colour.
- `skeleton`: `[{ name, parent, pivot }]` in bone order; `root` first. Pivots are in metres.
- `quads`: `[bone, dir, plane, u0, v0, u1, v1, colour]` per rectangle, in voxel units on Forge axes
  (dir 0 to 5 is +x, -x, +y, -y, +z, -z with Forge x forward, y left, z up; u and v are the other two axes in order).
  A Forge point (x, y, z) is three.js (y, z, x) times `voxel`.
- `anchors`: `{ name: { bone, at, dir? } }`, at in metres from the bone's pivot.
- `anims`: `{ name: { frames, ms, loop, tracks: { bone: { q, p, s } }, fx } }`. Per frame, q is the
  bone's turn (quaternion x, y, z, w), p its shift from its rest place (metres), s its scale. A bone
  with no track stays at rest. The root's p moves the whole body.
