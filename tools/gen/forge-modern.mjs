// Builds the Modern infantry parts library (forge/presets/packs/modern.json, extending the
// medieval pack for faces, hair and the body) and fourteen nation packs for the two world wars,
// five soldiers each. Uniforms, helmets and weapons follow the real historical shapes, drawn as
// original pixel art. No swastikas, SS runes or other extremist insignia: German troops wear
// plain field grey. Run after forge-medieval.mjs: node tools/gen/forge-modern.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setRoles } from '../../forge/core/presets.js';
import { stringifyProject } from '../../forge/core/project.js';
import { MAP, at, torso, LEGS, recolour, TORSO_V } from './forge-art.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
const medieval = await json('forge/presets/packs/medieval.json');
const palettes = await json('forge/presets/palettes.json');

// Guns keep their own colours whatever the nation: gunmetal and walnut. Smoke and flame too.
Object.assign(MAP, { X: 'U', x: 'u', T: 'J', t: 'j' });
const EXTRA = { U: '#4d5155', u: '#33363a', J: '#7a5232', j: '#56381f', S: 'rgba(196,194,184,0.8)', O: '#ff8a2a' };
const STRIKE = { blade: 'U', edge: 'W', guard: 'u', grip: 'u', shaft: 'J', tip: 'U', point: 'W', pennant: '7', smoke: 'S', flame: 'O', flame2: 'q', tube: '=' };

const parts = {};
const part = (id, name, slot, layers, settings) => { parts[id] = { name, slot, layers, ...(settings ? { settings } : {}) }; };
const arm = (kind, attack, gun = {}, extra = {}) => ({ strike: { kind, colours: STRIKE, skin: '2', gun, ...extra }, anims: { attack, ...(extra.anims || {}) } });

// ---------- Helmets and caps (helmets in the metal role, so each army paints its own) ----------
part('helm-brodie', 'Brodie helmet', 'helmet', { body: at(5, -1, ['......KKKK......', '.....KNNMMK.....', '....KMMMMMmK....', '.KKKKKKKKKKKKKK.', 'KmMMMMMMMMMMMMmK', '.KKKKKKKKKKKKKK.']) });
part('helm-adrian', 'Adrian helmet', 'helmet', { body: at(7, -2, ['.....K.....', '....KNK....', '...KMNMK...', '..KNMMMMK..', '.KMMMMMMmK.', 'KMMMMMMMMmK', 'KmKKKKKKKmK', '.K......KKK']) });
part('helm-stahlhelm', 'Stahlhelm', 'helmet', { body: at(7, -1, ['....KKKKK...', '...KNNMMMK..', '..KNMMMMMmK.', '.KMMMMMMMMmK', 'KMMMMMMMMMMK', 'KMmKKKKKKKKK', 'KmmK........', 'KKK.........']) });
part('helm-m1', 'Round helmet (M1)', 'helmet', { body: at(7, -1, ['...KKKKK...', '..KNNMMMK..', '.KNMMMMMmK.', 'KMMMMMMMMmK', 'KMMMMMMMMmK', 'KKKKKKKKKKKK', 'K.........K']) });
part('helm-ssh40', 'Domed helmet with star', 'helmet', { body: at(7, -2, ['...KKKKK...', '..KNNMMMK..', '.KNMMMMMmK.', 'KMMMMMMGmmK', 'KMMMMMMMMmK', 'KmMMMMMMMmK', 'KKKKKKKKKKK']) });
part('helm-type90', 'Helmet with star (Japanese style)', 'helmet', { body: at(7, -2, ['...KKKKK...', '..KNNMMMK..', '.KNMMMMMmK.', 'KMMMMMGMMmK', 'KMMMMMMMMmK', 'KKKKKKKKKKKK', 'KCK.........', 'KCK.........', '.K..........']) });
part('helm-m33', 'Rounded helmet with peak', 'helmet', { body: at(7, -1, ['...KKKKK....', '..KNNMMMK...', '.KNMMMMMmK..', 'KMMMMMMMMmK.', 'KMMMMMMMMMmK', 'KmKKKKKKKKKK', '.K.......KK.']) });
part('helm-pickelhaube', 'Spiked leather helmet', 'helmet', { body: at(8, -4, ['....K....', '...KNK...', '...KMK...', '..KKMKK..', '.KLLLLLK.', 'KLLLGLLLK', 'KLLGGGLLK', 'KlLLLLLLLK', 'KKKKKKKKKKK', '........KK.']) });
part('cap-peaked', 'Peaked cap', 'helmet', { body: at(8, 0, ['..KKKKKK...', '.KAAAAAAK..', 'KAQAAAAAAK.', 'KGGGGGGGGK.', '.KKKKKKKKKK', '........KKK']) });
part('cap-kepi', 'Kepi', 'helmet', { body: at(9, -3, ['.KKKKK..', '.KCCCCK.', '.KCCCCK.', 'KAAAAAK.', 'KAGAAAK.', 'KAAAAAKK', '.KKKKKKKK']) });
part('cap-side', 'Side cap', 'helmet', { body: at(9, 1, ['..KKKKK..', '.KAAAAAAK', 'KAAAGAAAK', 'KKKKKKKKK']) });
part('cap-soft', 'Soft field cap', 'helmet', { body: at(8, 0, ['..KKKKKK..', '.KAAAAAAK.', 'KAAAAAAAAK', 'KaaaaaaaKKK', '........KK']) });
part('cap-neckflap', 'Field cap with neck flaps', 'helmet', { body: at(8, 0, ['..KKKKKK..', '.KAAAGAAK.', 'KAAAAAAAAK', 'KCaaaaaaKKK', 'KCCK.....KK', 'KCCK.......', 'KCK........', '.K.........']) });

