// Shared drawing helpers for the Sprite Forge parts packs (human infantry template, 24 x 32).
// Art is written with readable stand-in letters and placed at an x and y on the 24 wide body
// grid; MAP turns the stand-ins into the role letters of forge/presets/palettes.json.

export const W = 24;

// Stand-in letter: palette letter. Roles: skin 01234, cloth A 56789, cloth B #$%&*,
// metal +=?@^, leather ~abcd, accent efghi (dark to light, the base in the middle).
export const MAP = {
  K: 'K', E: 'E', o: 's',
  F: '2', f: '1', P: '3', // skin
  A: '7', a: '6', Q: '8', // cloth A
  C: '%', c: '$', R: '&', // cloth B
  M: '?', m: '=', n: '+', N: '@', V: '^', // metal
  L: 'b', l: 'a', D: '~', J: 'c', // leather and wood
  H: 'a', h: '~', I: 'b', // hair (leather browns)
  G: 'g', g: 'f', Y: 'h', // accent
  W: 'W', // white (teeth)
  Z: 'Z', // mail, filled with a checker of metal steps afterwards
};
export const conv = (row) => [...row].map((ch) => (ch === '.' ? '.' : MAP[ch] || (() => { throw new Error(`No letter for ${ch}`); })())).join('');

/** Place art rows at x on full-width rows starting at y: { y, rows }. */
export function at(x, y, rows) {
  return { y, rows: rows.map((r) => { const full = '.'.repeat(x) + conv(r); return (full + '.'.repeat(W)).slice(0, W); }) };
}
/** Swap stand-in letters in art before placing (for colour variants of one shape). */
export const recolour = (rows, swap) => rows.map((r) => [...r].map((ch) => swap[ch] ?? ch).join(''));

// ---------- The body: torso with both arms, belt and skirt (x 5, rows 10 to 23) ----------
// Regions: T torso, t torso shade, S sleeve, s sleeve shade, B belt, b buckle, k skirt, X hands, x hand shade.
export const TORSO = [
  '.....KTTTK......',
  '....KSTTTTSK....',
  '...KsSTTTTTSK...',
  '..KssKTTTTKSSK..',
  '..KssKTTTTKSSK..',
  '..KssKTTTttKSSK.',
  '.KxXKTTTTTtKsXXK',
  '.KxxKTTTTTtKKXxK',
  '..KKKTTTTTtK.KK.',
  '....KTTTTTtK....',
  '....KBBbBBBK....',
  '...KkkkkkkkkK...',
  '...KkkkkkkkkK...',
  '...KKKKKKKKKK...',
];
// A tapering torso: widest at the shoulders, narrowing to a waist the same width as the hem
// (no flare at the hips), so stick legs join it cleanly. The hands sit where TORSO's do.
export const TORSO_V = [
  '.....KTTTK......',
  '..KKKSTTTTSKKK..',
  '.KsSSTTTTTTSSK..',
  '.KssKTTTTTTKSSK.',
  '.KssKTTTTTTKSSK.',
  '.KssKTTTTTtKSSSK',
  'KxXKKTTTTTtKsXXK',
  'KxxKKTTTTTtKKXxK',
  '.KK.KTTTTTtK.KK.',
  '....KTTTTTtK....',
  '....KBBbBBBK....',
  '....KkkkkkkK....',
  '....KkkkkkkK....',
  '....KKKKKKKK....',
];
export function torso(swap, extra = [], template = TORSO_V) {
  const base = recolour(template, { X: 'F', x: 'f', ...swap });
  const rows = base.map((r) => [...r]);
  // Decoration only lands on cloth: a mark that falls on the outline or outside the body
  // (drawn for the old, wider hem) is left out rather than breaking the outline.
  for (const [x, y, ch] of extra) { const cur = rows[y - 10]?.[x - 5]; if (cur && cur !== '.' && cur !== 'K') rows[y - 10][x - 5] = ch; }
  return at(5, 10, rows.map((r) => r.join('')));
}
// Mail: alternate base and shade in a checker over a region letter.
export function mail(rows, region, a = 'M', b = 'm') {
  return rows.map((r, y) => [...r].map((ch, x) => (ch === region ? ((x + y) % 2 ? b : a) : ch)).join(''));
}

// ---------- Legs: stand, stride and passing (x 5, rows 24 to 30) ----------
// l back leg, L front leg, d back boot, D front boot.
export const LEGS = {
  stand: ['....KllKLLK.....', '....KllKLLK.....', '....KllKLLK.....', '....KllKLLK.....', '....KddKDDK.....', '....KdddKDDDK...', '....KKKKKKKKK...'],
  a: ['....KllKLLK.....', '...KllK.KLLK....', '...KllK..KLLK...', '..KllK....KLLK..', '..KddK....KDDK..', '..KdddK...KDDDK.', '..KKKKK...KKKKK.'],
  b: ['....KLLKllK.....', '...KLLK.KllK....', '...KLLK..KllK...', '..KLLK....KllK..', '..KDDK....KddK..', '..KDDDK...KdddK.', '..KKKKK...KKKKK.'],
};
// Stick legs: each leg a single pixel of cloth inside its outline, open ground between them,
// meeting the tapered torso's hem at its edges. l back leg, L front leg, d and D boots.
export const LEGS_STICK = {
  stand: ['....KlK..KLK....', '....KlK..KLK....', '....KlK..KLK....', '....KlK..KLK....', '....KdK..KDK....', '....KddK.KDDK...', '....KKKK.KKKK...'],
  a: ['....KlK..KLK....', '...KlK....KLK...', '...KlK....KLK...', '..KlK......KLK..', '..KdK......KDK..', '.KddK......KDDK.', '.KKKK......KKKK.'],
  b: ['....KLK..KlK....', '...KLK....KlK...', '...KLK....KlK...', '..KLK......KlK..', '..KDK......KdK..', '.KDDK......KddK.', '.KKKK......KKKK.'],
};
export function legs(swap, marks = {}, template = LEGS_STICK) {
  const out = {};
  for (const [k, rows] of Object.entries(template)) {
    let r = recolour(rows, swap);
    if (marks[k]) r = marks[k](r);
    out[k] = at(5, 24, r);
  }
  return out;
}

// ---------- Heads (x 8, rows 2 to 9): eye at (14, 5), nose pointing right ----------
export const HEAD = [
  '...KKKKK...',
  '..KFFFFFK..',
  '.KFFFFFFFK.',
  '.KfFFFEFFK.',
  '.KfFFFFFFFK',
  '.KffFFFFFK.',
  '..KfFFFFK..',
  '...KKKKK...',
];
export const head = (edit = (r) => r) => at(8, 2, edit(HEAD.map((r) => [...r])).map((r) => r.join('')));
export const set = (rows, list) => { for (const [x, y, ch] of list) rows[y - 2][x - 8] = ch; return rows; };

