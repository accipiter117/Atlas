// Your own gun and arms, drawn in front of the camera from simple shapes at
// real size (a rifle is about 85 cm long). Each weapon family has its own
// build: sights you really aim through, a magazine that drops out on reload,
// a shotgun pump that racks, brass that flies out of the ejection port, and a
// muzzle flash that lights the gun. Edges are chamfered so they catch the
// light, stocks and grips are cut from side profiles, and metal picks up a
// soft sky reflection. Colours come from classes.json (body, trim, and the
// furniture, stock and handguard styles), sleeves from factions.json.
// Presentation only.

import { fxRandom } from './fxRandom.js';
import { sight } from './sights.js';
import { wear, gunSpace } from './gunWear.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function std(colour, metal, rough, extra = {}) {
  // Rough, non-metal surfaces take less of the sky reflection than bare metal does.
  return new THREE.MeshStandardMaterial({ color: colour, metalness: metal, roughness: rough, envMapIntensity: 0.25 + metal * 0.9, ...extra });
}

/** Wood grain, painted once: long darker streaks along the stock (cosmetic dice only). */
let grainTex = null;
function woodGrain() {
  if (grainTex) return grainTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const rnd = fxRandom(57);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 46; i++) {
    const y = rnd() * 64, a = 0.05 + rnd() * 0.16;
    g.strokeStyle = `rgba(60, 34, 14, ${a.toFixed(3)})`;
    g.lineWidth = 0.6 + rnd() * 1.8;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x / 40 + i) * (1 + rnd() * 2));
    g.stroke();
  }
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.repeat.set(3, 9);
  return grainTex;
}

// Shared shapes, made once: a box with chamfered edges, and a side profile cut out and given thickness.
const geoCache = new Map();

// How finely the gun is built. 'low' (the Decay look) makes plain boxes, six-sided barrels and
// unbevelled profiles, the polygon budget of a 1997 console. Set before any gun is built.
let LOW = false;
export function setGunDetail(level) { LOW = level === 'low'; }
const segs = (n) => (LOW ? Math.max(5, Math.min(n, 6)) : n);

/** A box w x h x d centred on the origin, its edges chamfered by r so they catch the light. */
function chamferBox(w, h, d, r) {
  r = LOW ? 0 : Math.min(r, w * 0.3, h * 0.3, d * 0.3);
  if (r < 0.0008) return cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  return cached(`c${w},${h},${d},${r}`, () => {
    const s = new THREE.Shape();
    const x0 = -w / 2 + r, y0 = -h / 2 + r;
    s.moveTo(x0, y0); s.lineTo(-x0, y0); s.lineTo(-x0, -y0); s.lineTo(x0, -y0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    g.computeVertexNormals();
    return g;
  });
}

function cached(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

/** A small kit for placing parts in a group. */
function kit(group) {
  return {
    box(m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
      const mesh = new THREE.Mesh(chamferBox(w, h, d, Math.min(w, h, d) > 0.007 ? 0.0028 : 0), m);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      group.add(mesh); return mesh;
    },
    /** A cylinder lying along the barrel (z), upright ('y') or across ('x'). */
    cyl(m, r, len, x, y, z, axis = 'z', seg = 16, r2 = r) {
      seg = segs(seg);
      const mesh = new THREE.Mesh(cached(`y${r},${r2},${len},${seg}`, () => new THREE.CylinderGeometry(r2, r, len, seg)), m);
      mesh.position.set(x, y, z);
      if (axis === 'z') mesh.rotation.x = Math.PI / 2;
      if (axis === 'x') mesh.rotation.z = Math.PI / 2;
      group.add(mesh); return mesh;
    },
    /** A ring facing along the gun (an aperture, a sight housing). */
    ring(m, r, tube, x, y, z) {
      const mesh = new THREE.Mesh(cached(`r${r},${tube},${LOW}`, () => new THREE.TorusGeometry(r, tube, LOW ? 4 : 8, LOW ? 8 : 28)), m);
      mesh.position.set(x, y, z);
      group.add(mesh); return mesh;
    },
    /** A flat round pane facing along the gun (a lens). */
    disc(m, r, x, y, z) {
      const mesh = new THREE.Mesh(cached(`d${r},${LOW}`, () => new THREE.CircleGeometry(r, LOW ? 6 : 28)), m);
      mesh.position.set(x, y, z);
      group.add(mesh); return mesh;
    },
    ball(m, r, x, y, z) {
      const mesh = new THREE.Mesh(cached(`s${r},${LOW}`, () => new THREE.SphereGeometry(r, LOW ? 6 : 12, LOW ? 4 : 10)), m);
      mesh.position.set(x, y, z);
      group.add(mesh); return mesh;
    },
    /**
     * A part cut from a side profile: pts are [z, y] corners (z along the gun,
     * negative towards the muzzle), given width w across the gun, with rounded edges.
     */
    profile(m, pts, w, x = 0, bevel = 0.003) {
      if (LOW) bevel = 0;
      const key = `p${w},${bevel},${pts.flat().map((v) => v.toFixed(4)).join(',')}`;
      const geo = cached(key, () => {
        const s = new THREE.Shape();
        s.moveTo(-pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) s.lineTo(-pts[i][0], pts[i][1]);
        s.closePath();
        const b = Math.min(bevel, w * 0.3);
        const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.6, bevelSegments: 2, curveSegments: LOW ? 1 : 4 });
        g.translate(0, 0, -(w - 2 * b) / 2);
        g.rotateY(Math.PI / 2);
        g.computeVertexNormals();
        return g;
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.x = x;
      group.add(mesh); return mesh;
    },
  };
}

/** Rail teeth along the top of a receiver. */
function rail(k, m, y, z0, z1) {
  k.box(m, 0.022, 0.008, z1 - z0, 0, y, (z0 + z1) / 2);
  for (let z = z0 + 0.008; z < z1; z += 0.016) k.box(m, 0.026, 0.006, 0.008, 0, y + 0.007, z);
}

/** A trigger guard (a loop under the receiver) and the trigger inside it, from z0 (front) to z1. */
function triggerGroup(k, M, y, z0, z1, m = M.polymer) {
  const len = z1 - z0;
  k.box(m, 0.012, 0.006, len, 0, y - 0.034, (z0 + z1) / 2);
  k.box(m, 0.012, 0.034, 0.006, 0, y - 0.017, z0 + 0.003);
  const trig = k.box(M.steel, 0.006, 0.026, 0.005, 0, y - 0.016, z0 + len * 0.45, 0.35);
  return trig;
}

/** A pistol grip raked back from the receiver: top at y, front at z. */
function pistolGrip(k, m, y, z, scale = 1, rake = 0.035, wide = 0.034) {
  const s = scale;
  const g = k.profile(m, [
    [z, y], [z + 0.058 * s, y], [z + 0.062 * s + rake, y - 0.1 * s], [z + 0.058 * s + rake, y - 0.118 * s],
    [z + 0.012 * s + rake, y - 0.12 * s], [z + 0.004 * s + rake * 0.8, y - 0.1 * s], [z + 0.012 * s + rake * 0.55, y - 0.075 * s],
    [z + 0.002 * s + rake * 0.45, y - 0.058 * s], [z + 0.008 * s + rake * 0.3, y - 0.038 * s], [z - 0.002 * s, y - 0.02 * s],
  ], wide, 0, 0.005);
  // A tang along the top, so the grip always meets the receiver or frame above it.
  k.box(m, wide * 0.92, 0.016, 0.064 * s, 0, y + 0.004, z + 0.03 * s);
  return g;
}

/** Grip texture: a few dark lines across the back strap. */
function stipple(k, M, y, z, n, step, rake) {
  for (let i = 0; i < n; i++) k.box(M.black, 0.036, 0.003, 0.012, 0, y - 0.03 - i * step, z + 0.05 + (i * step) * rake);
}

/** A rounded limb from a to b (a sleeve, a forearm), as a tapered cylinder. */
function limb(group, m, a, b, r0, r1) {
  const d = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), segs(16)), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  group.add(mesh);
  return mesh;
}

