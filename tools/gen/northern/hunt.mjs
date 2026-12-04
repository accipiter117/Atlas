// The Wild Hunt: spectral riders from another world who come through rifts in winter. Black
// spiked iron, ragged dark cloaks, skull-like helms and a thin line of frost-blue light on every
// figure (eyes, runes, blade edges), so they read at 1x against snow and grass alike. They do not
// die, they vanish: every death breaks the figure into frost motes that blow away, and the King
// kneels and shatters. Original designs, no likeness of any game's Wild Hunt.

import { torso } from '../forge-art.mjs';
import { projectFromPack } from '../../../forge/core/presets.js';
import { composeGrid, framesOf } from '../../../forge/core/engine.js';
import { P, merge, recol, dot, Canvas, unitTimelines, fxOn, common, medieval, clone, GRID, TEMPLATES, hash, heavyTorso, heavyLegs, HEAVY_HAND } from './kit.mjs';
import { hemLegs } from './church.mjs';

// X frost glow (eyes, runes, edges), r rime white, v pale frost, R the Red Rider's sash.
const extra = { X: '#9fd6ff', r: '#e8f6ff', v: '#bfe6ff', R: '#9a2222' };
const parts = {}; const units = {}; const timelines = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const EYES = { eye: 'X', lid: 'K' };
const blackIron = { '=': '6', '?': '7', '+': '5', '@': '8', '^': '8' };

// ---------- Warriors' parts ----------
// Red Rider: a tall spiked helm with a skull-like jaw and glowing eye slit.
part('helm-hunt-skull', 'Spiked skull helm', 'helmet', { body: P(8, -6, [
  '.....K.....',
  '....KrK....',
  '....K@K....',
  '...K@?=K...',
  '...K??=K...',
  '..K7777=K..',
  '.K8777777K.',
  'K877777777K',
  'K77777777=K',
  'K7KKKKKKK=K',
  'K77K7XXK7=K',
  'K777777==K.',
  'K7K?K?K?K..',
  '.K?K?K?K...',
  '..KKKKK....',
]) });
part('body-hunt-plate', 'Black iron plate, red sash, a frost rune', 'torso', { body: dot(torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'L', b: 'G', k: 'A' }, [[9, 11, 'M'], [15, 11, 'M']]), [
  [15, 12, 'R'], [14, 13, 'R'], [13, 14, 'R'], [12, 15, 'R'], [11, 16, 'R'], [10, 17, 'R'], [11, 17, 'R'], [10, 18, 'R'],
  [12, 12, 'X'], [11, 13, 'X'], [12, 18, 'X'],
]) });
part('legs-hunt-iron', 'Black iron greaves', 'legs', { legs: Object.fromEntries(Object.entries(medieval.parts['legs-greaves'].layers.legs).map(([k, L]) => [k, recol(L, blackIron)])) });
part('cloak-hunt-ragged', 'Ragged cloak to the knees', 'back', { back: P(4, 10, [
  '.....KKKKKK.....',
  '....K%%%%%%K....',
  '...K%%%%%%$K....',
  '...K%%%%%%$K....',
  '..K%%%%%%%$K....',
  '..K%%%%%%%$K....',
  '..K%%%%%%%$K....',
  '.K%%%%%%%%$K....',
  '.K%%%%%%%%$K....',
  '.K%%%%%%%%$K....',
  'K%%%%%%%%%$K....',
  'K%%$%%%%%%$K....',
  'K%$%%%$%%%$K....',
  'K$K%$K%%$K$K....',
  'K.K$K.K$K.KK....',
  '...K...K........',
]) });
const curved = (() => {
  const c = Canvas(24, 24, 0);
  for (let y = 2; y <= 15; y++) { const x = 19 + Math.round((15 - y) / 5); c.set(x, y, '?').set(x + 1, y, 'X'); }
  c.set(21, 1, 'r').rect(17, 16, 21, 16, '=').rect(19, 17, 19, 18, 'a').set(19, 19, '=');
  return c.outline().layer();
})();
part('weapon-hunt-curved', 'Long curved blade with a frost edge', 'weapon', { weapon: curved }, { strike: { kind: 'sword', colours: { blade: '?', edge: 'X', guard: '=', grip: 'a', shaft: 'b', tip: '?', point: 'r', pennant: '7' }, skin: '2' } });

