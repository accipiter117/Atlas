// Builds forge/presets/packs/medieval.json: the first parts pack for the human infantry
// template (24 x 32). Every part is original pixel art drawn here, in palette roles, so one
// faction palette recolours the lot. Run: node tools/gen/forge-medieval.mjs
//
// Art is written with readable stand-in letters and placed at an x and y on the 24 wide
// body grid; MAP turns the stand-ins into the role letters of forge/presets/palettes.json.

import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setRoles } from '../../forge/core/presets.js';
import { stringifyProject } from '../../forge/core/project.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const W = 24;

// Stand-in letter: palette letter. Roles: skin 01234, cloth A 56789, cloth B #$%&*,
// metal +=?@^, leather ~abcd, accent efghi (dark to light, the base in the middle).
const MAP = {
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
const conv = (row) => [...row].map((ch) => (ch === '.' ? '.' : MAP[ch] || (() => { throw new Error(`No letter for ${ch}`); })())).join('');

/** Place art rows at x on full-width rows starting at y: { y, rows }. */
function at(x, y, rows) {
  return { y, rows: rows.map((r) => { const full = '.'.repeat(x) + conv(r); return (full + '.'.repeat(W)).slice(0, W); }) };
}
/** Swap stand-in letters in art before placing (for colour variants of one shape). */
const recolour = (rows, swap) => rows.map((r) => [...r].map((ch) => swap[ch] ?? ch).join(''));

// ---------- The body: torso with both arms, belt and skirt (x 5, rows 10 to 23) ----------
// Regions: T torso, t torso shade, S sleeve, s sleeve shade, B belt, b buckle, k skirt, X hands, x hand shade.
const TORSO = [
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
function torso(swap, extra = []) {
  const base = recolour(TORSO, { X: 'F', x: 'f', ...swap });
  const rows = base.map((r) => [...r]);
  for (const [x, y, ch] of extra) rows[y - 10][x - 5] = ch;
  return at(5, 10, rows.map((r) => r.join('')));
}
// Mail: alternate base and shade in a checker over a region letter.
function mail(rows, region, a = 'M', b = 'm') {
  return rows.map((r, y) => [...r].map((ch, x) => (ch === region ? ((x + y) % 2 ? b : a) : ch)).join(''));
}

// ---------- Legs: stand, stride and passing (x 5, rows 24 to 30) ----------
// l back leg, L front leg, d back boot, D front boot.
const LEGS = {
  stand: ['....KllKLLK.....', '....KllKLLK.....', '....KllKLLK.....', '....KllKLLK.....', '....KddKDDK.....', '....KdddKDDDK...', '....KKKKKKKKK...'],
  a: ['....KllKLLK.....', '...KllK.KLLK....', '...KllK..KLLK...', '..KllK....KLLK..', '..KddK....KDDK..', '..KdddK...KDDDK.', '..KKKKK...KKKKK.'],
  b: ['....KLLKllK.....', '...KLLK.KllK....', '...KLLK..KllK...', '..KLLK....KllK..', '..KDDK....KddK..', '..KDDDK...KdddK.', '..KKKKK...KKKKK.'],
};
function legs(swap, marks = {}) {
  const out = {};
  for (const [k, rows] of Object.entries(LEGS)) {
    let r = recolour(rows, swap);
    if (marks[k]) r = marks[k](r);
    out[k] = at(5, 24, r);
  }
  return out;
}

// ---------- Heads (x 8, rows 2 to 9): eye at (14, 5), nose pointing right ----------
const HEAD = [
  '...KKKKK...',
  '..KFFFFFK..',
  '.KFFFFFFFK.',
  '.KfFFFEFFK.',
  '.KfFFFFFFFK',
  '.KffFFFFFK.',
  '..KfFFFFK..',
  '...KKKKK...',
];
const head = (edit = (r) => r) => at(8, 2, edit(HEAD.map((r) => [...r])).map((r) => r.join('')));
const set = (rows, list) => { for (const [x, y, ch] of list) rows[y - 2][x - 8] = ch; return rows; };

// ---------- The parts ----------
const parts = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };

part('shadow', 'Ground shadow', 'shadow', { shadow: at(0, 31, ['.......oooooooooo.......']) });

// Heads
part('head-plain', 'Plain face', 'head', { body: head() });
part('head-beard', 'Full beard', 'head', { body: head((r) => set(r, [[11, 6, 'H'], [12, 7, 'H'], [13, 7, 'H'], [14, 7, 'H'], [15, 7, 'H'], [16, 7, 'H'], [11, 8, 'K'], [12, 8, 'H'], [13, 8, 'H'], [14, 8, 'H'], [15, 8, 'H'], [16, 8, 'K'], [12, 9, 'K'], [13, 9, 'h'], [14, 9, 'h'], [15, 9, 'K'], [17, 6, 'H']])) });
part('head-moustache', 'Moustache', 'head', { body: head((r) => set(r, [[15, 7, 'H'], [16, 7, 'H'], [17, 7, 'h'], [14, 7, 'h']])) });
part('head-patch', 'Eye patch', 'head', { body: head((r) => set(r, [[10, 4, 'K'], [11, 4, 'K'], [12, 4, 'K'], [13, 4, 'K'], [14, 5, 'K'], [15, 5, 'K'], [13, 5, 'K'], [14, 6, 'K'], [15, 6, 'f']])) });
part('head-scar', 'Scar and frown', 'head', { body: head((r) => set(r, [[13, 4, 'K'], [14, 4, 'K'], [15, 4, 'K'], [16, 3, 'f'], [16, 4, 'f'], [15, 6, 'f'], [16, 7, 'f']])) });
part('head-young', 'Young, freckled', 'head', { body: head((r) => set(r, [[13, 6, 'P'], [15, 7, 'f'], [12, 7, 'P'], [16, 6, 'P']])) });

// Hair (drawn over the head; helmets cover most of it)
part('hair-short', 'Short crop', 'hair', { body: at(8, 1, ['...KKKKK...', '..KHHHHHK..', '.KHHHIHHHK.', '.KHhHH.....', '.KHh.......']) });
part('hair-long', 'Long hair', 'hair', { body: at(8, 1, ['...KKKKK...', '..KHHHHHK..', '.KHHHIHHHK.', 'KHHhHH.....', 'KHHh.......', 'KHHh.......', 'KHHh.......', 'KHhK.......', '.KK........']) });
part('hair-tail', 'Tied back', 'hair', { body: at(6, 1, ['.....KKKKK...', '....KHHHHHK..', '...KHHHIHHHK.', '.KKKHhHH.....', 'KHHKHh.......', 'KHhK.........', '.KHK.........', '..K..........']) });
part('hair-bun', 'Top knot', 'hair', { body: at(8, -1, ['....KKK....', '...KHIHK...', '...KKKKK...', '..KHHHHHK..', '.KHHHIHHHK.', '.KHh.......']) });
part('hair-wild', 'Wild and shaggy', 'hair', { body: at(7, 0, ['..K.K.K.K...', '.KHKHKHKHK..', '.KHHHHHHHHK.', 'KHHHHIHHHHK.', 'KHhHHH......', 'KHh.H.......', '.KhK........']) });

// Helmets and hats
part('helm-kettle', 'Kettle hat', 'helmet', { body: at(6, 0, ['.....KKKKK.....', '....KMNNMMK....', '...KMNMMMMmK...', '..KKKKKKKKKKKK.', '.KmMMMMMMMMMMmK', '..KKKKKKKKKKKK.']) });
part('helm-nasal', 'Nasal helm', 'helmet', { body: at(8, -1, ['.....K.....', '....KMK....', '...KNMmK...', '..KNMMMmK..', '.KMMMMMMmK.', '.KKKKKKKKKK', '........KmK', '........KmK', '.........K.']) });
part('helm-great', 'Great helm', 'helmet', { body: at(8, 1, ['..KKKKKKK..', '.KNNMMMMmK.', '.KNMMMMMMmK', '.KMMMMMMMmK', '.KMKKKKKKKK', '.KMMMMMMMmK', '.KMMMMKMMmK', '.KmMMMKMmmK', '.KmmmmmmmmK', '..KKKKKKKK.']) });
part('helm-coif', 'Mail coif', 'helmet', { body: at(7, 1, mail(['....KKKKK...', '...KZZZZZK..', '..KZZZZZZZK.', '.KZZK.......', '.KZZK.......', '.KZZK.......', '.KZZK.......', '.KZZZK......', '..KZZZKKK...', '...KKK......'], 'Z')) });
part('helm-hood', 'Hood', 'helmet', { body: at(7, 0, ['....KKKKK....', '...KAAAAAK...', '..KAQAAAAAK..', '.KAQAAAAAAAK.', '.KAAK....KAK.', '.KAaK........', '.KAaK........', '.KAaK........', '.KAAaK.......', '..KAAaKKKK...', '...KKKK......']) });
part('helm-cap', 'Feathered cap', 'helmet', { body: at(6, -3, ['..KK...........', '.KYGK..........', '.KYGK..........', '..KGGK.........', '..KGKKKKKKK....', '..KAAQQAAAAK...', '.KAAAAAAAAAAK..', '.KaaaaaaaaaaaK.', '.KKKKKKKKKKKKK.']) });
part('helm-circlet', 'Circlet', 'helmet', { body: at(9, 1, ['..K.K.K..', '.KGKYKGK.', 'KGGGGGGGK', '.KKKKKKK.']) });

// Bodies
part('body-gambeson', 'Padded gambeson', 'torso', { body: torso({ T: 'C', t: 'c', S: 'C', s: 'c', B: 'L', b: 'G', k: 'C' }, [[8, 13, 'c'], [11, 12, 'c'], [11, 14, 'c'], [11, 16, 'c'], [11, 18, 'c'], [13, 13, 'c'], [13, 15, 'c'], [13, 17, 'c'], [9, 22, 'c'], [11, 22, 'c'], [13, 22, 'c']]) });
part('body-tabard', 'Tabard over mail', 'torso', { body: torso({ T: 'A', t: 'a', S: 'Z', s: 'Z', B: 'L', b: 'G', k: 'Z' }) });
part('body-plate', 'Breastplate', 'torso', { body: torso({ T: 'M', t: 'm', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [[11, 12, 'N'], [12, 13, 'N'], [11, 14, 'N'], [13, 17, 'K'], [12, 18, 'm'], [13, 18, 'm']]) });
part('body-mail', 'Mail hauberk', 'torso', { body: torso({ T: 'Z', t: 'Z', S: 'Z', s: 'Z', B: 'L', b: 'G', k: 'Z' }) });
part('body-jerkin', 'Leather jerkin', 'torso', { body: torso({ T: 'L', t: 'l', S: 'C', s: 'c', B: 'D', b: 'G', k: 'C' }, [[12, 12, 'K'], [12, 14, 'K'], [12, 16, 'K'], [12, 18, 'K'], [10, 13, 'J']]) });
part('body-tunic', 'Peasant tunic', 'torso', { body: torso({ T: 'C', t: 'c', S: 'C', s: 'c', B: 'L', b: 'L', k: 'C' }, [[12, 11, 'c'], [12, 12, 'K'], [9, 23, 'K'], [11, 22, 'c']]) });
part('body-surcoat', 'Surcoat with cross', 'torso', { body: torso({ T: 'R', t: 'C', S: 'Z', s: 'Z', B: 'L', b: 'G', k: 'R' }, [[12, 12, 'A'], [12, 13, 'A'], [11, 14, 'A'], [12, 14, 'A'], [13, 14, 'A'], [12, 15, 'A'], [12, 16, 'A'], [12, 17, 'A'], [12, 21, 'A'], [12, 22, 'A']]) });
part('body-brigandine', 'Studded brigandine', 'torso', { body: torso({ T: 'A', t: 'a', S: 'L', s: 'l', B: 'D', b: 'G', k: 'L' }, [[11, 12, 'Y'], [13, 12, 'Y'], [10, 14, 'Y'], [12, 14, 'Y'], [14, 14, 'G'], [11, 16, 'Y'], [13, 16, 'Y'], [10, 18, 'Y'], [12, 18, 'Y'], [14, 18, 'G']]) });


// Legs
part('legs-hose', 'Hose and boots', 'legs', { legs: legs({ l: 'a', L: 'A', d: 'D', D: 'L' }) });
part('legs-striped', 'Striped hose', 'legs', { legs: legs({ l: 'c', L: 'C', d: 'D', D: 'L' }, Object.fromEntries(['stand', 'a', 'b'].map((k) => [k, (r) => r.map((row, y) => (y % 2 ? row.replace(/[%$]/g, (m) => (m === '%' ? '7' : '6')) : row))]))) });
part('legs-mail', 'Mail chausses', 'legs', { legs: legs({ l: 'm', L: 'M', d: 'n', D: 'm' }, Object.fromEntries(['stand', 'a', 'b'].map((k) => [k, (r) => r.map((row, y) => (y < 4 ? row.replace(/[M]/g, (m, x) => ((x + y) % 2 ? 'm' : 'M')) : row))]))) });
part('legs-greaves', 'Plate greaves', 'legs', { legs: legs({ l: 'm', L: 'N', d: 'n', D: 'M' }) });
part('legs-wraps', 'Leg wraps and sandals', 'legs', { legs: legs({ l: 'c', L: 'C', d: 'l', D: 'L' }, Object.fromEntries(['stand', 'a', 'b'].map((k) => [k, (r) => r.map((row, y) => (y === 1 || y === 3 ? row.replace(/%/g, 'b').replace(/\$/g, 'a') : row))]))) });

// Capes and packs (the back layer, behind the body)
part('back-cape', 'Short cape', 'back', { back: at(5, 10, ['....KKKKKK..', '...KAAAAAAK.', '..KAAQAAAAK.', '..KAAAAAAaK.', '.KAAAAAAAaK.', '.KAAAAAAAaK.', '.KAaAAaAAaK.', '.KKKKKKKKK..']) });
part('back-cloak', 'Long cloak', 'back', { back: at(4, 10, ['.....KKKKKK..', '....KAAAAAAK.', '...KAAQAAAAK.', '...KAAAAAAaK.', '..KAAAAAAAaK.', '..KAAAAAAAaK.', '..KAAAAAAAaK.', '.KAAAAAAAAaK.', '.KAAAAAAAAaK.', '.KAAaAAAAAaK.', '.KAAaAAAAAaK.', 'KAAAaAAAAAaK.', 'KAaAAaAAaAaK.', 'KKKKKKKKKKKK.']) });
part('back-pack', 'Travel pack', 'back', { back: at(4, 11, ['..KKKKK..', '.KJLLLLK.', 'KLLLLLLK.', 'KLKKKKLK.', 'KLLGLLLK.', 'KlLLLLLK.', 'KlLLLLLK.', '.KKKKKK..']) });
part('back-quiver', 'Quiver of arrows', 'back', { back: at(4, 6, ['KCK.KCK.', 'KcCKCcK.', '.KcKcK..', '.KLLLK..', '.KLLLK..', '.KLlLK..', '..KLLLK.', '..KLlLK.', '..KLLLK.', '...KLlLK', '...KLLLK', '...KGGGK', '....KKK.']) });

// Shields (in front, on the off hand)
part('shield-round', 'Round shield', 'shield', { shield: at(1, 12, ['...KKKK...', '..KAAAAK..', '.KAAQAAAK.', 'KAAAAAAAaK', 'KAAANMAAaK', 'KAAAMmAAaK', 'KAAAAAAAaK', '.KAAAAAaK.', '..KaaaaK..', '...KKKK...']) });
part('shield-heater', 'Heater shield', 'shield', { shield: at(1, 12, ['KKKKKKKKK', 'KCCCCCCcK', 'KCAAAAAcK', 'KCAAAAAcK', 'KCCCCCCcK', 'KCCCCCCcK', '.KCCCCcK.', '.KCCCCcK.', '..KCCcK..', '...KcK...', '....K....']) });
part('shield-kite', 'Kite shield', 'shield', { shield: at(1, 11, ['..KKKKK..', '.KAAQAAK.', 'KAAAGAAaK', 'KAAGGGAaK', 'KAAAGAAaK', 'KAAAGAAaK', '.KAAGAaK.', '.KAAAAaK.', '.KAAAAaK.', '..KAAaK..', '..KAAaK..', '...KaK...', '....K....']) });
part('shield-buckler', 'Buckler', 'shield', { shield: at(3, 14, ['.KKKK.', 'KMMNMK', 'KMGGmK', 'KMGGmK', 'KmmmmK', '.KKKK.']) });
part('shield-pavise', 'Painted pavise', 'shield', { shield: at(0, 10, ['.KKKKKKK.', 'KLLLLLLlK', 'KLAAAAAlK', 'KLACCCAlK', 'KLACGCAlK', 'KLACCCAlK', 'KLAAAAAlK', 'KLAAAAAlK', 'KLAAAAAlK', 'KLAAAAAlK', 'KLAAAAAlK', 'KLLLLLLlK', 'KlllllllK', '.KKKKKKK.']) });

// Weapons: the drawn weapon is held in the hand at (19, 16); the strike kind and colours make the attack.
const STRIKE = { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' };
const weapon = (kind, attack, extra = {}) => ({ strike: { kind, colours: STRIKE, skin: '2', ...extra }, anims: { attack } });
part('weapon-sword', 'Arming sword', 'weapon', { weapon: at(17, 3, ['..K..', '.KVK.', '.KNK.', '.KMK.', '.KMK.', '.KMK.', '.KMK.', '.KMK.', '.KMK.', '.KMK.', '.KMK.', '.KmK.', 'KGGGK', '.KlK.', '.KlK.', '.KGK.', '..K..']) }, weapon('sword', 'swing'));
part('weapon-spear', 'Spear', 'weapon', { weapon: at(17, -6, ['..K..', '.KVK.', '.KNK.', 'KMMmK', '.KMK.', '.KLK.', ...Array(29).fill('.KLK.'), '..K..']) }, weapon('spear', 'jab'));
part('weapon-banner', 'Spear with pennant', 'weapon', { weapon: at(13, -6, ['......K..', '.....KVK.', '.....KNK.', '.KKKKMMmK', 'KAAAAKMK.', '.KAQAKLK.', '..KAAKLK.', '...KKKLK.', ...Array(27).fill('.....KLK.'), '......K..']) }, weapon('spear', 'jab', { pennant: true }));
part('weapon-axe', 'Bearded axe', 'weapon', { weapon: at(17, 4, ['..KKKK.', '.KMNNVK', '.KlKMMK', '.KlKmMK', '.KlKKmK', '.KlK.KK', '.KlK...', '.KlK...', '.KlK...', '.KlK...', '.KlK...', '.KlK...', '.KlK...', '.KlK...', '.KDK...', '..K....']) }, weapon('axe', 'swing'));
part('weapon-mace', 'Flanged mace', 'weapon', { weapon: at(17, 5, ['..K..', '.KNK.', 'KNMMK', 'KMmMK', 'KMMmK', '.KmK.', '..K..', '.KlK.', '.KlK.', '.KlK.', '.KlK.', '.KlK.', '.KlK.', '.KDK.', '..K..']) }, weapon('mace', 'swing'));

// ---------- More parts (the plan's full counts for a humanoid template) ----------

// Heads: greybeard, stubble, braided beard, snarl
part('head-grey', 'Greybeard', 'head', { body: head((r) => set(r, [[13, 4, 'N'], [14, 4, 'N'], [15, 4, 'N'], [11, 6, 'N'], [17, 6, 'N'], [12, 7, 'N'], [13, 7, 'N'], [14, 7, 'N'], [15, 7, 'N'], [16, 7, 'N'], [11, 8, 'K'], [12, 8, 'N'], [13, 8, 'N'], [14, 8, 'N'], [15, 8, 'm'], [16, 8, 'K'], [12, 9, 'K'], [13, 9, 'N'], [14, 9, 'm'], [15, 9, 'K']])) });
part('head-stubble', 'Stubble', 'head', { body: head((r) => set(r, [[12, 7, 'f'], [14, 7, 'f'], [16, 7, 'f'], [13, 8, 'f'], [15, 8, 'f']])) });
part('head-braid', 'Braided beard', 'head', { body: at(8, 2, [...set(HEAD.map((r) => [...r]), [[12, 7, 'H'], [13, 7, 'H'], [14, 7, 'H'], [15, 7, 'H'], [16, 7, 'H'], [17, 6, 'H'], [12, 8, 'H'], [13, 8, 'H'], [14, 8, 'H'], [15, 8, 'K']]).map((r) => r.join('')), '.....KHK...', '.....KhK...', '.....KGK...', '......K....']) });
part('head-snarl', 'Snarling', 'head', { body: head((r) => set(r, [[13, 4, 'K'], [14, 4, 'K'], [15, 4, 'f'], [15, 7, 'K'], [16, 7, 'W'], [17, 7, 'K'], [16, 8, 'K']])) });

// Hair: braids, tonsure, curly mop
part('hair-braids', 'Braids', 'hair', { body: at(7, 1, ['....KKKKK...', '...KHHHHHK..', '..KHHHIHHHK.', '..KHhHH.....', '.KHKHh......', '.KhKh.......', '.KHK........', '.KhK........', '.KHK........', '.KGK........', '..K.........']) });
part('hair-tonsure', 'Tonsure', 'hair', { body: at(8, 2, ['...KFFFK...', '..KHFFFHK..', '.KHHFFFHHK.', '.KHh.......', '.KHh.......']) });
part('hair-curly', 'Curly mop', 'hair', { body: at(7, 0, ['...K.K.K....', '..KHKHKHK...', '.KHHHHHHHK..', 'KHHIHHIHHHK.', 'KHHHHHH.....', 'KHhHh.......', '.KHKh.......', '..K.........']) });

// Helmets: sallet, barbute, bascinet with mail, wide-brimmed hat, padded arming cap
part('helm-sallet', 'Sallet', 'helmet', { body: at(5, 0, ['......KKKKK....', '.....KNNMMMK...', '....KNMMMMMmK..', '..KKMMMMMMMMmK.', '.KmmMMMKKKKKKK.', 'KmmmKMMMMMMMmK.', '.KKK.KKKKKKKK..']) });
part('helm-barbute', 'Barbute', 'helmet', { body: at(8, 1, ['..KKKKKK...', '.KNMMMMMK..', 'KNMMMMMMmK.', 'KMMMMMK..K.', 'KMMMMMK....', 'KMMMMMMK.KK', 'KmMMMMMK.K.', 'KmmMMMMK.K.', '.KmmmmmmKK.', '..KKKKKKK..']) });
part('helm-bascinet', 'Bascinet and aventail', 'helmet', { body: at(7, -2, ['.....K......', '....KNK.....', '...KNMMK....', '..KNMMMmK...', '..KMMMMMmK..', '.KKKKKKKKKK.', '.KZZK.......', '.KZZK.......', '.KZZK.......', '.KZZK.......', '.KZZZK......', '.KZZZZKKKK..', '..KKKKK.....']) });
part('helm-wide', 'Wide-brimmed hat', 'helmet', { body: at(5, -2, ['......KKKKK....', '.....KJLLLLK...', '.....KLLLLlK...', '....KGGGGGGGK..', '.KKKLLLLLLLLLKK', 'KJLLLLLLLLLLLlK', '.KKKKKKKKKKKKK.']) });
part('helm-arming', 'Padded arming cap', 'helmet', { body: at(8, 1, ['...KKKKK...', '..KRCCCCK..', '.KRCcCcCCK.', '.KCcKKKKKK.', '.KCcK......', '.KCcK......', '.KccK......', '..KK.......']) });

// Bodies: scale coat, quartered doublet
part('body-scale', 'Scale coat', 'torso', { body: (() => { const b = torso({ T: 'M', t: 'm', S: 'L', s: 'l', B: 'D', b: 'G', k: 'M' }); b.rows = b.rows.map((r, y) => [...r].map((ch, x) => (ch === '?' && (x + (y % 2)) % 2 === 0 && y % 2 === 1 ? '=' : ch)).join('')); return b; })() });
part('body-doublet', 'Quartered doublet', 'torso', { body: (() => { const b = torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'L', b: 'G', k: 'C' }); b.rows = b.rows.map((r, y) => [...r].map((ch, x) => ((ch === '7' || ch === '6') && x >= 13 && y < 10 ? '%' : (ch === '%' && x >= 13 && y > 10 ? '7' : ch))).join('')); return b; })() });

// Legs: tall riding boots
part('legs-boots', 'Tall boots', 'legs', { legs: legs({ l: 'c', L: 'C', d: 'l', D: 'L' }, Object.fromEntries(['stand', 'a', 'b'].map((k) => [k, (r) => r.map((row, y) => (y >= 2 ? row.replace(/%/g, 'b').replace(/\$/g, 'a') : row))]))) });

// Capes and packs: bedroll, fur mantle
part('back-bedroll', 'Bedroll', 'back', { back: at(3, 9, ['.KKKKKKKK..', 'KCRCCCCCcK.', 'KCcCCCCCcK.', '.KKLKKKLKK.', '...KlK.....', '...KlK.....', '...KlK.....']) });
part('back-fur', 'Fur mantle', 'back', { back: at(4, 10, ['..K.K.K.K.K.', '.KJKJKJKJKJK', 'KJJJJJJJJJLK', 'KJLJJJLJJJLK', 'KJJJLJJJJLK.', '.KLJJJJJLK..', '.KLK.KLK.K..', '..K...K.....']) });

// Shields: targe, chevron heater, oval
part('shield-targe', 'Studded targe', 'shield', { shield: at(1, 12, ['...KKKK...', '..KLLLLK..', '.KLGLLGLK.', 'KLLLLLLLlK', 'KGLLMMLLGK', 'KLLLMmLLlK', 'KLLLLLLLlK', '.KGLLLGlK.', '..KllllK..', '...KKKK...']) });
part('shield-chevron', 'Chevron heater', 'shield', { shield: at(1, 12, ['KKKKKKKKK', 'KAAAAAAaK', 'KCAAAAACK', 'KACAAACaK', 'KAACACAaK', 'KAAACAAaK', '.KAAAAaK.', '.KAAAAaK.', '..KAAaK..', '...KaK...', '....K....']) });
part('shield-oval', 'Oval shield', 'shield', { shield: at(2, 10, ['..KKKK..', '.KCCCCK.', 'KCCAACcK', 'KCAAAAcK', 'KCAAAAcK', 'KCAMNAcK', 'KCAmMAcK', 'KCAAAAcK', 'KCAAAAcK', 'KCCAACcK', '.KCCCcK.', '..KKKK..']) });

// Extras (the tail layer: they sway as the soldier moves)
part('extra-scarf', 'Trailing scarf', 'tail', { tail: at(5, 10, ['..KKK', '.KAAK', 'KAQK.', 'KAaK.', 'KAK..', 'KaK..', '.K...']) });
part('extra-plume', 'Long plume', 'tail', { tail: at(4, -1, ['...KKK', '..KAQK', '.KAAK.', 'KAaK..', 'KaK...', '.K....']) });
part('extra-sash', 'Hanging sash', 'tail', { tail: at(7, 19, ['KKK', 'KCK', 'KCK', 'KcK', 'KCK', '.K.']) });
part('extra-foxtail', 'Fox-tail trophy', 'tail', { tail: at(6, 19, ['.KK', 'KJK', 'KJK', 'KJK', 'KdK', '.K.'].map((r) => r.replace('d', 'P'))) });

// Weapons: long blades, polearms, hammers and the ranged kit
const shaft = (n, ch = 'l') => Array(n).fill(`.K${ch}K.`);
part('weapon-longsword', 'Longsword', 'weapon', { weapon: at(17, -1, ['..K..', '.KVK.', '.KNK.', ...Array(12).fill('.KMK.'), '.KmK.', 'KGGGK', '.KlK.', '.KlK.', '.KlK.', '.KGK.', '..K..']) }, weapon('sword', 'swing'));
part('weapon-falchion', 'Falchion', 'weapon', { weapon: at(17, 4, ['.KK..', 'KVNK.', 'KMNMK', 'KMMMK', '.KMMK', '.KMMK', '.KMK.', '.KMK.', '.KMK.', '.KmK.', 'KGGGK', '.KlK.', '.KlK.', '.KGK.', '..K..']) }, weapon('sword', 'swing'));
part('weapon-pike', 'Pike', 'weapon', { weapon: at(17, -10, ['..K..', '.KVK.', '.KNK.', '.KMK.', '.KLK.', ...shaft(34, 'L'), '..K..']) }, weapon('spear', 'jab', { reach: 10 }));
part('weapon-halberd', 'Halberd', 'weapon', { weapon: at(16, -7, ['...K...', '..KVK..', '..KNK..', 'KKKMKKK', 'KmKMNVK', '.KKMMMK', '..KMMK.', '..KLKK.', ...Array(29).fill('..KLK..'), '...K...']) }, weapon('axe', 'swing', { reach: 9 }));
part('weapon-bill', 'Bill', 'weapon', { weapon: at(16, -5, ['..KK...', '.KVMK..', '.KNKMK.', '.KMKKMK', '.KMK.KK', '.KMMK..', '..KLK..', ...Array(27).fill('..KLK..'), '...K...']) }, weapon('axe', 'swing', { reach: 9 }));
part('weapon-hammer', 'War hammer', 'weapon', { weapon: at(15, 4, ['..KKKKKK.', '.KmMNMMVK', '..KKMKKK.', '...KMK...', '...KlK...', ...Array(9).fill('...KlK...'), '...KDK...', '....K....']) }, weapon('hammer', 'swing'));
part('weapon-star', 'Morning star', 'weapon', { weapon: at(16, 3, ['...K...', '.K.K.K.', '..KNK..', 'KKNMMKK', '..KMm..', '.K.K.K.', '...K...', '..KlK..', ...Array(7).fill('..KlK..'), '..KDK..', '...K...']) }, weapon('mace', 'swing'));
// A bow standing in the hand: the stave bows forward, the string straight behind it.
function bowArt(top, bottom) {
  const rows = [];
  const n = bottom - top; const mid = n / 2;
  for (let i = 0; i <= n; i++) {
    const bulge = Math.round(2 - (2 * ((i - mid) / mid) ** 2));
    const row = Array(7).fill('.');
    row[1] = i === 0 || i === n ? '.' : 'V';
    row[2 + bulge] = i === 0 || i === n ? 'K' : 'L';
    row[3 + bulge] = 'K'; if (bulge > 0 || i === 0 || i === n) row[1 + bulge] = row[1 + bulge] === 'V' ? 'V' : 'K';
    rows.push(row.join(''));
  }
  return rows;
}
part('weapon-longbow', 'Longbow', 'weapon', { weapon: at(17, 2, bowArt(0, 26)) }, weapon('bow', 'shoot'));
part('weapon-shortbow', 'Hunting bow', 'weapon', { weapon: at(17, 8, bowArt(0, 16)) }, weapon('bow', 'shoot'));
part('weapon-crossbow', 'Crossbow', 'weapon', { weapon: at(13, 11, ['..........K.', '.........KMK', '.........KMK', '.KKKKKKKKKmK', 'KLLLLLlLlKMK', '.KKKKKKKKKmK', '.........KMK', '.........KMK', '..........K.']) }, weapon('crossbow', 'crossbow'));
part('weapon-javelins', 'Javelins', 'weapon', { weapon: at(17, 1, ['..K.K..', '.KVKVK.', '.KMKMK.', '.KLKLK.', ...Array(18).fill('.KLKLK.'), '..K.K..']) }, weapon('javelin', 'throw'));

// The mail bodies used a placeholder region Z: fill it with a checker of metal steps.
for (const id of ['body-tabard', 'body-mail', 'body-surcoat', 'helm-bascinet']) {
  const L = parts[id].layers.body;
  L.rows = L.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join(''));
}