// ---------- Uniforms (cloth A the tunic, cloth B the greatcoat, leather the webbing and boots) ----------
const tunicMarks = [[12, 11, 'G'], [11, 11, 'G'], [10, 13, 'a'], [11, 13, 'a'], [13, 13, 'a'], [14, 13, 'a'], [12, 14, 'Y'], [12, 16, 'Y'], [12, 18, 'Y']];
part('body-tunic', 'Service tunic', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, tunicMarks) });
part('body-webbing', 'Tunic with webbing', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [[12, 11, 'G'], [10, 11, 'L'], [10, 12, 'L'], [10, 13, 'L'], [10, 14, 'L'], [10, 15, 'L'], [10, 16, 'L'], [10, 17, 'L'], [10, 18, 'L'], [10, 19, 'L'], [14, 11, 'L'], [14, 12, 'L'], [14, 13, 'L'], [14, 14, 'L'], [14, 15, 'L'], [14, 16, 'L'], [14, 17, 'L'], [14, 18, 'L'], [14, 19, 'L'], [9, 20, 'l'], [11, 20, 'l'], [13, 20, 'l'], [15, 20, 'l']]) });
part('body-webbing-v', 'Tunic with webbing, tapered', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [[12, 11, 'G'], [11, 12, 'L'], [11, 13, 'L'], [11, 14, 'L'], [11, 15, 'L'], [11, 16, 'L'], [11, 17, 'L'], [11, 18, 'L'], [11, 19, 'L'], [14, 12, 'L'], [14, 13, 'L'], [14, 14, 'L'], [14, 15, 'L'], [14, 16, 'L'], [14, 17, 'L'], [14, 18, 'L'], [14, 19, 'L'], [10, 20, 'l'], [15, 20, 'l']], TORSO_V) });
part('body-officer', 'Officer tunic with cross belt', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [[11, 11, 'G'], [13, 11, 'G'], [14, 11, 'L'], [13, 12, 'L'], [13, 13, 'L'], [12, 14, 'L'], [12, 15, 'L'], [11, 16, 'L'], [11, 17, 'L'], [10, 18, 'L'], [10, 19, 'L'], [12, 13, 'Y'], [13, 15, 'Y'], [13, 17, 'Y'], [10, 13, 'a'], [11, 13, 'a'], [15, 13, 'a']]) });
part('body-blouse', 'Pullover field shirt', 'torso', { body: torso({ T: 'A', t: 'a', S: 'A', s: 'a', B: 'L', b: 'G', k: 'A' }, [[12, 11, 'G'], [13, 12, 'K'], [13, 13, 'Y'], [13, 14, 'K'], [10, 13, 'a'], [14, 15, 'a']]) });
part('body-greatcoat', 'Greatcoat', 'torso', { body: (() => {
  const b = torso({ T: 'C', t: 'c', S: 'C', s: 'c', B: 'L', b: 'G', k: 'C' }, [[12, 11, 'G'], [11, 13, 'Y'], [13, 13, 'Y'], [11, 16, 'Y'], [13, 16, 'Y'], [12, 22, 'c']]);
  b.rows[b.rows.length - 1] = at(5, 0, ['...KCCCCCCCcK...']).rows[0];
  b.rows.push(at(5, 0, ['...KCCCcCCCcK...']).rows[0], at(5, 0, ['..KCCCCcCCCCcK..']).rows[0], at(5, 0, ['..KKKKKKKKKKKK..']).rows[0]);
  return b;
})() });

