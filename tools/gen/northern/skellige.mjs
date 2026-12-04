// Skellige: island clans who raid over the sea. Sea blue cloth, furs, round shields, axes and
// spears, braids and beards, tattoos. No horned helmets anywhere. Three soldiers for the squad
// mix, three Jarls (one pawn, three playstyles, each in a clan colour) and a longship.
// Original designs; the emblem is a round shield split in quarters, blue and bone.

import { torso } from '../forge-art.mjs';
import { P, merge, recol, dot, shift, Canvas, unitTimelines, fxOn, reuse, common, medieval, clone, GRID, heavyTorso, heavyLegs, heavyHead, HEAVY_HAND } from './kit.mjs';

const extra = {
  H: '#d9b96a', J: '#a8893e', // blond
  I: '#b8562a', M: '#8a3e1e', // red
  D: '#3a2a20', B: '#241a14', // dark
  T: '#a09d98', t: '#77746f', // grey (the Sea-King)
  v: '#5e7894', // tattoo and war paint, blue-grey
  X: '#1f6f6a', x: '#164f4b', // teal (Sea-King)
  R: '#8a1f1f', r: '#5e1414', // blood red (Bear-Jarl)
  O: '#c9a24a', o: '#9a7a30', // gold (Plunder-Lord)
  N: '#24201c', n: '#3a332c', // black cloak (Plunder-Lord)
  z: '#3f6f96', l: '#7fb0d4', j: '#e8f2f6', // sea under the longship
};
const parts = {}; const units = {}; const timelines = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const settings = (anims, more = {}) => ({ ...clone(common), anims, ...more });
const AXE = { kind: 'axe', colours: { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' };

/** Quarter a round shield blue and bone (the clan emblem), leaving the boss and outline. */
function quartered(L, cx, cy, a = ['7', '6'], b = ['g', 'f']) {
  return { ...L, rows: L.rows.map((r, k) => [...r].map((ch, x) => {
    if ('K?=@^.'.includes(ch)) return ch;
    const y = L.y + k; const q = (x <= cx) !== (y <= cy);
    const dark = ch === '6' || ch === '5';
    return q ? (dark ? b[1] : b[0]) : (dark ? a[1] : a[0]);
  }).join('')) };
}
const roundShield = (rim = 'b') => {
  const L = medieval.parts['shield-round'].layers.shield;
  const q = quartered(L, 5, L.y + 4);
  // a wooden rim inside the outline
  return { ...q, rows: q.rows.map((r, k) => [...r].map((ch, x) => (ch !== 'K' && ch !== '.' && (r[x - 1] === 'K' || r[x + 1] === 'K' || q.rows[k - 1]?.[x] === 'K' || q.rows[k + 1]?.[x] === 'K') ? rim : ch)).join('')) };
};

// ---------- Soldiers' parts ----------
part('shield-skellige', 'Round shield, quartered blue and bone', 'shield', { shield: roundShield() });
part('helm-skellige-open', 'Open helmet with a cheek guard', 'helmet', { body: P(8, 0, [
  '...KKKKKK..',
  '..K@????=K.',
  '.K@??????=K',
  '.K=========K',
  '.K???K.....',
  '.K???K.....',
  '.K?=K......',
  '..KK.......',
]) });
// Raider: blond braided beard with a bone bead.
part('head-skellige-raider', 'Blond braided beard', 'head', { body: P(9, 2, [
  '..KKKKK...',
  '.K22222K..',
  'K2222222K.',
  'K1222E22K.',
  'K12222222K',
  'K1HHHHHHK.',
  '.KHHJHHHK.',
  '..KHHHHK..',
  '...KHJHK..',
  '....KHK...',
  '....KgK...',
  '.....K....',
]) });
// Shieldmaiden: fair, red hair, a long braid down the back (on the tail layer, so it swings).
part('head-skellige-maiden', 'Fair face', 'head', { body: recol(medieval.parts['head-young'].layers.body, { 1: '2', 2: '3', 3: '4' }) });
part('hair-skellige-red', 'Red hair', 'hair', { body: recol(medieval.parts['hair-long'].layers.body, { a: 'I', '~': 'M', b: 'I' }) });
part('braid-skellige-red', 'Long red braid', 'tail', { tail: P(6, 8, ['..KK.', '.KIMK', '.KIK.', 'KMIK.', 'KIK..', 'KIMK.', '.KIK.', '.KMK.', '.KgK.', '..K..']) });
// Berserker: a bear's head as a hood, war paint across the eyes, a dark beard, tattoos.
part('hood-skellige-bear', 'Bear-head hood', 'helmet', { body: P(7, -2, [
  '...KK.KK......',
  '..K%$K%$K.....',
  '..K%%%%%%KKK..',
  '.K%%%%%%%%%%K.',
  '.K%%%K%%%%%%%K',
  '.K%%%%%%%&&&&K',
  '.K$%%%KWKWKKK.',
  '.K$%%K........',
  '.K$%%K........',
  '.K$%K.........',
  '..KK..........',
]) });
part('head-skellige-berserk', 'War paint, dark beard', 'head', { body: dot(P(9, 2, [
  '..KKKKK...',
  '.K11111K..',
  'K1111111K.',
  'K0vvvEvvK.',
  'K01111111K',
  'K0DDDDDDK.',
  '.KDDBDDDK.',
  '..KDDDDK..',
  '...KKKK...',
]), []) });
part('body-skellige-tunic', 'Sea-blue tunic, fur sleeves', 'torso', { body: torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'L', b: 'G', k: 'A' }, [[10, 11, 'C'], [11, 11, 'C'], [12, 11, 'C'], [13, 11, 'C'], [14, 11, 'C'], [12, 22, 'G'], [14, 22, 'G']]) });
part('body-skellige-maiden', 'Blue dress-tunic, bone trim, fur mantle', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [
  [9, 11, 'C'], [10, 11, 'C'], [11, 11, 'C'], [12, 11, 'C'], [13, 11, 'C'], [14, 11, 'C'], [15, 11, 'C'], [7, 12, 'C'], [8, 12, 'C'], [16, 12, 'C'], [17, 12, 'C'],
  [12, 13, 'G'], [12, 15, 'G'], [12, 17, 'G'], [11, 23, 'G'], [13, 23, 'G'],
]) });
part('body-skellige-bare', 'Bare chest, tattoos, fur mantle', 'torso', { body: recol(torso({ T: 'F', t: 'f', S: 'C', s: 'c', B: 'L', b: 'G', k: 'A' }, [
  [11, 13, 'W'], [12, 14, 'W'], [11, 15, 'W'], [14, 12, 'W'], [14, 13, 'W'], [13, 17, 'W'], [12, 18, 'W'],
  [9, 11, 'C'], [10, 11, 'C'], [14, 11, 'C'], [15, 11, 'C'],
]), { W: 'v' }) });
part('weapon-skellige-greataxe', 'Two-handed axe', 'weapon', { weapon: merge(
  P(17, -2, ['...KKKK', '..K??@K', '.K???^K', 'K????^K', 'KK=?K^K', '.KK=?@K', '...KKKK']),
  P(17, 2, ['..KbK', '..KbK', '..KbK']), P(18, 5, Array(18).fill('KbK').concat(['KaK', '.K.'])),
) }, { strike: { ...AXE, reach: 11 } });
for (const id of ['weapon-axe', 'weapon-spear', 'legs-wraps', 'legs-boots', 'legs-hose', 'shadow']) parts[id] = reuse(id);

