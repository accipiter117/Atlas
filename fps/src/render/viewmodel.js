// Your own gun and arms, drawn in front of the camera from simple shapes at
// real size (a rifle is about 85 cm long). Each weapon family has its own
// build: sights you really aim through, a magazine that drops out on reload,
// a shotgun pump that racks, brass that flies out of the ejection port, and a
// muzzle flash that lights the gun. Colours come from classes.json, sleeves
// from factions.json. Presentation only.

import { fxRandom } from './fxRandom.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function std(colour, metal, rough, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: colour, metalness: metal, roughness: rough, ...extra });
}

/** A small kit for placing parts in a group. */
function kit(group) {
  return {
    box(m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      group.add(mesh); return mesh;
    },
    /** A cylinder lying along the barrel (z), upright ('y') or across ('x'). */
    cyl(m, r, len, x, y, z, axis = 'z', seg = 14, r2 = r) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m);
      mesh.position.set(x, y, z);
      if (axis === 'z') mesh.rotation.x = Math.PI / 2;
      if (axis === 'x') mesh.rotation.z = Math.PI / 2;
      group.add(mesh); return mesh;
    },
    ball(m, r, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
      mesh.position.set(x, y, z);
      group.add(mesh); return mesh;
    },
  };
}

/** Rail teeth along the top of a receiver. */
function rail(k, m, y, z0, z1) {
  k.box(m, 0.022, 0.008, z1 - z0, 0, y, (z0 + z1) / 2);
  for (let z = z0 + 0.008; z < z1; z += 0.016) k.box(m, 0.026, 0.006, 0.008, 0, y + 0.007, z);
}

/** A red dot (holographic) sight. Returns the height of its dot. */
function holoSight(k, M, y, z) {
  k.box(M.steel, 0.034, 0.012, 0.07, 0, y + 0.006, z);
  for (const s of [-1, 1]) k.box(M.polymer, 0.006, 0.05, 0.06, s * 0.019, y + 0.037, z);
  k.box(M.polymer, 0.044, 0.008, 0.06, 0, y + 0.066, z);
  k.box(M.glass, 0.03, 0.044, 0.002, 0, y + 0.037, z - 0.02);
  k.ball(M.dot, 0.0016, 0, y + 0.037, z - 0.021);
  k.box(M.steel, 0.008, 0.012, 0.03, 0.024, y + 0.05, z);
  return y + 0.037;
}

/** A rounded limb from a to b (a sleeve, a forearm), as a tapered cylinder. */
function limb(group, m, a, b, r0, r1) {
  const d = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 12), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  group.add(mesh);
  return mesh;
}

function arms(k, M, grip, fore, group) {
  // Trigger hand: a glove round the grip, the index finger along the guard.
  k.box(M.glove, 0.05, 0.075, 0.062, grip.x + 0.006, grip.y - 0.005, grip.z, 0.25);
  k.box(M.glove, 0.014, 0.014, 0.05, grip.x - 0.02, grip.y + 0.035, grip.z - 0.04);
  k.ball(M.glove, 0.024, grip.x + 0.02, grip.y + 0.02, grip.z + 0.02);
  const wristR = V(grip.x + 0.03, grip.y - 0.03, grip.z + 0.06), elbowR = V(grip.x + 0.17, grip.y - 0.25, grip.z + 0.42);
  limb(group, M.cuff, wristR, wristR.clone().lerp(elbowR, 0.12), 0.036, 0.04);
  limb(group, M.sleeve, wristR.clone().lerp(elbowR, 0.1), elbowR, 0.042, 0.055);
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
  for (let i = 0; i < 3; i++) k.box(M.glove, 0.014, 0.05, 0.02, fore.x - 0.034, fore.y + 0.004, fore.z - 0.03 + i * 0.024);
  k.ball(M.glove, 0.022, fore.x + 0.03, fore.y - 0.01, fore.z + 0.04);
  const wristL = V(fore.x - 0.01, fore.y - 0.04, fore.z + 0.06), elbowL = V(fore.x - 0.2, fore.y - 0.27, fore.z + 0.36);
  limb(group, M.cuff, wristL, wristL.clone().lerp(elbowL, 0.12), 0.035, 0.04);
  limb(group, M.sleeve, wristL.clone().lerp(elbowL, 0.1), elbowL, 0.042, 0.055);
}

