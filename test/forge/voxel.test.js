// Sprite Forge 3D (voxel) mode: the voxel core, the parts library and the WW1 units.
// The same model must always render the same pixels (the committed sheets are checked byte for
// byte), every frame must stay inside its box, only palette colours may appear, and the sheets
// and their indexes must agree.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from '../../forge/voxel/core/shapes.js';
import { timelineFrames, boneTransforms, apply } from '../../forge/voxel/core/skeleton.js';
import { renderFrame, rampsOf, DIR_NAMES } from '../../forge/voxel/core/render.js';
import { resolve, partList, partsFor, mirrorPart, mirrorShape } from '../../forge/voxel/core/parts.js';
import { pngInBrowser } from '../../forge/voxel/core/png.js';
import { readText, commitFiles } from '../../forge/core/github.js';
import { dirNames, mirrorPlan } from '../../forge/voxel/core/sheet.js';
import { prepare, renderUnit, renderOne, sheetOf, frameRect, frameOf, directionFor, frameAt, toRGBA, spotsOf } from '../../forge/voxel/core/unit.js';
import { unitFrom } from '../../forge/voxel/loader.js';
import { pngOf } from '../../tools/gen/png.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
const MODELS = (await readdir(join(repo, 'forge/voxel/models'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
// Woodland pieces (buildings, tokens, markers, flags, build effects) stand still, seen from one side;
// the two brawling figures of the insurgency token are ordinary units.
const isPiece = (id) => (id.startsWith('woodland-') && !id.startsWith('woodland-brawl')) || id.startsWith('world-');
const UNITS = MODELS.filter((id) => !isPiece(id)); const PIECES = MODELS.filter(isPiece);
const library = await json('forge/voxel/parts/trench-soldier.json');
const template = await json('forge/voxel/templates/trench-soldier.json');
const TEMPLATES = (await readdir(join(repo, 'forge/voxel/templates'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const libraries = Object.fromEntries(await Promise.all(TEMPLATES.map(async (t) => [t, await json(`forge/voxel/parts/${t}.json`)])));
const templates = Object.fromEntries(await Promise.all(TEMPLATES.map(async (t) => [t, await json(`forge/voxel/templates/${t}.json`)])));
const MODEL_JSON = Object.fromEntries(await Promise.all(MODELS.map(async (m) => [m, await json(`forge/voxel/models/${m}.json`)])));
// Which units wear each part, by template: 'slot/id' to model ids.
const USERS = Object.fromEntries(TEMPLATES.map((t) => [t, {}]));
for (const [m, j] of Object.entries(MODEL_JSON)) for (const [slot, pid] of Object.entries(j.parts || {})) if (USERS[j.template]) (USERS[j.template][`${slot}/${pid}`] ||= []).push(m);

/** Decode a PNG to { w, h, data } RGBA (indexed or RGBA, 8 bits, any row filter). */
function decodePng(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(u8.buffer, u8.byteOffset);
  let o = 8; let w = 0; let hgt = 0; let type = 0; let plte = null; let trns = null; const idat = [];
  while (o < u8.length) {
    const len = dv.getUint32(o); const t = String.fromCharCode(...u8.subarray(o + 4, o + 8)); const d = u8.subarray(o + 8, o + 8 + len);
    if (t === 'IHDR') { w = dv.getUint32(o + 8); hgt = dv.getUint32(o + 12); type = d[9]; }
    if (t === 'PLTE') plte = d; if (t === 'tRNS') trns = d; if (t === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)); const bpp = type === 3 ? 1 : 4; const stride = w * bpp;
  const px = new Uint8Array(stride * hgt);
  for (let y = 0; y < hgt; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]; const a = x >= bpp ? px[y * stride + x - bpp] : 0; const b = y ? px[(y - 1) * stride + x] : 0; const c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c);
      px[y * stride + x] = (v + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255;
    }
  }
  if (type !== 3) return { w, h: hgt, data: px };
  const data = new Uint8Array(w * hgt * 4);
  for (let i = 0; i < w * hgt; i++) { const k = px[i]; data.set([plte[k * 3], plte[k * 3 + 1], plte[k * 3 + 2], trns && k < trns.length ? trns[k] : 255], i * 4); }
  return { w, h: hgt, data };
}
const sameImage = (a, b) => a.w === b.w && a.h === b.h && Buffer.from(a.data).equals(Buffer.from(b.data));

async function unit(id, over = {}) {
  const model = { ...(await json(`forge/voxel/models/${id}.json`)), ...over };
  return prepare(model, templates[model.template], await json(`forge/presets/packs/${model.pack}.json`), libraries[model.template]);
}
const rendered = {};
const framesOf = async (id) => { if (!rendered[id]) { const u = await unit(id); rendered[id] = { u, frames: renderUnit(u) }; } return rendered[id]; };

const WITCHER = {
  church: ['hunter', 'knight', 'priest', 'zealot'], guilds: ['barge', 'halberdier', 'marksman', 'sellsword'], hunt: ['brute', 'hound', 'king', 'naglfar', 'naglfar-portal', 'navigator', 'rider', 'steed'],
  mahakam: ['arbalest', 'axeman', 'sapper'], monsters: ['drowner', 'fleder', 'ghoul', 'griffin', 'hag', 'harpy', 'nekker', 'serpent', 'siren'], nilfgaard: ['archer', 'crossbowman', 'heavy', 'officer', 'spearman'],
  redania: ['crossbowman', 'infantry', 'knight', 'spearman'], scoiatael: ['archer', 'skirmisher', 'swordfighter'],
  skellige: ['berserker', 'jarl-berserk', 'jarl-plunder', 'jarl-sea', 'longship', 'raider', 'shieldmaiden'], witchers: ['brute', 'brute-monk', 'brute-monk-mounted', 'brute-mounted', 'elder', 'veteran', 'young'],
};
// The witchers, Redania's knight, Nilfgaard's officer and a Scoia'tael rider are mounted.
const MOUNTED = new Set(['witcher-witchers-brute-mounted', 'witcher-witchers-brute-monk-mounted', 'witcher-witchers-veteran', 'witcher-witchers-young', 'witcher-witchers-elder', 'witcher-redania-knight', 'witcher-nilfgaard-officer', 'witcher-scoiatael-swordfighter', 'atlas-mediterranean-horseman', 'atlas-macedon-companion-cavalry', 'atlas-carthage-numidian-cavalry', 'atlas-chinese-horseman', 'atlas-latin-knight', 'atlas-orthodox-knight', 'atlas-norse-knight', 'atlas-islamic-knight', 'atlas-kovir-kovirian-cuirassier', 'atlas-han-heavenly-horse', 'atlas-islamic-horseman', 'atlas-latin-horseman', 'atlas-norse-horseman', 'atlas-orthodox-horseman', 'atlas-chinese-knight', 'atlas-east-sea-horseman', 'atlas-east-sea-knight', 'atlas-qin-qin-cavalry', 'atlas-steppe-knight', 'atlas-xiongnu-noble-lancer', 'atlas-xiongnu-steppe-horse-archer', 'atlas-xiongnu-steppe-raider', 'atlas-yan-yan-border-cavalry', 'atlas-zhao-zhao-horse-archer', 'atlas-byzantium-kataphraktos', 'atlas-castile-jinete', 'atlas-castile-knight-of-santiago', 'atlas-england-hobelar', 'atlas-france-chevalier', 'atlas-hre-imperial-knight', 'atlas-hungary-hussar', 'atlas-hungary-magyar-horse-archer', 'atlas-poland-lithuanian-horse', 'atlas-poland-polish-knight', 'atlas-rus-black-hoods', 'atlas-rus-druzhina', 'atlas-scotland-border-reiver', 'atlas-seljuks-ghulam', 'atlas-seljuks-turkmen-raider', 'atlas-celtic-horseman', 'atlas-gaul-gallic-horseman', 'atlas-nile-persia-horseman', 'atlas-scythia-horse-archer', 'atlas-scythia-noble-lancer', 'atlas-steppe-horseman']);
// Soldiers on the man-at-arms; beasts, flyers, sea creatures and boats on templates of their own.
const TEMPLATE_OF = { general: 'cavalry', 'sea-general': 'cavalry', 'persia-general': 'cavalry', 'light-tank': 'vehicle', farmhouse: 'building', hound: 'beast4', steed: 'beast4', griffin: 'beast4', nekker: 'beast', ghoul: 'beast', drowner: 'beast', hag: 'beast', harpy: 'flyer', fleder: 'flyer', siren: 'sea', serpent: 'serpent', barge: 'boat', longship: 'boat', trireme: 'boat', quinquereme: 'boat', 'athenian-trireme': 'boat', 'nile-war-galley': 'boat', 'maryannu-chariot': 'beast4', 'scythed-chariot': 'beast4', 'war-elephant': 'beast4', chariot: 'beast4', catapult: 'field-gun', trebuchet: 'field-gun', bombard: 'field-gun', caravel: 'boat', ship: 'boat', junk: 'boat', wyvern: 'flyer', ballista: 'field-gun', essedarius: 'beast4', louchuan: 'boat', 'yangtze-warboat': 'boat', 'sea-canoe': 'boat', 'fire-ox': 'beast4', 'chu-chariot': 'beast4', 'wei-chariot': 'beast4', dromon: 'boat', 'hanseatic-cog': 'boat', ushkuinik: 'boat', 'royal-trebuchet': 'field-gun', naglfar: 'ghostship', 'naglfar-portal': 'ghostship' };
test('the units: the Over the Top roster and the Witcher campaign armies, monsters and boats, each from its template\'s parts library', async () => {
  assert.deepEqual(UNITS.filter((id) => !/^atlas-(leader|envoy)-/.test(id)), ['antiquity-domus', 'antiquity-gaul-chieftain', 'antiquity-gaul-gaesatus', 'antiquity-gaul-javelin', 'antiquity-gaul-noble-horse', 'antiquity-gaul-soldurius', 'antiquity-gaul-spearman', 'antiquity-gaul-warrior-blue', 'antiquity-gaul-warrior-green', 'antiquity-granary', 'antiquity-long-hall', 'antiquity-roman-centurion', 'antiquity-roman-eques', 'antiquity-roman-hastatus', 'antiquity-roman-princeps', 'antiquity-roman-scorpio', 'antiquity-roman-scorpio-loader', 'antiquity-roman-scorpio-windlass', 'antiquity-roman-triarius', 'antiquity-roman-velite', 'antiquity-round-house', 'antiquity-temple', 'antiquity-watchtower', 'atlas-aedirn-aedirnian-militia', 'atlas-britons-essedarius', 'atlas-britons-hillfort-slinger', 'atlas-britons-woad-raider', 'atlas-byzantium-dromon', 'atlas-byzantium-kataphraktos', 'atlas-byzantium-varangian-guard', 'atlas-carthage-numidian-cavalry', 'atlas-carthage-quinquereme', 'atlas-carthage-sacred-band', 'atlas-carthage-war-elephant', 'atlas-castile-concejo-militia', 'atlas-castile-jinete', 'atlas-castile-knight-of-santiago', 'atlas-celtic-archaeologist', 'atlas-celtic-archer', 'atlas-celtic-builder', 'atlas-celtic-chariot', 'atlas-celtic-general', 'atlas-celtic-horseman', 'atlas-celtic-missionary', 'atlas-celtic-scout', 'atlas-celtic-settler', 'atlas-celtic-slinger', 'atlas-celtic-spearman', 'atlas-celtic-spy', 'atlas-celtic-swordsman', 'atlas-celtic-trader', 'atlas-celtic-warrior', 'atlas-chinese-archaeologist', 'atlas-chinese-archer', 'atlas-chinese-builder', 'atlas-chinese-chariot', 'atlas-chinese-general', 'atlas-chinese-horseman', 'atlas-chinese-knight', 'atlas-chinese-man-at-arms', 'atlas-chinese-missionary', 'atlas-chinese-musketman', 'atlas-chinese-pikeman', 'atlas-chinese-scout', 'atlas-chinese-settler', 'atlas-chinese-slinger', 'atlas-chinese-spearman', 'atlas-chinese-spy', 'atlas-chinese-swordsman', 'atlas-chinese-trader', 'atlas-chinese-warrior', 'atlas-chu-chu-armoured-infantry', 'atlas-chu-chu-chariot', 'atlas-chu-yangtze-warboat', 'atlas-east-sea-archer', 'atlas-east-sea-general', 'atlas-east-sea-horseman', 'atlas-east-sea-knight', 'atlas-east-sea-man-at-arms', 'atlas-east-sea-musketman', 'atlas-east-sea-pikeman', 'atlas-east-sea-scout', 'atlas-east-sea-slinger', 'atlas-east-sea-spearman', 'atlas-east-sea-swordsman', 'atlas-east-sea-warrior', 'atlas-eastern-junk', 'atlas-egypt-carian-mercenary', 'atlas-egypt-machimoi', 'atlas-egypt-maryannu-chariot', 'atlas-egypt-nile-war-galley', 'atlas-england-hobelar', 'atlas-england-huscarl', 'atlas-england-longbowman', 'atlas-france-chevalier', 'atlas-france-royal-trebuchet', 'atlas-france-sergeant', 'atlas-gaul-gaesatae', 'atlas-gaul-gallic-horseman', 'atlas-gaul-soldurii', 'atlas-gojoseon-bronze-dagger-warrior', 'atlas-gojoseon-hillfort-militia', 'atlas-gojoseon-yemaek-archer', 'atlas-greece-athenian-trireme', 'atlas-greece-hoplite', 'atlas-greece-peltast', 'atlas-han-crossbowman', 'atlas-han-heavenly-horse', 'atlas-han-louchuan', 'atlas-hann-hann-crossbowman', 'atlas-hann-hann-swordsman', 'atlas-hann-shangdang-scout', 'atlas-hre-hanseatic-cog', 'atlas-hre-imperial-knight', 'atlas-hre-teutonic-knight', 'atlas-hungary-black-army', 'atlas-hungary-hussar', 'atlas-hungary-magyar-horse-archer', 'atlas-islamic-archer', 'atlas-islamic-general', 'atlas-islamic-horseman', 'atlas-islamic-knight', 'atlas-islamic-man-at-arms', 'atlas-islamic-musketman', 'atlas-islamic-pikeman', 'atlas-islamic-scout', 'atlas-islamic-slinger', 'atlas-islamic-spearman', 'atlas-islamic-swordsman', 'atlas-islamic-warrior', 'atlas-kaedwen-kaedweni-halberdier', 'atlas-kovir-kovirian-cuirassier', 'atlas-latin-archer', 'atlas-latin-general', 'atlas-latin-horseman', 'atlas-latin-knight', 'atlas-latin-man-at-arms', 'atlas-latin-musketman', 'atlas-latin-pikeman', 'atlas-latin-scout', 'atlas-latin-slinger', 'atlas-latin-spearman', 'atlas-latin-swordsman', 'atlas-latin-warrior', 'atlas-macedon-companion-cavalry', 'atlas-macedon-hypaspist', 'atlas-macedon-sarissa-phalanx', 'atlas-medieval-bombard', 'atlas-medieval-caravel', 'atlas-medieval-trebuchet', 'atlas-mediterranean-archaeologist', 'atlas-mediterranean-archer', 'atlas-mediterranean-builder', 'atlas-mediterranean-catapult', 'atlas-mediterranean-chariot', 'atlas-mediterranean-general', 'atlas-mediterranean-horseman', 'atlas-mediterranean-missionary', 'atlas-mediterranean-scout', 'atlas-mediterranean-settler', 'atlas-mediterranean-slinger', 'atlas-mediterranean-spearman', 'atlas-mediterranean-spy', 'atlas-mediterranean-swordsman', 'atlas-mediterranean-trader', 'atlas-mediterranean-trireme', 'atlas-mediterranean-warrior', 'atlas-nile-persia-archer', 'atlas-nile-persia-general', 'atlas-nile-persia-horseman', 'atlas-nile-persia-scout', 'atlas-nile-persia-slinger', 'atlas-nile-persia-spearman', 'atlas-nile-persia-swordsman', 'atlas-nile-persia-warrior', 'atlas-norse-archer', 'atlas-norse-general', 'atlas-norse-horseman', 'atlas-norse-knight', 'atlas-norse-man-at-arms', 'atlas-norse-musketman', 'atlas-norse-pikeman', 'atlas-norse-scout', 'atlas-norse-slinger', 'atlas-norse-spearman', 'atlas-norse-swordsman', 'atlas-norse-warrior', 'atlas-northern-ship', 'atlas-norway-hirdman', 'atlas-norway-leidang', 'atlas-norway-longship', 'atlas-orthodox-archer', 'atlas-orthodox-general', 'atlas-orthodox-horseman', 'atlas-orthodox-knight', 'atlas-orthodox-man-at-arms', 'atlas-orthodox-musketman', 'atlas-orthodox-pikeman', 'atlas-orthodox-scout', 'atlas-orthodox-slinger', 'atlas-orthodox-spearman', 'atlas-orthodox-swordsman', 'atlas-orthodox-warrior', 'atlas-persia-immortal', 'atlas-persia-scythed-chariot', 'atlas-persia-takabara', 'atlas-poland-lithuanian-horse', 'atlas-poland-pavise-crossbowman', 'atlas-poland-polish-knight', 'atlas-qi-fire-ox', 'atlas-qi-jiji', 'atlas-qi-qi-crossbowman', 'atlas-qin-qin-cavalry', 'atlas-qin-qin-crossbowman', 'atlas-qin-qin-halberdier', 'atlas-rome-ballista', 'atlas-rome-legionary', 'atlas-rome-triarii', 'atlas-rus-black-hoods', 'atlas-rus-druzhina', 'atlas-rus-ushkuinik', 'atlas-scotland-border-reiver', 'atlas-scotland-galloglass', 'atlas-scotland-schiltron', 'atlas-scythia-horse-archer', 'atlas-scythia-noble-lancer', 'atlas-scythia-scythian-axeman', 'atlas-seljuks-ghulam', 'atlas-seljuks-naffatun', 'atlas-seljuks-turkmen-raider', 'atlas-steppe-archaeologist', 'atlas-steppe-archer', 'atlas-steppe-builder', 'atlas-steppe-general', 'atlas-steppe-horseman', 'atlas-steppe-knight', 'atlas-steppe-man-at-arms', 'atlas-steppe-missionary', 'atlas-steppe-musketman', 'atlas-steppe-pikeman', 'atlas-steppe-scout', 'atlas-steppe-settler', 'atlas-steppe-slinger', 'atlas-steppe-spearman', 'atlas-steppe-spy', 'atlas-steppe-swordsman', 'atlas-steppe-trader', 'atlas-steppe-warrior', 'atlas-temeria-blue-stripes', 'atlas-wa-bronze-spearman', 'atlas-wa-moat-guard', 'atlas-wa-sea-canoe', 'atlas-wei-dyke-engineer', 'atlas-wei-wei-chariot', 'atlas-wei-wu-zu', 'atlas-witcher-wyvern', 'atlas-xiongnu-noble-lancer', 'atlas-xiongnu-steppe-horse-archer', 'atlas-xiongnu-steppe-raider', 'atlas-yan-wall-garrison', 'atlas-yan-yan-border-cavalry', 'atlas-yan-yue-yi-assault', 'atlas-zhao-yanmen-garrison', 'atlas-zhao-zhao-halberdier', 'atlas-zhao-zhao-horse-archer', 'bard-old', 'bard-young', 'commonwealth-antiarmour', 'commonwealth-engineer', 'commonwealth-heavy', 'commonwealth-infantry', 'commonwealth-medic', 'commonwealth-officer', 'commonwealth-recon', 'commonwealth-special-ops', 'directorate-antiarmour', 'directorate-engineer', 'directorate-grenadier', 'directorate-heavy', 'directorate-infantry', 'directorate-mg', 'directorate-mortar', 'directorate-officer', 'ironlegion-engineer', 'ironlegion-heavy', 'ironlegion-infantry', 'ironlegion-medic', 'ironlegion-officer', 'ironlegion-officer-pistol', 'ironlegion-sniper', 'ironlegion-special-ops', 'napoleonic-barn', 'napoleonic-british-9pdr', 'napoleonic-british-9pdr-limbered', 'napoleonic-british-9pdr-limbered-undead', 'napoleonic-british-9pdr-undead', 'napoleonic-british-grenadier', 'napoleonic-british-grenadier-undead', 'napoleonic-british-gunner-linstock', 'napoleonic-british-gunner-linstock-undead', 'napoleonic-british-gunner-rammer', 'napoleonic-british-gunner-rammer-undead', 'napoleonic-british-heavy-dragoon', 'napoleonic-british-heavy-dragoon-undead', 'napoleonic-british-highlander', 'napoleonic-british-highlander-undead', 'napoleonic-british-horse-gunner', 'napoleonic-british-horse-gunner-undead', 'napoleonic-british-hussar', 'napoleonic-british-hussar-undead', 'napoleonic-british-light', 'napoleonic-british-light-dragoon', 'napoleonic-british-light-dragoon-undead', 'napoleonic-british-light-undead', 'napoleonic-british-line', 'napoleonic-british-line-undead', 'napoleonic-british-line-undead-bandage', 'napoleonic-british-line-undead-bones', 'napoleonic-british-line-undead-cap', 'napoleonic-british-line-undead-flank', 'napoleonic-british-line-undead-fresh', 'napoleonic-british-officer', 'napoleonic-british-officer-undead', 'napoleonic-british-rifleman', 'napoleonic-british-rifleman-undead', 'napoleonic-british-sapper', 'napoleonic-british-sapper-undead', 'napoleonic-french-8pdr', 'napoleonic-french-8pdr-limbered', 'napoleonic-french-8pdr-limbered-undead', 'napoleonic-french-8pdr-undead', 'napoleonic-french-chasseur', 'napoleonic-french-chasseur-a-cheval', 'napoleonic-french-chasseur-a-cheval-undead', 'napoleonic-french-chasseur-undead', 'napoleonic-french-cuirassier', 'napoleonic-french-cuirassier-undead', 'napoleonic-french-grenadier', 'napoleonic-french-grenadier-undead', 'napoleonic-french-gunner-linstock', 'napoleonic-french-gunner-linstock-undead', 'napoleonic-french-gunner-rammer', 'napoleonic-french-gunner-rammer-undead', 'napoleonic-french-horse-gunner', 'napoleonic-french-horse-gunner-undead', 'napoleonic-french-hussar', 'napoleonic-french-hussar-undead', 'napoleonic-french-line', 'napoleonic-french-line-undead', 'napoleonic-french-line-undead-bandage', 'napoleonic-french-line-undead-bones', 'napoleonic-french-line-undead-cap', 'napoleonic-french-line-undead-flank', 'napoleonic-french-line-undead-fresh', 'napoleonic-french-officer', 'napoleonic-french-officer-undead', 'napoleonic-french-old-guard', 'napoleonic-french-old-guard-undead', 'napoleonic-french-sapeur', 'napoleonic-french-sapeur-undead', 'napoleonic-french-voltigeur', 'napoleonic-french-voltigeur-undead', 'napoleonic-windmill', 'pacific-antiarmour', 'pacific-drone', 'pacific-engineer', 'pacific-line', 'pacific-medic', 'pacific-ninja', 'pacific-samurai', 'pacific-sniper', 'ruler-aedirn', 'ruler-aedirn-snow', 'ruler-church', 'ruler-church-snow', 'ruler-dryads', 'ruler-dryads-snow', 'ruler-elves', 'ruler-elves-snow', 'ruler-guilds', 'ruler-guilds-snow', 'ruler-kaedwen', 'ruler-kaedwen-snow', 'ruler-kovir', 'ruler-kovir-snow', 'ruler-mahakam', 'ruler-mahakam-snow', 'ruler-nilfgaard', 'ruler-nilfgaard-snow', 'ruler-redania', 'ruler-redania-snow', 'ruler-skellige', 'ruler-skellige-snow', 'ruler-temeria', 'ruler-temeria-snow', ...Object.entries(WITCHER).flatMap(([f, ids]) => ids.map((id) => `witcher-${f}-${id}`)),
    'woodland-brawl-elf', 'woodland-brawl-elf-snow', 'woodland-brawl-soldier', 'woodland-brawl-soldier-snow',
    'ww1-france-farmhouse', 'ww1-france-gasman', 'ww1-france-gunner', 'ww1-france-light-tank', 'ww1-france-officer', 'ww1-france-poilu', 'ww1-germany-gasman', 'ww1-germany-gunner', 'ww1-germany-officer', 'ww1-germany-rifleman']);
  for (const id of UNITS) {
    const m = await json(`forge/voxel/models/${id}.json`);
    // Leader and envoy models (tools/gen/forge-leaders.py) exist for portraits: the ruler, three times as big, idle only, in the owner's colour.
    if (/^atlas-(leader|envoy)-/.test(id)) { assert.ok(m.template === 'ruler' && m.size === 'hd' && m.team === 'accent' && m.style === 'rendered' && m.anims.join() === 'idle', id); continue; }
    if (id.startsWith('antiquity-')) { assert.equal(m.template, ['antiquity-round-house', 'antiquity-long-hall', 'antiquity-granary', 'antiquity-domus', 'antiquity-temple', 'antiquity-watchtower'].includes(id) ? 'building' : /-(eques|horse)$/.test(id) ? 'line-cavalry' : id === 'antiquity-roman-scorpio' ? 'field-gun' : 'ancient-infantry', id); assert.ok(m.style.detail >= 2, `${id}: drawn fine`); continue; }
    if (id === 'napoleonic-barn' || id === 'napoleonic-windmill') { assert.equal(m.template, 'building', id); continue; }
    if (id.startsWith('napoleonic-')) { assert.ok(['line-infantry', 'line-cavalry', 'field-gun', 'gun-limber'].includes(m.template), id); assert.ok(m.style.detail >= 3 && m.size === 'large', `${id}: drawn fine, at the large size`); continue; }
    if (id.startsWith('ruler-') || id.startsWith('bard-')) { assert.equal(m.template, 'ruler', id); assert.equal(m.style, 'rendered'); continue; }
    assert.equal(m.template, MOUNTED.has(id) ? 'cavalry' : TEMPLATE_OF[id.split('-').slice(2).join('-')] || (/^(ww1|ironlegion|directorate|pacific|commonwealth)/.test(id) ? 'trench-soldier' : 'man-at-arms'), id);
    if (id.startsWith('witcher')) assert.equal(m.style, 'rendered', `${id} has the rendered look`);
  }
  // The man-at-arms has the trench soldier's body with the arms split into a weapon arm and a shield arm.
  const ids = (t) => t.skeleton.bones.map((b) => b.id);
  assert.deepEqual(ids(templates['man-at-arms']), [...ids(template).filter((b) => b !== 'arms'), 'armR', 'armL', 'cape', 'plume']);
});

test('shapes become voxels: boxes, rods, cuts and clips', () => {
  const c = compile({ parts: [{ bone: 'a', shapes: [
    { box: [0, 0, 0, 2, 2, 2], c: '7' },
    { cut: { box: [1, 1, 1, 1, 1, 1] } },
    { ell: [10, 0, 0, 3, 3, 3], c: '?', clip: { z: [0, 5] } },
    { rod: [0, 10.5, 0.5, 6, 10.5, 0.5], r: 0.6, c: 'b' },
  ] }] });
  // The hollow middle of the box shows no faces, so the box's surface is 26 voxels.
  assert.equal(c.voxels.filter((v) => v.c === '7').length, 26);
  assert.ok(c.voxels.filter((v) => v.c === '?').every((v) => v.z >= 0));
  assert.ok(c.voxels.some((v) => v.c === 'b'));
});

test('parts: slots paint in order, anchors come with their part, mistakes are named', async () => {
  const model = await json('forge/voxel/models/ww1-france-poilu.json');
  const { parts, anchors } = resolve(model, library);
  const slots = [...new Set(parts.map((p) => p.id.split(':')[0]))];
  assert.deepEqual(slots, library.slots.filter((s) => model.parts[s]));
  assert.deepEqual(anchors.muzzle, library.parts.weapon.lebel.anchors.muzzle);
  assert.throws(() => resolve({ ...model, parts: { ...model.parts, hat: 'x' } }, library), /no hat slot/);
  assert.throws(() => resolve({ ...model, parts: { ...model.parts, headgear: 'shako' } }, library), /no headgear part called shako/);
  assert.throws(() => resolve({ ...model, template: 'horse' }, library), /library is for trench-soldier/);
  assert.throws(() => resolve(model, null), /needs the trench-soldier parts library/);
  // An empty slot is allowed (a bareheaded soldier), and extra pieces are added last.
  const bare = resolve({ ...model, parts: { ...model.parts, headgear: null }, extra: [{ bone: 'head', shapes: [{ at: [0, 0, 41], c: 'K' }] }] }, library);
  assert.ok(!bare.parts.some((p) => p.id.startsWith('headgear')));
  assert.equal(bare.parts.at(-1).id, 'extra:0');
  // Every part in the library compiles onto the template's bones.
  // (Bones a model adds, such as free arms, count; a part named "-none" is a deliberate blank.)
  const bones = new Set(template.skeleton.bones.map((b) => b.id));
  for (const m of Object.values(MODEL_JSON)) if (m.template === 'trench-soldier') for (const b of m.bones || []) bones.add(b.id);
  for (const p of partList(library)) {
    const part = library.parts[p.slot][p.id];
    assert.ok(part.pieces.every((pc) => bones.has(pc.bone)), `${p.slot} ${p.id}`);
    if (!p.id.endsWith('-none')) assert.ok(compile({ parts: part.pieces }).count > 0, `${p.slot} ${p.id} has voxels`);
  }
});

test('poses: in-betweens, key timing, shifts, and effects on single frames', async () => {
  const walk = timelineFrames(template.timelines.walk);
  assert.equal(walk.length, 8);
  assert.deepEqual(walk[0].bones.thighL, template.timelines.walk.keys[0].bones.thighL);
  // A thigh swung forward carries the shin and the boot forward with it.
  const t = boneTransforms(template.skeleton, { bones: { thighL: [0, -30, 0] } });
  assert.ok(apply(t.shinL, [1, 4, 1])[0] > 4, 'the foot moves forward');
  // A shift moves the bone and its children without turning them.
  const s = boneTransforms(template.skeleton, { bones: { chest: [0, 0, 0, 0, 0, 3] } });
  assert.deepEqual(apply(s.head, [0, 0, 40]), [0, 0, 43]);
  // Keys land on the frames `at` names; effects sit on exactly the frames fx names.
  const shoot = timelineFrames(template.timelines.shoot);
  assert.deepEqual(shoot[2].bones.arms, template.timelines.shoot.keys[1].bones.arms);
  assert.deepEqual(shoot.map((p) => p.fx.join()), ['', '', '', 'flash', 'smoke:0', 'smoke:1', 'smoke:2', '']);
  const death = timelineFrames(template.timelines.death);
  assert.equal(death.length, 10);
  assert.deepEqual(death[9].bones.pelvis, template.timelines.death.keys[4].bones.pelvis);
});

for (const id of UNITS) {
  test(`${id}: the same pixels every time, matching the committed sheet`, async () => {
    const { u, frames } = await framesOf(id);
    const again = frames.walk ? 'walk' : Object.keys(frames)[0]; // a portal has no walk
    assert.deepEqual(renderUnit(u, { anims: [again] })[again], frames[again]);
    const { rows, index } = sheetOf(u, frames);
    const img = toRGBA(rows, u.palette);
    const committed = await readFile(join(repo, `forge/voxel/sheets/${id}.png`));
    // Pixels, not bytes: a sheet exported from the workshop in a browser squeezes differently.
    const got = decodePng(committed);
    const want = decodePng(pngOf(img));
    assert.ok(sameImage(got, want), 'run node tools/gen/forge-voxel.mjs to rebuild the sheets');
    assert.equal(committed[25], 3, 'an indexed PNG');
    const committedIndex = await json(`forge/voxel/sheets/${id}.json`);
    // The generator adds the image names (the sheet's and a player colour mask's), and a split unit's layer sheets and pivots.
    assert.deepEqual({ ...index, image: committedIndex.image, ...(committedIndex.split ? { split: committedIndex.split } : {}), ...(index.team ? { team: { ...index.team, image: committedIndex.team?.image } } : {}) }, committedIndex);
  });

  test(`${id}: every frame stays inside its box and uses only palette colours`, async () => {
    const { u, frames } = await framesOf(id);
    const letters = new Set(['.', ...Object.keys(u.palette)]);
    // Every unit has the five; WW1 soldiers also run, charge, reload, go prone and crawl; sea creatures rise out of the water and dive back under.
    // The ghost ship comes and goes through a portal and unloads riders; its portal only swirls, opens and closes.
    const SHIP = { ghostship: u.model.anims ? u.model.anims : ['idle', 'walk', 'arrive', 'depart', 'deploy', 'hurt', 'death'], ruler: u.model.anims || ['idle', 'walk', 'command', 'speak', 'hurt', 'kneel'], 'ancient-infantry': u.model.anims, 'line-infantry': u.model.anims || Object.keys(u.template.timelines), 'line-cavalry': u.model.anims || Object.keys(u.template.timelines), 'field-gun': u.model.anims || Object.keys(u.template.timelines), 'gun-limber': Object.keys(u.template.timelines) }[u.template.id]; // Napoleonic foot drill a whole set of moves of their own // rulers command, speak and kneel; their snow twins only idle
    assert.deepEqual(Object.keys(frames).slice(0, 5), SHIP ? SHIP.slice(0, 5) : ['trench-soldier', 'vehicle'].includes(u.template.id) ? ['idle', 'walk', 'shoot', 'hurt', 'death'] : ['idle', 'walk', 'attack', 'hurt', 'death']);
    const EXTRAS = { 'trench-soldier': ['run', 'charge', 'reload', 'prone', 'crawl'], sea: ['rise', 'dive'], serpent: ['rise', 'dive'], ghostship: (SHIP || []).slice(5) };
    // A unit may add moves of its own after the template's (the Iron Legion infantryman rises from prone).
    // A unit may also keep only some of them (model.anims: the Iron Legion officer neither charges nor crawls).
    const extras = SHIP ? SHIP.slice(5) : [...(EXTRAS[u.template.id] || []), ...Object.keys(u.model.timelines || {}).filter((a) => !(a in u.template.timelines))];
    assert.deepEqual(Object.keys(frames).slice(5), u.model.anims ? extras.filter((a) => u.model.anims.includes(a)) : extras);
    for (const [anim, dirs] of Object.entries(frames)) {
      const box = frameOf(u, anim);
      assert.equal(dirs.length, 8, `${anim}: 8 directions`);
      dirs.forEach((list, d) => list.forEach((f, i) => {
        const at = `${anim} ${DIR_NAMES[d]} ${i}`;
        assert.equal(f.clipped, 0, `${at}: nothing past the edge`);
        assert.equal(f.rows.length, box.h);
        for (const r of f.rows) { assert.equal(r.length, box.w); for (const ch of r) assert.ok(letters.has(ch), `${at}: ${ch} is a palette letter`); }
        assert.ok(/^[.s]*$/.test(f.rows[0]), `${at}: clear at the top`);
        assert.ok(f.rows.every((r) => /[.s]/.test(r[0]) && /[.s]/.test(r[r.length - 1])), `${at}: clear at the sides (a cast shadow may run off)`);
      }));
    }
  });

  test(`${id}: ${id.startsWith('ww1') ? 'the muzzle flashes, ' : ''}a hit lights him up, and he ends lying down`, async () => {
    const { u, frames } = await framesOf(id);
    if (!frames.hurt) return; // a portal is never hit
    const gun = !!frames.shoot;
    // A fire or frost aura flickers on every frame; the hit flash is judged without it.
    const calm = u.aura?.length ? renderUnit({ ...u, aura: [] }, { anims: ['hurt'] }) : frames;
    const count = (f, re) => (f.rows.join('').match(re) || []).length;
    // the first frame with a muzzle flash, from the unit's own shoot animation
    const fx = gun ? u.timelines.shoot.fx : {}; const fire = Number(Object.keys(fx).find((k) => fx[k].includes('flash') || fx[k].includes('spark') || fx[k].includes('blast'))); const small = (fx[fire] || []).includes('spark'); // a suppressed muzzle shows a smaller flash
    const masked = id.includes('gasman') || id.startsWith('ironlegion'); // white glass eyepieces (or a white armband disc) are part of the drawing
    const smoke = Number(Object.keys(fx).find((k) => fx[k].some((e) => e.startsWith('smoke'))));
    let flashes = 0; let smoky = 0;
    for (let d = 0; d < 8; d++) {
      const s = gun ? frames.shoot[d] : null;
      if (gun && !masked) assert.equal(count(s[0], /[yWO]/g), 0, `${DIR_NAMES[d]}: no flash before he fires`);
      if (gun && count(s[fire], /[yO]/g) >= (small ? 2 : 3)) flashes++;
      if (gun && (count(s[smoke + 1], /S/g) > 0 || count(s[smoke], /S/g) > 0)) smoky++;
      // The hit frame is lighter than the frame before.
      // How light the body is: the mean step along its colour ramps (0 darkest, 4 lightest).
      const light = (f) => { let sum = 0; let n = 0; for (const ch of f.rows.join('')) for (const r of ['01234', '56789', '#$%&*', '+=?@^', '~abcd', 'efghi']) { const k = r.indexOf(ch); if (k >= 0) { sum += k; n++; } } return sum / n; };
      assert.ok(light(calm.hurt[d][1]) > light(calm.hurt[d][0]) + 0.3, `${DIR_NAMES[d]}: the hit flash`);
    }
    // the flash shows in most facings; facing away, the body hides it
    if (gun) assert.ok(flashes >= 5, `a flash in ${flashes} of 8 facings`);
    // smoke after the shot in every facing but, at most, the one where he faces away (a big helmet can hide it)
    if (gun) assert.ok(smoky >= 7, `smoke in ${smoky} of 8 facings`);
    // In water a dying creature or a holed boat sinks: almost nothing is left above the surface.
    const body = (f) => f.rows.join('').replace(/[.swxW]/g, '').length;
    if (u.template.id === 'ruler') { for (const d of [0, 4]) { const top = (f) => f.rows.findIndex((r) => /[^.s]/.test(r)); assert.ok(top(frames.kneel[d].at(-1)) > top(frames.idle[d][0]) + 3, `${DIR_NAMES[d]}: kneeling, lower than standing`); } return; }
    // The ghost ship breaks up and sinks into its mist: the hull and masts are gone, the mist and a few shards stay.
    if (u.template.id === 'ghostship') { const tall = (f) => { const ys = f.rows.map((r, y) => (/[^.swxW]/.test(r) ? y : -1)).filter((y) => y >= 0); return Math.max(...ys) - Math.min(...ys); }; for (const d of [0, 4]) assert.ok(tall(frames.death[d].at(-1)) < tall(frames.idle[d][0]) * 0.5, `${DIR_NAMES[d]}: sunk into the mist`); return; }
    // A gun is wrecked, not laid down; a limber's team goes down in the traces: both judged by eye.
    if (['field-gun', 'gun-limber'].includes(u.template.id)) return;
    if (u.water) { for (const d of [0, 4]) assert.ok(body(frames.death[d].at(-1)) < body(frames.idle[d][0]) * 0.25, `${DIR_NAMES[d]}: sunk`); return; }
    // Beasts on four legs and flyers lie with legs or wings in the air: lower than they stood, and on the ground.
    const span = (f) => { const ys = f.rows.map((r, y) => (/[^.s]/.test(r) ? y : -1)).filter((y) => y >= 0); return [Math.min(...ys), Math.max(...ys)]; };
    if (['beast4', 'flyer', 'vehicle', 'building', 'cavalry', 'line-cavalry'].includes(u.template.id)) {
      for (const d of [0, 4]) { const [top, bottom] = span(frames.death[d].at(-1)); const [t0] = span(frames.idle[d][0]); assert.ok(top > t0 + 4, `${DIR_NAMES[d]}: down`); assert.ok(bottom <= frameOf(u, 'death').oy + 16, 'on the ground (a wing or leg may lie nearer)'); }
      return;
    }
    // Facing east or west he falls along the screen, so lying down he is wider than he is tall.
    for (const d of [0, 4]) {
      const f = frames.death[d].at(-1);
      const ys = f.rows.map((r, y) => (/[^.s]/.test(r) ? y : -1)).filter((y) => y >= 0);
      const xs = f.rows.flatMap((r) => [...r].map((ch, x) => (/[^.s]/.test(ch) ? x : -1))).filter((x) => x >= 0);
      const wide = Math.max(...xs) - Math.min(...xs); const tall = Math.max(...ys) - Math.min(...ys);
      assert.ok(wide > tall * (id.startsWith('witcher-witchers-brute') ? 1.3 : 1.6), `${DIR_NAMES[d]}: lying down (${wide} by ${tall})`); // the hulking witcher is as deep in the chest lying down as he is wide
      assert.ok(Math.max(...ys) <= frameOf(u, 'death').oy + 8, 'on the ground, not sunk through it');
    }
  });

  test(`${id}: the sheet and its index agree`, async () => {
    const { u, frames } = await framesOf(id);
    const { rows, index } = sheetOf(u, frames);
    // Format 3 when frames are shared, facings mirrored or player colours masked, else 2.
    assert.equal(index.format, index.mirror || index.team || Object.values(index.anims).some((a) => a.cols) ? 'sprite-forge-voxel-sheet/3' : 'sprite-forge-voxel-sheet/2');
    assert.equal(!!index.mirror, !!u.model.mirror);
    assert.equal(index.size.h, rows.length);
    assert.ok(rows.every((r) => r.length === index.size.w));
    assert.deepEqual(index.directions, DIR_NAMES);
    for (const [anim, a] of Object.entries(index.anims)) {
      assert.deepEqual(a.frame, { w: frameOf(u, anim).w, h: frameOf(u, anim).h });
      for (let d = 0; d < 8; d++) for (let i = 0; i < a.length; i++) {
        const r = frameRect(index, anim, d, i);
        assert.ok(r.x + r.w <= index.size.w && r.y + r.h <= index.size.h);
        const cut = rows.slice(r.y, r.y + r.h).map((row) => row.slice(r.x, r.x + r.w));
        // A mirrored facing is its east-half partner, drawn flipped by the game.
        const src = r.flip ? DIR_NAMES.indexOf(index.mirror[DIR_NAMES[d]]) : d;
        assert.deepEqual(cut, frames[anim][src][i].rows, `${anim} ${d} ${i}`);
      }
    }
  });
}

test('directions: names, 16 as an option, and movement on the squashed ground', async () => {
  assert.equal(dirNames(16).length, 16);
  assert.equal(dirNames(16)[4], 'S');
  const u = await unit('ww1-germany-rifleman', { directions: 16 });
  const sixteen = renderUnit(u, { anims: ['idle'] }).idle;
  assert.equal(sixteen.length, 16);
  assert.ok(sixteen.flat().every((f) => f.clipped === 0));
  // Every other one of the 16 is one of the 8.
  const eight = (await framesOf('ww1-germany-rifleman')).frames.idle;
  for (let d = 0; d < 8; d++) assert.deepEqual(sixteen[d * 2][0].rows, eight[d][0].rows);
  assert.equal(sheetOf(u, { idle: sixteen }).index.directions.length, 16);
  // Screen movement: down-right at 2:1 is south-east on the ground.
  assert.equal(directionFor(1, 0), 0); assert.equal(directionFor(2, 1), 1); assert.equal(directionFor(0, 1), 2);
  assert.equal(directionFor(-1, 0), 4); assert.equal(directionFor(0, -1), 6); assert.equal(directionFor(2, -1), 7);
  assert.equal(directionFor(1, 1), 1); assert.equal(directionFor(0, 1, 16), 4);
});

test('the loader draws the right part of the sheet, and one-off animations hold their last frame', async () => {
  const index = await json('forge/voxel/sheets/ww1-france-poilu.json');
  const calls = [];
  const u = unitFrom(index, 'IMG');
  u.draw({ drawImage: (...a) => calls.push(a) }, 'death', 'SW', 99, 100, 200, 2);
  const a = index.anims.death;
  assert.deepEqual(calls[0], ['IMG', (a.length - 1) * a.frame.w, a.y + 3 * a.frame.h, a.frame.w, a.frame.h, 100 - a.origin.x * 2, 200 - a.origin.y * 2, a.frame.w * 2, a.frame.h * 2]);
  assert.equal(u.dirs, 8);
  assert.equal(frameAt(index, 'walk', index.anims.walk.ms * 9), 1);
  assert.equal(frameAt(index, 'death', 1e6), a.length - 1);
  assert.deepEqual(u.anims, ['idle', 'walk', 'shoot', 'hurt', 'death', 'run', 'charge', 'reload', 'prone', 'crawl']);
  const sword = unitFrom(await json('forge/voxel/sheets/witcher-redania-infantry.json'), 'IMG');
  assert.deepEqual(sword.anims, ['idle', 'walk', 'attack', 'hurt', 'death']);
  const list = await json('forge/voxel/sheets/index.json');
  assert.deepEqual(list.units.map((x) => x.id), MODELS);
});

test('light comes from the top left: turned 45 degrees, the left face is lit and the right in shade', () => {
  const ramps = rampsOf({ clothA: { letters: '56789' } });
  const c = compile({ parts: [{ bone: 'b', shapes: [{ box: [-4, -4, 0, 4, 4, 8], c: '7' }] }] });
  const f = renderFrame(c, { bones: [{ id: 'b', joint: [0, 0, 0] }] }, ramps, {}, { dir: 1, frame: { w: 32, h: 32, ox: 16, oy: 26 }, shadow: false });
  const row = f.rows[22];
  assert.equal(row[11], '8', 'the left face is lit');
  assert.equal(row[21], '7', 'the right face is a step darker');
  assert.ok(f.rows.join('').split('').every((ch) => '.K78'.includes(ch)), 'nothing outside the ramp');
});

test('PNGs: indexed when there are few colours, full colour otherwise', () => {
  const few = { w: 2, h: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]) };
  assert.equal(pngOf(few)[25], 3);
  const many = { w: 300, h: 1, data: new Uint8ClampedArray(1200).map((_, i) => (i % 4 === 3 ? 255 : i % 4 === 1 ? Math.floor(i / 1024) : Math.floor(i / 4) % 256)) };
  assert.equal(pngOf(many)[25], 6);
});

test('a unit can carry its own copy of a part, and mirroring twice changes nothing', async () => {
  const model = await json('forge/voxel/models/ww1-germany-rifleman.json');
  const helmet = structuredClone(library.parts.headgear.stahlhelm);
  helmet.pieces[0].shapes.push({ at: [0, 0, 46], c: 'K' });
  const own = { ...model, ownParts: { headgear: { stahlhelm: helmet } } };
  assert.equal(resolve(own, library).parts.find((p) => p.id.startsWith('headgear')).shapes.length, helmet.pieces[0].shapes.length);
  assert.equal(partsFor(own, library, 'headgear').stahlhelm, helmet);
  assert.ok(partsFor(own, library, 'headgear').adrian, 'the library parts are still offered');
  // (to 6 places: a few script-made parts carry floating-point crumbs such as -3.6399999999999997)
  const r6 = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)));
  for (const lb of Object.values(libraries)) for (const slot of lb.slots) for (const p of Object.values(lb.parts[slot])) assert.deepEqual(r6(mirrorPart(mirrorPart(p))), r6(p));
  // A mirrored shape fills the mirror-image voxels: y becomes -y.
  for (const sh of [{ box: [0, 2, 0, 1, 4, 1], c: '7' }, { ell: [0, 2.3, 5, 2, 1.5, 2], c: '7' }, { rod: [0, 1, 0, 4, 3.5, 2], r: 0.8, c: '7' }, { at: [1, 3, 2], c: '7' }]) {
    const a = compile({ parts: [{ bone: 'b', shapes: [sh] }] }).voxels.map((v) => `${v.x},${-v.y},${v.z}`).sort();
    const b = compile({ parts: [{ bone: 'b', shapes: [mirrorShape(sh)] }] }).voxels.map((v) => `${v.x},${v.y},${v.z}`).sort();
    assert.deepEqual(b, a, JSON.stringify(sh));
  }
  // Left and right bones swap.
  assert.deepEqual(mirrorPart(library.parts.legs.puttees).pieces.map((p) => p.bone), ['thighR', 'thighL', 'shinR', 'shinL']);
});

