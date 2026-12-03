// Builds four faction packs for a Witcher-themed war, each a ready-made army of three on the
// medieval parts library (they extend forge/presets/packs/medieval.json) plus parts of their
// own. All art is original: faction colours and simple heraldry, and three original witcher
// characters (not likenesses of anyone from the books or games).
// Run after forge-medieval.mjs: node tools/gen/forge-witcher.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setRoles } from '../../forge/core/presets.js';
import { stringifyProject } from '../../forge/core/project.js';
import { MAP, at, torso, head, set, HEAD } from './forge-art.mjs';

// White hair (the witcher mutation leaves it colourless): its own two letters, so the
// leather browns of the faction stay brown. w is the hair, v its shade.
Object.assign(MAP, { w: 'U', v: 'u' });
const WHITE = { U: '#e6e3dc', u: '#a9a6a0' };

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
const medieval = await json('forge/presets/packs/medieval.json');
const palettes = await json('forge/presets/palettes.json');

const newParts = {};
const part = (id, name, slot, layers, settings) => { newParts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const STRIKE = { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' };
const weapon = (kind, attack, extra = {}) => ({ strike: { kind, colours: STRIKE, skin: '2', ...extra }, anims: { attack } });
const CAT_EYES = { eye: 'y', lid: '1' }; // witcher eyes: yellow, like a cat's

// ---------- Heads ----------
// Elves: a long pointed ear swept back and up, finer jaw.
const ELF = [
  '.K.........',
  'KFK.KKKKK..',
  '.KFKFFFFFK.',
  '..KFFFFFFFK',
  '..KfFFFEFFK',
  '..KfFFFFFFFK',
  '..KffFFFFFK',
  '...KfFFFFK.',
  '....KKKKK..',
];
part('head-elf', 'Elf', 'head', { body: at(7, 1, ELF) });
part('head-elf-woman', 'Elf woman', 'head', { body: at(7, 1, ELF.map((r, y) => (y === 3 ? '..KFFFFKKFK' : y === 6 ? '..KffFFFPFK' : r))) });
// Witchers: original faces with yellow cat eyes.
part('head-witcher-veteran', 'Witcher: veteran', 'head', { body: head((r) => set(r, [[13, 4, 'K'], [14, 4, 'K'], [15, 4, 'K'], [16, 5, 'f'], [16, 6, 'f'], [11, 6, 'H'], [12, 7, 'H'], [13, 7, 'H'], [14, 7, 'H'], [15, 7, 'H'], [16, 7, 'H'], [17, 6, 'H'], [11, 8, 'K'], [12, 8, 'H'], [13, 8, 'H'], [14, 8, 'H'], [15, 8, 'H'], [16, 8, 'K'], [13, 9, 'h'], [14, 9, 'h']])) }, CAT_EYES);
part('head-witcher-young', 'Witcher: young woman', 'head', { body: head((r) => set(r, [[14, 4, 'K'], [15, 4, 'K'], [16, 6, 'P'], [15, 7, 'f'], [12, 8, 'f'], [11, 7, 'f']])) }, CAT_EYES);
part('head-witcher-elder', 'Witcher: elder', 'head', { body: at(8, 2, [...set(HEAD.map((r) => [...r]), [[13, 4, 'N'], [14, 4, 'N'], [15, 4, 'N'], [10, 4, 'f'], [11, 6, 'N'], [17, 6, 'N'], [12, 7, 'N'], [13, 7, 'N'], [14, 7, 'N'], [15, 7, 'N'], [16, 7, 'N'], [12, 8, 'N'], [13, 8, 'N'], [14, 8, 'm'], [15, 8, 'N'], [16, 8, 'K']]).map((r) => r.join('')), '....KNKNK..', '....KNKmK..', '.....K.K...']) }, CAT_EYES);

// ---------- Hair and headgear ----------
part('hair-long-braid', 'One long braid', 'hair', { body: at(7, 1, ['....KKKKK...', '...KHHHHHK..', '..KHHHIHHHK.', '.KHHhHH.....', '.KHhK.......', 'KHhK........', 'KHK.........', 'KhK.........', 'KHK.........', 'KhK.........', 'KHK.........', '.K..........']) });
part('hair-long-braid-white', 'One long braid, white', 'hair', { body: at(7, 1, ['....KKKKK...', '...KwwwwwK..', '..KwwwwwwwK.', '.Kwwvww.....', '.KwvK.......', 'KwvK........', 'KwK.........', 'KvK.........', 'KwK.........', 'KvK.........', 'KwK.........', '.K..........']) });
part('helm-headband', 'Leaf headband (elf ears)', 'helmet', { body: at(7, 1, ['K.........', 'FK..KKKKK.', 'KFKKGYGGGK', '.KFFK.....', '..KK......']) });
part('helm-sunhelm', 'Sun-crested helm', 'helmet', { body: at(7, -1, ['.....KKK....', '....KGYGK...', '...KKGGGKK..', '..KAAAAAAAK.', '.KAQAAAAAAaK', '.KAAAAAAAAaK', '.KAKKKKKKKKK', '.KAAAAAKAAaK', '.KaAAAAKAaaK', '.KaaaaaaaaaK', '..KKKKKKKKK.']) });

// ---------- Bodies ----------
// Redania: red tabard, a white eagle on the chest, silver trim; mail sleeves.
part('body-redania', 'Eagle tabard', 'torso', { body: (() => {
  const b = torso({ T: 'A', t: 'a', S: 'Z', s: 'Z', B: 'L', b: 'G', k: 'A' }, [
    [11, 11, 'G'], [12, 11, 'G'], [13, 11, 'G'], [14, 11, 'G'],
    [11, 13, 'C'], [14, 13, 'C'], [11, 14, 'C'], [12, 14, 'C'], [13, 14, 'C'], [14, 14, 'C'], [12, 15, 'C'], [13, 15, 'C'], [12, 16, 'C'], [11, 17, 'C'], [13, 17, 'C'],
    [9, 23, 'G'], [10, 23, 'G'], [11, 23, 'G'], [12, 23, 'G'], [13, 23, 'G'], [14, 23, 'G'], [15, 23, 'G'],
  ]);
  b.rows = b.rows.map((r, y) => [...r].map((ch, x) => (ch === 'Z' ? ((x + y) % 2 ? '=' : '?') : ch)).join(''));
  return b;
})() });
// Nilfgaard: black plate, a gold sun on the chest, gold trim.
part('body-sunplate', 'Black plate with sun', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'G', b: 'Y', k: 'a' }, [
  [12, 12, 'G'], [11, 13, 'G'], [12, 13, 'Y'], [13, 13, 'G'], [10, 14, 'G'], [12, 14, 'G'], [14, 14, 'G'], [11, 15, 'G'], [12, 15, 'Y'], [13, 15, 'G'], [12, 16, 'G'],
  [10, 11, 'G'], [15, 11, 'G'], [8, 21, 'G'], [9, 22, 'G'], [15, 22, 'G'], [10, 18, 'Q'],
]) });
// Scoia'tael: green jerkin with yellow trim and a leaf, leather sleeves.
part('body-elf', 'Forest jerkin', 'torso', { body: torso({ T: 'A', t: 'a', S: 'L', s: 'l', B: 'L', b: 'G', k: 'A' }, [
  [10, 11, 'G'], [11, 12, 'G'], [12, 13, 'G'], [13, 13, 'G'], [13, 14, 'Y'], [14, 15, 'G'], [12, 16, 'G'],
  [8, 23, 'G'], [10, 23, 'G'], [12, 23, 'G'], [14, 23, 'G'], [9, 22, 'a'], [13, 22, 'a'],
]) });
// Witchers: black leather jacket, a brown baldric across the chest for the back sword, a silver medallion.
const baldric = [[15, 11, 'L'], [14, 12, 'L'], [13, 13, 'L'], [12, 14, 'L'], [11, 15, 'L'], [10, 16, 'L'], [10, 17, 'l'], [13, 13, 'G'], [12, 12, 'Y'], [12, 13, 'K']];
part('body-witcher', 'Witcher jacket', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'C', b: 'G', k: 'C' }, [...baldric, [11, 18, 'G'], [13, 18, 'G'], [14, 16, 'G']]) });
part('body-witcher-light', 'Witcher jerkin, laced', 'torso', { body: torso({ T: 'A', t: 'a', S: 'C', s: 'c', B: 'C', b: 'G', k: 'A' }, [...baldric, [13, 15, 'K'], [14, 16, 'C'], [13, 17, 'K'], [14, 18, 'C']]) });
part('body-witcher-quilted', 'Witcher quilted coat', 'torso', { body: torso({ T: 'C', t: 'c', S: 'A', s: 'a', B: 'A', b: 'G', k: 'C' }, [...baldric, [11, 18, 'c'], [13, 18, 'c'], [14, 17, 'c'], [9, 22, 'c'], [11, 22, 'c'], [13, 22, 'c']]) });

