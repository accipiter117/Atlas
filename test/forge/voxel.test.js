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
import { dirNames } from '../../forge/voxel/core/sheet.js';
import { prepare, renderUnit, renderOne, sheetOf, frameRect, frameOf, directionFor, frameAt, toRGBA } from '../../forge/voxel/core/unit.js';
import { unitFrom } from '../../forge/voxel/loader.js';
import { pngOf } from '../../tools/gen/png.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));
const MODELS = (await readdir(join(repo, 'forge/voxel/models'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const library = await json('forge/voxel/parts/trench-soldier.json');
const template = await json('forge/voxel/templates/trench-soldier.json');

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
  return prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`), library);
}
const rendered = {};
const framesOf = async (id) => { if (!rendered[id]) { const u = await unit(id); rendered[id] = { u, frames: renderUnit(u) }; } return rendered[id]; };

test('the Over the Top roster: rifleman, gasman, gunner and officer for each side, from the one parts library', () => {
  assert.deepEqual(MODELS, ['ww1-france-gasman', 'ww1-france-gunner', 'ww1-france-officer', 'ww1-france-poilu', 'ww1-germany-gasman', 'ww1-germany-gunner', 'ww1-germany-officer', 'ww1-germany-rifleman']);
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
    const img = toRGBA(rows, u.palette);
    const committed = await readFile(join(repo, `forge/voxel/sheets/${id}.png`));
    // Pixels, not bytes: a sheet exported from the workshop in a browser squeezes differently.
    const got = decodePng(committed);
    const want = decodePng(pngOf(img));
    assert.ok(sameImage(got, want), 'run node tools/gen/forge-voxel.mjs to rebuild the sheets');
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
    const { u, frames } = await framesOf(id);
    const count = (f, re) => (f.rows.join('').match(re) || []).length;
    // the first frame with a muzzle flash, from the unit's own shoot animation
    const fx = u.timelines.shoot.fx; const fire = Number(Object.keys(fx).find((k) => fx[k].includes('flash')));
    const masked = id.includes('gasman'); // white glass eyepieces are part of the drawing
    const smoke = Number(Object.keys(fx).find((k) => fx[k].some((e) => e.startsWith('smoke'))));
    let flashes = 0;
    for (let d = 0; d < 8; d++) {
      const s = frames.shoot[d];
      if (!masked) assert.equal(count(s[0], /[yWO]/g), 0, `${DIR_NAMES[d]}: no flash before he fires`);
      if (count(s[fire], /[yO]/g) >= 3) flashes++;
      assert.ok(count(s[smoke + 1], /S/g) > 0 || count(s[smoke], /S/g) > 0, `${DIR_NAMES[d]}: smoke after`);
      // The hit frame is lighter than the frame before.
      const light = (f) => count(f, /[489*^d@]/g);
      assert.ok(light(frames.hurt[d][1]) > light(frames.hurt[d][0]), `${DIR_NAMES[d]}: the hit flash`);
    }
    // the flash shows in most facings; facing away, the body hides it
    assert.ok(flashes >= 5, `a flash in ${flashes} of 8 facings`);
    // Facing east or west he falls along the screen, so lying down he is wider than he is tall.
    for (const d of [0, 4]) {
      const f = frames.death[d].at(-1);
      const ys = f.rows.map((r, y) => (/[^.s]/.test(r) ? y : -1)).filter((y) => y >= 0);
      const xs = f.rows.flatMap((r) => [...r].map((ch, x) => (/[^.s]/.test(ch) ? x : -1))).filter((x) => x >= 0);
      const wide = Math.max(...xs) - Math.min(...xs); const tall = Math.max(...ys) - Math.min(...ys);
      assert.ok(wide > tall * 1.8, `${DIR_NAMES[d]}: lying down (${wide} by ${tall})`);
      assert.ok(Math.max(...ys) <= 60, 'on the ground, not sunk through it');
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

test('a unit can carry its own copy of a part, and mirroring twice changes nothing', async () => {
  const model = await json('forge/voxel/models/ww1-germany-rifleman.json');
  const helmet = structuredClone(library.parts.headgear.stahlhelm);
  helmet.pieces[0].shapes.push({ at: [0, 0, 46], c: 'K' });
  const own = { ...model, ownParts: { headgear: { stahlhelm: helmet } } };
  assert.equal(resolve(own, library).parts.find((p) => p.id.startsWith('headgear')).shapes.length, helmet.pieces[0].shapes.length);
  assert.equal(partsFor(own, library, 'headgear').stahlhelm, helmet);
  assert.ok(partsFor(own, library, 'headgear').adrian, 'the library parts are still offered');
  for (const slot of library.slots) for (const p of Object.values(library.parts[slot])) assert.deepEqual(mirrorPart(mirrorPart(p)), JSON.parse(JSON.stringify(p)));
  // A mirrored shape fills the mirror-image voxels: y becomes -y.
  for (const sh of [{ box: [0, 2, 0, 1, 4, 1], c: '7' }, { ell: [0, 2.3, 5, 2, 1.5, 2], c: '7' }, { rod: [0, 1, 0, 4, 3.5, 2], r: 0.8, c: '7' }, { at: [1, 3, 2], c: '7' }]) {
    const a = compile({ parts: [{ bone: 'b', shapes: [sh] }] }).voxels.map((v) => `${v.x},${-v.y},${v.z}`).sort();
    const b = compile({ parts: [{ bone: 'b', shapes: [mirrorShape(sh)] }] }).voxels.map((v) => `${v.x},${v.y},${v.z}`).sort();
    assert.deepEqual(b, a, JSON.stringify(sh));
  }
  // Left and right bones swap.
  assert.deepEqual(mirrorPart(library.parts.legs.puttees).pieces.map((p) => p.bone), ['thighR', 'thighL', 'shinR', 'shinL']);
});

test('every part in the library fits in the frame on a soldier, in every army that lends its colours', async () => {
  const base = await json('forge/voxel/models/ww1-germany-rifleman.json');
  for (const p of partList(library)) {
    const u = await unit('ww1-germany-rifleman', { parts: { ...base.parts, [p.slot]: p.id } });
    const idle = renderUnit(u, { anims: ['idle'] }).idle;
    assert.ok(idle.flat().every((f) => f.clipped === 0), `${p.slot} ${p.id}`);
  }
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
