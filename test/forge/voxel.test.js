// Sprite Forge 3D (voxel) mode: the voxel core, the parts library and the WW1 units.
// The same model must always render the same pixels (the committed sheets are checked byte for
// byte), every frame must stay inside its box, only palette colours may appear, and the sheets
// and their indexes must agree.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from '../../forge/voxel/core/shapes.js';
import { timelineFrames, boneTransforms, apply } from '../../forge/voxel/core/skeleton.js';
import { renderFrame, rampsOf, DIR_NAMES } from '../../forge/voxel/core/render.js';
import { resolve, partList } from '../../forge/voxel/core/parts.js';
import { dirNames } from '../../forge/voxel/core/sheet.js';
import { prepare, renderUnit, sheetOf, frameRect, frameOf, directionFor, frameAt, toRGBA } from '../../forge/voxel/core/unit.js';
import { unitFrom } from '../../forge/voxel/loader.js';
import { pngOf } from '../../tools/gen/png.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
const MODELS = (await readdir(join(repo, 'forge/voxel/models'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const library = await json('forge/voxel/parts/trench-soldier.json');
const template = await json('forge/voxel/templates/trench-soldier.json');

async function unit(id, over = {}) {
  const model = { ...(await json(`forge/voxel/models/${id}.json`)), ...over };
  return prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`), library);
}
const rendered = {};
const framesOf = async (id) => { if (!rendered[id]) { const u = await unit(id); rendered[id] = { u, frames: renderUnit(u) }; } return rendered[id]; };

test('there are two units, made from the one parts library', () => {
  assert.deepEqual(MODELS, ['ww1-france-poilu', 'ww1-germany-rifleman']);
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
  const bones = new Set(template.skeleton.bones.map((b) => b.id));
  for (const p of partList(library)) {
    const part = library.parts[p.slot][p.id];
    assert.ok(part.pieces.every((pc) => bones.has(pc.bone)), `${p.slot} ${p.id}`);
    assert.ok(compile({ parts: part.pieces }).count > 0, `${p.slot} ${p.id} has voxels`);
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

for (const id of MODELS) {
  test(`${id}: the same pixels every time, matching the committed sheet`, async () => {
    const { u, frames } = await framesOf(id);
    assert.deepEqual(renderUnit(u, { anims: ['walk'] }).walk, frames.walk);
    const { rows, index } = sheetOf(u, frames);
    const png = pngOf(toRGBA(rows, u.palette));
    const committed = await readFile(join(repo, `forge/voxel/sheets/${id}.png`));
    assert.ok(png.equals(committed), 'run node tools/gen/forge-voxel.mjs to rebuild the sheets');
    assert.equal(committed[25], 3, 'an indexed PNG');
    const committedIndex = await json(`forge/voxel/sheets/${id}.json`);
    assert.deepEqual({ ...index, image: committedIndex.image }, committedIndex);
  });

  test(`${id}: every frame stays inside its box and uses only palette colours`, async () => {
    const { u, frames } = await framesOf(id);
    const letters = new Set(['.', ...Object.keys(u.palette)]);
    assert.deepEqual(Object.keys(frames), ['idle', 'walk', 'shoot', 'hurt', 'death']);
    for (const [anim, dirs] of Object.entries(frames)) {
      const box = frameOf(u, anim);
      assert.equal(dirs.length, 8, `${anim}: 8 directions`);
      dirs.forEach((list, d) => list.forEach((f, i) => {
        const at = `${anim} ${DIR_NAMES[d]} ${i}`;
        assert.equal(f.clipped, 0, `${at}: nothing past the edge`);
        assert.equal(f.rows.length, box.h);
        for (const r of f.rows) { assert.equal(r.length, box.w); for (const ch of r) assert.ok(letters.has(ch), `${at}: ${ch} is a palette letter`); }
        assert.ok(/^[.s]*$/.test(f.rows[0]), `${at}: clear at the top`);
        assert.ok(f.rows.every((r) => r[0] === '.' && r[r.length - 1] === '.'), `${at}: clear at the sides`);
      }));
    }
  });

  test(`${id}: the muzzle flashes, a hit lights him up, and he ends lying down`, async () => {
    const { frames } = await framesOf(id);
    const count = (f, re) => (f.rows.join('').match(re) || []).length;
    for (let d = 0; d < 8; d++) {
      const s = frames.shoot[d];
      assert.equal(count(s[2], /[yWO]/g), 0, `${DIR_NAMES[d]}: no flash before he fires`);
      if (d !== 6) assert.ok(count(s[3], /[yWO]/g) >= 4, `${DIR_NAMES[d]}: a flash when he fires`); // facing N, the body hides it
      assert.ok(count(s[5], /S/g) > 0, `${DIR_NAMES[d]}: smoke after`);
      // The hit frame is lighter than the frame before.
      const light = (f) => count(f, /[489*^d@]/g);
      assert.ok(light(frames.hurt[d][1]) > light(frames.hurt[d][0]), `${DIR_NAMES[d]}: the hit flash`);
    }
    // Facing east or west he falls along the screen, so lying down he is wider than he is tall.
    for (const d of [0, 4]) {
      const f = frames.death[d].at(-1);
      const ys = f.rows.map((r, y) => (/[^.s]/.test(r) ? y : -1)).filter((y) => y >= 0);
      const xs = f.rows.flatMap((r) => [...r].map((ch, x) => (/[^.s]/.test(ch) ? x : -1))).filter((x) => x >= 0);
      const wide = Math.max(...xs) - Math.min(...xs); const tall = Math.max(...ys) - Math.min(...ys);
      assert.ok(wide > tall * 1.8, `${DIR_NAMES[d]}: lying down (${wide} by ${tall})`);
      assert.ok(Math.max(...ys) <= 56, 'on the ground, not sunk through it');
    }
  });

  test(`${id}: the sheet and its index agree`, async () => {
    const { u, frames } = await framesOf(id);
    const { rows, index } = sheetOf(u, frames);
    assert.equal(index.format, 'sprite-forge-voxel-sheet/2');
    assert.equal(index.size.h, rows.length);
    assert.ok(rows.every((r) => r.length === index.size.w));
    assert.deepEqual(index.directions, DIR_NAMES);
    for (const [anim, a] of Object.entries(index.anims)) {
      assert.deepEqual(a.frame, { w: frameOf(u, anim).w, h: frameOf(u, anim).h });
      for (let d = 0; d < 8; d++) for (let i = 0; i < a.length; i++) {
        const r = frameRect(index, anim, d, i);
        assert.ok(r.x + r.w <= index.size.w && r.y + r.h <= index.size.h);
        const cut = rows.slice(r.y, r.y + r.h).map((row) => row.slice(r.x, r.x + r.w));
        assert.deepEqual(cut, frames[anim][d][i].rows, `${anim} ${d} ${i}`);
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
  assert.deepEqual(u.anims, ['idle', 'walk', 'shoot', 'hurt', 'death']);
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