// ---------- Shields ----------
part('shield-redania', 'Eagle heater', 'shield', { shield: at(1, 12, ['KKKKKKKKK', 'KGAAAAAGK', 'KACAAACaK', 'KACCCCCaK', 'KAACCCAaK', 'KAAACAAaK', '.KACACaK.', '.KAAAAaK.', '..KAAaK..', '...KaK...', '....K....']) });
part('shield-sun', 'Sun heater', 'shield', { shield: at(1, 12, ['KKKKKKKKK', 'KGGGGGGGK', 'KGAAGAAGK', 'KGAGYGAGK', 'KGGYYYGGK', 'KGAGYGAGK', '.KGAGAGK.', '.KGAAAGK.', '..KGAGK..', '...KGK...', '....K....']) });

// ---------- Back sword (witchers carry a second blade) and extras ----------
part('back-sword', 'Sword on the back', 'back', { back: at(3, 1, ['..KKK..', '..KGK..', '..KlK..', '..KLK..', '..KlK..', '..KLK..', 'KKKKKKK', 'KGGGGGK', 'KKKCKKK', '..KCK..', '..KcK..', '..KCK..', '..KcK..', '..KCK..', '..KcK..', '..KCK..', '..KcK..', '..KCK..', '...K...']) });
part('extra-squirrel', 'Squirrel-tail trophy', 'tail', { tail: at(5, 9, ['.KK.', 'KJJK', 'KJLK', 'KJLK', '.KJK', '.KLK', '..K.']) });