test('every part in each library fits in the frame on a soldier, in every army that lends its colours', async () => {
  for (const [t, id] of [['trench-soldier', 'ww1-germany-rifleman'], ['man-at-arms', 'witcher-redania-infantry'], ['beast', 'witcher-monsters-ghoul'], ['flyer', 'witcher-monsters-fleder'], ['beast4', 'witcher-monsters-griffin'], ['sea', 'witcher-monsters-siren'], ['serpent', 'witcher-monsters-serpent'], ['boat', 'witcher-skellige-longship'], ['vehicle', 'ww1-france-light-tank'], ['building', 'ww1-france-farmhouse'], ['cavalry', 'witcher-redania-knight']]) {
    const tbones = new Set(templates[t].skeleton.bones.map((b) => b.id));
    for (const p of partList(libraries[t])) {
      const part = libraries[t].parts[p.slot][p.id];
      // A part made for one unit's own rig (free arms on armR and armL, a holstered pistol on its own bone, a
      // long rifle for the large frame) is checked on a unit that wears it, with that unit's bones and frame.
      const need = part.pieces.map((pc) => pc.bone).filter((b) => !tbones.has(b));
      const rigged = (m) => need.every((b) => (MODEL_JSON[m].bones || []).some((x) => x.id === b));
      const owners = (USERS[t][`${p.slot}/${p.id}`] || []).concat(need.length ? Object.keys(MODEL_JSON).filter((m) => MODEL_JSON[m].template === t && rigged(m)) : []);
      const where = need.length && owners.length ? owners[0] : null;
      const bones = new Set([...tbones, ...owners.flatMap((o) => (MODEL_JSON[o].bones || []).map((b) => b.id))]);
      assert.ok(part.pieces.every((pc) => bones.has(pc.bone)), `${t}: ${p.slot} ${p.id} hangs on the template's bones, or on bones a unit that wears it adds`);
      const fits = async (mid) => {
        const m = MODEL_JSON[mid]; const u = await unit(mid, { parts: { ...m.parts, [p.slot]: p.id }, style: 'classic' }); // the fit is the same in either look, and classic is quicker
        const fr = renderUnit(u, { anims: ['idle', Object.keys(u.timelines).includes('attack') ? 'attack' : 'shoot'] });
        return Object.values(fr).flat(2).every((f) => f.clipped === 0);
      };
      const ok = where ? await fits(where) : (await fits(id)) || (owners.length > 0 && await fits(owners[0]));
      assert.ok(ok, `${t}: ${p.slot} ${p.id}`);
    }
  }
  const base = await json('forge/voxel/models/ww1-germany-rifleman.json');
  // A medieval army has no smoke or orange of its own; the workshop fills them in.
  const medieval = { ...(await json('forge/presets/packs/medieval.json')) };
  const u = prepare(base, template, medieval, library);
  for (const ch of ['O', 'S', 'y', 'W', 'K', 's']) assert.ok(u.palette[ch], ch);
});