// ---------- Ready-made soldiers ----------
const common = { lid: '1', ear: { maxRow: -1, minX: 99 }, anims: { idle: 'idle', walk: 'walk', attack: 'swing', hurt: 'hurt' }, strike: { kind: 'sword', hand: [19, 16], skin: '2', pennant: false, colours: STRIKE } };
const units = {
  militia: { name: 'Militia spearman', parts: ['shadow', 'legs-wraps', 'body-tunic', 'head-young', 'hair-short', 'helm-hood', 'weapon-spear'] },
  serjeant: { name: 'Serjeant', parts: ['shadow', 'back-pack', 'legs-hose', 'body-gambeson', 'head-moustache', 'hair-short', 'helm-kettle', 'shield-round', 'weapon-banner'] },
  manAtArms: { name: 'Man-at-arms', parts: ['shadow', 'legs-mail', 'body-tabard', 'head-beard', 'helm-nasal', 'shield-heater', 'weapon-sword'] },
  knight: { name: 'Knight', parts: ['shadow', 'back-cape', 'legs-greaves', 'body-surcoat', 'head-plain', 'helm-great', 'shield-kite', 'weapon-sword'] },
  axeman: { name: 'Axeman', parts: ['shadow', 'back-cloak', 'legs-striped', 'body-jerkin', 'head-scar', 'hair-wild', 'shield-round', 'weapon-axe'] },
  captain: { name: 'Captain', parts: ['shadow', 'back-cloak', 'legs-hose', 'body-brigandine', 'head-patch', 'hair-tail', 'helm-cap', 'shield-buckler', 'weapon-mace'] },
  longbowman: { name: 'Longbowman', parts: ['shadow', 'back-quiver', 'legs-wraps', 'body-jerkin', 'head-stubble', 'hair-short', 'helm-arming', 'weapon-longbow'] },
  crossbowman: { name: 'Crossbowman', parts: ['shadow', 'back-pack', 'legs-hose', 'body-gambeson', 'head-plain', 'helm-sallet', 'shield-pavise', 'weapon-crossbow'] },
  pikeman: { name: 'Pikeman', parts: ['shadow', 'legs-striped', 'body-plate', 'head-moustache', 'helm-kettle', 'weapon-pike'] },
  halberdier: { name: 'Halberdier', parts: ['shadow', 'extra-sash', 'legs-hose', 'body-doublet', 'head-braid', 'helm-barbute', 'weapon-halberd'] },
  billman: { name: 'Billman', parts: ['shadow', 'back-bedroll', 'legs-wraps', 'body-gambeson', 'head-grey', 'helm-kettle', 'weapon-bill'] },
  javelineer: { name: 'Javelineer', parts: ['shadow', 'extra-scarf', 'legs-wraps', 'body-tunic', 'head-snarl', 'hair-curly', 'shield-targe', 'weapon-javelins'] },
  lord: { name: 'Lord', parts: ['shadow', 'back-fur', 'legs-boots', 'body-scale', 'head-beard', 'hair-long', 'helm-circlet', 'shield-chevron', 'weapon-longsword'] },
  levy: { name: 'Peasant levy', parts: ['shadow', 'legs-wraps', 'body-tunic', 'head-stubble', 'hair-tonsure', 'helm-wide', 'weapon-star'] },
  huntsman: { name: 'Huntsman', parts: ['shadow', 'extra-foxtail', 'back-quiver', 'legs-boots', 'body-jerkin', 'head-young', 'hair-braids', 'helm-hood', 'weapon-shortbow'] },
  sergeantAtArms: { name: 'Sergeant-at-arms', parts: ['shadow', 'extra-plume', 'legs-greaves', 'body-mail', 'head-scar', 'helm-bascinet', 'shield-oval', 'weapon-hammer'] },
};
for (const u of Object.values(units)) u.settings = common;

