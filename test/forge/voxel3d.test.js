// Sprite Forge 3D as real three.js meshes (forge/voxel/core/mesh3d.js, forge/voxel/three/):
// the Frontier Strike roster exports the same way every time, matches the committed files, stands
// 1.8 m tall, has every animation the game asks for, stays within its budget, poses exactly as the
// Forge does, and loads in three.js r128 as one skinned mesh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { prepare, posesOf } from '../../forge/voxel/core/unit.js';
import { boneTransforms, apply } from '../../forge/voxel/core/skeleton.js';
import { textOf } from '../../forge/voxel/core/mesh3d.js';
import { trackAt, boneFrames, quadCorners, boundsOf, applyM } from '../../forge/voxel/three/pose.js';
import { build, geometryOf } from '../../forge/voxel/three/voxel3d.js';
import { rosterOf, exportUnit } from '../../tools/gen/forge-voxel-3d.mjs';

const root = new URL('../../', import.meta.url);
const text = (p) => readFile(new URL(p, root), 'utf8');
const json = async (p) => JSON.parse(await text(p));

const ROSTER = await rosterOf();
const NEEDED = ['idle', 'walk', 'run', 'shoot', 'reload', 'death', 'hurt', 'prone', 'crawl', 'proneShoot', 'rise', 'throw', 'crouch', 'crouchWalk', 'crouchShoot'];
const LOOPS = { idle: true, walk: true, run: true, crawl: true, crouch: true, crouchWalk: true, death: false, shoot: false, reload: false, prone: false, rise: false };
const BUDGET = { triangles: 5000, bytes: 150 * 1024 };
const files = Object.fromEntries(await Promise.all(ROSTER.map(async (id) => [id, await text(`fps/assets/models/${id}.json`)])));
const models = Object.fromEntries(ROSTER.map((id) => [id, JSON.parse(files[id])]));
const BODY = ['pelvis', 'thighL', 'shinL', 'thighR', 'shinR', 'chest', 'head'];

test('3D roster: the 19 Frontier Strike soldiers, each built the same way twice and matching its committed file', async () => {
  assert.equal(ROSTER.length, 19);
  const first = await exportUnit(ROSTER[0]); const again = await exportUnit(ROSTER[0]);
  assert.equal(textOf(first), textOf(again));
  for (const id of ROSTER) assert.equal(textOf(await exportUnit(id)), files[id], `${id}: run node tools/gen/forge-voxel-3d.mjs`);
  const index = await json('fps/assets/models/index.json');
  assert.deepEqual(index.units.map((u) => u.id), ROSTER);
});

test('3D roster: every animation the game needs, loops flagged, no broken numbers', () => {
  for (const [id, m] of Object.entries(models)) {
    assert.equal(m.format, 'sprite-forge-voxel-mesh/1');
    for (const a of NEEDED) assert.ok(m.anims[a], `${id} has ${a}`);
    for (const [a, loop] of Object.entries(LOOPS)) assert.equal(m.anims[a].loop, loop, `${id} ${a} loop`);
    for (const [a, an] of Object.entries(m.anims)) {
      assert.ok(an.frames >= 1 && an.ms > 0, `${id} ${a} timing`);
      for (const [b, t] of Object.entries(an.tracks)) {
        assert.ok(m.skeleton.some((s) => s.name === b), `${id} ${a} ${b} is a bone`);
        for (const [k, w] of [['q', 4], ['p', 3], ['s', 3]]) if (t[k]) { assert.equal(t[k].length, an.frames * w, `${id} ${a} ${b} ${k}`); assert.ok(t[k].every(Number.isFinite), `${id} ${a} ${b} ${k} finite`); }
      }
    }
    assert.ok(m.quads.flat().every(Number.isFinite), `${id} quads finite`);
    assert.ok(m.quads.every((q) => q[0] < m.skeleton.length && q[7] < m.palette.length), `${id} quads point at real bones and colours`);
    for (const a of ['muzzle', 'hand', 'head']) assert.ok(m.anchors[a], `${id} anchor ${a}`);
    assert.ok(m.team.colours.length > 0, `${id} has team-colour letters`);
  }
});