function arms(k, M, grip, fore, group, pistol = false) {
  // Trigger hand: a glove wrapped round the grip, knuckles showing, the index finger along the guard.
  k.box(M.glove, 0.05, 0.07, 0.058, grip.x + 0.004, grip.y - 0.008, grip.z + 0.004, 0.25);
  for (let i = 0; i < 3; i++) k.box(M.glove, 0.016, 0.02, 0.026, grip.x - 0.027, grip.y + 0.012 - i * 0.021, grip.z - 0.018 + i * 0.006, 0.25);
  k.box(M.glove, 0.014, 0.014, 0.05, grip.x - 0.02, grip.y + 0.035, grip.z - 0.04);
  // Thumb: wrapped over the top on a long gun, laid along the frame on a handgun (so it stays out of the sights).
  if (pistol) k.box(M.glove, 0.016, 0.016, 0.05, grip.x - 0.022, grip.y + 0.03, grip.z - 0.02);
  else k.ball(M.glove, 0.024, grip.x + 0.02, grip.y + 0.02, grip.z + 0.02);
  k.box(M.gloveDark, 0.052, 0.024, 0.03, grip.x + 0.004, grip.y - 0.028, grip.z + 0.04, 0.25);
  const wristR = V(grip.x + 0.03, grip.y - 0.03, grip.z + 0.06), elbowR = V(grip.x + 0.17, grip.y - 0.25, grip.z + 0.42);
  limb(group, M.cuff, wristR, wristR.clone().lerp(elbowR, 0.12), 0.036, 0.04);
  limb(group, M.sleeve, wristR.clone().lerp(elbowR, 0.1), elbowR, 0.042, 0.055);
  limb(group, M.sleeveDark, wristR.clone().lerp(elbowR, 0.1), wristR.clone().lerp(elbowR, 0.16), 0.044, 0.046);
  if (M.band) {
    // The Iron Legion armband: crimson with a white disc.
    const at = wristR.clone().lerp(elbowR, 0.72);
    limb(group, M.band, at, wristR.clone().lerp(elbowR, 0.86), 0.053, 0.056);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), M.disc);
    disc.position.copy(wristR.clone().lerp(elbowR, 0.79)).add(V(0.054, 0, 0));
    disc.rotation.y = Math.PI / 2;
    group.add(disc);
  }
  // Support hand wrapped under the fore end, the arm running down and left.
  k.box(M.glove, 0.064, 0.036, 0.09, fore.x, fore.y - 0.022, fore.z);
  for (let i = 0; i < 4; i++) k.box(M.glove, 0.014, 0.048, 0.019, fore.x - 0.034, fore.y + 0.004, fore.z - 0.036 + i * 0.021);
  k.box(M.gloveDark, 0.03, 0.016, 0.07, fore.x - 0.03, fore.y + 0.026, fore.z - 0.005);
  if (!pistol) k.ball(M.glove, 0.022, fore.x + 0.03, fore.y - 0.01, fore.z + 0.04);
  k.box(M.glove, 0.016, 0.03, 0.05, fore.x + 0.033, fore.y + 0.012, fore.z - 0.01, 0, 0, -0.3);
  const wristL = V(fore.x - 0.01, fore.y - 0.04, fore.z + 0.06), elbowL = V(fore.x - 0.2, fore.y - 0.27, fore.z + 0.36);
  limb(group, M.cuff, wristL, wristL.clone().lerp(elbowL, 0.12), 0.035, 0.04);
  limb(group, M.sleeve, wristL.clone().lerp(elbowL, 0.1), elbowL, 0.042, 0.055);
  limb(group, M.sleeveDark, wristL.clone().lerp(elbowL, 0.1), wristL.clone().lerp(elbowL, 0.16), 0.044, 0.046);
}

/** A magazine in one of several styles, built into the magazine group (so it can drop on reload). */
function magazine(km, M, style, z) {
  if (style === 'curved') {
    // A curved rifle magazine cut from one profile, with ribs and a base plate.
    const pts = [];
    const r0 = 0.6, a0 = 0.02, a1 = 0.27;
    for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * (i / 6); pts.push([z - 0.036 - (r0 - Math.cos(a) * r0) * 0.6 + Math.sin(a) * 0.05, -0.035 - Math.sin(a) * r0 * 0.5]); }
    const back = [];
    for (let i = 6; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / 6); back.push([z + 0.036 - (r0 - Math.cos(a) * r0) * 0.6 + Math.sin(a) * 0.05 - Math.sin(a) * 0.04, -0.035 - Math.sin(a) * r0 * 0.5]); }
    km.profile(M.polymer, [...pts, ...back], 0.03, 0, 0.003);
    const end = pts[6];
    km.box(M.magBase, 0.034, 0.012, 0.08, 0, end[1] - 0.003, end[0] + 0.03, 0.27);
    for (let i = 0; i < 4; i++) {
      const a = a0 + (a1 - a0) * (0.2 + i * 0.2);
      km.box(M.black, 0.031, 0.004, 0.05, 0, -0.035 - Math.sin(a) * r0 * 0.5, z - (r0 - Math.cos(a) * r0) * 0.6 + Math.sin(a) * 0.03, a);
    }
  } else if (style === 'box') {
    km.box(M.polymer, 0.036, 0.09, 0.078, 0, -0.07, z);
    for (const s of [-1, 1]) km.box(M.black, 0.002, 0.06, 0.012, s * 0.0185, -0.07, z + 0.022);
    km.box(M.magBase, 0.04, 0.012, 0.084, 0, -0.118, z);
  } else if (style === 'straight' || style === 'long') {
    const h = style === 'long' ? 0.2 : 0.15;
    km.box(M.polymer, 0.028, h, 0.04, 0, -0.03 - h / 2, z);
    for (let i = 0; i < 4; i++) km.ball(M.black, 0.0028, 0.0142, -0.05 - i * h / 5, z + 0.008);
    km.box(M.magBase, 0.032, 0.01, 0.046, 0, -0.03 - h - 0.004, z + 0.002);
  } else if (style === 'drum') {
    km.cyl(M.accent, 0.085, 0.07, 0, -0.1, z, 'x', 28);
    km.cyl(M.steel, 0.07, 0.074, 0, -0.1, z, 'x', 28);
    km.cyl(M.accent, 0.03, 0.08, 0, -0.1, z, 'x', 14);
    km.cyl(M.steelLight, 0.012, 0.084, 0, -0.1, z, 'x', 10);
    km.box(M.polymer, 0.03, 0.05, 0.05, 0, -0.035, z + 0.01);
    for (let i = 0; i < 5; i++) km.box(M.brass, 0.05, 0.008, 0.012, 0, -0.02 + i * 0.008, z + i * 0.012);
  } else if (style === 'belt') {
    km.box(M.accent, 0.1, 0.12, 0.13, 0.0, -0.1, z);                       // ammunition box
    km.box(M.polymer, 0.06, 0.04, 0.07, 0, -0.022, z + 0.01);              // feed chute up into the gun
    km.box(M.black, 0.104, 0.014, 0.134, 0, -0.04, z);
    km.box(M.steel, 0.08, 0.008, 0.02, 0, -0.03, z + 0.05);
    for (const s of [-1, 1]) km.box(M.steel, 0.004, 0.02, 0.08, s * 0.051, -0.1, z);
    for (let i = 0; i < 7; i++) {
      km.cyl(M.brass, 0.005, 0.032, 0.03, -0.035 + i * 0.012, z + 0.03 - i * 0.01, 'x', 8);
      km.box(M.steel, 0.036, 0.004, 0.004, 0.03, -0.035 + i * 0.012, z + 0.036 - i * 0.01);
    }
  } else if (style === 'top') {
    km.box(M.glass, 0.05, 0.03, 0.22, 0, 0.11, z);                         // see-through top magazine
    for (let i = 0; i < 9; i++) km.box(M.brass, 0.008, 0.012, 0.016, 0, 0.11, z - 0.09 + i * 0.022);
    km.box(M.polymer, 0.054, 0.034, 0.03, 0, 0.11, z + 0.12);
  } else if (style === 'grip') {
    km.box(M.magBase, 0.026, 0.012, 0.044, 0, -0.112, z + 0.006, 0.3);
  }
}

/** A device on the end of the barrel. Returns the new muzzle position. */
function muzzleDevice(k, M, kind, y, z, size) {
  if (kind === 'suppressor') {
    k.cyl(M.black, 0.025 * size, 0.18 * size, 0, y, z - 0.09 * size, 'z', 20);
    k.cyl(M.steel, 0.026 * size, 0.012, 0, y, z - 0.006, 'z', 20);
    k.cyl(M.steel, 0.0255 * size, 0.008, 0, y, z - 0.176 * size, 'z', 20);
    return z - 0.18 * size;
  }
  if (kind === 'compensator') {
    const L = 0.06 * size, w = 0.034 * size;
    k.box(M.steelLight, w, w, L, 0, y, z - L / 2);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(M.black, 0.002, w * 0.6, 0.008, s * (w / 2 + 0.0005), y, z - 0.012 - i * 0.017 * size);
    for (let i = 0; i < 2; i++) k.box(M.black, w * 0.5, 0.002, 0.01, 0, y + w / 2 + 0.0005, z - 0.018 - i * 0.02 * size);
    return z - L;
  }
  if (kind === 'flashHider') {
    // Open three-prong hider: the gas burns out between the tines instead of in front of you.
    k.cyl(M.black, 0.015 * size, 0.03 * size, 0, y, z - 0.015 * size, 'z', 16);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      k.box(M.black, 0.006 * size, 0.006 * size, 0.055 * size, Math.cos(a) * 0.011 * size, y + Math.sin(a) * 0.011 * size, z - 0.055 * size);
    }
    return z - 0.083 * size;
  }
  if (kind === 'birdcage') {
    // A slotted flash hider: what a rifle carries when nothing else is fitted.
    k.cyl(M.steelLight, 0.013 * size, 0.05 * size, 0, y, z - 0.025 * size, 'z', 16);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      k.box(M.black, 0.003, 0.003, 0.032 * size, Math.cos(a) * 0.0125 * size, y + Math.sin(a) * 0.0125 * size, z - 0.03 * size);
    }
    return z - 0.05 * size;
  }
  if (kind === 'brake') {
    // A muzzle brake with side ports, for heavy rifles.
    const w = 0.03 * size, L = 0.07 * size;
    k.box(M.steel, w, w * 0.9, L, 0, y, z - L / 2);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(M.black, 0.002, w * 0.55, 0.012 * size, s * (w / 2 + 0.0005), y, z - 0.014 * size - i * 0.02 * size);
    return z - L;
  }
  // Choke: a knurled ring.
  k.cyl(M.steelLight, 0.022, 0.035, 0, y, z - 0.017, 'z', 18);
  for (let i = 0; i < 3; i++) k.cyl(M.black, 0.0225, 0.003, 0, y, z - 0.006 - i * 0.011, 'z', 18);
  return z - 0.035;
}