// ---------- Legs: trousers, puttees, jackboots and canvas gaiters ----------
// Stick legs: each leg a single pixel of cloth inside its outline, set apart at the hips so
// there is open ground between them, with small boots. l back leg, L front leg, d and D boots.
const SLIM = {
  stand: ['....KlK..KLK....', '....KlK..KLK....', '....KlK..KLK....', '....KlK..KLK....', '....KdK..KDK....', '....KddK.KDDK...', '....KKKK.KKKK...'],
  a: ['....KlK..KLK....', '...KlK....KLK...', '...KlK....KLK...', '..KlK......KLK..', '..KdK......KDK..', '.KddK......KDDK.', '.KKKK......KKKK.'],
  b: ['....KLK..KlK....', '...KLK....KlK...', '...KLK....KlK...', '..KLK......KlK..', '..KDK......KdK..', '.KDDK......KddK.', '.KKKK......KKKK.'],
};
function legsBy(bands, template = LEGS) {
  // bands: the letter pair (back, front) for each of the four leg rows, then the boots.
  const out = {};
  for (const [k, rows] of Object.entries(template)) {
    const r = rows.map((row, i) => {
      if (i >= 4) return recolour([row], { d: bands.boot[0], D: bands.boot[1] })[0];
      return recolour([row], { l: bands.leg[i][0], L: bands.leg[i][1] })[0];
    });
    out[k] = at(5, 24, r);
  }
  return out;
}
part('legs-trousers', 'Trousers and ankle boots', 'legs', { legs: legsBy({ leg: [['a', 'A'], ['a', 'A'], ['a', 'A'], ['a', 'A']], boot: ['D', 'l'] }) });
part('legs-puttees', 'Puttees', 'legs', { legs: legsBy({ leg: [['a', 'A'], ['a', 'a'], ['a', 'Q'], ['a', 'a']], boot: ['D', 'l'] }) });
part('legs-puttees-slim', 'Puttees, stick legs', 'legs', { legs: legsBy({ leg: [['a', 'A'], ['a', 'a'], ['a', 'Q'], ['a', 'a']], boot: ['D', 'l'] }, SLIM) });
part('legs-jackboots', 'Jackboots', 'legs', { legs: legsBy({ leg: [['a', 'A'], ['a', 'A'], ['D', 'l'], ['D', 'l']], boot: ['D', 'l'] }) });
part('legs-gaiters', 'Canvas gaiters', 'legs', { legs: legsBy({ leg: [['a', 'A'], ['a', 'A'], ['c', 'C'], ['c', 'C']], boot: ['D', 'l'] }) });

