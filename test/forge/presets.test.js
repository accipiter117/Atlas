// Sprite Forge presets (forge/core/presets.js, forge/presets/): body templates, palette roles
// with hue-shifted ramps, faction palettes, Lospec import, and parts packs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ramp, rgbToHsl, hexToRgb, luminance, setRoles, roleRamps, applyFaction, lospecUrl, parsePalette, mapPaletteToRoles, setRamps,
  projectFromTemplate, projectFromPack, checkPack, assembleLayers, packCredits, unitFromParts, mergePack } from '../../forge/core/presets.js';
import { composeGrid, framesOf, gridOf } from '../../forge/core/engine.js';
import { generateModule } from '../../forge/core/generate.js';
import { paint, lettersUsed, animsOf } from '../../forge/core/project.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = async (path) => JSON.parse(await readFile(join(repo, 'forge/presets', path), 'utf8'));
const index = await readJson('index.json');
const palettes = await readJson(index.palettes);
const templates = Object.fromEntries(await Promise.all(index.templates.map(async (t) => [t.id, await readJson(t.file)])));
const hue = (hex) => rgbToHsl(hexToRgb(hex))[0];

test('the preset index lists nine templates, the palettes and the Woodland pack, and every file is there', async () => {
  assert.deepEqual(index.templates.map((t) => t.id), ['small-beast', 'human-infantry', 'heavy', 'quadruped', 'monster', 'rider', 'vehicle', 'boat', 'scenery']);
  for (const t of Object.values(templates)) {
    assert.equal(t.format, 'sprite-forge-template/1', t.id);
    assert.ok(t.size.w > 0 && t.size.h > 0 && t.anchors.foot < t.size.h, t.id);
    for (const a of ['idle', 'walk', 'attack', 'hurt']) assert.ok(t.timelines[t.anims[a]], `${t.id} ${a}`);
    assert.ok(t.slots.every((s) => ['shadow', 'back', 'tail', 'legs', 'body', 'shield', 'weapon'].includes(s.layer)), t.id);
    assert.ok(t.licence, t.id);
  }
  assert.deepEqual(templates['small-beast'].size, { w: 20, h: 24 });
  assert.equal(palettes.factions.length, 12);
  assert.deepEqual(palettes.roles.map((r) => r.id), ['skin', 'clothA', 'clothB', 'metal', 'leather', 'accent']);
  for (const p of index.packs) assert.equal((await readJson(p.file)).id, p.id);
});

test('a ramp has five steps from dark to light, shadows leaning cool and highlights warm, the base in the middle', () => {
  const r = ramp('#b0302a');
  assert.equal(r.length, 5);
  assert.equal(r[2], '#b0302a');
  for (let i = 1; i < 5; i++) assert.ok(luminance(r[i]) > luminance(r[i - 1]), `step ${i} is lighter`);
  // Red sits at hue 2: the shadow turns towards blue violet (above 300), the highlight towards yellow.
  const h0 = hue(r[0]); const h4 = hue(r[4]);
  assert.ok(h0 > 300 || h0 < 2, `shadow hue ${h0}`);
  assert.ok(h4 > hue(r[2]) && h4 < 50, `highlight hue ${h4}`);
  // A grey keeps its hue.
  assert.ok(ramp('#808080').every((c) => { const [x, y, z] = hexToRgb(c); return Math.abs(x - y) < 3 && Math.abs(y - z) < 3; }));
});

test('palette roles fill five palette letters each; a faction palette recolours every role at once', () => {
  const p = projectFromTemplate(templates['human-infantry'], { roles: palettes.roles, faction: palettes.factions[0] });
  assert.equal(Object.keys(p.roles).length, 6);
  const used = new Set();
  for (const r of Object.values(p.roles)) {
    assert.equal(r.letters.length, 5);
    for (const ch of r.letters) { assert.ok(p.palette[ch]?.startsWith('#'), ch); assert.ok(!used.has(ch), `${ch} used once`); used.add(ch); }
  }
  assert.equal(roleRamps(p).clothA[2], '#b0302a');
  // Draw a pixel in cloth A, then go blue: the pixel's letter stays, its colour changes.
  const u = p.units.unit;
  const ch = p.roles.clothA.letters[2];
  paint(p, u, 'body', 5, 5, ch);
  applyFaction(p, palettes.roles, palettes.factions.find((f) => f.id === 'blue'));
  assert.equal(p.palette[ch], '#3164b0');
  assert.ok(lettersUsed(u).includes(ch));
  // Skin is not in a faction palette, so it keeps its colour.
  assert.equal(roleRamps(p).skin[2], palettes.roles[0].base);
  // Roles carry over: setting them again reuses the same letters.
  const before = JSON.stringify(Object.values(p.roles).map((r) => r.letters));
  setRoles(p, palettes.roles, { clothA: '#123456' });
  assert.equal(JSON.stringify(Object.values(p.roles).map((r) => r.letters)), before);
  assert.equal(p.palette[ch], '#123456');
});