test('large size: half as big again, still inside the frame, with a bigger shadow', async () => {
  const std = await unit('ww1-france-poilu');
  const big = await unit('ww1-france-poilu', { size: 'large' });
  assert.deepEqual([big.frame.w, big.frame.h], [84, 90]);
  assert.deepEqual([frameOf(big, 'death').w, frameOf(big, 'death').h], [114, 105]);
  assert.equal(big.scale, 1.5);
  const small = await unit('ww1-france-poilu', { size: 'small' });
  assert.deepEqual([small.frame.w, small.frame.h], [42, 45]);
  assert.ok(renderUnit(small, { anims: ['idle', 'death'] }).idle.flat().every((f) => f.clipped === 0));
  const fr = renderUnit(big, { anims: ['idle', 'death'] });
  assert.ok(Object.values(fr).flat(2).every((f) => f.clipped === 0));
  const filled = (f) => f.rows.join('').replace(/[.s]/g, '').length;
  assert.ok(filled(fr.idle[1][0]) > filled(renderOne(std, 'idle', 1, 0)) * 2);
  assert.deepEqual(renderOne(std, 'walk', 3, 5).rows, (await framesOf('ww1-france-poilu')).frames.walk[3][5].rows);
});

test('PNGs written in the browser hold the same pixels as the tool\'s', async () => {
  const { u, frames } = await framesOf('ww1-france-poilu');
  const img = toRGBA(sheetOf(u, { idle: frames.idle }).rows, u.palette);
  const browser = await pngInBrowser(img);
  assert.ok(sameImage(decodePng(Buffer.from(browser)), decodePng(pngOf(img))));
});