// ---------- Weapons ----------
part('weapon-elven', 'Elven sabre', 'weapon', { weapon: at(17, 2, ['...K.', '..KVK', '..KNK', '.KMK.', '.KMK.', '.KMK.', 'KMK..', 'KMK..', 'KMK..', 'KMK..', 'KmK..', 'KmK..', 'KGGK.', '.KlK.', '.KlK.', '.KGK.', '..K..']) }, weapon('sword', 'swing'));
part('weapon-witcher', 'Witcher sword', 'weapon', { weapon: at(17, 0, ['..K..', '.KVK.', '.KNK.', ...Array(11).fill('.KMK.'), '.KmK.', 'KGGGK', '.KlK.', '.KLK.', '.KlK.', '.KGK.', '..K..']) }, weapon('sword', 'swing'));

// ---------- The armies ----------
const common = medieval.build.settings;
const army = (u) => Object.fromEntries(Object.entries(u).map(([id, x]) => [id, { ...x, settings: common }]));
const FACTIONS = [
  {
    id: 'witcher-redania', title: 'Redania', text: 'The Redanian army in red with silver trim: eagle-tabard infantry, a crossbowman and a knight.',
    roles: { clothA: '#a8231c', clothB: '#ece6da', metal: '#a6acb6', leather: '#6b4a2e', accent: '#d2d6de' },
    units: army({
      infantry: { name: 'Redanian infantry', parts: ['shadow', 'legs-hose', 'body-redania', 'head-moustache', 'hair-short', 'helm-nasal', 'shield-redania', 'weapon-sword'] },
      crossbowman: { name: 'Redanian crossbowman', parts: ['shadow', 'back-pack', 'legs-hose', 'body-redania', 'head-stubble', 'helm-kettle', 'shield-pavise', 'weapon-crossbow'] },
      knight: { name: 'Redanian knight', parts: ['shadow', 'back-cape', 'extra-plume', 'legs-greaves', 'body-surcoat', 'head-plain', 'helm-great', 'shield-redania', 'weapon-longsword'] },
    }),
  },
  {
    id: 'witcher-nilfgaard', title: 'Nilfgaard', text: 'The Nilfgaardian army in black with gold trim: heavy infantry under the sun, an archer and an officer.',
    roles: { clothA: '#2a2930', clothB: '#4a4652', metal: '#6c707a', leather: '#4a3424', accent: '#d9a830' },
    units: army({
      heavy: { name: 'Nilfgaardian heavy infantry', parts: ['shadow', 'legs-greaves', 'body-sunplate', 'head-plain', 'helm-sunhelm', 'shield-sun', 'weapon-sword'] },
      archer: { name: 'Nilfgaardian archer', parts: ['shadow', 'back-quiver', 'legs-boots', 'body-doublet', 'head-stubble', 'hair-short', 'helm-sallet', 'weapon-longbow'] },
      officer: { name: 'Nilfgaardian officer', parts: ['shadow', 'back-cloak', 'extra-plume', 'legs-boots', 'body-sunplate', 'head-scar', 'helm-sunhelm', 'weapon-longsword'] },
    }),
  },
  {
    id: 'witcher-scoiatael', title: "Scoia'tael", text: "Elven guerrillas in green with yellow trim: an archer, a skirmisher and a swordfighter.",
    roles: { clothA: '#3d6b2c', clothB: '#8f7c4e', metal: '#a0a296', leather: '#5e4226', accent: '#e2c444' },
    skin: '#e6b890',
    units: army({
      archer: { name: "Scoia'tael archer", parts: ['shadow', 'back-quiver', 'extra-squirrel', 'legs-boots', 'body-elf', 'head-elf', 'hair-long', 'helm-headband', 'weapon-longbow'] },
      skirmisher: { name: "Scoia'tael skirmisher", parts: ['shadow', 'extra-scarf', 'legs-wraps', 'body-elf', 'head-elf-woman', 'hair-braids', 'helm-hood', 'shield-buckler', 'weapon-elven'] },
      swordfighter: { name: "Scoia'tael swordfighter", parts: ['shadow', 'back-cloak', 'extra-squirrel', 'legs-boots', 'body-elf', 'head-elf', 'hair-tail', 'helm-headband', 'weapon-elven'] },
    }),
  },
  {
    id: 'witcher-witchers', title: 'Witchers', text: 'Three original witchers in black and brown, each with a sword in hand and a second on the back: a veteran, a young swordswoman and an elder master.',
    roles: { clothA: '#2b2723', clothB: '#6e4b2e', metal: '#aeb2ba', leather: '#4e3520', accent: '#c9ccd2' },
    units: army({
      veteran: { name: 'Aldric, veteran witcher', parts: ['shadow', 'back-sword', 'legs-boots', 'body-witcher', 'head-witcher-veteran', 'hair-short', 'weapon-witcher'] },
      young: { name: 'Mira, young witcher', parts: ['shadow', 'back-sword', 'extra-scarf', 'legs-boots', 'body-witcher-light', 'head-witcher-young', 'hair-long-braid-white', 'weapon-witcher'] },
      elder: { name: 'Hollis, elder witcher', parts: ['shadow', 'back-sword', 'legs-boots', 'body-witcher-quilted', 'head-witcher-elder', 'weapon-witcher'] },
    }),
  },
];

