// Sprite Forge 3D (voxel) mode: reading a sheet's index. Shared by the Forge and by games, and
// small on purpose: a game loads this and the sheet, never the renderer.
//
// Index format sprite-forge-voxel-sheet/2:
//   { unit, name, directions: ['E', 'SE', ...], image, size: { w, h },
//     anims: { anim: { ms, length, loop, y, frame: { w, h }, origin: { x, y } } } }
// Each animation is a band of the sheet starting at pixel row y: one row of frames per
// direction, clockwise on screen from facing right. origin is the ground point under the feet.

export const DIR_NAMES_8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
export const DIR_NAMES_16 = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];
export const dirNames = (n) => (n === 16 ? DIR_NAMES_16 : n === 8 ? DIR_NAMES_8 : n === 1 ? ['E'] : Array.from({ length: n }, (_, i) => `D${i}`));

/** Where a frame sits in the sheet: { x, y, w, h, ox, oy }. dir is a number or a name such as 'SW'. */
export function frameRect(index, anim, dir, i) {
  const a = index.anims[anim];
  if (!a) throw new Error(`${index.unit} has no ${anim} animation`);
  const d = typeof dir === 'string' ? index.directions.indexOf(dir) : dir;
  const n = a.loop ? ((i % a.length) + a.length) % a.length : Math.max(0, Math.min(a.length - 1, i));
  return { x: n * a.frame.w, y: a.y + d * a.frame.h, w: a.frame.w, h: a.frame.h, ox: a.origin.x, oy: a.origin.y };
}

/**
 * The direction to show for a movement on screen (dx right, dy down), out of `dirs` (8 or 16).
 * Screen movement is turned back into the ground plane first, because the isometric ground is
 * squashed to half height: a unit walking south-east on the ground moves at 2:1 on screen.
 */
export function directionFor(dx, dy, dirs = 8) {
  const a = Math.atan2(dy * 2, dx); // 0 = right, clockwise on screen
  const step = (Math.PI * 2) / dirs;
  return ((Math.round(a / step) % dirs) + dirs) % dirs;
}

/** Which frame of an animation to show after `ms` milliseconds (non-looping ones hold the last). */
export function frameAt(index, anim, ms) {
  const a = index.anims[anim];
  const i = Math.floor(ms / a.ms);
  return a.loop ? i % a.length : Math.min(i, a.length - 1);
}