test('export to a repo: images go as bytes, unchanged files are left alone, text files can be read', async () => {
  const files = {};
  const fake = async (url, opts = {}) => {
    const path = decodeURIComponent(url.split('/contents/')[1].split('?')[0]);
    if (opts.method === 'PUT') { files[path] = JSON.parse(opts.body).content; return { ok: true, status: 201, json: async () => ({ commit: { html_url: 'x' } }) }; }
    if (!files[path]) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ sha: 'abc', content: files[path].replace(/(.{60})/g, '$1\n') }) };
  };
  const target = { owner: 'o', repo: 'r', branch: 'main', token: 't' };
  const png = new Uint8Array([137, 80, 78, 71, 0, 255, 1]);
  const first = await commitFiles(target, [{ path: 'a/s.png', bytes: png }, { path: 'a/s.json', text: '{"é":1}' }], { fetchImpl: fake });
  assert.deepEqual(first.map((r) => r.action), ['created', 'created']);
  assert.deepEqual([...Buffer.from(files['a/s.png'], 'base64')], [...png]);
  const again = await commitFiles(target, [{ path: 'a/s.png', bytes: png }, { path: 'a/s.json', text: '{"é":1}' }], { fetchImpl: fake });
  assert.deepEqual(again.map((r) => r.action), ['unchanged', 'unchanged']);
  assert.equal(await readText(target, 'a/s.json', { fetchImpl: fake }), '{"é":1}');
  assert.equal(await readText(target, 'a/none.json', { fetchImpl: fake }), null);
});