test('Lospec: a slug or a page link gives the JSON address; colours come from its JSON or pasted hex, and map onto the roles', () => {
  assert.equal(lospecUrl('endesga-32'), 'https://lospec.com/palette-list/endesga-32.json');
  assert.equal(lospecUrl('https://lospec.com/palette-list/sweetie-16'), 'https://lospec.com/palette-list/sweetie-16.json');
  assert.equal(lospecUrl('not a slug!'), null);
  assert.deepEqual(parsePalette({ name: 'Two', colors: ['1a1c2c', '5D275D'] }), ['#1a1c2c', '#5d275d']);
  assert.deepEqual(parsePalette('#ff0000, 00ff00\n#ff0000 0000ff'), ['#ff0000', '#00ff00', '#0000ff']);
  const p = projectFromTemplate(templates['small-beast'], { roles: palettes.roles });
  const pal = ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57'];
  const mapped = mapPaletteToRoles(pal, p);
  for (const [id, steps] of Object.entries(mapped)) {
    assert.equal(steps.length, 5, id);
    assert.ok(steps.every((c) => pal.includes(c)), `${id} uses only the imported colours`);
    for (let i = 1; i < 5; i++) assert.ok(luminance(steps[i]) >= luminance(steps[i - 1]), `${id} stays dark to light`);
  }
  setRamps(p, mapped);
  assert.deepEqual(roleRamps(p).clothA, mapped.clothA);
  assert.throws(() => mapPaletteToRoles([], p), /No colours/);
});

test('every template makes a working blank project: the grid, its animations, and a frame that draws', () => {
  for (const t of Object.values(templates)) {
    const p = projectFromTemplate(t);
    assert.deepEqual([p.grid.w, p.grid.h], [t.size.w, t.size.h], t.id);
    assert.equal(p.template, t.id);
    const u = Object.keys(p.units)[0];
    for (const anim of ['idle', 'walk', 'attack', 'hurt']) {
      const frames = framesOf(p, u, anim);
      assert.ok(frames.length > 0, `${t.id} ${anim}`);
      // The small beast keeps Woodland's own swing, whose follow-through spark runs a few pixels past the bottom edge (the Forge flags it).
      if (t.id !== 'small-beast') for (const pose of frames) assert.equal(composeGrid(p, u, pose).clipped, 0, `${t.id} ${anim} stays on the canvas`);
    }
  }
});

test('the Woodland pack: 25 parts with credits, four units built from them, and a pack that checks out', async () => {
  const pack = await readJson('packs/woodland.json');
  assert.deepEqual(checkPack(pack, templates), []);
  assert.equal(Object.keys(pack.parts).length, 25);
  assert.deepEqual(Object.keys(pack.units), ['marquise', 'eyrie', 'vagabond', 'alliance']);
  const p = projectFromPack(pack, templates['small-beast']);
  assert.deepEqual(Object.keys(p.units), Object.keys(pack.units));
  // The cat's head and body are separate parts, put back together into one body layer.
  assert.ok(pack.units.marquise.parts.includes('marquise-head') && pack.units.marquise.parts.includes('marquise-body'));
  assert.equal(p.units.marquise.layers.body.y, 0);
  assert.ok(packCredits(pack).length >= 1);
  // A broken pack says what is wrong.
  const bad = { ...pack, units: { x: { name: 'X', parts: ['nope'] } }, parts: { ...pack.parts, odd: { slot: 'wings', layers: { body: { y: 0, rows: ['K'] } } } } };
  const errs = checkPack(bad, templates);
  assert.ok(errs.some((e) => e.includes('nope')) && errs.some((e) => e.includes('wings')));
});