// Raider: bangs the axe on the shield rim (a spark of bone-white where they meet).
{
  const t = unitTimelines('raider', 'Clan raider', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && (i === 8 || i === 10)) { f.weapon = [-3, 2]; fxOn(f, [[13, 16, 'w'], [12, 15, 'w'], [14, 15, 'w']]); }
    if (anim === 'idle' && (i === 7 || i === 9 || i === 11)) f.weapon = [-1, 0];
  } });
  Object.assign(timelines, t.timelines);
  units.raider = { name: 'Clan raider', parts: ['shadow', 'legs-wraps', 'body-skellige-tunic', 'head-skellige-raider', 'helm-skellige-open', 'shield-skellige', 'weapon-axe'], settings: settings(t.anims) };
}
// Shieldmaiden: plants the spear (it drops a pixel), the braid swings (tail layer).
{
  parts['weapon-skellige-spear-high'] = { ...clone(parts['weapon-spear']), name: 'Long spear held high', layers: { weapon: shift(parts['weapon-spear'].layers.weapon, 0, -3) } };
  const t = unitTimelines('shieldmaiden', 'Shieldmaiden', { attack: 'jab', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 6 && i <= 8) f.weapon = [0, 2];
    if (anim === 'idle') f.tailPhase = (f.tailPhase || 0) * 1.5;
  } });
  Object.assign(timelines, t.timelines);
  units.shieldmaiden = { name: 'Shieldmaiden', parts: ['shadow', 'braid-skellige-red', 'legs-boots', 'body-skellige-maiden', 'head-skellige-maiden', 'hair-skellige-red', 'shield-skellige', 'weapon-skellige-spear-high'], settings: settings(t.anims) };
}
// Berserker: rolls the shoulders and breathes hard; a big overhead swing.
{
  const t = unitTimelines('berserker', 'Berserker', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle') { f.bob = i % 4 < 2 ? -1 : 0; if (i >= 8 && i <= 10) f.body = [i === 9 ? -1 : 0, 0]; }
    if (anim === 'attack' && f.strike) {
      if (i === 1 || i === 2) { f.strike.hand = [-6, -11]; f.strike.deg = -150; f.bob = -2; }
      if (i >= 4 && i <= 6) f.body = [(f.body?.[0] || 0) + 1, 0];
    }
  } });
  Object.assign(timelines, t.timelines);
  units.berserker = { name: 'Berserker', parts: ['shadow', 'legs-hose', 'body-skellige-bare', 'head-skellige-berserk', 'hood-skellige-bear', 'weapon-skellige-greataxe'], settings: settings(t.anims) };
}