test('stretch makes dwarves short and broad and jarls big; an aura burns on every frame', async () => {
  const man = await unit('witcher-redania-infantry'); const dwarf = await unit('witcher-mahakam-axeman'); const jarl = await unit('witcher-skellige-jarl-sea');
  const tall = (u) => { const f = renderOne(u, 'idle', 1, 0); const top = f.rows.findIndex((r) => /[^.]/.test(r)); return frameOf(u, 'idle').oy - top; };
  assert.deepEqual(dwarf.stretch, [1.16, 1.16, 0.76]);
  assert.ok(tall(dwarf) < tall(man) * 0.85, `a dwarf stands ${tall(dwarf)} against ${tall(man)}`);
  assert.ok(tall(jarl) > tall(man), `a jarl stands ${tall(jarl)} against ${tall(man)}`);
  const zealot = await unit('witcher-church-zealot'); assert.deepEqual(zealot.aura, ['fire']);
  const plain = { ...zealot, aura: [] };
  const lit = renderOne(zealot, 'idle', 1, 0).rows.join(''); const dark = renderOne(plain, 'idle', 1, 0).rows.join('');
  assert.notEqual(lit, dark);
  assert.notEqual(renderOne(zealot, 'idle', 1, 0).rows.join(''), renderOne(zealot, 'idle', 1, 1).rows.join(''));
});