test('parts on the same layer lay over each other by height, a later slot on top', () => {
  const t = { slots: [{ id: 'torso' }, { id: 'head' }] };
  const layers = assembleLayers([
    { slot: 'head', layers: { body: { y: 1, rows: ['.HH.', '.HH.'] } } },
    { slot: 'torso', layers: { body: { y: 2, rows: ['TTTT', 'TTTT'] } } },
  ], t, 4);
  assert.deepEqual(layers.body, { y: 1, rows: ['.HH.', 'THHT', 'TTTT'] });
});

test('the medieval pack: the plan counts of parts in role colours, sixteen soldiers that stay on the canvas', async () => {
  const pack = await readJson('packs/medieval.json');
  const t = templates['human-infantry'];
  assert.deepEqual(checkPack(pack, templates), []);
  const count = (slot) => Object.values(pack.parts).filter((x) => x.slot === slot).length;
  for (const [slot, n] of Object.entries({ head: 10, hair: 8, helmet: 12, torso: 10, legs: 6, back: 6, tail: 4, shield: 8, weapon: 16 })) assert.equal(count(slot), n, slot);
  // Every letter a part uses is in the pack's palette.
  for (const [id, part] of Object.entries(pack.parts)) {
    const rows = Object.values(part.layers).flatMap((L) => (L.rows ? L.rows : Object.values(L).flatMap((x) => x.rows)));
    for (const ch of new Set(rows.join(''))) if (ch !== '.' && ch !== 'E') assert.ok(pack.palette[ch], `${id} uses ${ch}`);
  }
  const p = projectFromPack(pack, t);
  assert.equal(Object.keys(p.units).length, 16);
  assert.ok(p.roles && p.roles.clothA.letters.length === 5);
  for (const u of Object.keys(p.units)) {
    for (const anim of ['idle', 'walk', 'attack', 'hurt']) for (const pose of framesOf(p, u, anim)) assert.equal(composeGrid(p, u, pose).clipped, 0, `${u} ${anim}`);
  }
});

test('a soldier built from parts takes its attack from its weapon, and a faction palette recolours it', async () => {
  const pack = await readJson('packs/medieval.json');
  const t = templates['human-infantry'];
  const base = ['shadow', 'head-plain', 'body-tunic', 'legs-hose'];
  for (const [w, kind, attack] of [['weapon-sword', 'sword', 'swing'], ['weapon-spear', 'spear', 'jab'], ['weapon-axe', 'axe', 'swing'], ['weapon-mace', 'mace', 'swing'], ['weapon-hammer', 'hammer', 'swing'], ['weapon-pike', 'spear', 'jab'], ['weapon-longbow', 'bow', 'shoot'], ['weapon-crossbow', 'crossbow', 'crossbow'], ['weapon-javelins', 'javelin', 'throw']]) {
    const u = unitFromParts(pack, [...base, w], t, { name: 'Test', settings: pack.build.settings });
    assert.equal(u.strike.kind, kind, w);
    assert.equal(u.anims.attack, attack, w);
    assert.equal(u.parts.weapon, w);
    assert.equal(u.strike.hand[0], 19);
  }
  // A bow looses an arrow that flies away from the archer; a thrown javelin leaves the hand.
  const p0 = projectFromPack(pack, t);
  p0.units.b = unitFromParts(pack, [...base, 'weapon-longbow'], t, { name: 'B', settings: pack.build.settings });
  const shots = framesOf(p0, 'b', 'attack').map((pose) => pose.strike.arrow || 0);
  assert.ok(shots.filter(Boolean).length >= 3 && shots.indexOf(Math.max(...shots)) > shots.findIndex(Boolean), 'the arrow flies on');
  p0.units.j = unitFromParts(pack, [...base, 'weapon-javelins'], t, { name: 'J', settings: pack.build.settings });
  assert.ok(framesOf(p0, 'j', 'attack').some((pose) => pose.strike.fly > 10));
  // The axe and mace attacks draw their heads in metal.
  const p = projectFromPack(pack, t);
  for (const w of ['weapon-axe', 'weapon-mace']) {
    p.units.x = unitFromParts(pack, [...base, w], t, { name: 'X', settings: pack.build.settings });
    const pose = framesOf(p, 'x', 'attack')[4];
    const metal = composeGrid(p, 'x', pose).grid.flat().filter((ch) => ch === '?').length;
    assert.ok(metal >= 3, `${w} shows its head (${metal})`);
  }
  // Blue army: the tunic letter keeps its place, its colour changes.
  const ch = p.roles.clothB.letters[2];
  const before = p.palette[ch];
  applyFaction(p, palettes.roles, palettes.factions.find((f) => f.id === 'blue'));
  assert.notEqual(p.palette[ch], before);
});