// ---------- Kit on the back ----------
part('back-knapsack', 'Knapsack and rolled blanket', 'back', { back: at(3, 9, ['.KKKKKKK.', 'KCCcCCCcK', '.KKKKKKK.', '.KLLLLLK.', 'KLLLLLLK.', 'KLlLLLLK.', 'KlLLLLLK.', '.KKKKKK..']) });
part('back-rifle', 'Rifle slung on the back', 'back', { back: at(4, 4, ['K.......', 'XK......', 'KXK.....', '.KXK....', '..KTK...', '...KTK..', '....KTK.', '.....KTTK', '......KTK', '.......K']) });
part('back-roll', 'Rolled greatcoat over the shoulder', 'back', { back: at(5, 9, ['...KKKKK..', '..KCCCCcK.', '.KCcKKKCcK', 'KCcK...KCK', 'KCK....KcK', 'KcK.....K.', '.K........']) });
part('back-tanks', 'Flamethrower tanks', 'back', { back: at(2, 10, ['.KKK.KKK.', 'KMNMKMNMK', 'KMMMKMMMK', 'KMMmKMMmK', 'KMMmKMMmK', 'KMMmKMMmK', 'KmmmKmmmK', '.KKK.KKK.', '..KxxxK..']) });

// ---------- Weapons, as carried (the attack draws the gun from the strike settings) ----------
const rifleRows = (top, scope) => ['..K..', '.KXK.', ...Array(top).fill('.KXK.'), ...(scope ? ['KXXK.', 'KXXK.'] : []), '.KTK.', '.KTK.', '.KTK.', '.KTK.', '.KTK.', '.KTK.', '.KTK.', '.KTTK', 'KTTTK', 'KTtK.', '.KK..'];
part('weapon-rifle', 'Bolt-action rifle', 'weapon', { weapon: at(17, 2, rifleRows(5, false)) }, arm('rifle', 'rifle-fire', {}, { anims: { charge: 'bayonet' } }));
part('weapon-sniper', 'Scoped rifle', 'weapon', { weapon: at(17, 1, rifleRows(4, true)) }, arm('rifle', 'sniper-fire', { scope: true, len: 14 }));
part('weapon-lmg', 'Light machine gun', 'weapon', { weapon: at(10, 14, ['......KKK.........', '.KKKKKKXXKKKKKKKK.', 'KTTTTKXXXXXXXXXXXK', 'KTtKKXXXKKKKKKKKK.', '.KK.KXK..K.K......', '....KK...K.K......']) }, arm('lmg', 'lmg-burst'));
part('weapon-smg', 'Submachine gun', 'weapon', { weapon: at(13, 12, ['.......KK', '.KKKKKKXK', 'KTTKXXXXK', 'KTKKXKKK.', '.K..KXK..', '....KXK..', '.....K...']) }, arm('smg', 'smg-burst'));
part('weapon-smg-drum', 'Submachine gun with drum', 'weapon', { weapon: at(13, 12, ['.......KK', '.KKKKKKXK', 'KTTKXXXXK', 'KTKKXXKK.', '.K.KXXXK.', '...KXXXK.', '....KKK..']) }, arm('smg', 'smg-burst', { mag: 'drum' }));
part('weapon-pistol', 'Pistol', 'weapon', { weapon: at(18, 17, ['KKK.', 'KXXK', '.KXK', '.KxK', '..K.']) }, arm('pistol', 'pistol-fire'));
part('weapon-grenade', 'Hand grenade', 'weapon', { weapon: at(18, 16, ['.KK.', 'KXXK', 'KXxK', '.KK.']) }, arm('grenade', 'grenade-throw'));
part('weapon-stickgrenade', 'Stick grenade', 'weapon', { weapon: at(18, 13, ['.KK.', 'KXXK', 'KXxK', '.KTK', '.KTK', '.KTK', '..K.']) }, arm('grenade', 'grenade-throw', { stick: true }));
part('weapon-rocket', 'Anti-tank rocket launcher', 'weapon', { weapon: at(6, 10, ['KKKKKKKKKKKKKKKKKK', 'KmmmmmmmmmmmmmmmmmK', 'KmmmmmmmmmmmmmmmmmK', 'KKKKKKKKKxKKKKKKKKK', '.........KxK.......', '..........K........']) }, arm('rocket', 'rocket-fire'));
part('weapon-flamer', 'Flamethrower', 'weapon', { weapon: at(12, 15, ['..........K.', 'KK.KKKKKKKXK', 'KxKXXXXXXXXK', '.KxKKKKKKKXK', '..KxK....K..', '...KK.......']) }, arm('flamer', 'flame'));