test('a game module: the Woodland sprite functions, isometric or from the side, loads in a game (here in Node)', async () => {
  const { moduleEntry, gameModule } = await import('../../forge/voxel/core/module.js');
  const { sideView } = await import('../../forge/voxel/core/unit.js');
  for (const side of [false, true]) {
    const entries = [];
    for (const id of ['witcher-redania-infantry', 'witcher-hunt-hound']) {
      let u = await unit(id, { size: 'small' }); if (side) u = sideView(u);
      const frames = renderUnit(u); const { rows, index } = sheetOf(u, frames);
      entries.push(moduleEntry(id.split('-').slice(2).join('-'), u, frames, index, pngOf(toRGBA(rows, u.palette)), { side }));
    }
    const text = gameModule('Test', entries, { side });
    const m = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
    assert.deepEqual(m.unitIds(), ['infantry', 'hound']);
    assert.equal(m.DIRECTIONS, side ? 1 : 8);
    const d = m.dims('infantry');
    assert.deepEqual([d.bodyW, d.bodyH, d.px], [24, 32, 8], 'the Woodland soldier body at the small size');
    assert.ok(d.ox >= 0 && d.oy >= 0 && d.w > 0 && d.h > 0);
    assert.equal(m.animLen('infantry', 'attack'), 8);
    assert.equal(m.unitInfo('hound').name, 'Hound of the Wild Hunt');
    assert.equal(m.directionFor(10, 0), 0); assert.equal(m.directionFor(0, 0), -1);
    assert.equal(m.idleHref('infantry', 0), null, 'no page to cut frames on in Node');
    await m.ready;
  }
  // Side view: one facing, frames taller at the top for the lower camera.
  const u = await unit('ww1-germany-rifleman'); const s = sideView(u);
  assert.equal(s.directions, 1); assert.ok(frameOf(s, 'idle').h > frameOf(u, 'idle').h);
  const f = renderUnit(s, { anims: ['idle'] }).idle;
  assert.equal(f.length, 1); assert.ok(f[0][0].rows.some((r) => /[^.s]/.test(r)));
});

test('smaller sheets: held poses are stored once, and the west half can be mirrored from the east', async () => {
  const u = await unit('ww1-france-poilu'); const frames = renderUnit(u);
  const plain = sheetOf(u, frames, { share: false }); const shared = sheetOf(u, frames);
  assert.equal(plain.index.format, 'sprite-forge-voxel-sheet/2');
  assert.ok(shared.index.size.w <= plain.index.size.w);
  for (const [a, x] of Object.entries(shared.index.anims)) if (x.cols) x.cols.forEach((c, i) => assert.deepEqual(frames[a][1][x.cols.indexOf(c)].rows, frames[a][1][i].rows, `${a} ${i} shares a column with an identical frame`));
  const m = sheetOf(u, frames, { mirror: true });
  assert.deepEqual(m.index.rows, ['E', 'SE', 'S', 'N', 'NE']);
  assert.deepEqual(m.index.mirror, { SW: 'SE', W: 'E', NW: 'NE' });
  assert.equal(m.rows.length * 8, shared.rows.length * 5, 'five rows of facings instead of eight');
  const r = frameRect(m.index, 'walk', 'W', 2); const e = frameRect(m.index, 'walk', 'E', 2);
  assert.equal(r.flip, true); assert.equal(r.y, e.y); assert.equal(r.ox, r.w - e.ox);
  assert.deepEqual(mirrorPlan(16).keep, [0, 1, 2, 3, 4, 12, 13, 14, 15]);
  // The loader draws a mirrored facing flipped, its feet still at (x, y).
  const calls = []; const ctx = { save: () => calls.push('save'), restore: () => calls.push('restore'), translate: (...a) => calls.push(['translate', ...a]), scale: (...a) => calls.push(['scale', ...a]), drawImage: (...a) => calls.push(['draw', ...a]) };
  unitFrom(m.index, 'IMG').draw(ctx, 'walk', 'W', 2, 100, 200, 2);
  assert.deepEqual(calls[1], ['translate', 100 + e.ox * 2, 200 - e.oy * 2]);
  assert.deepEqual(calls[2], ['scale', -1, 1]);
});

test('the rendered look: finer voxels, smooth normals, darker creases, edges in each colour\'s own shade', async () => {
  const classic = await unit('witcher-redania-knight', { style: 'classic' }); const rendered = await unit('witcher-redania-knight', { style: 'rendered' });
  assert.equal(rendered.compiled.detail, 2);
  assert.ok(rendered.compiled.count > classic.compiled.count * 6, 'each voxel becomes eight');
  assert.ok(rendered.compiled.voxels.every((v) => !v.n || Math.abs(Math.hypot(...v.n) - 1) < 1e-9));
  assert.ok(rendered.compiled.voxels.some((v) => v.ao > 0.3), 'some creases');
  const a = renderOne(classic, 'idle', 1, 0); const b = renderOne(rendered, 'idle', 1, 0);
  const inks = (f) => (f.rows.join('').match(/K/g) || []).length;
  assert.ok(inks(b) < inks(a) / 4, `the ink outline gives way to darker shades (${inks(a)} to ${inks(b)})`);
  // The figure stays the same size and stands on the same spot.
  const box = (f) => { const ys = f.rows.map((r, y) => (/[^.s]/.test(r) ? y : -1)).filter((y) => y >= 0); return [Math.min(...ys), Math.max(...ys)]; };
  const [t0, b0] = box(a); const [t1, b1] = box(b);
  assert.ok(Math.abs(t0 - t1) <= 2 && Math.abs(b0 - b1) <= 2, `${t0}-${b0} against ${t1}-${b1}`);
  // A custom look: no edges at all (the only ink left is painted on, like the helm's eye slit).
  const bare = await unit('witcher-redania-knight', { style: { detail: 1, smooth: true, edges: 'none' } });
  assert.ok(inks(renderOne(bare, 'idle', 1, 0)) < inks(a) / 10);
});

test('player colours: a mask where the team colour shows, repainted in any player\'s ramp', async () => {
  const { teamMask, TEAM_GREYS } = await import('../../forge/voxel/core/unit.js');
  const { recolour, teamRamp } = await import('../../forge/voxel/core/sheet.js');
  const u = await unit('witcher-redania-infantry', { team: 'clothA' });
  const frames = renderUnit(u, { anims: ['idle'] }); const { rows, index } = sheetOf(u, frames);
  assert.deepEqual(index.team, { role: 'clothA', letters: '56789' });
  assert.equal(index.format, 'sprite-forge-voxel-sheet/3');
  const mask = teamMask(rows, 'clothA'); const base = toRGBA(rows, u.palette);
  let painted = 0;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const k = '56789'.indexOf(ch); const i = (y * mask.w + x) * 4; if (k >= 0) { painted++; assert.equal(mask.data[i], TEAM_GREYS[k]); } else assert.equal(mask.data[i + 3], 0); }));
  assert.ok(painted > 100, 'the red tabard is team coloured');
  const blue = recolour(Uint8ClampedArray.from(base.data), mask.data, '#2050c0');
  const ramp = teamRamp('#2050c0');
  for (let i = 0; i < blue.length; i += 4) {
    if (!mask.data[i + 3]) assert.equal(blue[i], base.data[i]);
    else assert.ok(ramp.some((c) => c[0] === blue[i] && c[1] === blue[i + 1] && c[2] === blue[i + 2]));
  }
  assert.ok(ramp.every((c, k) => !k || c[2] >= ramp[k - 1][2]), 'dark to light');
});