test('four Witcher-war armies of three, each built on the medieval parts in its own colours', async () => {
  const medieval = await readJson('packs/medieval.json');
  const t = templates['human-infantry'];
  const wanted = { 'witcher-redania': '#a8231c', 'witcher-nilfgaard': '#2a2930', 'witcher-scoiatael': '#3d6b2c', 'witcher-witchers': '#2b2723' };
  for (const [id, clothA] of Object.entries(wanted)) {
    const own = await readJson(`packs/${id}.json`);
    assert.equal(own.extends, 'medieval', id);
    const pack = mergePack(medieval, own);
    assert.deepEqual(checkPack(pack, templates), [], id);
    assert.ok(Object.keys(pack.parts).length > Object.keys(medieval.parts).length, `${id} adds parts`);
    const p = projectFromPack(pack, t);
    assert.equal(Object.keys(p.units).length, 3, id);
    // The army's cloth colour is the faction's, on the same letters the parts are drawn with.
    assert.equal(p.palette[p.roles.clothA.letters[2]], clothA, id);
    assert.deepEqual(p.roles.clothA.letters, medieval.roles.clothA.letters);
    for (const u of Object.keys(p.units)) {
      for (const anim of ['idle', 'walk', 'attack', 'hurt']) for (const pose of framesOf(p, u, anim)) assert.equal(composeGrid(p, u, pose).clipped, 0, `${id} ${u} ${anim}`);
    }
  }
  // Every witcher has a sword in hand, a second on the back, and cat eyes.
  const w = projectFromPack(mergePack(medieval, await readJson('packs/witcher-witchers.json')), t);
  for (const u of Object.values(w.units)) {
    assert.equal(u.strike.kind, 'sword', u.name);
    assert.equal(u.parts.back, 'back-sword', u.name);
    assert.ok(u.layers.weapon?.rows.length, u.name);
    assert.equal(u.eye, 'y', u.name);
  }
});

test('the monsters: five sizes in one set, a death that holds on a corpse, nothing off the frame', async () => {
  const pack = await readJson('packs/witcher-monsters.json');
  assert.deepEqual(checkPack(pack, templates), []);
  const p = projectFromPack(pack, templates['human-infantry']);
  assert.deepEqual(Object.keys(p.units), ['nekker', 'ghoul', 'drowner', 'hag', 'fleder']);
  const sizes = { nekker: [20, 24], ghoul: [24, 32], drowner: [24, 32], hag: [28, 34], fleder: [28, 34] };
  for (const [id, [w, h]] of Object.entries(sizes)) {
    assert.deepEqual([gridOf(p, id).w, gridOf(p, id).h], [w, h], id);
    assert.deepEqual(animsOf(p, id), ['idle', 'walk', 'attack', 'hurt', 'death'], id);
    assert.deepEqual(['idle', 'walk', 'attack', 'hurt', 'death'].map((a) => framesOf(p, id, a).length), [16, 4, 8, 4, 6], id);
    for (const a of animsOf(p, id)) for (const pose of framesOf(p, id, a)) assert.equal(composeGrid(p, id, pose).clipped, 0, `${id} ${a}`);
    // The corpse lies low: the last death frame is much shorter than the standing monster.
    const tall = (pose) => { const g = composeGrid(p, id, pose).grid; const rows = g.map((r) => r.some((c) => c !== '.' && c !== 's')); return rows.lastIndexOf(true) - rows.indexOf(true) + 1; };
    const death = framesOf(p, id, 'death');
    assert.ok(tall(death[5]) < tall(framesOf(p, id, 'idle')[0]) * 0.8, `${id} lies down`);
  }
  // Effects: the drowner drips, the hag's glob flies right, the fleder's bite sparks red.
  assert.ok(framesOf(p, 'drowner', 'idle').filter((f) => f.fx?.some((q) => q[2] === 'X')).length >= 8);
  const globs = framesOf(p, 'hag', 'attack').map((f) => Math.max(0, ...(f.fx || []).filter((q) => q[2] === 'J').map((q) => q[0])));
  assert.ok(globs[3] > globs[2] && globs[2] > 0, 'the glob flies right');
  assert.ok(framesOf(p, 'fleder', 'attack').some((f) => f.fx?.some((q) => q[2] === 'Y')));
});