// ---------- The Jarls (heavy, 28 x 34), each in a clan colour ----------
const HG = { ...GRID.heavy };
function jarl(id, name, layers, anims, more = {}) {
  const ids = [];
  for (const [slot, layer, L] of layers) { const pid = `${id}-${layer}`; parts[pid] = { name: `${name}: ${layer}`, slot, layers: { [layer]: L } }; ids.push(pid); }
  units[id] = { name, parts: ids, settings: { ...clone(common), grid: HG, anims, strike: { ...clone(common.strike), hand: HEAVY_HAND, ...(more.strike || {}) }, ...(more.alt ? { alt: more.alt } : {}) } };
}
const heavyShadow = P(7, 33, ['ssssssssssssss'], 28);
const cloak = (c, s, trim) => {
  const k = Canvas(30, 22, 11);
  k.rect(7, 11, 20, 12, c);
  for (let y = 13; y <= 29; y++) { const w = Math.min(4, Math.floor((y - 13) / 4)); k.rect(6 - w, y, 19, y, c); k.set(6 - w, y, s); }
  if (trim) for (let y = 13; y <= 29; y++) { const w = Math.min(4, Math.floor((y - 13) / 4)); k.set(6 - w, y, trim); }
  if (trim) k.rect(2, 29, 19, 29, trim);
  return k.outline().layer();
};
const heavySword = (y0 = 1) => merge(P(22, y0, ['.K.', 'K^K', 'K@K', ...Array(12).fill('K?K'), 'K=K'], 28), P(20, y0 + 16, ['KgggggK', '..KaK..', '..KaK..', '..KaK..', '..KgK..', '...K...'], 28));