/** A grip, bipod or laser under the fore end. */
function underbarrel(k, M, kind, fore, underY, pistolKind) {
  if (kind === 'laser') {
    const x = pistolKind ? 0 : 0.042, y = pistolKind ? -0.002 : underY + 0.032, z = pistolKind ? -0.06 : fore.z - 0.08;
    k.box(M.polymer, pistolKind ? 0.026 : 0.022, 0.024, 0.06, x, y, z);
    k.box(M.steel, 0.024, 0.006, 0.05, x, y + 0.014, z);
    k.cyl(M.black, 0.006, 0.004, x, y + 0.002, z - 0.031, 'z', 10);
    k.ball(M.dot, 0.0035, x, y + 0.002, z - 0.033);
    return;
  }
  const y0 = underY - 0.006, z0 = fore.z - 0.1;
  k.box(M.steel, 0.03, 0.008, 0.05, 0, y0 + 0.004, z0);
  if (kind === 'vgrip') {
    k.box(M.polymer, 0.026, 0.085, 0.03, 0, y0 - 0.045, z0, 0.08);
    for (let i = 0; i < 4; i++) k.box(M.black, 0.027, 0.004, 0.031, 0, y0 - 0.02 - i * 0.017, z0 + 0.002 * i, 0.08);
    k.box(M.accent, 0.03, 0.01, 0.034, 0, y0 - 0.09, z0 + 0.006);
  } else if (kind === 'agrip') {
    k.profile(M.polymer, [[z0 - 0.04, y0], [z0 + 0.05, y0], [z0 + 0.05, y0 - 0.01], [z0 - 0.025, y0 - 0.045], [z0 - 0.04, y0 - 0.04]], 0.026, 0, 0.003);
    k.box(M.accent, 0.027, 0.006, 0.05, 0, y0 - 0.03, z0 - 0.004, -0.45);
  } else if (kind === 'bipod') {
    k.box(M.steel, 0.034, 0.02, 0.03, 0, y0 - 0.008, z0);
    for (const s of [-1, 1]) {
      const leg = k.cyl(M.steelLight, 0.0045, 0.22, s * 0.012, y0 - 0.018, z0 - 0.115, 'z', 8);
      leg.rotation.z = s * 0.06;
      k.box(M.black, 0.012, 0.008, 0.016, s * 0.014, y0 - 0.02, z0 - 0.225);
    }
  }
}

/** A folded bipod tucked under a machine gun's barrel. */
function foldedBipod(k, M, y, z) {
  k.box(M.steel, 0.034, 0.018, 0.03, 0, y, z);
  for (const s of [-1, 1]) {
    k.cyl(M.steelLight, 0.005, 0.2, s * 0.013, y - 0.012, z + 0.1, 'z', 10);
    k.box(M.rubber, 0.012, 0.01, 0.02, s * 0.013, y - 0.013, z + 0.205);
  }
}

/** Stocks, by style, fixed to the back of the receiver at z0 with the top at y. */
function stock(k, M, style, y, z0, furn) {
  if (style === 'none') {
    k.box(M.steel, 0.03, 0.03, 0.02, 0, y - 0.03, z0 + 0.01);
    return;
  }
  if (style === 'collapsible' || style === 'folding' || style === 'skeleton') {
    if (style === 'collapsible') {
      k.cyl(M.steel, 0.015, 0.2, 0, y - 0.025, z0 + 0.1, 'z', 16);
      k.cyl(M.steelLight, 0.017, 0.01, 0, y - 0.025, z0 + 0.012, 'z', 16);
      k.profile(furn, [[z0 + 0.1, y - 0.005], [z0 + 0.25, y - 0.012], [z0 + 0.255, y - 0.105], [z0 + 0.235, y - 0.112], [z0 + 0.18, y - 0.075], [z0 + 0.12, y - 0.06], [z0 + 0.1, y - 0.045]], 0.044, 0, 0.005);
      k.box(M.rubber, 0.046, 0.11, 0.018, 0, y - 0.06, z0 + 0.258);
      k.box(M.black, 0.03, 0.006, 0.06, 0, y - 0.004, z0 + 0.16);
    } else {
      // A wire or skeleton stock: two struts and a butt plate.
      const L = style === 'skeleton' ? 0.26 : 0.22;
      k.box(M.steel, 0.012, 0.012, L, 0, y - 0.02, z0 + L / 2);
      k.box(M.steel, 0.012, 0.012, L * 1.02, 0, y - 0.075, z0 + L / 2 + 0.004, -0.06);
      k.profile(style === 'skeleton' ? furn : M.steel, [[z0 + L - 0.01, y - 0.005], [z0 + L + 0.012, y - 0.005], [z0 + L + 0.016, y - 0.115], [z0 + L - 0.006, y - 0.115]], 0.038, 0, 0.004);
      k.box(M.rubber, 0.04, 0.1, 0.008, 0, y - 0.06, z0 + L + 0.018);
      k.box(M.steel, 0.03, 0.04, 0.024, 0, y - 0.04, z0 + 0.01);
    }
    return;
  }
  if (style === 'traditional' || style === 'thumbhole') {
    // A rifle stock with a wrist and a raised comb, ending in a rubber pad.
    // The comb drops towards the heel, as real stocks do, so it sits below your eye when aiming.
    k.profile(furn, [[z0, y], [z0 + 0.06, y - 0.012], [z0 + 0.34, y - 0.03], [z0 + 0.35, y - 0.036], [z0 + 0.36, y - 0.15], [z0 + 0.25, y - 0.115], [z0 + 0.12, y - 0.085], [z0 + 0.06, y - 0.1], [z0 + 0.035, y - 0.1], [z0 + 0.02, y - 0.05], [z0, y - 0.045]], 0.044, 0, 0.007);
    if (style === 'thumbhole') k.profile(M.black, [[z0 + 0.075, y - 0.035], [z0 + 0.13, y - 0.035], [z0 + 0.125, y - 0.06], [z0 + 0.085, y - 0.065]], 0.046, 0, 0.002);
    k.box(M.rubber, 0.046, 0.12, 0.016, 0, y - 0.092, z0 + 0.362, 0.08);
    return;
  }
  if (style === 'chassis') {
    // A skeletal precision stock with an adjustable cheek riser.
    k.profile(furn, [[z0, y], [z0 + 0.3, y - 0.02], [z0 + 0.32, y - 0.13], [z0 + 0.29, y - 0.13], [z0 + 0.25, y - 0.07], [z0 + 0.06, y - 0.06], [z0, y - 0.04]], 0.04, 0, 0.004);
    k.profile(M.black, [[z0 + 0.1, y - 0.03], [z0 + 0.24, y - 0.04], [z0 + 0.245, y - 0.06], [z0 + 0.1, y - 0.05]], 0.042, 0, 0.002);
    k.box(M.accent, 0.036, 0.022, 0.15, 0, y + 0.012, z0 + 0.19);
    for (const dz of [0.15, 0.23]) k.cyl(M.steelLight, 0.004, 0.02, 0, y - 0.004, z0 + dz, 'y', 8);
    k.box(M.rubber, 0.042, 0.12, 0.016, 0, y - 0.07, z0 + 0.325);
    return;
  }
  // Fixed: a solid polymer or wooden stock running straight back from the receiver.
  k.profile(furn, [[z0, y], [z0 + 0.3, y - 0.022], [z0 + 0.31, y - 0.135], [z0 + 0.22, y - 0.115], [z0 + 0.08, y - 0.065], [z0, y - 0.06]], 0.046, 0, 0.006);
  k.box(M.rubber, 0.048, 0.11, 0.016, 0, y - 0.078, z0 + 0.315);
  k.box(M.black, 0.002, 0.03, 0.1, 0.0235, y - 0.03, z0 + 0.16);
}