test('3D roster: 1.8 m standing, feet on the ground, 1.2 m crouched, low when prone, never sunk into the ground', () => {
  for (const [id, m] of Object.entries(models)) {
    const head = boundsOf(m, 'idle', 0, ['head']); const all = boundsOf(m, 'idle', 0);
    assert.ok(Math.abs(head.max[1] - 1.8) <= 0.09, `${id} head top ${head.max[1]}`);
    assert.ok(Math.abs(all.max[1] - 1.8) <= 0.09 * 1.1, `${id} standing height ${all.max[1]}`);
    assert.ok(Math.abs(all.min[1]) < 0.03, `${id} feet at ${all.min[1]}`);
    for (const a of ['crouch', 'crouchShoot', 'crouchWalk']) { const h = boundsOf(m, a, 0, ['head']).max[1]; assert.ok(Math.abs(h - 1.2) <= 0.06, `${id} ${a} head ${h}`); }
    const prone = boundsOf(m, 'prone', m.anims.prone.frames - 1); assert.ok(prone.max[1] < 0.8, `${id} prone ${prone.max[1]}`);
    for (const [a, an] of Object.entries(m.anims)) for (let f = 0; f < an.frames; f += 2) {
      const low = boundsOf(m, a, f, BODY).min[1]; assert.ok(low > -0.04, `${id} ${a} frame ${f} body at ${low}`);
    }
  }
});

test('3D roster: within budget (5,000 triangles, 150 KB, one draw call)', () => {
  for (const [id, m] of Object.entries(models)) {
    assert.ok(m.triangles <= BUDGET.triangles, `${id} ${m.triangles} triangles`);
    assert.ok(Buffer.byteLength(files[id]) <= BUDGET.bytes, `${id} ${files[id].length} bytes`);
    assert.equal(geometryOf(m).triangles, m.triangles);
  }
});