// Navigator: hooded, robes over armour, rune lines glowing, a staff topped with a pale crystal.
part('hood-hunt', 'Deep hood', 'helmet', { body: P(8, 0, [
  '...KKKKK....',
  '..K%%%%%K...',
  '.K%&%%%%%K..',
  'K%&%%%%%%%K.',
  'K%%K66666%K.',
  'K%%K6X666K..',
  'K%%K66666K..',
  'K$%%K222K...',
  'K$%%%KKKK...',
  '.K$%%K......',
  '..KKK.......',
]) });
part('body-hunt-robe', 'Storm-grey robe with glowing runes', 'torso', { body: dot(torso({ T: 'C', t: 'c', S: 'C', s: 'c', B: 'A', b: 'a', k: 'C' }), [
  [12, 11, 'X'], [12, 13, 'X'], [13, 14, 'X'], [12, 15, 'X'], [12, 17, 'X'], [11, 18, 'X'], [12, 19, 'X'], [12, 22, 'X'],
]) });
part('legs-hunt-robe', 'Robe to the ground, frost hem', 'legs', { legs: hemLegs('%', '$', 'X', { ground: true }) });
part('staff-hunt-crystal', 'Staff with a pale crystal', 'weapon', { weapon: P(16, -6, [
  '...K...', '..KrK..', '.KXrXK.', '.KXXvK.', '..KXK..', '..K=K..', ...Array(31).fill('..KbK..'), '...K...',
]) }, { strike: { kind: 'flamer', gun: { back: 0, wood: 10, len: 12, support: 0, nozzle: false }, colours: { shaft: 'b', blade: 'X', grip: 'a', flame: 'v', flame2: 'X', smoke: 'v', edge: 'r' }, skin: '2' } });