/** Build one weapon from its model in classes.json. Returns the group and what the animation needs. */
export function buildGun(weaponId, model, faction, opts = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const mag = new THREE.Group();
  g.add(body);
  const k = kit(body), km = kit(mag);
  const wood = model.furniture === 'wood';
  const M = {
    steel: std('#34383e', 0.55, 0.42),
    steelLight: std('#5d626a', 0.6, 0.35),
    black: std('#0a0a0b', 0.2, 0.9),
    rubber: std('#1a1a1c', 0, 0.95),
    polymer: std(model.body, 0.08, 0.68),
    accent: std(model.trim, 0.25, 0.55),
    wood: std(new THREE.Color(model.trim).multiplyScalar(0.8), 0, 0.62, { map: woodGrain() }),
    scope: std('#24272b', 0.5, 0.45),
    magBase: std('#2b2d31', 0.4, 0.5),
    glass: std('#9fd3ff', 0.2, 0.05, { transparent: true, opacity: 0.28 }),
    dot: new THREE.MeshBasicMaterial({ color: '#ff2a1a' }),
    amber: new THREE.MeshBasicMaterial({ color: '#ffb02e' }),
    lensGlass: std('#7fb6d9', 0.3, 0.05, { transparent: true, opacity: 0.16 }),
    tab: std('#d9762b', 0.05, 0.7),
    lens: std('#3a6a8f', 0.5, 0.1, { emissive: '#0d2233', emissiveIntensity: 0.6 }),
    coat: std('#ffb060', 0.4, 0.05, { transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }),
    germanium: std('#3b2f4a', 0.9, 0.12, { emissive: '#1a0f24', emissiveIntensity: 0.5 }),
    nvGlass: new THREE.MeshBasicMaterial({ color: '#2fd25a' }),
    irLens: std('#5a1a1a', 0.3, 0.2, { emissive: '#2a0505', emissiveIntensity: 0.6 }),
    sightDot: new THREE.MeshBasicMaterial({ color: '#f4f1e8' }),
    brass: std('#c9a14a', 0.75, 0.3),
    shell: std('#a8261c', 0.15, 0.55),
    glove: std(faction.glove, 0.05, 0.85),
    gloveDark: std(new THREE.Color(faction.glove).multiplyScalar(0.7), 0.05, 0.9),
    sleeve: std(faction.sleeve, 0.0, 0.95),
    sleeveDark: std(new THREE.Color(faction.sleeve).multiplyScalar(0.75), 0.0, 0.95),
    cuff: std(faction.cuff ?? faction.glove, 0.0, 0.9),
    band: faction.band ? std(faction.band, 0, 0.8) : null,
    disc: std('#f2efe6', 0, 0.8),
  };
  // Wear: bare metal on rubbed edges and scratches on the metal and furniture; grain and
  // uneven sheen on everything you hold (gloves and sleeves get only a little grain).
  const bareSteel = '#a3a7ad';
  for (const [key, w] of Object.entries({
    steel: { edge: 0.9, scuff: 0.8 }, steelLight: { edge: 0.7, scuff: 0.6 }, scope: { edge: 0.8, scuff: 0.5 },
    magBase: { edge: 1, scuff: 0.7 }, polymer: { edge: 0.55, scuff: 0.5, bare: '#7d8086' },
    accent: { edge: 0.6, scuff: 0.4 }, wood: { edge: 0.5, scuff: 0.3, bare: '#c7a27a' }, black: { edge: 0.3, scuff: 0.3, bare: '#55585d' },
    glove: { grit: 0.6 }, gloveDark: { grit: 0.6 }, sleeve: { grit: 0.8 }, sleeveDark: { grit: 0.8 }, cuff: { grit: 0.6 },
  })) wear(M[key], { bare: bareSteel, grit: 1, ...w });
  const furn = wood ? M.wood : M.polymer;
  const kind = model.kind ?? weaponId;
  const BASE = { rifle: 0.62, lmg: 0.78, dmr: 0.86, smg: 0.46, shotgun: 0.7, pistol: 0.2, revolver: 0.26 };
  // A longer or shorter gun of a family gets a longer or shorter front end; the receiver keeps its size.
  const fl = (model.length ?? BASE[kind] ?? 0.6) - (BASE[kind] ?? 0.6);
  const info = {};
  let sightY, muzzleY = 0.05, muzzleZ, ejectZ = -0.1, pump = null, pistolSlide = null, magZ = -0.18, muzzleKind = null;
  let grip = V(0, -0.075, 0.07), fore, underY;
  const hasStock = (d) => model.stock ?? d;

  if (kind === 'rifle') {
    // Upper receiver: ejection port, dust cover, brass deflector, forward assist and charging handle.
    k.box(M.steel, 0.052, 0.052, 0.4, 0, 0.06, -0.135);
    k.box(M.black, 0.003, 0.018, 0.062, 0.0265, 0.058, -0.1);
    k.box(M.steelLight, 0.002, 0.014, 0.05, 0.0275, 0.044, -0.1);
    k.profile(M.steel, [[-0.04, 0.05], [-0.015, 0.05], [-0.015, 0.08], [-0.03, 0.08]], 0.012, 0.029, 0.002);
    k.cyl(M.steelLight, 0.008, 0.028, 0.03, 0.07, 0.01, 'z', 12);
    k.box(M.steel, 0.044, 0.008, 0.018, 0, 0.088, 0.07);
    rail(k, M.steel, 0.09, -0.33, 0.06);
    // Lower receiver: magazine well, trigger guard, selector.
    k.profile(M.polymer, [[-0.255, 0.034], [0.07, 0.034], [0.07, -0.002], [0.03, -0.022], [-0.12, -0.022], [-0.13, -0.04], [-0.235, -0.04], [-0.255, -0.022]], 0.054, 0, 0.003);
    k.box(M.black, 0.002, 0.03, 0.08, 0.0275, -0.015, -0.18);
    k.cyl(M.steelLight, 0.006, 0.006, 0.029, 0.012, 0.015, 'x', 12);
    k.box(M.steel, 0.012, 0.022, 0.006, 0.03, 0.002, -0.07);
    triggerGroup(k, M, -0.02, -0.12, -0.01);
    pistolGrip(k, M.polymer, -0.02, 0.03);
    stipple(k, M, -0.02, 0.03, 4, 0.02, 0.45);
    // Handguard by style.
    const hgStart = -0.34, hgLen = 0.27 + fl * 0.6, hgEnd = hgStart - hgLen;
    const hg = model.handguard ?? 'rail';
    if (hg === 'slab') {
      k.profile(furn, [[hgStart, 0.08], [hgEnd, 0.075], [hgEnd, 0.005], [hgStart, 0.0]], 0.064, 0, 0.008);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(M.black, 0.002, 0.012, 0.04, s * 0.033, 0.045, hgStart - 0.04 - i * (hgLen - 0.06) / 4);
    } else {
      const r = hg === 'slim' ? 0.03 : 0.035;
      k.cyl(furn, r, hgLen, 0, 0.045, hgStart - hgLen / 2, 'z', hg === 'slim' ? 16 : 8);
      const n = Math.floor((hgLen - 0.04) / 0.045);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(M.black, 0.003, hg === 'slim' ? 0.008 : 0.012, 0.03, s * r * 0.94, 0.045, hgStart - 0.04 - i * 0.045);
      if (hg === 'rail') { rail(k, M.steel, 0.083, hgEnd + 0.01, hgStart); for (const s of [-1, 1]) k.box(M.steel, 0.008, 0.016, hgLen - 0.04, s * 0.033, 0.045, hgStart - hgLen / 2, 0, 0, 0); }
      else rail(k, M.steel, 0.08, hgStart - 0.11, hgStart);
    }
    k.cyl(M.accent, 0.038, 0.022, 0, 0.045, hgStart + 0.005, 'z', 20);
    // Barrel: gas block and a flash hider.
    const bl = (model.barrel ?? 0.2) + fl * 0.4;
    k.cyl(M.steel, 0.0105, bl + 0.02, 0, 0.05, hgEnd - bl / 2);
    k.box(M.steel, 0.026, 0.03, 0.022, 0, 0.05, hgEnd - 0.03);
    k.box(M.steel, 0.012, 0.034, 0.012, 0, 0.07, hgEnd - 0.03);
    muzzleZ = hgEnd - bl; muzzleKind = model.suppressor ? 'suppressor' : 'birdcage';
    stock(k, M, hasStock('collapsible'), 0.08, 0.07, furn);
    // Iron sights: the front sight stands on the end of the handguard.
    sightY = sight(k, M, model.sight ?? 'holo', 0.1, -0.12, hgLen + 0.19, info);
    fore = V(0, 0.008, -0.46 - fl * 0.3); magZ = -0.18; underY = hg === 'slab' ? 0.0 : 0.045 - (hg === 'slim' ? 0.03 : 0.035);
  } else if (kind === 'lmg') {
    // Heavy receiver with a hinged feed cover, a perforated barrel jacket and a carry handle.
    k.box(M.steel, 0.074, 0.098, 0.46, 0, 0.03, -0.12);
    k.box(M.polymer, 0.078, 0.034, 0.28, 0, 0.096, -0.1);
    k.cyl(M.steelLight, 0.009, 0.082, 0, 0.098, 0.04, 'x', 12);
    k.box(M.steelLight, 0.03, 0.012, 0.04, 0, 0.115, -0.21);
    for (let i = 0; i < 4; i++) k.box(M.black, 0.08, 0.003, 0.008, 0, 0.113, -0.02 - i * 0.04);
    k.box(M.black, 0.003, 0.03, 0.08, 0.038, 0.03, -0.12);
    k.box(M.steelLight, 0.002, 0.022, 0.07, 0.039, 0.0, -0.05);
    const bl = (model.barrel ?? 0.3) + fl * 0.6, jacket = 0.32 + fl * 0.3;
    k.cyl(M.steel, 0.016, jacket + bl, 0, 0.05, -0.35 - (jacket + bl) / 2);
    k.cyl(M.steelLight, 0.03, jacket, 0, 0.05, -0.35 - jacket / 2, 'z', 12);
    const holes = Math.floor(jacket / 0.04);
    for (let i = 0; i < holes; i++) for (const a of [0.5, 1.57, 2.64]) k.box(M.black, 0.006, 0.006, 0.02, Math.cos(a) * 0.03, 0.05 + Math.sin(a) * 0.03, -0.37 - i * 0.04);
    k.cyl(M.accent, 0.034, 0.024, 0, 0.05, -0.35, 'z', 16);
    k.box(M.steel, 0.024, 0.05, 0.034, 0, 0.098, -0.42);
    k.box(M.steel, 0.022, 0.012, 0.14, 0, 0.125, -0.42);
    k.box(M.polymer, 0.026, 0.02, 0.09, 0, 0.13, -0.42);
    muzzleZ = -0.35 - jacket - bl; muzzleKind = 'birdcage';
    if (!model.under) foldedBipod(k, M, 0.022, muzzleZ + 0.12);
    // Sight riser on the feed cover.
    k.box(M.steel, 0.05, 0.022, 0.18, 0, 0.123, -0.12);
    rail(k, M.steel, 0.138, -0.22, -0.02);
    triggerGroup(k, M, -0.02, -0.09, 0.02);
    pistolGrip(k, M.polymer, -0.02, 0.04, 1.05);
    stipple(k, M, -0.02, 0.04, 4, 0.02, 0.45);
    stock(k, M, hasStock('skeleton'), 0.07, 0.11, furn);
    sightY = sight(k, M, model.sight ?? 'holo', 0.148, -0.13, 0.29, info);
    ejectZ = -0.12; fore = V(0, -0.01, -0.36); grip = V(0, -0.08, 0.08); magZ = -0.16; underY = 0.02;
  } else if (kind === 'dmr') {
    const bolt = !!model.bolt;
    // Receiver: round for a bolt action, square for a semi-automatic.
    if (bolt) {
      k.cyl(M.steel, 0.022, 0.3, 0, 0.035, -0.09, 'z', 24);
      k.box(M.black, 0.003, 0.016, 0.07, 0.022, 0.045, -0.04);
      k.cyl(M.steelLight, 0.008, 0.04, 0, 0.035, 0.08, 'z', 12);
    } else {
      k.box(M.steel, 0.058, 0.068, 0.38, 0, 0.03, -0.12);
      k.box(M.black, 0.003, 0.018, 0.06, 0.03, 0.04, -0.08);
      k.box(M.steel, 0.04, 0.008, 0.018, 0, 0.068, 0.06);
    }
    rail(k, M.steel, bolt ? 0.06 : 0.066, -0.24, 0.05);
    // Forend: one piece with the stock for a hunting style rifle, a free-floating tube for a chassis.
    const fe = 0.36 + fl * 0.5;
    const style = hasStock(bolt ? 'traditional' : 'thumbhole');
    if (style === 'chassis') {
      k.cyl(M.polymer, 0.032, fe, 0, 0.035, -0.32 - fe / 2, 'z', 8);
      for (let i = 0; i < Math.floor(fe / 0.06); i++) for (const s of [-1, 1]) k.box(M.black, 0.003, 0.01, 0.035, s * 0.03, 0.035, -0.35 - i * 0.06);
      k.box(M.polymer, 0.05, 0.04, 0.4, 0, -0.01, -0.14);
    } else {
      k.profile(furn, [[0.06, 0.012], [-0.32 - fe, 0.016], [-0.33 - fe, -0.005], [-0.3 - fe, -0.03], [-0.24, -0.035], [-0.09, -0.04], [-0.06, -0.02], [0.06, -0.02]], 0.05, 0, 0.007);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(M.black, 0.002, 0.012, 0.004, s * 0.0255, -0.008, -0.12 - i * 0.012);
    }
    k.box(M.accent, 0.056, 0.01, 0.03, 0, 0.02, -0.3);
    const bl = (model.barrel ?? 0.3) + fl * 0.5;
    const bStart = -0.3 - fe;
    k.cyl(M.steel, 0.014, bl + fe, 0, 0.035, bStart + fe / 2 - bl / 2, 'z', 18, 0.011);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.box(M.black, 0.002, 0.002, bl * 0.7, Math.cos(a) * 0.0125, 0.035 + Math.sin(a) * 0.0125, bStart - bl * 0.4); }
    muzzleZ = bStart - bl; muzzleKind = model.suppressor ? 'suppressor' : 'brake';
    // Bolt handle on the right (a big one on a bolt action).
    k.box(M.steel, bolt ? 0.06 : 0.045, 0.01, 0.01, bolt ? 0.05 : 0.045, 0.04, -0.01, 0, 0, bolt ? -0.35 : 0);
    k.ball(M.steelLight, bolt ? 0.016 : 0.012, bolt ? 0.083 : 0.07, bolt ? 0.028 : 0.04, -0.01);
    triggerGroup(k, M, -0.02, -0.06, 0.03, M.steel);
    if (style === 'chassis') pistolGrip(k, M.polymer, -0.02, 0.05, 1, 0.03);
    stock(k, M, style, 0.06, 0.06, furn);
    sightY = sight(k, M, model.sight ?? 'scope', bolt ? 0.065 : 0.072, -0.1, 0.6, info);
    muzzleY = 0.035; ejectZ = -0.06; fore = V(0, -0.01, -0.48 - fl * 0.3); magZ = -0.13; underY = style === 'chassis' ? 0.003 : -0.028;
  } else if (kind === 'smg') {
    const bullpup = model.mag === 'top';
    if (bullpup) {
      // A slim bullpup: a steel top receiver carrying the magazine, a moulded lower with the butt behind the grip.
      k.box(M.steel, 0.05, 0.048, 0.42, 0, 0.073, -0.07);
      k.box(M.steel, 0.034, 0.03, 0.07, 0, 0.111, 0.03);
      k.box(M.black, 0.003, 0.016, 0.05, 0.026, 0.06, 0.06);
      k.profile(M.polymer, [[-0.27, 0.05], [0.17, 0.05], [0.185, -0.02], [0.175, -0.085], [0.12, -0.085], [0.09, -0.03], [-0.07, -0.03], [-0.24, -0.02], [-0.28, 0.01]], 0.054, 0, 0.01);
      k.box(M.accent, 0.056, 0.03, 0.12, 0, 0.012, 0.08);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(M.black, 0.002, 0.01, 0.03, s * 0.0275, 0.015, -0.2 + i * 0.045);
      k.box(M.rubber, 0.056, 0.09, 0.016, 0, -0.025, 0.188, 0.1);
      k.profile(M.polymer, [[-0.2, -0.02], [-0.17, -0.02], [-0.18, -0.075], [-0.205, -0.075]], 0.03, 0, 0.004);
      triggerGroup(k, M, -0.03, -0.07, 0.0);
      pistolGrip(k, M.polymer, -0.03, -0.005, 0.9);
      k.cyl(M.steel, 0.011, 0.1, 0, 0.04, -0.32);
      muzzleZ = -0.37; muzzleKind = 'birdcage'; grip = V(0, -0.075, 0.02); fore = V(0, -0.075, -0.19); underY = -0.02;
    } else {
      k.box(M.polymer, 0.056, 0.072, 0.3, 0, 0.02, -0.12);
      k.box(M.steel, 0.058, 0.03, 0.27, 0, 0.068, -0.12);
      k.box(M.black, 0.003, 0.018, 0.05, 0.03, 0.045, -0.1);
      k.box(M.steel, 0.012, 0.012, 0.06, -0.03, 0.06, -0.2);
      rail(k, M.steel, 0.088, -0.22, 0.0);
      const sh = 0.16 + fl * 0.5;
      k.cyl(M.steelLight, 0.022, sh, 0, 0.04, -0.26 - sh / 2, 'z', 14);
      for (let i = 0; i < Math.floor(sh / 0.035); i++) for (const a of [0.6, 2.54]) k.box(M.black, 0.005, 0.005, 0.018, Math.cos(a) * 0.022, 0.04 + Math.sin(a) * 0.022, -0.28 - i * 0.035);
      k.profile(M.polymer, [[-0.27, 0.026], [-0.33, 0.026], [-0.335, -0.075], [-0.31, -0.085], [-0.285, -0.075]], 0.034, 0, 0.004);
      k.box(M.polymer, 0.036, 0.034, 0.056, 0, -0.026, -0.12);
      k.box(M.accent, 0.06, 0.077, 0.02, 0, 0.02, -0.25);
      muzzleZ = -0.26 - sh; fore = V(0, -0.075, -0.3); underY = 0.018;
      triggerGroup(k, M, -0.016, -0.07, 0.01);
      pistolGrip(k, M.polymer, -0.016, 0.01, 0.92);
      stipple(k, M, -0.016, 0.01, 3, 0.02, 0.45);
      grip = V(0, -0.075, 0.05);
      stock(k, M, hasStock('folding'), 0.06, 0.03, furn);
    }
    sightY = sight(k, M, model.sight ?? 'holo', bullpup ? 0.126 : 0.094, bullpup ? 0.03 : -0.06, 0.3, info);
    muzzleY = 0.04; magZ = bullpup ? -0.15 : -0.12;
  } else if (kind === 'pistol' || kind === 'revolver') {
    if (kind === 'revolver') {
      const L = 0.16 + fl;
      k.cyl(M.steel, 0.009, L, 0, 0.042, -0.05 - L / 2, 'z', 16);
      k.box(M.steel, 0.012, 0.012, L, 0, 0.053, -0.05 - L / 2);
      k.box(M.steel, 0.006, 0.004, L - 0.01, 0, 0.061, -0.05 - L / 2);
      k.box(M.steel, 0.016, 0.022, L * 0.7, 0, 0.022, -0.05 - L * 0.35);
      k.cyl(M.steelLight, 0.004, L * 0.6, 0, 0.026, -0.06 - L * 0.3, 'z', 10);
      // Cylinder with flutes and six chambers showing at the front.
      k.cyl(M.steelLight, 0.025, 0.055, 0, 0.03, -0.02, 'z', 24);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        k.box(M.steel, 0.006, 0.006, 0.04, Math.cos(a) * 0.024, 0.03 + Math.sin(a) * 0.024, -0.02);
        k.cyl(M.black, 0.004, 0.002, Math.cos(a - Math.PI / 6) * 0.014, 0.03 + Math.sin(a - Math.PI / 6) * 0.014, -0.048, 'z', 8);
      }
      k.cyl(M.steel, 0.006, 0.012, 0, 0.03, -0.05, 'z', 10);
      k.profile(M.steel, [[0.006, 0.062], [0.075, 0.05], [0.075, 0.008], [0.06, -0.005], [0.006, 0.0]], 0.026, 0, 0.004);
      k.profile(M.steel, [[0.052, 0.04], [0.068, 0.07], [0.08, 0.068], [0.072, 0.036]], 0.009, 0, 0.002);
      triggerGroup(k, M, 0.012, 0.0, 0.055, M.steel);
      k.profile(M.wood, [[0.055, 0.006], [0.085, 0.01], [0.112, -0.07], [0.105, -0.095], [0.07, -0.095], [0.066, -0.06], [0.06, -0.03], [0.045, -0.018]], 0.032, 0, 0.006);
      sightY = sight(k, M, model.sight ?? 'vnotch', 0.058, 0.0, L, info);
      muzzleY = 0.042; muzzleZ = -0.05 - L; ejectZ = 0.5;
      grip = V(0, -0.04, 0.09); fore = V(-0.012, -0.06, 0.06);
    } else {
      const slide = new THREE.Group();
      const ks = kit(slide);
      const L = model.length ?? 0.2;
      // Slide: chamfered, with front and rear serrations, an ejection port and dovetailed sights.
      ks.box(M.steel, 0.03, 0.03, L - 0.01, 0, 0.037, -0.08);
      ks.box(M.steel, 0.024, 0.006, L - 0.03, 0, 0.054, -0.08);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) ks.box(M.black, 0.002, 0.02, 0.003, s * 0.0152, 0.038, -0.005 - i * 0.006);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) ks.box(M.black, 0.002, 0.016, 0.003, s * 0.0152, 0.04, -0.16 + i * 0.006);
      ks.box(M.black, 0.003, 0.012, 0.034, 0.0152, 0.044, -0.055);
      ks.box(M.brass, 0.002, 0.006, 0.016, 0.0156, 0.042, -0.055);
      sightY = sight(ks, M, model.sight === 'reflex' ? 'reflex' : (model.sight ?? 'notch3'), 0.057, model.sight === 'reflex' ? -0.03 : 0.005, L - 0.03, info);
      body.add(slide);
      k.cyl(M.steelLight, 0.007, 0.012, 0, 0.036, -0.08 - L / 2 + 0.005);
      // Frame: dust cover with a rail, trigger guard, beavertail and a raked grip.
      k.box(M.polymer, 0.028, 0.022, L - 0.04, 0, 0.012, -0.08);
      k.box(M.polymer, 0.022, 0.006, 0.05, 0, 0.0, -0.13);
      for (let i = 0; i < 3; i++) k.box(M.black, 0.024, 0.002, 0.004, 0, -0.003, -0.115 - i * 0.012);
      k.box(M.accent, 0.029, 0.008, 0.04, 0, 0.004, -0.04);
      triggerGroup(k, M, 0.004, -0.055, 0.005);
      k.profile(M.polymer, [[-0.004, 0.022], [0.04, 0.022], [0.052, 0.016], [0.045, -0.005], [0.06, -0.1], [0.052, -0.112], [0.012, -0.112], [0.006, -0.09], [0.012, -0.07], [0.004, -0.05], [0.008, -0.03], [-0.004, -0.012]], 0.03, 0, 0.005);
      for (let i = 0; i < 5; i++) k.box(M.black, 0.031, 0.003, 0.01, 0, -0.03 - i * 0.015, 0.024 + i * 0.003, 0.2);
      pistolSlide = slide;
      muzzleY = 0.036; muzzleZ = -0.085 - L / 2; ejectZ = -0.06;
      grip = V(0, -0.05, 0.03); fore = V(-0.012, -0.07, 0.0); magZ = 0.03;
    }
  } else {
    // Shotguns: receiver with a loading port, a ventilated rib with a bead, the magazine tube and a ribbed pump.
    k.box(M.steel, 0.058, 0.074, 0.3, 0, 0.03, -0.05);
    k.box(M.steel, 0.05, 0.012, 0.28, 0, 0.072, -0.05);
    k.box(M.black, 0.003, 0.02, 0.08, 0.0295, 0.04, -0.06);
    k.box(M.black, 0.03, 0.003, 0.1, 0, -0.0075, -0.08);
    const bl = (model.barrel ?? 0.28) + fl * 0.6;
    const tube = 0.24 + bl;
    k.cyl(M.steel, 0.0165, tube, 0, 0.055, -0.2 - tube / 2, 'z', 20);
    k.box(M.steel, 0.008, 0.004, tube - 0.02, 0, 0.077, -0.21 - tube / 2);
    for (let i = 0; i < Math.floor(tube / 0.05); i++) k.box(M.steel, 0.006, 0.006, 0.004, 0, 0.073, -0.23 - i * 0.05);
    const magLen = 0.3 + fl * 0.6;
    k.cyl(M.steel, 0.014, magLen, 0, 0.018, -0.2 - magLen / 2, 'z', 18);
    k.cyl(M.steelLight, 0.015, 0.012, 0, 0.018, -0.2 - magLen, 'z', 18);
    k.box(M.steel, 0.012, 0.03, 0.012, 0, 0.036, -0.2 - magLen + 0.01);
    pump = new THREE.Group();
    const kp = kit(pump);
    kp.profile(furn, [[-0.28, 0.046], [-0.44, 0.046], [-0.445, -0.006], [-0.28, -0.006]], 0.054, 0, 0.008);
    for (let i = 0; i < 6; i++) kp.box(M.black, 0.056, 0.004, 0.006, 0, 0.022, -0.3 - i * 0.024);
    body.add(pump);
    k.box(M.polymer, 0.006, 0.04, 0.12, 0.034, 0.03, -0.04);
    for (let i = 0; i < 5; i++) {
      k.cyl(M.shell, 0.009, 0.04, 0.04, 0.03, -0.09 + i * 0.022, 'y', 12);
      k.cyl(M.brass, 0.0095, 0.008, 0.04, 0.006, -0.09 + i * 0.022, 'y', 12);
    }
    triggerGroup(k, M, -0.007, -0.02, 0.07);
    const style = hasStock('traditional');
    if (style === 'none') {
      pistolGrip(k, furn, -0.007, 0.09, 1.05);
      k.box(M.steel, 0.056, 0.06, 0.05, 0, 0.03, 0.115);
    } else stock(k, M, style, 0.068, 0.1, furn);
    k.box(M.accent, 0.062, 0.079, 0.02, 0, 0.03, -0.2);
    sightY = sight(k, M, model.sight && model.sight !== 'irons' ? model.sight : 'ghost', 0.078, -0.06, 0.2 + bl, info);
    muzzleY = 0.055; muzzleZ = -0.2 - tube; ejectZ = -0.05; fore = V(0, -0.02, -0.36); underY = 0.004; grip = V(0, -0.065, style === 'none' ? 0.13 : 0.12);
  }

  // Fitted attachments (rules/loadouts.json attachments, the look of each).
  const pistolKind = kind === 'pistol' || kind === 'revolver';
  if (model.muzzle) muzzleZ = muzzleDevice(k, M, model.muzzle, muzzleY, muzzleZ, pistolKind ? 0.6 : 1);
  else if (muzzleKind) muzzleZ = muzzleDevice(k, M, muzzleKind, muzzleY, muzzleZ, 1);
  if (model.under) underbarrel(k, M, model.under, fore, underY ?? fore.y - 0.03, pistolKind);
  if (kind !== 'revolver' && model.mag !== 'none' && model.mag !== 'tube') magazine(km, M, model.mag ?? 'box', magZ);
  if (model.magTab && mag.children.length) {
    mag.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(mag);
    const cz = (b.min.z + b.max.z) / 2;
    km.box(M.tab, Math.min(0.05, b.max.x - b.min.x + 0.006), 0.012, Math.min(0.09, b.max.z - b.min.z + 0.006), 0, b.min.y - 0.004, cz);
    km.box(M.tab, 0.012, 0.03, 0.008, 0, b.min.y - 0.022, cz + 0.02);
  }
  if (model.magScale && mag.children.length) {
    mag.updateMatrixWorld(true);
    const top = new THREE.Box3().setFromObject(mag).max.y;
    const s = (model.mag === 'drum' || model.mag === 'belt') ? 1 + (model.magScale - 1) * 0.5 : model.magScale;
    if (model.mag === 'top') {
      // A see-through top magazine grows backwards along the gun instead.
      for (const c of mag.children) { c.position.z = magZ + 0.11 + (c.position.z - magZ - 0.11) * s; c.scale.z *= s; }
    } else {
      // Stretch downwards from the top of the magazine so it still meets the gun.
      for (const c of mag.children) { c.position.y = top + (c.position.y - top) * s; c.scale.y *= s; }
    }
  }
  body.add(mag);
  if (opts.arms !== false) arms(k, M, grip, fore, g, kind === 'pistol' || kind === 'revolver');

  // Muzzle flash: three crossed blades and a star.
  const flashMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const flash = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.22), flashMat);
    p.rotation.set(Math.PI / 2, (i * Math.PI) / 3, 0); p.position.z = -0.08;
    flash.add(p);
  }
  flash.add(new THREE.Mesh(new THREE.CircleGeometry(0.07, 7), flashMat));
  flash.position.set(0, muzzleY, muzzleZ);
  flash.visible = false;
  g.add(flash);
  // Where the gun rests at the hip: long guns turned a little so you see their right side, handguns held higher and closer.
  const hip = pistolKind ? { x: 0.085, y: -0.075, z: -0.22, ry: 0.16 } : { x: 0.125, y: -0.13, z: -0.26, ry: 0.07 };
  return { group: g, kind, bolt: model.action === 'bolt', mag, pump, slide: pistolSlide, flash, sightY, muzzleY, muzzleZ, ejectZ, hip, lens: info.lens ?? null, eye: info.eye ?? null, magHome: mag.position.clone(), brassMat: M.brass, shellMat: M.shell };
}