/** Build one weapon. Returns the group and what the animation needs. */
export function buildGun(weaponId, model, faction) {
  const g = new THREE.Group();
  const mag = new THREE.Group();
  const k = kit(g), km = kit(mag);
  const M = {
    steel: std('#3b3f45', 0.35, 0.45),
    steelLight: std('#5d626a', 0.35, 0.4),
    black: std('#0a0a0b', 0.2, 0.9),
    polymer: std(model.body, 0.1, 0.72),
    accent: std(model.trim, 0.25, 0.55),
    glass: std('#9fd3ff', 0.2, 0.05, { transparent: true, opacity: 0.28 }),
    dot: new THREE.MeshBasicMaterial({ color: '#ff2a1a' }),
    lens: std('#3a6a8f', 0.5, 0.1, { emissive: '#0d2233', emissiveIntensity: 0.6 }),
    brass: std('#c9a14a', 0.4, 0.3),
    shell: std('#a8261c', 0.15, 0.55),
    glove: std(faction.glove, 0.05, 0.85),
    sleeve: std(faction.sleeve, 0.0, 0.92),
    cuff: std(faction.cuff ?? faction.glove, 0.0, 0.9),
    band: faction.band ? std(faction.band, 0, 0.8) : null,
    disc: std('#f2efe6', 0, 0.8),
  };
  let sightY, muzzleY = 0.05, muzzleZ, ejectZ = -0.1, pump = null, pistolSlide = null;
  let grip = V(0, -0.075, 0.07), fore;

  if (weaponId === 'rifle') {
    k.box(M.polymer, 0.056, 0.07, 0.26, 0, -0.005, -0.06);                   // lower receiver
    k.box(M.steel, 0.06, 0.058, 0.42, 0, 0.058, -0.14);                       // upper receiver
    k.box(M.black, 0.003, 0.022, 0.07, 0.031, 0.058, -0.1);                   // ejection port
    k.box(M.steelLight, 0.02, 0.014, 0.04, 0, 0.087, 0.06);                   // charging handle
    rail(k, M.steel, 0.094, -0.33, 0.06);
    k.box(M.polymer, 0.068, 0.07, 0.3, 0, 0.045, -0.48);                      // handguard
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(M.black, 0.002, 0.016, 0.03, s * 0.035, 0.045, -0.38 - i * 0.05);
    k.box(M.accent, 0.07, 0.072, 0.025, 0, 0.045, -0.35);                    // faction band
    k.cyl(M.steel, 0.012, 0.2, 0, 0.05, -0.72);
    k.cyl(M.steelLight, 0.02, 0.07, 0, 0.05, -0.85);                          // muzzle brake
    for (const z of [-0.83, -0.86]) k.box(M.black, 0.042, 0.006, 0.008, 0, 0.05, z);
    k.box(M.polymer, 0.04, 0.11, 0.05, 0, -0.085, 0.07, 0.3);                 // grip
    k.box(M.steel, 0.006, 0.03, 0.06, 0, -0.045, 0.0);                        // trigger guard
    k.box(M.steel, 0.004, 0.02, 0.004, 0, -0.035, 0.01, 0.2);                 // trigger
    k.cyl(M.steel, 0.014, 0.18, 0, 0.03, 0.19);                               // buffer tube
    k.box(M.polymer, 0.045, 0.12, 0.07, 0, -0.005, 0.31);                     // stock
    k.box(M.black, 0.047, 0.12, 0.012, 0, -0.005, 0.35);                      // butt pad
    km.box(M.polymer, 0.032, 0.07, 0.07, 0, -0.07, -0.18, 0.12);              // curved magazine
    km.box(M.polymer, 0.032, 0.07, 0.07, 0, -0.13, -0.195, 0.28);
    km.box(M.steel, 0.034, 0.012, 0.075, 0, -0.165, -0.205, 0.32);
    for (let i = 0; i < 4; i++) km.box(M.black, 0.034, 0.004, 0.05, 0, -0.06 - i * 0.025, -0.18 - i * 0.004, 0.2);
    sightY = holoSight(k, M, 0.1, -0.12);
    muzzleZ = -0.89; fore = V(0, -0.01, -0.46);
  } else if (weaponId === 'lmg') {
    k.box(M.steel, 0.078, 0.1, 0.46, 0, 0.03, -0.12);
    k.box(M.polymer, 0.082, 0.04, 0.3, 0, 0.1, -0.1);                         // feed cover
    k.box(M.black, 0.003, 0.03, 0.08, 0.04, 0.03, -0.12);
    k.cyl(M.steel, 0.016, 0.44, 0, 0.05, -0.57);
    k.cyl(M.steelLight, 0.03, 0.32, 0, 0.05, -0.52, 'z', 10);                 // heat shield
    for (let i = 0; i < 6; i++) k.cyl(M.black, 0.031, 0.01, 0, 0.05, -0.4 - i * 0.045, 'z', 10);
    k.cyl(M.steelLight, 0.024, 0.08, 0, 0.05, -0.82);
    k.box(M.steel, 0.016, 0.05, 0.016, 0, 0.145, -0.04);                      // carry handle
    k.box(M.steel, 0.016, 0.05, 0.016, 0, 0.145, -0.22);
    k.box(M.steel, 0.02, 0.014, 0.2, 0, 0.175, -0.13);
    for (const s of [-1, 1]) k.box(M.steel, 0.01, 0.01, 0.26, s * 0.018, 0.015, -0.62); // folded bipod
    k.box(M.polymer, 0.045, 0.12, 0.05, 0, -0.08, 0.08, 0.3);
    k.box(M.steel, 0.006, 0.03, 0.07, 0, -0.035, 0.01);
    k.box(M.polymer, 0.055, 0.11, 0.22, 0, 0.0, 0.25);
    k.box(M.accent, 0.06, 0.03, 0.22, 0, 0.065, 0.25);
    km.cyl(M.accent, 0.085, 0.07, 0, -0.1, -0.16, 'x', 20);                   // drum
    km.cyl(M.steel, 0.03, 0.074, 0, -0.1, -0.16, 'x', 12);
    for (let i = 0; i < 5; i++) km.box(M.brass, 0.05, 0.008, 0.012, 0, -0.02 + i * 0.008, -0.16 + i * 0.012);
    // A red dot on the carry handle, so nothing blocks the view down the sights.
    k.box(M.steel, 0.012, 0.03, 0.014, 0, 0.078, -0.75);                    // front sight post (folded low)
    sightY = holoSight(k, M, 0.182, -0.13);
    muzzleZ = -0.87; ejectZ = -0.12; fore = V(0, -0.01, -0.36); grip = V(0, -0.08, 0.08);
  } else if (weaponId === 'dmr') {
    k.box(M.steel, 0.058, 0.07, 0.38, 0, 0.03, -0.12);
    k.box(M.polymer, 0.06, 0.04, 0.36, 0, -0.025, -0.12);
    k.cyl(M.polymer, 0.034, 0.36, 0, 0.035, -0.5, 'z', 8);                    // free-float handguard
    k.box(M.accent, 0.072, 0.074, 0.025, 0, 0.035, -0.34);
    k.cyl(M.steel, 0.012, 0.3, 0, 0.035, -0.8);
    k.cyl(M.steelLight, 0.02, 0.06, 0, 0.035, -0.96);
    k.box(M.steel, 0.05, 0.01, 0.01, 0.045, 0.04, -0.02);                     // bolt handle
    k.ball(M.steelLight, 0.012, 0.072, 0.04, -0.02);
    k.box(M.steel, 0.02, 0.02, 0.02, 0, 0.075, -0.06);                        // scope rings
    k.box(M.steel, 0.02, 0.02, 0.02, 0, 0.075, -0.22);
    k.cyl(M.steel, 0.019, 0.24, 0, 0.11, -0.14, 'z', 16);                     // scope tube
    k.cyl(M.steel, 0.032, 0.08, 0, 0.11, -0.3, 'z', 16, 0.019);               // objective bell
    k.cyl(M.steel, 0.026, 0.05, 0, 0.11, -0.005, 'z', 16);                    // eyepiece
    k.cyl(M.lens, 0.028, 0.004, 0, 0.11, -0.342, 'z', 16);
    k.cyl(M.steelLight, 0.012, 0.02, 0, 0.14, -0.14, 'y', 10);                // turrets
    k.cyl(M.steelLight, 0.012, 0.02, 0.028, 0.11, -0.14, 'x', 10);
    k.box(M.polymer, 0.04, 0.11, 0.05, 0, -0.07, 0.07, 0.3);
    k.box(M.steel, 0.006, 0.03, 0.06, 0, -0.025, 0.0);
    k.box(M.polymer, 0.05, 0.13, 0.2, 0, -0.01, 0.24);
    k.box(M.accent, 0.052, 0.03, 0.12, 0, 0.065, 0.22);                       // cheek riser
    km.box(M.polymer, 0.04, 0.08, 0.09, 0, -0.065, -0.14);
    km.box(M.steel, 0.042, 0.01, 0.092, 0, -0.105, -0.14);
    sightY = 0.11; muzzleY = 0.035; muzzleZ = -1.0; ejectZ = -0.08; fore = V(0, 0.0, -0.48);
  } else if (weaponId === 'smg') {
    k.box(M.polymer, 0.058, 0.075, 0.3, 0, 0.02, -0.12);
    k.box(M.steel, 0.06, 0.03, 0.26, 0, 0.07, -0.12);
    k.box(M.black, 0.003, 0.018, 0.05, 0.031, 0.045, -0.1);
    rail(k, M.steel, 0.088, -0.22, 0.0);
    k.cyl(M.steelLight, 0.022, 0.16, 0, 0.04, -0.34, 'z', 12);                // barrel shroud
    for (let i = 0; i < 4; i++) k.cyl(M.black, 0.023, 0.006, 0, 0.04, -0.29 - i * 0.03, 'z', 12);
    k.box(M.polymer, 0.035, 0.08, 0.035, 0, -0.04, -0.3);                     // foregrip
    k.box(M.polymer, 0.04, 0.1, 0.05, 0, -0.07, 0.05, 0.25);
    k.box(M.steel, 0.006, 0.028, 0.05, 0, -0.03, -0.02);
    for (const s of [-1, 1]) k.box(M.steel, 0.006, 0.01, 0.22, s * 0.022, 0.02, 0.12); // wire stock
    k.box(M.steel, 0.05, 0.08, 0.01, 0, -0.005, 0.23);
    k.box(M.accent, 0.06, 0.077, 0.02, 0, 0.02, -0.25);
    km.box(M.polymer, 0.03, 0.18, 0.04, 0, -0.1, -0.12);
    for (let i = 0; i < 5; i++) km.box(M.black, 0.032, 0.004, 0.03, 0, -0.03 - i * 0.03, -0.12);
    sightY = holoSight(k, M, 0.094, -0.1);
    muzzleY = 0.04; muzzleZ = -0.43; fore = V(0, -0.075, -0.3); grip = V(0, -0.075, 0.05);
  } else if (weaponId === 'pistol') {
    const slide = new THREE.Group();
    const ks = kit(slide);
    ks.box(M.steel, 0.03, 0.032, 0.19, 0, 0.036, -0.08);                     // slide
    for (let i = 0; i < 5; i++) ks.box(M.black, 0.031, 0.022, 0.004, 0, 0.036, -0.005 - i * 0.008); // serrations
    ks.box(M.black, 0.003, 0.012, 0.03, 0.016, 0.04, -0.06);                 // ejection port
    // Open rear sight: two posts with a gap, and a thin front post, so the view stays clear.
    for (const sx of [-1, 1]) ks.box(M.steel, 0.007, 0.012, 0.008, sx * 0.008, 0.057, 0.005);
    ks.box(M.steel, 0.004, 0.012, 0.006, 0, 0.057, -0.165);
    ks.ball(M.brass, 0.0022, 0, 0.0625, -0.165);
    g.add(slide);
    k.cyl(M.steelLight, 0.007, 0.012, 0, 0.036, -0.178);                     // barrel tip
    k.box(M.polymer, 0.028, 0.022, 0.16, 0, 0.008, -0.07);                   // frame
    k.box(M.accent, 0.029, 0.008, 0.05, 0, 0.0, -0.12);                       // rail and accent
    k.box(M.polymer, 0.028, 0.11, 0.046, 0, -0.05, 0.028, 0.22);             // grip
    k.box(M.steel, 0.005, 0.022, 0.045, 0, -0.012, -0.02);                   // trigger guard
    km.box(M.steel, 0.026, 0.012, 0.042, 0, -0.108, 0.043, 0.22);           // magazine base
    km.box(M.steel, 0.022, 0.05, 0.03, 0, -0.08, 0.036, 0.22);
    pistolSlide = slide;
    sightY = 0.06; muzzleY = 0.036; muzzleZ = -0.185; ejectZ = -0.06;
    grip = V(0, -0.05, 0.03); fore = V(-0.012, -0.07, 0.0);
  } else {
    // Shotgun.
    k.box(M.steel, 0.06, 0.075, 0.3, 0, 0.03, -0.05);
    k.cyl(M.steel, 0.017, 0.52, 0, 0.055, -0.46);
    k.cyl(M.steel, 0.014, 0.42, 0, 0.018, -0.42);                             // magazine tube
    k.cyl(M.steelLight, 0.018, 0.02, 0, 0.018, -0.64);
    // Raised ghost-ring sights, so the stock stays well below your eye when aiming.
    k.box(M.steel, 0.024, 0.04, 0.012, 0, 0.088, -0.06);
    k.cyl(M.steel, 0.012, 0.01, 0, 0.115, -0.06, 'z', 14);
    k.cyl(M.black, 0.008, 0.012, 0, 0.115, -0.06, 'z', 14);
    k.box(M.steel, 0.006, 0.05, 0.01, 0, 0.098, -0.71);
    k.ball(M.brass, 0.004, 0, 0.123, -0.71);
    pump = new THREE.Group();
    const kp = kit(pump);
    kp.box(M.polymer, 0.052, 0.048, 0.16, 0, 0.02, -0.36);
    for (let i = 0; i < 6; i++) kp.box(M.black, 0.054, 0.004, 0.006, 0, 0.02, -0.3 - i * 0.022);
    g.add(pump);
    k.box(M.polymer, 0.006, 0.04, 0.12, 0.034, 0.03, -0.04);                  // side saddle
    for (let i = 0; i < 5; i++) {
      k.cyl(M.shell, 0.009, 0.04, 0.04, 0.03, -0.09 + i * 0.022, 'y', 8);
      k.cyl(M.brass, 0.0095, 0.008, 0.04, 0.006, -0.09 + i * 0.022, 'y', 8);
    }
    k.box(M.polymer, 0.042, 0.11, 0.05, 0, -0.06, 0.12, 0.3);
    k.box(M.steel, 0.006, 0.028, 0.06, 0, -0.02, 0.05);
    k.box(M.polymer, 0.05, 0.12, 0.22, 0, 0.0, 0.27);
    k.box(M.black, 0.052, 0.122, 0.014, 0, 0.0, 0.385);
    k.box(M.accent, 0.062, 0.079, 0.02, 0, 0.03, -0.2);
    sightY = 0.117; muzzleY = 0.055; muzzleZ = -0.74; ejectZ = -0.05; fore = V(0, -0.02, -0.36); grip = V(0, -0.065, 0.12);
  }

  g.add(mag);
  arms(k, M, grip, fore, g);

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
  return { group: g, mag, pump, slide: pistolSlide, flash, sightY, muzzleY, muzzleZ, ejectZ, magHome: mag.position.clone(), brassMat: M.brass, shellMat: M.shell };
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight('#ffe8cc', '#4a3a2c', 1.1);
    this.key = new THREE.DirectionalLight('#ffffff', 1.4);
    this.key.position.set(-1, 2, 1);
    this.fill = new THREE.PointLight('#ffb35a', 0, 1.2);
    this.scene.add(this.hemi, this.key, this.fill);
    this.holder = new THREE.Group();
    // Drawn a little under life size, as shooters do, so the gun does not fill the screen.
    this.holder.scale.setScalar(0.62);
    this.scene.add(this.holder);
    this.gun = null; this.id = '';
    this.kick = 0; this.adsT = 0; this.bob = 0; this.flashMs = 0; this.swayX = 0; this.swayY = 0; this.pumpMs = 0; this.slideMs = 0; this.time = 0;
    this.brass = [];
    this.rand = fxRandom(31);
    this.casingGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.024, 8);
    this.shellGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.045, 8);
  }

  /** Match the battlefield's light, so the gun sits in the same world (dusk, overcast and so on). */
  setLight(theme) {
    this.hemi.color.set(theme.hemi.sky); this.hemi.groundColor.set(theme.hemi.ground);
    this.hemi.intensity = 0.6 + theme.hemi.intensity * 0.6;
    this.key.color.set(theme.sun.colour); this.key.intensity = 0.6 + theme.sun.intensity;
  }

  setWeapon(id, weaponId, model, faction) {
    if (id === this.id) return;
    if (this.gun) this.holder.remove(this.gun.group);
    this.gun = buildGun(weaponId, model, faction);
    this.holder.add(this.gun.group);
    this.id = id;
  }

  fired(kick) {
    this.kick = Math.min(1.6, this.kick + kick * 0.35);
    this.flashMs = 45;
    if (!this.gun) return;
    if (this.gun.pump) this.pumpMs = 380;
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

  update(s, weapon, dtMs, reduceMotion) {
    if (!this.gun) return;
    const sec = dtMs / 1000;
    this.time += sec;
    this.adsT += ((s.ads ? 1 : 0) - this.adsT) * Math.min(1, sec * 14);
    this.kick = Math.max(0, this.kick - sec * 7);
    const moving = Math.min(1, s.moving / 4);
    if (!reduceMotion) this.bob += sec * (s.sprinting ? 13 : 8) * moving;
    const bobAmt = (s.sprinting ? 0.028 : 0.01) * moving * (1 - this.adsT * 0.85);
    const breathe = reduceMotion ? 0 : Math.sin(this.time * 1.6) * 0.0025 * (1 - this.adsT * 0.7);
    this.swayX *= 1 - Math.min(1, sec * 8); this.swayY *= 1 - Math.min(1, sec * 8);
    const S = this.holder.scale.x;
    const hip = { x: 0.13, y: -0.14, z: -0.27 }, ads = { x: 0, y: -this.gun.sightY * S, z: -0.29 };
    const k = this.adsT;
    const x = hip.x + (ads.x - hip.x) * k + Math.sin(this.bob) * bobAmt + this.swayX;
    let y = hip.y + (ads.y - hip.y) * k + Math.abs(Math.cos(this.bob)) * bobAmt + this.swayY + breathe;
    const z = hip.z + (ads.z - hip.z) * k + this.kick * 0.035;
    let rx = this.kick * 0.06, ry = 0, rz = 0;
    // Reload: tilt the gun, drop the magazine out and bring a fresh one in.
    const mag = this.gun.mag;
    if (s.reloadMs > 0 && weapon) {
      const f = 1 - s.reloadMs / weapon.reloadMs;
      const tilt = Math.sin(Math.min(1, f * 1.4) * Math.PI);
      rz = 0.5 * tilt; rx -= 0.25 * tilt; y -= 0.05 * tilt;
      const out = f < 0.25 ? f / 0.25 : f < 0.55 ? 1 : Math.max(0, 1 - (f - 0.55) / 0.3);
      mag.position.set(this.gun.magHome.x, this.gun.magHome.y - out * 0.25, this.gun.magHome.z + out * 0.04);
      mag.visible = !(f > 0.25 && f < 0.45);
    } else { mag.position.copy(this.gun.magHome); mag.visible = true; }
    if (s.sprinting) { rz = 0.25; ry = 0.55; y -= 0.04; }
    // Swapping weapons: the new one comes up from below.
    if (s.switchMs > 0) { y -= 0.22 * (s.switchMs / 450); rx -= 0.4 * (s.switchMs / 450); }
    if (this.gun.slide) {
      this.slideMs = Math.max(0, this.slideMs - dtMs);
      this.gun.slide.position.z = this.slideMs > 0 ? Math.sin((1 - this.slideMs / 90) * Math.PI) * 0.03 : 0;
    }
    this.holder.position.set(x, y, z);
    this.holder.rotation.set(rx, ry, rz);
    this.holder.updateMatrixWorld();
    // A shotgun's pump racks back and forward after each shot, throwing out a shell.
    if (this.gun.pump) {
      const before = this.pumpMs;
      this.pumpMs = Math.max(0, this.pumpMs - dtMs);
      this.gun.pump.position.z = this.pumpMs > 0 ? Math.sin((1 - this.pumpMs / 380) * Math.PI) * 0.09 : 0;
      if (before > 190 && this.pumpMs <= 190) this.eject(true);
    }
    this.flashMs -= dtMs;
    this.gun.flash.visible = this.flashMs > 0;
    this.fill.intensity = this.flashMs > 0 ? 3 : 0;
    if (this.flashMs > 0) {
      this.gun.flash.rotation.z = this.rand() * Math.PI;
      this.gun.flash.scale.setScalar(0.8 + this.rand() * 0.5);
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

  render(renderer, aspect, hidden) {
    if (hidden || !this.gun) return;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
