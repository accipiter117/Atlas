// The Church of the Eternal Fire: cream robes and surcoats, flame orange only in flames and
// trim, gold on the officers. Every torch, crest, lantern and brazier flickers in every frame.
// Original designs; the emblem is a flame inside a ring.

import { torso } from '../forge-art.mjs';
import { P, recol, unitTimelines, fxOn, reuse, common, medieval, clone } from './kit.mjs';

// Flames (Y yellow core, O orange), and a darker skin of the faction's own.
const extra = { Y: '#ffd35a', O: '#ff8a2a', T: '#b07a4e', t: '#8a5a36', j: '#c8936a' };
const parts = {}; const units = {}; const timelines = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const darker = { 3: 'j', 2: 'T', 1: 't' }; const lighter = { 1: '2', 2: '3', 3: '4' };
const head = (id, map) => recol(medieval.parts[id].layers.body, map || {});

/** A small flame standing on (x, y), in one of four flickers. */
export function flame(x, y, phase, big = false) {
  const p = ((phase % 4) + 4) % 4;
  const tipX = [0, -1, 0, 1][p]; const tall = p === 2 || big;
  const out = [[x - 1, y, 'O'], [x, y, 'O'], [x + 1, y, 'O'], [x - 1, y - 1, 'O'], [x, y - 1, 'Y'], [x + 1, y - 1, 'O'], [x, y - 2, 'Y'], [x + tipX, y - 3, 'O']];
  if (p === 1) out.push([x - 1, y - 2, 'O']);
  if (p === 3) out.push([x + 1, y - 2, 'O']);
  if (tall) out.push([x + tipX, y - 4, 'Y']);
  if (big) out.push([x - 2, y, 'O'], [x + 2, y, 'O'], [x - 1, y - 2, 'O'], [x + 1, y - 2, 'Y']);
  return out;
}

// ---------- Legs: robes and coats that hang over the legs ----------
/** Legs under a robe or coat: hem rows (fill, shade, trim), then shins and feet below (or none). */
export function hemLegs(fill, shade, trim, { rows = 4, shin = 'b', foot = 'a', ground = false } = {}) {
  const out = {};
  for (const k of ['stand', 'a', 'b']) {
    const sway = k === 'stand' ? 0 : k === 'a' ? 1 : -1;
    const r = [];
    const n = ground ? 7 : rows;
    for (let i = 0; i < n; i++) {
      const wid = 8 + Math.min(i, 3); const x0 = 12 - Math.floor(wid / 2) + (i >= n - 2 ? sway : 0);
      const body = (fill.repeat(wid - 2) + shade).slice(0, wid - 1);
      const line = i === n - 1 && trim ? trim.repeat(wid - 1) : body;
      r.push('.'.repeat(x0) + 'K' + line + 'K');
    }
    if (!ground) {
      r.push('.'.repeat(12 - 4) + 'K'.repeat(10));
      const legRows = 7 - n - 1; // what is left down to the foot row
      for (let i = 0; i < legRows; i++) {
        const last = i === legRows - 1; const spread = k === 'stand' ? 0 : i;
        const ch = last ? foot : shin;
        const L = 9 - (k === 'stand' ? 0 : Math.min(spread, 1)); const R = 15 + (k === 'stand' ? 0 : Math.min(spread, 1));
        const row = Array(24).fill('.');
        row[L - 1] = 'K'; row[L] = ch; row[L + 1] = 'K'; row[R - 1] = 'K'; row[R] = ch; row[R + 1] = 'K';
        if (last) { row[L + 1] = ch; row[L + 2] = 'K'; row[R + 1] = ch; row[R + 2] = 'K'; }
        r.push(row.join(''));
      }
    } else {
      r.push('.'.repeat(7 + sway) + 'K'.repeat(11));
    }
    out[k] = { y: 24, rows: r.slice(0, 7).map((x) => (x + '.'.repeat(24)).slice(0, 24)) };
  }
  return out;
}
part('legs-robe-cream', 'Cream robe and sandals', 'legs', { legs: hemLegs('7', '6', '', { rows: 3, shin: '2', foot: 'b' }) });
part('legs-coat-dark', 'Long dark coat and boots', 'legs', { legs: hemLegs('a', '~', '', { rows: 3, shin: 'a', foot: '~' }) });
part('legs-vestments', 'Vestments to the ground', 'legs', { legs: hemLegs('7', '6', 'g', { ground: true }) });

