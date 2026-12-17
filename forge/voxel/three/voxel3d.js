// Sprite Forge 3D loader for three.js (r128 and later): turns a model made by
// tools/gen/forge-voxel-3d.mjs (format sprite-forge-voxel-mesh/1) into one skinned mesh.
//
//   import { build } from '../../forge/voxel/three/voxel3d.js';
//   const soldier = build(THREE, modelJson);              // or build(THREE, modelJson, { teamColour: '#d0452f' })
//   scene.add(soldier.object);
//   soldier.play('walk', timeMs);                          // every frame, with the time into the animation
//   soldier.setAim(0.3);                                   // radians, + looks and aims up (turns the upper body)
//   soldier.anchor('muzzle').getWorldPosition(v);          // muzzle, hand, head (and any the model names)
//   soldier.setTeamColour('#3f8fd6'); soldier.dispose();
//
// One SkinnedMesh per soldier: one geometry, one material, one draw call. Every voxel face belongs
// wholly to one bone, so nothing bends or stretches. Colours are flat (the scene's lights shade
// them), stored per corner, so the team colour can be changed at any time.
// The object stands with its feet at y = 0, faces +z, his left towards +x, in metres.

const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; // Forge x, y, z

const hexRGB = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Names of a model's animations, with their frame counts, frame times (ms) and whether they loop. */
export function animsOf(model) {
  return Object.fromEntries(Object.entries(model.anims).map(([n, a]) => [n, { frames: a.frames, ms: a.ms, loop: a.loop, duration: a.frames * a.ms }]));
}

/** The mesh data alone (no three.js): positions, normals, bone per corner, palette index per corner, triangle indices. */
export function geometryOf(model) {
  const n = model.quads.length; const vs = model.voxel;
  const position = new Float32Array(n * 12); const normal = new Float32Array(n * 12);
  const bone = new Uint16Array(n * 4); const colour = new Uint16Array(n * 4); const index = new Uint32Array(n * 6);
  model.quads.forEach(([b, dir, plane, u0, v0, u1, v1, c], i) => {
    const a = dir >> 1; const [ua, va] = [0, 1, 2].filter((k) => k !== a);
    // Corners in Forge voxel units, then three.js axes in metres: (x, y, z) Forge is (y, z, x) three.
    const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const f = [0, 0, 0]; f[a] = plane; f[ua] = u; f[va] = v; return [f[1] * vs, f[2] * vs, f[0] * vs]; });
    const nf = AXES[dir]; const nt = [nf[1], nf[2], nf[0]];
    // Wind the two triangles so they face out along the normal.
    const e1 = corners[1].map((x, k) => x - corners[0][k]); const e2 = corners[2].map((x, k) => x - corners[0][k]);
    const cross = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const out = cross[0] * nt[0] + cross[1] * nt[1] + cross[2] * nt[2] > 0;
    corners.forEach((p, k) => { position.set(p, (i * 4 + k) * 3); normal.set(nt, (i * 4 + k) * 3); bone[i * 4 + k] = b; colour[i * 4 + k] = c; });
    const o = i * 4;
    index.set(out ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2], i * 6);
  });
  return { position, normal, bone, colour, index, triangles: n * 2 };
}


const unb64 = (str) => { const bin = atob(str); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out.buffer; };
/** The smooth look's data (format sprite-forge-smooth-mesh/1): positions, palette index, two bones and a weight per corner. */
export function smoothGeometryOf(model) {
  const p = new Int16Array(unb64(model.position)); const position = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) position[i] = p[i] / model.quant;
  const colour = new Uint8Array(unb64(model.colour)); const bones = new Uint8Array(unb64(model.bones)); const weight = new Uint8Array(unb64(model.weight));
  const normal = model.normal ? Float32Array.from(new Int8Array(unb64(model.normal)), (x) => x / 127) : null;
  const index = model.indexBits === 32 ? new Uint32Array(unb64(model.index)) : new Uint16Array(unb64(model.index));
  return { position, normal, colour, bones, weight, index, triangles: index.length / 3 };
}

/**
 * One material for every surface of a soldier: MeshStandardMaterial with vertex colours, whose
 * roughness, metalness, glow and fabric come from a per-corner attribute `surface` (x rough, y metal,
 * z glow, w fabric). Fabric is a faint woven grain with soft wear patches, worked out from the
 * corner's rest position, so it sticks to the body as he moves.
 */
export function surfaceMaterial(THREE) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surface;\nvarying vec4 vSurface;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface;\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vSurface;
varying vec3 vRest;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float weave = n3(vRest * 260.0) * 0.6 + n3(vRest * 90.0) * 0.4; float wear = smoothstep(0.55, 0.85, n3(vRest * 9.0));
  diffuseColor.rgb *= 1.0 + vSurface.w * ((weave - 0.5) * 0.16 + wear * 0.10); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vSurface.z;');
  };
  return m;
}