// Brute: broader, a horned skull helm, heavy pauldrons, a huge spiked mace held low.
part('helm-hunt-horned', 'Horned skull helm', 'helmet', { body: P(5, -3, [
  'KK.........KK...',
  'KrK.......KrK...',
  '.KvK.KKKKKvK....',
  '..KK@?????KK....',
  '...K@??????K....',
  '...K???????=K...',
  '...K?KKKKKK=K...',
  '...K?K?XXK?=K...',
  '...K??????==K...',
  '...K?K?K?K?K....',
  '....K?K?K?K.....',
  '.....KKKKK......',
]) });
part('body-hunt-pauldrons', 'Black plate with heavy pauldrons', 'torso', { body: merge(
  dot(torso({ T: 'A', t: 'a', S: 'M', s: 'm', B: 'L', b: 'G', k: 'A' }), [[12, 13, 'X'], [12, 14, 'X'], [11, 15, 'X'], [13, 15, 'X']]),
  P(3, 9, ['..KKKK..........KKKK..', '.K@??=K........K@??=K.', 'K@????=K......K@????=K', 'K??????K......K??????K', '.KKKKKK........KKKKKK.']),
  P(4, 8, ['..K.............K.....', '.KrK...........KrK....']),
) });
part('weapon-hunt-maul', 'Huge spiked mace, held low', 'weapon', { weapon: (() => {
  const c = Canvas(28, 18, 14);
  c.line(19, 15, 21, 23, 'b');
  c.rect(19, 24, 23, 28, '?').rect(20, 25, 22, 27, '=').set(21, 26, 'X');
  for (const [x, y] of [[18, 26], [24, 26], [21, 23], [21, 29], [19, 24], [23, 24], [19, 28], [23, 28]]) c.set(x, y, '@');
  return c.outline().layer();
})() }, { strike: { kind: 'mace', colours: { blade: '?', edge: 'X', guard: '=', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });
part('head-hunt-pale', 'Pale face', 'head', { body: medieval.parts['head-plain'].layers.body });
part('shadow', 'Shadow', 'shadow', { shadow: medieval.parts.shadow.layers.shadow });

// ---------- Warriors ----------
const settings = (anims, more = {}) => ({ ...clone(common), ...EYES, anims, ...more });
{
  // Red Rider: frost breath puffs from the helm.
  const breath = (k) => [[[18, 7, 'v'], [19, 6, 'r']], [[19, 7, 'v'], [20, 6, 'v'], [21, 5, 'r']], [[21, 6, 'v'], [22, 5, 'r'], [23, 4, 'v']]][k];
  const t = unitTimelines('rider', 'Red Rider', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 2 && i <= 4) fxOn(f, breath(i - 2));
    if (anim === 'idle' && i >= 10 && i <= 12) fxOn(f, breath(i - 10));
  } });
  Object.assign(timelines, t.timelines);
  units.rider = { name: 'Red Rider', parts: ['shadow', 'cloak-hunt-ragged', 'legs-hunt-iron', 'body-hunt-plate', 'head-hunt-pale', 'helm-hunt-skull', 'weapon-hunt-curved'], settings: settings(t.anims) };
}
{
  // Navigator: the crystal pulses; the attack is a blast of frost from the staff.
  const t = unitTimelines('navigator', 'Hunt navigator', { attack: 'flame', edit: (f, i, anim) => {
    if (f.strike) {
      if (anim === 'attack' && i === 0) { f.strike.deg = -60; f.strike.hand = [-1, -3]; }
      if (anim === 'attack' && i === 1) { f.strike.deg = -25; delete f.strike.flame; }
      if (f.strike.flame) {
        const L = Math.min(f.strike.flame, 13); delete f.strike.flame;
        const [bx, by] = f.body || [0, 0];
        const hx = 19 + f.strike.hand[0] + bx + 13; const hy = 16 + f.strike.hand[1] + by + (f.bob || 0);
        const pts = [];
        for (let u = 0; u <= L; u++) {
          const half = Math.min(4, Math.floor(u / 3));
          for (let v = -half; v <= half; v++) {
            if (Math.abs(v) === half && half && (u + v + i) % 3 === 0) continue;
            pts.push([hx + u, hy + v, Math.abs(v) === half && half ? 'X' : (u + v + i) % 4 === 0 ? 'r' : 'v']);
          }
        }
        f.fx = (f.fx || []).concat(pts);
      }
      return;
    }
    const [wx, wy] = f.weapon || [0, 0];
    const on = i % 4 < 2;
    fxOn(f, (on ? [[17, -5, 'X'], [21, -5, 'X'], [19, -8, 'X'], [19, -2, 'X']] : [[18, -6, 'v'], [20, -6, 'v']]).map(([x, y, ch]) => [x + wx, y + wy, ch]));
  } });
  Object.assign(timelines, t.timelines);
  units.navigator = { name: 'Hunt navigator', parts: ['shadow', 'legs-hunt-robe', 'body-hunt-robe', 'hood-hunt', 'staff-hunt-crystal'], settings: settings(t.anims) };
}
{
  // Brute: drags the mace head along the ground; a slow, heavy swing.
  const t = unitTimelines('brute', 'Hunt brute', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 5 && i <= 11) { f.weapon = [i <= 8 ? i - 5 : 11 - i, 0]; if (i === 7 || i === 8) fxOn(f, [[18 - (i - 7), 29, 'v'], [17 - (i - 7), 28, 'r']]); }
    if (anim === 'attack' && f.strike) {
      if (i === 1 || i === 2) { f.strike.hand = [-6, -11]; f.strike.deg = -150; f.bob = -1; }
      if (i >= 4 && i <= 6) f.body = [(f.body?.[0] || 0) + 1, 0];
    }
  } });
  Object.assign(timelines, t.timelines);
  units.brute = { name: 'Hunt brute', parts: ['shadow', 'legs-hunt-iron', 'body-hunt-pauldrons', 'head-hunt-pale', 'helm-hunt-horned', 'weapon-hunt-maul'], settings: settings(t.anims) };
}