test('layers: a tank\'s hull and turret as two sheets, the turret drawn on its pivot facing its own way', async () => {
  const { layersOf } = await import('../../forge/voxel/core/unit.js');
  const { layered } = await import('../../forge/voxel/loader.js');
  const u = await unit('ww1-france-light-tank'); const split = layersOf(u);
  assert.equal(split.name, 'turret');
  assert.ok(split.base.compiled.voxels.every((v) => !['turret', 'gun'].includes(v.bone)));
  assert.ok(split.layer.compiled.voxels.length > 0 && split.layer.compiled.voxels.every((v) => ['turret', 'gun'].includes(v.bone)));
  assert.equal(split.base.compiled.voxels.length + split.layer.compiled.voxels.length, u.compiled.voxels.length);
  assert.deepEqual(split.pivots[0], [2, 0], 'the turret sits 2 voxels ahead of the middle, facing east');
  // Hull and turret together, both facing the same way, make the whole tank's picture.
  const whole = renderOne(u, 'idle', 1, 0).rows; const hull = renderOne(split.base, 'idle', 1, 0).rows; const top = renderOne(split.layer, 'idle', 1, 0).rows;
  const solid = (r) => r.join('').replace(/[.s]/g, '').length;
  assert.ok(solid(hull) < solid(whole) && solid(top) < solid(whole) && solid(hull) + solid(top) >= solid(whole));
  // The committed index points to both sheets.
  const index = await json('forge/voxel/sheets/ww1-france-light-tank.json');
  assert.equal(index.split.base, 'ww1-france-light-tank-base');
  // Drawing: hull facing east, turret facing south; the turret moves by the difference of pivots.
  const calls = []; const fake = (name) => ({ draw: (...a) => calls.push([name, ...a.slice(1)]) });
  layered(index.split, fake('base'), fake('layer')).draw({}, 'idle', 0, 2, 0, 100, 200, 2);
  assert.deepEqual(calls[0], ['base', 'idle', 0, 0, 100, 200, 2]);
  assert.deepEqual(calls[1], ['layer', 'idle', 2, 0, 100 + (2 - 0) * 2, 200 + (0 - 1) * 2, 2]);
});

test('buildings: built course by course, and collapsing into a heap of rubble', async () => {
  const u = await unit('ww1-france-farmhouse'); const f = renderUnit(u, { anims: ['walk', 'death', 'idle'] });
  const solid = (fr) => fr.rows.join('').replace(/[.sS]/g, '').length;
  const top = (fr) => fr.rows.findIndex((r) => /[^.sS]/.test(r));
  const build = f.walk[1];
  assert.ok(solid(build[0]) < solid(build[9]) * 0.05, 'nothing built at first');
  for (let i = 1; i < build.length; i++) assert.ok(solid(build[i]) >= solid(build[i - 1]) - 4, `frame ${i} has no less than the one before`);
  assert.ok(Math.abs(solid(build.at(-1)) - solid(f.idle[1][0])) < 30, 'finished, it looks as it stands (but for chimney smoke)');
  const end = f.death[1].at(-1);
  assert.ok(solid(end) > 40 && top(end) > top(f.idle[1][0]) + 12, 'a low heap of rubble is left');
});

test('secondary motion: a cloak and plume swing after the body, and a mount carries every man-at-arms part', async () => {
  const { posesOf } = await import('../../forge/voxel/core/unit.js');
  const u = await unit('witcher-redania-knight');
  assert.equal(u.template.id, 'cavalry');
  const walk = posesOf(u, 'walk'); const idle = posesOf(u, 'idle');
  // Nobody posed the cloak, yet it moves: streaming back while riding, hanging at rest.
  assert.ok(walk.every((p) => p.bones.cape[1] > 5), 'blown back at a trot');
  const swing = walk.map((p) => p.bones.cape[1]);
  assert.ok(Math.max(...swing) - Math.min(...swing) > 1, 'and swinging with the stride');
  assert.ok(idle.every((p) => Math.abs(p.bones.cape[1]) < walk[0].bones.cape[1]), 'less at rest');
  assert.ok(walk.some((p) => p.bones.plume[1] !== 0), 'the plume nods');
  // Hand-posed keys still apply: follow adds to them.
  const t = structuredClone(u.timelines.idle); t.keys[0].bones.cape = [0, 0, 30];
  assert.equal(posesOf(u, 'idle', t)[0].bones.cape[2], 30);
  // The rider's slots are the man-at-arms', part for part.
  const cav = libraries.cavalry; const mam = libraries['man-at-arms'];
  for (const slot of mam.slots) assert.deepEqual(Object.keys(cav.parts[slot]), Object.keys(mam.parts[slot]), slot);
  assert.ok(['horse-legs', 'horse-body', 'horse-head', 'horse-tail', 'tack'].every((s) => cav.slots.includes(s)));
});