// ---------- Palette: ink, effects and the six role ramps (red faction to start) ----------
const palettes = JSON.parse(await readFile(join(repo, 'forge/presets/palettes.json'), 'utf8'));
const p = { palette: { K: '#2a2018', s: 'rgba(20,14,8,0.28)', W: '#f4f6f8', w: 'rgba(255,255,255,0.65)', q: 'rgba(255,244,200,0.9)', y: '#ffe680' } };
setRoles(p, palettes.roles, palettes.factions.find((f) => f.id === 'red').roles);

const pack = {
  format: 'sprite-forge-pack/1',
  id: 'medieval',
  title: 'Medieval',
  template: 'human-infantry',
  text: 'Foot soldiers to build from parts: faces, hair, helmets, armour, legs, capes, shields and weapons, all in palette roles so any faction palette recolours them.',
  licence: 'Original art by the owner of Atlas, MIT',
  credits: 'Drawn for the Sprite Forge (accipiter117/Atlas)',
  palette: p.palette,
  roles: p.roles,
  flat: 'KsWwyq', keep: 'swq', open: 'Ks', outline: 'K', shading: true,
  build: { order: ['head', 'hair', 'helmet', 'torso', 'legs', 'back', 'tail', 'shield', 'weapon'], names: { torso: 'Body or armour', weapon: 'Weapon', tail: 'Extra' }, required: ['head', 'torso', 'legs', 'weapon'], settings: common },
  parts,
  units,
};
await writeFile(join(repo, 'forge/presets/packs/medieval.json'), `${stringifyProject(pack)}\n`);
console.log(`medieval: ${Object.keys(parts).length} parts, ${Object.keys(units).length} soldiers`);