// ---------- Hound (quadruped, 32 x 24) ----------
{
  const grid = { ...GRID.quadruped };
  const bodyOf = (open) => {
    const c = Canvas(34, 20, 0);
    // Gaunt body, ribs showing, belly tucked up.
    for (let x = 6; x <= 22; x++) { const top = 8 - (x > 9 && x < 20 ? 1 : 0); const bot = x < 11 ? 14 : x < 18 ? 13 : 14; c.rect(x, top, x, bot, '7'); c.set(x, bot, '6'); }
    for (const x of [12, 14, 16]) c.rect(x, 10, x, 12, '5');
    // Ice spikes along the spine.
    for (const x of [8, 11, 14, 17, 20]) c.set(x, 6, 'v').set(x, 5, 'r');
    // Neck and head: long skull, pointed ear, frost eye, teeth.
    c.rect(20, 6, 24, 11, '7').rect(23, 4, 29, 8, '7').rect(28, 6, 31, 8, '7').rect(24, 2, 25, 3, '7').set(25, 1, 'v');
    c.set(27, 5, 'X').set(28, 5, 'X');
    if (open) { c.rect(27, 10, 31, 11, '7').set(28, 9, 'r').set(30, 9, 'r').set(29, 10, 'r').rect(28, 8, 31, 8, 'K'); } else { c.rect(26, 9, 30, 9, '6').set(29, 9, 'r').set(27, 9, 'r'); }
    return c.outline().layer();
  };
  const legsOf = () => {
    const out = {};
    const L = { stand: [[8, 8], [11, 11], [19, 19], [22, 22]], a: [[7, 5], [11, 13], [18, 16], [22, 25]], b: [[9, 11], [11, 9], [20, 22], [21, 19]] };
    for (const [k, ls] of Object.entries(L)) {
      const c = Canvas(34, 9, 14);
      ls.forEach(([top, bot], n) => { for (let y = 15; y <= 21; y++) { const x = Math.round(top + ((bot - top) * (y - 15)) / 6); c.set(x, y, n % 2 ? '7' : '6'); } c.set(bot + 1, 21, n % 2 ? '7' : '6'); });
      out[k] = c.outline().layer();
    }
    return out;
  };
  const tail = Canvas(10, 10, 4).rect(2, 8, 5, 9, '7').rect(0, 6, 2, 8, '6').set(0, 5, 'v').outline().layer();
  for (const [id, name, slot, layers] of [
    ['hound-shadow', 'Hound: shadow', 'shadow', { shadow: P(6, 22, ['sssssssssssssssssss'], 32) }],
    ['hound-tail', 'Hound: tail', 'tail', { tail }],
    ['hound-legs', 'Hound: legs', 'legs', { legs: legsOf() }],
    ['hound-body', 'Hound: body', 'torso', { body: bodyOf(false) }],
  ]) part(id, name, slot, layers);
  const breath = (i) => (i % 8 < 3 ? [[32, 8 + (i % 2), 'v'], [33, 7, 'r']] : []);
  const idle = Array.from({ length: 16 }, (_, i) => ({ legs: 'stand', bob: i % 8 >= 4 && i % 8 < 7 ? -1 : 0, ...(i >= 10 && i <= 11 ? { body: [1, 0] } : {}) }));
  const t = unitTimelines('hound', 'Hound of the Hunt', { tpl: 'quadruped', idle, attack: 'bite', edit: (f, i, anim) => {
    if (anim === 'attack' && (i === 3 || i === 4)) { f.alt = { body: 'bite' }; fxOn(f, [[33, 9, 'r'], [34, 7, 'v'], [34, 11, 'v']]); }
    if (anim === 'idle') { f.tailPhase = i * 0.4; fxOn(f, breath(i)); }
  } });
  Object.assign(timelines, t.timelines);
  units.hound = { name: 'Hound of the Hunt', parts: ['hound-shadow', 'hound-tail', 'hound-legs', 'hound-body'], settings: { ...clone(common), ...EYES, grid, anims: t.anims, alt: { body: { bite: bodyOf(true) } } } };
}

