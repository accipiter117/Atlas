// Sights for the first person guns: every optic and every style of iron sight,
// built from the same small kit of shapes as the guns (viewmodel.js). Each
// returns the height of its line of sight, so the gun can be raised until that
// line sits on the true aim point. Glass sights you look through at normal
// size also report their window (info.lens), so the reticle can be drawn
// inside it (render/optic.js). Magnified optics (prism and scopes) are seen
// through the eyepiece instead, so they need no window. Presentation only.

/** A red dot sight: a compact round housing with an orange tinted lens. */
function reflexSight(k, M, y, z, info) {
  k.box(M.steel, 0.026, 0.01, 0.05, 0, y + 0.005, z);
  const cy = y + 0.027, r = 0.014;
  k.box(M.polymer, 0.03, 0.012, 0.036, 0, y + 0.012, z + 0.004);
  k.ring(M.polymer, r + 0.0018, 0.0026, 0, cy, z - 0.012);
  k.ring(M.polymer, r + 0.0015, 0.003, 0, cy, z + 0.006);
  for (const s of [-1, 1]) k.box(M.polymer, 0.004, 0.02, 0.02, s * (r + 0.002), cy - 0.004, z - 0.003);
  k.disc(M.coat, r, 0, cy, z - 0.012);
  k.box(M.steelLight, 0.006, 0.008, 0.01, r + 0.006, cy - 0.006, z);
  info.lens = { y: cy, z: z - 0.012, w: r * 2, h: r * 2, round: true };
  return cy;
}

/** A holographic sight: a wide rectangular window under a hood, the battery box behind. */
function holoSight(k, M, y, z, info, ring = false) {
  const w = ring ? 0.042 : 0.046, h = ring ? 0.036 : 0.032, cy = y + 0.016 + h / 2;
  k.box(M.steel, 0.036, 0.012, 0.085, 0, y + 0.006, z);
  // Battery box tucked along the right side, clear of the line of sight.
  k.box(M.polymer, 0.009, 0.018, 0.045, w / 2 + 0.008, y + 0.018, z + 0.02);
  for (const s of [-1, 1]) k.box(M.polymer, 0.006, h + 0.012, 0.07, s * (w / 2 + 0.003), cy, z - 0.004);
  k.box(M.polymer, w + 0.012, 0.007, 0.07, 0, cy + h / 2 + 0.0035, z - 0.004);
  if (ring) {
    // Square frame with brightness buttons on the left (the ring sight).
    for (let i = 0; i < 2; i++) k.box(M.steelLight, 0.004, 0.01, 0.01, -(w / 2 + 0.007), cy - 0.006 + i * 0.013, z + 0.01);
    k.box(M.accent, w + 0.014, 0.004, 0.012, 0, cy - h / 2 - 0.002, z - 0.036);
  } else {
    k.box(M.steel, 0.01, 0.014, 0.03, w / 2 + 0.008, cy + 0.004, z + 0.016);
    for (let i = 0; i < 2; i++) k.cyl(M.steelLight, 0.004, 0.003, w / 2 + 0.013, cy + i * 0.008, z + 0.012, 'x', 10);
  }
  k.box(M.glass, w, h, 0.002, 0, cy, z - 0.035);
  k.box(M.lensGlass, w, h, 0.002, 0, cy, z + 0.025);
  info.lens = { y: cy, z: z - 0.035, w, h, round: false };
  return cy;
}

/** A flip magnifier behind a holographic sight, on a hinged mount. */
function magnifier(k, M, y, z, cy) {
  k.box(M.steel, 0.03, 0.012, 0.04, 0, y + 0.006, z);
  k.box(M.polymer, 0.02, cy - y - 0.018, 0.03, -0.006, (y + cy) / 2, z);
  k.cyl(M.polymer, 0.018, 0.07, 0, cy, z, 'z', 20);
  k.cyl(M.rubber, 0.019, 0.014, 0, cy, z + 0.04, 'z', 20);
  k.cyl(M.steelLight, 0.006, 0.012, -0.022, cy - 0.01, z, 'x', 10);
}

