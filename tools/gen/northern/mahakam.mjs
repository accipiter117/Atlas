// Mahakam: dwarven miners, smiths and stubborn fighters. Slate steel, bronze and rust-brown
// leather, big beards. Dwarves use the human grid and frame but a build of their own: about
// 24 art pixels tall (a human is about 30), as broad or broader, with short thick legs.
// Original designs; the emblem is an anvil under a mountain peak, in bronze.

import { P, merge, unitTimelines, fxOn, common, clone } from './kit.mjs';

// Beards: ginger, black, iron grey (base and shade). Lamp flame. A ruddier and a darker skin.
const extra = {
  H: '#b8562a', J: '#8a3e1e', N: '#2a2420', M: '#4a3e36', D: '#8d8a86', B: '#6b6864',
  Y: '#ffd35a', O: '#ff8a2a', T: '#b07a4e', t: '#8a5a36', j: '#c8936a', R: '#e0907a',
};
const parts = {}; const units = {}; const timelines = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const fill = (rows, map) => rows.map((r) => [...r].map((ch) => map[ch] ?? ch).join(''));
const HAND = [19, 20]; // the dwarf's weapon hand (lower than a human's)

// ---------- The dwarf body (x 3, rows 14 to 24): broad shoulders, arms to the hands at row 20 ----------
// Regions: T torso, t torso shade, S arm, s arm shade, X hand, x hand shade, B belt, b buckle, k skirt.
const TORSO = [
  '..KKKKKKKKKKKKKKK..',
  '.KSSSSTTTTTTTTSSSSK',
  '.KsSSKTTTTTTTtKSSSK',
  '.KsSSKTTTTTTTtKSSSK',
  '.KsSSKTTTTTTTtKSSSK',
  '.KsSSKTTTTTTTtKSSSK',
  '.KxXXKTTTTTTTtKXXxK',
  '.KKKKKBBBbBBBBKKKKK',
  '.....KkkkkkkkkK....',
  '.....KkkkkkkkkK....',
  '.....KKKKKKKKKK....',
];
const dwarfTorso = (map, marks = []) => {
  const rows = fill(TORSO, { X: '2', x: '1', ...map }).map((r) => [...r]);
  for (const [x, y, ch] of marks) { const cur = rows[y - 14]?.[x - 3]; if (cur && cur !== '.' && cur !== 'K') rows[y - 14][x - 3] = ch; }
  const L = P(3, 14, rows.map((r) => r.join('')));
  return { ...L, rows: L.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join('')) };
};
// Short thick legs (rows 25 to 30): l back leg, L front leg, d back boot, D front boot.
const LEGS = {
  stand: ['.....KllK.KLLK.....', '.....KllK.KLLK.....', '.....KllK.KLLK.....', '.....KddK.KDDK.....', '.....KdddKKDDDK....', '.....KKKKKKKKKK....'],
  a: ['.....KllK.KLLK.....', '....KllK...KLLK....', '....KllK...KLLK....', '....KddK...KDDK....', '...KdddK...KDDDK...', '...KKKKK...KKKKK...'],
  b: ['.....KLLK.KllK.....', '....KLLK...KllK....', '....KLLK...KllK....', '....KDDK...KddK....', '...KDDDK...KdddK...', '...KKKKK...KKKKK...'],
};
const dwarfLegs = (map) => Object.fromEntries(Object.entries(LEGS).map(([k, r]) => [k, P(3, 25, fill(r, map))]));

// ---------- Head with a big beard (rows 7 to 21): eye at (15, 10), nose to the right ----------
function dwarfHead(skin, beard, { long = true, braid = false } = {}) {
  const [F, f, Pl] = skin; const [H, h] = beard;
  const rows = [
    '....KKKKK.....',
    '...KFFFFFK....',
    '..KFFFFFFFK...',
    '..KfFFFEFFK...',
    '..KfFFFFFRFK..',
    '..KHHHHHHHHK..',
    '..KHhHHHHHHK..',
    '..KHHHHHHHHK..',
    '...KHHhHHHHK..',
    '...KHHHHHHK...',
    '....KHHhHHK...',
    ...(long ? ['....KHHHHHK...', '.....KHhHK....', '.....KHHHK....', '......KHK.....', '.......K......'] : ['.....KHHK.....', '......KK......']),
  ];
  let L = P(6, 7, fill(rows, { F, f, P: Pl, H, h, R: 'R' }));
  if (braid) L = merge(L, P(11, 19, [`K${'g'}K`, `KgK`, '.K.'])); // a bronze clasp on the braid
  return L;
}
part('head-dwarf-ginger', 'Dwarf, ginger beard to the belt', 'head', { body: dwarfHead(['2', '1', '3'], ['H', 'J'], { braid: true }) });
part('head-dwarf-black', 'Dwarf, black braided beard', 'head', { body: dwarfHead(['T', 't', 'j'], ['M', 'N'], { braid: true }) });
part('head-dwarf-grey', 'Dwarf, iron grey beard', 'head', { body: dwarfHead(['3', '2', '4'], ['D', 'B']) });

