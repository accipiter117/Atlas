// Sprite Forge 3D (voxel) mode, phase 1: the voxel core and the German rifleman.
// The same model must always render the same pixels (the committed sheet is checked byte for
// byte), every frame must stay inside its box, only palette colours may appear, and the sheet
// and its index must agree.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from '../../forge/voxel/core/shapes.js';
import { timelineFrames, boneTransforms, apply } from '../../forge/voxel/core/skeleton.js';
import { renderFrame, rampsOf, DIR_NAMES } from '../../forge/voxel/core/render.js';
import { prepare, renderUnit, sheetOf, frameRect, directionFor, toRGBA } from '../../forge/voxel/core/unit.js';
import { pngOf } from '../../tools/gen/png.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
async function rifleman() {
  const model = await json('forge/voxel/models/ww1-germany-rifleman.json');
  return prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`));
}

test('shapes become voxels: boxes, rods, cuts and clips', () => {
  const c = compile({ parts: [{ bone: 'a', shapes: [
    { box: [0, 0, 0, 2, 2, 2], c: '7' },
    { cut: { box: [1, 1, 1, 1, 1, 1] } },
    { ell: [10, 0, 0, 3, 3, 3], c: '?', clip: { z: [0, 5] } },
    { rod: [0, 10, 0, 6, 10, 0], r: 0.6, c: 'b' },
  ] }] });
  const all = c.count;
  assert.ok(all > 26 + 7);
  // The hollow middle of the box shows no faces, so the box's surface is 26 voxels.
  const box = c.voxels.filter((v) => v.c === '7');
  assert.equal(box.length, 26);
  assert.ok(c.voxels.filter((v) => v.c === '?').every((v) => v.z >= 0));
});

test('poses: in-betweens loop back to the first key, bones follow their parents', async () => {
  const u = await rifleman();
  const walk = timelineFrames(u.timelines.walk);
  assert.equal(walk.length, 8);
  assert.deepEqual(walk[0].bones.thighL, u.timelines.walk.keys[0].bones.thighL);
  // A thigh swung forward carries the shin and the boot forward with it.
  const t = boneTransforms(u.skeleton, { bones: { thighL: [0, -30, 0] } });
  const foot = apply(t.shinL, [1, 4, 1]);
  assert.ok(foot[0] > 4, 'the foot moves forward');
});

test('the rifleman renders the same pixels every time, and matches the committed sheet', async () => {
  const u = await rifleman();
  const a = renderUnit(u); const b = renderUnit(u);
  assert.deepEqual(a, b);
  const { rows, index } = sheetOf(u, a);
  const png = pngOf(toRGBA(rows, u.palette));
  const committed = await readFile(join(repo, 'forge/voxel/sheets/ww1-germany-rifleman.png'));
  assert.ok(png.equals(committed), 'run node tools/gen/forge-voxel.mjs to rebuild the sheet');
  const committedIndex = await json('forge/voxel/sheets/ww1-germany-rifleman.json');
  assert.deepEqual({ ...index, image: committedIndex.image }, committedIndex);
});

test('every frame stays inside its box and uses only palette colours', async () => {
  const u = await rifleman();
  const frames = renderUnit(u);
  const letters = new Set(['.', ...Object.keys(u.palette)]);
  for (const [anim, dirs] of Object.entries(frames)) {
    assert.equal(dirs.length, 8, `${anim}: 8 directions`);
    dirs.forEach((list, d) => list.forEach((f, i) => {
      assert.equal(f.clipped, 0, `${anim} ${DIR_NAMES[d]} ${i}: nothing past the edge`);
      assert.equal(f.rows.length, u.frame.h);
      for (const r of f.rows) { assert.equal(r.length, u.frame.w); for (const ch of r) assert.ok(letters.has(ch), `${ch} is a palette letter`); }
      // a clear border: the figure never touches the frame's edge
      assert.ok(/^[.s]*$/.test(f.rows[0]) && /^[.s]*$/.test(f.rows[f.rows.length - 1]));
      assert.ok(f.rows.every((r) => r[0] === '.' && r[r.length - 1] === '.'));
    }));
  }
});

test('the sheet and its index agree; directions come from movement on screen', async () => {
  const u = await rifleman();
  const frames = renderUnit(u);
  const { rows, index } = sheetOf(u, frames);
  assert.equal(index.size.h, rows.length);
  assert.ok(rows.every((r) => r.length === index.size.w));
  assert.deepEqual(index.directions, DIR_NAMES);
  for (const [anim, a] of Object.entries(index.anims)) {
    assert.equal(a.length, 8);
    for (let d = 0; d < 8; d++) for (let i = 0; i < a.length; i++) {
      const r = frameRect(index, anim, d, i);
      assert.ok(r.x + r.w <= index.size.w && r.y + r.h <= index.size.h);
      const cut = rows.slice(r.y, r.y + r.h).map((row) => row.slice(r.x, r.x + r.w));
      assert.deepEqual(cut, frames[anim][d][i].rows, `${anim} ${d} ${i}`);
    }
  }
  assert.deepEqual(frameRect(index, 'walk', 'SW', 9), frameRect(index, 'walk', 3, 1));
  assert.equal(directionFor(1, 0), 0); assert.equal(directionFor(1, 1), 1); assert.equal(directionFor(0, 1), 2);
  assert.equal(directionFor(-1, 0), 4); assert.equal(directionFor(0, -1), 6); assert.equal(directionFor(1, -1), 7);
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