/**
 * Build one soldier. opts: { teamColour (hex, default none: the model's own colours),
 * material (a material to use instead of the default MeshLambertMaterial with vertex colours),
 * castShadow (default true), receiveShadow (default true), aimBone (default 'chest'),
 * brighten (multiplies every colour, default 1) }.
 */
export function build(THREE, model, opts = {}) {
  const smooth = model && model.format === 'sprite-forge-smooth-mesh/1';
  if (!model || (!smooth && model.format !== 'sprite-forge-voxel-mesh/1')) throw new Error(`voxel3d: not a Sprite Forge 3D model (${model && model.format})`);
  const g = smooth ? smoothGeometryOf(model) : geometryOf(model);
  // brighten: every colour multiplied (1 = the Forge colours as they are; the 2D look lifts lit faces
  // up to two steps, so very dark kit such as the Iron Legion's may want 1.2 to 1.4 in a dim scene).
  const k0 = opts.brighten || 1;
  const pal = model.palette.map((h) => hexRGB(h).map((x) => Math.min(1, x * k0)));
  const colours = new Float32Array(g.colour.length * 3);
  const paint = (palette) => { for (let i = 0; i < g.colour.length; i++) colours.set(palette[g.colour[i]], i * 3); };
  paint(pal);
  // Skinning: every corner wholly on its bone.
  // (The smooth look lets corners near a hip or knee follow the parent bone a little, so joints bend.)
  const corners = g.colour.length;
  const skinIndex = new Uint16Array(corners * 4); const skinWeight = new Float32Array(corners * 4);
  for (let i = 0; i < corners; i++) {
    if (smooth) { const w = g.weight[i] / 255; skinIndex[i * 4] = g.bones[i * 2]; skinIndex[i * 4 + 1] = g.bones[i * 2 + 1]; skinWeight[i * 4] = 1 - w; skinWeight[i * 4 + 1] = w; }
    else { skinIndex[i * 4] = g.bone[i]; skinWeight[i * 4] = 1; }
  }
  // Corners are stored relative to the model's origin at rest; bones sit at their pivots.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(g.normal || new Float32Array(g.position.length), 3));
  const colourAttr = new THREE.BufferAttribute(colours, 3); geometry.setAttribute('color', colourAttr);
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(g.index, 1));
  if (smooth && !g.normal) geometry.computeVertexNormals();
  // A sphere big enough for every pose (lying down, falling), so the soldier is never culled by mistake.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1.6);
  geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -0.2, -1.6), new THREE.Vector3(1.2, 2.1, 1.6));

  const bones = model.skeleton.map((b) => { const bone = new THREE.Bone(); bone.name = b.name; return bone; });
  const byName = Object.fromEntries(model.skeleton.map((b, i) => [b.name, i]));
  const rest = model.skeleton.map((b) => { const pp = b.parent ? model.skeleton[byName[b.parent]].pivot : [0, 0, 0]; return [b.pivot[0] - pp[0], b.pivot[1] - pp[1], b.pivot[2] - pp[2]]; });
  model.skeleton.forEach((b, i) => { bones[i].position.set(...rest[i]); if (b.parent) bones[byName[b.parent]].add(bones[i]); });
  // The smooth look is lit per pixel, so its curves shade smoothly; cubes stay Lambert. A model with
  // surfaces (materials.json) gets one physically lit material whose roughness, metal, glow and
  // fabric come per corner from its colour, so it is still one draw call.
  if (model.surfaces) {
    const sf = new Float32Array(g.colour.length * 4);
    for (let i = 0; i < g.colour.length; i++) sf.set(model.surfaces[g.colour[i]], i * 4);
    geometry.setAttribute('surface', new THREE.BufferAttribute(sf, 4));
  }
  const material = opts.material || (model.surfaces ? surfaceMaterial(THREE) : smooth ? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 12, specular: 0x161616 }) : new THREE.MeshLambertMaterial({ vertexColors: true }));
  // three.js before r129 only skins a mesh whose material asks for it.
  if (Number.parseInt(THREE.REVISION, 10) < 129) material.skinning = true;
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = model.unit; mesh.castShadow = opts.castShadow !== false; mesh.receiveShadow = opts.receiveShadow !== false;
  const roots = model.skeleton.map((b, i) => (b.parent ? null : bones[i])).filter(Boolean);
  for (const r of roots) mesh.add(r);
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  // The whole body grown or shrunk (a broad or short race) sits on an outer group, so the skin is untouched.
  const object = new THREE.Group(); object.name = `forge3d:${model.unit}`; object.add(mesh);
  const st = model.stretch || [1, 1, 1]; object.scale.set(st[0], st[1], st[2]);

  // Anchors: empty objects on their bones (muzzle facing along its direction).
  const anchors = {};
  for (const [name, a] of Object.entries(model.anchors || {})) {
    const o = new THREE.Object3D(); o.name = `anchor:${name}`; o.position.set(...a.at);
    if (a.dir) { const d = new THREE.Vector3(...a.dir).normalize(); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); }
    (bones[byName[a.bone]] || bones[0]).add(o); anchors[name] = o;
  }

  // Team colour: the team letters take the new colour, each keeping how much lighter or darker it was.
  const team = (model.team && model.team.colours) || [];
  const ref = team.length ? Math.max(...team.map((i) => luma(pal[i]))) || 1 : 1;
  const setTeamColour = (hex) => {
    if (!team.length) return;
    const c = hexRGB(hex); const p = pal.slice();
    for (const i of team) { const k = luma(pal[i]) / ref; p[i] = c.map((x) => Math.min(1, x * k)); }
    paint(p); colourAttr.needsUpdate = true;
  };
  if (opts.teamColour) setTeamColour(opts.teamColour);

  // Playing: frames are blended for smooth motion; a loop wraps, anything else holds its last frame.
  const q0 = new THREE.Quaternion(); const q1 = new THREE.Quaternion(); const aimQ = new THREE.Quaternion(); const X = new THREE.Vector3(1, 0, 0);
  const aimBone = bones[byName[opts.aimBone || 'chest']] || null; let aim = 0;
  let current = null;
  const play = (name, tMs = 0) => {
    const a = model.anims[name]; if (!a) return false; current = name;
    const total = a.frames * a.ms; let t = Math.max(0, tMs);
    if (a.loop) t %= total; else t = Math.min(t, (a.frames - 1) * a.ms);
    const f = t / a.ms; const i0 = Math.floor(f); const i1 = a.loop ? (i0 + 1) % a.frames : Math.min(i0 + 1, a.frames - 1); const k = f - i0;
    model.skeleton.forEach((b, bi) => {
      const tr = a.tracks[b.name]; const bone = bones[bi];
      if (!tr) { bone.position.set(...rest[bi]); bone.quaternion.set(0, 0, 0, 1); bone.scale.set(1, 1, 1); return; }
      if (tr.q) { q0.fromArray(tr.q, i0 * 4); q1.fromArray(tr.q, i1 * 4); bone.quaternion.copy(q0).slerp(q1, k); } else bone.quaternion.set(0, 0, 0, 1);
      if (tr.p) { const p = tr.p; bone.position.set(rest[bi][0] + p[i0 * 3] + (p[i1 * 3] - p[i0 * 3]) * k, rest[bi][1] + p[i0 * 3 + 1] + (p[i1 * 3 + 1] - p[i0 * 3 + 1]) * k, rest[bi][2] + p[i0 * 3 + 2] + (p[i1 * 3 + 2] - p[i0 * 3 + 2]) * k); } else bone.position.set(...rest[bi]);
      if (tr.s) { const s = tr.s; bone.scale.set(s[i0 * 3] + (s[i1 * 3] - s[i0 * 3]) * k, s[i0 * 3 + 1] + (s[i1 * 3 + 1] - s[i0 * 3 + 1]) * k, s[i0 * 3 + 2] + (s[i1 * 3 + 2] - s[i0 * 3 + 2]) * k); } else bone.scale.set(1, 1, 1);
    });
    if (aimBone && aim) { aimQ.setFromAxisAngle(X, -aim); aimBone.quaternion.premultiply(aimQ); }
    return true;
  };
  const setAim = (radians) => { aim = Math.max(-1.2, Math.min(1.2, radians || 0)); };
  play(model.anims.idle ? 'idle' : Object.keys(model.anims)[0], 0);

  return {
    object, mesh, skeleton, anims: animsOf(model), triangles: g.triangles, height: model.height,
    play, setAim, setTeamColour,
    get current() { return current; },
    anchor: (name) => anchors[name] || null,
    /** The fx of an animation frame (eg 'flash' when the shot fires), so the game can add muzzle flashes or sounds. */
    fxAt: (name, tMs) => { const a = model.anims[name]; if (!a || !a.fx) return null; const f = a.loop ? Math.floor(tMs / a.ms) % a.frames : Math.min(a.frames - 1, Math.floor(tMs / a.ms)); return a.fx[f] || null; },
    dispose() { geometry.dispose(); if (!opts.material) material.dispose(); if (skeleton.dispose) skeleton.dispose(); if (object.parent) object.parent.remove(object); },
  };
}

/** Fetch a model file and build it. */
export async function load(THREE, url, opts) {
  const r = await fetch(url); if (!r.ok) throw new Error(`voxel3d: could not load ${url} (${r.status})`);
  return build(THREE, await r.json(), opts);
}