// ---------- Helmets and caps ----------
part('helm-dwarf-round', 'Round helm, bronze rim, nose guard', 'helmet', { body: P(7, 4, [
  '....KKKKK....',
  '...K@????K...',
  '..K@??????K..',
  '..K???????=K.',
  '.KgggggggggK.',
  '..KK....K?K..',
  '........K?K..',
  '.........K...',
]) });
part('cap-dwarf-flat', 'Flat cap, rust brown', 'helmet', { body: P(7, 5, [
  '...KKKKKK....',
  '..K&%%%%%K...',
  '.K%%%%%%%$K..',
  '.KKKKKKKKKKK.',
]) });
part('cap-dwarf-miner', 'Leather miner\'s cap with a candle', 'helmet', { body: P(8, 2, [
  '.....K....',
  '....KcK...',
  '....KcK...',
  '..KKKgKK..',
  '.KbbbbbbK.',
  'KbbbbbbbaK',
  'KaaaaaaaaK',
  '.KKKKKKKK.',
]) });

// ---------- Shields, packs and weapons ----------
part('shield-dwarf-round', 'Small round shield, anvil and peak', 'shield', { shield: P(0, 16, [
  '..KKKKK..',
  '.KgggggK.',
  'Kg77g77gK',
  'Kg7ggg7gK',
  'Kg7ggg7gK',
  'Kg77777gK',
  '.KgggggK.',
  '..KKKKK..',
]) });
part('back-dwarf-boltcase', 'Bolt case on the back', 'back', { back: P(3, 12, ['.K^K^K.', 'KbbbbbK', 'KbgggbK', 'KbbbbbK', 'KbbbbbK', 'KbabbbK', 'KbbbbbK', 'KggggaK', '.KKKKK.']) });
part('back-dwarf-rope', 'Coil of rope and a tool sack', 'back', { back: P(2, 12, ['..KKKK..', '.KccccK.', 'KcKKKKcK', 'KcK..KcK', 'KcKKKKcK', '.KccccKK', '.KbbbbbK', 'KbbabbbK', 'KbbbbbaK', '.KKKKKK.']) });
const axeHead = [
  '..KKKK.',
  '.K???@K',
  'KK==?^K',
  'KbK=?^K',
  'KbKK=@K',
  'KbK.KK.',
];
part('weapon-dwarf-axe', 'Big single-bladed axe', 'weapon', { weapon: merge(P(18, 8, axeHead.map((r) => r.replace(/b/g, 'a'))), P(18, 14, Array(10).fill('KaK').concat(['K~K', '.K.']))) }, { strike: { kind: 'axe', hand: HAND, colours: { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'a', tip: '?', point: '^', pennant: '7' }, skin: '2', reach: 10 } });
part('weapon-dwarf-arbalest', 'Heavy crossbow', 'weapon', { weapon: P(9, 14, [
  '.............K.',
  '............K?K',
  '............K?K',
  '............K=K',
  'KKKKKKKKKKKKK?K',
  'KbbbbbgbbbabaK=',
  'KaKKKKKKKKKKK?K',
  'K~K.........K=K',
  '.K..........K?K',
  '............K?K',
  '.............K.',
]) }, { strike: { kind: 'crossbow', hand: HAND, colours: { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });
// The pick, held upright: a long haft with a two-pointed head across the top (a T, unlike the axe).
part('weapon-dwarf-pick', 'Miner\'s pick', 'weapon', { weapon: merge(
  P(14, 8, ['KKK.....KKK', 'K=?KKKKK??K', '.K=???@??K.', '..KKKKKKK..']),
  P(18, 11, Array(13).fill('KbK').concat(['KaK', '.K.'])),
) }, { strike: { kind: 'hammer', hand: HAND, colours: { blade: '?', edge: '^', guard: 'g', grip: 'b', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });

// ---------- Bodies and legs ----------
part('body-dwarf-plate', 'Slate plate over mail, bronze buckle', 'torso', { body: dwarfTorso({ T: '7', t: '6', S: 'Z', s: '=', B: 'b', b: 'g', k: '%' }, [[12, 15, 'g'], [13, 15, 'g'], [11, 16, 'g'], [14, 16, 'g']]) });
part('body-dwarf-jack', 'Rust padded jack, slate pauldrons', 'torso', { body: dwarfTorso({ T: '%', t: '$', S: '7', s: '6', B: 'b', b: 'g', k: '%' }, [[10, 15, '$'], [10, 17, '$'], [10, 19, '$']]) });
part('body-dwarf-miner', 'Leather jerkin, rust sleeves', 'torso', { body: dwarfTorso({ T: 'b', t: 'a', S: '%', s: '$', B: 'a', b: 'g', k: '7' }, [[12, 16, 'g']]) });
part('legs-dwarf-steel', 'Short legs, steel and leather boots', 'legs', { legs: dwarfLegs({ l: '6', L: '7', d: '~', D: 'a' }) });
part('legs-dwarf-rust', 'Short legs, rust breeches', 'legs', { legs: dwarfLegs({ l: '$', L: '%', d: '~', D: 'a' }) });
part('shadow-dwarf', 'Shadow (broad)', 'shadow', { shadow: P(6, 31, ['ssssssssssss']) });

// ---------- Soldiers ----------
const settings = (anims, more = {}) => ({ ...clone(common), anims, ...more, strike: { ...clone(common.strike), hand: HAND } });

// Axeman: hefts the axe and settles it.
{
  const t = unitTimelines('axeman', 'Mahakam axeman', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 7 && i <= 10) f.weapon = [0, i === 7 || i === 10 ? -1 : -3];
    if (anim === 'idle' && i >= 12 && i <= 13) f.shield = 1;
  } });
  Object.assign(timelines, t.timelines);
  units.axeman = { name: 'Mahakam axeman', parts: ['shadow-dwarf', 'legs-dwarf-steel', 'body-dwarf-plate', 'head-dwarf-ginger', 'helm-dwarf-round', 'shield-dwarf-round', 'weapon-dwarf-axe'], settings: settings(t.anims) };
}
// Arbalester: winds the crossbow, then leans in to peer along it.
{
  const t = unitTimelines('arbalest', 'Mahakam arbalester', { attack: 'crossbow', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 3 && i <= 6) f.weapon = [i % 2 ? -1 : 0, 0];
    if (anim === 'idle' && i >= 10 && i <= 13) f.body = [1, 0];
  } });
  Object.assign(timelines, t.timelines);
  units.arbalest = { name: 'Mahakam arbalester', parts: ['shadow-dwarf', 'back-dwarf-boltcase', 'legs-dwarf-rust', 'body-dwarf-jack', 'head-dwarf-black', 'cap-dwarf-flat', 'weapon-dwarf-arbalest'], settings: settings(t.anims) };
}
// Sapper: leans on the pick; the cap's candle flickers in every frame; the walk is a trudge.
{
  // The candle's flame, with a soft glow round it so the sapper stands out in a crowd.
  const lamp = (i) => {
    const tip = [0, -1, 0, 1][i % 4];
    return [[11, 1, 'q'], [15, 1, 'q'], [12, -1, 'q'], [14, -1, 'q'], [13, -3 + (i % 4 === 2 ? 0 : 1), 'q'],
      [12, 2, 'O'], [13, 2, 'Y'], [14, 2, 'O'], [12, 1, 'O'], [13, 1, 'Y'], [14, 1, 'O'], [13, 0, 'Y'], [13 + tip, -1, 'O']];
  };
  const trudge = [{ legs: 'a', body: [1, 0] }, { legs: 'stand', body: [1, 0], bob: 1 }, { legs: 'b', body: [1, 0] }, { legs: 'stand', body: [1, 0], bob: 1 }];
  const t = unitTimelines('sapper', 'Mahakam sapper', { attack: 'swing', walk: trudge, edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 6 && i <= 11) { f.body = [1, 0]; f.weapon = [0, 1]; }
    if (!f.flash) fxOn(f, lamp(i + (anim === 'walk' ? 1 : 0)));
  } });
  Object.assign(timelines, t.timelines);
  units.sapper = { name: 'Mahakam sapper', parts: ['shadow-dwarf', 'back-dwarf-rope', 'legs-dwarf-rust', 'body-dwarf-miner', 'head-dwarf-grey', 'cap-dwarf-miner', 'weapon-dwarf-pick'], settings: settings(t.anims) };
}
// Strikes start from the dwarf's lower hand: move every attack pose down to match.
// (The follow-through frames stay where they are, or the spark would dip out of the frame.)
for (const u of Object.keys(units)) timelines[`${u}-attack`].frames.forEach((f, i) => {
  if (f.strike && i < 5) f.strike.hand = [f.strike.hand[0], f.strike.hand[1] + 1];
  if (f.strike && i === 6 && f.strike.deg > 40) { f.strike.deg = 35; f.strike.hand = [f.strike.hand[0], 0]; }
});

export default {
  title: 'Mahakam',
  text: 'The dwarves of Mahakam in slate steel, bronze and rust-brown leather: an axeman, an arbalester and a sapper with a candle on his cap.',
  roles: { skin: '#d9a070', clothA: '#5d6670', clothB: '#8a4e2a', metal: '#a6acb6', leather: '#4e3520', accent: '#b07d3a' },
  extra, flat: 'YO', keep: 'YO', parts, units, timelines,
};