// ---------- The Hunt King (heavy, 28 x 34) ----------
{
  const grid = { ...GRID.heavy };
  // A tall helm with a visor slit (frost eyes) and a grilled jaw, a crown of ice spikes above,
  // and rounded pauldrons edged with rime.
  const helm = merge(
    P(10, -1, [
      '...KKKKKK...',
      '..K877777K..',
      '.K87777777K.',
      '.K877777777K',
      '.K7777777777K',
      '.K7KKKKKXXKK.',
      '.K7777777777K',
      '.K777777=7=K.',
      '..K77777=7K..',
      '...KKKKKKK...',
    ], 28),
    (() => { const c = Canvas(28, 9, -8); for (const [x, h] of [[12, 3], [14, 5], [16, 7], [18, 5], [20, 3]]) { for (let k = 1; k <= h; k++) c.set(x, -1 - k, k === h ? 'r' : k > h / 2 ? 'v' : 'X'); } return c.outline().layer(); })(),
  );
  const pauldrons = P(3, 10, ['..KKKKK..............KKKKK..', '.KvvvvvK............KvvvvvK.', 'K8=====8K..........K8=====8K', 'K=======K..........K=======K', '.KKKKKKK............KKKKKKK.'], 28);
  const body = merge(heavyTorso({ T: '7', t: '6', S: '8', s: '6', X: '2', x: '1', B: 'b', b: 'X', k: '7' }, [[14, 14, 'X'], [14, 15, 'X'], [13, 16, 'X'], [15, 16, 'X'], [14, 18, 'X'], [11, 23, '8'], [17, 23, '8']]), pauldrons, helm);
  const cloakOf = () => {
    const k = Canvas(30, 24, 10);
    k.rect(7, 10, 20, 11, '%');
    for (let y = 12; y <= 31; y++) { const w = Math.min(5, Math.floor((y - 12) / 3)); k.rect(6 - w, y, 19, y, '%'); k.set(6 - w, y, 'X'); }
    for (let x = 1; x <= 19; x++) if (x % 3 !== 1) k.set(x, 31, 'v');
    return k.outline().layer();
  };
  const sword = (() => {
    const c = Canvas(28, 26, -4);
    for (let y = -3; y <= 14; y++) c.set(23, y, '?').set(24, y, 'X');
    c.set(23, -4, 'r').rect(21, 15, 25, 15, '=').rect(23, 16, 23, 18, 'a').set(23, 19, '=');
    return c.outline().layer();
  })();
  for (const [id, name, slot, layers] of [
    ['king-shadow', 'Hunt King: shadow', 'shadow', { shadow: P(6, 33, ['ssssssssssssssss'], 28) }],
    ['king-cloak', 'Hunt King: cloak', 'tail', { tail: cloakOf() }],
    ['king-legs', 'Hunt King: legs', 'legs', { legs: heavyLegs('6', '7', '5', '6') }],
    ['king-body', 'Hunt King: body and crown', 'torso', { body }],
    ['king-sword', 'Hunt King: sword', 'weapon', { weapon: sword }],
  ]) part(id, name, slot, layers);
  const drift = (i) => [[[5, 8, 'v'], [22, 2, 'r']], [[4, 6, 'r'], [24, 0, 'v']], [[3, 4, 'v'], [9, -6, 'r']], [[6, 10, 'r'], [25, 4, 'v']]][i % 4];
  const t = unitTimelines('king', 'The Hunt King', { tpl: 'heavy', attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle') { f.tailPhase = i * 0.39; fxOn(f, drift(i)); }
    if (anim === 'attack' && f.strike) {
      if (i === 1 || i === 2) { f.strike.hand = [-6, -11]; f.strike.deg = -150; }
      if (i >= 3 && i <= 6) { f.strike.smear = f.strike.smear || [f.strike.deg - 60, f.strike.deg]; const a = (f.strike.deg * Math.PI) / 180; const hx = 23 + f.strike.hand[0] + (f.body?.[0] || 0); const hy = 17 + f.strike.hand[1]; f.fx = (f.fx || []).concat([10, 12, 14].map((r, n) => [Math.round(hx + Math.cos(a - 0.5) * r), Math.round(hy + Math.sin(a - 0.5) * r), n % 2 ? 'v' : 'X'])); }
    }
  } });
  Object.assign(timelines, t.timelines);
  units.king = { name: 'The Hunt King', parts: ['king-shadow', 'king-cloak', 'king-legs', 'king-body', 'king-sword'], settings: { ...clone(common), ...EYES, grid, anims: t.anims, strike: { kind: 'sword', hand: HEAVY_HAND, reach: 14, colours: { blade: '?', edge: 'X', guard: '=', grip: 'a', shaft: 'b', tip: '?', point: 'r', pennant: '7' }, skin: '2' } } };
}