/** A prism scope (3x): a short square body, a range cam on top, an eyepiece behind. */
function prismSight(k, M, y, z) {
  k.box(M.steel, 0.03, 0.012, 0.06, 0, y + 0.006, z);
  const sy = y + 0.048, a = 0.022, t = 0.007, L = 0.1;
  k.box(M.polymer, 2 * a + 2 * t, t, L, 0, sy + a + t / 2, z);
  k.box(M.polymer, 2 * a + 2 * t, t, L, 0, sy - a - t / 2, z);
  for (const s of [-1, 1]) k.box(M.polymer, t, 2 * a, L, s * (a + t / 2), sy, z);
  k.box(M.accent, 2 * a + 2 * t + 0.004, 0.01, 0.014, 0, sy + a + t + 0.003, z - 0.02);
  k.cyl(M.polymer, 0.02, 0.03, 0, sy, z + L / 2 + 0.015, 'z', 20);
  k.box(M.lensGlass, 2 * a, 2 * a, 0.002, 0, sy, z - L / 2);
  return sy;
}

/**
 * A telescopic sight on two rings. o: tube length, objective bell radius,
 * turret height, and extras (a zoom ring, a side focus knob, a throw lever).
 */
function scopeSight(k, M, y, z, o = {}) {
  const len = o.len ?? 0.24, bell = o.bell ?? 0.033, tube = o.tube ?? 0.0185, sy = y + Math.max(0.045, bell + 0.012);
  for (const dz of [len * 0.25, -len * 0.42]) {
    k.box(M.steel, 0.024, sy - y - 0.02, 0.018, 0, (y + sy - tube) / 2, z + dz);
    k.cyl(M.steel, tube + 0.0045, 0.018, 0, sy, z + dz, 'z', 20);
  }
  k.cyl(M.scope, tube, len, 0, sy, z - 0.02, 'z', 24);
  if (bell > tube + 0.004) k.cyl(M.scope, bell, 0.06, 0, sy, z - 0.02 - len / 2 - 0.03, 'z', 24, tube);
  k.cyl(M.scope, Math.max(bell, tube + 0.003), 0.03, 0, sy, z - 0.02 - len / 2 - 0.075, 'z', 24);
  k.cyl(M.lens, Math.max(bell, tube + 0.003) - 0.004, 0.004, 0, sy, z - 0.02 - len / 2 - 0.091, 'z', 24);
  k.cyl(M.scope, tube + 0.006, 0.06, 0, sy, z + len / 2 + 0.005, 'z', 24, tube + 0.001);
  k.cyl(M.rubber, tube + 0.007, 0.02, 0, sy, z + len / 2 + 0.045, 'z', 24);
  const th = o.turret ?? 0.024;
  k.cyl(M.scope, 0.012, th, 0, sy + tube + th / 2 - 0.004, z - 0.02, 'y', 16);
  k.cyl(M.steelLight, 0.0125, 0.008, 0, sy + tube + th - 0.002, z - 0.02, 'y', 16);
  k.cyl(M.scope, 0.012, th, tube + th / 2 - 0.004, sy, z - 0.02, 'x', 16);
  if (o.zoomRing) for (let i = 0; i < 5; i++) k.cyl(M.black, tube + 0.0075, 0.003, 0, sy, z + len / 2 - 0.01 + i * 0.008, 'z', 24);
  if (o.focus) k.cyl(M.steelLight, 0.018, 0.012, -(tube + 0.012), sy, z - 0.02, 'x', 20);
  if (o.lever) k.box(M.accent, 0.006, 0.026, 0.008, tube + 0.01, sy + 0.012, z + len / 2 + 0.01, 0, 0, -0.5);
  return sy;
}

/** A thermal sight: a boxy electronic body, a dark germanium lens and a rubber eyecup. */
function thermalSight(k, M, y, z) {
  const sy = y + 0.045;
  k.box(M.steel, 0.028, 0.014, 0.08, 0, y + 0.007, z);
  k.box(M.scope, 0.052, 0.052, 0.17, 0, sy, z - 0.01);
  k.box(M.polymer, 0.054, 0.012, 0.12, 0, sy + 0.032, z - 0.01);
  k.cyl(M.scope, 0.03, 0.04, 0, sy, z - 0.115, 'z', 24);
  k.cyl(M.germanium, 0.026, 0.004, 0, sy, z - 0.136, 'z', 24);
  k.cyl(M.rubber, 0.02, 0.04, 0, sy, z + 0.095, 'z', 20, 0.024);
  for (let i = 0; i < 3; i++) k.box(M.steelLight, 0.006, 0.006, 0.01, 0.028, sy + 0.012 - i * 0.012, z + 0.02);
  return sy;
}