/**
 * A soft sky for metal to reflect: warm above, dark earth below and a bright
 * band where the sun sits, filtered once by the renderer. Presentation only.
 */
let envTex = null;
export function gunEnvironment(renderer) {
  if (envTex) return envTex;
  const sc = new THREE.Scene();
  const geo = new THREE.SphereGeometry(5, 24, 12);
  const cols = [];
  const pos = geo.attributes.position;
  const top = new THREE.Color('#f3e2c8'), mid = new THREE.Color('#9b8f80'), low = new THREE.Color('#2a241e'), sun = new THREE.Color('#ffffff');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 5, x = pos.getX(i) / 5;
    const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(low, Math.min(1, -y * 2));
    if (y > 0.35 && y < 0.75 && x < -0.2) c.lerp(sun, 0.7);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  envTex = pm.fromScene(sc, 0.03).texture;
  pm.dispose();
  return envTex;
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight('#ffe8cc', '#4a3a2c', 1.1);
    this.key = new THREE.DirectionalLight('#ffffff', 1.4);
    this.key.position.set(-1, 2, 1);
    this.fill = new THREE.PointLight('#ffb35a', 0, 1.2);
    // A cool rim light from behind and to the right picks out the gun's edges.
    this.rim = new THREE.DirectionalLight('#cfe0ff', 0.4);
    this.rim.position.set(1.5, 0.6, -1.2);
    this.scene.add(this.hemi, this.key, this.fill, this.rim);
    this.holder = new THREE.Group();
    // Drawn a little under life size, as shooters do, so the gun does not fill the screen.
    this.holder.scale.setScalar(0.62);
    this.scene.add(this.holder);
    this.gun = null; this.id = '';
    this.kick = 0; this.adsT = 0; this.bob = 0; this.flashMs = 0; this.swayX = 0; this.swayY = 0; this.pumpMs = 0; this.slideMs = 0; this.boltMs = 0; this.time = 0;
    this.brass = [];
    this.rand = fxRandom(31);
    this.casingGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.024, 8);
    this.shellGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.045, 8);
  }

  /** Match the battlefield's light, so the gun sits in the same world (dusk, overcast and so on). */
  setLight(theme) {
    this.hemi.color.set(theme.hemi.sky); this.hemi.groundColor.set(theme.hemi.ground);
    // A little less flat light than the world gets: the sky reflection adds the rest.
    // In the dark your own gun is dim too: every light and the sky reflection are turned down.
    const k = theme.dark ? 0.35 : 1;
    this.lightK = k;
    this.hemi.intensity = (0.3 + theme.hemi.intensity * 0.45) * k;
    this.key.color.set(theme.sun.colour); this.key.intensity = (0.45 + theme.sun.intensity * 0.75) * k;
    this.rim.intensity = 0.4 * k;
    this.dimReflections();
  }

  /** Scale the gun's sky reflection by the light (dark at night). */
  dimReflections() {
    this.gun?.group.traverse((o) => {
      const m = o.material;
      if (!m || m.envMapIntensity === undefined) return;
      m.userData.baseEnv ??= m.envMapIntensity;
      m.envMapIntensity = m.userData.baseEnv * (this.lightK ?? 1);
    });
  }

  setWeapon(id, weaponId, model, faction) {
    if (id === this.id) return;
    if (this.gun) this.holder.remove(this.gun.group);
    this.gun = buildGun(weaponId, model, faction);
    this.holder.add(this.gun.group);
    this.dimReflections();
    this.id = id;
  }

  fired(kick, flash = 1) {
    this.kick = Math.min(1.6, this.kick + kick * 0.35);
    // A suppressed gun barely flashes; a compensator or short barrel flashes big.
    this.flashSize = flash;
    this.flashMs = flash >= 0.2 ? 45 : 0;
    if (!this.gun) return;
    if (this.gun.pump) this.pumpMs = 380;
    else if (this.gun.bolt) this.boltMs = 650;
    else this.eject(false);
    if (this.gun.slide) this.slideMs = 90;
  }

  eject(shell) {
    if (this.brass.length > 24) return;
    const m = new THREE.Mesh(shell ? this.shellGeo : this.casingGeo, shell ? this.gun.shellMat : this.gun.brassMat);
    m.position.copy(V(0.035, 0.06, this.gun.ejectZ).applyMatrix4(this.holder.matrixWorld));
    m.rotation.set(this.rand() * 3, this.rand() * 3, this.rand() * 3);
    this.scene.add(m);
    this.brass.push({ m, v: V(0.9 + this.rand() * 0.5, 0.9 + this.rand() * 0.5, 0.2 - this.rand() * 0.3), life: 600 });
  }

  look(dx, dy) { this.swayX = Math.max(-0.025, Math.min(0.025, this.swayX - dx * 0.00035)); this.swayY = Math.max(-0.025, Math.min(0.025, this.swayY + dy * 0.00035)); }

  /** aimMs: how long raising the sight takes (the same time the rules use for aimed spread). */
  update(s, weapon, dtMs, reduceMotion, aimMs) {
    if (!this.gun) return;
    const sec = dtMs / 1000;
    this.time += sec;
    // Eased so the gun is about 95% of the way up when the rules count you as fully aimed.
    this.adsT += ((s.ads ? 1 : 0) - this.adsT) * Math.min(1, sec * (s.ads ? 3000 : 6000) / aimMs);
    this.kick = Math.max(0, this.kick - sec * 7);
    const moving = Math.min(1, s.moving / 4);
    // this.bob (the step phase) is set by the game each frame, so the gun bobs in time with your head and footsteps.
    const bobAmt = (s.sprinting ? 0.028 : 0.01) * moving * (1 - this.adsT * 0.85);
    const breathe = reduceMotion ? 0 : Math.sin(this.time * 1.6) * 0.0025 * (1 - this.adsT * 0.7);
    this.swayX *= 1 - Math.min(1, sec * 8); this.swayY *= 1 - Math.min(1, sec * 8);
    // While aiming, sway, bob, breathing and the kick's tilt fade out, so the dot
    // in the sight sits on the real aim point (where the bullets go: the screen centre).
    const steady = 1 - this.adsT * 0.94;
    const S = this.holder.scale.x;
    // A glass sight is brought up close to the eye (about 20 cm), so its window fills a useful part of the view.
    const hip = this.gun.hip, ads = { x: 0, y: -this.gun.sightY * S, z: this.gun.lens ? -0.2 - this.gun.lens.z * S : this.gun.eye ? -this.gun.eye.dist - this.gun.eye.z * S : -0.29 };
    const k = this.adsT;
    const x = hip.x + (ads.x - hip.x) * k + (Math.sin(this.bob) * bobAmt + this.swayX) * steady;
    let y = hip.y + (ads.y - hip.y) * k + (Math.abs(Math.cos(this.bob)) * bobAmt + this.swayY + breathe) * steady;
    let z = hip.z + (ads.z - hip.z) * k + this.kick * 0.035;
    let rx = this.kick * 0.06 * steady, ry = (hip.ry ?? 0) * (1 - k), rz = 0;
    // Reload, by kind of gun (f runs 0 to 1 through the reload).
    const mag = this.gun.mag, kind = this.gun.kind;
    let slideBack = false, rack = 0;
    if (s.reloadMs > 0 && weapon) {
      const f = 1 - s.reloadMs / weapon.reloadMs;
      const tilt = Math.sin(Math.min(1, f * 1.4) * Math.PI);
      const bump = (a, b) => (f > a && f < b ? Math.sin((f - a) / (b - a) * Math.PI) : 0);
      if (kind === 'shotgun') {
        // Rolled over to show the loading port, a dip for each shell pushed in, then a rack of the pump.
        const shells = Math.min(6, weapon.mag);
        rz = -0.75 * tilt; rx += 0.1 * tilt; y -= 0.03 * tilt;
        if (f < 0.82) y -= 0.018 * Math.abs(Math.sin(f / 0.82 * shells * Math.PI));
        rack = bump(0.84, 0.98);
      } else if (kind === 'revolver') {
        // Rolled left with the muzzle up to tip the empties out, then down to load.
        rz = -0.9 * tilt; rx += (f < 0.45 ? 0.45 : -0.15) * tilt; y += 0.02 * tilt;
      } else {
        // Tilt, magazine out, fresh one in; heavy guns roll further.
        const roll = kind === 'lmg' ? 0.7 : 0.5;
        rz = roll * tilt; rx -= 0.25 * tilt; y -= 0.05 * tilt;
        // Then a pull on the charging handle (a pistol's slide stays back until the new magazine is in).
        const pull = bump(0.78, 0.94);
        z += 0.03 * pull; rx += 0.08 * pull;
        slideBack = kind === 'pistol' && f < 0.86;
      }
      const out = f < 0.25 ? f / 0.25 : f < 0.55 ? 1 : Math.max(0, 1 - (f - 0.55) / 0.3);
      if (kind !== 'shotgun' && kind !== 'revolver') {
        mag.position.set(this.gun.magHome.x, this.gun.magHome.y - out * 0.25, this.gun.magHome.z + out * 0.04);
        mag.visible = !(f > 0.25 && f < 0.45);
      }
    } else { mag.position.copy(this.gun.magHome); mag.visible = true; }
    // A bolt action is cycled after every shot: roll, bolt back and forward, settle.
    if (this.boltMs > 0) {
      const before = this.boltMs;
      this.boltMs = Math.max(0, this.boltMs - dtMs);
      const c = Math.sin((1 - this.boltMs / 650) * Math.PI);
      rz += 0.3 * c * (1 - k * 0.6); y -= 0.025 * c; z += 0.02 * c;
      if (before > 325 && this.boltMs <= 325) this.eject(false);
    }
    if (s.sprinting) { rz = 0.25; ry = 0.55; y -= 0.04; }
    // Swapping weapons: the new one comes up from below.
    if (s.switchMs > 0) { y -= 0.22 * (s.switchMs / 450); rx -= 0.4 * (s.switchMs / 450); }
    if (this.gun.slide) {
      this.slideMs = Math.max(0, this.slideMs - dtMs);
      this.gun.slide.position.z = slideBack ? 0.03 : this.slideMs > 0 ? Math.sin((1 - this.slideMs / 90) * Math.PI) * 0.03 : 0;
    }
    this.holder.position.set(x, y, z);
    this.holder.rotation.set(rx, ry, rz);
    this.holder.updateMatrixWorld();
    // A shotgun's pump racks back and forward after each shot, throwing out a shell.
    if (this.gun.pump) {
      const before = this.pumpMs;
      this.pumpMs = Math.max(0, this.pumpMs - dtMs);
      this.gun.pump.position.z = this.pumpMs > 0 ? Math.sin((1 - this.pumpMs / 380) * Math.PI) * 0.09 : rack * 0.09;
      if (before > 190 && this.pumpMs <= 190) this.eject(true);
    }
    this.flashMs -= dtMs;
    this.gun.flash.visible = this.flashMs > 0;
    this.fill.intensity = this.flashMs > 0 ? 3 * Math.min(1.5, this.flashSize ?? 1) : 0;
    if (this.flashMs > 0) {
      this.gun.flash.rotation.z = this.rand() * Math.PI;
      this.gun.flash.scale.setScalar((0.8 + this.rand() * 0.5) * Math.min(1.5, Math.max(0.4, this.flashSize ?? 1)));
      this.fill.position.copy(V(0, this.gun.muzzleY, this.gun.muzzleZ + 0.1).applyMatrix4(this.holder.matrixWorld));
    }
    this.brass = this.brass.filter((b) => {
      b.life -= dtMs;
      b.v.y -= 6 * sec;
      b.m.position.addScaledVector(b.v, sec);
      b.m.rotation.x += sec * 18; b.m.rotation.z += sec * 11;
      if (b.life > 0) return true;
      this.scene.remove(b.m);
      return false;
    });
  }

  /**
   * Where the sight's window is on screen (CSS pixels, w by h): the point it
   * aims at (straight along the barrel) and its outline, to draw the reticle in.
   */
  lensOnScreen(w, h) {
    const L = this.gun?.lens;
    if (!L) return null;
    const m = this.gun.group.matrixWorld;
    const px = (x, y, z) => { const v = V(x, y, z).applyMatrix4(m).project(this.camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const a = px(0, L.y, L.z - 4), c = px(0, L.y, L.z);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => px(sx * L.w / 2, L.y + sy * L.h / 2, L.z));
    const aim = { x: a[0], y: a[1] };
    if (!L.round) return { aim, clip: corners };
    const rx = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) / 2;
    const ry = Math.hypot(corners[2][0] - corners[1][0], corners[2][1] - corners[1][1]) / 2;
    return { aim, clip: { x: c[0], y: c[1], rx, ry } };
  }

  render(renderer, aspect, hidden) {
    if (hidden || !this.gun) return;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    if (!this.scene.environment) this.scene.environment = gunEnvironment(renderer);
    renderer.clearDepth();
    // Wear sits in the gun's own space, so it moves with the gun as it sways and kicks.
    this.gun.group.updateMatrixWorld(true);
    gunSpace.value.copy(this.gun.group.matrixWorld).invert();
    renderer.render(this.scene, this.camera);
    this.drawnAt = performance.now(); // for tests: the gun was drawn this frame
  }
}