// ---------- Bodies ----------
const emblem = [[12, 12, 'C'], [12, 13, 'C'], [13, 13, 'R'], [11, 14, 'C'], [12, 14, 'R'], [13, 14, 'C'], [12, 15, 'C']];
part('body-church-robe', 'Plain cream robe, rope belt', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'J', b: 'L', k: 'A' }, [[11, 20, 'L'], [14, 20, 'J']]) });
part('body-church-surcoat', 'Cream surcoat over mail, flame emblem', 'torso', { body: (() => {
  const b = torso({ T: 'A', t: 'a', S: 'Z', s: 'Z', B: 'G', b: 'Y', k: 'A' }, [...emblem, [11, 22, 'C'], [13, 22, 'C'], [15, 22, 'C']]);
  return { ...b, rows: b.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join('')) };
})() });
// Witch hunter: a dark coat open over a cream shirt, cream collar, a gold buckle.
part('body-church-coat', 'Dark coat over a cream shirt', 'torso', { body: torso({ T: 'A', t: 'a', S: 'l', s: 'D', B: 'L', b: 'G', k: 'l' }, [
  ...[11, 12, 13, 14, 15, 16, 17, 18, 19].map((y) => [10, y, 'l']), ...[12, 13, 14, 15, 16, 17, 18, 19].map((y) => [15, y, 'D']),
  [11, 11, 'A'], [14, 11, 'A'], [21, 21, 'l'],
]) });
// Fire priest: cream vestments, a gold stole down the front, the near hand on the staff,
// the far hand hidden in the sleeve.
part('body-church-vestments', 'Cream and gold vestments', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'G', b: 'Y', k: 'A' }, [
  ...[11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22].map((y) => [12, y, 'G']), [13, 14, 'C'], [13, 13, 'R'],
  [6, 16, 'a'], [7, 16, 'A'], [6, 17, 'a'], [7, 17, 'a'],
]) });

// ---------- Heads and headgear ----------
part('head-church-fair', 'Snarl, fair skin', 'head', { body: head('head-stubble', lighter) });
part('head-church-dark', 'Beard, dark skin', 'head', { body: head('head-beard', darker) });
part('hat-church-capotain', 'Tall-crowned hat with a flame badge', 'helmet', { body: P(5, -4, [
  '......KKKKK.....',
  '.....KaaaaaK....',
  '.....KaaaaaK....',
  '.....Kaaaa~K....',
  '.....K%%Y%%K....',
  'KKKKKKaaaa~KKKKK',
  'K~aaaaaaaaaaaa~K',
  '.KKKKKKKKKKKKKK.',
]) });
part('mitre-church', 'Tall mitre, cream and gold', 'helmet', { body: P(9, -6, [
  '....K....',
  '...K7K...',
  '..K787K..',
  '..K7g7K..',
  '.K77g76K.',
  '.K7%Y%6K.',
  '.K77g76K.',
  '.KgggggK.',
  '..KKKKK..',
]) });

// ---------- Shield, torch, lantern, staff ----------
part('shield-church-flame', 'Kite shield, flame in a ring', 'shield', { shield: P(1, 11, [
  '..KKKKK..',
  '.K77877K.',
  'K777%776K',
  'K7gg&gg7K',
  'Kg7%&%7gK',
  'Kg7%%%7gK',
  '.Kg777gK.',
  '.K7ggg6K.',
  '.K77776K.',
  '..K776K..',
  '..K776K..',
  '...K6K...',
  '....K....',
]) });
part('torch-church', 'Lit torch (off hand)', 'shield', { shield: P(5, 12, ['KaK', 'KaK', 'KbK', 'KbK', 'KbK', 'KbK', 'KbK', 'KbK', '.K.']) });
part('lantern-church', 'Lantern (off hand)', 'shield', { shield: P(4, 16, ['.KK.', 'KggK', 'KYOK', 'KOYK', 'KggK', '.KK.']) });
part('staff-church-brazier', 'Staff with a burning brazier', 'weapon', { weapon: P(16, -5, [
  'KgggggK', '.KgggK.', '..KgK..', ...Array(30).fill('..KbK..'), '...K...',
]) }, { strike: { kind: 'flamer', gun: { back: 0, wood: 10, len: 12, support: 0, nozzle: false }, colours: { shaft: 'b', blade: 'g', grip: 'a', flame: 'Y', flame2: 'O', smoke: 'w', edge: 'g' }, skin: '2' } });
for (const id of ['weapon-mace', 'weapon-longsword', 'weapon-crossbow', 'legs-mail', 'helm-great', 'hair-tonsure', 'head-snarl', 'shadow']) parts[id] = reuse(id);

// ---------- Soldiers ----------
const settings = (anims, more = {}) => ({ ...clone(common), anims, ...more });
const lift = (f) => (f.shield || 0);