/** A night scope: a fat tube with a big objective, an infrared lamp at the side, a green tinted eyepiece. */
function nightSight(k, M, y, z) {
  const sy = y + 0.05;
  k.box(M.steel, 0.028, 0.014, 0.08, 0, y + 0.007, z);
  k.box(M.steel, 0.024, sy - y - 0.02, 0.05, 0, (y + sy) / 2 - 0.006, z);
  k.cyl(M.scope, 0.027, 0.2, 0, sy, z - 0.02, 'z', 24);
  k.cyl(M.scope, 0.034, 0.04, 0, sy, z - 0.14, 'z', 24, 0.027);
  k.cyl(M.lens, 0.03, 0.004, 0, sy, z - 0.162, 'z', 24);
  k.cyl(M.nvGlass, 0.016, 0.004, 0, sy, z + 0.12, 'z', 20);
  k.cyl(M.rubber, 0.02, 0.03, 0, sy, z + 0.1, 'z', 20);
  k.cyl(M.polymer, 0.011, 0.07, 0.04, sy - 0.006, z - 0.08, 'z', 14);
  k.cyl(M.irLens, 0.009, 0.003, 0.04, sy - 0.006, z - 0.116, 'z', 14);
  k.box(M.steel, 0.014, 0.01, 0.03, 0.028, sy - 0.006, z - 0.06);
  return sy;
}

/** Three dot notch and post (handguns): white dots, or glowing green on a heavy pistol. */
function notchSights(k, M, y, z, length, dot, vee = false) {
  if (vee) {
    // A V notch: two angled leaves meeting low in the middle.
    for (const s of [-1, 1]) k.box(M.steel, 0.012, 0.006, 0.006, s * 0.007, y + 0.007, z, 0, 0, s * 0.55);
    k.box(M.steel, 0.026, 0.006, 0.006, 0, y + 0.002, z);
  } else {
    for (const s of [-1, 1]) {
      k.box(M.steel, 0.008, 0.014, 0.008, s * 0.0085, y + 0.007, z);
      if (dot) k.ball(dot, 0.0018, s * 0.0085, y + 0.009, z - 0.0042);
    }
  }
  k.box(M.steel, 0.004, 0.014, 0.006, 0, y + 0.007, z - length);
  if (dot) k.ball(dot, 0.0018, 0, y + 0.009, z - length + 0.0032);
  else k.ball(M.brass, 0.0022, 0, y + 0.0145, z - length);
  return y + 0.012;
}

/** A shotgun bead: a ventilated rib along the barrel and a brass bead at the muzzle. */
function beadSight(k, M, y, z, length) {
  k.box(M.steel, 0.008, 0.003, length, 0, y + 0.006, z - length / 2);
  for (let i = 0; i < Math.floor(length / 0.04); i++) k.box(M.steel, 0.006, 0.006, 0.006, 0, y + 0.002, z - 0.02 - i * 0.04);
  k.ball(M.brass, 0.0032, 0, y + 0.0105, z - length);
  return y + 0.0105;
}

/** A ghost ring: a thick see-through aperture at the back and a protected post at the front. */
function ghostSight(k, M, y, z, length, info) {
  info.eye = { z, dist: 0.13 };
  k.box(M.steel, 0.03, 0.03, 0.012, 0, y + 0.015, z);
  const cy = y + 0.044;
  k.ring(M.steel, 0.0095, 0.003, 0, cy, z);
  for (const s of [-1, 1]) k.box(M.steel, 0.005, 0.03, 0.012, s * 0.017, cy - 0.006, z);
  k.box(M.steel, 0.006, 0.05, 0.01, 0, y + 0.02, z - length + 0.04);
  for (const s of [-1, 1]) k.box(M.steel, 0.004, 0.03, 0.012, s * 0.011, y + 0.035, z - length + 0.04);
  k.ball(M.brass, 0.0028, 0, cy, z - length + 0.04);
  return cy;
}

