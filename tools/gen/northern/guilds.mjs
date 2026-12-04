// The Novigrad Guilds: hired blades and city watch of a rich trading city. Purple and brass,
// good cloth, buckles and purses. Original designs; the guild badge is a brass coin.

import { torso } from '../forge-art.mjs';
import { assembleLayers } from '../../../forge/core/presets.js';
import { P, merge, recol, shift, Canvas, unitTimelines, fxOn, alt, reuse, common, medieval, TEMPLATES, GRID, clone } from './kit.mjs';

// Water for the barge: V deep, v light ripple, O foam.
const extra = { V: '#3f6f96', v: '#7fb0d4', O: '#e8f2f6', T: '#b07a4e', t: '#8a5a36', j: '#c8936a' };
const parts = {}; const units = {}; const timelines = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
// A darker skin of its own (the skin ramp's darks run red).
const darker = { 3: 'j', 2: 'T', 1: 't' }; const lighter = { 1: '2', 2: '3', 3: '4' };
const head = (id, map) => recol(medieval.parts[id].layers.body, map || {});

// ---------- Bodies ----------
// Sellsword: purple doublet, linen sleeves, a brass armband (for hire), a purse on the belt.
part('body-guild-doublet', 'Guild doublet with armband', 'torso', { body: torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'L', b: 'G', k: 'A' }, [
  [17, 14, 'G'], [18, 14, 'G'], [17, 15, 'g'], [18, 15, 'g'], // brass armband on the near arm
  [12, 13, 'G'], [12, 12, 'Y'], // guild coin on the chest
  [14, 21, 'L'], [15, 21, 'G'], [14, 22, 'l'], [15, 22, 'L'], // purse
]) });
// Marksman: purple jerkin, linen sleeves, brass buttons down the front.
part('body-guild-jerkin', 'Guild jerkin', 'torso', { body: torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'L', b: 'G', k: 'a' }, [
  [12, 12, 'G'], [12, 14, 'G'], [12, 16, 'G'], [12, 18, 'G'], [11, 11, 'C'], [12, 11, 'C'],
]) });
// Halberdier: purple tabard with a brass coin over mail sleeves.
part('body-guild-tabard', 'Watch tabard over mail', 'torso', { body: (() => {
  const b = torso({ T: 'A', t: 'a', S: 'Z', s: 'Z', B: 'L', b: 'G', k: 'A' }, [
    [12, 13, 'G'], [13, 13, 'G'], [12, 14, 'Y'], [13, 14, 'G'], [11, 11, 'G'], [12, 11, 'G'], [13, 11, 'G'], [14, 11, 'G'],
  ]);
  return { ...b, rows: b.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join('')) };
})() });

// ---------- Heads and headgear ----------
part('head-guild-dark', 'Stubble, dark skin', 'head', { body: head('head-stubble', darker) });
part('head-guild-light', 'Plain, fair skin', 'head', { body: head('head-plain', lighter) });
part('hat-guild-beret', 'Soft purple cap', 'helmet', { body: P(8, 1, [
  '...KKKKKK..',
  '..K888g87K.',
  '.K77777776K',
  'K66666666K.',
]) });
part('hat-guild-brim', 'Wide hat, purple and brass', 'helmet', { body: recol(medieval.parts['helm-wide'].layers.body, { b: '7', c: '8', a: '6' }) });
const MORION = [
  '.....KKK.....',
  '....KgggK....',
  '...KK@g?KK...',
  '..K@?????=K..',
  'K.K@??????K.K',
  'K=KKKKKKKKK=K',
  '.K=???????=K.',
  '..KKKKKKKKK..',
];
part('helm-guild-morion', 'Morion with brass crest', 'helmet', { body: P(6, -3, MORION) });