// ---------- The library pack ----------
const common = medieval.build.settings;
const palette = { ...medieval.palette, ...EXTRA };
const lib = {
  format: 'sprite-forge-pack/1', id: 'modern', title: 'Modern infantry', template: 'human-infantry', extends: 'medieval', inherit: ['shadow', 'head', 'hair', 'legs'],
  text: 'World war infantry parts: helmets and caps, tunics, greatcoats and webbing, puttees and jackboots, knapsacks, rifles, machine guns, submachine guns, pistols, grenades, rocket launchers and flamethrowers.',
  licence: 'Original art by the owner of Atlas, MIT', credits: 'Drawn for the Sprite Forge (accipiter117/Atlas) from historical uniform and weapon shapes',
  palette, roles: medieval.roles, flat: 'KsWwyqSO', keep: 'swqSO',
  build: { ...medieval.build, order: ['head', 'hair', 'helmet', 'torso', 'legs', 'back', 'weapon'], names: { torso: 'Uniform', weapon: 'Weapon', helmet: 'Helmet or cap', back: 'Kit on the back' }, settings: common },
  parts,
  units: {
    rifleman: { name: 'Rifleman', parts: ['shadow', 'back-knapsack', 'legs-puttees', 'body-webbing', 'head-plain', 'helm-brodie', 'weapon-rifle'], settings: common },
  },
};
await writeFile(join(repo, 'forge/presets/packs/modern.json'), `${stringifyProject(lib)}\n`);