// The Sea-King: grey beard, teal sea cloak, a round shield painted with a wave, a gold arm ring.
{
  const head = merge(heavyHead(['2', '1', '3'], { beard: ['T', 't'], long: true }), P(11, 0, ['..KKKKKK..', '.KTTTTTTK.', 'KTTtTTTTTK', 'KTtK......', 'KTK.......', 'KtK.......', '.K........'], 28));
  const body = merge(heavyTorso({ T: '7', t: '6', S: '%', s: '$', X: '2', x: '1', B: 'b', b: 'O', k: '7' }, [[21, 15, 'O'], [22, 15, 'O'], [23, 15, 'o']]), head);
  const shieldC = Canvas(14, 14, 14, 0);
  for (let y = 14; y <= 26; y++) for (let x = 0; x <= 12; x++) { const d = Math.hypot(x - 6, y - 20); if (d <= 6) shieldC.set(x, y, d > 5 ? 'b' : 'X'); }
  for (const [x, y] of [[2, 21], [3, 20], [4, 20], [5, 21], [6, 22], [7, 21], [8, 20], [9, 20], [10, 21]]) shieldC.set(x, y, 'g');
  shieldC.rect(5, 19, 7, 19, 'g').set(6, 20, '?');
  const t = unitTimelines('jarl-sea', 'The Sea-King', { tpl: 'heavy', attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 5 && i <= 11) fxOn(f, [[18, 3, 'K'], [19, 3, 'K'], [20, 3, 'K'], [21, 4, 'K'], [18, 4, '2'], [19, 4, '2'], [20, 4, '3'], [18, 5, '%'], [19, 5, 'K'], [17, 6, '%'], [17, 7, '%']]);
  } });
  Object.assign(timelines, t.timelines);
  jarl('jarl-sea', 'The Sea-King', [
    ['shadow', 'shadow', heavyShadow], ['back', 'back', cloak('X', 'x')], ['legs', 'legs', heavyLegs('$', '%', 'a', 'b')],
    ['torso', 'body', body], ['shield', 'shield', shieldC.outline().layer()], ['weapon', 'weapon', heavySword(0)],
  ], t.anims, { strike: { kind: 'sword', colours: { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });
}
// The Bear-Jarl: huge, a bear-fur mantle over mail, a helmet with a snarling wolf crest, a great axe.
{
  const head = heavyHead(['2', '1', '3'], { beard: ['D', 'B'] });
  const helm = P(9, -5, [
    '......KKKK....',
    '.....KTTTTKK..',
    '....KTTTKTTTK.',
    '...KTTTTTTTTTK',
    '...KTTTTWKWKK.',
    '..KKKKKKKKKK..',
    '.K@????????=K.',
    'K@??????????=K',
    'K============K',
    '.K??K.........',
    '.K??K.........',
    '..KK..........',
  ], 28);
  const body = merge(heavyTorso({ T: 'Z', t: '=', S: '%', s: '$', X: '1', x: '0', B: 'b', b: 'g', k: '%' }, [[9, 12, '%'], [10, 12, '&'], [18, 12, '&'], [19, 12, '%'], [9, 13, '%'], [19, 13, '%']], { mail: true }), head, helm);
  const mailBody = { ...body, rows: body.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join('')) };
  const axe = merge(P(21, -4, ['...KKKKK', '..K??@^K', '.K????^K', 'K?????^K', 'K?????^K', 'KK=??K^K', '.KK==?@K', '...KKKKK'], 28), P(21, 0, ['..KbK', '..KbK', '..KbK', '..KbK'], 28), P(22, 4, Array(20).fill('KbK').concat(['KaK', '.K.']), 28));
  const t = unitTimelines('jarl-berserk', 'The Bear-Jarl', { tpl: 'heavy', attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 8 && i <= 10) { f.weapon = [0, -2]; fxOn(f, [[19, 7, 'W'], [18, 7, 'W']]); }
    if (anim === 'attack' && f.strike) {
      if (i === 1 || i === 2) { f.strike.hand = [-7, -12]; f.strike.deg = -155; f.bob = -2; }
      if (i >= 4 && i <= 6) f.body = [(f.body?.[0] || 0) + 2, 0];
      if (i === 5 || i === 6) f.strike.spark = true;
    }
  } });
  Object.assign(timelines, t.timelines);
  jarl('jarl-berserk', 'The Bear-Jarl', [
    ['shadow', 'shadow', heavyShadow], ['back', 'back', cloak('R', 'r')], ['legs', 'legs', heavyLegs('$', '%', 'a', 'b')],
    ['torso', 'body', mailBody], ['weapon', 'weapon', axe],
  ], t.anims, { strike: { ...AXE, reach: 12 } });
}
// The Plunder-Lord: a captured fine black cloak with gold trim over furs, gold chains and rings,
// a sword, a sack of plunder on the hip; weighs a gold coin and grins.
{
  const head = merge(heavyHead(['2', '1', '3'], { beard: ['I', 'M'], grin: true }), P(11, 0, ['..KKKKKK..', '.KIIIIIIK.', 'KIIMIIIIIK', 'KIMK......', 'KIK.......', '.K........'], 28));
  const chains = [[10, 13, 'O'], [11, 14, 'O'], [12, 15, 'O'], [13, 16, 'O'], [14, 16, 'O'], [15, 15, 'O'], [16, 14, 'O'], [17, 13, 'O'], [11, 17, 'o'], [12, 18, 'O'], [13, 19, 'O'], [14, 19, 'O'], [15, 18, 'O'], [16, 17, 'o'], [14, 20, 'O'], [22, 18, 'O'], [6, 19, 'O']];
  const body = merge(heavyTorso({ T: '%', t: '$', S: 'n', s: 'N', X: '2', x: '1', B: 'b', b: 'O', k: '%' }, chains), head);
  const sack = Canvas(12, 10, 20, 0).rect(2, 21, 7, 26, 'g').rect(2, 21, 2, 26, 'f').rect(3, 20, 6, 20, 'b').set(4, 19, 'b').set(5, 22, 'O').set(6, 24, 'O').set(4, 25, 'f');
  const t = unitTimelines('jarl-plunder', 'The Plunder-Lord', { tpl: 'heavy', attack: 'swing', edit: (f, i, anim) => {
    const hop = [0, 2, 3, 2, 0, 0, 2, 3, 2, 0][i - 3];
    if (anim === 'idle' && hop !== undefined) fxOn(f, [[6, 16 - hop, i % 2 ? 'O' : 'o'], [7, 16 - hop, 'O']]);
  } });
  Object.assign(timelines, t.timelines);
  jarl('jarl-plunder', 'The Plunder-Lord', [
    ['shadow', 'shadow', heavyShadow], ['back', 'back', cloak('N', 'n', 'O')], ['legs', 'legs', heavyLegs('$', '%', 'a', 'b')],
    ['torso', 'body', body], ['shield', 'shield', sack.outline().layer()], ['weapon', 'weapon', heavySword(0)],
  ], t.anims, { strike: { kind: 'sword', colours: { blade: '?', edge: '^', guard: 'O', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });
}

// ---------- The longship: about three soldiers wide ----------
{
  const W = 72;
  const hull = Canvas(W + 2, 30, -4, 0);
  for (let x = 4; x <= 66; x++) {
    const rise = x < 12 ? Math.round((12 - x) / 3) : x > 58 ? Math.round((x - 58) / 3) : 0;
    hull.rect(x, 15 - rise, x, 20 - (x < 8 || x > 63 ? 1 : 0), 'b').set(x, 15 - rise, 'c').set(x, 20, 'a');
  }
  hull.rect(6, 17, 64, 17, '7').rect(7, 18, 63, 18, 'a');
  // Carved spiral prow (bow, right) and stern curl (left): no dragon.
  hull.rows(64, 4, ['..KKKK..', '.KccbcK.', 'Kcb..bcK', 'Kb.KK.bK', 'Kb.Kb.bK', '.Kbb..bK', '....Kbc.', '....Kbc.', '....Kbcc', '.....Kbc', '.....Kbc']);
  hull.rows(1, 6, ['.KKK..', 'KcbcK.', 'Kb.bK.', 'KbKbK.', '.KKbK.', '...bcK', '...bcK', '...Kbc', '....Kb']);
  // Heads of the crew above the gunwale, and a row of round shields along the side.
  for (const x of [16, 28, 40, 52]) hull.rows(x, 9, ['.KKK.', 'K???K', 'K232K', '.KKK.']);
  for (let i = 0, x = 10; x <= 56; x += 6, i++) {
    const [a, b] = i % 2 ? ['g', 'f'] : ['7', '6'];
    hull.rows(x, 12, ['.KKK.', `K${a}${a}${b}K`, `K${a}?${b}K`, `K${b}${b}${b}K`, '.KKK.']);
  }
  const body = hull.outline().layer();
  const sail = (belly) => {
    const s = Canvas(W, 26, -10);
    s.rect(35, -9, 35, 14, 'b').rect(22, -8, 48, -8, 'a');
    for (let y = -7; y <= 7; y++) {
      const bow = belly && y > -6 && y < 6 ? belly : 0;
      for (let x = 23; x <= 47 + bow; x++) s.set(x, y, Math.floor((x - 23) / 3) % 2 ? 'g' : '7');
    }
    s.swap(23, 4, 48, 7, '7', '6').swap(23, 4, 48, 7, 'g', 'f');
    return s.outline().layer();
  };
  // Oars: resting, then the two halves of a stroke.
  const oars = (lean) => {
    const o = Canvas(W, 14, 15);
    for (let x = 14; x <= 54; x += 8) o.line(x, 18, x + lean, 24, 'c');
    return o.layer();
  };
  const waves = (phase) => {
    const w = Canvas(W + 6, 6, 20, -3);
    w.rect(-2, 21, W + 1, 23, 'z');
    for (let x = -2; x <= W + 1; x++) if ((x + phase * 3) % 7 === 0) w.set(x, 21, 'l').set(x + 1, 21, 'l');
    for (let x = -2; x <= W + 1; x++) if ((x + phase * 3 + 3) % 9 === 0) w.set(x, 23, 'l');
    return w.layer();
  };
  const grid = { w: W, h: 28, ox: 6, oy: 12, right: 16, bottom: 0, px: 8 };
  for (const [id, name, slot, layers] of [
    ['longship-wake', 'Longship: wake', 'shadow', { shadow: { y: 24, rows: ['..' + 's'.repeat(W - 4)] } }],
    ['longship-sail', 'Longship: sail', 'back', { back: sail(0) }],
    ['longship-sea', 'Longship: sea', 'legs', { legs: { stand: waves(0), a: waves(1), b: waves(2) } }],
    ['longship-hull', 'Longship: hull, crew and shields', 'torso', { body }],
    ['longship-oars', 'Longship: oars', 'weapon', { weapon: oars(0) }],
  ]) part(id, name, slot, layers);
  const legs = ['stand', 'a', 'b', 'a'];
  const idle = Array.from({ length: 16 }, (_, i) => ({ legs: legs[i % 4], bob: i % 8 < 4 ? 0 : -1, alt: { back: ['', 'r1', 'r2', 'r1'][Math.floor(i / 2) % 4] } }));
  const walk = Array.from({ length: 4 }, (_, i) => ({ legs: legs[(i + 1) % 4], bob: i % 2 ? -1 : 0, alt: { weapon: i % 2 ? 'back' : 'fore', back: i % 2 ? 'r1' : '' }, fx: [[67 + (i % 2), 18, 'j'], [68, 19, 'j'], [66 + (i % 2), 20, 'l'], [69 - (i % 2), 20, 'j']] }));
  const attack = [[0, 0], [-1, 0], [-2, 0], [-2, 0], [1, 0], [2, 0], [1, 0], [0, 0]].map(([x], i) => ({ legs: legs[i % 4], body: [x, 0], alt: { weapon: i < 4 ? 'back' : 'fore' }, ...(i === 5 || i === 6 ? { fx: [[69, 14, 'j'], [70, 13, 'l'], [71, 15, 'j'], [68, 13, 'j'], [72, 14, 'l']] } : {}) }));
  const hurt = [{ legs: 'stand', flash: true, body: [-1, 0] }, { legs: 'a', body: [-1, 0], bob: 1 }, { legs: 'b', flash: true }, { legs: 'stand' }];
  const t = unitTimelines('longship', 'Skellige longship', { tpl: 'boat', idle, walk, attack, hurt });
  for (const tl of Object.values(t.timelines)) for (const f of tl.frames) if (f.alt) { for (const k of Object.keys(f.alt)) if (!f.alt[k]) delete f.alt[k]; if (!Object.keys(f.alt).length) delete f.alt; }
  Object.assign(timelines, t.timelines);
  units.longship = { name: 'Skellige longship', parts: ['longship-wake', 'longship-sail', 'longship-sea', 'longship-hull', 'longship-oars'], settings: { ...clone(common), grid, anims: t.anims, alt: { back: { r1: sail(1), r2: sail(2) }, weapon: { back: oars(-3), fore: oars(3) } } } };
}

export default {
  title: 'Skellige',
  text: 'The island clans of Skellige in sea blue and fur: a raider, a shieldmaiden and a berserker, three Jarls (the Sea-King, the Bear-Jarl and the Plunder-Lord) and a longship.',
  roles: { skin: '#d9a070', clothA: '#2f5d86', clothB: '#7a5a3a', metal: '#a6acb6', leather: '#5a3a22', accent: '#e3cda3' },
  extra, flat: 'zlj', keep: 'zlj', parts, units, timelines,
};