const index = await json('forge/presets/index.json');
for (const f of FACTIONS) {
  const p = { palette: { ...medieval.palette, ...WHITE }, roles: JSON.parse(JSON.stringify(medieval.roles)) };
  setRoles(p, palettes.roles, { ...f.roles, ...(f.skin ? { skin: f.skin } : {}) });
  const pack = {
    format: 'sprite-forge-pack/1', id: f.id, title: f.title, template: 'human-infantry', extends: 'medieval', text: f.text,
    licence: 'Original art by the owner of Atlas, MIT', credits: 'Drawn for the Sprite Forge (accipiter117/Atlas); faction colours for a Witcher fan setting, original designs',
    palette: p.palette, roles: p.roles,
    parts: newParts, units: f.units,
  };
  await writeFile(join(repo, `forge/presets/packs/${f.id}.json`), `${stringifyProject(pack)}\n`);
  const entry = { id: f.id, title: f.title, file: `packs/${f.id}.json`, template: 'human-infantry', build: true, text: f.text, licence: pack.licence };
  const i = index.packs.findIndex((x) => x.id === f.id);
  if (i >= 0) index.packs[i] = entry; else index.packs.push(entry);
}
await writeFile(join(repo, 'forge/presets/index.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(`witcher: ${Object.keys(newParts).length} new parts, ${FACTIONS.length} armies`);