// ---------- Fourteen armies ----------
const U = (name, ps) => ({ name, parts: ['shadow', ...ps], settings: common });
const NATIONS = [
  // ---- The First World War ----
  { id: 'ww1-britain', title: 'WW1 Britain', text: 'British infantry 1914 to 1918 in khaki: Brodie helmets, puttees and webbing.',
    roles: { clothA: '#7d6e48', clothB: '#8f8358', metal: '#5e5c40', leather: '#6a4c30', accent: '#c9a447' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-moustache', 'helm-brodie', 'weapon-rifle']), gunner: U('Lewis gunner', ['legs-puttees', 'body-tunic', 'head-stubble', 'helm-brodie', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-moustache', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Bomber', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-plain', 'helm-brodie', 'weapon-grenade']), specialist: U('Sniper', ['legs-puttees', 'body-tunic', 'head-scar', 'cap-soft', 'weapon-sniper']) } },
  { id: 'ww1-france', title: 'WW1 France', text: 'French infantry in horizon blue: Adrian helmets, greatcoats and the kepi.',
    roles: { clothA: '#7b93b0', clothB: '#6f86a3', metal: '#6c7d94', leather: '#4e3c2a', accent: '#c9a447' },
    units: { rifleman: U('Poilu', ['back-knapsack', 'legs-puttees', 'body-greatcoat', 'head-beard', 'helm-adrian', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-tunic', 'head-moustache', 'helm-adrian', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-moustache', 'hair-short', 'cap-kepi', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-stubble', 'helm-adrian', 'weapon-grenade']), specialist: U('Flamethrower', ['back-tanks', 'legs-puttees', 'body-tunic', 'head-plain', 'helm-adrian', 'weapon-flamer']) } },
  { id: 'ww1-usa', title: 'WW1 USA', text: 'The American Expeditionary Forces in olive drab, with the Brodie-style helmet.',
    roles: { clothA: '#6c6740', clothB: '#7c764c', metal: '#555438', leather: '#7a5633', accent: '#c9a447' },
    units: { rifleman: U('Doughboy', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-young', 'helm-brodie', 'weapon-rifle']), gunner: U('Automatic rifleman', ['legs-puttees', 'body-webbing', 'head-plain', 'helm-brodie', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-plain', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-stubble', 'helm-brodie', 'weapon-grenade']), specialist: U('Sniper', ['legs-puttees', 'body-tunic', 'head-scar', 'cap-side', 'weapon-sniper']) } },
  { id: 'ww1-germany', title: 'WW1 Germany', text: 'Imperial German infantry in field grey: the Stahlhelm, the spiked helmet for officers, jackboots.',
    roles: { clothA: '#75796a', clothB: '#6b6e60', metal: '#666a5e', leather: '#2e2620', accent: '#a83228' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-jackboots', 'body-webbing', 'head-moustache', 'helm-stahlhelm', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-jackboots', 'body-tunic', 'head-stubble', 'helm-stahlhelm', 'weapon-lmg']), officer: U('Officer', ['legs-jackboots', 'body-officer', 'head-moustache', 'helm-pickelhaube', 'weapon-pistol']), grenadier: U('Stormtrooper', ['back-rifle', 'legs-jackboots', 'body-webbing', 'head-scar', 'helm-stahlhelm', 'weapon-stickgrenade']), specialist: U('Flamethrower', ['back-tanks', 'legs-jackboots', 'body-tunic', 'head-plain', 'helm-stahlhelm', 'weapon-flamer']) } },
  { id: 'ww1-russia', title: 'WW1 Russia', text: 'Imperial Russian infantry: khaki field shirts, soft caps, greatcoat rolls and boots.',
    roles: { clothA: '#87855a', clothB: '#7d7564', metal: '#6a6a50', leather: '#5a4028', accent: '#b8402e' },
    units: { rifleman: U('Rifleman', ['back-roll', 'legs-jackboots', 'body-blouse', 'head-beard', 'cap-soft', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-jackboots', 'body-blouse', 'head-moustache', 'cap-soft', 'weapon-lmg']), officer: U('Officer', ['legs-jackboots', 'body-officer', 'head-moustache', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-jackboots', 'body-blouse', 'head-stubble', 'helm-adrian', 'weapon-grenade']), specialist: U('Sniper', ['legs-jackboots', 'body-greatcoat', 'head-grey', 'cap-soft', 'weapon-sniper']) } },
  { id: 'ww1-italy', title: 'WW1 Italy', text: 'Italian infantry in grey-green with Adrian helmets and white collar stars.',
    roles: { clothA: '#757760', clothB: '#6c6e58', metal: '#686a56', leather: '#4e3e2c', accent: '#e8e6e0' },
    units: { rifleman: U('Fante', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-moustache', 'helm-adrian', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-tunic', 'head-stubble', 'helm-adrian', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-plain', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Ardito', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-snarl', 'helm-adrian', 'weapon-grenade']), specialist: U('Flamethrower', ['back-tanks', 'legs-puttees', 'body-tunic', 'head-plain', 'helm-adrian', 'weapon-flamer']) } },
  { id: 'ww1-austria', title: 'WW1 Austria-Hungary', text: 'Austro-Hungarian infantry in pike grey: Stahlhelm, kepi for officers, puttees.',
    roles: { clothA: '#868b86', clothB: '#7a7f7a', metal: '#6e726c', leather: '#3e3024', accent: '#d2b04a' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-moustache', 'helm-stahlhelm', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-tunic', 'head-beard', 'helm-stahlhelm', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-moustache', 'hair-short', 'cap-kepi', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-stubble', 'helm-stahlhelm', 'weapon-stickgrenade']), specialist: U('Sniper', ['legs-puttees', 'body-tunic', 'head-scar', 'cap-kepi', 'weapon-sniper']) } },
  // ---- The Second World War ----
  { id: 'ww2-britain', title: 'WW2 Britain', text: 'British infantry 1939 to 1945 in khaki battledress with Brodie helmets and gaiters.',
    roles: { clothA: '#7e6f47', clothB: '#a3976b', metal: '#56553a', leather: '#5a4a35', accent: '#c9a447' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-gaiters', 'body-webbing', 'head-plain', 'helm-brodie', 'weapon-rifle']), gunner: U('Bren gunner', ['legs-gaiters', 'body-webbing', 'head-moustache', 'helm-brodie', 'weapon-lmg']), officer: U('Officer', ['legs-gaiters', 'body-officer', 'head-moustache', 'hair-short', 'cap-side', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-gaiters', 'body-webbing', 'head-stubble', 'helm-brodie', 'weapon-grenade']), specialist: U('Anti-tank gunner', ['legs-gaiters', 'body-webbing', 'head-scar', 'helm-brodie', 'weapon-rocket']) } },
  { id: 'ww2-france', title: 'WW2 France', text: 'French infantry of 1940 in khaki with Adrian helmets and puttees.',
    roles: { clothA: '#7d7250', clothB: '#8a7e5a', metal: '#666448', leather: '#5a4430', accent: '#c9a447' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-puttees', 'body-greatcoat', 'head-moustache', 'helm-adrian', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-webbing', 'head-stubble', 'helm-adrian', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-plain', 'hair-short', 'cap-kepi', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-young', 'helm-adrian', 'weapon-grenade']), specialist: U('Sniper', ['legs-puttees', 'body-tunic', 'head-scar', 'helm-adrian', 'weapon-sniper']) } },
  { id: 'ww2-usa', title: 'WW2 USA', text: 'American infantry in olive drab with M1-style helmets, canvas gaiters, a submachine gun and a bazooka.',
    roles: { clothA: '#6a6943', clothB: '#a59a6e', metal: '#545438', leather: '#7a5633', accent: '#c9a447' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-gaiters', 'body-webbing', 'head-young', 'helm-m1', 'weapon-rifle']), gunner: U('Submachine gunner', ['legs-gaiters', 'body-webbing', 'head-stubble', 'helm-m1', 'weapon-smg-drum']), officer: U('Officer', ['legs-gaiters', 'body-officer', 'head-plain', 'helm-m1', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-gaiters', 'body-webbing', 'head-plain', 'helm-m1', 'weapon-grenade']), specialist: U('Bazooka gunner', ['legs-gaiters', 'body-webbing', 'head-scar', 'helm-m1', 'weapon-rocket']) } },
  { id: 'ww2-germany', title: 'WW2 Germany', text: 'German infantry in plain field grey (no swastikas or other extremist insignia): Stahlhelm, jackboots, machine gun and rocket launcher.',
    roles: { clothA: '#6a6d5e', clothB: '#5f6254', metal: '#5a5e58', leather: '#28221e', accent: '#b2b4a8' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-jackboots', 'body-webbing', 'head-plain', 'helm-stahlhelm', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-jackboots', 'body-webbing', 'head-stubble', 'helm-stahlhelm', 'weapon-lmg']), officer: U('Officer', ['legs-jackboots', 'body-officer', 'head-scar', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-jackboots', 'body-webbing', 'head-moustache', 'helm-stahlhelm', 'weapon-stickgrenade']), specialist: U('Anti-tank gunner', ['legs-jackboots', 'body-webbing', 'head-young', 'helm-stahlhelm', 'weapon-rocket']) } },
  { id: 'ww2-soviet', title: 'WW2 Soviet Union', text: 'Red Army infantry in khaki field shirts with domed helmets and red stars, drum-fed submachine guns.',
    roles: { clothA: '#7a7449', clothB: '#6e6a58', metal: '#4e5a36', leather: '#4a3626', accent: '#c03028' },
    units: { rifleman: U('Rifleman', ['back-roll', 'legs-jackboots', 'body-blouse', 'head-young', 'helm-ssh40', 'weapon-rifle']), gunner: U('Submachine gunner', ['legs-jackboots', 'body-blouse', 'head-stubble', 'cap-side', 'weapon-smg-drum']), officer: U('Officer', ['legs-jackboots', 'body-officer', 'head-plain', 'hair-short', 'cap-peaked', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-jackboots', 'body-blouse', 'head-moustache', 'helm-ssh40', 'weapon-stickgrenade']), specialist: U('Sniper', ['legs-jackboots', 'body-blouse', 'head-scar', 'cap-side', 'weapon-sniper']) } },
  { id: 'ww2-italy', title: 'WW2 Italy', text: 'Italian infantry in grey-green with rounded helmets, side caps and white stars.',
    roles: { clothA: '#7b775a', clothB: '#6e6b52', metal: '#686850', leather: '#4e3e2c', accent: '#e8e6e0' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-moustache', 'helm-m33', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-webbing', 'head-stubble', 'helm-m33', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-plain', 'hair-short', 'cap-side', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-snarl', 'helm-m33', 'weapon-grenade']), specialist: U('Flamethrower', ['back-tanks', 'legs-puttees', 'body-tunic', 'head-plain', 'helm-m33', 'weapon-flamer']) } },
  { id: 'ww2-japan', title: 'WW2 Japan', text: 'Imperial Japanese infantry in khaki with star helmets, neck-flap field caps and puttees.',
    roles: { clothA: '#8a7b4c', clothB: '#7a6c44', metal: '#6a6846', leather: '#5a4430', accent: '#d8b430' },
    units: { rifleman: U('Rifleman', ['back-knapsack', 'legs-puttees', 'body-webbing', 'head-plain', 'helm-type90', 'weapon-rifle']), gunner: U('Machine gunner', ['legs-puttees', 'body-webbing', 'head-stubble', 'helm-type90', 'weapon-lmg']), officer: U('Officer', ['legs-boots', 'body-officer', 'head-moustache', 'cap-neckflap', 'weapon-pistol']), grenadier: U('Grenadier', ['back-rifle', 'legs-puttees', 'body-webbing', 'head-young', 'cap-neckflap', 'weapon-grenade']), specialist: U('Sniper', ['legs-puttees', 'body-tunic', 'head-scar', 'cap-neckflap', 'weapon-sniper']) } },
];

const index = await json('forge/presets/index.json');
const put = (entry) => { const i = index.packs.findIndex((x) => x.id === entry.id); if (i >= 0) index.packs[i] = entry; else index.packs.push(entry); };
put({ id: 'modern', title: 'Modern infantry', file: 'packs/modern.json', template: 'human-infantry', build: true, text: lib.text, licence: lib.licence });
for (const n of NATIONS) {
  const p = { palette: { ...palette }, roles: JSON.parse(JSON.stringify(medieval.roles)) };
  setRoles(p, palettes.roles, n.roles);
  const pack = { format: 'sprite-forge-pack/1', id: n.id, title: n.title, template: 'human-infantry', extends: 'modern', text: n.text, licence: lib.licence, credits: lib.credits, palette: p.palette, roles: p.roles, units: n.units };
  await writeFile(join(repo, `forge/presets/packs/${n.id}.json`), `${stringifyProject(pack)}\n`);
  put({ id: n.id, title: n.title, file: `packs/${n.id}.json`, template: 'human-infantry', build: true, text: n.text, licence: lib.licence });
}
await writeFile(join(repo, 'forge/presets/index.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(`modern: ${Object.keys(parts).length} parts; ${NATIONS.length} armies of ${Object.keys(NATIONS[0].units).length}`);