// ---------- Back and weapons ----------
part('back-guild-bolts', 'Bolt case at the hip', 'back', { back: P(5, 17, ['.K^K^K', 'KbbbbK', 'KbabbK', 'KbbbbK', 'KbabbK', 'KggggK', '.KKKK.']) });
part('weapon-guild-low', 'Long sword held low', 'weapon', { weapon: P(18, 13, [
  '.K.', 'KgK', 'KaK', 'KaK', 'KaK', 'KgggK'.slice(0, 3), ...['K=K'], ...Array(8).fill('K?K'), 'K@K', '.K.',
].map((r, i) => (i === 5 ? 'KgK' : r))) }, { strike: { kind: 'sword', colours: { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' }, skin: '2' } });
// a wider guard row under the hand
parts['weapon-guild-low'].layers.weapon = merge(parts['weapon-guild-low'].layers.weapon, P(17, 18, ['KgggK']));
for (const id of ['weapon-crossbow', 'weapon-halberd', 'legs-boots', 'legs-hose', 'legs-striped', 'back-cape', 'shadow']) parts[id] = reuse(id);

// ---------- Soldiers ----------
const settings = (anims, more = {}) => ({ ...clone(common), anims, ...more });
const humanParts = (ids) => ids.map((id) => parts[id] || medieval.parts[id]);

// Sellsword: tosses a coin and catches it.
{
  const coin = [[6, 14], [6, 11], [6, 9], [6, 8], [6, 9], [6, 12], [6, 15]];
  const t = unitTimelines('sellsword', 'Guild sellsword', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 3 && i < 3 + coin.length) { const [x, y] = coin[i - 3]; fxOn(f, [[x, y, i % 2 ? 'h' : 'g'], [x, y + 1, 'f']]); }
  } });
  Object.assign(timelines, t.timelines);
  units.sellsword = { name: 'Guild sellsword', parts: ['shadow', 'legs-boots', 'body-guild-doublet', 'head-guild-dark', 'hat-guild-beret', 'weapon-guild-low'], settings: settings(t.anims) };
}
// Marksman: tips the hat brim (the hat dips a pixel), then checks the bolt (crossbow lifts).
{
  const ids = ['shadow', 'back-guild-bolts', 'legs-striped', 'body-guild-jerkin', 'head-moustache', 'hat-guild-brim', 'weapon-crossbow'];
  const tipped = clone(parts['hat-guild-brim']); tipped.layers.body = shift(tipped.layers.body, 1, 1);
  const altBody = assembleLayers(humanParts(ids.map((id) => (id === 'hat-guild-brim' ? null : id)).filter(Boolean)).concat([tipped]), TEMPLATES['human-infantry'], 24).body;
  const t = unitTimelines('marksman', 'Harbour marksman', { attack: 'crossbow', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 11 && i <= 13) alt(f, 'body', 'tip');
    if (anim === 'idle' && i >= 4 && i <= 6) f.weapon = [1, -1];
  } });
  Object.assign(timelines, t.timelines);
  units.marksman = { name: 'Harbour marksman', parts: ids, settings: settings(t.anims, { alt: { body: { tip: altBody } } }) };
}
// Halberdier: shifts the halberd from hand to hand.
{
  const t = unitTimelines('halberdier', 'City watch halberdier', { attack: 'jab', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 6 && i <= 10) f.weapon = [i === 6 || i === 10 ? -1 : -2, 0];
  } });
  Object.assign(timelines, t.timelines);
  units.halberdier = { name: 'City watch halberdier', parts: ['shadow', 'back-cape', 'legs-hose', 'body-guild-tabard', 'head-guild-light', 'helm-guild-morion', 'weapon-halberd'], settings: settings(t.anims, { strike: { reach: 11 } }) };
}