/** Military peep (rifle aperture): a small hole between two guard ears, a hooded front post. */
function peepSight(k, M, y, z, length, info) {
  // Seen from close up, as a real aperture is: the ring frames the front post.
  info.eye = { z, dist: 0.1 };
  k.box(M.steel, 0.026, 0.016, 0.03, 0, y + 0.008, z);
  const cy = y + 0.03;
  k.ring(M.steel, 0.0042, 0.0022, 0, cy, z);
  k.box(M.steel, 0.012, cy - y - 0.016, 0.01, 0, (cy + y + 0.016) / 2 - 0.004, z);
  for (const s of [-1, 1]) k.box(M.steel, 0.005, 0.032, 0.018, s * 0.012, y + 0.028, z);
  // Front sight: a triangular tower with protective ears and a slim post.
  const fz = z - length;
  k.profile(M.steel, [[fz - 0.015, y - 0.02], [fz + 0.015, y - 0.02], [fz + 0.004, cy - 0.012], [fz - 0.004, cy - 0.012]], 0.022, 0, 0.002);
  for (const s of [-1, 1]) k.box(M.steel, 0.004, 0.02, 0.01, s * 0.009, cy - 0.006, fz);
  k.box(M.steel, 0.0028, 0.016, 0.0035, 0, cy - 0.008, fz);
  return cy;
}

/** Machine gun irons: a tall folding rear leaf with a notch, a tall front post with ears. */
function postSights(k, M, y, z, length) {
  const cy = y + 0.036;
  k.box(M.steel, 0.03, 0.008, 0.03, 0, y + 0.004, z);
  for (const s of [-1, 1]) k.box(M.steel, 0.011, cy - y + 0.004, 0.005, s * 0.008, (y + cy) / 2 + 0.002, z);
  k.box(M.steel, 0.006, cy - y - 0.01, 0.005, 0, (y + cy - 0.01) / 2, z);
  const fz = z - length;
  k.box(M.steel, 0.024, 0.03, 0.02, 0, y - 0.005, fz);
  for (const s of [-1, 1]) k.box(M.steel, 0.004, cy - y + 0.006, 0.012, s * 0.011, (y + cy) / 2 + 0.003, fz);
  k.box(M.steel, 0.0035, cy - y, 0.004, 0, (y + cy) / 2, fz);
  return cy;
}

/**
 * The sight named by kind on top of the gun at height y (z along the gun,
 * length to the front sight for irons). Returns the line of sight's height.
 */
export function sight(k, M, kind, y, z, length, info = {}) {
  switch (kind) {
    case 'reflex': return reflexSight(k, M, y, z, info);
    case 'holo': return holoSight(k, M, y, z, info);
    case 'ring': return holoSight(k, M, y, z, info, true);
    case 'holoMag': {
      const cy = holoSight(k, M, y, z - 0.03, info);
      magnifier(k, M, y, z + 0.07, cy);
      return cy;
    }
    case 'prism': return prismSight(k, M, y, z);
    case 'lpvo': return scopeSight(k, M, y, z, { len: 0.2, bell: 0.024, lever: true, zoomRing: true });
    case 'shortScope': return scopeSight(k, M, y, z, { len: 0.17, bell: 0.026, turret: 0.018 });
    case 'scope':
    case 'longScope': return scopeSight(k, M, y, z);
    case 'varScope': return scopeSight(k, M, y, z, { len: 0.26, bell: 0.039, turret: 0.03, zoomRing: true, focus: true });
    case 'thermal': return thermalSight(k, M, y, z);
    case 'nightScope': return nightSight(k, M, y, z);
    case 'ghost': return ghostSight(k, M, y, z, length, info);
    case 'bead': return beadSight(k, M, y, z, length);
    case 'peep': return peepSight(k, M, y, z, length, info);
    case 'post': return postSights(k, M, y, z, length);
    case 'notch3': return notchSights(k, M, y, z, length, M.sightDot);
    case 'vnotch': return notchSights(k, M, y, z, length, null, true);
    default: return notchSights(k, M, y, z, length, null);
  }
}