// ---------- Optional: the spectral steed (rider template, 40 x 36), for the moment a rift opens ----------
{
  const grid = { ...GRID.rider };
  const horse = Canvas(44, 36, -2);
  // Long barrel with ribs showing through (storm grey on black), rounded croup and chest.
  horse.rect(8, 14, 30, 20, '7').rect(9, 13, 29, 13, '7').rect(10, 21, 28, 21, '6').rect(7, 15, 7, 19, '7').rect(31, 15, 31, 19, '7');
  for (const x of [16, 18, 20, 22, 24]) horse.rect(x, 15, x, 19, '%');
  // Arched neck and a long skull-like head, ear, frost eye, bared teeth; ragged mane.
  for (let k = 0; k <= 7; k++) horse.rect(26 + k, 14 - k, 30 + k, 17 - k, '7');
  horse.rect(32, 4, 38, 8, '7').rect(36, 7, 40, 10, '7').rect(33, 2, 34, 3, '7').set(34, 1, 'v');
  horse.set(35, 5, 'X').set(36, 5, 'X').rect(37, 10, 40, 10, '6').set(38, 10, 'r').set(40, 10, 'r').set(39, 9, 'K');
  for (let k = 0; k <= 7; k++) horse.set(25 + k, 13 - k, k % 2 ? '%' : '$');
  // The rider, smaller: cloak streaming back, black plate, red sash, a skull helm with frost eyes.
  horse.rect(13, 5, 17, 12, '%').rect(11, 8, 13, 13, '$').set(10, 11, '$').set(10, 13, '$');
  horse.rect(17, 3, 22, 12, '7');
  horse.rect(18, -1, 22, 2, '7').set(20, -2, '?').set(20, -3, 'r').rect(19, 0, 22, 0, 'K').set(21, 0, 'X').set(22, 0, 'X').rect(19, 2, 22, 2, '=');
  for (let k = 0; k < 4; k++) horse.set(21 - k, 4 + k, 'R');
  horse.set(18, 6, 'X').set(18, 9, 'X');
  horse.rect(22, 7, 26, 8, '8').rect(26, 8, 27, 9, '2');
  horse.rect(19, 13, 21, 17, '6').rect(21, 17, 22, 19, '6');
  const body = horse.outline().layer();
  const legsOf = () => {
    const L = { stand: [[13, 13], [16, 16], [25, 25], [28, 28]], a: [[13, 9], [16, 14], [25, 28], [28, 32]], b: [[13, 15], [16, 19], [25, 23], [28, 25]] };
    const out = {};
    for (const [k, ls] of Object.entries(L)) {
      const c = Canvas(44, 14, 22);
      ls.forEach(([top, bot], n) => { for (let y = 22; y <= 32; y++) { const x = Math.round(top + ((bot - top) * (y - 22)) / 10); c.set(x, y, n % 2 ? '7' : '6'); } c.rect(bot, 33, bot + 1, 33, 'X'); });
      out[k] = c.outline().layer();
    }
    return out;
  };
  const tail = Canvas(12, 12, 13).rect(6, 14, 9, 16, '%').rect(3, 16, 7, 20, '%').rect(2, 20, 4, 23, '$').outline().layer();
  const blade = (() => { const c = Canvas(44, 22, -12); for (let y = -9; y <= 6; y++) { const x = 27 + Math.round((6 - y) / 6); c.set(x, y, '?').set(x + 1, y, 'X'); } c.set(29, -10, 'r').rect(25, 7, 29, 7, '='); return c.outline().layer(); })();
  for (const [id, name, slot, layers] of [
    ['steed-shadow', 'Spectral steed: shadow', 'shadow', { shadow: P(8, 35, ['s'.repeat(26)], 40) }],
    ['steed-tail', 'Spectral steed: tail', 'tail', { tail }],
    ['steed-legs', 'Spectral steed: legs', 'legs', { legs: legsOf() }],
    ['steed-body', 'Spectral steed: horse and rider', 'torso', { body }],
    ['steed-blade', 'Spectral steed: rider\'s blade', 'weapon', { weapon: blade }],
  ]) part(id, name, slot, layers);
  // Burning blue hooves: a flicker of frost fire at each hoof in every frame.
  const HOOVES = { stand: [13, 16, 25, 28], a: [9, 14, 28, 32], b: [15, 19, 23, 25] };
  const hooves = (f, i) => { const xs = HOOVES[f.legs] || HOOVES.stand; f.fx = (f.fx || []).concat(xs.flatMap((x, n) => [[x + ((i + n) % 2), 32, 'v'], [x + 1 - ((i + n) % 2), 31, (i + n) % 3 ? 'X' : 'r']])); };
  const idle = Array.from({ length: 16 }, (_, i) => ({ legs: 'stand', bob: i % 8 >= 4 && i % 8 < 7 ? -1 : 0, tailPhase: i * 0.4, ...(i >= 9 && i <= 11 ? { body: [0, -1] } : {}) }));
  const walk = [{ legs: 'a' }, { legs: 'stand', bob: -1 }, { legs: 'b' }, { legs: 'stand', bob: -1 }].map((f, i) => ({ ...f, tailPhase: i * 1.5 }));
  const t = unitTimelines('steed', 'Spectral steed', { tpl: 'rider', idle, walk, attack: 'swing', edit: (f, i) => { hooves(f, i); if (f.strike && f.strike.hand[1] < -6) f.strike.hand = [f.strike.hand[0], -6]; } });
  Object.assign(timelines, t.timelines);
  units.steed = { name: 'Spectral steed', parts: ['steed-shadow', 'steed-tail', 'steed-legs', 'steed-body', 'steed-blade'], settings: { ...clone(common), ...EYES, grid, anims: t.anims, strike: { kind: 'sword', hand: [27, 8], reach: 12, colours: { blade: '?', edge: 'X', guard: '=', grip: 'a', shaft: 'b', tip: '?', point: 'r', pennant: '7' }, skin: '2' } } };
}