// ---------- The barge: a flat river barge, one sail, a crewman at the tiller, two crates ----------
{
  const W = 48;
  const hull = Canvas(W, 26, 0);
  // Hull: flat, low, slightly raised at bow (right) and stern; purple strake with a brass line.
  hull.rect(3, 16, 44, 16, 'c').rect(2, 17, 45, 17, '7').rect(2, 18, 45, 18, 'g').rect(3, 19, 44, 19, 'b').rect(4, 20, 43, 20, 'a');
  hull.rect(42, 14, 45, 15, 'b').set(46, 15, 'b').set(46, 16, 'c').rect(2, 14, 4, 15, 'b').set(1, 15, 'b');
  hull.swap(3, 17, 45, 17, '7', '7').set(44, 14, 'c').set(43, 14, 'c').set(2, 14, 'c');
  // Crates on deck.
  hull.rect(27, 11, 31, 15, 'b').rect(28, 12, 30, 14, 'c').line(27, 11, 31, 15, 'a').rect(33, 12, 37, 15, 'b').rect(34, 13, 36, 14, 'c').set(35, 12, 'g');
  // A purple bale with a brass band.
  hull.rect(38, 13, 41, 15, '7').rect(39, 13, 40, 13, '8').set(40, 14, 'g');
  // Crewman at the tiller (stern, left): cap, face, linen shirt, purple breeches, hand on the tiller.
  hull.rows(5, 5, ['.666.', '67776', '.222.', '.2E2.'.replace('E', '2'), '%%%%.', '%%%%2', '.%%%.', '.777.', '.7.7.']);
  hull.set(7, 8, 'E');
  hull.line(10, 10, 2, 13, 'b').set(10, 10, '2');
  hull.outline();
  const body = hull.layer();
  // Mast, yard and sail (back layer). The sail ripples: two alternative drawings.
  const sail = (belly) => {
    const s = Canvas(W, 22, -6);
    s.rect(21, -5, 21, 15, 'b').rect(13, -4, 30, -4, 'a');
    for (let y = -3; y <= 10; y++) {
      const bow = belly && y > -2 && y < 9 ? belly : 0;
      s.rect(14 + (y > 6 ? 1 : 0), y, 29 + bow - (y > 6 ? 1 : 0), y, y === 3 || y === 4 ? 'g' : y < 3 ? '7' : '6');
    }
    s.rect(19, -1, 23, 1, '8').set(21, 0, 'g'); // the coin badge on the sail
    s.rect(21, 11, 21, 15, 'b');
    return s.outline().layer();
  };
  const waves = (phase) => {
    const w = Canvas(W + 4, 6, 20, -2);
    w.rect(-1, 21, W, 23, 'V');
    for (let x = -1; x <= W; x++) if ((x + phase * 3) % 7 === 0) w.set(x, 21, 'v').set(x + 1, 21, 'v');
    for (let x = -1; x <= W; x++) if ((x + phase * 3 + 3) % 9 === 0) w.set(x, 23, 'v');
    return w.layer();
  };
  const wake = { y: 24, rows: ['..' + 's'.repeat(W - 4) + '..'] };
  const grid = { ...GRID.boat };
  for (const [id, name, slot, layers] of [
    ['barge-wake', 'Barge: wake', 'shadow', { shadow: wake }],
    ['barge-sail', 'Barge: sail', 'back', { back: sail(0) }],
    ['barge-water', 'Barge: water', 'legs', { legs: { stand: waves(0), a: waves(1), b: waves(2) } }],
    ['barge-hull', 'Barge: hull and crew', 'torso', { body }],
  ]) part(id, name, slot, layers);
  const ripple = (f, i) => alt(f, 'back', ['', 'r1', 'r2', 'r1'][i % 4]);
  const legs = ['stand', 'a', 'b', 'a'];
  const idle = Array.from({ length: 16 }, (_, i) => ({ legs: legs[i % 4], bob: i % 8 < 4 ? 0 : -1 }));
  const walk = Array.from({ length: 4 }, (_, i) => ({ legs: legs[(i + 1) % 4], bob: i % 2 ? -1 : 0, fx: [[47 + (i % 2), 17, 'O'], [48, 18, 'O'], [46 + (i % 2), 19, 'v'], [49 - (i % 2), 19, 'O']] }));
  // Attack: the barge lurches back and rams forward with a splash at the bow (8 frames).
  const attack = [[0, 0], [-1, 0], [-2, 0], [-2, 0], [1, 0], [2, 0], [1, 0], [0, 0]].map(([x], i) => ({ legs: legs[i % 4], body: [x, 0], ...(i === 5 || i === 6 ? { fx: [[47, 13, 'O'], [48, 12, 'v'], [49, 14, 'O'], [46, 12, 'O'], [50, 13, 'v']] } : {}) }));
  const hurt = [{ legs: 'stand', flash: true, body: [-1, 0] }, { legs: 'a', body: [-1, 0], bob: 1 }, { legs: 'b', flash: true }, { legs: 'stand' }];
  const t = unitTimelines('barge', 'Guild barge', { tpl: 'boat', idle, walk, attack, hurt, edit: (f, i, anim) => ripple(f, anim === 'idle' ? i : i + 1) });
  Object.assign(timelines, t.timelines);
  units.barge = { name: 'Guild barge', parts: ['barge-wake', 'barge-sail', 'barge-water', 'barge-hull'], settings: { ...clone(common), grid, anims: t.anims, alt: { back: { r1: sail(1), r2: sail(2) } } } };
}

export default {
  title: 'Novigrad Guilds',
  text: 'The merchant guilds of Novigrad in purple and brass: a sellsword for hire, a harbour marksman, a city watch halberdier and a river barge.',
  roles: { skin: '#d9a070', clothA: '#5a2d6e', clothB: '#e3d6b8', metal: '#a6acb6', leather: '#6b4a2e', accent: '#c9a24a' },
  extra, flat: 'VvO', keep: 'VvO', parts, units, timelines,
};
