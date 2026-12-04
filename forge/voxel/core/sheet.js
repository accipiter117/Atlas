// Sprite Forge 3D (voxel) mode: reading a sheet's index. Shared by the Forge and by games, and
// small on purpose: a game loads this and the sheet, never the renderer.
//
// Index format sprite-forge-voxel-sheet/2:
//   { unit, name, directions: ['E', 'SE', ...], image, size: { w, h },
//     anims: { anim: { ms, length, loop, y, frame: { w, h }, origin: { x, y } } } }
// Each animation is a band of the sheet starting at pixel row y: one row of frames per
// direction, clockwise on screen from facing right. origin is the ground point under the feet.
//
// Format 3 adds two savings, both optional:
//   rows: the directions that have a row in the sheet, in order. The others are drawn as the
//     mirror image of the row named in mirror: { W: 'E', SW: 'SE', NW: 'NE' } (8 directions
//     stored as 5, the way classic RTS games did it).
//   anims[a].cols: for each frame, the column it is drawn from, so a held pose (the end of a
//     death, a pause in a reload) is stored once: [0, 1, 2, 3, 3, 3].
//   team: { role, letters, image }: player colours. image is a mask the size of the sheet, grey
//     where the team colour shows (one grey per ramp step); recolour() paints a player's ramp there.

export const DIR_NAMES_8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
export const DIR_NAMES_16 = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];
export const dirNames = (n) => (n === 16 ? DIR_NAMES_16 : n === 8 ? DIR_NAMES_8 : n === 1 ? ['E'] : Array.from({ length: n }, (_, i) => `D${i}`));

/**
 * Where a frame sits in the sheet: { x, y, w, h, ox, oy, flip }. dir is a number or a name such
 * as 'SW'. flip: draw it mirrored left to right (ox is then measured from the right edge).
 */
export function frameRect(index, anim, dir, i) {
  const a = index.anims[anim];
  if (!a) throw new Error(`${index.unit} has no ${anim} animation`);
  const name = typeof dir === 'string' ? dir : index.directions[dir];
  const rows = index.rows || index.directions;
  let row = rows.indexOf(name); let flip = false;
  if (row < 0 && index.mirror && index.mirror[name]) { row = rows.indexOf(index.mirror[name]); flip = true; }
  if (row < 0) throw new Error(`${index.unit} has no ${name} facing`);
  const n = a.loop ? ((i % a.length) + a.length) % a.length : Math.max(0, Math.min(a.length - 1, i));
  const col = a.cols ? a.cols[n] : n;
  return { x: col * a.frame.w, y: a.y + row * a.frame.h, w: a.frame.w, h: a.frame.h, ox: flip ? a.frame.w - a.origin.x : a.origin.x, oy: a.origin.y, flip };
}

/** Which directions a mirrored sheet keeps (the east half), and which it draws by mirroring. */
export function mirrorPlan(n) {
  const names = dirNames(n); const keep = []; const mirror = {};
  names.forEach((name, d) => { const m = (((n / 2 - d) % n) + n) % n; if (d <= n / 4 || d >= (3 * n) / 4) keep.push(d); else mirror[name] = names[m]; });
  return { keep, mirror };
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

/** Five steps from dark to light round one colour (#rrggbb), for a player colour. */
export function teamRamp(hex) {
  const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255];
  return [0.5, 0.72, 1, 1.3, 1.6].map((k) => c.map((v) => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1) * 0.6)));
}
const GREY_STEP = (g) => Math.max(0, Math.min(4, Math.round((g - 40) / 50)));
/**
 * Paint a player colour into RGBA pixels (a sheet or a frame) where the team mask is set.
 * pixels and mask: Uint8ClampedArray of the same size. Changes pixels in place.
 */
export function recolour(pixels, mask, hex) {
  const ramp = teamRamp(hex);
  for (let i = 0; i < mask.length; i += 4) { if (!mask[i + 3]) continue; const c = ramp[GREY_STEP(mask[i])]; pixels[i] = c[0]; pixels[i + 1] = c[1]; pixels[i + 2] = c[2]; }
  return pixels;
}