test('the exported module carries each unit its own size and a death that holds', async () => {
  const pack = await readJson('packs/witcher-monsters.json');
  const p = projectFromPack(pack, templates['human-infantry']);
  const text = generateModule(p, await readFile(join(repo, 'forge/core/engine.js'), 'utf8'));
  for (const name of ['export function dims(', 'export function deathHref(', 'export function animHref(', 'DEATH_LEN = 6', 'DEATH_MS']) assert.ok(text.includes(name), name);
  // A set without death or mixed sizes still gets the plain Woodland-format module.
  const plain = generateModule(projectFromPack(await readJson('packs/woodland.json'), templates['small-beast']), await readFile(join(repo, 'forge/core/engine.js'), 'utf8'));
  assert.ok(!plain.includes('deathHref') && plain.includes('export function hurtHref('));
});

test('world war armies: fourteen nations of five, firearms that flash, a bayonet charge for riflemen', async () => {
  const load = async (id) => { const pk = await readJson(`packs/${id}.json`); return pk.extends ? mergePack(await load(pk.extends), pk) : pk; };
  const t = templates['human-infantry'];
  const ids = index.packs.map((x) => x.id).filter((x) => /^ww[12]-/.test(x));
  assert.deepEqual(ids.sort(), ['ww1-austria', 'ww1-britain', 'ww1-france', 'ww1-germany', 'ww1-italy', 'ww1-russia', 'ww1-usa', 'ww2-britain', 'ww2-france', 'ww2-germany', 'ww2-italy', 'ww2-japan', 'ww2-soviet', 'ww2-usa']);
  const kinds = new Set();
  for (const id of ids) {
    const pack = await load(id);
    assert.deepEqual(checkPack(pack, templates), [], id);
    const p = projectFromPack(pack, t);
    assert.deepEqual(Object.keys(p.units), ['rifleman', 'gunner', 'officer', 'grenadier', 'specialist'], id);
    for (const [u, unit] of Object.entries(p.units)) {
      kinds.add(unit.strike.kind);
      for (const a of animsOf(p, u)) for (const pose of framesOf(p, u, a)) assert.equal(composeGrid(p, u, pose).clipped, 0, `${id} ${u} ${a}`);
    }
    assert.deepEqual(animsOf(p, 'rifleman'), ['idle', 'walk', 'attack', 'hurt', 'charge'], id);
    assert.equal(framesOf(p, 'rifleman', 'charge').length, 8);
    assert.ok(!animsOf(p, 'officer').includes('charge'), `${id} officers do not charge`);
    // The rifle's shot draws a muzzle flash ahead of the barrel.
    const shot = framesOf(p, 'rifleman', 'attack').find((f) => f.strike?.fire);
    const g = composeGrid(p, 'rifleman', shot).grid;
    assert.ok(g.flat().includes('y'), `${id} muzzle flash`);
  }
  for (const k of ['rifle', 'lmg', 'smg', 'pistol', 'grenade', 'rocket', 'flamer']) assert.ok(kinds.has(k), k);
  // No extremist insignia anywhere: the packs' text and part names say plain field grey.
  const de = await readJson('packs/ww2-germany.json');
  assert.ok(/no swastikas/i.test(de.text));
  // The export adds a charge animation only for sets that have one.
  const p = projectFromPack(await load('ww1-britain'), t);
  const text = generateModule(p, await readFile(join(repo, 'forge/core/engine.js'), 'utf8'));
  assert.ok(text.includes('export function chargeHref(') && text.includes('CHARGE_LEN = 8') && !text.includes('deathHref'));
});