// ---- Woodland pieces: buildings, forts, tokens, markers, flags and the build and destroy effects.
const FACTIONS7 = ['nilfgaard', 'redania', 'scoiatael', 'guilds', 'church', 'mahakam', 'skellige'];
const WOODLAND = {
  flags: FACTIONS7.flatMap((f) => [`flag-${f}`, `flag-${f}-left`]),
  buildings: ['nil-lumber-camp', 'nil-forge', 'nil-barracks', 'nil-palace', 'red-outpost', 'sco-camp-village', 'sco-camp-town', 'sco-camp-city', 'gld-house-village', 'gld-house-town', 'gld-house-city', 'chu-temple', 'mah-forge', 'mah-hall', 'ske-longhall', ...FACTIONS7.map((f) => `fort-${f}`)],
  tokens: ['nil-timber', 'ske-raiders', 'ske-fire', 'mah-shaft'], // the insurgency token is two units put together when the module is made
  markers: ['ruin-farm', 'ruin-tower', 'ruin-castle', 'ruin-cave', 'ruin-mine', 'ruin-shrine', 'bounty'],
  fx: ['build', 'destroy'].flatMap((k) => ['s', 'm', 'l'].map((s) => `fx-${k}-${s}`)),
};
test('Woodland pieces: every one the brief asks for, each with a snow twin (the rift, the White Frost and the flags have none)', () => {
  const want = [...WOODLAND.flags, ...[...WOODLAND.buildings, ...WOODLAND.tokens, ...WOODLAND.markers, ...WOODLAND.fx].flatMap((k) => [k, `${k}-snow`]), 'rift', 'frost'].map((k) => `woodland-${k}`).sort();
  assert.deepEqual(PIECES.filter((id) => id.startsWith('woodland-')), want);
});
const LOOKS9 = ['dragon', 'blue', 'kestrel', 'mahakam', 'amell', 'tochair', 'fiery', 'skellige'];
test('world map scenery: the ids the world map asks for, every range in four peak shapes and three snow states, hills and trees in every season, the map buildings and farms, and the extras', () => {
  const want = [...LOOKS9.flatMap((l) => [0, 1, 2, 3].flatMap((k) => ['bare', 'cap', 'snow'].map((s) => `${l}-${k}-${s}`))), ...['bare', 'cap', 'snow'].map((s) => `gorgon-${s}`),
    ...[0, 1, 2].flatMap((k) => ['spring', 'summer', 'autumn', 'winter'].map((s) => `hill-${k}-${s}`)),
    ...['broad-0', 'broad-1'].flatMap((t) => ['spring', 'summer', 'autumn', 'autumn-rust', 'autumn-late', 'winter'].map((s) => `${t}-${s}`)),
    ...['old', 'birch', 'willow'].flatMap((t) => ['spring', 'summer', 'autumn', 'winter'].map((s) => `${t}-${s}`)),
    'pine-0-green', 'pine-0-snow', 'pine-1-green', 'pine-1-snow', 'dead-green', 'dead-snow',
    ...['capital', 'capital-red', 'capital-north', 'city', 'city-red', 'palace', 'manor', 'fort', 'mage-tower', 'temple', 'villa', 'witcher-keep', 'ruins', 'elven-ruins', 'elven-spires', 'great-tree', 'dwarf-gate', 'prison', 'sk-castle', 'longhouse',
      'house', 'house-slate', 'townhouse', 'townhouse-blue', 'cottage', 'hut', 'windmill', 'well', 'hay', 'farmstead'].flatMap((b) => [b, `${b}-snow`]),
    ...['spring', 'summer', 'autumn', 'winter'].flatMap((s) => ['wheat', 'greens', 'plough'].flatMap((c) => ['s', 'l'].map((z) => `farm-${c}-${z}-${s}`))),
    // the extras: water features, Novigrad, landmarks and ground props, the living layer
    'sedna-whirlpool', 'bridge-wood-h', 'bridge-wood-h-snow', 'bridge-wood-v', 'bridge-wood-v-snow', 'bridge-stone-h', 'bridge-stone-h-snow', 'bridge-stone-v', 'bridge-stone-v-snow', 'jetty-h', 'jetty-h-snow', 'jetty-v', 'jetty-v-snow', 'fishing-boat-white', 'fishing-boat-red', 'water-mill', 'water-mill-snow', 'novigrad-keep', 'novigrad-keep-snow', 'novigrad-cathedral', 'novigrad-cathedral-snow', 'novigrad-harbour', 'novigrad-harbour-snow', 'novigrad-house-red', 'novigrad-house-red-snow', 'novigrad-house-blue', 'novigrad-house-blue-snow', 'novigrad-house-slate', 'novigrad-house-slate-snow', 'novigrad-house-brown', 'novigrad-house-brown-snow', 'quay-straight', 'quay-straight-snow', 'quay-corner', 'quay-corner-snow', 'citywall-straight', 'citywall-straight-snow', 'citywall-corner', 'citywall-corner-snow', 'citywall-gatehouse', 'citywall-gatehouse-snow', 'bald-mountain', 'bald-mountain-snow', 'hanged-tree', 'hanged-tree-snow', 'signpost', 'signpost-snow', 'shrine', 'shrine-snow', 'reeds', 'reeds-snow', 'bog-pool', 'bog-pool-snow', 'stump', 'stump-snow', 'dune', 'dry-rock', 'dry-shrub', 'orchard-spring', 'orchard-summer', 'orchard-autumn', 'orchard-winter', 'meadow-spring', 'meadow-summer', 'vines-spring', 'vines-summer', 'vines-autumn', 'vines-winter', 'paddock', 'paddock-snow', 'ship-cog', 'ship-carrack', 'ship-longship', 'crow', 'gull', 'dragon'].map((k) => `world-${k}`).sort();
  // Atlas's own map art (world-district-*, world-res-*) is checked in test/render/forgeArt.test.js.
  assert.deepEqual(PIECES.filter((id) => id.startsWith('world-') && !/^world-(district|res)-/.test(id)), want);
});
for (const id of PIECES) {
  test(`${id}: one facing, inside its frame, matching the committed sheet, with its spots`, async () => {
    const { u, frames } = await framesOf(id);
    const key = id.replace(/^(woodland|world)-/, '');
    const world = id.startsWith('world-');
    const anims = world ? (key === 'dragon' ? ['walk', 'idle', 'attack'] : ['walk', 'idle']) : key.startsWith('fx-build') ? ['build'] : key.startsWith('fx-destroy') ? ['destroy'] : ['idle'];
    assert.deepEqual(Object.keys(frames), anims);
    for (const [a, dirs] of Object.entries(frames)) {
      assert.equal(dirs.length, 1, 'seen from one side only; a game mirrors it');
      dirs[0].forEach((f, i) => assert.equal(f.clipped, 0, `${a} ${i}: nothing past the edge`));
    }
    const { rows } = sheetOf(u, frames);
    assert.ok(sameImage(decodePng(await readFile(join(repo, `forge/voxel/sheets/${id}.png`))), decodePng(pngOf(toRGBA(rows, u.palette)))), 'run node tools/gen/forge-voxel.mjs');
    const spots = spotsOf(u);
    const faction = !world && !key.startsWith('flag') && !key.startsWith('fx-') && !key.startsWith('ruin') && !['rift', 'frost', 'bounty', 'bounty-snow'].includes(key);
    // World map castles mark where the map flies its banner; faction pieces where their flag is pinned.
    if (world) assert.equal(!!spots.flag, /^(capital|city(-|$)|palace|manor|fort(-|$)|sk-castle|novigrad-keep)/.test(key));
    else assert.equal(!!spots.flag, faction, faction ? 'a faction piece marks where its flag is pinned' : 'no flag');
    // Every spot falls inside the frame.
    const box = frameOf(u, anims[0]);
    for (const p of Object.values(spots).flatMap((v) => (Array.isArray(v[0]) ? v : [v]))) assert.ok(box.ox + p[0] >= 0 && box.ox + p[0] < box.w && box.oy + p[1] >= 0 && box.oy + p[1] <= box.h, `${JSON.stringify(p)} inside`);
    // Snow lies on the snow twins (white letters P Q R T U), and never on the plain ones.
    const snowy = (rows.join('').match(/[PQRTU]/g) || []).length;
    // Scenery's snow is lighter (a bare winter tree has a little along its branches).
    if (/-(snow|cap|winter)$/.test(key)) assert.ok(snowy > (world ? 0 : 40), `${snowy} snow pixels`); else assert.equal(snowy, 0);
  });
}
test('flags: the cloth blows right or left from the pole, the emblem the same way round in both, waving through 8 frames', async () => {
  for (const f of FACTIONS7) {
    const right = await framesOf(`woodland-flag-${f}`); const left = await framesOf(`woodland-flag-${f}-left`);
    const side = (fr, u) => { let l = 0; let r = 0; fr.rows.forEach((row) => [...row].forEach((ch, x) => { if ('56789'.includes(ch)) { if (x > u.frame.ox) r++; else l++; } })); return [l, r]; };
    const [rl, rr] = side(right.frames.idle[0][0], right.u); const [ll, lr] = side(left.frames.idle[0][0], left.u);
    assert.ok(rr > rl * 5 && ll > lr * 5, `${f}: blows right, then left`);
    assert.equal(right.frames.idle[0].length, 8);
    assert.notDeepEqual(right.frames.idle[0][0].rows, right.frames.idle[0][4].rows, 'it waves');
    // Both carry the emblem drawn the same way: the parts list the same grid of emblem voxels, column for column.
    const lib = libraries.flag.parts.cloth; const grid = (p) => p.pieces.flatMap((pc) => pc.shapes).filter((s) => s.c === 'g').map((s) => `${Math.abs(s.at[0])},${s.at[2]}`);
    const g = (p, side) => grid(p).map((k) => { const [x, z] = k.split(',').map(Number); return `${side > 0 ? x : 14 - x},${z}`; }).sort();
    assert.deepEqual(g(lib[f], 1), g(lib[`${f}-left`], -1), `${f}: the emblem reads the same way`);
  }
});
test('pieces: spots are measured from the foot, effects can be sent to any anchor, a dust cloud grows, and a model can keep only some animations', async () => {
  const u = await unit('woodland-nil-forge');
  // A spot on the ground at the origin is the foot; straight up goes up the screen.
  const at = (p) => spotsOf({ ...u, model: { ...u.model, spots: { p } } }).p;
  assert.deepEqual(at([0, 0, 0]), [0, 0]);
  assert.deepEqual(at([0, 0, 10]), [0, -Math.round(10 * Math.cos(Math.PI / 6) * u.scale)]);
  assert.equal(u.directions, 1); assert.equal(u.yaw, 45);
  // smoke@name draws the smoke at that anchor instead of the muzzle.
  const ramps = rampsOf({ clothA: { letters: '56789' } });
  const c = compile({ parts: [{ bone: 'b', shapes: [{ box: [-2, -2, 0, 2, 2, 2], c: '7' }] }] });
  const sk = { bones: [{ id: 'b', joint: [0, 0, 0] }] };
  const opts = { frame: { w: 60, h: 60, ox: 30, oy: 50 }, shadow: false, anchors: { muzzle: { bone: 'b', at: [0, 0, 2], dir: [0, 0, 1] }, high: { bone: 'b', at: [0, 0, 30], dir: [0, 0, 1] } } };
  const top = (f) => f.rows.findIndex((r) => r.includes('S'));
  assert.ok(top(renderFrame(c, sk, ramps, { fx: ['smoke@high:0'] }, opts)) < top(renderFrame(c, sk, ramps, { fx: ['smoke:0'] }, opts)) - 15);
  const cloud = (k) => (renderFrame(c, sk, ramps, { fx: [`cloud:${k}`] }, { ...opts, anchors: { dust: { bone: 'b', at: [0, 0, 0] } } }).rows.join('').match(/[SD]/g) || []).length;
  assert.ok(cloud(0) > 0 && cloud(4) > cloud(1) * 3, 'the cloud grows');
  const fx = await unit('woodland-fx-destroy-m');
  assert.deepEqual(Object.keys(fx.timelines), ['destroy']);
  // Joints a piece sets itself replace the template's.
  const shaft = await unit('woodland-mah-shaft');
  assert.deepEqual(shaft.skeleton.bones.find((b) => b.id === 'spin').joint, [0, 0, 15]);
});
test('pieces become a game module: one facing, 4 map units an art pixel, spots in unitInfo', async () => {
  const { moduleEntry, gameModule } = await import('../../forge/voxel/core/module.js');
  const { u, frames } = await framesOf('woodland-nil-forge');
  const { rows, index } = sheetOf(u, frames);
  const e = moduleEntry('nil-forge', u, frames, index, pngOf(toRGBA(rows, u.palette)), { map: spotsOf(u) });
  const text = gameModule('Pieces', [e], { pieces: true, px: 4 });
  assert.match(text, /const FACING = 0; const DIRS = 1; const PX_ART = 4;/);
  assert.match(text, /export const PX = PX_ART;/);
  assert.deepEqual(e.info.flag, spotsOf(u).flag);
  // Units keep 8 map units an art pixel and all 8 facings.
  assert.match(gameModule('Units', [e]), /const FACING = 1; const DIRS = 8; const PX_ART = 8;/);
});

test('a rounded box keeps its fractional size at every detail, rounds its edges, and mirrors', () => {
  const cells = (sh, detail = 1) => compile({ parts: [{ id: 'p', bone: 'b', shapes: [sh] }] }, { detail }).count;
  // A sharp rounded box (r 0) fills the same whole voxels as a box of those cells.
  assert.equal(cells({ rbox: [0, 0, 0, 4, 3, 2], r: 0, c: 'a' }), 4 * 3 * 2);
  // Rounding takes the corners off: fewer voxels than the sharp one.
  assert.ok(cells({ rbox: [0, 0, 0, 6, 6, 6], r: 2, c: 'a' }) < 216);
  // Half a voxel thick is half as many voxels in each direction at detail 2, where a box would round up to a whole one.
  assert.equal(cells({ rbox: [0, 0, 0, 2, 2, 0.5], r: 0, c: 'a' }, 2), 4 * 4 * 1);
  assert.equal(cells({ box: [0, 0, 0, 1, 1, 0], c: 'a' }, 2), 4 * 4 * 2);
  assert.deepEqual(mirrorShape({ rbox: [0, -1, 0, 1, 2.5, 1], r: 0.3, c: 'a' }).rbox, [0, 2, 0, 1, -1.5, 1]);
});

test('units marked hd have sharper sheets, one per animation, twice the large size', async () => {
  const hd = []; for (const id of UNITS) { const m = await json(`forge/voxel/models/${id}.json`); if (m.hd) hd.push(m); }
  assert.ok(hd.length >= 12, 'the Napoleonic foot');
  for (const m of hd) {
    const index = await json(`forge/voxel/sheets/hd/${m.id}.json`); const large = await json(`forge/voxel/sheets/${m.id}.json`);
    assert.equal(index.drawScale, 0.5);
    assert.deepEqual(Object.keys(index.anims), Object.keys(large.anims), `${m.id}: the same animations`);
    for (const [a, e] of Object.entries(index.anims)) {
      const img = decodePng(await readFile(join(repo, `forge/voxel/sheets/hd/${e.image}`)));
      assert.deepEqual([img.w, img.h], [e.size.w, e.size.h], `${m.id} ${a}: the image matches its entry`);
      assert.ok(Math.abs(e.frame.w - 2 * large.anims[a].frame.w) <= 1 && Math.abs(e.frame.h - 2 * large.anims[a].frame.h) <= 1, `${m.id} ${a}: frames twice the large size`);
      assert.ok(img.w <= 8192 && img.h <= 8192, `${m.id} ${a}: small enough for a phone`);
    }
  }
});

test('rim: a firmer line round chosen bones only darkens edge pixels, and only near those bones', async () => {
  const model = await json('forge/voxel/models/witcher-monsters-nekker.json');
  const lib = Array.isArray(model.parts) ? null : await json(`forge/voxel/parts/${model.template}.json`);
  const tpl = await json(`forge/voxel/templates/${model.template}.json`); const pack = await json(`forge/presets/packs/${model.pack}.json`);
  const withRim = prepare(model, tpl, pack, lib); const without = prepare({ ...model, rim: null }, tpl, pack, lib);
  const a = renderOne(withRim, 'idle', 1, 0).rows; const b = renderOne(without, 'idle', 1, 0).rows;
  let changed = 0;
  for (let y = 0; y < a.length; y++) for (let x = 0; x < a[y].length; x++) {
    if (a[y][x] === b[y][x]) continue;
    changed++;
    assert.notEqual(b[y][x], '.', 'the rim never paints empty space');
    assert.notEqual(a[y][x], '.', 'the rim never removes a pixel');
  }
  assert.ok(changed > 0 && changed < 80, `a thin line, not a repaint (${changed} pixels)`);
});