// Zealot: raises the torch high, the flame always flickering.
{
  const t = unitTimelines('zealot', 'Faithful zealot', { attack: 'swing', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 4 && i <= 9) f.shield = i === 4 || i === 9 ? -2 : -4;
    fxOn(f, flame(6, 11 + lift(f), i + (anim === 'idle' ? 0 : 1)));
  } });
  Object.assign(timelines, t.timelines);
  units.zealot = { name: 'Faithful zealot', parts: ['shadow', 'legs-robe-cream', 'body-church-robe', 'head-snarl', 'hair-tonsure', 'torch-church', 'weapon-mace'], settings: settings(t.anims) };
}
// Knight: settles the shield (the template's habit), the flame crest flickers.
{
  const t = unitTimelines('knight', 'Knight of the Order of the Flaming Rose', { attack: 'swing', edit: (f, i) => {
    fxOn(f, flame(13, 0, i).map(([x, y, ch]) => [x, y, ch === 'O' && y === 0 ? 'g' : ch]));
  } });
  Object.assign(timelines, t.timelines);
  units.knight = { name: 'Knight of the Order of the Flaming Rose', parts: ['shadow', 'legs-mail', 'body-church-surcoat', 'head-snarl', 'helm-great', 'shield-church-flame', 'weapon-longsword'], settings: settings(t.anims) };
}
// Witch hunter: lifts the lantern to look about; the lantern glows and flickers.
{
  const t = unitTimelines('hunter', 'Witch hunter', { attack: 'crossbow', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 4 && i <= 10) f.shield = i === 4 || i === 10 ? -2 : -5;
    const y = 18 + lift(f);
    fxOn(f, i % 2 ? [[5, y, 'O'], [6, y + 1, 'Y'], [3, y, 'q']] : [[5, y, 'Y'], [6, y + 1, 'O'], [8, y + 1, 'q']]);
  } });
  Object.assign(timelines, t.timelines);
  units.hunter = { name: 'Witch hunter', parts: ['shadow', 'legs-coat-dark', 'body-church-coat', 'head-church-fair', 'hat-church-capotain', 'lantern-church', 'weapon-crossbow'], settings: settings(t.anims) };
}
// Fire priest: prays with a raised hand while the brazier burns; the attack is the Purge,
// a gout of fire from the staff.
{
  const hand = [[4, 11, 'K'], [5, 10, 'K'], [6, 10, 'K'], [7, 11, 'K'], [5, 11, 'T'], [6, 11, 'j'], [4, 12, 'K'], [7, 12, 'K'], [5, 12, '7'], [6, 12, '7'], [4, 13, 'K'], [5, 13, '6'], [6, 13, '7'], [7, 13, 'K']];
  const t = unitTimelines('priest', 'Fire priest', { attack: 'flame', edit: (f, i, anim) => {
    if (anim === 'idle' && i >= 5 && i <= 12) fxOn(f, hand);
    if (f.strike) {
      if (anim === 'attack' && i === 0) { f.strike.deg = -60; f.strike.hand = [-1, -3]; }
      if (anim === 'attack' && i === 1) { f.strike.deg = -25; delete f.strike.flame; }
      // The Purge: a gout of fire widening from the staff's brazier (in place of the thin stream).
      if (f.strike.flame) {
        const L = Math.min(f.strike.flame, 13); delete f.strike.flame;
        const [bx, by] = f.body || [0, 0];
        const hx = 19 + f.strike.hand[0] + bx + 13; const hy = 16 + f.strike.hand[1] + by + (f.bob || 0);
        const pts = [];
        for (let u = 0; u <= L; u++) {
          const half = Math.min(4, Math.floor(u / 3));
          for (let v = -half; v <= half; v++) {
            if (Math.abs(v) === half && half && (u + v + i) % 3 === 0) continue;
            pts.push([hx + u, hy + v - Math.floor(u / 6), Math.abs(v) === half && half ? 'O' : (u + v + i) % 4 === 0 ? 'y' : 'Y']);
          }
        }
        f.fx = (f.fx || []).concat(pts);
      }
      return;
    }
    const [wx, wy] = f.weapon || [0, 0];
    fxOn(f, flame(19, -6, i, anim === 'idle' && i % 4 === 2).map(([x, y, ch]) => [x + wx, y + wy, ch]));
  } });
  Object.assign(timelines, t.timelines);
  units.priest = { name: 'Fire priest', parts: ['shadow', 'legs-vestments', 'body-church-vestments', 'head-church-dark', 'mitre-church', 'staff-church-brazier'], settings: settings(t.anims) };
}

export default {
  title: 'Church of the Eternal Fire',
  text: 'The Church of the Eternal Fire in cream with flame orange: a zealot with a torch, a knight of the Flaming Rose, a witch hunter with a lantern and a fire priest.',
  roles: { skin: '#d9a070', clothA: '#e9e1cf', clothB: '#d2541c', metal: '#a6acb6', leather: '#5a3a22', accent: '#d9b23c' },
  extra, flat: 'YO', keep: 'YO', parts, units, timelines,
};