test('3D export: every pose is the Forge pose, turned into three.js axes and metres', async () => {
  for (const id of ['ironlegion-heavy', 'pacific-sniper']) {
    const model = await json(`forge/voxel/models/${id}.json`); const library = await json(`forge/voxel/parts/${model.template}.json`);
    const u = prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`), library);
    const m = models[id]; const vs = m.voxel;
    for (const a of ['idle', 'shoot', 'death', 'run']) {
      const poses = posesOf(u, a);
      for (const f of [0, poses.length - 1]) {
        // The 3D file lifts frames that would sink into the ground: compare with that lift taken out.
        const T = boneTransforms(u.skeleton, poses[f]); const F = boneFrames(m, trackAt(m, a, f));
        const rootP = (m.anims[a].tracks.root?.p || []).slice(f * 3, f * 3 + 3); const fr = (poses[f].root || [0, 0, 0]);
        const lift = rootP.length ? rootP[1] - fr[2] * vs : 0;
        for (const q of m.quads.filter((_, i) => i % 41 === 0)) {
          const name = m.skeleton[q[0]].name; const [, dir, plane, u0, v0] = q; const ax = dir >> 1; const [ua, va] = [0, 1, 2].filter((k) => k !== ax);
          const p = [0, 0, 0]; p[ax] = plane; p[ua] = u0; p[va] = v0;
          const w = apply(T[name], p).map((x) => x * vs); const st = m.stretch; const want = [w[1] * st[0], (w[2] + lift) * st[1], w[0] * st[2]];
          const got = applyM(F[name], quadCorners(m, q)[0]);
          assert.ok(Math.hypot(want[0] - got[0], want[1] - got[1], want[2] - got[2]) < 0.005, `${id} ${a} ${f} ${name}`);
        }
      }
    }
  }
});

test('3D loader: three.js r128 builds one skinned mesh that poses like the file, with team colour and anchors', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(await text('fps/vendor/three.min.js'), ctx);
  const THREE = ctx.THREE; assert.equal(THREE.REVISION, '128');
  const m = models['ironlegion-infantry'];
  const s = build(THREE, m);
  let meshes = 0; s.object.traverse((o) => { if (o.isMesh) meshes++; });
  assert.equal(meshes, 1); assert.ok(s.mesh.isSkinnedMesh); assert.ok(s.mesh.material.skinning);
  assert.equal(s.mesh.geometry.index.count / 3, m.triangles);
  const v = new THREE.Vector3();
  for (const [a, f] of [['crouchShoot', 4], ['prone', m.anims.prone.frames - 1], ['run', 3]]) {
    s.play(a, f * m.anims[a].ms); s.object.updateMatrixWorld(true);
    const F = boneFrames(m, trackAt(m, a, f)); const pos = s.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 97) {
      v.fromBufferAttribute(pos, i); s.mesh.boneTransform(i, v); v.applyMatrix4(s.mesh.matrixWorld);
      const q = m.quads[Math.floor(i / 4)]; const w = applyM(F[m.skeleton[q[0]].name], quadCorners(m, q)[i % 4]);
      assert.ok(Math.hypot(v.x - w[0], v.y - w[1], v.z - w[2]) < 1e-4, `${a} corner ${i}`);
    }
  }
  // Holding the last frame of death, wrapping a loop.
  assert.ok(s.play('death', 1e7)); assert.ok(s.play('walk', 1e7 + 5)); assert.equal(s.play('nope', 0), false);
  // Team colour: only the team letters change.
  const before = s.mesh.geometry.attributes.color.array.slice();
  s.setTeamColour('#3f8fd6');
  const after = s.mesh.geometry.attributes.color.array; const g = geometryOf(m); let changed = 0;
  for (let i = 0; i < g.colour.length; i++) {
    const same = before[i * 3] === after[i * 3] && before[i * 3 + 1] === after[i * 3 + 1] && before[i * 3 + 2] === after[i * 3 + 2];
    if (!m.team.colours.includes(g.colour[i])) assert.ok(same, `corner ${i} kept its colour`); else if (!same) changed++;
  }
  assert.ok(changed > 0);
  // Anchors follow their bones; aim turns the upper body.
  s.play('idle', 0); s.object.updateMatrixWorld(true);
  const muzzle = s.anchor('muzzle').getWorldPosition(new THREE.Vector3());
  assert.ok(muzzle.z > 0.3 && muzzle.y > 0.8, 'the muzzle is in front, at chest height');
  s.setAim(0.5); s.play('idle', 0); s.object.updateMatrixWorld(true);
  assert.ok(s.anchor('muzzle').getWorldPosition(new THREE.Vector3()).y > muzzle.y + 0.1, 'aiming up raises the muzzle');
  // Disposing takes the soldier out of the scene (three.js r128 has no removeFromParent).
  const scene = new THREE.Scene(); scene.add(s.object); s.dispose();
  assert.equal(scene.children.length, 0);
});

// ---- The smooth look (forge/voxel/core/smooth3d.js): the same soldiers traced as true shapes ----
const SMOOTH = Object.fromEntries(await Promise.all(ROSTER.map(async (id) => [id, await text(`fps/assets/models/smooth/${id}.json`)])));

test('smooth look: built the same way twice and matching the committed files; every animation; within budget', async () => {
  for (const id of ['ironlegion-infantry', 'pacific-sniper']) {
    const a = await exportUnit(id, { smooth: true }); const b = await exportUnit(id, { smooth: true });
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.equal(`${JSON.stringify(a)}\n`, SMOOTH[id], `${id}: run node tools/gen/forge-voxel-3d.mjs --smooth`);
  }
  for (const [id, t] of Object.entries(SMOOTH)) {
    const m = JSON.parse(t);
    assert.equal(m.format, 'sprite-forge-smooth-mesh/1');
    for (const a of NEEDED) assert.ok(m.anims[a], `${id} has ${a}`);
    assert.ok(m.triangles <= 6600, `${id} ${m.triangles} triangles`);
    assert.ok(Buffer.byteLength(t) <= 230 * 1024, `${id} ${t.length} bytes`);
    for (const a of ['muzzle', 'hand', 'head']) assert.ok(m.anchors[a], `${id} anchor ${a}`);
  }
});

test('smooth look: 1.8 m standing, feet on the ground, 1.2 m crouched', () => {
  for (const [id, t] of Object.entries(SMOOTH)) {
    const m = JSON.parse(t);
    const head = boundsOf(m, 'idle', 0, ['head']); const all = boundsOf(m, 'idle', 0);
    assert.ok(Math.abs(head.max[1] - 1.8) <= 0.09, `${id} head top ${head.max[1]}`);
    assert.ok(Math.abs(all.min[1]) < 0.05, `${id} feet at ${all.min[1]}`);
    const c = boundsOf(m, 'crouch', 0, ['head']).max[1]; assert.ok(Math.abs(c - 1.2) <= 0.08, `${id} crouch head ${c}`);
  }
});

test('smooth look: three.js r128 builds one skinned mesh with true normals, lit per pixel, and team colour works', async () => {
  const ctx = { console, atob }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(await text('fps/vendor/three.min.js'), ctx);
  const THREE = ctx.THREE; const m = JSON.parse(SMOOTH['commonwealth-infantry']);
  const s = build(THREE, m, { teamColour: '#3f8fd6' });
  let meshes = 0; s.object.traverse((o) => { if (o.isMesh) meshes++; });
  assert.equal(meshes, 1); assert.ok(s.mesh.material.isMeshPhongMaterial); assert.ok(s.mesh.material.skinning);
  assert.equal(s.mesh.geometry.index.count / 3, m.triangles);
  const n = s.mesh.geometry.attributes.normal.array; for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 0.05, 'unit normals');
  s.play('crouchShoot', 300); s.object.updateMatrixWorld(true);
  const v = new THREE.Vector3(); const pos = s.mesh.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 31) { v.fromBufferAttribute(pos, i); s.mesh.boneTransform(i, v); assert.ok(Number.isFinite(v.x + v.y + v.z)); }
  const scene = new THREE.Scene(); scene.add(s.object); s.dispose(); assert.equal(scene.children.length, 0);
});

test('next look (preview): the rifleman with real body shapes, finer up close, surfaces and glow, and lighter versions by distance', async () => {
  const before = JSON.parse(SMOOTH['ironlegion-infantry']);
  const now = await exportUnit('ironlegion-infantry', { smooth: true, body: true });
  assert.equal(`${JSON.stringify(now)}\n`, await text('fps/assets/models/preview/ironlegion-infantry.json'), 'run node tools/gen/forge-voxel-3d.mjs ironlegion-infantry --preview');
  const legs = ['thighL', 'shinL', 'thighR', 'shinR'];
  const ratio = (m) => boundsOf(m, 'idle', 0, legs).max[1] / boundsOf(m, 'idle', 0).max[1];
  const headH = (m) => { const h = boundsOf(m, 'idle', 0, ['head']); return h.max[1] - h.min[1]; };
  assert.ok(ratio(now) > ratio(before) + 0.04, 'longer legs');
  assert.ok(headH(now) < headH(before) * 0.92, 'smaller head');
  assert.ok(Math.abs(boundsOf(now, 'idle', 0, ['head']).max[1] - 1.8) <= 0.09);
  assert.ok(Math.abs(boundsOf(now, 'crouch', 0, ['head']).max[1] - 1.2) <= 0.08);
  for (const [a, an] of Object.entries(now.anims)) for (let f = 0; f < an.frames; f += 3) assert.ok(boundsOf(now, a, f, BODY).min[1] > -0.05, `${a} ${f}`);
  // Finer up close, with surfaces (rough, metal, glow, fabric) for each colour; the gas mask's eyepieces glow.
  assert.ok(now.triangles > 8000 && now.triangles <= 11500, `${now.triangles} triangles up close`);
  assert.equal(now.surfaces.length, now.palette.length);
  assert.ok(now.surfaces.every((x) => x.length === 4 && x.every(Number.isFinite) && x[1] <= 0.35), 'metal kept at 0.35 or under');
  assert.ok(now.letters.some((l, i) => l.endsWith('*') && now.surfaces[i][2] > 0), 'eyepieces glow');
  // Smooth bends at the waist, neck and shoulders as well as the legs: some corners of each follow their parent.
  const bw = new Uint8Array(Buffer.from(now.bones, 'base64')); const ww = new Uint8Array(Buffer.from(now.weight, 'base64'));
  for (const bone of ['chest', 'head', 'armL', 'armR', 'thighL', 'shinL']) { const bi = now.skeleton.findIndex((b) => b.name === bone); let n = 0; for (let i = 0; i < ww.length; i++) if (bw[i * 2] === bi && ww[i] > 0) n++; assert.ok(n > 0, `${bone} bends`); }
  // Lighter versions for further away.
  const mid = JSON.parse(await text('fps/assets/models/preview/ironlegion-infantry.mid.json'));
  const far = JSON.parse(await text('fps/assets/models/preview/ironlegion-infantry.far.json'));
  assert.ok(mid.triangles < now.triangles * 0.6 && far.triangles < mid.triangles, `${mid.triangles} and ${far.triangles}`);
  assert.equal(far.format, 'sprite-forge-voxel-mesh/1');
  for (const m of [mid, far]) assert.ok(Math.abs(boundsOf(m, 'idle', 0, ['head']).max[1] - 1.8) <= 0.09);
  // It loads as one physically lit material in three.js r128.
  const ctx = { console, atob }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(await text('fps/vendor/three.min.js'), ctx);
  const s = build(ctx.THREE, now, { teamColour: '#d0452f' });
  assert.ok(s.mesh.material.isMeshStandardMaterial && s.mesh.material.skinning && typeof s.mesh.material.onBeforeCompile === 'function');
  assert.equal(s.mesh.geometry.attributes.surface.count, s.mesh.geometry.attributes.position.count);
  s.dispose();
});

test('next look (preview): every soldier on the roster and the new Iron Legion medic, each with all its versions', async () => {
  const index = await json('fps/assets/models/preview/index.json');
  const ids = index.units.map((u) => u.id);
  // Every roster soldier and the medic (who joined the roster as the Legion's medic, Dec 2026;
  // the special operations trooper he replaced keeps his files).
  for (const id of new Set([...ROSTER, 'ironlegion-medic'])) assert.ok(ids.includes(id), `${id} in the preview set`);
  for (const id of ids) {
    const near = JSON.parse(await text(`fps/assets/models/preview/${id}.json`));
    const mid = JSON.parse(await text(`fps/assets/models/preview/${id}.mid.json`));
    const far = JSON.parse(await text(`fps/assets/models/preview/${id}.far.json`));
    assert.equal(near.format, 'sprite-forge-smooth-mesh/1'); assert.equal(far.format, 'sprite-forge-voxel-mesh/1');
    for (const a of NEEDED) assert.ok(near.anims[a] && mid.anims[a] && far.anims[a], `${id} ${a}`);
    assert.ok(near.triangles <= 11500 && mid.triangles < near.triangles && far.triangles < mid.triangles, `${id} ${near.triangles} ${mid.triangles} ${far.triangles}`);
    assert.ok(Math.abs(boundsOf(near, 'idle', 0, ['head']).max[1] - 1.8) <= 0.09, `${id} head top`);
    assert.ok(near.surfaces.every((x) => x[1] <= 0.35), `${id} metal`);
  }
  // The medic is the rifleman with a white helmet.
  const med = JSON.parse(await text('fps/assets/models/preview/ironlegion-medic.json'));
  const white = med.palette.filter((c) => parseInt(c.slice(1, 3), 16) > 0xc8 && parseInt(c.slice(3, 5), 16) > 0xc8 && parseInt(c.slice(5, 7), 16) > 0xc8);
  assert.ok(white.length >= 1, 'a white helmet');
});