// ---------- Deaths: dissolve into frost (the King kneels and shatters) ----------
// Made from each figure's own standing frame, like the monster set's deaths: the cells of the
// standing figure are drawn into alternative body drawings, one per frame, all else hidden.
const pack0 = { palette: {}, parts, units, timelines, speeds: {} };
const p0 = projectFromPack(pack0, TEMPLATES['human-infantry']);
const S = (o = {}) => ({ legs: 'none', ...o });
for (const id of Object.keys(units)) {
  const g = { ...p0.grid, ...(units[id].settings.grid || {}) };
  const pose = framesOf(p0, id, 'idle')[0];
  const c = composeGrid(p0, id, { ...pose, fx: undefined, hide: ['shadow'] });
  const cells = [];
  c.grid.forEach((row, y) => row.forEach((ch, x) => { if (ch !== '.') cells.push([x - g.ox, y - g.oy, ch]); }));
  const minX = -g.ox; const maxX = g.w + g.right - 1; const minY = -g.oy; const maxY = g.h + (g.bottom || 0) - 1;
  const inside = (pts) => pts.filter(([x, y]) => x >= minX && x <= maxX && y >= minY && y <= maxY);
  const layerOf = (pts) => {
    const ok = inside(pts);
    if (!ok.length) return { y: 0, rows: [] };
    const x0 = Math.min(...ok.map((q) => q[0])); const y0 = Math.min(...ok.map((q) => q[1]));
    const x1 = Math.max(...ok.map((q) => q[0])); const y1 = Math.max(...ok.map((q) => q[1]));
    const rows = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill('.'));
    for (const [x, y, ch] of ok) rows[y - y0][x - x0] = ch;
    return { x: x0, y: y0, rows: rows.map((r) => r.join('')) };
  };
  const frost = (ch, x, y, k) => (ch === 'K' ? (hash(x, y, k) < 0.5 ? 'K' : 'X') : hash(x, y, k + 7) < 0.5 ? 'v' : ch === 'X' || ch === 'r' ? 'r' : 'X');
  const top = Math.min(...cells.map((q) => q[1])); const bot = Math.max(...cells.map((q) => q[1]));
  const alts = {};
  if (id !== 'king') {
    // Dissolve: the top of the figure goes first, each cell turning to a mote that drifts up and away.
    const keep = [1, 0.72, 0.42, 0.16, 0.02, 0];
    for (let k = 0; k < 6; k++) {
      const pts = [];
      for (const [x, y, ch] of cells) {
        const rank = hash(x, y, 3) * 0.6 + ((bot - y) / Math.max(1, bot - top)) * 0.4; // 0 = last to go
        if (rank < keep[k]) pts.push([x, y, k === 0 ? (hash(x, y, 1) < 0.3 ? frost(ch, x, y, 1) : ch) : hash(x, y, k) < 0.25 * k ? frost(ch, x, y, k) : ch]);
        else if (hash(x, y, 11) < 0.22 && k < 5) {
          const age = k - Math.floor((1 - rank) * 3);
          const dx = Math.round(2 + age * 3 + hash(x, y, 5) * 3); const dy = -Math.round(1 + age * 2 + hash(x, y, 6) * 2);
          pts.push([x + dx, y + dy, hash(x, y, 9) < 0.5 ? 'r' : 'X']);
        }
      }
      alts[`death${k}`] = layerOf(pts);
    }
  } else {
    // Kneel, crack, shatter into ice, blow away.
    const knee = (y) => (y >= 26 ? 26 + Math.round((y - 26) * 0.4) : y + 4);
    const kneel = cells.filter(([, y]) => y < 26 || y >= 29).map(([x, y, ch]) => [x - (y < 26 ? Math.round((26 - y) * 0.08) : 0), knee(y), ch]);
    alts.death0 = layerOf(cells.map(([x, y, ch]) => [x, y, ch === 'K' ? ch : hash(x, y, 2) < 0.6 ? 'v' : 'X']));
    alts.death1 = layerOf(kneel);
    alts.death2 = layerOf(kneel.map(([x, y, ch]) => [x, y, ch !== 'K' && ((x + y * 2) % 13 === 0 || (x * 3 - y) % 17 === 0) ? 'r' : ch]));
    const shards = (spread, drop) => kneel.flatMap(([x, y, ch]) => {
      const bx = Math.floor(x / 4); const by = Math.floor(y / 4);
      if (hash(bx, by, 40 + drop) < drop) return [];
      const ang = hash(bx, by, 41) * Math.PI * 2; const dist = spread * (0.5 + hash(bx, by, 42));
      return [[x + Math.round(Math.cos(ang) * dist + spread), y + Math.round(Math.sin(ang) * dist * 0.6 - spread * 0.3), ch === 'K' ? 'K' : hash(x, y, 43) < 0.5 ? 'v' : 'r']];
    });
    alts.death3 = layerOf(shards(3, 0.1));
    alts.death4 = layerOf(shards(7, 0.6).filter(([x, y]) => hash(x, y, 44) < 0.5).map(([x, y]) => [x + 2, y - 2, hash(x, y, 45) < 0.5 ? 'r' : 'X']));
    alts.death5 = { y: 0, rows: [] };
  }
  const st = units[id].settings;
  st.alt = { ...(st.alt || {}), body: { ...((st.alt && st.alt.body) || {}), ...alts } };
  const all = ['shadow', 'back', 'tail', 'legs', 'shield', 'weapon'];
  timelines[`${id}-death`] = { name: `${units[id].name}: death`, kind: 'death', frames: [0, 1, 2, 3, 4, 5].map((k) => S({ alt: { body: `death${k}` }, hide: all })) };
  st.anims.death = `${id}-death`;
  // The King's hurt is a flash of blue, not white.
  if (id === 'king') {
    st.alt.body.blue = alts.death0;
    timelines['king-hurt'].frames = timelines['king-hurt'].frames.map((f) => (f.flash ? { ...f, flash: false, alt: { body: 'blue' }, hide: all } : f));
  }
}

export default {
  title: 'The Wild Hunt',
  text: 'Spectral riders out of the winter rifts in black iron and frost blue: the Red Rider, a navigator, a brute, a hound and the Hunt King, each with a death that vanishes into frost.',
  roles: { skin: '#c9d3dc', clothA: '#1c1f26', clothB: '#3a3f4a', metal: '#6f7a88', leather: '#2a2420', accent: '#9fd6ff' },
  extra, flat: 'Xrv', keep: 'XrvR', death: true, parts, units, timelines,
};
