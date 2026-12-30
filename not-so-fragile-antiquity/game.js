// A Not So Fragile Antiquity. A Roman army against the Gauls, 225 BC, seen through the miniature lens.
// Grown from Over the Top: 1815 (same engine); every sprite is a Sprite Forge 3D sheet.
{
const META = window.SPRITE_META;
const DIRS = ['E','SE','S','SW','W','NW','N','NE'];
// One size of battle for now: a skirmish. PACE is how many world pixels make one pace in anything the player reads.
const SIZES = {
  skirmish: { W: 1900, H: 1400, res: .6, time: .45, limit: 15 * 60 },
  // a consular legion against a Gallic host: 20 Roman units against 19, on a field a little under twice as wide
  grand: { W: 3400, H: 2500, res: 1.6, time: 1.1, limit: 30 * 60 },
};
const PACE = 2.5, paces = px => Math.round(px / PACE);
let size = SIZES[new URLSearchParams(location.search).get('size')] ? new URLSearchParams(location.search).get('size') : 'skirmish', SZ = SIZES[size], WW = SZ.W, WH = SZ.H;   // world size in world pixels
// The kinds of ground (map.js draws them up). Random leans towards fields, rivers and forest, two battles in three.
const GROUNDS = ['river', 'country', 'forest', 'villages', 'gaultown', 'colony'], DEAL = ['river', 'forest', 'country', 'river', 'villages', 'forest', 'gaultown', 'river', 'country', 'forest', 'colony', 'villages'];
let groundPick = GROUNDS.includes(new URLSearchParams(location.search).get('ground')) ? new URLSearchParams(location.search).get('ground') : 'random', groundNow = 'country';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const $ = id => document.getElementById(id);

// ---------------- sprites ----------------
const IMG = {};
async function loadSprites(onProgress) {
  const keys = Object.keys(META); let done = 0;
  await Promise.all(keys.map(k => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { IMG[k] = { im, sil: null }; done++; onProgress(done / keys.length); res(); };
    im.onerror = rej; im.src = 'sprites/' + k + '.webp';
  })));
  // solid silhouettes (opaque pixels only, skipping the baked soft shadow) for cast shadows
  // (multiplying the alpha by itself twice all but removes the soft shadow and keeps the figure solid)
  // shadows are only ever drawn at half resolution, so their silhouettes are kept at half size (saves a third of the memory)
  for (const k of keys) {
    const { im } = IMG[k], c = mk(Math.ceil(im.width / 2), Math.ceil(im.height / 2)), x = c.getContext('2d');
    x.drawImage(im, 0, 0, im.width / 2, im.height / 2); x.globalCompositeOperation = 'destination-in'; x.drawImage(c, 0, 0); x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); IMG[k].sil = c;
    // draw from a canvas copy, not the image: some browsers slow to a crawl shrinking big image sheets below half size
    const cc = mk(im.width, im.height); cc.getContext('2d').drawImage(im, 0, 0); IMG[k].im = cc;
  }
  await loadSkin();
}
const SUN = { sx: -0.85, sy: -0.42 };
// soldiers, horses and guns are drawn at four fifths of their sheet size; houses keep theirs
const US = .8, HOUSES = new Set(['house', 'hall', 'granary', 'domus', 'temple', 'watchtower', 'windmill', 'barn']);
function frameOf(key, anim, t) {
  const A = META[key].anims[anim] || META[key].anims.idle;
  let f = Math.max(0, Math.floor(t / A.ms)); f = A.loop ? f % A.n : Math.min(f, A.n - 1);
  return [A, A.cols ? A.cols[f] : f];
}
const animLen = (key, anim) => { const A = META[key].anims[anim]; return A ? A.ms * A.n : 0; };
function drawSprite(ctx, key, anim, dir, t, vx, vy, z, alpha, shadow, m) {
  const S = META[key]; const [A, col] = frameOf(key, anim, t);
  let rn = DIRS[dir], flip = false; if (S.mirror[rn]) { rn = S.mirror[rn]; flip = true; }
  const row = S.rows.indexOf(rn); const im = shadow ? IMG[key].sil : IMG[key].im; if (!HOUSES.has(key)) z *= US;
  const gx = m ? m.gx : 1, gy = m ? m.gy : 1;   // this man's girth and height
  if (shadow) ctx.setTransform(z * gx * (flip ? -1 : 1), 0, SUN.sx * z * gy, SUN.sy * z * gy, Math.round(vx), Math.round(vy));
  else ctx.setTransform(z * gx * (flip ? -1 : 1), 0, 0, z * gy, Math.round(vx), Math.round(vy));
  if (alpha !== null && alpha !== undefined) ctx.globalAlpha = alpha;
  if (shadow) ctx.drawImage(im, (A.x + col * A.w) / 2, (A.y + row * A.h) / 2, A.w / 2, A.h / 2, -A.ox, -A.oy, A.w, A.h);
  else { ctx.drawImage(im, (A.x || 0) + col * A.w, A.y + row * A.h, A.w, A.h, -A.ox, -A.oy, A.w, A.h); if (m && m.tone) skinOver(ctx, key, anim, row, col, A, m.tone); }
  ctx.globalAlpha = 1;
}
// ---------------- the men's looks: height, girth and skin ----------------
// No two men the same size: height and girth vary a little round each army's mean (drawn, not simulated: the man
// stands in the same place and is hit the same way). Faces and hands come in the shades each army really had: the
// sheets are drawn in one shade, and sprites/skin-<army>.png (tools/gen/skin-masks.py) holds just the skin pixels
// of every frame, repainted here once per shade and drawn over a man whose shade is not the sheet's own.
// Shades by army, the sheet's own first. Romans and their Italian allies of 225 BC: light olive to olive, weathered
// by campaigning, a few fairer. Gauls: fair and ruddy, many pale, some weathered.
const TONES = {
  ro: [{ c: 'own', share: .4 }, { c: '#c49470', share: .3 }, { c: '#b98463', share: .2 }, { c: '#e0bc9e', share: .1 }],
  ga: [{ c: 'own', share: .45 }, { c: '#e0a88a', share: .25 }, { c: '#ecd0bc', share: .2 }, { c: '#cf9f80', share: .1 }],
};
// spread of height and girth (a standard deviation, and a cap either side), and each army's mean height. Horse and
// rider vary less. Ancient writers all say the Gauls stood taller than the Romans.
const BUILD = { foot: { h: .035, hMax: .08, w: .045, wMax: .1 }, cav: { h: .02, hMax: .04, w: .025, wMax: .05 },
  mean: { ga: 1.03 } };
const SKIN = {};   // army, then shade: the skin atlas painted in that shade
// the Forge's skin ramp (steps 2 to 4: the base and two lighter steps, the only ones a sheet uses), so a new shade is
// lit exactly like the sheets
function skinRamp(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255);
  const mx = Math.max(...c), mn = Math.min(...c), l0 = (mx + mn) / 2, d = mx - mn;
  const s0 = d ? (l0 > .5 ? d / (2 - mx - mn) : d / (mx + mn)) : 0;
  let h0 = !d ? 0 : mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; h0 *= 60;
  const hsl = (h, s, l) => { const k = (1 - Math.abs(2 * l - 1)) * s, hp = (((h % 360) + 360) % 360) / 60, x = k * (1 - Math.abs((hp % 2) - 1));
    const [r, g, b] = hp < 1 ? [k, x, 0] : hp < 2 ? [x, k, 0] : hp < 3 ? [0, k, x] : hp < 4 ? [0, x, k] : hp < 5 ? [x, 0, k] : [k, 0, x], m0 = l - k / 2;
    return [r + m0, g + m0, b + m0].map(v => Math.max(0, Math.min(255, Math.round(v * 255)))); };
  const out = [[n >> 16, (n >> 8) & 255, n & 255]];
  for (const k of [1, 2]) { const diff = ((50 - h0 + 540) % 360) - 180, h = s0 < .04 ? h0 : h0 + Math.sign(diff) * Math.min(Math.abs(diff), k * 12);
    out.push(hsl(h, Math.max(0, Math.min(1, s0 * (1 - .08 * k))), Math.max(.05, Math.min(.95, l0 + k * .12)))); }
  return out;
}
async function loadSkin() {
  if (!window.SKIN_META) return;
  for (const army of Object.keys(TONES)) {
    const im = new Image(); im.src = `sprites/skin-${army}.png`;
    try { await im.decode(); } catch (_e) { continue; }
    const base = mk(im.width, im.height), bg = base.getContext('2d'); bg.drawImage(im, 0, 0);
    const src = bg.getImageData(0, 0, im.width, im.height).data;
    SKIN[army] = [null];
    TONES[army].forEach((t, i) => {
      if (!i) return; const c = mk(im.width, im.height), g = c.getContext('2d'), out = g.createImageData(im.width, im.height), d = out.data, ramp = skinRamp(t.c);
      for (let q = 0; q < src.length; q += 4) { if (!src[q + 3]) continue; const st = ramp[Math.round(src[q] / 85) - 1] || ramp[0]; d[q] = st[0]; d[q + 1] = st[1]; d[q + 2] = st[2]; d[q + 3] = 255; }
      g.putImageData(out, 0, 0); SKIN[army][i] = c;
    });
  }
}
// draw a man's skin in his own shade over the frame just drawn (same transform, so it lands pixel for pixel)
function skinOver(ctx, key, anim, row, col, A, tone) {
  const S = window.SKIN_META && window.SKIN_META[key]; if (!S) return;
  const E = S.anims[META[key].anims[anim] ? anim : 'idle'], at = SKIN[S.atlas] && SKIN[S.atlas][tone]; if (!E || !at) return;
  const b = E.b[row * E.cols + col]; if (!b) return;
  for (let i = 0; i < b.length; i += 6) ctx.drawImage(at, b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4] - A.ox, b[i + 5] - A.oy, b[i + 2], b[i + 3]);
}
// a man's height, girth and shade, chosen when he is made
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5;   // roughly normal, -3 to 3
function lookOf(f) {
  const army = f.key.split('_')[0], B = BUILD[f.reg.kind === 'cav' ? 'cav' : 'foot'], tall = BUILD.mean[f.key] ?? BUILD.mean[army] ?? 1;
  f.gy = f.role === 'gun' ? 1 : tall * (1 + clamp(gauss() * B.h, -B.hMax, B.hMax));
  f.gx = f.role === 'gun' ? 1 : 1 + clamp(gauss() * B.w, -B.wMax, B.wMax) + (f.gy - tall) * .3;
  f.tone = 0; const T = TONES[army];
  if (T && f.role !== 'gun') { let r = Math.random(); for (let i = 0; i < T.length; i++) { r -= T[i].share; if (r < 0) { f.tone = i; break; } } }
  return f;
}
// a small rise and fall with each footfall (two per walk cycle, one per gallop stride), different for every man
const BOB = { march: .9, 'march-s': .9, 'brace-march': .5, 'roof-march': .5, walk: .7, run: 1.5, 'run-p': 1.5, trot: 1.6, gallop: 2.2, charge: 2.4 };
function stepBob(m) {
  const amp = BOB[m.anim]; if (!amp || !m.alive) return 0;
  const A = META[m.key].anims[m.anim], ph = (m.t % (A.ms * A.n)) / (A.ms * A.n), k = m.bobA ??= .75 + Math.random() * .5;
  return Math.abs(Math.sin(ph * Math.PI * (m.anim === 'gallop' || m.anim === 'charge' ? 1 : 2))) * amp * k;
}
const dirOf = (dx, dy) => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;

// ---------------- terrain ----------------
let bg, props = [], bloodC, bctx, propShadow;
const BLOOD = ['#4e0a0a', '#640e0e', '#7a1212', '#8a1714', '#3c0606'];
// a splat painted into the ground layer: a pool, a spray of drops thrown one way, a few smears
// a pool of wet blood: dark at the rim, deeper red inside, and a glint of light from the top left like everything else
// a splat painted into the ground layer: a small dark patch and a spray of many small drops thrown one way
function splat(x, y, size, ang) {
  if (!bctx) return; const g = bctx, s = size;
  g.globalAlpha = .9; g.fillStyle = BLOOD[Math.random() * 3 | 0];
  g.beginPath(); g.ellipse(x, y, 2 * s + rnd(0, 1.4), 1.1 * s + rnd(0, .8), rnd(-.3, .3), 0, 7); g.fill();
  g.fillStyle = BLOOD[4]; g.beginPath(); g.ellipse(x + rnd(-1, 1), y + rnd(-.5, .5), .9 * s, .5 * s, 0, 0, 7); g.fill();
  const n = 16 + s * 14;
  for (let i = 0; i < n; i++) {
    const a = ang + rnd(-1, 1), d = rnd(1.5, 6 + s * 6), r = rnd(.35, .75 + s * .2);
    g.fillStyle = BLOOD[Math.random() * BLOOD.length | 0]; g.globalAlpha = rnd(.65, .95);
    g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * .55, r * 1.4, r, a, 0, 7); g.fill();
  }
  if (s > 1.5) for (let i = 0; i < 3; i++) { const a = ang + rnd(-.4, .4), L = rnd(6, 14) * s * .5; g.strokeStyle = BLOOD[1]; g.globalAlpha = .7; g.lineWidth = rnd(.8, 1.5);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * .55); g.stroke(); }
  g.globalAlpha = 1;
}
// a spurt of blood in the air: drops thrown up and out that land as more splats, plus a burst at the wound
function gore(x, y, size, ang) {
  splat(x, y, size, ang);
  fx.push({ k: 'burst', x, y: y - 14, t: 0, life: .28, s: size, ang });
  const n = Math.round(8 + size * 9);
  for (let i = 0; i < n; i++) { const a = ang + rnd(-1.1, 1.1), v = rnd(20, 55) * (.6 + size * .4);
    fx.push({ k: 'drop', x, y, z: rnd(10, 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55, vz: rnd(10, 70), t: 0, life: 2, r: rnd(.8, 1.6) }); }
}
function tree(sz, kind = 'ok') {
  const r = Math.round(sz), c = mk(r * 2 + 10, r * 2 + 14), x = c.getContext('2d'), cx = r + 3, cy = r + 2;
  const blob = (ox, oy, rr, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx + ox, cy + oy, rr, 0, 7); x.fill(); };
  if (kind === 'broken') { // snapped near the ground: a jagged stump and the crown lying beside it
    x.fillStyle = '#4a3520'; x.fillRect(cx - 1, cy + r - 1, 3, 9); x.fillStyle = '#c9b48a'; x.fillRect(cx - 1, cy + r - 2, 1, 2); x.fillRect(cx + 1, cy + r - 3, 1, 2);
    x.save(); x.translate(cx + r * .5, cy + r * .9); x.scale(1, .45); x.fillStyle = '#2b4320'; x.beginPath(); x.arc(0, 0, r * .75, 0, 7); x.fill(); x.fillStyle = '#3a5628'; x.beginPath(); x.arc(-r * .2, -r * .2, r * .45, 0, 7); x.fill(); x.restore();
    x.strokeStyle = '#3d2b18'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx + 1, cy + r); x.lineTo(cx + r * .4, cy + r * .9); x.stroke();
  } else if (kind === 'burnt') { // charred trunk and bare black limbs
    x.fillStyle = '#1b1612'; x.fillRect(cx - 1, cy - r * .3, 3, r * 1.3 + 9);
    x.strokeStyle = '#211a14'; x.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + rnd(-1.1, 1.1), L = rnd(r * .4, r * .9); x.beginPath(); x.moveTo(cx, cy + rnd(-r * .2, r * .4)); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke(); }
    blob(rnd(-2, 2), -r * .2, r * .35, 'rgba(40,36,30,.8)');
  } else {
    x.fillStyle = '#4a3520'; x.fillRect(cx - 1, cy + r - 3, 3, 11);
    blob(0, 0, r, '#2f4a22'); blob(-r * .3, -r * .25, r * .7, '#3d5d2a'); blob(r * .25, r * .2, r * .6, '#355226'); blob(-r * .35, -r * .45, r * .35, '#577d38');
    for (let i = 0; i < r * 3; i++) { x.fillStyle = Math.random() < .5 ? '#5a8239' : '#26401c'; x.fillRect(cx + rnd(-r, r) * .8 | 0, cy + rnd(-r, r) * .8 | 0, 1, 1); }
    if (kind === 'splint') { // shot-through crown: bites out of the leaves, pale splinters and a hanging broken limb
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(110,90,40,.45)'; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(cx + rnd(-r, r) * .8, cy + rnd(-r, r) * .7, rnd(r * .28, r * .45), 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#4a3520'; x.fillRect(cx - 1, cy - r * .2, 3, r * .8);
      x.strokeStyle = '#cdb88e'; x.lineWidth = 1; for (let i = 0; i < 4; i++) { const yy = cy + rnd(-r * .2, r * .6); x.beginPath(); x.moveTo(cx + rnd(-1, 2), yy); x.lineTo(cx + rnd(-4, 5), yy - rnd(1, 4)); x.stroke(); }
      x.strokeStyle = '#3d2b18'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx + 1, cy); x.lineTo(cx + r * .7, cy + r * .5); x.stroke();
    }
  }
  const s = mk(c.width, c.height), sx = s.getContext('2d'); sx.drawImage(c, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillRect(0, 0, s.width, s.height);
  return { c, s, ox: cx, oy: cy + r + 8 };
}
// each size of tree in its four states
const treeSet = sz => ({ ok: tree(sz), splint: tree(sz, 'splint'), broken: tree(sz, 'broken'), burnt: tree(sz, 'burnt') });
function buildTerrain(seed, opts) {
  MAP = window.MAPGEN.generate(WW, WH, seed, opts);
  bg = mk(WW, WH); const g = bg.getContext('2d'), C = MAP.CELL;
  const sw = Math.ceil(WW / 8), sh = Math.ceil(WH / 8), sm = mk(sw, sh), sx = sm.getContext('2d');
  const grass = [[84, 92, 58], [90, 98, 62], [76, 84, 54], [96, 102, 66]];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const c = grass[Math.random() * 4 | 0]; sx.fillStyle = `rgb(${c})`; sx.fillRect(x, y, 1, 1); }
  g.imageSmoothingEnabled = true; g.drawImage(sm, 0, 0, WW, WH);
  // fields: standing crops, stubble and ploughland, each with its own furrows
  const looks = { [G.CROP]: [{ c: '#8f7f52', s: '#7a6b43', a: .5 }, { c: '#968860', s: '#80734e', a: .5 }, { c: '#66744a', s: '#58653f', a: .4 }], [G.PLOUGH]: [{ c: '#5e4836', s: '#4a372a', a: .7 }, { c: '#6b5440', s: '#574332', a: .6 }], [G.GRASS]: [{ c: '#6f7c4c', s: '#606c42', a: .25 }] };
  for (const f of MAP.fields) {
    const k = looks[f.kind][Math.random() * looks[f.kind].length | 0], x0 = f.x0 + 6, y0 = f.y0 + 6, x1 = f.x1 - 6, y1 = f.y1 - 6;
    // no crops inside a town or village: those patches were cleared for gardens and greens
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); for (const c of MAP.cleared) g.rect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0); g.clip('evenodd');
    g.globalAlpha = f.kind === G.GRASS ? .5 : .82; g.fillStyle = k.c; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = k.a;
    g.strokeStyle = k.s; g.lineWidth = f.kind === G.PLOUGH ? 2.2 : 1.5; const step = f.kind === G.PLOUGH ? 6 : 5, L = Math.max(x1 - x0, y1 - y0) + 200;
    for (let t = -200; t < L; t += step) { g.beginPath(); if (f.slant) { g.moveTo(x0 + t, y0); g.lineTo(x0 + t - 60, y1); } else { g.moveTo(x0, y0 + t); g.lineTo(x1, y0 + t + 20); } g.stroke(); }
    g.globalAlpha = 1;
    // a reaped field: sheaves stood up in stooks to dry, in rows
    if (f.stooks) for (let y = y0 + 16; y < y1 - 8; y += 26) for (let x = x0 + 14 + rnd(0, 6); x < x1 - 8; x += 24) { if (Math.random() < .2) continue; const px = x + rnd(-3, 3) | 0, py = y + rnd(-3, 3) | 0;
      g.fillStyle = 'rgba(22,16,6,.4)'; g.beginPath(); g.ellipse(px + 4, py + 1, 6, 2.4, 0, 0, 7); g.fill(); g.fillStyle = '#8a6f34'; g.beginPath(); g.moveTo(px - 4, py + 1); g.lineTo(px, py - 9); g.lineTo(px + 4, py + 1); g.fill(); g.fillStyle = '#c0a052'; g.beginPath(); g.moveTo(px - 4, py + 1); g.lineTo(px - 1, py - 9); g.lineTo(px, py + 1); g.fill(); g.fillRect(px - 3, py - 10, 5, 2); }
    g.restore();
  }
  // the woods' floor: dark leaf litter under the trees
  for (let r = 0; r < MAP.rows; r++) for (let c = 0; c < MAP.cols; c++) if (MAP.ground[r * MAP.cols + c] === G.WOOD || MAP.ground[r * MAP.cols + c] === G.PATH) { g.fillStyle = `rgba(${34 + Math.random() * 10 | 0},${40 + Math.random() * 10 | 0},${22},.75)`; g.beginPath(); g.arc((c + .5) * C, (r + .5) * C, C * .9, 0, 7); g.fill(); }
  // churned mud along both ridges and in the middle ground
  for (let i = 0; i < Math.round(420 * WW * WH / 7.68e6); i++) { const x = rnd(0, WW), y = rnd(WH * .1, WH * .9), r = rnd(20, 80), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(70,52,34,.45)'); gr.addColorStop(1, 'rgba(70,52,34,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * .6, rnd(0, 3), 0, 7); g.fill(); }
  // light and shade on the slopes, lit from the top left like everything else
  const hs = mk(MAP.cols, MAP.rows), hx = hs.getContext('2d'), id0 = hx.createImageData(MAP.cols, MAP.rows);
  for (let r = 0; r < MAP.rows; r++) for (let c = 0; c < MAP.cols; c++) {
    const e = (cc, rr) => MAP.elev[clamp(rr, 0, MAP.rows - 1) * MAP.cols + clamp(cc, 0, MAP.cols - 1)];
    const sl = (e(c + 1, r) - e(c - 1, r)) * .7 + (e(c, r + 1) - e(c, r - 1)), i = (r * MAP.cols + c) * 4;
    if (sl > 0) { id0.data[i] = 20; id0.data[i + 1] = 16; id0.data[i + 2] = 6; id0.data[i + 3] = Math.min(150, sl * 55); }
    else { id0.data[i] = 255; id0.data[i + 1] = 240; id0.data[i + 2] = 200; id0.data[i + 3] = Math.min(70, -sl * 28); }
  }
  hx.putImageData(id0, 0, 0); g.drawImage(hs, 0, 0, WW, WH);
  drawContours(g, 1);
  // per-pixel grain
  const id = g.getImageData(0, 0, WW, WH), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() * 18 - 9) | 0; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  // the stream: muddy banks, dark water, reeds; then fords and bridges
  const sline = (w, col, dash) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash); g.beginPath(); MAP.stream.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); g.setLineDash([]); };
  // brooks first, so the main water runs over their mouths
  for (const bk of MAP.brooks) for (const [w, col] of [[20, 'rgba(70,56,36,.7)'], [11, '#263a34'], [6, '#34544a']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); bk.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
  const RW = MAP.riverW, wide = RW > 20; // a wide river darkens towards the middle, with a sandy lip at each edge
  sline(RW * 2 + 18, 'rgba(70,56,36,.8)'); if (wide) sline(RW * 2 + 8, '#6f6142'); sline(RW * 2 + 2, '#263a34'); sline(RW * 1.5, wide ? '#22382f' : '#2e4a40'); sline(RW * (wide ? .9 : .7), wide ? '#1b2f2b' : 'rgba(58,84,70,.5)');
  // ripples: short broken glints at odd angles across the water, never one even line
  for (let i = 1; i < MAP.stream.length; i++) { const p0 = MAP.stream[i - 1], p1 = MAP.stream[i], L = Math.hypot(p1.x - p0.x, p1.y - p0.y), ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    for (let k = 0; k < L / 9 * RW / 12; k++) { if (Math.random() < .45) continue; const t = Math.random(), x = p0.x + (p1.x - p0.x) * t, y = p0.y + (p1.y - p0.y) * t + rnd(-RW * .75, RW * .75), l = rnd(1.5, 5), a = ang + rnd(-.5, .5);
      g.strokeStyle = `rgba(${rnd(150, 190) | 0},${rnd(170, 200) | 0},${rnd(160, 180) | 0},${rnd(.1, .3)})`; g.lineWidth = rnd(.8, 1.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
  for (const p of MAP.stream) for (let k = 0; k < 3; k++) { g.strokeStyle = Math.random() < .5 ? '#4c5c2c' : '#5e6b34'; g.lineWidth = 1.2; const x = p.x + rnd(-10, 10), y = p.y + (Math.random() < .5 ? -RW - 3 : RW + 2) + rnd(-2, 2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-2, 2), y - rnd(5, 9)); g.stroke(); }
  // roads
  for (const rd of MAP.roads) for (const [w, col] of [[20, '#6e5a3c'], [15, '#8c7550'], [10, '#9c8460']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); rd.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
  // paths through the trees: a trodden strip of bare earth, two ruts and a scatter of leaves
  for (const tr of MAP.trails) { const st = (w, col, dx = 0) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); tr.forEach((p, i) => { if (MAP.at(p.x, p.y) === G.WATER || MAP.at(p.x, p.y) === G.FORD) return; const q = tr[i - 1]; q && MAP.at(q.x, q.y) !== G.WATER && MAP.at(q.x, q.y) !== G.FORD ? g.lineTo(p.x + dx, p.y) : g.moveTo(p.x + dx, p.y); }); g.stroke(); };
    st(38, 'rgba(66,56,34,.5)'); st(26, 'rgba(98,80,52,.75)'); st(15, 'rgba(122,101,68,.7)'); st(2, 'rgba(60,46,28,.5)', -6); st(2, 'rgba(60,46,28,.5)', 6);
    for (const p of tr) for (let k = 0; k < 5; k++) { g.fillStyle = ['#7a5a2a', '#5c4a24', '#8a6a34', '#49502a'][Math.random() * 4 | 0]; g.fillRect(p.x + rnd(-20, 20) | 0, p.y + rnd(-16, 16) | 0, 2, 1); } }
  for (const c of MAP.crossings) {
    if (c.kind === 'ford') { // shallows: a pale gravel bar with the water breaking over it, and stones to step by
      const w = c.w || 34; for (let k = 0; k < w * RW / 9; k++) { const x = c.x + rnd(-w, w), y = MAP.streamY(clamp(x, 0, WW)) + rnd(-RW, RW); g.fillStyle = `rgba(${rnd(118, 150) | 0},${rnd(112, 134) | 0},${rnd(86, 104) | 0},${rnd(.25, .6)})`; g.beginPath(); g.ellipse(x, y, rnd(3, 9), rnd(1.5, 4), 0, 0, 7); g.fill(); }
      for (let i = 0; i < 26 * RW / 12; i++) { const x = c.x + rnd(-w, w); g.fillStyle = Math.random() < .5 ? '#8a8470' : '#6f6a58'; g.beginPath(); g.ellipse(x, MAP.streamY(clamp(x, 0, WW)) + rnd(-RW, RW) * .9, rnd(2, 4), rnd(1.5, 3), 0, 0, 7); g.fill(); } }
    else { // a timber bridge: planks across two beams, with a rail each side
      const hl = RW + 18, x0 = c.x; g.fillStyle = 'rgba(16,14,8,.45)'; g.fillRect(x0 - 10, c.y - hl + 3, 34, hl * 2); g.fillStyle = '#4a3823'; g.fillRect(x0 - 17, c.y - hl, 34, hl * 2);
      for (let y = -hl; y < hl; y += 4) { g.fillStyle = ['#7d6240', '#86694a', '#735938'][Math.random() * 3 | 0]; g.fillRect(x0 - 16 + rnd(-1, 1), c.y + y, 32, 3.2); }
      g.fillStyle = '#a08050'; g.fillRect(x0 - 17, c.y - hl, 2, hl * 2); g.fillRect(x0 + 15, c.y - hl, 2, hl * 2); for (let y = -hl; y <= hl - 4; y += 14) { g.fillStyle = '#5d472c'; g.fillRect(x0 - 18, c.y + y - 5, 3, 8); g.fillRect(x0 + 15, c.y + y - 5, 3, 8); } }
  }
  // inside a town: trodden earth in a Gallic one, paving laid in slabs in an Italian one
  for (const t of MAP.towns) { const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2, rx = (t.x1 - t.x0) / 2, ry = (t.y1 - t.y0) / 2; if (t.round) { for (let k = 0; k < rx * ry / 60; k++) { const a = rnd(0, 7), q = Math.sqrt(Math.random()) * .97; g.fillStyle = `rgba(${rnd(96, 122) | 0},${rnd(80, 98) | 0},${rnd(52, 66) | 0},.35)`; g.beginPath(); g.ellipse(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q, rnd(8, 22), rnd(5, 12), 0, 0, 7); g.fill(); } } }
  const slabs = (x0, y0, x1, y1) => { g.fillStyle = '#6f6857'; g.fillRect(x0, y0, x1 - x0, y1 - y0); for (let y = y0; y < y1 - 2; y += 6) for (let x = x0 + (Math.round((y - y0) / 6) % 2 ? -4 : 0); x < x1; x += 9) { const a = Math.max(x, x0), b = Math.min(x + 8, x1); if (b - a < 2) continue; const v = rnd(-9, 9); g.fillStyle = `rgb(${146 + v | 0},${137 + v | 0},${116 + v | 0})`; g.fillRect(a, y, b - a, 5); } };
  for (const p of MAP.paved) slabs(p.x0, p.y0, p.x1, p.y1);
  // farm and village yards, then hedgerows and stone walls with baked shadows
  for (const sq of MAP.squares) { const x0 = sq.x - sq.w / 2, y0 = sq.y - sq.h / 2;
    if (sq.earth) { // the assembly ground: bare earth worn smooth, a hearth, and carved posts round it
      g.fillStyle = 'rgba(128,106,72,.75)'; g.beginPath(); g.ellipse(sq.x, sq.y, sq.w / 2, sq.h / 2, 0, 0, 7); g.fill(); g.fillStyle = '#2a211a'; g.beginPath(); g.ellipse(sq.x, sq.y + 4, 8, 5, 0, 0, 7); g.fill(); g.fillStyle = '#8d8574'; for (let k = 0; k < 10; k++) { const a = k * .63; g.fillRect(sq.x + Math.cos(a) * 9 - 1.5 | 0, sq.y + 4 + Math.sin(a) * 6 - 1 | 0, 3, 2); }
      for (let k = 0; k < 9; k++) carvedPost(g, sq.x + Math.cos(k * .7) * sq.w * .42, sq.y + Math.sin(k * .7) * sq.h * .4, 14); }
    else { slabs(x0, y0, x0 + sq.w, y0 + sq.h); // the forum: an altar, a well head and a bronze on a base
      const box = (x, y, w, h, z, top, side) => { g.fillStyle = 'rgba(16,12,6,.4)'; g.fillRect(x + 3, y - 2, w + 3, h); g.fillStyle = side; g.fillRect(x, y - z, w, h + z); g.fillStyle = top; g.fillRect(x, y - z, w, h); };
      box(sq.x + sq.w * .2, sq.y + 4, 14, 8, 7, '#d8ceb6', '#a59a80'); box(sq.x - sq.w * .3, sq.y - 16, 8, 6, 10, '#d8ceb6', '#a59a80'); g.fillStyle = '#6d6a3a'; g.fillRect(sq.x - sq.w * .3 + 2, sq.y - 38, 4, 13); g.fillStyle = '#9a9550'; g.fillRect(sq.x - sq.w * .3 + 2, sq.y - 38, 1.5, 13);
      g.fillStyle = '#8d8574'; g.beginPath(); g.ellipse(sq.x - sq.w * .28, sq.y + sq.h * .28, 8, 5.5, 0, 0, 7); g.fill(); g.fillStyle = '#1d2a28'; g.beginPath(); g.ellipse(sq.x - sq.w * .28, sq.y + sq.h * .28 - 1, 5, 3.2, 0, 0, 7); g.fill(); } }
  // the sacred grove: a ring of carved posts round a pit and a standing stone
  for (const q of MAP.groves) { if (!q.sacred) continue; g.fillStyle = 'rgba(92,84,54,.6)'; g.beginPath(); g.ellipse(q.x, q.y, 70, 52, 0, 0, 7); g.fill(); g.fillStyle = '#1c1610'; g.beginPath(); g.ellipse(q.x + 12, q.y + 6, 9, 5, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(16,12,6,.45)'; g.beginPath(); g.ellipse(q.x - 2, q.y, 12, 4, 0, 0, 7); g.fill(); g.fillStyle = '#6f6b60'; g.beginPath(); g.moveTo(q.x - 14, q.y); g.lineTo(q.x - 12, q.y - 24); g.lineTo(q.x - 6, q.y - 29); g.lineTo(q.x - 1, q.y - 22); g.lineTo(q.x + 1, q.y); g.fill(); g.fillStyle = '#928d7e'; g.beginPath(); g.moveTo(q.x - 14, q.y); g.lineTo(q.x - 12, q.y - 24); g.lineTo(q.x - 8, q.y - 28); g.lineTo(q.x - 8, q.y); g.fill();
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; carvedPost(g, q.x + Math.cos(a) * 58, q.y + Math.sin(a) * 42, 17); } }
  for (const b of MAP.buildings) { g.fillStyle = 'rgba(30,24,14,.35)'; g.fillRect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 3, b.w, b.h); if (b.tiled) { slabs(b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2); } else { g.fillStyle = b.built ? '#6e5f45' : '#7d6f55'; g.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); }
    if (b.tiled && b.w < 80) continue; // the temple's precinct is all paving
    g.fillStyle = b.built ? '#7b6e58' : '#8a7d63'; for (let i = 0; i < b.w * b.h / 200; i++) g.fillRect(b.x - b.w / 2 + rnd(0, b.w) | 0, b.y - b.h / 2 + rnd(0, b.h) | 0, 2, 2);
    // behind the houses of a town block: kitchen gardens in rows
    if (b.built && b.w > 90) { const gw = b.w * .5, gh = b.h * .34, gx = b.x - gw / 2 + rnd(-6, 6), gy = b.y - gh / 2 + rnd(-4, 4);
      g.fillStyle = '#4f5a34'; g.fillRect(gx, gy, gw, gh); g.strokeStyle = '#3e4828'; g.lineWidth = 1.4; for (let yy = gy + 3; yy < gy + gh; yy += 4) { g.beginPath(); g.moveTo(gx + 2, yy); g.lineTo(gx + gw - 2, yy); g.stroke(); } } }
  for (const h of MAP.hedges) {
    const L = Math.hypot(h.x1 - h.x0, h.y1 - h.y0), n = L / (h.wall ? 3 : 6), at = t => [h.x0 + (h.x1 - h.x0) * t, h.y0 + (h.y1 - h.y0) * t];
    const line = (w, col, dx = 0, dy = 0) => { g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(h.x0 + dx, h.y0 + dy); g.lineTo(h.x1 + dx, h.y1 + dy); g.stroke(); };
    if (h.wall === 'ruin') { // what is left of a wall: broken courses of uneven height, stones fallen beside it
      line(9, 'rgba(16,12,6,.45)', 4, 3);
      for (let i = 0; i <= L / 4; i++) { const [x, y] = at(i * 4 / L), hh = 4 + Math.abs(Math.sin(i * .9 + h.x0) + Math.sin(i * .37)) * 4; g.fillStyle = '#625c4c'; g.fillRect(x - 2.5, y - hh, 5, hh + 2); g.fillStyle = i % 3 ? '#8e8674' : '#a39b86'; g.fillRect(x - 2.5, y - hh, 5, 3); g.fillStyle = '#77705f'; g.fillRect(x - 2.5, y - hh + 3 + (i % 2) * 2, 3, 2); if (i % 4 === 1) { g.fillStyle = '#847c69'; g.fillRect(x + rnd(-9, 9), y + rnd(3, 9), 4, 3); } }
      continue; }
    if (h.log) { // a fallen tree: the trunk, its torn roots at one end and bare limbs at the other
      line(9, 'rgba(16,12,6,.45)', 4, 4); line(8, '#3d2b18'); line(5, '#6a4e2e', -.5, -1.5); line(1.5, '#8d6c42', -1, -3);
      const ux = (h.x1 - h.x0) / L, uy = (h.y1 - h.y0) / L; for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, k = .55 + i * .06, x = h.x0 + (h.x1 - h.x0) * k, y = h.y0 + (h.y1 - h.y0) * k, q = rnd(10, 18); g.strokeStyle = i % 3 ? '#4a3520' : '#6a4e2e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x + ux * q - uy * s * q * .8, y + uy * q + ux * s * q * .6 - 3); g.stroke(); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; g.strokeStyle = '#33230f'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(h.x0, h.y0 - 1); g.lineTo(h.x0 + Math.cos(a) * 9 - ux * 4, h.y0 + Math.sin(a) * 8 - 1); g.stroke(); }
      continue; }
    if (h.wall === 'stone') { // a town wall of squared stone: the walk on top catches the light, the outer face is in shade
      const flat = Math.abs(h.y1 - h.y0) < 1, x0 = Math.min(h.x0, h.x1), y0 = Math.min(h.y0, h.y1), T2 = 12, F2 = 13;
      g.fillStyle = 'rgba(16,12,6,.45)'; g.fillRect(x0 - 2, y0 - 2, (flat ? L : T2) + 10, (flat ? T2 : L) + 12);
      const wx = flat ? x0 : x0 - T2 / 2, wy = (flat ? y0 - T2 / 2 : y0) - F2, ww = flat ? L : T2, wh = flat ? T2 : L;
      g.fillStyle = '#6a6252'; g.fillRect(wx, wy + (flat ? T2 : 0), ww, flat ? F2 : L + F2); if (flat) for (let y = 0; y < F2; y += 5) for (let x = (y % 2) * 5; x < L; x += 11) { const v = rnd(-8, 8); g.fillStyle = `rgb(${122 + v | 0},${113 + v | 0},${93 + v | 0})`; g.fillRect(wx + x, wy + T2 + y, Math.min(10, L - x), 4); }
      g.fillStyle = '#a89d84'; g.fillRect(wx, wy, ww, wh); g.fillStyle = '#c8bda2'; if (flat) for (let x = 0; x < L; x += 9) { g.fillRect(wx + x, wy - 4, 6, 6); g.fillRect(wx + x, wy + T2 - 5, 6, 5); } else for (let y = 0; y < L; y += 9) { g.fillRect(wx, wy + y - 2, 3, 6); g.fillRect(wx + T2 - 3, wy + y - 2, 3, 6); }
      for (const [ex, ey] of [[h.x0, h.y0], [h.x1, h.y1]]) { g.fillStyle = 'rgba(16,12,6,.45)'; g.fillRect(ex - 6, ey - 5, 24, 16); g.fillStyle = '#7b7260'; g.fillRect(ex - 10, ey - 22, 20, 32); g.fillStyle = '#b5aa90'; g.fillRect(ex - 10, ey - 30, 20, 17); g.fillStyle = '#d2c7ac'; for (let x = 0; x < 20; x += 7) { g.fillRect(ex - 10 + x, ey - 33, 5, 5); g.fillRect(ex - 10 + x, ey - 16, 5, 4); } } // a tower at every gate and corner
      continue; }
    if (h.wall === 'rampart') { // a town bank: earth laced with timber, a plank breastwork along the top
      line(26, 'rgba(24,18,10,.45)', 5, 6); line(24, '#4f4029'); line(16, '#65532f', -1, -4); line(9, '#77633c', -1, -7);
      for (let i = 0; i <= L / 7; i++) { const [x, y] = at(i * 7 / L); g.fillStyle = '#3c2d1b'; g.fillRect(x - 1.5, y + 2, 3, 6); g.fillStyle = '#8a6d44'; g.fillRect(x - 1.5, y + 2, 3, 2); } // beam ends in the face of the bank
      for (let i = 0; i <= L / 3.6; i++) { const [x, y] = at(i * 3.6 / L), hh = 13 + rnd(-1, 1.5); g.fillStyle = i % 2 ? '#7a5f3c' : '#6b5233'; g.fillRect(x - 1.8, y - 8 - hh, 3.6, hh); g.fillStyle = '#a58a5c'; g.fillRect(x - 1.8, y - 8 - hh, 1, hh); }
      continue; }
    if (h.wall) { // an earth bank with a row of sharpened stakes along the top
      line(17, 'rgba(30,22,12,.4)', 4, 4); line(16, '#5b4a30'); line(9, '#6d5a3a', -1, -2);
      for (let i = 0; i <= L / 4.2; i++) { const [x, y] = at(i * 4.2 / L), hh = rnd(9, 12); g.fillStyle = 'rgba(16,12,6,.45)'; g.fillRect(x + 1, y - 1, 5, 2); g.fillStyle = i % 2 ? '#7a5f3c' : '#6b5233'; g.fillRect(x - 1.5, y - hh, 3, hh); g.fillStyle = '#a58a5c'; g.fillRect(x - 1.5, y - hh, 1, hh); g.fillRect(x - .5, y - hh - 2, 1, 2); }
      continue; }
    if (Math.floor(h.x0 * 7 + h.y0 * 3) % 2) { // a wattle fence: posts with hazel woven between them
      line(4, 'rgba(16,14,8,.4)', 4, 2);
      for (let k = 0; k < 4; k++) line(1.3, k % 2 ? '#8b7149' : '#6a5434', 0, -1.5 - k * 1.7);
      for (let i = 0; i <= L / 8; i++) { const [x, y] = at(i * 8 / L); g.fillStyle = '#54412a'; g.fillRect(x - 1, y - 10, 2, 11); g.fillStyle = '#9a8056'; g.fillRect(x - 1, y - 10, 1, 9); }
      continue; }
    for (const pass of [0, 1]) for (let i = 0; i <= n; i++) {
      const [x0, y0] = at(i / n), x = x0 + rnd(-1.5, 1.5), y = y0 + rnd(-1.5, 1.5), r = rnd(4, 6.5);
      g.fillStyle = pass ? (Math.random() < .3 ? '#3f5729' : '#2f4520') : 'rgba(16,18,8,.4)';
      g.beginPath(); g.arc(x + (pass ? 0 : 5), y + (pass ? 0 : 3), r, 0, 7); g.fill();
    }
  }
  // houses on each yard, trees in each wood, a few lone trees on the ridges
  for (const b of MAP.buildings) { b.dmg = 0; b.fireT = 0; for (const sp of b.spots) {
    props.push({ kind: 'house', spr: sp.spr, dir: sp.dir, x: sp.x, y: sp.y, b, k: rnd(.85, 1.15),
      holes: Array.from({ length: 7 }, () => ({ x: rnd(-11, 9), y: rnd(-27, -7), r: rnd(1, 2.2) })) });
  } }
  const tr = [treeSet(7), treeSet(9), treeSet(11), treeSet(12), treeSet(14)];
  const addTree = (set, x, y) => props.push({ kind: 'tree', set, t: set.ok, x, y, dmg: 0, fire: 0 });
  for (const t of MAP.trees) addTree(tr[t.big ? 3 + (Math.random() * 2 | 0) : Math.random() * 3 | 0], t.x, t.y);
  for (let i = 0; i < 40; i++) addTree(tr[3], rnd(40, WW - 40), Math.random() < .5 ? rnd(20, WH * .12) : rnd(WH * .9, WH - 20));
  // the small things: what lies flat is painted into the ground, what stands is a prop like a tree, with its shadow
  const ancient = window.ERA_ANCIENT !== false;
  for (const q of MAP.scenery) { if (!window.SCENERY.has(q.k)) continue; const t = window.SCENERY.make(q.k, q.v, ancient); if (window.SCENERY.flat.has(q.k)) g.drawImage(t.c, q.x - t.ox, q.y - t.oy); else props.push({ kind: 'scn', x: q.x, y: q.y, t }); }
  placeLamps();
  // trees by 64-pace square, so a shot can find the ones it passes
  treeGrid = new Map(); for (const p of props) if (p.kind === 'tree') { const k = (p.x >> 6) * 4096 + (p.y >> 6); if (!treeGrid.has(k)) treeGrid.set(k, []); treeGrid.get(k).push(p); }
  // trees and houses never move, so their shadows are painted once at half size
  propShadow = mk(WW / 2, WH / 2); const ps = propShadow.getContext('2d'); ps.imageSmoothingEnabled = false;
  for (const p of props) bakeShadow(ps, p);
  ps.setTransform(1, 0, 0, 1, 0, 0);
  // a small picture of the whole field for the map in the corner
  miniBg = mk(240, 180); const mg = miniBg.getContext('2d'); mg.imageSmoothingEnabled = true; mg.drawImage(bg, 0, 0, 240, 180);
  mg.save(); mg.scale(240 / WW, 180 / WH); drawContours(mg, 1); mg.restore();
  mg.fillStyle = 'rgba(30,40,20,.55)'; for (const t of MAP.trees) mg.fillRect(t.x * 240 / WW - .8, t.y * 180 / WH - .8, 1.6, 1.6);
  mg.fillStyle = '#c9bda0'; for (const b of MAP.buildings) mg.fillRect((b.x - b.w / 2) * 240 / WW, (b.y - b.h / 2) * 180 / WH, b.w * 240 / WW, b.h * 180 / WH);
}
// a post carved with a face, painted red at the brow
function carvedPost(g, x, y, h) { x |= 0; y |= 0; g.fillStyle = 'rgba(16,12,6,.45)'; g.fillRect(x + 1, y - 1, 8, 2); g.fillStyle = '#4e3a24'; g.fillRect(x - 2, y - h, 5, h); g.fillStyle = '#856539'; g.fillRect(x - 2, y - h, 2, h); g.fillStyle = '#7e2a20'; g.fillRect(x - 2, y - h, 5, 2); g.fillStyle = '#1c140c'; g.fillRect(x - 1, y - h + 4, 1, 1); g.fillRect(x + 1, y - h + 4, 1, 1); }
let miniBg = null, forcedSeed = 0, treeGrid = new Map();
// ---------------- damage to the field (looks only: nothing here changes the battle) ----------------
// a house's look by its building's damage: whole, holed, burning, a roofless shell, rubble
// The walls' state is the building's health: whole up to 10 damage, then one step through the nine frames of the
// collapse for every eleventh or so (holed roof, burning, falling in, a chimney stack, rubble). The same number
// sets how much cover the garrison still has (wallsUp below), so what you see is what the men inside get.
function houseFrame(p) { const d = p.b.dmg * p.k; return d < 10 ? 0 : Math.min(9, 1 + Math.floor((d - 10) / 90 * 9)); }
function houseLook(p) {
  const f = houseFrame(p), ms = META[p.spr].anims;
  return f ? { anim: 'death', t: (f + .5) * ms.death.ms, f } : { anim: 'idle', t: 0, f: 0 };
}
function bakeShadow(ps, p) {
  if (p.kind === 'house') { const L = houseLook(p); drawSprite(ps, p.spr, L.anim, p.dir, L.t, p.x / 2, p.y / 2, .5, null, true); }
  else { ps.setTransform(.5, 0, SUN.sx * .5, SUN.sy * .5, p.x / 2, p.y / 2); ps.drawImage(p.t.s, -p.t.ox, -p.t.oy); }
}
// a prop changed shape: clear its patch of the shadow layer and paint the shadows there again
function rebake(x, y) {
  const ps = propShadow.getContext('2d'); ps.setTransform(1, 0, 0, 1, 0, 0); ps.clearRect((x - 70) / 2, (y - 70) / 2, 70, 80);
  ps.save(); ps.beginPath(); ps.rect((x - 70) / 2, (y - 70) / 2, 70, 80); ps.clip();
  for (const q of props) if (Math.abs(q.x - x) < 110 && Math.abs(q.y - y) < 110) bakeShadow(ps, q);
  ps.restore(); ps.setTransform(1, 0, 0, 1, 0, 0);
}
// flames across a width w at local (x, y): a warm glow, then flickering tongues with hot cores
function drawFire(ctx, x, y, w, h) {
  const tt = performance.now() / 70;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(x, y - h * .3, 0, x, y - h * .3, w * .9 + h * .4);
  gl.addColorStop(0, 'rgba(255,140,40,.45)'); gl.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - h * .3, w * .9 + h * .4, 0, 7); ctx.fill(); ctx.restore();
  const n = Math.max(3, Math.round(w / 3));
  for (let i = 0; i < n; i++) {
    const fx0 = x - w / 2 + (i + .5) * w / n, fh = h * (.6 + .4 * Math.sin(tt * (1 + i * .13) + i * 2.3)) + Math.random() * h * .25, fw = w / n * .9, sway = Math.sin(tt * .7 + i) * 1.2;
    for (const [k, col] of [[1, 'rgba(200,40,10,.85)'], [.7, 'rgba(255,130,20,.9)'], [.4, 'rgba(255,230,120,.95)']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx0 - fw * k, y); ctx.quadraticCurveTo(fx0 - fw * k * .8, y - fh * k * .55, fx0 + sway, y - fh * k); ctx.quadraticCurveTo(fx0 + fw * k * .8, y - fh * k * .55, fx0 + fw * k, y); ctx.fill(); }
  }
}
function damageTree(p, amt, fireChance) {
  if (p.t === p.set.burnt) return;
  const was = p.t; p.dmg += amt;
  if (!p.fire && Math.random() < fireChance) p.fire = rnd(20, 40);
  if (!p.fire) p.t = p.dmg >= 75 ? p.set.broken : p.dmg >= 30 ? p.set.splint : p.set.ok;
  else if (p.dmg >= 30 && p.t === p.set.ok) p.t = p.set.splint;
  if (p.t !== was) { rebake(p.x, p.y); for (let i = 0; i < 4; i++) fx.push({ k: 'chip', x: p.x + rnd(-4, 4), y: p.y - rnd(8, 20), vx: rnd(-30, 30), vy: rnd(-10, 10), z: 0, vz: rnd(20, 50), t: 0, life: 1 }); }
}
function treesNear(x, y, r) { const out = []; for (let gx = (x - r) >> 6; gx <= (x + r) >> 6; gx++) for (let gy = (y - r) >> 6; gy <= (y + r) >> 6; gy++) for (const p of treeGrid.get(gx * 4096 + gy) || []) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) out.push(p); return out; }
function damageBuilding(b, amt) {
  const was = b.dmg, ga = props.filter(p => p.b === b).map(houseFrame); b.dmg = Math.min(100 / .85, b.dmg + amt / (b.tough || 1));
  if (b.dmg >= 55 && was < 55) b.fireT = rnd(70, 110);
  props.filter(p => p.b === b).forEach((p, i) => { if (houseFrame(p) !== ga[i]) { rebake(p.x, p.y); fx.push({ k: 'dust', x: p.x, y: p.y - 10, t: 0, life: 1.2, n: 10 }); } });
}
// how much of a building's walls still stand, 1 whole to 0 rubble
const wallsUp = b => clamp(1 - (b.dmg || 0) / 100, 0, 1);
// cover a garrison gets from what is left of its walls: TERR.garrison when whole, TERR.ruin when rubble
const garr = (b, k) => TERR.ruin[k] + (TERR.garrison[k] - TERR.ruin[k]) * wallsUp(b);
// feet, hooves and wheels wear the ground: every pass stamps a little more mud into the ground layer
// Each 4 pace square of ground keeps a count of how much it has been trodden. When the count passes the
// next stage the square is repainted pixel by pixel into the terrain picture itself (not a layer on top),
// in the same grainy pixel style as the fields: first flattened, paler grass, then worn patches, bare earth,
// mud, and at last churned, wet mud. Each square has its own thresholds, so tracks come out ragged.
const WEAR_CELL = 4, WEAR_STAGE = [3, 8, 16, 30, 52, 85];
const WEAR_LOOK = [ // per stage: share of pixels repainted, colour range [r, g, b] low to high, alpha
  { p: .45, lo: [86, 84, 50], hi: [104, 98, 60], a: .4 }, // trampled: flattened, paler grass
  { p: .5, lo: [84, 70, 44], hi: [104, 86, 56], a: .5 }, // worn: earth showing through in patches
  { p: .6, lo: [76, 60, 38], hi: [96, 76, 48], a: .6 }, // bare: mostly earth
  { p: .75, lo: [60, 45, 29], hi: [78, 59, 37], a: .68 }, // mud
  { p: .85, lo: [45, 33, 21], hi: [61, 45, 29], a: .75 }, // deep mud
  { p: .9, lo: [33, 24, 15], hi: [50, 37, 23], a: .8 } // churned and wet
];
let wearN = null, wearS = null, wearJ = null, wearCols = 0, bgx = null;
function wearReset() {
  wearCols = Math.ceil(WW / WEAR_CELL); const n = wearCols * Math.ceil(WH / WEAR_CELL);
  wearN = new Float32Array(n); wearS = new Uint8Array(n); wearJ = new Float32Array(n); for (let i = 0; i < n; i++) wearJ[i] = rnd(.65, 1.5);
  bgx = bg.getContext('2d');
}
function paintWear(mx, my, st, sp) {
  // pixels scattered round the spot trodden (spilling into neighbouring squares), so no square edges show
  const L = WEAR_LOOK[st - 1], n = Math.round(L.p * 18);
  for (let i = 0; i < n; i++) {
    const t = Math.random(), x = mx + (Math.random() + Math.random() + Math.random() - 1.5) * sp, y = my + (Math.random() + Math.random() + Math.random() - 1.5) * sp;
    if (MAP.hedgeAt(x, y)) continue;
    bgx.fillStyle = `rgba(${L.lo[0] + (L.hi[0] - L.lo[0]) * t | 0},${L.lo[1] + (L.hi[1] - L.lo[1]) * t | 0},${L.lo[2] + (L.hi[2] - L.lo[2]) * t | 0},${L.a})`;
    bgx.fillRect(x | 0, y | 0, Math.random() < .3 ? 2 : 1, 1);
  }
  // wet mud catches the light here and there
  if (st >= 5 && Math.random() < .3) { bgx.fillStyle = 'rgba(150,140,118,.28)'; bgx.fillRect(mx + rnd(-2, 1) | 0, my + rnd(-2, 1) | 0, 2, 1); }
}
function tread(x, y, amt, sp = 3.4) {
  if (x < 0 || y < 0 || x >= WW || y >= WH) return; const g = MAP.at(x, y); if (g === G.WATER || g === G.BRIDGE || MAP.hedgeAt(x, y)) return;
  const cx = x / WEAR_CELL | 0, cy = y / WEAR_CELL | 0, i = cy * wearCols + cx;
  wearN[i] += amt;
  while (wearS[i] < WEAR_STAGE.length && wearN[i] >= WEAR_STAGE[wearS[i]] * wearJ[i]) { wearS[i]++; paintWear(x, y, wearS[i], sp); }
}
function wear(m) {
  const dx = m.x - m.wx, dy = m.y - m.wy, d = Math.hypot(dx, dy); if (d < 3) return;
  const ux = dx / d, uy = dy / d, px = -uy, py = ux, r = m.reg;
  if (m.role === 'gun') { // the two wheels bite hard and always in the same two lines
    for (let k = 0; k < d; k += 2) for (const s2 of [-6, 6]) tread(m.wx + ux * k + px * s2, m.wy + uy * k + py * s2 * .6, 3.5, 1.1);
  } else if (r.kind === 'cav') { // hooves: scattered, deep pocks over a broad band
    for (let i = 0; i < 4; i++) { const o = rnd(-5, 5); tread(m.x - ux * rnd(0, d) + px * o, m.y - uy * rnd(0, d) + py * o * .6, rnd(2, 4)); }
  } else { // boots: a couple of light treads near the line of march
    for (let i = 0; i < 2; i++) { const o = rnd(-3, 3); tread(m.x - ux * rnd(0, d) + px * o, m.y - uy * rnd(0, d) + py * o * .6, rnd(1.2, 2.2)); }
  }
  m.wx = m.x; m.wy = m.y;
}
let wearT = 0, burnT = 0;
function updateDamage(dt) {
  if ((wearT += dt) > .2) { wearT = 0; for (const m of figs) { if (!m.alive || m.reg.hidden) continue; if (m.wx === undefined) { m.wx = m.x; m.wy = m.y; } else wear(m); } }
  // fires: trees burn out to charred stumps; buildings burn, then smoulder
  if ((burnT += dt) > .25) { const k = burnT; burnT = 0;
    for (const p of props) {
      if (p.kind === 'tree' && p.fire > 0) { p.fire -= k; if (Math.random() < .7) smokePuff(p.x + rnd(-4, 4), p.y - rnd(14, 24), rnd(5, 8), rnd(5, 8), rnd(6, 10), .5);
        if (p.fire <= 0) { p.fire = 0; p.t = p.set.burnt; rebake(p.x, p.y); } }
      else if (p.kind === 'house' && p.b.dmg * p.k >= 40) { const burning = p.b.fireT > 0 && p.b.dmg * p.k >= 55;
        if (Math.random() < (burning ? .8 : .3)) smokePuff(p.x + rnd(-6, 6), p.y - rnd(26, 34), rnd(6, 10), rnd(6, 10), rnd(8, 14), burning ? .6 : .35); }
    }
    for (const b of MAP.buildings) if (b.fireT > 0) b.fireT -= k;
  }
}

// contour lines like a survey map: a thin line every 3 units of height, a heavier one every 9, traced through
// the height grid (marching squares) so the ridges and hills read at a glance
const CONTOUR = { step: 3, index: 3 };
function drawContours(g, k) {
  const C = MAP.CELL, cols = MAP.cols, rows = MAP.rows, E = (c, r) => MAP.elev[r * cols + c];
  let top = 0; for (const v of MAP.elev) top = Math.max(top, v);
  g.lineCap = 'round';
  for (let lv = CONTOUR.step, n = 1; lv < top; lv += CONTOUR.step, n++) {
    const major = n % CONTOUR.index === 0;
    g.strokeStyle = major ? 'rgba(28,20,8,.8)' : 'rgba(28,20,8,.5)'; g.lineWidth = (major ? 2.6 : 1.5) * k;
    g.beginPath();
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = E(c, r), b = E(c + 1, r), d = E(c, r + 1), e = E(c + 1, r + 1);
      const pts = [], at = (x0, y0, v0, x1, y1, v1) => { const t = (lv - v0) / (v1 - v0); pts.push([(x0 + (x1 - x0) * t + .5) * C * k, (y0 + (y1 - y0) * t + .5) * C * k]); };
      if ((a < lv) !== (b < lv)) at(c, r, a, c + 1, r, b);
      if ((b < lv) !== (e < lv)) at(c + 1, r, b, c + 1, r + 1, e);
      if ((d < lv) !== (e < lv)) at(c, r + 1, d, c + 1, r + 1, e);
      if ((a < lv) !== (d < lv)) at(c, r, a, c, r + 1, d);
      for (let i = 0; i + 1 < pts.length; i += 2) { g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); }
    }
    g.stroke();
  }
}
// how much of a musket's chance still lands on this man, given where he stands and where the shot comes from
function coverMul(tgt, from) {
  const r = tgt.reg; if (r.garrison) return garr(r.garrison, 'fire');
  const g = MAP.at(tgt.x, tgt.y);
  const k = g === G.WOOD ? (r.form === 'skirm' ? TERR.wood.skirm : TERR.wood.fire) : g === G.YARD || g === G.BUILT ? TERR.yard : 1;
  return k * MAP.hedgeCover(from.x, from.y, tgt.x, tgt.y);
}
// formed men on a forest path, with light troops throwing at them from among the trees
const ambushed = (r, e, x = r.x, y = r.y) => r.form === 'skirm' && e.form !== 'skirm' && !e.garrison && MAP.isWood(x, y) && MAP.onPath(e.x, e.y);
// how the ground helps a regiment hold off a charge from a
function holdTerrain(d, a) {
  if (d.garrison) return [garr(d.garrison, 'hold'), wallsUp(d.garrison) < .5 ? `they hold the ruins of ${d.garrison.name}` : `they hold ${d.garrison.name}`];
  if (MAP.isWood(d.x, d.y)) return d.form === 'skirm' ? [TERR.wood.skirmHold, 'skirmishers among the trees'] : [TERR.wood.hold, 'they are in the wood'];
  if (MAP.hedgeCover(a.x, a.y, d.x, d.y) < 1) return [TERR.hedgeHold, 'they line a hedge'];
  return [1, null];
}
// can regiment a see regiment b? woods and the lie of the land block the view; cached for a second or so
const seen = new Map();
function canSee(a, b) {
  const k = a.id * 4096 + b.id, c = seen.get(k);
  if (c && T - c.t < 1.2) return c.v;
  const v = !concealed(b, Math.hypot(b.x - a.x, b.y - a.y)) && MAP.sight(a.x, a.y, b.x, b.y, a.kind === 'art' ? 4 : 3, b.kind === 'cav' ? 4 : 2);
  seen.set(k, { t: T, v }); return v;
}
// skirmishers in a wood can't be made out beyond TERR.wood.hide until their own smoke gives them away
const watched = r => MAP.objectives.some(o => o.gives === 'lookout' && SIDES.includes(o.holder) && o.holder !== r.side && Math.hypot(o.x - r.x, o.y - r.y) < GIVE.see);
const concealed = (r, d) => r.form === 'skirm' && MAP.isWood(r.x, r.y) && d > TERR.wood.hide && T - (r.lastFired ?? -99) > 3 && !watched(r);
// the waypoints a regiment marches by: round woods for horse and guns, by road, bridge or ford where that is quicker
const moveKind = r => r.kind === 'art' ? 'art' : r.kind === 'cav' ? 'cav' : r.form === 'column' ? 'col' : r.form === 'skirm' ? 'skirm' : 'inf';
function routeFor(r, x, y) { const p = MAP.findPath(moveKind(r), r.x, r.y, x, y) || MAP.route(r.x, r.y, x, y); return p.slice(0, -1); }
const buildingAt = w => MAP.buildings.find(b => Math.abs(w.x - b.x) < b.w / 2 + 6 && Math.abs(w.y - b.y) < b.h / 2 + 6);

// ---------------- units ----------------
// kinds: line (line infantry), skirm (light infantry), cav, art
// melee: how well they fight; armour: the share of blows and missiles that get past it (lower is better);
// tire: how fast they tire; fury: how much harder their first rush hits while they are fresh; pila: volleys carried;
// spears: how much harder they are to break standing with spears planted, against horse and against foot;
// last: the third line, which waits for the rest to give way; guard: a chief's own men, who stand round him
const TYPES = {
  ro_hast: { kind: 'line', man: 'ro_hast', off: 'ro_cent', disc: .95, melee: 1, armour: .8, tire: 1, pila: 2 },
  ro_prin: { kind: 'line', man: 'ro_prin', off: 'ro_cent', disc: .85, melee: 1.15, armour: .68, tire: 1, pila: 2 },
  ro_tri: { kind: 'line', man: 'ro_tri', off: 'ro_cent', disc: .8, melee: 1.2, armour: .62, tire: .9, spears: { horse: 1.9, foot: 1.15 }, scutum: true, last: true },
  ro_eq: { kind: 'cav', man: 'ro_eq', disc: .95, melee: 1.1, armour: .85, tire: 1.2, spd: 1.1 },
  ro_scorp: { kind: 'art', gun: 'ro_scorp', ram: 'ro_scorp_wind', lin: 'ro_scorp_load', disc: 1.1, range: 620, crew: { cycle: 11, short: 1.8, load: ['load', 6], lay: ['load', 3], fire: 'loose', loose: 'loose' } },
  ro_vel: { kind: 'skirm', man: 'ro_vel', off: 'ro_cent', disc: 1.1, melee: .6, armour: 1, tire: 1, range: 160, acc: .2 },
  ga_band: { kind: 'line', man: ['ga_green', 'ga_blue', 'ga_green', 'ga_blue', 'ga_gaes'], off: 'ga_chief', disc: 1, melee: .92, armour: .95, tire: 1.8, fury: 1.45 },
  ga_jav: { kind: 'skirm', man: 'ga_jav', off: 'ga_chief', disc: 1.1, melee: .65, armour: 1.05, tire: 1.3, range: 160, acc: .19 },
  ga_spear: { kind: 'line', man: 'ga_spear', off: 'ga_chief', disc: 1, melee: .9, armour: .95, tire: 1.6, fury: 1.2, spears: { horse: 1.7, foot: 1 } },
  ga_sold: { kind: 'line', man: 'ga_sold', off: 'ga_chief', disc: .8, melee: 1.15, armour: .7, tire: 1.4, fury: 1.4, guard: true },
  ga_horse: { kind: 'cav', man: 'ga_horse', disc: .9, melee: 1.2, armour: .8, tire: 1.6, fury: 1.5, spd: 1.05 },
  ga_gaes: { kind: 'line', man: 'ga_gaes', off: 'ga_chief', disc: .75, melee: 1.1, armour: 1.2, tire: 2, fury: 1.6 },
};
// The pilum volley, the tiredness and the relief, all in one place. Reasoning is in docs/DECISIONS.md.
const PILA = { far: 72, near: 20, hit: .17, gap: 14, pin: 14, pinned: .8, dis: 3 };   // px, chance, seconds between volleys, seconds a volley leaves shields useless, what that does
const TIRE = { melee: 1.3, charge: 1.6, rest: 1.7, walk: .5, worst: .5 };              // tiredness a second (0 to 100), and what is lost when spent
const MELEE = { rate: .0095, cost: 1.15, drain: .55, fury: 9 };                          // blows landed per man a second, morale per man lost, how long the first rush lasts
// a scorpio's bolt: its chance to strike at no distance, what is left of it at full range, what a crew that has the range adds,
// its chance to go on into the man behind, and how fast it flies. Mail and shield do not stop it.
const BOLT = { hit: .55, far: .55, ranged: .25, through: .35, speed: 620 };
const RELIEF = { reach: 330, fresh: 45, wait: 10, stun: 2.5 };
// difficulty: shooting, steadiness, reserves and how soon the French commit
const DIFFS = {
  easy: { roAcc: 1.15, gaAcc: .7, roDisc: .8, gaDisc: 1.12, res: [110, 40], cav: 150, delay: 1.8, guard: 600 },
  normal: { roAcc: 1, gaAcc: 1, roDisc: 1, gaDisc: 1, res: [70, 70], cav: 90, delay: 1, guard: 420 },
  hard: { roAcc: .95, gaAcc: 1.12, roDisc: 1.1, gaDisc: .9, res: [50, 95], cav: 60, delay: .8, guard: 300 },
};
// What the ground does. Shares of hits that still land (1 is open ground), defence in melee, and how long
// crossing an obstacle leaves a regiment in disorder. Reasoning is in docs/DECISIONS.md.
const TERR = {
  garrison: { fire: .35, ball: .35, hold: 2.0 },   // stone walls and windows: a third of the hits, twice as hard to storm
  ruin: { fire: .7, ball: 1, hold: 1.3 },          // the same garrison once the walls are rubble: some cover still, none from roundshot
  // engines shooting at a target that stays put find the range: after this many shots they hit a quarter more often
  // (BOLT.ranged). A target that moves more than 'moved' spoils it.
  range: { shots: 8, moved: 30 },
  // damage to a building's walls (100 is rubble, divided by its toughness: farms 1.2, the chateau 1.6, the church 1.8).
  // A battery of two guns fires about 14 balls a minute; ranged in, most strike, so a farm falls in about three minutes.
  wreck: { ball: [5, 9], musket: .12 },
  // trees stop balls; formed troops lose order, shoot worse and storm in badly; skirmishers in open order
  // take a third of the hits, aim better from cover, stay hidden until they fire, and are hard to shift
  wood: { fire: .6, skirm: .35, hold: 1.3, skirmHold: 1.7, own: .6, aim: 1.25, hide: 160, intoWood: .75, dis: 1.5 },
  // on a path between trees a formed unit is strung out three abreast with no room to turn: light troops throwing from
  // the trees at the side hit it a third more often
  path: { ambush: 1.35, files: 3 },
  hedge: .7, wall: .55, hedgeHold: 1.25, yard: .8,
  dis: { hedge: 3, wall: 4, town: 7, water: 2 },             // seconds of disorder after crossing
  disFire: .6, disMelee: .65,                       // disordered men shoot and fight worse
  crest: .25,                                       // guns on higher ground reach up to a quarter further
  points: 60, limit: 25 * 60,                       // objectives score every minute; the battle ends at 25 minutes
};
const G = window.MAPGEN.G;
let MAP = null, score = { ro: 0, ga: 0 }, scoreT = 0;
// the preview (preview.html, or ?demo in the address): both sides commanded by the AI, no start screen,
// the camera following the fighting and a new battle on a new field after each one ends
const DEMO = !!window.ANTIQUITY_DEMO || new URLSearchParams(location.search).has('demo');
let diff = DEMO ? 'normal' : 'easy', D = DIFFS[diff], userT = -99, dirT = 0;
const SPEED = { line: 24, column: 30, square: 6, testudo: 11, skirm: 28, cav: 48, art: 13, run: 46, gallop: 95, rout: 44 };
const MARCH = { beat: .58, bend: .85, quick: .3, slow: .95 };   // seconds between footfalls for a line in the open, how strongly pace changes that, and the limits
let pruneT = 0, regs = [], figs = [], bodies = [], fx = [], smoke = [], T = 0, over = false;
let sel = null, follow = true, group = new Set();
// room each man takes: between files (side by side) and between ranks (front to back)
const FILE = 11, RANK = 12, HFILE = 30, HRANK = 38;
// what makes light infantry worth having: they pick their targets (SKIRM.pick of shots at officers), and each type's
// range and acc in TYPES is above the line's (rifles 290 paces and 1.7 times as accurate, light companies and
// voltigeurs about 1.2 to 1.3 times at 240)
const SKIRM = { pick: .2 };
const FWD = a => ({ x: Math.cos(a), y: Math.sin(a) }), LAT = a => ({ x: -Math.sin(a), y: Math.cos(a) });

function addReg(side, type, name, n, x, y, face, opts = {}) {
  const ty = TYPES[type];
  const r = { side, type, ty, kind: ty.kind, name, short: opts.short || name, x, y, face, tx: x, ty2: y, tface: face, maxMen: n,
    form: ty.kind === 'skirm' ? 'skirm' : ty.kind === 'cav' ? 'cavline' : ty.kind === 'art' ? 'battery' : (opts.form || 'line'),
    files: opts.files || 0, morale: 100, state: 'ok', men: [], off: null, fireT: rnd(1, 3), forming: 0, hold: false,
    target: null, charge: null, melee: null, lastHit: -99, rallied: 0, ai: opts.ai || null, flag: side, reserve: !!opts.reserve,
    hidden: !!opts.hidden, id: regs.length, recoil: 0, broken: false, routT: 0, brig: opts.brig || '', garrison: null, wantG: null, dis: 0, path: [], queue: [], fat: 0, pila: ty.pila || 0, nextPila: 0, halt: 0, pin: 0, relT: -99, noCharge: 0 };
  if (ty.kind === 'art') {
    for (let g = 0; g < n; g++) {
      r.men.push(mkFig(r, ty.gun, 'gun', g)); r.men.push(mkFig(r, ty.ram, 'ram', g)); r.men.push(mkFig(r, ty.lin, 'lin', g));
    }
    r.maxMen = n * 2;
  } else {
    for (let i = 0; i < n; i++) r.men.push(mkFig(r, ty.man, 'man', i));
    if (ty.off) r.off = mkFig(r, ty.off, 'off', 0);
  }
  const sl = slots(r); r.men.forEach((m, i) => { m.x = sl[i].x + rnd(-1, 1); m.y = sl[i].y + rnd(-1, 1); });
  if (r.off) { const o = offSlot(r); r.off.x = o.x; r.off.y = o.y; }
  regs.push(r); return r;
}
function mkFig(r, key, role, gun) {
  if (Array.isArray(key)) key = key[Math.random() * key.length | 0]; // a warband is a mixed crowd
  const f = { reg: r, key, role, gun, x: r.x, y: r.y, anim: 'idle', t: rnd(0, 2000), dir: dirOf(Math.cos(r.face), Math.sin(r.face)),
    alive: true, pend: -1, kneel: false, jx: rnd(-6, 6), jy: rnd(-6, 6), busy: 0 };
  lookOf(f); figs.push(f); return f;
}
const alive = r => r._al || (r._al = r.men.filter(m => m.alive));
const strength = r => r.kind === 'art' ? alive(r).filter(m => m.role !== 'gun').length : alive(r).length;
// a point d paces back along the way the regiment has come (its trail), for single file in the streets
function trailAt(r, d) {
  let px = r.x, py = r.y;
  for (let i = (r.trail || []).length - 1; i >= 0; i--) { const q = r.trail[i], L = Math.hypot(px - q.x, py - q.y); if (L >= d) return { x: px + (q.x - px) * d / L, y: py + (q.y - py) * d / L, face: Math.atan2(py - q.y, px - q.x) }; d -= L; px = q.x; py = q.y; }
  const b = FWD(r.face); return { x: px - b.x * d, y: py - b.y * d, face: r.face };
}
// ranks deep when nobody has drawn the line by hand: Romans three, a Gallic crowd four
const DEEP = r => r.side === 'ga' ? 4 : 3;
const ringed = r => !!r.ty.guard && r.form === 'line' && !r.moving && !r.charge && !r.melee && !r.garrison && r.state === 'ok' && !(r.files > 0);
function slots(r) {
  const ms = r.kind === 'art' ? r.men : alive(r), n = ms.length, f = FWD(r.face), l = LAT(r.face), out = [];
  // horse and guns among houses follow in each other's tracks, so the file bends round corners with the street
  if (r.narrow && !r.garrison && (r.kind === 'cav' || r.kind === 'art')) {
    if (r.kind === 'cav') { for (let i = 0; i < n; i++) { const t = trailAt(r, i * 26); out.push({ x: t.x, y: t.y, face: t.face, rank: i }); } return out; }
    for (let i = 0; i < n; i++) { const g = Math.floor(i / 3), role = i % 3, t = trailAt(r, g * 72 + (role === 0 ? 0 : role === 1 ? -6 : 16)), L = LAT(t.face);
      const side = role === 0 ? 0 : role === 1 ? -12 : 12; out.push({ x: t.x + L.x * side, y: t.y + L.y * side, face: t.face + (role === 1 ? .6 : role === 2 ? -.4 : 0), rank: 0 }); }
    return out;
  }
  const at = (a, b) => ({ x: r.x + l.x * a - f.x * b, y: r.y + l.y * a - f.y * b });
  if (r.garrison) {
    const b = r.garrison, hw = b.w / 2 - 8, hh = b.h / 2 - 8, per = 4 * (hw + hh);
    for (let i = 0; i < n; i++) { let t = (i + .5) / n * per, x, y, face;
      if (t < 2 * hw) { x = -hw + t; y = -hh; face = -Math.PI / 2; } else if ((t -= 2 * hw) < 2 * hh) { x = hw; y = -hh + t; face = 0; }
      else if ((t -= 2 * hh) < 2 * hw) { x = hw - t; y = hh; face = Math.PI / 2; } else { t -= 2 * hw; x = -hw; y = hh - t; face = Math.PI; }
      out.push({ x: b.x + x, y: b.y + y, face, rank: 0 }); }
    return out;
  }
  if (ringed(r)) { // a chief's sworn men stand round him: a ring of them, and any over in a second one outside it
    const inner = Math.min(n, 10);
    for (let i = 0; i < n; i++) { const k = i < inner ? 0 : 1, m = k ? n - inner : inner, a = r.face + (k ? i - inner + .5 : i) / m * Math.PI * 2, R1 = k ? 36 : 22; out.push({ x: r.x + Math.cos(a) * R1, y: r.y + Math.sin(a) * R1 * .8, face: a, rank: 0 }); }
    return out;
  }
  if (r.form === 'line') {
    // strung out along a path, over a bridge or through a ford: three abreast until they are clear of it
    const files = r.narrow && !r.melee ? TERR.path.files : clamp(r.files || Math.ceil(n / DEEP(r)), 2, n);
    for (let i = 0; i < n; i++) { const rank = Math.floor(i / files), file = i % files, inRank = Math.min(files, n - rank * files);
      out.push({ ...at((file - (inRank - 1) / 2) * FILE, rank * RANK), face: r.face, rank }); }
  } else if (r.form === 'testudo') { // shoulder to shoulder, shields to the front and overhead
    const files = 5;
    for (let i = 0; i < n; i++) { const rank = Math.floor(i / files), file = i % files, inRank = Math.min(files, n - rank * files);
      out.push({ ...at((file - (inRank - 1) / 2) * 8.5, rank * 9), face: r.face, rank }); }
  } else if (r.form === 'column') {
    const files = r.narrow ? 3 : 6;
    for (let i = 0; i < n; i++) { const rank = Math.floor(i / files), file = i % files, inRank = Math.min(files, n - rank * files);
      out.push({ ...at((file - (inRank - 1) / 2) * FILE, rank * (RANK - 1)), face: r.face, rank }); }
  } else if (r.form === 'square') {
    const side = Math.max(2, Math.ceil(n / 4)), half = side * FILE / 2 + 4;
    for (let i = 0; i < n; i++) { const s = i % 4, k = Math.floor(i / 4), off = (k - (side - 1) / 2) * FILE;
      const ang = r.face + s * Math.PI / 2, F = FWD(ang), L2 = LAT(ang);
      out.push({ x: r.x + F.x * half + L2.x * off, y: r.y + F.y * half + L2.y * off, face: ang, rank: 0, kneel: true }); }
  } else if (r.form === 'skirm') {
    const sp = r.files ? r.files : 26;
    for (let i = 0; i < n; i++) { const m = ms[i];
      out.push({ ...at((i - (n - 1) / 2) * sp + m.jx, (i % 2) * 14 + m.jy), face: r.face, rank: 0 }); }
  } else if (r.form === 'cavline' || r.form === 'cavcol') {
    const files = r.narrow ? 1 : r.form === 'cavcol' ? 2 : clamp(r.files || Math.ceil(n / 2), 1, n);
    for (let i = 0; i < n; i++) { const rank = Math.floor(i / files), file = i % files, inRank = Math.min(files, n - rank * files);
      out.push({ ...at((file - (inRank - 1) / 2) * HFILE, rank * HRANK), face: r.face, rank }); }
  } else if (r.form === 'battery') {
    const guns = n / 3;
    for (let i = 0; i < n; i++) { const g = Math.floor(i / 3), role = i % 3, gx = r.narrow ? 0 : (g - (guns - 1) / 2) * 64, gz = r.narrow ? g * 72 : 0; // in a street the guns go one behind another
      out.push(role === 0 ? { ...at(gx, gz), face: r.face } : role === 1 ? { ...at(gx - 14, gz - 6), face: r.face + 0.6 } : { ...at(gx + 15, gz + 14), face: r.face - 0.4 }); }
  }
  return out;
}
function offSlot(r) {
  const f = FWD(r.face), l = LAT(r.face), n = alive(r).length;
  if (r.form === 'square' || r.garrison || ringed(r)) return { x: r.x, y: r.y };
  if (r.ty.guard) return { x: r.x + f.x * 14, y: r.y + f.y * 14 };   // on the move or in a fight he leads from the front
  if (r.form === 'line') { const files = clamp(r.files || Math.ceil(n / DEEP(r)), 2, n); return { x: r.x + l.x * (files * FILE / 2 + 8), y: r.y + l.y * (files * FILE / 2 + 8) }; }
  if (r.form === 'skirm') return { x: r.x - f.x * 22, y: r.y - f.y * 22 };
  return { x: r.x + l.x * 32 - f.x * 4, y: r.y + l.y * 32 - f.y * 4 };
}
const regRadius = r => r.garrison ? r.garrison.r : r.form === 'line' ? Math.max(20, clamp(r.files || alive(r).length / DEEP(r), 2, 40) * FILE / 2) : r.form === 'skirm' ? alive(r).length * 11 : r.kind === 'cav' ? 70 : r.kind === 'art' ? 60 : 30;

// ---------------- orders ----------------
// Rally (Y), as in Over the Top: 1815. Out of contact the unit halts and dresses its ranks: morale climbs fast but it
// cannot move or throw. In the thick of it (a melee, hit lately, the enemy close) the officer steadies them where they
// stand: a jolt now and a little more for a few seconds while they keep fighting; weaker, and it needs him alive.
const MORALE = { rally: { len: 8, gain: 5, cool: 30, clear: 150 }, cry: { now: 30, floor: 75, gain: 3, len: 8, guard: .5 } };   // in the fight: +30 and to at least 75, 3 a second for 8 s, losses halved meanwhile
const inBattle = r => !!r.melee || T - r.lastHit < 4 || !!nearestEnemyReg(r, MORALE.rally.clear);
function rallyWhy(r) {
  if (r.state === 'rout') return 'They are running: get them clear and they rally on their own';
  if (r.rallyCool > T) return `They rallied lately: again in ${Math.ceil(r.rallyCool - T)} seconds`;
  if (inBattle(r) && !(r.off && r.off.alive)) return 'No officer left to rally them in the fight: pull them back first';
  return null;
}
function rallyNow(r, solo) {
  const why = rallyWhy(r); if (why) { if (solo) toast(r, `${r.short}: ${why}`, true); return false; }
  r.rallyCool = T + MORALE.rally.cool;
  if (inBattle(r)) { const C = MORALE.cry; r.morale = Math.min(100, Math.max(r.morale + C.now, C.floor)); r.cryT = T + C.len; SND.cheer(r.x, r.y); toast(r, `${r.short}: the officer rallies them where they stand`); return true; }
  r.mode = null; r.target = null; r.tx = r.x; r.ty2 = r.y; r.charge = null; r.path = []; r.wantG = null; r.queue = []; r.moving = false;
  r.rallyT = T + MORALE.rally.len; toast(r, `${r.short} halt and dress their ranks`); return true;
}
function order(r, o) {
  if (!r || r.state === 'rout' || r.state === 'gone' || r.side !== 'ro' && o.player) return;
  if ('player' in o) r.rallyT = 0;   // an order of yours ends a rally (the AI leaves a rallying unit alone)
  if ('player' in o && r.auto) setAuto(r, false, true);   // an order of yours takes the unit back from the AI
  if ((o.type === 'charge' || o.type === 'attack') && T < r.noCharge) return;
  r.charge = null; r.target = null; r.mode = null; if (!o.keep) r.queue = []; if (r.melee) return;
  // horse and guns sent onto houses stop in the nearest street or open ground instead
  if ((o.type === 'move' || o.type === 'form') && (r.kind === 'cav' || r.kind === 'art') && MAP.isBuilt(o.x, o.y)) { const q = MAP.nearestOpen(o.x, o.y); if (q) { o = { ...o, x: q.x, y: q.y }; if (o.player) toast(r, `${r.short}: ${r.kind === 'cav' ? 'horse' : 'engines'} keep to the streets`); } }
  if (o.type === 'move' || o.type === 'form' || o.type === 'garrison') { leaveGarrison(r); r.wantG = null; r.path = routeFor(r, o.x ?? o.b.x, o.y ?? o.b.y); }
  if (o.type === 'garrison') { r.wantG = o.b; r.tx = o.b.x; r.ty2 = o.b.y; if (r.kind === 'line' && r.form === 'square') setForm(r, 'column'); }
  if ((o.type === 'attack' || o.type === 'charge') && r.kind === 'cav' && o.target) {
    const t = o.target, why = t.garrison ? `horse cannot charge a garrison in ${t.garrison.name}` : MAP.isWood(t.x, t.y) ? 'horse cannot charge into a wood' : MAP.isBuilt(t.x, t.y) ? 'horse cannot charge in among the houses' : null;
    if (why) { if (r.side === 'ro') toast(r, `${r.short}: ${why}`, true); return; }
  }
  if ((o.type === 'move' || o.type === 'form') && (r.kind === 'cav' || r.kind === 'art') && MAP.isWood(o.x, o.y)) { if (o.player) toast(r, `${r.short}: ${r.kind === 'cav' ? 'horse' : 'engines'} cannot go into the wood`, true); r.path = []; return; }
  if (o.type === 'move') { r.tx = o.x; r.ty2 = o.y; if (o.face !== null && o.face !== undefined) r.tface = o.face; else if (Math.hypot(o.x - r.x, o.y - r.y) > 30) r.tface = Math.atan2(o.y - r.y, o.x - r.x); }
  if (o.type === 'form') { r.tx = o.x; r.ty2 = o.y; r.tface = o.face; if (o.files) r.files = o.files; if (r.kind === 'line' && r.form !== 'line') setForm(r, 'line'); }
  if (o.type === 'attack') { r.target = o.target; if (r.kind === 'cav') { r.charge = o.target; } }
  if (o.type === 'charge' || (o.type === 'attack' && r.kind === 'cav')) { r.charge = o.target; if (r.side === 'ro') SND.cornu(r.x, r.y); else SND.carnyx(r.x, r.y); SND.charge(r.x, r.y, r.kind === 'cav' ? 4 : 7); }
  if (o.player) SND.ack(r.side === 'ro', r.x, r.y);
}
// ---------------- fire at, and attack ----------------
const ENGAGE = { stand: .88, rush: 150 };   // share of its range a unit closes to before it throws, px from which an attack breaks into a run
const canShoot = r => r.kind === 'skirm' ? !!r.ty.range : r.kind === 'art' || (r.kind === 'line' && !!r.ty.pila);
const canEngage = (r, k) => k === 'fire' ? canShoot(r) : r.kind !== 'art';
// give one unit a chosen enemy: 'fire' comes into range and stays there, 'attack' closes and fights
function engage(r, k, t, player) {
  if (!canEngage(r, k) || r.state !== 'ok' || r.melee) return false;
  if (r.kind === 'cav') { order(r, { type: 'attack', target: t, player }); return !!r.charge; }
  if (r.auto) setAuto(r, false, true);
  if (k === 'attack') leaveGarrison(r);
  if (r.kind === 'line' && !r.garrison && (r.form === 'square' || r.form === 'testudo' || (k === 'fire' && r.form === 'column'))) setForm(r, 'line');
  r.charge = null; r.queue = []; r.wantG = null; r.hold = false; r.path = []; r.tx = r.x; r.ty2 = r.y; r.target = t; r.mode = { k, t };
  if (player) SND.ack(true, r.x, r.y); return true;
}
// each moment: keep a unit with such an order in reach of its enemy, and send an attack home
function pursue(r, dt) {
  if (!r.mode) return; const t = r.mode.t;
  if (r.melee || r.charge || r.target !== t) { r.mode = null; return; }
  if (t.state !== 'ok' || !strength(t)) { r.mode = null; r.target = null; r.tx = r.x; r.ty2 = r.y; r.path = []; return; }
  if (r.mode.k === 'fire' && r.kind === 'line' && r.pila <= 0) { r.mode = null; r.target = null; r.tx = r.x; r.ty2 = r.y; r.path = []; return; }
  if (r.kind === 'art' || r.garrison || (r.forming && r.form === 'square')) return;
  const d = Math.hypot(t.x - r.x, t.y - r.y), a = Math.atan2(t.y - r.y, t.x - r.x);
  // foot with pila must get within a throw, man to man; velites stand off at javelin range
  const gapTo = () => { let g = 1e9; const es = alive(t); for (const m of alive(r)) for (const o of es) g = Math.min(g, Math.hypot(o.x - m.x, o.y - m.y)); return g; };
  const close = r.kind === 'skirm' ? d <= r.ty.range * ENGAGE.stand : r.mode.k === 'fire' ? d < 260 && gapTo() <= PILA.far * ENGAGE.stand : d <= ENGAGE.rush;
  if (close) { if (r.mode.go) { r.mode.go = null; r.tx = r.x; r.ty2 = r.y; r.path = []; } r.tface = a; }
  else if (!t.hidden && (!r.mode.go || Math.hypot(t.x - r.mode.go.x, t.y - r.mode.go.y) > 40)) { r.mode.go = { x: t.x, y: t.y }; r.tx = t.x; r.ty2 = t.y; r.path = routeFor(r, t.x, t.y); r.tface = a; }
  // attack: walk up, then go in at a run from close by (the pila fly on the way in)
  if (r.mode.k === 'attack' && r.kind === 'line' && close && T >= (r.noCharge || 0)) order(r, { type: 'charge', target: t });
}
// the nearest enemy in sight; horse look past anyone they could not ride at (behind walls, in a wood, among houses)
function nearestFoe(r) {
  let best = null, bd = 1e9; for (const e of regs) { if (e.side === r.side || e.state !== 'ok' || e.hidden || !strength(e)) continue;
    if (r.kind === 'cav' && (e.garrison || MAP.isWood(e.x, e.y) || MAP.isBuilt(e.x, e.y))) continue; const d = Math.hypot(e.x - r.x, e.y - r.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
// the two buttons: the first press asks for an enemy, a second press takes the nearest
function aimOrder(k) {
  const ms = mine().filter(r => canEngage(r, k)); if (!ms.length) { aim = null; toast(sel, orderNow(k, sel).text, true); return; }
  if (aim !== k) { aim = k; toast(sel, `Click the enemy to ${k === 'fire' ? 'throw at' : 'attack'}, or press again for the nearest`); return; }
  aim = null; let n = 0; for (const r of ms) { const t = nearestFoe(r); if (t && engage(r, k, t, r === sel)) n++; }
  if (!n) toast(sel, 'No enemy in sight, or they are busy fighting', true);
}
function aimAt(t) {
  const k = aim; aim = null; const ms = mine(), did = ms.filter(r => engage(r, k, t, r === sel));
  if (!did.length) toast(sel, ms.some(r => r.melee) ? 'They are already in a fight: break off first' : orderNow(k, sel).text, true);
  else { const g = did.find(r => r.kind === 'art'); toast(sel, `${did.length > 1 ? did.length + ' units' : did[0].short}: ${k === 'fire' ? 'throwing at' : 'attacking'} ${t.short}${g && Math.hypot(g.x - t.x, g.y - t.y) > g.ty.range * 1.2 ? ' (out of the engine\'s reach for now)' : ''}`); }
  buildCards();
}
function leaveGarrison(r) { if (r.garrison) { r.garrison.holder = null; r.garrison = null; r.files = 0; } }
function enterGarrison(r, b) {
  if (b.holder && b.holder !== r) return false;
  b.holder = r; r.garrison = b; r.wantG = null; r.x = r.tx = b.x; r.y = r.ty2 = b.y; r.form = r.kind === 'skirm' ? 'skirm' : 'line'; r.forming = 0; r.path = [];
  toast(r, r.side === 'ro' ? `${r.short} garrison ${b.name}` : `The Gauls occupy ${b.name}`, true); return true;
}
function setForm(r, form) {
  if (r.form === form || r.state === 'rout') return;
  if (r.garrison) { if (r.side === 'ro') toast(r, `${r.short} are holding ${r.garrison.name}: give them a move order to leave`); return; }
  if (form === 'square' && MAP.isWood(r.x, r.y)) { if (r.side === 'ro') toast(r, 'No room to form an orbis among the trees', true); return; }
  if (r.kind === 'cav') { r.form = form === 'column' ? 'cavcol' : 'cavline'; return; }
  if (r.kind === 'art') return;
  if (form === 'skirm' && r.kind !== 'skirm') return;
  if (form === 'testudo' && !r.ty.pila && !r.ty.scutum) return;
  r.form = form; r.forming = form === 'square' ? 3.2 : form === 'testudo' ? 2.6 : 2.0; if (form === 'square') SND.tuba(r.x, r.y);
  if (form === 'square') { r.tx = r.x; r.ty2 = r.y; }
}

// ---------------- combat ----------------
function nearestEnemyReg(r, range, arc) {
  let best = null, bd = range;
  for (const e of regs) {
    if (e.side === r.side || e.state === 'gone' || e.hidden || strength(e) === 0) continue;
    const d = Math.hypot(e.x - r.x, e.y - r.y) - regRadius(e) * .5;
    if (d > bd) continue;
    if (arc && !canSee(r, e)) continue;
    if (arc && r.form !== 'square' && r.form !== 'skirm' && !r.garrison) { let da = Math.atan2(e.y - r.y, e.x - r.x) - r.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > arc) continue; }
    bd = d; best = e;
  }
  return best;
}
function kill(m, how, from) {
  if (!m.alive) return; m.alive = false; const r = m.reg; r._al = null;
  const ang = from ? Math.atan2(m.y - from.y, m.x - from.x) : rnd(0, 6.28);
  if (m.role !== 'gun') { gore(m.x, m.y, how === 'ball' ? 4 : how === 'melee' ? 2.5 : r.kind === 'cav' ? 3 : 1.7, ang); if (Math.random() < .45) SND.cry(m.x, m.y); }
  m.anim = m.role === 'gun' ? 'death' : (META[m.key].anims['death-fall'] ? 'death-fall' : 'death'); m.t = 0; m.deadT = 0;
  bodies.push(m);
  if (m.role === 'off') { r.off = null; hurt(r, 14); toast(r, r.side === 'ro' ? `${r.short}: the centurion is down` : `${r.short}: the chieftain is down`); return; }
  hurt(r, 100 / Math.max(r.maxMen, 10) * (how === 'melee' ? MELEE.cost : 1));
  r.lastHit = T;
  if (r.kind === 'art' && strength(r) === 0) { for (const g of r.men) if (g.alive && g.role === 'gun') g.silent = true; }
}
function hurt(r, amt) { r.morale = Math.max(0, r.morale - amt * r.ty.disc * (r.side === 'ro' ? D.roDisc : D.gaDisc) * (r.cryT > T ? MORALE.cry.guard : 1)); }
// A pilum or a javelin leaves the hand: its chance is settled here, but it only strikes when it lands.
function castAt(m, e, acc, kind) {
  const r = m.reg, pool = alive(e).concat(e.off && e.off.alive ? [e.off] : []);
  if (!pool.length) return;
  let tgt = pool[0], bd = 1e9; for (let k = 0; k < 3; k++) { const c = pool[Math.random() * pool.length | 0]; const d = dist(c, m); if (d < bd) { bd = d; tgt = c; } }
  if (r.form === 'skirm' && Math.random() < SKIRM.pick && e.off && e.off.alive) tgt = e.off;
  const range = kind === 'pilum' ? 160 : r.ty.range, d = dist(m, tgt);
  let p = acc * (r.side === 'ro' ? D.roAcc : D.gaAcc) * (1 - .55 * clamp(d / range, 0, 1));
  p *= (FIRE_AT[formOf(e)] || 1) * (e.ty.armour || 1) * coverMul(tgt, m); if (r.morale < 35) p *= .7; if (r.dis > 0) p *= TERR.disFire;
  if (MAP.isWood(m.x, m.y) && !r.garrison) p *= r.form === 'skirm' ? TERR.wood.aim : TERR.wood.own;
  if (ambushed(r, e, m.x, m.y)) p *= TERR.path.ambush;
  const hit = Math.random() < p, off = hit ? 0 : 9, x1 = tgt.x + rnd(-off, off), y1 = tgt.y + rnd(-off, off);
  darts.push({ x0: m.x, y0: m.y, x1, y1, h0: 30 * US, t: 0, dur: Math.max(.22, d / 260), arc: 6 + d * .12, kind, tgt, e, from: { x: m.x, y: m.y }, hit });
  SND.whirr(m.x, m.y); r.lastFired = T;
}
let darts = [];
function updateDarts(dt) {
  for (const q of darts) { q.t += dt; if (q.t < q.dur) continue; q.done = true; q.e.underFire = T;
    if (q.kind === 'pilum') { q.e.pin = T + PILA.pin; q.e.dis = Math.max(q.e.dis, PILA.dis); }
    SND.stick(q.x1, q.y1);
    if (q.hit && q.tgt.alive) { kill(q.tgt, 'shot', q.from); if (q.kind === 'bolt') { hurt(q.e, 1.5); boltThrough(q); } continue; }
    // the misses stay where they fell, standing in the turf
    const a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), L = q.kind === 'pilum' ? 17 : 11; bctx.lineCap = 'butt';
    bctx.strokeStyle = 'rgba(16,12,6,.4)'; bctx.lineWidth = 1.2; bctx.beginPath(); bctx.moveTo(q.x1, q.y1); bctx.lineTo(q.x1 + 9, q.y1 + 3); bctx.stroke();
    bctx.strokeStyle = '#8d6c42'; bctx.lineWidth = 1.3; bctx.beginPath(); bctx.moveTo(q.x1, q.y1); bctx.lineTo(q.x1 - Math.cos(a) * L * .6, q.y1 - L * .8 - Math.sin(a) * L * .3); bctx.stroke(); }
  darts = darts.filter(q => !q.done);
}
function drawDarts(ctx, z) {
  ctx.lineCap = 'butt';
  for (const q of darts) { const at = t => { const k = clamp(t, 0, 1); return w2s(q.x0 + (q.x1 - q.x0) * k, q.y0 + (q.y1 - q.y0) * k - q.h0 * (1 - k * .6) - Math.sin(k * Math.PI) * q.arc); };
    const k = q.t / q.dur, a = at(k), b = at(k + .04), d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, L = (q.kind === 'pilum' ? 15 : 11) * z;
    ctx.strokeStyle = '#8d6c42'; ctx.lineWidth = Math.max(1, 1.1 * z); ctx.beginPath(); ctx.moveTo(a.x - ux * L, a.y - uy * L); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.strokeStyle = '#c3c8cc'; ctx.lineWidth = Math.max(1, .8 * z); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + ux * L * .55, a.y + uy * L * .55); ctx.stroke(); }
}
// A line with pila left throws them all together when the enemy is close, charging or being charged.
function pilaCheck(r, dt) {
  r.halt = Math.max(0, r.halt - dt);
  if (!r.ty.pila || r.pila <= 0 || r.melee || r.hold || r.garrison || r.form === 'testudo' || r.state === 'rout' || T < r.nextPila) return;
  const aimed = r.mode ? r.mode.t : null, e = r.charge || aimed || nearestEnemyReg(r, 210, 1.1); if (!e || Math.hypot(e.x - r.x, e.y - r.y) > 240 || (e.kind === 'skirm' && !r.charge && !aimed) || e.melee || e.state === 'rout') return;
  let gap = 1e9; const es = alive(e); for (const m of alive(r)) for (const o of es) { const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < gap) gap = d; }
  if (gap > PILA.far || gap < PILA.near) return;
  r.pila--; r.nextPila = T + PILA.gap; r.halt = .7; STATS.volleys++;
  toast(r, `${r.short} throw their pila${r.pila ? '' : ', and draw swords'}`);
  for (const m of alive(r)) { if (m.busy > 0 || m.joining) continue; m.dir = dirOf(e.x - m.x, e.y - m.y); m.anim = 'throw'; m.t = 0; const w = rnd(0, .16); m.t = -w * 1000; m.busy = animLen(m.key, 'throw') / 1000 + w; m.shot = { t: .4 + w, e, acc: PILA.hit, kind: 'pilum' }; }
}
// "Relieve the line": the nearest fresh unit behind comes up through the ranks and the tired one falls back to its place
// "It has come to the triarii": true once half the hastati and principes are broken, spent or shaken
function lastLine() {
  const f = regs.filter(q => q.side === 'ro' && (q.type === 'ro_hast' || q.type === 'ro_prin')); if (!f.length) return true;
  return f.filter(q => q.state !== 'ok' || strength(q) < q.maxMen * .5 || q.morale < 45).length >= f.length / 2;
}
function relieverFor(r) {
  return regs.filter(o => o !== r && o.side === r.side && o.kind === 'line' && o.state === 'ok' && !o.melee && !o.charge && !o.hidden && !o.garrison && o.fat < RELIEF.fresh && o.morale > 50 && Math.hypot(o.x - r.x, o.y - r.y) < RELIEF.reach && T - o.relT > RELIEF.wait)
    .sort((a, b) => !!a.ty.last - !!b.ty.last || Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0];   // the triarii only when there is nobody else
}
function relieve(r, byAI = false) {
  if (r.kind !== 'line' || r.state !== 'ok' || r.garrison) return false; const b = relieverFor(r); if (!b || (byAI && b.ty.last && !lastLine())) return false;
  const e = r.melee, bx = b.x, by = b.y, bf = b.tface, form = r.form, files = r.files;
  // everyone who was fighting the tired unit loses his man for a moment, not only the one it was facing
  if (e) { r.melee = r.mEff = r.mu = null; for (const q of regs) if (q === e || q.melee === r) { if (q.melee === r) { q.melee = q.mEff = q.mu = null; q.tx = q.x; q.ty2 = q.y; } q.noCharge = T + RELIEF.stun; q.charge = null; } }
  r.mode = null; r.target = null; r.charge = null; r.relT = b.relT = T; r.path = []; r.tx = bx; r.ty2 = by; r.tface = bf; r.falling = T + 6;
  b.form = form === 'square' || form === 'testudo' ? 'line' : form; b.files = files; b.nextPila = 0; b.path = [];
  if (e) order(b, { type: 'charge', target: e }); else { b.tx = r.x; b.ty2 = r.y; b.tface = r.face; }
  STATS.reliefs++; toast(r, `${b.short} relieve ${r.short}`, true); return true;
}
// how hard a unit is hitting right now: its matchup, less its tiredness, less shields dragged down by pila
function effNow(r) { return (r.mEff ?? 1) * (1 - TIRE.worst * r.fat / 100) * (T < r.pin ? PILA.pinned : 1) / (r.mFury && T - (r.mStart || 0) > MELEE.fury ? r.mFury : 1); }
function smokePuff(x, y, r, vr, life, a) { if (smoke.length > 1100) smoke.shift(); smoke.push({ x, y, r, vr, life, a, t: 0 }); }
// A scorpio looses one bolt at one man, a fifth of the time the officer. k: how well the crew has the range (0 to 1).
function loose(gun, e, k = 0) {
  const r = gun.reg, pool = alive(e).filter(m => m.role !== 'gun'); if (!pool.length) return;
  let tgt = pool[Math.random() * pool.length | 0]; if (e.off && e.off.alive && Math.random() < SKIRM.pick) tgt = e.off;
  const d = dist(gun, tgt); let p = BOLT.hit * (1 - (1 - BOLT.far) * clamp(d / r.ty.range, 0, 1)) * (1 + BOLT.ranged * k) * (r.side === 'ro' ? D.roAcc : D.gaAcc) * coverMul(tgt, gun);
  if (e.form === 'skirm') p *= .6;
  const hit = Math.random() < p, off = hit ? 0 : 12, x1 = tgt.x + rnd(-off, off), y1 = tgt.y + rnd(-off, off);
  darts.push({ x0: gun.x, y0: gun.y, x1, y1, h0: 20 * US, t: 0, dur: Math.max(.15, d / BOLT.speed), arc: d * .03, kind: 'bolt', tgt, e, from: { x: gun.x, y: gun.y }, hit });
  SND.scorpio(gun.x, gun.y); r.lastFired = T;
}
// a bolt that has killed its man may go on into the one behind him
function boltThrough(q) {
  if (Math.random() > BOLT.through) return; const a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), ux = Math.cos(a), uy = Math.sin(a);
  const next = alive(q.e).filter(m => m.role !== 'gun').map(m => ({ m, s: (m.x - q.x1) * ux + (m.y - q.y1) * uy, w: Math.abs((m.x - q.x1) * uy - (m.y - q.y1) * ux) })).filter(o => o.s > 2 && o.s < 34 && o.w < 8).sort((p, o) => p.s - o.s)[0];
  if (next) kill(next.m, 'shot', q.from);
}
// ---------------- the simulation ----------------
function updateReg(r, dt) {
  if (r.state === 'gone') return;
  const ms = alive(r), n = strength(r);
  if (n === 0 && r.state !== 'gone') { r.state = 'gone'; leaveGarrison(r); return; }
  if (r.hidden) return;
  r.forming = Math.max(0, r.forming - dt);
  // at a spring their own side holds, men who are standing easy recover much faster
  const atRest = !r.melee && !r.moving && MAP.objectives.some(o => o.gives === 'spring' && o.holder === r.side && Math.hypot(o.x - r.x, o.y - r.y) < o.r) ? GIVE.rest : 1;
  // tiredness: fighting and running wear men out, standing still brings them back
  const tr0 = r.ty.tire || 1;
  r.fat = clamp(r.fat + dt * (r.melee ? TIRE.melee * tr0 : r.charge || r.state === 'rout' ? TIRE.charge * tr0 : r.moving ? -TIRE.walk : -TIRE.rest * atRest), 0, 100);
  pilaCheck(r, dt);
  if (r.ty.spears) r.brace = planted(r) && !r.melee && threatened(r);
  // morale
  if (r.state !== 'rout') {
    if (T - r.lastHit > 5) r.morale = Math.min(100, r.morale + (r.off && r.off.alive ? 1.4 : .6) * Math.max(atRest, holds(r.side, 'shrine') ? GIVE.heart : 1) * dt);
    if (r.rallyT > T && (r.melee || nearestEnemyReg(r, MORALE.rally.clear * .8))) r.rallyT = 0;   // the enemy has come on: the rally is over
    if (r.rallyT > T) r.morale = Math.min(100, r.morale + MORALE.rally.gain * dt);   // halted, dressing its ranks
    if (r.cryT > T) r.morale = Math.min(100, r.morale + MORALE.cry.gain * dt);       // rallied in the fight
    if (n < r.maxMen * .35 && r.kind !== 'art' && !r.joining) r.morale = Math.min(r.morale, 20);
    if (r.morale <= 28) rout(r);
  } else {
    r.routT += dt;
    const chased = nearestEnemyReg(r, 220);
    r.morale = Math.min(100, r.morale + (chased ? .8 : 6) * dt);
    if (r.routT < 8 && Math.random() < dt * 1.6) { const m = alive(r)[Math.random() * alive(r).length | 0]; if (m) SND.flee(m.x, m.y, r.side === 'ro'); }
    // a regiment that has broken too often leaves the field once it reaches the rear
    if (r.rallied >= 3 && r.routT > 20 && Math.abs(r.y - (r.side === 'ro' ? WH - 60 : 60)) < 40) { r.state = 'gone'; for (const m of ms) if (m.role !== 'gun') m.alive = false; if (r.off) r.off.alive = false; r._al = null; toast(r, `${r.short} have left the field`, r.side === 'ro'); }
    const need = r.off && r.off.alive ? 50 : 62;
    if (r.morale > need && !chased && r.routT > 4 && r.rallied < 3) rally(r);
  }
  // centre movement, slowed or quickened by the ground underfoot
  let speed = r.state === 'rout' ? SPEED.rout : r.kind === 'cav' ? SPEED.cav * (r.ty.spd || 1) : r.kind === 'art' ? SPEED.art : SPEED[r.form] || 22;
  const mk2 = moveKind(r);
  const ground = MAP.at(r.x, r.y), hedge = MAP.hedgeAt(r.x, r.y);
  let tmul = MAP.moveMul(mk2, r.x, r.y); if (hedge) tmul *= hedge === 3 ? .2 : r.kind === 'art' ? .4 : r.kind === 'cav' ? .5 : .7;
  // crossing a hedge, a wall or the water throws the ranks into disorder for a few seconds
  if (hedge && !r.onHedge && r.moving) r.dis = Math.max(r.dis, hedge === 3 ? TERR.dis.town : hedge === 2 ? TERR.dis.wall : TERR.dis.hedge);
  if ((ground === G.WATER || ground === G.FORD || ground === G.BROOK) && r.moving) r.dis = Math.max(r.dis, TERR.dis.water);
  // formed ranks cannot be kept among trees: while they push through they are never in order
  if (ground === G.WOOD && r.moving && r.kind === 'line') r.dis = Math.max(r.dis, TERR.wood.dis);
  r.onHedge = hedge; r.dis = Math.max(0, r.dis - dt);
  if (r.state === 'rout') {
    // run for the rear, but stay on the field so they can be rallied
    const dy = r.side === 'ro' ? 1 : -1, rear = r.side === 'ro' ? WH - 60 : 60;
    r.tx = r.x; r.ty2 = Math.abs(r.y - rear) < 30 ? r.y : rear; r.tface = Math.atan2(dy, 0);
  }
  // charges
  if (r.charge && r.state !== 'rout') {
    const e = r.charge;
    if (e.state === 'gone' || strength(e) === 0 || e.hidden) { r.charge = null; }
    else if (r.kind === 'cav' && (e.garrison || ((MAP.isWood(e.x, e.y) || MAP.isBuilt(e.x, e.y)) && Math.hypot(e.x - r.x, e.y - r.y) < 120))) { r.charge = null; r.tx = r.x; r.ty2 = r.y; r.path = []; if (r.side === 'ro') toast(r, `${r.short} pull up: horse cannot charge ${e.garrison ? 'a garrison' : MAP.isWood(e.x, e.y) ? 'into a wood' : 'in among the houses'}`, true); }
    else {
      r.tx = e.x; r.ty2 = e.y; r.tface = Math.atan2(e.y - r.y, e.x - r.x);
      // a second unit joining the same fight goes for the open flank rather than piling in behind its friends
      if (r.kind === 'line' && regs.some(o => o !== r && o.side === r.side && o.melee === e)) { const l = LAT(e.face), sd = Math.sign((r.x - e.x) * l.x + (r.y - e.y) * l.y) || 1, w = regRadius(e) + 26; r.tx += l.x * sd * w; r.ty2 += l.y * sd * w; if (Math.hypot(r.tx - r.x, r.ty2 - r.y) < 34) { r.tx = e.x; r.ty2 = e.y; } }
      // horse can't gallop through houses or trees: if they stand in the way, ride round by the streets (path renewed as the target moves)
      // foot do the same for deep water and thick trees, unless the enemy is in the trees himself
      r.round = r.kind === 'cav' ? !MAP.clearRun(r.x, r.y, e.x, e.y) : MAP.wet(r.x, r.y, e.x, e.y) || (r.form !== 'skirm' && !MAP.isWood(e.x, e.y) && MAP.woodRun(r.x, r.y, e.x, e.y) > 50);
      if (r.round) { if (!r.path.length || T - (r.chaseT || -9) > 1.5) { r.chaseT = T; r.path = (MAP.findPath(moveKind(r), r.x, r.y, e.x, e.y) || []).slice(0, -1); } }
      else r.path = [];
      speed = r.kind === 'cav' ? SPEED.gallop * (r.ty.spd || 1) : SPEED.run;
      if (r.kind === 'line' && r.form === 'square') setForm(r, 'column');
      // contact when any man is close to any enemy (horse ride so far apart that two squadrons could pass between each
      // other's files, so they meet from a little further off)
      const reachX = r.kind === 'cav' && e.kind === 'cav' ? 22 : 14, reachY = r.kind === 'cav' && e.kind === 'cav' ? 20 : 12;
      let contact = false; for (const m of ms) { for (const o of alive(e)) if (Math.abs(o.x - m.x) < reachX && Math.abs(o.y - m.y) < reachY) { contact = true; break; } if (contact) break; }
      if (contact) impact(r, e);
    }
  }
  if (r.melee) {
    const e = r.melee;
    if (e.state === 'rout' || e.state === 'gone' || strength(e) === 0 || Math.hypot(e.x - r.x, e.y - r.y) > 240) { r.melee = null; r.mEff = null; r.mu = null; r.charge = null; r.tx = r.x; r.ty2 = r.y; }
    else { speed = 0;
      const eff = effNow(r), mom = r.mAttacker && T - (r.mStart || 0) < 4 ? 1.25 : 1;
      if (Math.random() < MELEE.rate * strength(r) * eff * mom * (e.ty.armour || 1) * dt) { const pool = alive(e).filter(m => m.role !== 'gun'); const vic = pool[Math.random() * pool.length | 0]; if (vic) kill(vic, 'melee', r); }
      // morale drains by how the fight is going: their weight of blows against ours
      const ratio = (e.melee === r ? effNow(e) : 1) * strength(e) / Math.max(.1, eff * strength(r));
      hurt(r, clamp(MELEE.drain * ratio, .2, 2) * dt); if (Math.random() < dt * 4) SND.clash(r.x, r.y); if (Math.random() < dt * 2.5) SND.melee(r.x, r.y); }
  }
  if (r.recoil > 0) { r.recoil -= dt; speed = SPEED.cav; }
  // passing through a friendly unit: its ranks open to let them by, but it slows them down
  if (r.moving && !r.charge && r.state !== 'rout' && regs.some(o => o !== r && o.side === r.side && o.state !== 'gone' && !o.hidden && !o.garrison && Math.hypot(o.x - r.x, o.y - r.y) < (regRadius(o) + regRadius(r)) * .45)) speed *= CONTACT.friend;
  speed *= tmul;
  if (r.garrison || r.halt > 0) speed = 0;
  r.spd = speed;
  // march by way of a bridge or ford when the stream is in the way
  let gx = r.tx, gy = r.ty2, wantFace = r.tface;
  if (r.path.length && (!r.charge || r.round) && !r.melee && r.state !== 'rout') { const w = r.path[0]; if (Math.hypot(w.x - r.x, w.y - r.y) < 16) r.path.shift(); else { gx = w.x; gy = w.y; wantFace = Math.atan2(gy - r.y, gx - r.x); } }
  else if (r.state === 'rout') r.path = [];
  const dx = gx - r.x, dy = gy - r.y, d = Math.hypot(dx, dy);
  r.moving = d > 3;
  if (r.moving && !(r.forming && r.form === 'square')) { const s = Math.min(d, speed * dt); let ux = dx / d, uy = dy / d;
    const noGo = (x, y) => MAP.isWood(x, y) || MAP.isBuilt(x, y);
    if ((r.kind === 'cav' || r.kind === 'art') && !noGo(r.x, r.y)) {
      const ok = (vx, vy) => [s, 6, 12, 18].every(k => !noGo(r.x + vx * (k + (k === s ? 0 : s)), r.y + vy * (k + (k === s ? 0 : s))));
      if (!ok(ux, uy)) {
        let found = false; const sg = r.slide || 1;
        if (!(noGo(gx, gy) && d < 90)) for (const a of [.6, 1.1, 1.57].flatMap(v => [v * sg, -v * sg])) { const c = Math.cos(a), sn = Math.sin(a), vx = ux * c - uy * sn, vy = ux * sn + uy * c; if (ok(vx, vy)) { ux = vx; uy = vy; r.slide = Math.sign(a); found = true; break; } }
        if (!found) { const what = MAP.isBuilt(r.x + ux * 18, r.y + uy * 18) ? 'the houses' : 'the wood'; ux = uy = 0; r.tx = r.x; r.ty2 = r.y; r.path = []; r.charge = null; if (r.side === 'ro' && r.state !== 'rout') toast(r, `${r.short}: ${r.kind === 'cav' ? 'horse' : 'engines'} cannot get through ${what}`, true); }
      }
    }
    r.x += ux * s; r.y += uy * s; }
  // in among houses a regiment narrows its front to fit the street (horse in single file, guns one behind another,
  // a marching column three files wide), and opens out again a second and a half after it is clear of them
  if (((r.kind === 'cav' || r.kind === 'art') && !r.charge) || (r.moving && r.form === 'column') || (r.kind === 'line' && r.moving && r.form !== 'square')) { const L2 = LAT(r.face), F2 = FWD(r.face);
    if ([[40, 0], [-40, 0], [0, 40], [24, 28], [-24, 28]].some(([a, b]) => { const x = r.x + L2.x * a + F2.x * b, y = r.y + L2.y * a + F2.y * b; return (r.kind !== 'line' || r.form === 'column') && MAP.isBuilt(x, y); }) || MAP.onPath(r.x, r.y) || (MAP.deep && [G.BRIDGE, G.FORD].includes(ground))) r.narrowT = T; }
  r.narrow = T - (r.narrowT ?? -9) < 1.5;
  if (r.kind === 'cav' || r.kind === 'art') { const tr = r.trail || (r.trail = []), lq = tr[tr.length - 1]; if (!lq || Math.hypot(r.x - lq.x, r.y - lq.y) > 8) { tr.push({ x: r.x, y: r.y }); if (tr.length > 90) tr.shift(); } }
  // a march queued with Shift: on to the next stop once this one is reached
  if (!r.moving && r.queue.length && !r.charge && !r.melee && r.state !== 'rout' && !r.garrison && !(r.forming && r.form === 'square')) { const q = r.queue.shift(); order(r, { type: 'move', x: q.x, y: q.y, keep: true }); }
  if (r.wantG && !r.garrison && Math.hypot(r.wantG.x - r.x, r.wantG.y - r.y) < r.wantG.r && !r.melee) { if (!enterGarrison(r, r.wantG)) { r.wantG = null; r.tx = r.x; r.ty2 = r.y; } }
  let da = wantFace - r.face; da = Math.atan2(Math.sin(da), Math.cos(da)); r.face += clamp(da, -1.2 * dt, 1.2 * dt);
  r.x = clamp(r.x, 20, WW - 20); if (r.state !== 'rout') r.y = clamp(r.y, 20, WH - 20);
  // auto-wheel to face the nearest enemy when standing still
  if (!r.moving && !r.charge && !r.melee && r.state !== 'rout' && r.kind !== 'cav' && !r.garrison) {
    const e = r.target && r.target.state !== 'gone' ? r.target : nearestEnemyReg(r, (r.ty.range || 200) * 1.4);
    if (e) { const want = Math.atan2(e.y - r.y, e.x - r.x); let dd = want - r.tface; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); if (Math.abs(dd) > .5 && r.form !== 'square') r.tface = want; }
  }
  pursue(r, dt);
  // fire
  if (r.state !== 'rout' && !r.melee && !r.hold && r.kind !== 'cav') fire(r, dt);
  // men follow their slots
  const sl = slots(r), all = r.kind === 'art' ? r.men : alive(r);
  all.forEach((m, i) => { if (!m.alive || !sl[i]) return; moveFig(m, sl[i], r, dt, speed); });
  if (r.off && r.off.alive) moveFig(r.off, { ...offSlot(r), face: r.face }, r, dt, speed);
}
function moveFig(m, s, r, dt, speed) {
  let tx = s.x, ty = s.y;
  if (m.role === 'gun' && r.state === 'rout') { setAnim(m, 'idle'); return; }
  if (r.state === 'rout') { tx = s.x + m.jx * 4; ty = s.y + m.jy * 3; }
  if (r.melee && m.role !== 'gun' && !r.garrison) { const e = r.melee; let best = null, bd = r.kind === 'cav' ? 40 : s.rank ? 15 : 46; for (const o of alive(e)) { const d = dist(o, m); if (d < bd) { bd = d; best = o; } } if (best) { const a = Math.atan2(best.y - m.y, best.x - m.x); tx = best.x - Math.cos(a) * (r.kind === 'cav' ? 16 : 11); ty = best.y - Math.sin(a) * (r.kind === 'cav' ? 8 : 9);
    if (r.kind !== 'cav') { const l = LAT(r.face), side = (s.x - tx) * l.x + (s.y - ty) * l.y; tx += l.x * clamp(side, -9, 9); ty += l.y * clamp(side, -9, 9); } } }
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
  if (m.joining && d < 8) m.joining = false;
  const v = m.joining ? 30 : Math.max(speed * 1.35, 12);
  if (d > 1.2 && m.role !== 'gun' || (m.role === 'gun' && d > 2)) {
    const s2 = Math.min(d, v * dt); m.x += dx / d * s2; m.y += dy / d * s2;
    m.dir = dirOf(dx, dy); m.walkT = .35;
    if (m.busy <= 0) setAnim(m, moveAnim(m, r, d, s));
  } else if (m.busy <= 0) {
    // a man who has caught up with his place keeps stepping while his regiment is still on the move,
    // instead of flicking to standing still every other frame (which froze the walk on its first step)
    m.walkT = Math.max(0, (m.walkT || 0) - dt);
    if ((m.walkT > 0 || r.moving) && !r.melee && !r.garrison) { setAnim(m, moveAnim(m, r, 0, s)); return; }
    m.dir = dirOf(Math.cos(s.face), Math.sin(s.face));
    if (r.melee && m.role !== 'gun') { const e = r.melee; const near = alive(e).find(o => dist(o, m) < 22); if (near) { m.dir = dirOf(near.x - m.x, near.y - m.y); setAnim(m, blow(m, r), true); return; } }
    setAnim(m, m.role === 'off' ? (r.underFire && T - r.underFire < 3 ? 'command' : 'idle') : standAnim(r, s));
  }
}
// horsemen thrust with the spear first and draw swords when the fight drags on; some triarii thrust overhand
function blow(m, r) {
  if (r.kind === 'cav') return T - (r.mStart || 0) < 7 ? 'spear-thrust' : 'sword-slash';
  return r.ty.last && m.role === 'man' && m.jx > 1 ? 'throw' : 'stab';
}
function moveAnim(m, r, d, s) {
  if (m.role === 'gun') return 'walk'; if (m.role === 'ram' || m.role === 'lin') return 'walk';
  if (r.kind === 'cav') return r.charge || r.recoil > 0 || r.state === 'rout' ? (r.charge ? 'charge' : 'gallop') : 'trot';
  if (r.state === 'rout') return 'run';
  if (r.form === 'testudo' && !r.charge && d < 14) return s && s.rank > 0 ? 'roof-march' : 'brace-march';
  const armed = r.pila > 0 && m.role !== 'off';
  if (r.charge || d > 20) return armed ? 'run-p' : 'run';
  return armed ? 'march' : 'march-s';
}
// how a man stands: at ease with his pilum, on guard with his sword, or behind (and under) his shield
// spearmen standing in line with an enemy coming at them plant their spears: the triarii go down on one knee
const planted = r => !!r.ty.spears && r.form === 'line' && !r.moving && !r.charge && !r.garrison && r.state === 'ok' && !(r.dis > 0);
const threatened = r => regs.some(e => e.side !== r.side && e.state === 'ok' && !e.hidden && ((e.charge && Math.hypot(e.x - r.x, e.y - r.y) < 240 && (e.charge === r || e.kind === 'cav')) || (e.kind === 'cav' && Math.hypot(e.x - r.x, e.y - r.y) < 170)));
const standAnim = (r, s) => planted(r) && r.brace ? 'brace' : r.form === 'testudo' ? (s && s.rank > 0 ? 'roof' : 'brace') : r.form === 'square' ? 'brace' : r.pila > 0 ? 'idle' : 'idle-s';
// walking and riding animations; each man starts them at his own point in the stride so a regiment is never in lockstep
const LOCO = new Set(['march-s', 'run-p', 'brace-march', 'roof-march', 'march', 'run', 'walk', 'trot', 'gallop', 'charge']);
function setAnim(m, a, loopRestart) {
  if (!META[m.key].anims[a]) { a = a.replace(/-[sp]$/, ''); if (!META[m.key].anims[a]) a = LOCO.has(a) ? 'march' : 'idle'; }
  if (m.anim !== a) { m.anim = a; m.t = LOCO.has(a) ? (m.ph ??= Math.random()) * animLen(m.key, a) : 0; } else if (loopRestart && !META[m.key].anims[a].loop && m.t > animLen(m.key, a)) m.t = 0;
}
function fire(r, dt) {
  if (r.rallyT > T) return;   // dressing ranks, not throwing
  const range = r.ty.range || 200;
  if (r.kind === 'art') {
    const reach = e2 => range * (1 + clamp((MAP.elevAt(r.x, r.y) - MAP.elevAt(e2.x, e2.y)) / 40, 0, TERR.crest));
    let e = r.target && r.target.state !== 'gone' && !r.target.hidden && canSee(r, r.target) && Math.hypot(r.target.x - r.x, r.target.y - r.y) < reach(r.target) ? r.target : null;
    if (!e) { let bd = 1e9; for (const o of regs) { if (o.side === r.side || o.state === 'gone' || o.hidden || !strength(o) || !canSee(r, o)) continue;
      const dd = Math.hypot(o.x - r.x, o.y - r.y); if (dd > reach(o)) continue; const sc = dd / ((FIRE_AT[formOf(o)] || 1) * (o.kind === 'art' ? .5 : 1) * (o.garrison ? .7 : 1) * (r.rng && r.rng.e === o ? 1 + clamp(r.rng.n / TERR.range.shots, 0, 1) : 1)); if (sc < bd) { bd = sc; e = o; } } }
    if (!e || r.moving) return;
    r.tface = Math.atan2(e.y - r.y, e.x - r.x);
    // finding the range: shots at the same target, standing still, walk the fall of shot onto it
    const rg = r.rng;
    if (!rg || rg.e !== e || Math.hypot(e.x - rg.x, e.y - rg.y) > TERR.range.moved || Math.hypot(r.x - rg.gx, r.y - rg.gy) > TERR.range.moved) r.rng = { e, x: e.x, y: e.y, gx: r.x, gy: r.y, n: 0, told: false };
    window.CREWS.serve(r, e, dt, { crew: r.ty.crew, rnd,
      play: (m, a) => { m.anim = a; m.t = 0; m.busy = animLen(m.key, a) / 1000; }, face: gun => { gun.dir = dirOf(Math.cos(r.face), Math.sin(r.face)); },
      shoot: gun => {
        const k = clamp(r.rng.n / TERR.range.shots, 0, 1); loose(gun, e, k); r.rng.n++;
        if (r.rng.n === TERR.range.shots) STATS.ranged++;
        if (r.side === 'ro' && !r.rng.told && r.rng.n >= TERR.range.shots) { r.rng.told = true; toast(r, `${r.short} have the range of ${e.garrison ? e.garrison.name : e.short}`); }
      } });
    return;
  }
  // only the light troops keep up a fire; the lines keep their pila for the last few paces (pilaCheck)
  if (r.kind !== 'skirm' || !r.ty.range) return;
  const e = r.target && r.target.state !== 'gone' && !r.target.hidden && Math.hypot(r.target.x - r.x, r.target.y - r.y) < range + regRadius(r.target) * .5 ? r.target : nearestEnemyReg(r, range, 1.1);
  if (!e) return;
  for (const m of alive(r)) { if (m.joining) continue; m.cd = (m.cd ?? rnd(0, 4)) - dt; if (m.cd <= 0 && m.busy <= 0) { m.cd = rnd(5, 8); doShot(m, e, r.ty.acc); } }
}
function doShot(m, e, acc) {
  if (!e || e.state === 'gone') return;
  m.dir = dirOf(e.x - m.x, e.y - m.y); m.anim = 'throw'; m.t = 0; m.busy = animLen(m.key, 'throw') / 1000; m.shot = { t: .4, e, acc, kind: 'javelin' };
}
function updateFig(m, dt) {
  m.t += dt * 1000;
  if (!m.alive) { m.deadT += dt; return; }
  if (m.shot) { m.shot.t -= dt; if (m.shot.t <= 0) { const s = m.shot; m.shot = null; if (s.e.state !== 'gone') castAt(m, s.e, s.acc, s.kind); } }
  if (m.busy > 0) { m.busy -= dt; if (m.busy <= 0) { m.busy = 0; m.anim = 'idle'; } }
}
// Who beats whom, as numbers. How hard an attacker of each kind hits each formation when it charges home,
// and how well each formation fights back against foot or against horse.
const CHARGE = {
  // horse of this age ride without stirrups and carry light spears: poor against ready foot in front, deadly on a flank, on
  // light troops, on engines and on men who are running
  cav: { square: .25, testudo: 1.3, line: 1.1, column: 1.5, skirm: 3, art: 4, cav: 1.2, rout: 5, garrison: .1 },
  column: { square: 1.3, testudo: 1.6, line: .95, column: 1.1, skirm: 2, art: 3, cav: .6, rout: 4, garrison: .9 },
  line: { square: 1.4, testudo: 1.7, line: 1.1, column: 1.35, skirm: 2, art: 2.5, cav: .6, rout: 3.5, garrison: .9 },
  testudo: { square: .7, testudo: .8, line: .6, column: .7, skirm: 1, art: 2, cav: .4, rout: 2, garrison: 1.1 },
  skirm: { square: .5, testudo: .7, line: .5, column: .6, skirm: 1, art: 1.8, cav: .3, rout: 2, garrison: .4 },
};
const HOLD = {
  inf: { square: .8, testudo: .7, line: 1, column: .75, skirm: .5, art: .3, cav: 1.1, rout: .1, garrison: 1.2 },
  cav: { square: 4, testudo: 1.1, line: 1, column: .7, skirm: .4, art: .3, cav: 1, rout: .1, garrison: 9 },
};
const NAME = { cav: 'horse', column: 'a column', line: 'a line', skirm: 'skirmishers', square: 'an orbis', testudo: 'a testudo', art: 'engines', rout: 'broken men', garrison: 'a garrison' };
const FIRE_AT = { line: 1, column: 1.2, square: .8, testudo: .12, skirm: .5, cav: 1.05, art: .6, rout: 1.5, garrison: 1 };
function formOf(r) {
  if (r.state === 'rout') return 'rout'; if (r.kind === 'cav') return 'cav'; if (r.kind === 'art') return 'art'; if (r.garrison) return 'garrison';
  if (r.form === 'square') return r.forming > 0 ? 'line' : 'square'; if (r.form === 'skirm') return 'skirm'; if (r.form === 'testudo') return r.forming > 0 ? 'line' : 'testudo';
  return r.form === 'column' ? 'column' : 'line';
}
function matchup(a, d) {
  const af = formOf(a), df = formOf(d), why = []; let spears = false;
  let att = (CHARGE[af] || CHARGE.line)[df] * (a.ty.melee || 1), def = HOLD[a.kind === 'cav' ? 'cav' : 'inf'][df] * (d.ty.melee || 1);
  const toA = Math.atan2(a.y - d.y, a.x - d.x); let off = toA - d.face; off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  if (df !== 'square' && df !== 'rout' && off > 1.75) { att *= 1.6; why.push('from the flank'); }
  if (d.form === 'square' && d.forming > 0) { att *= 1.5; why.push('caught forming the orbis'); }
  if (d.morale < 45 && df !== 'rout') { att *= 1.3; why.push('they are wavering'); }
  const [hk, hw] = holdTerrain(d, a); if (hk > 1) { def *= hk; why.push(hw); }
  if (MAP.isWood(d.x, d.y) && !MAP.isWood(a.x, a.y) && (af === 'line' || af === 'column')) { att *= TERR.wood.intoWood; why.push('the trees break up their ranks'); }
  if (a.dis > 0) { att *= TERR.disMelee; why.push(`${a.short} are disordered`); }
  if (d.dis > 0 && !d.garrison) { def *= TERR.disMelee; why.push('they are disordered'); }
  // planted spears count only to the front, and before the fight has broken them up
  if (planted(d) && !d.melee && off <= 1.75) { const k = a.kind === 'cav' ? d.ty.spears.horse : d.ty.spears.foot; if (k > 1) { def *= k; spears = true; why.push(a.kind === 'cav' ? 'their spears are planted against horse' : 'their spears are planted'); } }
  if (a.ty.spears && d.kind === 'cav') { att *= 1.3; why.push('spears against horse'); }
  if (a.ty.fury && a.fat < 35) { att *= a.ty.fury; why.push('a fierce first rush'); }
  att *= 1 - TIRE.worst * a.fat / 100; def *= 1 - TIRE.worst * d.fat / 100;
  if (d.fat > 45) why.push('they are tired'); if (a.fat > 45) why.push(`${a.short} are tired`);
  if (T < d.pin) { def *= PILA.pinned; why.push('their shields are dragged down by pila'); } if (T < a.pin) att *= PILA.pinned;
  if (a.ty.melee > 1.05) why.push(`${a.short} fight hard`);
  return { att, def, adv: Math.min(9, att / def), af, df, why, spears };
}
const rating = adv => adv > 2.5 ? 'crushing' : adv > 1.6 ? 'strong' : adv > 1.15 ? 'favoured' : adv > .85 ? 'even' : adv > .5 ? 'poor' : 'hopeless';
function impact(r, e) {
  r.charge = null; for (let i = 0; i < 4; i++) SND.clash(e.x, e.y); SND.melee(r.x, r.y); SND.melee(e.x, e.y);
  if (r.kind === 'cav' && formOf(e) === 'square') {
    // the square holds: the horsemen recoil under fire
    const ms = alive(r); for (let i = 0; i < Math.max(1, ms.length * .25); i++) kill(ms[Math.random() * ms.length | 0], 'melee', e);
    hurt(r, 34); r.recoil = 2.5; const a = Math.atan2(r.y - e.y, r.x - e.x); r.tx = r.x + Math.cos(a) * 190; r.ty2 = r.y + Math.sin(a) * 190;
    toast(e, `${e.short}'s orbis holds: horse cannot break it`, e.side === 'ro'); return;
  }
  const mu = matchup(r, e);
  // mEff leaves tiredness and pinned shields out, because effNow adds them moment by moment
  const base = q => (1 - TIRE.worst * q.fat / 100) * (T < q.pin ? PILA.pinned : 1);
  r.melee = e; r.mEff = mu.att / base(r); r.mAttacker = true; r.mStart = T; r.mu = mu; r.mFury = r.ty.fury && r.fat < 35 ? r.ty.fury : 0;
  if (!e.melee && e.state !== 'rout') { e.melee = r; e.mEff = mu.def / base(e); e.mAttacker = false; e.mStart = T; e.mFury = 0; }
  // the shock of contact: the side with the advantage kills and shakes the other at once
  const adv = mu.adv, de = alive(e).filter(m => m.role !== 'gun'), at = alive(r);
  for (let i = 0; i < Math.round(de.length * clamp(.05 * adv, 0, .25)); i++) kill(de[Math.random() * de.length | 0], 'melee', r);
  for (let i = 0; i < Math.round(at.length * clamp(.04 / adv, 0, .3)); i++) kill(at[Math.random() * at.length | 0], 'melee', e);
  // riding onto planted spears costs a fifth of the riders at once, and shakes the rest
  if (r.kind === 'cav' && mu.spears) { const ms = alive(r); for (let i = 0; i < Math.max(1, Math.round(ms.length * .2)); i++) kill(ms[Math.random() * ms.length | 0], 'melee', e); hurt(r, 14); }
  hurt(e, clamp(4.5 * adv, 2, 20)); hurt(r, clamp(4 / adv, 2, 14));
  e.forming = 0; e.charge = null;
  toast(r, `${r.short} hit ${e.short}: ${rating(adv)}, ×${adv.toFixed(1)}${mu.why.length ? ' (' + mu.why.slice(0, 2).join(', ') + ')' : ''}`, true);
}
function rally(r) {
  r.state = 'ok'; r.rallied++; r.tx = r.x; r.ty2 = r.y; r.tface = r.side === 'ro' ? -Math.PI / 2 : Math.PI / 2; r.face = r.tface;
  r.form = r.kind === 'skirm' ? 'skirm' : r.kind === 'cav' ? 'cavline' : r.kind === 'art' ? 'battery' : 'line'; r.files = 0;
  if (r.kind === 'art') for (const m of r.men) if (m.role === 'gun') m.silent = false;
  if (!r.off && r.ty.off) { r.off = mkFig(r, r.ty.off, 'off', 0); r.off.x = r.x; r.off.y = r.y; }
  // stragglers who ran find their way back to the colours
  const lost = r.maxMen - strength(r), back = Math.floor(lost * .3);
  if (back > 0 && r.kind !== 'art') addMen(r, back, false);
  r.morale = Math.max(r.morale, 60);
  toast(r, r.side === 'ro' ? `${r.short} rally to the standard${back ? `, ${back} stragglers return` : ''}` : `${r.short} rally`, r.side === 'ro');
}
// new men march up from the rear edge to join a regiment
// src: a building the draft falls out of, or none to march on from the army's edge of the field
function addMen(r, k, fromEdge = true, src = null) {
  r._al = null;
  const edge = r.side === 'ro' ? WH + 12 : -12;
  if (src) { // foot only: out of the doors and gates of a building the side holds, then on to the regiment
    for (let i = 0; i < k; i++) { const nm = mkFig(r, r.ty.man, 'man', 0); nm.x = src.x + rnd(-src.w * .3, src.w * .3); nm.y = src.y + rnd(-src.h * .3, src.h * .3); nm.joining = true; r.men.push(nm); }
    return;
  }
  if (r.kind === 'art') {
    for (let i = 0; i < r.men.length && k > 0; i++) { const m = r.men[i]; if (m.role === 'gun' || m.alive) continue;
      const nm = mkFig(r, m.key, m.role, m.gun); nm.x = r.x + rnd(-30, 30); nm.y = fromEdge ? edge : r.y + (r.side === 'ro' ? 60 : -60); nm.joining = true; r.men[i] = nm; k--; }
    for (const m of r.men) if (m.role === 'gun') m.silent = false;
    return;
  }
  for (let i = 0; i < k; i++) { const nm = mkFig(r, r.ty.man, 'man', 0); nm.x = r.x + rnd(-40, 40); nm.y = fromEdge ? edge + rnd(0, 20) * (r.side === 'ro' ? 1 : -1) : r.y + (r.side === 'ro' ? 1 : -1) * rnd(60, 120); nm.joining = true; r.men.push(nm); }
}
// Men come back to the reserve all through the battle: a trickle from the rear, and more from every place you hold that
// still has a wall standing, by its worth in points. grow is men a minute; cap is how far past its starting size the
// reserve can fill. A camp gives its men at once to whoever takes it first, and then a place's worth a minute.
const GROW = { start: 1.25, base: 2, point: 3, camp: 12, cap: 1.5 };
// what the places that help you do: how far a lookout sees (world pixels), how much faster men recover at a spring, and
// how much faster the whole army's nerve comes back while it holds a shrine
const GIVE = { see: 700, rest: 3, heart: 1.5 };
const GIVES = {
  lookout: ['sees into woods', () => `Whoever holds it can see and shoot at light troops hiding in woods within ${paces(GIVE.see)} paces of it`],
  spring: ['rest', () => `Units resting here recover their breath and their nerve ${GIVE.rest} times as fast, while you hold it`],
  camp: ['more men', () => `The first side to take it gets ${campMen()} men for its reserve at once, then ${Math.round(GROW.point * bigK())} a minute for whoever holds it`],
  shrine: ['courage', () => 'While you hold it, every unit in your army recovers its nerve half as fast again'],
};
const bigK = () => Math.max(1, SZ.res), campMen = () => Math.round(GROW.camp * bigK());
const holds = (side, what) => MAP.objectives.some(o => o.gives === what && o.holder === side);
let pool = {}, capR = {};
function startReserves() { SIDES.forEach((s, i) => { reserves[s] = Math.round(D.res[i] * SZ.res * GROW.start); capR[s] = Math.round(reserves[s] * GROW.cap); pool[s] = 0; }); }
// men a minute coming in for one side
const feeds = o => o.gives === 'camp' || o.buildings.some(b => wallsUp(b) > 0);
const growth = side => (GROW.base + MAP.objectives.reduce((a, o) => a + (o.holder === side && feeds(o) ? GROW.point * o.value : 0), 0)) * bigK();
function growReserves(dt) { for (const s of SIDES) { if (reserves[s] >= capR[s]) { pool[s] = 0; continue; } pool[s] += growth(s) * dt / 60; while (pool[s] >= 1) { pool[s]--; reserves[s]++; } } }
const SIDES = ['ro', 'ga'];
const reserves = { ro: 48, ga: 48 }, STATS = { draftB: 0, draftE: 0, ranged: 0, volleys: 0, reliefs: 0 };   // STATS: counts for the test runs only
function canReinforce(r) {
  return r && r.state !== 'rout' && r.state !== 'gone' && !r.hidden && strength(r) < r.maxMen && reserves[r.side] > 0 && T - (r.reinfT || -99) > 20 && !nearestEnemyReg(r, 260) && !r.melee;
}
// Drafts for foot come out of the nearest building the side holds (garrisoned by its own men, or in a place it holds),
// when that is nearer than its own edge of the field and no enemy is within 220 paces of it: the men were billeted
// or sheltering there. It only shortens the march: the size of a draft, the reserves and the wait are unchanged.
function draftSource(r) {
  if (r.kind !== 'line' && r.kind !== 'skirm') return null;
  const edge = r.side === 'ro' ? WH : 0; let best = null, bd = Math.abs(r.y - edge);
  for (const b of MAP.buildings) {
    const ours = (b.holder && b.holder.side === r.side) || MAP.objectives.some(o => o.holder === r.side && o.buildings.includes(b));
    if (!ours || wallsUp(b) <= 0) continue;
    if (regs.some(o => o.side !== r.side && o.state !== 'gone' && o.state !== 'rout' && !o.hidden && Math.hypot(o.x - b.x, o.y - b.y) < 220)) continue;
    const d = Math.hypot(b.x - r.x, b.y - r.y); if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function reinforce(r) {
  if (!canReinforce(r)) return false;
  const k = Math.min(r.kind === 'art' ? 2 : r.kind === 'cav' ? 3 : 8, r.maxMen - strength(r), reserves[r.side]), src = draftSource(r);
  reserves[r.side] -= k; r.reinfT = T; addMen(r, k, true, src); r.pila = r.ty.pila || 0; if (src) STATS.draftB++; else STATS.draftE++; r.morale = Math.min(100, r.morale + 8);
  if (!r.off && r.ty.off) { r.off = mkFig(r, r.ty.off, 'off', 0); r.off.x = src ? src.x : r.x; r.off.y = src ? src.y : r.side === 'ro' ? WH + 10 : -10; }
  if (r.side === 'ro') { toast(r, src ? `A draft of ${k} men falls out of ${src.name} to join ${r.short}` : `A draft of ${k} ${r.kind === 'cav' ? 'riders' : r.kind === 'art' ? 'crew' : 'men'} marches up to join ${r.short}`); SND.tuba(src ? src.x : r.x, src ? src.y : r.y); }
  return true;
}
function rout(r) {
  if (r.state === 'rout') return; r.state = 'rout'; r.melee = null; r.charge = null; r.target = null; r.mode = null; r.routT = 0; leaveGarrison(r); r.wantG = null; r.path = [];
  for (const o of regs) if (o.melee === r) { o.melee = null; o.tx = o.x; o.ty2 = o.y; }
  for (const o of regs) if (o.side === r.side && o !== r && o.state !== 'rout' && Math.hypot(o.x - r.x, o.y - r.y) < 220) hurt(o, 6);
  toast(r, r.side === 'ro' ? `${r.short} are running!` : `${r.short} break and run!`, r.side === 'ro');
  if (r.side === 'ga') SND.cheer(r.x, r.y + 120);
  if (r.kind === 'art') for (const m of r.men) if (m.role === 'gun') m.silent = true;
}

// ---------------- the places worth holding ----------------
// A place belongs to whoever garrisons all its buildings, or else whoever last had formed troops there alone. Every
// minute each side scores the value of what it holds: the village 2, each farm and the chateau 1.
function updateObjectives(dt) {
  for (const o of MAP.objectives) {
    let ro = 0, ga = 0;
    for (const r of regs) {
      if (r.state === 'gone' || r.state === 'rout' || r.hidden || r.kind === 'art') continue;
      const inB = r.garrison && o.buildings.includes(r.garrison);
      if (inB || Math.hypot(r.x - o.x, r.y - o.y) < o.r) { if (r.side === 'ro') ro++; else ga++; }
    }
    const was = o.holder || null, gs = o.buildings.map(b => b.holder ? b.holder.side : null);
    // a place whose every building is garrisoned by one side stays theirs until the walls are stormed
    const walls = !gs.length ? null : gs.every(x => x === 'ro') ? 'ro' : gs.every(x => x === 'ga') ? 'ga' : null;
    const now = walls || (ro && !ga ? 'ro' : ga && !ro ? 'ga' : ro && ga ? 'contested' : was === 'contested' ? null : was);
    if (now !== was) { o.holder = now;
      if (o.gives === 'camp' && !o.used && SIDES.includes(now)) { o.used = true; reserves[now] += campMen(); capR[now] = Math.max(capR[now], reserves[now]); if (now === SIDES[0]) toast({ side: now }, `${campMen()} men at ${o.name} join your reserve`, true); }
      if (now === 'ro' || now === 'ga') { toast({ side: now }, now === 'ro' ? `Your men take ${o.name}` : `The Gauls take ${o.name}`, true); if (now === 'ro') SND.cheer(o.x, o.y); }
    }
  }
  scoreT += dt;
  if (scoreT >= TERR.points) { scoreT -= TERR.points; for (const o of MAP.objectives) if (o.holder === 'ro' || o.holder === 'ga') score[o.holder] += o.value; }
}

// ---------------- the commander ----------------
// Gauls: one band holds the nearest place, the rest go for the places beyond in pairs, and once they are close
// they stop for breath, then rush. In the preview the same mind leads the Romans, who also relieve a tired line.
// ---------------- your groups, and the AI commanders you can hand them to ----------------
// Groups are made with break markers in the strip of unit tabs: the units between two breaks are one group. Any
// unit can be left to act on its own orders, and a whole group can be handed to an AI commander with a stance and
// a place on the map. The commander uses the same orders and rules as you, and the same judgement as the enemy.
let teams = [], teamN = 0, pickFor = null, aim = null;
const STANCES = {
  attack: ['Attack', 'Takes the place you show him (or the nearest the enemy holds) and fights whoever stands there'],
  hold: ['Hold', 'Stands where you show him (or where they are), faces the enemy, fights back, but never chases far'],
  defend: ['Defend a place', 'Garrisons the buildings of the place you show him and lines up round it'],
  support: ['Support', 'Follows another group a little behind it and joins in when it is attacked'],
  free: ['His own judgement', 'Acts as the enemy commander would: garrisons what is near, then goes for the places'],
};
function newTeam(name) { const t = { id: ++teamN, name: name || `Group ${teamN}`, cmd: null }; teams.push(t); return t; }
const teamOf = r => teams.find(t => t.id === r.team);
const teamRegs = t => regs.filter(r => r.side === 'ro' && r.team === t.id);
const live = r => r.state !== 'gone' && r.state !== 'rout';
const foot = r => r.kind === 'line' || r.kind === 'skirm';
function centreOf(rs) { const n = rs.length || 1; return { x: rs.reduce((a, r) => a + r.x, 0) / n, y: rs.reduce((a, r) => a + r.y, 0) / n }; }
// hand a unit to the AI, or take it back. quiet: no message (the card shows it)
function setAuto(r, on, quiet) {
  if (!!r.auto === on || r.side !== 'ro') return; r.auto = on; r.ai = {}; r.mode = null;
  if (on) { r.queue = []; r.hold = false; } else if (!r.garrison) { r.tx = r.x; r.ty2 = r.y; r.path = []; r.charge = null; r.wantG = null; }
  if (!quiet) toast(r, on ? `${r.short} act on ${teamOf(r) && teamOf(r).cmd ? 'their commander\'s' : 'their own'} orders` : `You take command of ${r.short}`);
}
// a stance for a group's commander, or none to take the whole group back
function setCommand(t, stance, sup) {
  t.cmd = stance ? { stance, x: null, y: null, sup: sup || null } : null;
  for (const r of teamRegs(t)) if (live(r)) setAuto(r, !!stance, true);
  toast({ side: 'ro' }, stance ? `${t.name}: ${STANCES[stance][0].toLowerCase()}${sup ? ' ' + (teams.find(q => q.id === sup) || {}).name : ''}` : `${t.name} back under your command`);
}
const nearestPlace = p => MAP.objectives.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
const enemyPlace = r => MAP.objectives.filter(o => o.holder !== 'ro').sort((a, b) => (b.holder === 'ga') - (a.holder === 'ga') || Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0] || nearestPlace(r);
const claimedBy = (b, r) => (b.holder && b.holder !== r) || regs.some(q => q !== r && q.side === 'ro' && q.auto && q.ai && q.ai.role === 'garrison' && q.ai.b === b && live(q));
// left to his own judgement: garrison an empty building close by, else go for the nearest place the enemy holds
function freePlan(r, ai) {
  const b = foot(r) && MAP.buildings.filter(b => !claimedBy(b, r) && Math.hypot(b.x - r.x, b.y - r.y) < 500).sort((a, c) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(c.x - r.x, c.y - r.y))[0];
  if (b) { ai.role = 'garrison'; ai.b = b; ai.obj = MAP.objectives.find(o => o.buildings.includes(b)); } else { ai.role = 'assault'; ai.obj = enemyPlace(r); }
}
// the commander turns his stance into a job for each unit, again whenever the stance or place changes. Each unit
// keeps its place in the group's shape, so a group sent to hold a spot lines up rather than piling onto it.
function applyCommand(r, ai) {
  const t = teamOf(r), c = (t && t.cmd) || { stance: 'free' }, key = `${t && t.cmd ? t.id : 0}|${c.stance}|${c.x}|${c.y}|${c.sup}`;
  if (ai.cmdKey !== key) {
    ai.cmdKey = key; ai.t = null; ai.refit = false; ai.home = null; ai.anchor = null; ai.b = null; ai.obj = null; ai.role = null;
    const mates = t && t.cmd ? teamRegs(t).filter(q => q.auto && live(q)) : [r], c0 = centreOf(mates);
    const off = { x: clamp(r.x - c0.x, -420, 420), y: clamp(r.y - c0.y, -160, 160) }; ai.off = off;
    const at = typeof c.x === 'number' ? { x: c.x, y: c.y } : null, place = at && MAP.objectives.find(o => Math.hypot(o.x - at.x, o.y - at.y) < Math.max(200, o.r));
    if (c.stance === 'attack') { ai.role = 'assault'; ai.obj = place || (at ? { x: at.x + off.x * .5, y: at.y + off.y * .5, r: 120, name: 'the place you showed', buildings: [], holder: null, spot: true } : enemyPlace(r)); }
    else if (c.stance === 'hold') { ai.role = 'hold'; ai.anchor = at ? { x: at.x + off.x, y: at.y + off.y } : { x: r.x, y: r.y }; }
    else if (c.stance === 'defend') { const o = place || nearestPlace(at || c0); ai.obj = o; const b = foot(r) && o && o.buildings.find(b => !claimedBy(b, r));
      if (b) { ai.role = 'garrison'; ai.b = b; } else { ai.role = 'hold'; ai.anchor = o ? { x: o.x + clamp(off.x, -o.r, o.r), y: o.y + clamp(off.y, -60, 60) - 30 } : { x: r.x, y: r.y }; } }
    else if (c.stance === 'support') ai.role = 'support';
    else freePlan(r, ai);
  }
  if (ai.role === 'support') { const st = teams.find(q => q.id === c.sup), rs = st ? teamRegs(st).filter(live) : [];
    if (rs.length) { const m = centreOf(rs); ai.anchor = { x: m.x + ai.off.x, y: m.y + ai.off.y + 170 }; } else if (!ai.anchor) ai.anchor = { x: r.x, y: r.y }; }
}
// what an AI-led unit is doing, for its card
// what a unit is doing, in a word or two, for its tab and card
function statusOf(r) { return r.state === 'gone' ? 'Gone' : r.state === 'rout' ? 'Routing' : r.garrison ? `Holding ${r.garrison.name.replace(' farm', '')}` : r.form === 'skirm' && MAP.isWood(r.x, r.y) && !r.moving ? 'Hidden in the wood' : r.dis > 0 ? 'Disordered' : r.wantG ? 'Marching to garrison' : r.men.some(m => m.alive && m.joining) ? 'Draft joining' : r.melee ? 'In melee' : r.charge ? 'Charging' : r.mode && r.mode.k === 'attack' ? 'Attacking' : r.forming && r.form === 'square' ? 'Forming orbis' : r.form === 'square' ? 'Orbis' : r.form === 'testudo' ? 'Testudo' : r.morale < 35 ? 'Wavering' : T - (r.lastFired || -9) < 3 ? 'Throwing' : r.moving ? 'Moving' : r.fat > 55 ? 'Tired' : 'Ready'; }
function aiNote(r) { const t = teamOf(r), c = t && t.cmd; const job = r.ai && r.ai.role === 'garrison' ? 'garrisoning' : r.ai && r.ai.refit ? 'refitting' : c ? STANCES[c.stance][0].toLowerCase() : 'own orders'; return `AI, ${job}`; }
function selectTeam(t) {
  if (!tutGate('brigade')) return; tutOn('brigade');
  const rs = teamRegs(t).filter(r => r.state !== 'gone'); if (!rs.length) return;
  group = new Set(rs); sel = rs.find(r => r.state !== 'rout') || rs[0]; follow = true; buildCards();
}
// where each AI commander has been told to go, with his group's name and stance
function drawTeamMarks(ctx) {
  ctx.save(); ctx.font = '600 11px "Libre Franklin",system-ui,sans-serif'; ctx.textAlign = 'center';
  for (const t of teams) { const c = t.cmd; if (!c || typeof c.x !== 'number' || !teamRegs(t).some(live)) continue; const v = w2v(c.x, c.y);
    ctx.strokeStyle = 'rgba(240,200,90,.85)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.ellipse(v.x, v.y, 26 * cam.z + 8, (26 * cam.z + 8) * .45, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(v.x, v.y - 26); ctx.stroke(); ctx.fillStyle = 'rgba(240,200,90,.9)'; ctx.beginPath(); ctx.moveTo(v.x, v.y - 26); ctx.lineTo(v.x + 12, v.y - 22); ctx.lineTo(v.x, v.y - 18); ctx.fill();
    const txt = `${t.name}: ${STANCES[c.stance][0]}`, w = ctx.measureText(txt).width + 10; ctx.fillStyle = 'rgba(20,15,9,.78)'; ctx.fillRect(v.x - w / 2, v.y - 46, w, 16); ctx.fillStyle = '#f3e3b5'; ctx.fillText(txt, v.x, v.y - 34); }
  ctx.restore();
}
// one small menu at a time, opened above whatever it belongs to
function openPop(anchor, html, wire) {
  let p = $('pop'); if (!p) { p = document.createElement('div'); p.id = 'pop'; p.className = 'panel'; document.body.appendChild(p); }
  p.innerHTML = html; p.hidden = false; const rc = anchor.getBoundingClientRect();
  p.style.left = Math.min(rc.left, innerWidth - 250) + 'px'; p.style.bottom = (innerHeight - rc.top + 6) + 'px'; wire(p);
}
const closePop = () => { const p = $('pop'); if (p) p.hidden = true; };
addEventListener('pointerdown', e => { const p = $('pop'); if (p && !p.hidden && !p.contains(e.target) && !e.target.closest('.brk')) closePop(); });
// ---- the strip of unit tabs ----
// Each unit is a small tab: one of its men, a letter for its type and its own number. Break markers split the strip
// into groups. Drag a tab to move it, drag a break to where a group should start, drag the + to add a break, and
// drag a break off the strip (or use its menu) to remove it. Hovering a tab opens its full card.
let strip = [], drag2 = null, dragJust = false, hcardR = null, hcardHide = 0;
const LETTER = { ro_hast: 'H', ro_prin: 'P', ro_vel: 'V', ro_tri: 'T', ro_eq: 'E', ro_scorp: 'S' };
const cardLines = r => ABOUT[r.type] || [];
const thumbs = {};
function thumbOf(r) {
  const key = (typeof r.ty.man === 'string' ? r.ty.man : null) || r.ty.off || r.ty.gun;   // the soldier, not his officer, or every tab of foot looks the same if (!key || !META[key]) return '';
  if (thumbs[key] !== undefined) return thumbs[key];
  try { const c = mk(40, 40), g = c.getContext('2d'), big = r.kind === 'cav' || r.kind === 'art';
    drawSprite(g, key, 'idle', 2, 0, 20, big ? 37 : 40, big ? .62 : 1.05); g.setTransform(1, 0, 0, 1, 0, 0); thumbs[key] = c.toDataURL(); } catch (_e) { thumbs[key] = ''; }
  return thumbs[key];
}
function unitNo(r) {
  for (const t of [r.short, r.name]) { const m = [...String(t).matchAll(/(\d+)(?:st|nd|rd|th)\b/g)]; if (m.length) return m[m.length - 1][1]; }
  const same = regs.filter(q => q.side === r.side && q.type === r.type); return String(same.indexOf(r) + 1);
}
function initStrip() {
  teams = []; teamN = 0; pickFor = null; aim = null; const t = newTeam();
  strip = [{ b: t.id }, ...regs.filter(r => r.side === 'ro').map(r => ({ r: r.id }))]; restrip();
}
// who belongs to which group follows the strip; groups are named by their place in it
function restrip() {
  if (!strip.length || !strip[0].b) { const t = newTeam(); strip.unshift({ b: t.id }); }
  teams = strip.filter(x => x.b).map(x => teams.find(t => t.id === x.b) || { id: x.b, cmd: null });
  teams.forEach((t, i) => { t.name = `Group ${i + 1}`; });
  let cur = null; for (const x of strip) { if (x.b) cur = x.b; else regs[x.r].team = cur; }
}
const tabOrder = () => strip.filter(x => !x.b).map(x => regs[x.r]);
const STANCE_LETTER = { attack: 'A', hold: 'H', defend: 'D', support: 'S', free: 'J' };
// men, morale and (where the rules have it) stamina, as the same three bars on every tab, card and readout
const heartCol = m => m > 50 ? '#8fc46a' : m > 25 ? '#e0b24a' : '#e0543c';
const barsHtml = r => `<span class="ub"><i class="um"><s></s></i><i class="uh"><s></s></i>${r.ty.tire ? '<i class="uf"><s></s></i>' : ''}</span>`;
function setBars(el, r) {
  const q = (c, v, col) => { const b = el.querySelector(`.${c} s`); if (!b) return; b.style.width = clamp(v, 0, 100) + '%'; if (col) b.style.background = col; };
  q('um', 100 * strength(r) / r.maxMen); q('uh', r.morale, heartCol(r.morale)); q('uf', 100 - (r.fat || 0));
}
// the selected unit's numbers, spelt out beside its name
function updateReadout() {
  const el = $('ostat'); if (!el) return; const r = sel && sel.side === 'ro' && mine().length < 2 ? sel : null; el.hidden = !r; if (!r) return;
  if (el.dataset.i !== String(r.id)) { el.dataset.i = r.id; const cell = (k, n) => `<span class="oc ${k}">${n} <b class="v${k}"></b></span>`;
    el.innerHTML = cell('um', 'Men') + cell('uh', 'Morale') + (r.ty.tire ? cell('uf', 'Stamina') : ''); }
  el.querySelector('.vum').textContent = `${strength(r)}/${r.maxMen}`; el.querySelector('.vuh').textContent = Math.round(clamp(r.morale, 0, 100));
  const f = el.querySelector('.vuf'); if (f) f.textContent = Math.round(clamp(100 - (r.fat || 0), 0, 100)); el.querySelector('.oc.uh').style.setProperty('--c', heartCol(r.morale));
}
function renderStrip() {
  $('cards').innerHTML = '<div class="strip">' + strip.map((x, i) => { if (x.b) { const t = teams.find(q => q.id === x.b), c = t && t.cmd;
      return `<button class="brk${i === 0 ? ' first' : ''}${c ? ' ai' : ''}" data-b="${x.b}" data-tip="brk" aria-label="${t ? t.name : 'Group'}: click for its menu${i ? ', drag to move' : ''}">${c ? STANCE_LETTER[c.stance] : ''}</button>`
        + `<button class="bai${c ? ' on' : ''}" data-b="${x.b}" data-tip="bai" title="Group AI: hand every unit up to the next break to an AI commander, or take them back" aria-pressed="${!!c}" aria-label="${t ? t.name : 'Group'}: ${c ? 'take back from the AI commander' : 'hand to an AI commander'}">AI</button>`; }
    const r = regs[x.r];
    return `<button class="card tab${group.has(r) ? ' on' : ''}${r === sel ? ' lead' : ''}${r.auto ? ' auto' : ''}" data-i="${r.id}" aria-label="${r.name}"><img alt="" src="${thumbOf(r)}"><b>${LETTER[r.type] || r.kind[0].toUpperCase()}${unitNo(r)}</b><i class="n"></i>${barsHtml(r)}</button>`; }).join('')
    + '<button class="addbrk" data-tip="newbreak" aria-label="Add a break: drag it between two tabs, or click to put one before the selected unit">+</button></div>';
  $('cards').querySelectorAll('.tab').forEach(b => { const r = regs[+b.dataset.i];
    b.onclick = e => { if (dragJust) return; if (e.shiftKey || e.ctrlKey || e.metaKey) toggleGroup(r); else select(r); };
    b.onpointerenter = () => openHcard(r, b); b.onpointerleave = () => { hcardHide = setTimeout(closeHcard, CARD_HIDE); };
    b.onpointerdown = e => { if (e.button === 0) drag2 = { r: r.id, el: b, x: e.clientX, y: e.clientY, on: false }; }; });
  $('cards').querySelectorAll('.brk').forEach(b => { const id = +b.dataset.b, first = b.classList.contains('first');
    b.onclick = () => { if (!dragJust) openBreakMenu(teams.find(t => t.id === id), b, first); };
    if (!first) b.onpointerdown = e => { if (e.button === 0) drag2 = { b: id, el: b, x: e.clientX, y: e.clientY, on: false }; }; });
  // one click hands every unit between this break and the next to an AI commander using his own judgement, or takes them back
  $('cards').querySelectorAll('.bai').forEach(b => { const t = teams.find(q => q.id === +b.dataset.b);
    b.onclick = () => { if (dragJust || !t) return; if (!teamRegs(t).some(live)) { toast({ side: 'gb' }, 'There are no units in this group yet: drag some tabs after its break'); return; }
      setCommand(t, t.cmd ? null : 'free'); buildCards(); }; });
  const ab = $('cards').querySelector('.addbrk');
  ab.onclick = () => { if (dragJust) return; const t = newTeam(), at = sel ? strip.findIndex(x => x.r === sel.id) : -1; strip.splice(at > 0 ? at : strip.length, 0, { b: t.id }); restrip(); buildCards(); };
  ab.onpointerdown = e => { if (e.button === 0) drag2 = { add: true, el: ab, x: e.clientX, y: e.clientY, on: false }; };
}
// where in the strip a drop at (x, y) would land: before or after the tab or break under the pointer
function dropIndex(x, y) {
  const el = document.elementFromPoint(x, y), it = el && el.closest('#cards .tab, #cards .brk, #cards .bai'); if (!it) return el && el.closest('#cards') ? strip.length : -1;
  if (it.classList.contains('bai')) return Math.max(1, strip.findIndex(q => q.b === +it.dataset.b) + 1);
  const i = it.classList.contains('tab') ? strip.findIndex(q => q.r === +it.dataset.i) : strip.findIndex(q => q.b === +it.dataset.b), rc = it.getBoundingClientRect();
  return Math.max(1, x > rc.left + rc.width / 2 ? i + 1 : i);
}
addEventListener('pointermove', e => {
  const d = drag2; if (!d) return;
  if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) { d.on = true; closeHcard(); d.ghost = d.el.cloneNode(true); d.ghost.classList.add('ghost'); document.body.appendChild(d.ghost); }
  if (!d.on) return; d.ghost.style.left = e.clientX - 14 + 'px'; d.ghost.style.top = e.clientY - 20 + 'px';
  document.querySelectorAll('#cards .ins').forEach(q => q.classList.remove('ins', 'insr'));
  const i = dropIndex(e.clientX, e.clientY); if (i < 0) return; const els = [...document.querySelectorAll('#cards .tab, #cards .brk')];
  if (els[i]) els[i].classList.add('ins'); else if (els.length) els[els.length - 1].classList.add('ins', 'insr');
});
addEventListener('pointerup', e => {
  const d = drag2; drag2 = null; if (!d || !d.on) return;
  d.ghost.remove(); document.querySelectorAll('#cards .ins').forEach(q => q.classList.remove('ins', 'insr'));
  dragJust = true; setTimeout(() => { dragJust = false; }, 0);
  let i = dropIndex(e.clientX, e.clientY);
  if (i < 0) { if (d.b) { strip = strip.filter(q => q.b !== d.b); restrip(); buildCards(); } return; }   // a break dragged off the strip is gone
  let item;
  if (d.add) item = { b: newTeam().id };
  else { const from = strip.findIndex(q => (d.b ? q.b === d.b : q.r === d.r)); item = strip[from]; strip.splice(from, 1); if (from < i) i--; }
  strip.splice(Math.max(1, i), 0, item); restrip();
  if (item.r !== undefined) { const r = regs[item.r], t = teamOf(r); if (t && t.cmd && live(r) && !r.auto) { setAuto(r, true, true); toast(r, `${r.short} join ${t.name} under its commander`); } }
  buildCards();
});
const ORD = document.getElementById('orders');
// the card sits just above the bar: above its peeking tops, or above the whole bar while it is open
function placeCard() { const h = $('hcard'), bar = $('bottom'); if (!h || h.hidden) return; h.style.bottom = (bar.matches(':hover, :focus-within, .open') ? bar.offsetHeight + 6 : 30) + 'px'; }
for (const ev of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) $('bottom').addEventListener(ev, () => requestAnimationFrame(placeCard));
ORD.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b && hcardR && !mine().includes(hcardR)) select(hcardR); }, true);
// the full card of a unit, opened swiftly while the pointer is over its tab (and kept while over the card itself)
function openHcard(r, tab) {
  clearTimeout(hcardHide); if (drag2 && drag2.on) return;
  let h = $('hcard'); if (!h) { h = document.createElement('div'); h.id = 'hcard'; h.className = 'panel'; document.body.appendChild(h);
    h.onpointerenter = () => clearTimeout(hcardHide); h.onpointerleave = () => { hcardHide = setTimeout(closeHcard, CARD_HIDE); }; }
  hcardR = r; const t = teamOf(r);
  $('bottom').prepend(ORD);   // keep the orders in the page while the card is rebuilt
  h.innerHTML = `<b class="hn"></b><div class="hs"></div><div class="hv"></div>${barsHtml(r)}<div class="hl"></div><div class="hord"></div><small class="hg"></small>`;
  h.querySelector('.hn').textContent = r.name; h.querySelector('.hl').textContent = cardLines(r).slice(0, 2).join(' ');
  h.querySelector('.hg').textContent = `${t ? t.name : ''}${t && t.cmd ? `, under an AI commander: ${STANCES[t.cmd.stance][0].toLowerCase()}` : ''}`;
  h.querySelector('.hord').appendChild(ORD);
  h.hidden = false; const rc = tab.getBoundingClientRect(), bar = $('bottom'); bar.classList.add('open');
  h.style.left = Math.max(6, Math.min(rc.left - 40, innerWidth - 316)) + 'px'; placeCard();
  paintOrders();
  updateHcard();
}
function closeHcard() { const h = $('hcard'); if (h) h.hidden = true; hcardR = null; $('bottom').classList.remove('open'); $('bottom').prepend(ORD); dockCard(); }
// a card only shows while the pointer is over its tab or the card: no card stays up just because a unit is selected
const CARD_HIDE = 1500;   // ms after the pointer leaves the tab or card (or last moved over the card) before it goes
function dockCard() { if (hcardR && hcardR.state === 'gone') closeHcard(); }
function updateHcard() {
  const h = $('hcard'), r = hcardR; if (!h || h.hidden || !r) return;
  h.querySelector('.hs').textContent = `${strength(r)} of ${r.maxMen} men · ${r.auto && live(r) ? aiNote(r) : statusOf(r)}`;
  setBars(h, r);
  h.querySelector('.hv').textContent = `Morale ${Math.round(clamp(r.morale, 0, 100))}${r.ty.tire ? ` · stamina ${Math.round(clamp(100 - (r.fat || 0), 0, 100))}` : ''}`;
}
function openBreakMenu(t, anchor, first) {
  if (!t) return; const c = t.cmd, others = teams.filter(q => q !== t && teamRegs(q).length), n = teamRegs(t).filter(r => r.state !== 'gone').length;
  openPop(anchor, `<b class="ph1"></b><button data-a="sel">Select the group (${n} unit${n === 1 ? '' : 's'})</button><div class="ph">Hand the group to an AI commander</div><button data-s="" class="${c ? '' : 'on'}">Under my own command</button>${['attack', 'hold', 'defend', 'free'].map(k => `<button data-s="${k}" class="${c && c.stance === k ? 'on' : ''}" title="${STANCES[k][1]}">${STANCES[k][0]}<small>${STANCES[k][1]}</small></button>`).join('')}${others.length ? `<div class="ph">Support another group</div>${others.map(q => `<button data-sup="${q.id}" class="${c && c.sup === q.id ? 'on' : ''}"></button>`).join('')}` : ''}${c && c.stance !== 'free' && c.stance !== 'support' ? '<button data-a="pick">Show him the place on the map</button>' : ''}${first ? '' : '<button data-a="del">Remove this break</button>'}`, p => {
    p.querySelector('.ph1').textContent = t.name; p.querySelectorAll('[data-sup]').forEach(b => { b.textContent = teams.find(q => q.id === +b.dataset.sup).name; });
    const pick = () => { pickFor = t; closePop(); toast({ side: 'ro' }, `Click the map to show ${t.name} where. Esc to let him choose`); };
    p.querySelector('[data-a=sel]').onclick = () => { closePop(); selectTeam(t); };
    p.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { const k = b.dataset.s || null; setCommand(t, k); closePop(); buildCards(); if (k === 'attack' || k === 'hold' || k === 'defend') pick(); }; });
    p.querySelectorAll('[data-sup]').forEach(b => { b.onclick = () => { setCommand(t, 'support', +b.dataset.sup); closePop(); buildCards(); }; });
    const pk = p.querySelector('[data-a=pick]'); if (pk) pk.onclick = pick;
    const dl = p.querySelector('[data-a=del]'); if (dl) dl.onclick = () => { strip = strip.filter(q => q.b !== t.id); restrip(); closePop(); buildCards(); };
  });
}
// Breaking off a melee: the unit turns and pulls back about 70 paces at a run. Turning your back costs blood: the
// enemy gets a last round of blows (more the better they were doing), the unit is shaken and comes out disordered.
// Horse get away from foot at half the cost; foot cannot outrun horse, so against horse they fight on (or form square).
// On paper: in an even fight it costs about one man in twelve and a tenth of morale, against a fight that would
// otherwise bleed a similar amount every few seconds and end in a rout; in a fight you are winning it is never worth it.
const BREAK = { back: 175, kill: .08, killMax: .25, shake: 10, dis: 5, cavCost: .5, wait: 4 };
const meleeOdds = r => { const e = r.melee; return e ? Math.max(.3, ((e.melee === r ? e.mEff : 1) ?? 1) * strength(e) / Math.max(.1, (r.mEff ?? 1) * strength(r))) : 0; };
function breakWhy(r) {
  const e = r.melee; if (!e) return 'They are not in a fight'; if (r.kind === 'art') return 'The crew cannot get their engine away from a melee';
  if (r.garrison) return 'A garrison fights for its walls: there is nowhere to pull back to'; if (e.kind === 'cav' && r.kind !== 'cav') return 'Foot cannot outrun horse: fight on';
  return null;
}
function breakOff(r) {
  if (!live(r) || breakWhy(r)) return false; const e = r.melee, adv = meleeOdds(r), cost = r.kind === 'cav' && e.kind !== 'cav' ? BREAK.cavCost : 1;
  const ms = alive(r).filter(m => m.role !== 'gun'), n = Math.round(ms.length * clamp(BREAK.kill * adv, .02, BREAK.killMax) * cost);
  for (let i = 0; i < n; i++) kill(ms[Math.random() * ms.length | 0], 'melee', e);
  hurt(r, clamp(BREAK.shake * adv, 4, 24) * cost);
  for (const o of regs) if (o.melee === r) { o.melee = null; o.mEff = null; o.mu = null; o.charge = null; o.tx = o.x; o.ty2 = o.y; }
  r.mode = null; r.target = null; r.melee = null; r.mEff = null; r.mu = null; r.charge = null; r.dis = Math.max(r.dis || 0, BREAK.dis);
  const a = Math.atan2(r.y - e.y, r.x - e.x); r.tx = r.x + Math.cos(a) * BREAK.back; r.ty2 = r.y + Math.sin(a) * BREAK.back; r.tface = a + Math.PI; r.path = routeFor(r, r.tx, r.ty2); r.queue = []; r.recoil = 2;
  toast(r, `${r.short} break off from ${e.short}${n ? `, losing ${n} as they turn` : ''}`, r.side === 'ro');
  return true;
}
// Units that touch fight. Whenever men of two enemy units come within arm's reach, the one walking into the other
// strikes (the same shock as a charge), so nobody can march through the enemy just because neither had picked the
// other as a target. Friends pass through each other's ranks, but slowly (CONTACT.friend of their pace).
const CONTACT = { dx: 14, dy: 12, friend: .7, every: .1 };
let contactT = 0;
const heading = (r, o) => r.moving && ((r.tx - r.x) * (o.x - r.x) + (r.ty2 - r.y) * (o.y - r.y)) > 0;
function touching(a, b) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > regRadius(a) + regRadius(b) + 40) return false;
  const bs = alive(b);
  for (const m of alive(a)) for (const o of bs) if (Math.abs(o.x - m.x) < CONTACT.dx && Math.abs(o.y - m.y) < CONTACT.dy) return true;
  return false;
}
function checkContacts(dt) {
  if ((contactT += dt) < CONTACT.every) return; contactT = 0;
  const ok = r => r.state === 'ok' && !r.hidden && !(r.recoil > 0) && T >= (r.falling || 0);
  for (const a of regs) { if (!ok(a)) continue;
    for (const b of regs) {
      if (b.side === a.side || b.id < a.id || !ok(b) || a.melee === b || b.melee === a || (a.garrison && b.garrison) || !touching(a, b)) continue;
      // who strikes: the one walking into the other; failing that the one on the move; failing that the bolder
      const go = r => (r.moving || r.charge) && !r.garrison && r.kind !== 'art';
      let s = heading(a, b) && !heading(b, a) ? a : heading(b, a) && !heading(a, b) ? b : go(a) && !go(b) ? a : go(b) && !go(a) ? b : a.morale >= b.morale ? a : b;
      const free = r => !r.melee && !r.garrison && r.kind !== 'art';
      if (!free(s)) s = s === a ? b : a;
      if (!free(s)) continue;
      impact(s, s === a ? b : a);
    }
  }
}
let aiT = 0;
function aiPlan(me = 'ga') {
  const dir = me === 'ga' ? 1 : -1;
  const inf = regs.filter(r => r.side === me && !r.hidden && !r.ty.last && !r.ty.guard && (r.kind === 'line' || r.kind === 'skirm'));
  const blds = MAP.buildings.slice().sort((a, b) => (a.y - b.y) * dir);
  // the nearer half of the buildings get a garrison each, the rest of the foot goes for the places beyond
  const toHold = blds.slice(0, me === 'ga' ? 1 : 0);
  const free = inf.slice();
  for (const b of toHold) { free.sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)); const r = free.shift(); if (!r) break;
    r.ai = { ...(r.ai || {}), role: 'garrison', b, obj: MAP.objectives.find(o => o.buildings.includes(b)) }; }
  const far = MAP.objectives.slice().sort((a, b) => (b.y - a.y) * dir);
  free.forEach((r, i) => { r.ai = { ...(r.ai || {}), role: 'assault', obj: far[Math.floor(i / 2) % far.length] }; });
}
// one commander for either side: the French always, the British too in the preview
function aiTick(me = 'ga') {
  const foe = me === 'ga' ? 'ro' : 'ga', FW = me === 'ga' ? Math.PI / 2 : -Math.PI / 2, rearY = x => me === 'ga' ? MAP.gaRidgeY(x) - 60 : MAP.ridgeY(x) + 75;
  const ro = regs.filter(r => r.side === foe && r.state !== 'gone' && r.state !== 'rout' && !r.hidden);
  const mySpent = regs.filter(r => r.side === me && r.kind !== 'art' && (r.state === 'gone' || strength(r) < r.maxMen * .35)).length;
  if (!ro.length) return;
  if (me === 'ro') for (const r of regs) if (r.side === me && (DEMO || r.auto) && r.melee && r.kind === 'line' && (r.fat > 45 || r.morale < 55) && T - r.relT > RELIEF.wait) relieve(r, true);
  for (const r of regs) {
    if (T < (r.falling || 0)) continue;
    if (r.side === me && r.melee && r.state === 'ok' && (r.side !== 'ro' || DEMO || r.auto) && T - (r.mStart || 0) > BREAK.wait && r.morale < 45 && r.morale > 25 && meleeOdds(r) > 2.2) breakOff(r);
    if (r.side !== me || r.state === 'rout' || r.state === 'gone' || r.melee || r.rallyT > T) continue;
    const ai = r.ai || (r.ai = {});
    const own = r.side === 'ro' && !DEMO;   // one of yours, left to act alone or under an AI commander
    if (own) { if (!r.auto || TUT.active) continue; applyCommand(r, ai); }
    if (r.hidden) {
      if (T > D.guard * SZ.time || mySpent >= (size === 'skirmish' ? 2 : 3) || score[foe] > score[me] + 6) { r.hidden = false; ai.role = 'assault'; ai.obj = MAP.objectives.filter(o => o.holder === foe).sort((a, b) => b.value - a.value)[0] || MAP.objectives[0]; toast(r, 'The nobles join the fight!', true); }
      else continue;
    }
    const near = (pred, from = r) => ro.filter(pred).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
    // only Romans form an orbis against horse, and only when it is coming straight at them; Gauls stand and take it
    const foeCav = r.side === 'ro' && !r.ty.spears && ro.find(c => c.kind === 'cav' && c.charge === r && Math.hypot(c.x - r.x, c.y - r.y) < 260);
    if (strength(r) < r.maxMen * .65 && canReinforce(r)) reinforce(r);
    if (r.kind === 'art') {
      // a battery with nothing in sight for a while limbers up and moves closer
      const sees = ro.some(t => canSee(r, t) && Math.hypot(t.x - r.x, t.y - r.y) < (r.ty.range || 620) * (1 + TERR.crest));
      ai.idle = sees ? 0 : (ai.idle || 0) + .8;
      if (own && ai.anchor && !r.moving && Math.hypot(r.x - ai.anchor.x, r.y - ai.anchor.y) > 60) order(r, { type: 'move', x: ai.anchor.x, y: ai.anchor.y, face: FW });
      if (ai.idle > 20 && !r.moving && T > 60 && !(own && ai.anchor)) { const t = near(() => true); if (t) { const a = Math.atan2(t.y - r.y, t.x - r.x); order(r, { type: 'move', x: r.x + Math.cos(a) * 260, y: r.y + Math.sin(a) * 260, face: a }); ai.idle = 0; } }
      continue;
    }
    if (r.kind === 'cav') {
      ai.rest = (ai.rest || 0) - .8;
      ai.home = (own && ai.anchor) || ai.home || { x: r.x, y: r.y };
      if (r.charge || r.recoil > 0 || ai.rest > 0 || (!own && T < D.cav * SZ.time)) { if (!r.charge && r.recoil <= 0 && !r.moving && Math.hypot(r.x - ai.home.x, r.y - ai.home.y) > 30) order(r, { type: 'move', x: ai.home.x, y: ai.home.y, face: FW }); continue; }
      // look for men caught in the open: not in square, not behind walls or among trees, ideally shaken, busy or disordered
      const t = near(x => (x.kind === 'line' || x.kind === 'skirm' || x.kind === 'art' || x.kind === 'cav') && x.form !== 'square' && !x.garrison && !(x.ty.spears && !x.melee && !x.moving) && !MAP.isWood(x.x, x.y) && !MAP.isBuilt(x.x, x.y)
        && (x.kind === 'cav' ? x.charge || x.morale < 60 : x.morale < 80 || x.dis > 0 || T - (x.lastFired || 0) < 6 || x.kind === 'art' || x.melee) && Math.hypot(x.x - r.x, x.y - r.y) < 1000 && (!own || !ai.anchor || Math.hypot(x.x - ai.anchor.x, x.y - ai.anchor.y) < 500));
      if (t && r.morale > 55) { order(r, { type: 'charge', target: t }); ai.rest = 24; toast(t, `${r.short} charging ${t.short}!${t.kind === 'line' ? ' Turn to face them, or form the orbis (Q)' : ''}`, true); }
      continue;
    }
    // foot: line, grenadiers, voltigeurs and the Guard
    if (T < (ai.delay || 0) * D.delay) continue;
    // the third line kneels and waits until the other two give way; the chief's guard stays by him until his host is in trouble
    if (!own && (r.ty.last || r.ty.guard) && !ai.called) {
      const call = r.ty.last ? lastLine() : T > D.guard * SZ.time || mySpent >= (size === 'skirmish' ? 2 : 3) || (r.lastHit > 0 && T - r.lastHit < 6);
      if (!call) continue; ai.called = true; ai.role = 'assault'; ai.obj = MAP.objectives.filter(o => o.holder === foe).sort((a, b) => b.value - a.value)[0] || MAP.objectives[0];
      toast(r, r.ty.last ? 'It has come to the triarii!' : `${r.short} close in round their chief and charge!`, true);
    }
    const inWood = MAP.isWood(r.x, r.y);
    if (foeCav && !r.garrison && !inWood && r.kind === 'line' && r.form !== 'square') { setForm(r, 'square'); ai.sq = T; continue; }
    if (r.form === 'square') { if (!foeCav && T - (ai.sq || 0) > 5) setForm(r, 'column'); else continue; }
    if (r.garrison) { // hold the walls, and only leave if the place is lost and there's nothing near to shoot
      if (ai.role !== 'garrison') ai.role = 'garrison';
      continue;
    }
    if (ai.role === 'garrison') {
      const b = ai.b;
      if (b && !b.holder) { if (r.wantG !== b || (!r.moving && T - (ai.gT || 0) > 4)) { ai.gT = T; if (r.kind === 'line' && r.form !== 'column') setForm(r, 'column'); order(r, { type: 'garrison', b }); } continue; }
      ai.role = 'assault'; if (b && b.holder && b.holder.side === foe) ai.t = b.holder;
    }
    // a regiment that is badly cut up and shaken falls back towards its own ridge to take on drafts
    if (ai.refit) { if (strength(r) >= r.maxMen * .7 && r.morale > 75 || (reserves[me] <= 0 && r.morale > 85)) ai.refit = false; else { if (!r.moving && Math.abs(r.y - rearY(r.x)) > 60) order(r, { type: 'move', x: r.x, y: rearY(r.x), face: FW }); continue; } }
    if (strength(r) < r.maxMen * .45 && r.morale < 60 && !r.charge) { ai.refit = true; ai.t = null; continue; }
    // told to hold (or to keep with the group it supports): keep to the spot, face the enemy, fight back, and go
    // back to the spot rather than chase
    if (own && (ai.role === 'hold' || ai.role === 'support')) {
      const A = ai.anchor || (ai.anchor = { x: r.x, y: r.y }), reach = ai.role === 'support' ? 380 : 280, away = Math.hypot(r.x - A.x, r.y - A.y);
      const t = near(x => Math.hypot(x.x - A.x, x.y - A.y) < reach + 120 && Math.hypot(x.x - r.x, x.y - r.y) < reach);
      if (away > reach) { if (!r.moving || Math.hypot(r.tx - A.x, r.ty2 - A.y) > 40) { if (r.kind === 'line' && r.form !== 'column') setForm(r, 'column'); order(r, { type: 'move', x: A.x, y: A.y, face: FW }); } continue; }
      if (t) {
        const a = Math.atan2(t.y - r.y, t.x - r.x), d = Math.hypot(t.x - r.x, t.y - r.y), turn = Math.abs(Math.atan2(Math.sin(r.face - a), Math.cos(r.face - a)));
        if (r.kind === 'line' && r.form === 'column' && !r.forming && !inWood) { setForm(r, 'line'); order(r, { type: 'move', x: r.x, y: r.y, face: a }); }
        else if (!r.moving && !r.charge && turn > .6) order(r, { type: 'move', x: r.x, y: r.y, face: a });
        if (r.kind === 'line' && !r.charge && d < 150 && r.morale > 55 && (r.fat || 0) < 40 && T >= (r.noCharge || 0) && t.kind !== 'cav' && !t.garrison) order(r, { type: 'charge', target: t });
        if (r.kind === 'skirm' && d < 110 && !r.moving) { const b2 = a + Math.PI; order(r, { type: 'move', x: r.x + Math.cos(b2) * 90, y: r.y + Math.sin(b2) * 90, face: a }); }
        continue;
      }
      if (away > 45) { if (!r.moving || Math.hypot(r.tx - A.x, r.ty2 - A.y) > 40) order(r, { type: 'move', x: A.x, y: A.y, face: FW }); }
      else if (r.kind === 'line' && r.form === 'column' && !r.moving && !r.forming) { setForm(r, 'line'); order(r, { type: 'move', x: r.x, y: r.y, face: FW }); }
      continue;
    }
    // assault: fight whoever holds or guards our place; with nobody there, take it
    const o = ai.obj || MAP.objectives[0];
    let t = ai.t && ai.t.state !== 'gone' && ai.t.state !== 'rout' && Math.hypot(ai.t.x - r.x, ai.t.y - r.y) < 900 ? ai.t : null;
    if (!t) t = near(x => x.kind !== 'cav' && !x.garrison && Math.hypot(x.x - r.x, x.y - r.y) < 420) || near(x => x.kind !== 'cav' && Math.hypot(x.x - o.x, x.y - o.y) < o.r + 320, o) || near(x => x.kind !== 'cav' && Math.hypot(x.x - r.x, x.y - r.y) < 420);
    ai.t = t;
    // deep water between us: march for him, which means by the nearest crossing, and think again on the far bank
    if (t && MAP.wet(r.x, r.y, t.x, t.y) && Math.hypot(t.x - r.x, t.y - r.y) > (r.kind === 'skirm' ? 150 : 40)) {
      if (!r.charge && (!r.moving || T - (ai.xT ?? -99) > 10)) { ai.xT = T; if (r.kind === 'line' && r.form !== 'column') setForm(r, 'column'); order(r, { type: 'move', x: t.x, y: t.y }); }
      continue; }
    if (!t) {
      if (o.spot && Math.hypot(o.x - r.x, o.y - r.y) < 90) { ai.role = 'hold'; ai.anchor = { x: r.x, y: r.y }; continue; }   // the place you showed: there, so hold it
      const freeB = o.buildings.find(b => !b.holder);
      if (o.holder === me && Math.hypot(o.x - r.x, o.y - r.y) < o.r) {
        // ours already: garrison an empty building, or move on to the next place the British hold
        if (freeB) { order(r, { type: 'garrison', b: freeB }); continue; }
        const next = MAP.objectives.filter(q => q.holder !== me).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0];
        if (next) ai.obj = next; else if (!r.moving) order(r, { type: 'move', x: r.x, y: r.y, face: FW });
        continue;
      }
      if (freeB && Math.hypot(o.x - r.x, o.y - r.y) < o.r + 200) { order(r, { type: 'garrison', b: freeB }); continue; }
      if (!r.moving || Math.hypot(r.tx - o.x, r.ty2 - o.y) > 80) { if (r.kind === 'line' && r.form !== 'column') setForm(r, 'column'); order(r, { type: 'move', x: o.x + rnd(-40, 40), y: o.y + rnd(-40, 40) }); }
      continue;
    }
    const d = Math.hypot(t.x - r.x, t.y - r.y), want = r.kind === 'skirm' ? 130 : 215;
    // attack together: wait just out of musket range until a partner with the same objective has caught up
    const mates = regs.filter(q => q !== r && q.side === me && q.ai && q.ai.obj === o && q.ai.role === 'assault' && !q.ai.refit && q.state === 'ok' && !q.hidden && q.kind === 'line');
    const lag = mates.length && mates.every(q => Math.hypot(t.x - q.x, t.y - q.y) > d + 180);
    if (r.kind === 'line' && lag && d < 560 && d > 330 && T - (ai.waitT ??= T) < 45) { if (r.moving) order(r, { type: 'move', x: r.x, y: r.y, face: Math.atan2(t.y - r.y, t.x - r.x) }); continue; }
    if (!lag) ai.waitT = null;
    if (d > want + 35) {
      if (r.kind === 'line' && r.form !== 'column') setForm(r, 'column');
      const a = Math.atan2(t.y - r.y, t.x - r.x), gx0 = t.x - Math.cos(a) * want, gy0 = t.y - Math.sin(a) * want, hide = r.kind === 'skirm' && MAP.nearestWood(gx0, gy0, 100), gx = hide ? hide.x : gx0, gy = hide ? hide.y : gy0; // light troops throw from cover where there is any
      if (!r.moving || Math.hypot(r.tx - gx, r.ty2 - gy) > 60) order(r, { type: 'move', x: gx, y: gy, face: a });
    } else if (r.kind === 'line') {
      if (r.form !== 'line' && !r.forming && !inWood && !MAP.onPath(r.x, r.y)) { setForm(r, 'line'); r.files = 0; order(r, { type: 'move', x: r.x, y: r.y, face: Math.atan2(t.y - r.y, t.x - r.x) }); }
      const walls = !!t.garrison;
      if (ai.ffWith !== t) { ai.ffWith = t; ai.ffT = T; }
      // catch their breath, shout at the enemy for a few seconds, then in (walls want more nerve)
      const go = r.fat < 30 && r.morale > (walls ? 60 : 45) && T - ai.ffT > (walls ? 10 : me === 'ga' ? 3 : 1);
      if (!r.charge && go && T >= r.noCharge) { order(r, { type: 'charge', target: t }); toast(t, me === 'ga' ? `${r.short} rush ${walls ? t.garrison.name : t.short}!` : `${r.short} advance on ${walls ? t.garrison.name : t.short}`, true); }
    } else if (r.kind === 'skirm' && d < 95 && t.kind !== 'skirm' && !r.moving) { // light troops give ground rather than be caught
      const a = Math.atan2(r.y - t.y, r.x - t.x); const bx = r.x + Math.cos(a) * 110, by = r.y + Math.sin(a) * 110, hide = MAP.nearestWood(bx, by, 80); order(r, { type: 'move', x: hide ? hide.x : bx, y: hide ? hide.y : by, face: a + Math.PI });
    }
  }
}

// ---------------- setting up the battle ----------------
function setup() {
  SZ = SIZES[size]; WW = SZ.W; WH = SZ.H; TERR.limit = SZ.limit;
  document.querySelectorAll('.size button[data-s]').forEach(x => { x.classList.toggle('on', x.dataset.s === size); x.setAttribute('aria-pressed', x.dataset.s === size); });
  D = DIFFS[diff]; startReserves(); endHold = { ro: 0, ga: 0 };
  regs = []; figs = []; bodies = []; fx = []; smoke = []; darts = []; T = 0; over = false; aiT = 0; props = []; seen.clear();
  score = { ro: 0, ga: 0 }; scoreT = 0; group = new Set();
  // a fixed field for testing or sharing: add ?seed=123 to the address
  const seedQ = forcedSeed || +new URLSearchParams(location.search).get('seed');
  const seedN = seedQ || (Math.random() * 2 ** 31 | 0);
  groundNow = forcedSeed ? 'country' : groundPick === 'random' ? DEAL[seedN % DEAL.length] : groundPick;
  document.querySelectorAll('.ground button').forEach(x => { x.classList.toggle('on', x.dataset.g === groundPick); x.setAttribute('aria-pressed', x.dataset.g === groundPick); });
  buildTerrain(seedN, { ground: groundNow }); bloodC = mk(WW, WH); bctx = bloodC.getContext('2d'); wearReset();
  const N = -Math.PI / 2, S = Math.PI / 2, cx = WW / 2, gy = x => MAP.ridgeY(x), fy = x => MAP.gaRidgeY(x);
  const roR = (type, name, n, dx, dy, brig, short, o = {}) => addReg('ro', type, name, n, cx + dx, gy(cx + dx) + dy, N, { short, brig, ...o });
  const gaR = (type, name, n, dx, dy, short, o = {}) => addReg('ga', type, name, n, cx + dx, fy(cx + dx) + dy, S, { short, ...o });
  if (size === 'grand') {
  // the grand battle: a legion in its three lines, eight maniples of hastati with eight of principes behind the
  // gaps and four companies of velites in front, against fourteen warbands and five bands of gaesatae (the king's
  // band held back). The Gauls bring about a fifth more men, as in the skirmish, so the numbers stay as fair.
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
  ORD.forEach((o, i) => roR('ro_hast', `${o} maniple of hastati`, 24, -1050 + i * 300, 20, 'Hastati', `${o} hastati`));
  ORD.forEach((o, i) => roR('ro_prin', `${o} maniple of principes`, 24, -900 + i * 300, 135, 'Principes', `${o} principes`));
  ['1st', '2nd', '3rd', '4th'].forEach((o, i) => roR('ro_vel', `${o} company of velites`, 14, -900 + i * 600, -110, 'Velites', `${o} velites`));
  const TR = ['Insubres', 'Boii', 'Taurisci', 'Lingones', 'Cenomani', 'Senones', 'Anares', 'Libicii', 'Salluvii', 'Laevi', 'Vertamacori', 'Orobii', 'Lepontii', 'Euganei'];
  TR.forEach((n, i) => gaR('ga_band', `Warband of the ${n}`, 30, -1660 + i * 255, -20, `the ${n}`, { ai: { delay: 2 + (i * 7) % 11 } }));
  [-700, 0, 700, -1350].forEach((x, i) => gaR('ga_gaes', i < 3 ? `The gaesatae, ${['left', 'centre', 'right'][i]}` : 'The gaesatae, far left', 24, x, i < 3 ? 100 : 60, i < 3 ? `the ${['left', 'centre', 'right'][i]} gaesatae` : 'the far left gaesatae', { ai: { delay: i < 3 ? 0 : 16 } }));
  // the third line; horse on each wing (in a forest, more light troops instead); scorpios between the lines
  ['1st', '2nd', '3rd', '4th'].forEach((o, i) => roR('ro_tri', `${o} maniple of triarii`, 14, -750 + i * 500, 220, 'Triarii', `${o} triarii`, { form: 'line' }));
  if (groundNow !== 'forest') [[-1440, 40, 'left', '1st'], [-1330, 160, 'left', '2nd'], [1330, 160, 'right', '3rd'], [1440, 40, 'right', '4th']].forEach(([x, y, w, o]) => roR('ro_eq', `${o} turma of equites, ${w} wing`, 8, x, y, 'Equites', `${o} equites`));
  [-500, 500].forEach((x, i) => roR('ro_scorp', `${i ? '2nd' : '1st'} battery of scorpios`, 3, x, 80, 'Scorpios', `the ${i ? '2nd' : '1st'} scorpios`));   // three engines and their crews each
  gaR('ga_sold', 'The soldurii of Aneroestes', 18, 120, -170, 'Aneroestes\'s soldurii'); gaR('ga_sold', 'The soldurii of Concolitanus', 14, -1200, -120, 'Concolitanus\'s soldurii');
  [0, 1, 2].forEach(i => gaR('ga_spear', `Spearmen of the ${['Boii', 'Insubres', 'Taurisci'][i]}`, 26, -1000 + i * 1000, 105, `the ${['Boian', 'Insubrian', 'Tauriscan'][i]} spearmen`, { ai: { delay: 6 + i * 3 } }));
  if (groundNow !== 'forest') [[-1560, 'Boian'], [1500, 'Insubrian'], [1380, 'Tauriscan']].forEach(([x, n], i) => gaR('ga_horse', `Noble horse of the ${['Boii', 'Insubres', 'Taurisci'][i]}`, 10, x, i === 2 ? -120 : 0, `the ${n} horse`));
  // light troops: a few with any army, twice as many on both sides where there are trees to fight from
  [-1250, -300, 520, 1300].slice(0, groundNow === 'forest' ? 4 : 3).forEach((x, i) => gaR('ga_jav', `Javelin men of the ${['Boii', 'Insubres', 'Senones', 'Lepontii'][i]}`, 14, x, 170, `the ${['Boian', 'Insubrian', 'Senonian', 'Lepontian'][i]} javelins`, { ai: { delay: 0 } }));
  if (groundNow === 'forest') ['5th', '6th'].forEach((o, i) => roR('ro_vel', `${o} company of velites`, 14, -600 + i * 1200, -130, 'Velites', `${o} velites`));
  gaR('ga_gaes', 'The second gaesatae', 24, -160, -140, 'the second gaesatae', { ai: { delay: 30 } });
  } else {
  // three maniples of hastati with three of principes behind the gaps, and a screen of velites
  roR('ro_hast', '1st maniple of hastati', 24, -210, 20, 'Hastati', '1st hastati');
  roR('ro_hast', '2nd maniple of hastati', 24, 0, 20, 'Hastati', '2nd hastati');
  roR('ro_hast', '3rd maniple of hastati', 24, 210, 20, 'Hastati', '3rd hastati');
  roR('ro_prin', '1st maniple of principes', 24, -105, 135, 'Principes', '1st principes');
  if (groundNow === 'forest') { // among trees both sides trade a unit of heavy foot for more light troops
    roR('ro_vel', '1st company of velites', 14, -230, -110, 'Velites', '1st velites'); roR('ro_vel', '2nd company of velites', 14, 0, -120, 'Velites', '2nd velites'); roR('ro_vel', '3rd company of velites', 14, 230, -110, 'Velites', '3rd velites');
  } else { roR('ro_prin', '2nd maniple of principes', 24, 105, 135, 'Principes', '2nd principes'); roR('ro_vel', 'Velites', 14, 0, -110, 'Velites', 'the velites'); }
  // the third line, half the size of the others; a squadron of horse on each wing; and a battery of two scorpios just behind the line
  roR('ro_tri', 'Triarii', 14, 0, 225, 'Triarii', 'the triarii');
  if (groundNow === 'forest') { roR('ro_vel', '4th company of velites', 14, 440, -60, 'Velites', '4th velites'); }
  else { roR('ro_eq', '1st turma of equites, left wing', 6, -430, 90, 'Equites', '1st equites'); roR('ro_eq', '2nd turma of equites, right wing', 6, 430, 90, 'Equites', '2nd equites'); roR('ro_scorp', 'Battery of scorpios', 2, 300, 85, 'Scorpios', 'the scorpios'); }
  gaR('ga_sold', 'The soldurii of Aneroestes', 14, 60, -190, 'Aneroestes\'s soldurii');
  gaR('ga_spear', 'Spearmen of the Cenomani', groundNow === 'forest' ? 16 : 22, 280, 95, 'the Cenoman spearmen', { ai: { delay: 5 } });
  if (groundNow !== 'forest') gaR('ga_horse', 'Noble horse of the Insubres', 8, -540, 20, 'the Insubrian horse');
  gaR('ga_band', 'Warband of the Insubres', 30, -420, -20, 'the Insubres', { ai: { delay: 6 } });
  gaR('ga_band', 'Warband of the Boii', 30, -140, -20, 'the Boii', { ai: { delay: 3 } });
  gaR('ga_band', 'Warband of the Taurisci', 30, 140, -20, 'the Taurisci', { ai: { delay: 3 } });
  if (groundNow === 'forest') ['Boii', 'Insubres', 'Senones'].forEach((n, i) => gaR('ga_jav', `Javelin men of the ${n}`, 14, -300 + i * 300, 130, `the ${['Boian', 'Insubrian', 'Senonian'][i]} javelins`, { ai: { delay: 0 } }));
  else { gaR('ga_band', 'Warband of the Lingones', 18, 420, -20, 'the Lingones', { ai: { delay: 8 } }); gaR('ga_jav', 'Javelin men of the Boii', 12, -300, 120, 'the Boian javelins', { ai: { delay: 0 } }); gaR('ga_jav', 'Javelin men of the Senones', 12, 300, 120, 'the Senonian javelins', { ai: { delay: 0 } }); }   // the second band answers the second scorpio
  gaR('ga_gaes', 'The gaesatae', 24, 0, 100, 'the gaesatae', { ai: { delay: 0 } });
  if (groundNow !== 'forest') gaR('ga_gaes', 'The second gaesatae', 24, -160, -120, 'the second gaesatae', { ai: { delay: 24 } });
  }
  if (DEMO) for (const r of regs) if (r.side === 'ro' && r.kind === 'line') r.ai = { delay: r.type === 'ro_prin' ? 22 : 12 };
  aiPlan('ga'); if (DEMO) aiPlan('ro');
  initStrip();
  sel = regs.find(r => r.short === '2nd hastati') || regs[0]; group = new Set([sel]); follow = true; cam.x = sel.x; cam.y = sel.y - 120;
  buildCards();
}

// ---------------- camera, lens and drawing ----------------
const view = $('view'), vctx = view.getContext('2d');
let W = 0, H = 0, cam = { x: 900, y: 900, z: 1.55 }, sceneC, sctx, shC, shctx;
let Q = 1, SW = 0, SH = 0, quality = 'auto';
function resize() {
  W = innerWidth; H = innerHeight; view.width = W; view.height = H;
  // big screens start a little lower: the lens blurs most of the picture anyway
  if (quality === 'auto' && !resize.done) { Q = W * H > 1.6e6 ? .8 : 1; resize.done = true; }
  sizeBuffers();
}
function sizeBuffers() {
  SW = Math.round(W * Q); SH = Math.round(H * Q);
  sceneC = mk(SW, SH); sctx = sceneC.getContext('2d'); shC = mk(Math.ceil(SW / 2), Math.ceil(SH / 2)); shctx = shC.getContext('2d');
  lightC = mk(Math.max(2, Math.ceil(SW / 8)), Math.max(2, Math.ceil(SH / 8))); lctx = lightC.getContext('2d'); if (!glowBlob) makeGlow();
  initGL();
}
const w2s = (x, y) => ({ x: (x - cam.x) * cam.z * Q + SW / 2, y: (y - cam.y) * cam.z * Q + SH / 2 });
const w2v = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 });
const v2w = (x, y) => ({ x: cam.x + (x - W / 2) / cam.z, y: cam.y + (y - H / 2) / cam.z });
function clampCam() { const hw = W / (2 * cam.z), hh = H / (2 * cam.z); cam.x = clamp(cam.x, Math.min(hw, WW / 2), Math.max(WW - hw, WW / 2)); cam.y = clamp(cam.y, Math.min(hh, WH / 2), Math.max(WH - hh, WH / 2)); }
let smokeBlob;
function makeSmokeBlob() { smokeBlob = mk(64, 64); const g = smokeBlob.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(206,202,194,1)'); gr.addColorStop(.55, 'rgba(190,186,178,.62)'); gr.addColorStop(1, 'rgba(180,176,168,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }

function drawScene() {
  const z = cam.z * Q, ctx = sctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  const sw = SW / z, sh = SH / z; ctx.fillStyle = '#5d6a3a'; ctx.fillRect(0, 0, SW, SH);
  ctx.drawImage(bg, cam.x - sw / 2, cam.y - sh / 2, sw, sh, 0, 0, SW, SH);
  ctx.drawImage(bloodC, cam.x - sw / 2, cam.y - sh / 2, sw, sh, 0, 0, SW, SH);
  const inView = (x, y, m = 120) => { const v = w2s(x, y); return v.x > -m && v.x < SW + m && v.y > -m && v.y < SH + m * 1.5; };
  // cast shadows
  if (lens.sun) {
    shctx.setTransform(1, 0, 0, 1, 0, 0); shctx.clearRect(0, 0, shC.width, shC.height); shctx.imageSmoothingEnabled = false;
    shctx.drawImage(propShadow, (cam.x - sw / 2) / 2, (cam.y - sh / 2) / 2, sw / 2, sh / 2, 0, 0, shC.width, shC.height);
    for (const m of figs) { if (!m.alive || m.reg.hidden || !inView(m.x, m.y)) continue; const v = w2s(m.x, m.y); drawSprite(shctx, m.key, m.anim, m.dir, m.t, v.x / 2, v.y / 2, z / 2, null, true, m); }
    shctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .4; ctx.drawImage(shC, 0, 0, SW, SH); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  }
  // bodies first (on the ground), then everything standing sorted by depth
  for (const m of bodies) { if (!inView(m.x, m.y)) continue; const v = w2s(m.x, m.y); drawSprite(ctx, m.key, m.anim, m.dir, m.t, v.x, v.y, z, m.deadT > 120 ? .6 : null, false, m); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const list = [];
  for (const p of props) if (inView(p.x, p.y)) list.push({ y: p.y, p });
  for (const m of figs) if (m.alive && inView(m.x, m.y)) list.push({ y: m.y, m });
  for (const r of regs) if (r.off && r.off.alive && !r.hidden && r.kind !== 'cav' && r.kind !== 'art' && inView(r.off.x, r.off.y)) list.push({ y: r.off.y + .1, flag: r });
  if (torchesOn()) { for (const r of regs) if (!r.hidden && r.state !== 'gone') for (const t of torchesOf(r)) if (inView(t.x, t.y)) list.push({ y: t.y, torch: t });
    for (const l of lamps) if (SIDES.includes(l.o.holder) && inView(l.x, l.y)) list.push({ y: l.y, torch: l }); }
  for (const f of fires) if (inView(f.x, f.y)) list.push({ y: f.y + 2, fire: f });
  list.sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o.m) { if (o.m.reg.hidden) continue; const v = w2s(o.m.x, o.m.y); drawSprite(ctx, o.m.key, o.m.anim, o.m.dir, o.m.t, v.x, v.y - stepBob(o.m) * z, z, null, false, o.m); }
    else if (o.flag) drawFlag(ctx, o.flag);
    else if (o.torch) drawTorch(ctx, o.torch, z);
    else if (o.fire) { const v = w2s(o.fire.x, o.fire.y); ctx.setTransform(z, 0, 0, z, Math.round(v.x), Math.round(v.y)); drawFire(ctx, 0, 0, 13 * o.fire.s, 17 * o.fire.s); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    else { const p = o.p, v = w2s(p.x, p.y);
      if (p.kind === 'house') { const L = houseLook(p), d = p.b.dmg * p.k; drawSprite(ctx, p.spr, L.anim, p.dir, L.t, v.x, v.y, z);
        // shot holes and blown-in windows, then flames licking out while it burns
        if (d >= 18 && L.f < 3) { ctx.setTransform(z, 0, 0, z, Math.round(v.x), Math.round(v.y));
          // shot holes with splintered rims, and scorch where fire has caught
          for (let i = 0; i < Math.min(7, Math.floor(d / 11)); i++) { const h = p.holes[i]; ctx.fillStyle = '#d9cfb6'; ctx.beginPath(); ctx.ellipse(h.x + .4, h.y + .4, h.r * 1.5, h.r * 1.2, 0, 0, 7); ctx.fill();
            ctx.fillStyle = '#120b06'; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r * 1.2, h.r, 0, 0, 7); ctx.fill(); }
          if (d >= 45) { ctx.fillStyle = 'rgba(20,14,8,.45)'; ctx.beginPath(); ctx.ellipse(-2, -26, 10, 6, 0, 0, 7); ctx.fill(); } }
        if (p.b.fireT > 0 && L.f >= 4 && L.f <= 8) { ctx.setTransform(z, 0, 0, z, Math.round(v.x), Math.round(v.y)); drawFire(ctx, -1, L.f >= 6 ? -10 : -20, 22, L.f >= 6 ? 12 : 14); }
        ctx.setTransform(1, 0, 0, 1, 0, 0); }
      else { ctx.setTransform(z, 0, 0, z, Math.round(v.x), Math.round(v.y)); ctx.drawImage(p.t.c, -p.t.ox, -p.t.oy);
        if (p.fire > 0) drawFire(ctx, -p.t.ox + p.t.c.width / 2 - 2, -p.t.oy + p.t.c.height * .62, p.t.c.width * .7, p.t.c.height * .55);
        ctx.setTransform(1, 0, 0, 1, 0, 0); } }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawDarts(ctx, z);
  // engine shot
  // flashes and dust
  for (const f of fx) { const v = w2s(f.x, f.y);
    if (f.k === 'flash') { ctx.fillStyle = `rgba(255,${f.big ? 200 : 235},${f.big ? 90 : 150},${1 - f.t / f.life})`; ctx.beginPath(); ctx.arc(v.x, v.y, (f.big ? 5 : 1.8) * z, 0, 7); ctx.fill(); }
    if (f.k === 'chip') { const vv = w2s(f.x, f.y - f.z); ctx.fillStyle = '#b89c6a'; const s = Math.max(1, 1.2 * z); ctx.fillRect(vv.x - s / 2, vv.y - s / 2, s, s); }
    if (f.k === 'drop') { const vv = w2s(f.x, f.y - f.z); ctx.fillStyle = BLOOD[2]; const s = Math.max(1, f.r * z); ctx.fillRect(vv.x - s / 2, vv.y - s / 2, s, s); }
    if (f.k === 'burst') { const p = f.t / f.life; ctx.globalAlpha = 1 - p;
      for (let i = 0; i < 9; i++) { const a = f.ang + (i - 4) * .3, d = (3 + p * 12 * f.s) * z * (.6 + (i % 3) * .25); ctx.fillStyle = BLOOD[i % 4];
        const s = (2.2 - p * 1.5) * z * (.6 + f.s * .25); ctx.fillRect(v.x + Math.cos(a) * d - s / 2, v.y + Math.sin(a) * d * .6 - s / 2 - p * 4 * z, s, s); }
      ctx.globalAlpha = 1; }
    if (f.k === 'dust') { const p = f.t / f.life; ctx.fillStyle = `rgba(110,86,56,${(1 - p) * .8})`; for (let i = 0; i < f.n; i++) { const a = i / f.n * 6.28; ctx.fillRect(v.x + Math.cos(a) * p * 9 * z, v.y - Math.abs(Math.sin(a)) * p * 14 * z + p * p * 10 * z, 2 * z, 2 * z); } }
  }
  // powder smoke
  for (const s of smoke) { if (!inView(s.x, s.y, 200)) continue; const v = w2s(s.x, s.y), r = s.r * z, a = s.a * (1 - s.t / s.life) * Math.min(1, s.t * 6);
    ctx.globalAlpha = a; ctx.drawImage(smokeBlob, v.x - r, v.y - r, r * 2, r * 2); }
  ctx.globalAlpha = 1;
}
// ---------------- torches and firelight ----------------
// One or two torches go with every unit, held up from somewhere inside the ranks: each keeps near one man, and when
// he falls it passes to another. Places that are held have a pair standing at them. The light itself is a small
// picture of glows (lightC), an eighth of the screen's size, which the lens uses to lift the night where it falls.
// Looks only: nobody sees or shoots any better by them.
const TORCH = { when: 'night', reach: 125, held: 120, fire: 165, blaze: 190, flash: 70 };
const torchesOn = () => TORCH.when === 'always' || (TORCH.when === 'night' && lens.grim);
let glowBlob = null, warmBlob = null, lightC = null, lctx = null;
function makeGlow() {
  const blob = stops => { const c = mk(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([k, col]) => r.addColorStop(k, col)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; };
  glowBlob = blob([[0, 'rgba(255,255,255,.95)'], [.18, 'rgba(255,255,255,.72)'], [.45, 'rgba(255,255,255,.3)'], [.75, 'rgba(255,255,255,.08)'], [1, 'rgba(255,255,255,0)']]);
  warmBlob = blob([[0, 'rgba(255,196,96,.75)'], [.25, 'rgba(255,138,40,.34)'], [1, 'rgba(255,90,20,0)']]);
}
const flick = k => stillGrain ? 1 : .88 + .08 * Math.sin(performance.now() / 91 + k * 2.1) + .06 * Math.sin(performance.now() / 47 + k * 5.3);
let lamps = [], fires = [];
// the standing torches of each place, and the fires that always burn: camps, a grove's pit, the assembly ground's hearth
function placeLamps() {
  lamps = []; fires = MAP.scenery.filter(q => q.k === 'campfire').map(q => ({ x: q.x, y: q.y, s: 1 }));
  for (const q of MAP.groves) if (q.sacred) fires.push({ x: q.x + 12, y: q.y + 6, s: .7 });
  for (const q of MAP.squares) if (q.earth) fires.push({ x: q.x, y: q.y + 4, s: .7 });
  for (const o of MAP.objectives) { const b = o.buildings[0], spots = b ? [[b.x - b.w * .3, b.y + b.h / 2 + 7], [b.x + b.w * .3, b.y + b.h / 2 + 7]] : [[o.x - 46, o.y + 14], [o.x + 46, o.y + 14]];
    for (const [x, y] of spots) if (MAP.at(x, y) !== G.WATER) lamps.push({ o, x, y, k: x }); }
}
// where a unit's torches are now, moving smoothly from hand to hand
function torchesOf(r) {
  const ms = alive(r).filter(m => m.role !== 'gun'); if (!ms.length) return [];
  const want = ms.length >= 14 ? 2 : 1; r.torch ??= []; if (r.torch.length > want) r.torch.length = want;
  for (let i = 0; i < want; i++) { let t = r.torch[i];
    if (!t) t = r.torch[i] = { m: null, k: r.id * 3 + i * 7 };
    if (!t.m || !t.m.alive) { const l = LAT(r.face), side = m => m.x * l.x + m.y * l.y, by = ms.slice().sort((p, q) => side(p) - side(q)); t.m = by[Math.floor(by.length * (want === 1 ? .5 : i ? .78 : .22))]; }   // a man well in from each end of the line
    const x = t.m.x + 4, y = t.m.y - 2; if (t.x === undefined || Math.hypot(x - t.x, y - t.y) > 160) { t.x = x; t.y = y; } else { t.x += (x - t.x) * .16; t.y += (y - t.y) * .16; } }
  return r.torch;
}
function drawTorch(ctx, t, z) {
  const v = w2s(t.x, t.y); drawSprite(ctx, 'torch', 'idle', 0, stillGrain ? 0 : performance.now() + t.k * 137, v.x, v.y, z);
  const r = 26 * z * flick(t.k), y = v.y - 44 * US * z; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(warmBlob, v.x - r, y - r, r * 2, r * 2); ctx.restore();
}
function drawLight() {
  if (!lightC || !lctx) return; const K = 8, z = cam.z * Q / K; lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.fillStyle = '#000'; lctx.fillRect(0, 0, lightC.width, lightC.height);
  lctx.globalCompositeOperation = 'lighter';
  const put = (x, y, r, a) => { const v = w2s(x, y), rr = r * z; if (v.x < -r * z * K || v.x > SW + r * z * K || v.y < -r * z * K || v.y > SH + r * z * K) return; lctx.globalAlpha = clamp(a, 0, 1); lctx.drawImage(glowBlob, v.x / K - rr, v.y / K - rr * .8, rr * 2, rr * 1.6); };
  if (torchesOn()) { for (const r of regs) if (r.torch && r.state !== 'gone' && !r.hidden) for (const t of r.torch) put(t.x, t.y - 14, TORCH.reach, .72 * flick(t.k)); for (const l of lamps) if (SIDES.includes(l.o.holder)) put(l.x, l.y - 14, TORCH.held, .72 * flick(l.k)); }
  for (const f of fires) put(f.x, f.y - 6, TORCH.fire * f.s, .95 * flick(f.x));
  for (const b of MAP.buildings) if (b.fireT > 0) put(b.x, b.y, TORCH.blaze, .95 * flick(b.x));
  for (const f of fx) if (f.k === 'flash') put(f.x, f.y, TORCH.flash * (f.big ? 3 : 1), (1 - f.t / f.life) * .6);
  lctx.globalAlpha = 1;
}
// Each unit's standard: a Roman signum (a gilt hand over silver discs, with a small red banner) or a Gallic
// boar on a pole with streamers in the band's own colour.
const BAND = ['#2f6a50', '#2c4c82', '#8a2a3a', '#a4672e', '#4a3a78', '#5c7a2e'];
function drawFlag(ctx, r) {
  const z = cam.z * Q * US, o = r.off, l = LAT(r.face), x = o.x + l.x * 8 * US, y = o.y + l.y * 8 * US, v = w2s(x, y), top = 58, t = performance.now() / 260;
  ctx.setTransform(z, 0, 0, z, Math.round(v.x), Math.round(v.y)); const px = (c, X, Y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(X, Y, w, h); };
  px('#4a3520', 0, -top, 1, top); px('#7a5a36', 0, -top, .4, top);
  if (r.side === 'ro') {
    px('#c79a3e', -1, -top - 5, 3, 4); px('#e3c069', -1, -top - 7, 1, 2); px('#e3c069', 0, -top - 8, 1, 3); px('#e3c069', 1, -top - 7, 1, 2); // the open hand
    px('#7a5a36', -6, -top + 1, 13, 1); px('#c79a3e', -7, -top + 1, 1, 2); px('#c79a3e', 7, -top + 1, 1, 2);
    for (let i = 0; i < 11; i++) { const h = 9 + Math.round(Math.sin(t * .8 + i * .6) * .7); px(i % 5 === 2 ? '#7e1a1e' : '#a3242a', -5 + i, -top + 2, 1, h); px('#d6b04a', -5 + i, -top + 2 + h, 1, 1); }
    for (let k = 0; k < 3; k++) { px('#8b9299', -1, -top + 15 + k * 5, 3, 3); px('#cfd5da', -1, -top + 15 + k * 5, 2, 1); }
  } else {
    const c = BAND[r.id % BAND.length];
    px('#b98a3a', -5, -top - 4, 10, 4); px('#dcb45a', -5, -top - 5, 9, 1); px('#8a6426', -4, -top, 1, 2); px('#8a6426', 3, -top, 1, 2); px('#b98a3a', 5, -top - 3, 2, 2); px('#efe2b8', 6, -top - 1, 1, 1); // the boar
    for (let i = 0; i < 5; i++) px('#dcb45a', -4 + i * 2, -top - 6, 1, 1);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 13; i++) px(k ? '#d6c9a4' : c, 1 + i * .9, -top + 4 + k * 4 + Math.round(Math.sin(t * 1.3 - i * .5 + k) * (.6 + i * .12)), 1, 3 - (i > 9 ? 1 : 0));
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// lens shader (from the tilt-shift test): graded depth of field, fish-eye bulge, vignette, hard sun
const lens = { band: .10, blur: .40, lens: .45, sun: true, grim: true, grain: .5 };
const stillGrain = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl = null, glc = null, glU = {}, glTex, glLight;
function initGL() {
  try {
    if (!glc) {
      glc = $('lensout'); gl = glc.getContext('webgl2', { antialias: false, premultipliedAlpha: false }); if (!gl) throw 'no webgl2';
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
in vec2 p;out vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D img,lm;uniform vec2 res,foc;uniform float r0,span,maxR,lens,squash,vig,sun,grim,grain,seed;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec4 sharp(vec2 s){return textureLod(img,(floor(s)+.5)/res,0.);}
void main(){
  vec2 px=v*res,c=res*.5;float R=length(c);
  vec2 q=(px-c)/R;float r2=dot(q,q);float k=lens*.16;
  vec2 src=c+(px-c)*((1.-k)+k*r2);
  vec2 d=px-foc;d.x/=squash;float t=clamp((length(d)-r0)/span,0.,1.7);
  float rad=maxR*pow(t,1.8);
  vec4 col;
  // a real lens fringes colour towards the edges of the frame: red and blue slightly apart
  vec2 ca=(src-c)/R*(.25+.9*r2)*lens;
  if(rad<.3){col=sharp(src);col.r=sharp(src+ca).r;col.b=sharp(src-ca).b;}
  else{float lod=max(0.,log2(rad/3.5));vec4 acc=vec4(0);
    for(int i=0;i<28;i++){float fi=float(i)+.5;float rr=sqrt(fi/28.)*rad;float a=fi*2.39996;acc+=textureLod(img,(src+vec2(cos(a),sin(a))*rr)/res,lod);}
    col=acc/28.;if(rad<1.6)col=mix(sharp(src),col,rad/1.6);}
  // toy-model grade: a little more colour and contrast
  {float l=dot(col.rgb,vec3(.299,.587,.114));col.rgb=mix(vec3(l),col.rgb,1.12);col.rgb=(col.rgb-.5)*1.05+.5;}
  // the grim look: dark tones and full colour. Reds go to a deep crimson close to the blood, the French blue to
  // near navy, greens to deep woodland green, everything else (earth, stone, skin) darker and richer; a little
  // dark smoke-haze away from the focus
  if(grim>0.){
    vec3 c=col.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),dl=mx-mn,s=mx>0.?dl/mx:0.,h=0.;
    if(dl>1e-4){if(mx==c.r)h=mod((c.g-c.b)/dl,6.);else if(mx==c.g)h=(c.b-c.r)/dl+2.;else h=(c.r-c.g)/dl+4.;h*=60.;}
    float v=mx,wr=smoothstep(.25,.45,s)*(1.-smoothstep(18.,34.,h))+smoothstep(.25,.45,s)*smoothstep(325.,345.,h);
    float wb=smoothstep(.1,.25,s)*smoothstep(185.,205.,h)*(1.-smoothstep(260.,280.,h));
    float wg=smoothstep(.15,.3,s)*smoothstep(55.,80.,h)*(1.-smoothstep(165.,185.,h));
    // crimson: hue towards 352, value down; navy: hue towards 226, value well down; greens towards 120, darker
    h=mix(h,h<180.?h-12.:348.,wr);h=mix(h,226.,wb*.7);h=mix(h,mix(h,118.,.5),wg);
    v*=mix(1.,.5,wr);v*=mix(1.,.42,wb);v*=mix(1.,.52,wg);v*=mix(.66,1.,max(wr,max(wb,wg)));
    s=min(1.,s*mix(1.18,1.3,max(wr,wg))+wb*.35);
    h=mod(h+360.,360.);float hh=h/60.,f=fract(hh),p=v*(1.-s),q=v*(1.-s*f),t2=v*(1.-s*(1.-f));int i=int(floor(hh));
    vec3 g=i==0?vec3(v,t2,p):i==1?vec3(q,v,p):i==2?vec3(p,v,t2):i==3?vec3(p,q,v):i==4?vec3(t2,p,v):vec3(v,p,q);
    g=pow(g,vec3(1.08));
    float hz=smoothstep(.35,1.35,length(d)/R);g=mix(g,vec3(.16,.16,.14),hz*.32);
    // firelight: where it falls the night lifts, and what it shows is warm
    float L=clamp(texture(lm,src/res).r,0.,1.);g*=1.-.14*(1.-L);
    col.rgb=mix(g,col.rgb*vec3(1.12,.98,.78),.74*L*grim);col.rgb+=vec3(.12,.052,.008)*L*L;}
  float vg=smoothstep(.25,1.25,length(d)/R);
  col.rgb*=1.-vig*vg;col.rgb+=vec3(.025,.018,.0)*(1.-vg)*(1.-grim);
  if(sun>0.){vec3 c2=(col.rgb-.5)*1.14+.52;float l=dot(c2,vec3(.299,.587,.114));c2=mix(vec3(l),c2,1.15);
    c2+=vec3(.035,.02,-.02)*smoothstep(.3,.7,l);c2=c2/(1.+max(c2-.85,0.)*1.2);col.rgb=mix(col.rgb,c2,sun);}
  // film grain: two sizes of clump, strongest in the mid-tones, new every frame like real film
  if(grain>0.){float l=dot(col.rgb,vec3(.299,.587,.114));
    float n=.55*hash(floor(px*.7)+seed)+.45*hash(floor(px*.35)+seed*1.7)-.5;
    float amp=grain*.3*(.75+1.2*l*(1.-l));
    col.rgb+=n*amp;col.rgb+=(vec3(hash(px+seed*3.1),hash(px+seed*5.3),hash(px+seed*7.7))-.5)*amp*.1;}
  o=vec4(clamp(col.rgb,0.,1.),1.);
}`));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw gl.getProgramInfoLog(pr); gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['res', 'foc', 'r0', 'span', 'maxR', 'lens', 'squash', 'vig', 'sun', 'grim', 'grain', 'seed', 'img', 'lm']) glU[n] = gl.getUniformLocation(pr, n);
      glLight = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, glLight); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      glTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    glc.width = SW; glc.height = SH; gl.viewport(0, 0, SW, SH);
  } catch (e) { console.warn('lens off', e); gl = null; }
}
let focus = { x: 0, y: 0, r: 0 }, mouseV = null;
const CAM_LEAD = .2;   // a followed unit sits this share of the screen's height below the middle: about 70% of the way down
function composite() {
  const base = Math.min(SW, SH);
  if (!gl) return;
  drawLight(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glLight); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lightC); gl.uniform1i(glU.lm, 1); gl.uniform1i(glU.img, 0); gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, glTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneC); gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform2f(glU.res, SW, SH); gl.uniform2f(glU.foc, focus.x * Q, focus.y * Q);
  gl.uniform1f(glU.r0, lens.band * base * .5 + focus.r * Q); gl.uniform1f(glU.span, base * .6);
  gl.uniform1f(glU.maxR, (3 + 34 * lens.blur) * (.75 + cam.z * .25) * Q); gl.uniform1f(glU.lens, lens.lens); gl.uniform1f(glU.squash, 1.5);
  gl.uniform1f(glU.vig, lens.grim ? .45 : .42); gl.uniform1f(glU.sun, lens.sun && !lens.grim ? 1 : 0); gl.uniform1f(glU.grim, lens.grim ? 1 : 0);
  // the grain changes 24 times a second, like film, unless the player asks for less motion
  gl.uniform1f(glU.grain, lens.grain); gl.uniform1f(glU.seed, stillGrain ? 7 : Math.floor(performance.now() / 41.7) % 997 * 1.37);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
// sharp overlay on top of the lens: selection, drag preview, order lines
// U, or the Hide button: a clean view of the battle with nothing over it. Drawing a line or picking a target still shows its marks.
let clean = false;
function toggleUi() { clean = !clean; document.body.classList.toggle('noui', clean); $('bShow').hidden = !clean; if (clean) closePop(); }
function drawOverlay() {
  const ctx = vctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  // what is under a still pointer changes as the camera moves, so look again every frame
  if (mouseV && !drag) hoverReg = regAt(v2w(mouseV.x, mouseV.y));
  if (!gl) ctx.drawImage(sceneC, 0, 0, W, H);
  if (clean && !aim && !(drag && drag.b === 0 && drag.moved)) return;
  for (const r of regs) {
    if (r.state === 'gone' || r.hidden) continue;
    const v = w2v(r.x, r.y), mine = r.side === 'ro';
    // small morale pip above each regiment
    if (r === sel || r === hoverReg || group.has(r)) {
      const rr = regRadius(r) * cam.z;
      ctx.strokeStyle = mine ? 'rgba(255,226,140,.9)' : 'rgba(255,140,120,.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(v.x, v.y - 4 * cam.z, rr + 10, (rr + 10) * .45, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      if (r === sel || r === hoverReg) label(ctx, r, v.x, v.y - (r.kind === 'cav' ? 80 : 58) * cam.z);
    }
    if (mine && (group.has(r) || r === hoverReg) && (r.moving || r.charge || r.mode || r.queue.length)) drawRoute(ctx, r, v);
  }
  drawTeamMarks(ctx);
  // the places worth holding: a marker in the holder's colours, with what it is worth
  ctx.font = '600 11px "EB Garamond",Georgia,serif'; ctx.textAlign = 'center';
  for (const o of MAP.objectives) {
    const v = w2v(o.x, o.y - o.r * .55); if (v.x < -100 || v.x > W + 100 || v.y < -40 || v.y > H + 40) continue;
    const txt = `${o.name[0].toUpperCase() + o.name.slice(1)} · ${o.value}${o.gives ? ` · ${GIVES[o.gives][0]}` : ''}`, w = ctx.measureText(txt).width + 22;
    ctx.fillStyle = 'rgba(20,16,10,.72)'; ctx.fillRect(v.x - w / 2, v.y - 11, w, 18);
    ctx.fillStyle = o.holder === 'ro' ? '#c8352c' : o.holder === 'ga' ? '#3f8a62' : o.holder === 'contested' ? '#d8b25a' : '#77705f';
    ctx.fillRect(v.x - w / 2, v.y - 11, 5, 18); ctx.fillStyle = '#f1e6c8'; ctx.fillText(txt, v.x + 3, v.y + 2);
  }
  ctx.textAlign = 'left';
  // each melee gets a tug-of-war bar in the two sides' colours, with the reason underneath
  ctx.font = '600 11px "EB Garamond",Georgia,serif'; ctx.textAlign = 'center';
  const tagged = new Map(); // two bands on one maniple: their bars stack instead of overlapping
  for (const r of regs) {
    if (!r.melee || !r.mAttacker || r.state === 'gone' || r.state === 'rout') continue;
    const e = r.melee, v = w2v((r.x + e.x) / 2, (r.y + e.y) / 2 - 12); v.y -= (r.kind === 'cav' || e.kind === 'cav' ? 110 : 90) * Math.min(1.4, cam.z); const nth = tagged.get(e) || 0; tagged.set(e, nth + 1); v.y -= nth * 44;
    const wr = effNow(r) * strength(r), we = (e.melee === r ? effNow(e) : 1) * strength(e), share = wr / Math.max(.01, wr + we);
    const col = s => s === 'ro' ? '#c8352c' : '#3f8a62', w = 130;
    ctx.fillStyle = 'rgba(20,16,10,.8)'; ctx.fillRect(v.x - w / 2 - 6, v.y - 16, w + 12, 40);
    ctx.fillStyle = col(r.side); ctx.fillRect(v.x - w / 2, v.y, w * share, 7);
    ctx.fillStyle = col(e.side); ctx.fillRect(v.x - w / 2 + w * share, v.y, w * (1 - share), 7);
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(v.x - w / 2 + w * share) - 1, v.y - 2, 2, 11);
    ctx.fillStyle = '#f1e6c8'; ctx.fillText(`${(share > .5 ? r : e).short} winning`, v.x, v.y - 4);
    ctx.fillStyle = '#bcae8c'; ctx.fillText(r.mu ? `${NAME[r.mu.af]} into ${NAME[r.mu.df]}, ×${r.mu.adv.toFixed(1)}` : '', v.x, v.y + 19);
  }
  ctx.textAlign = 'left';
  // hover tips: odds and ground for an enemy, state and ground for your own, what the ground does elsewhere
  if (tipEl) { /* the pointer is on the panels, which have their own tips */ }
  else if (hoverReg && mouseV && !drag) {
    const h = hoverReg, df = formOf(h), lines = [];
    if (h.side === 'ga') {
      if (sel && sel.side === 'ro') tutOn('hoverEnemy');
      lines.push(`${h.short}: ${NAME[df]}, ${strength(h)} men, ${heartWord(h.morale)}, ${tiredWord(h.fat)}`, ...(ABOUT[h.type] || []));
      if (sel && sel.side === 'ro' && sel.state !== 'rout') {
        if (!canSee(sel, h)) lines.push(concealed(h, Math.hypot(h.x - sel.x, h.y - sel.y)) ? 'Hidden in the wood: your men cannot make them out yet' : 'Out of sight: a crest or a wood is in the way');
        if (sel.kind === 'art') {
          const dd = Math.hypot(h.x - sel.x, h.y - sel.y); lines.push(dd > sel.ty.range * (1 + TERR.crest) ? `Bolts reach ${paces(sel.ty.range)} paces, they are ${paces(dd)} away` : `Bolts: about ${Math.round(BOLT.hit * (1 - (1 - BOLT.far) * clamp(dd / sel.ty.range, 0, 1)) * D.roAcc * (h.form === 'skirm' ? .6 : 1) * (h.garrison ? garr(h.garrison, 'fire') : 1) * 100)} in 100 strike, one every ${sel.ty.crew.cycle} seconds, and mail does not help them`);
        } else if (sel.kind !== 'cav' && (sel.ty.pila || sel.ty.range)) {
          const dd = Math.hypot(h.x - sel.x, h.y - sel.y), rg = sel.ty.range || PILA.far;
          const cm = (FIRE_AT[df] || 1) * (h.ty.armour || 1) * (h.garrison ? garr(h.garrison, 'fire') : MAP.isWood(h.x, h.y) ? (h.form === 'skirm' ? TERR.wood.skirm : TERR.wood.fire) : MAP.hedgeCover(sel.x, sel.y, h.x, h.y));
          if (sel.ty.pila && !sel.pila) lines.push('Pila: all thrown (a draft brings more)');
          else lines.push(`${sel.ty.pila ? 'Pila' : 'Javelins'}: ${cm > 1.1 ? 'strong' : cm > .8 ? 'good' : cm > .45 ? 'weak' : 'nearly useless'} (×${cm.toFixed(1)}) against ${NAME[df]}, thrown at ${paces(rg)} paces, they are ${paces(dd)} away`);
        }
        if (sel.kind !== 'art') {
          if (sel.kind === 'cav' && df === 'square') lines.push('Charge: hopeless, an orbis throws horse back');
          else if (sel.kind === 'cav' && (h.garrison || MAP.isWood(h.x, h.y))) lines.push(`Charge: impossible, horse cannot charge ${h.garrison ? 'a garrison' : 'into a wood'}`);
          else { const mu = matchup(sel, h); lines.push(`Charge: ${rating(mu.adv)} (×${mu.adv.toFixed(1)}), ${NAME[mu.af]} into ${NAME[mu.df]}${mu.why.length ? ', ' + mu.why.join(', ') : ''}`); }
        }
      }
    } else lines.push(`${h.name}`, `${{ line: 'In line', column: 'In column', square: 'In orbis', testudo: 'In testudo', skirm: 'In open order', cav: 'Horse', art: 'Engines', rout: 'Routing', garrison: 'Garrison' }[df]}, ${strength(h)} of ${h.maxMen} men, ${heartWord(h.morale)}, ${tiredWord(h.fat)}`, ...(ABOUT[h.type] || []));
    if (h.side === 'ro' && h.ty.pila) { lines.push(h.pila ? `${h.pila} volley${h.pila > 1 ? 's' : ''} of pila left, thrown at ${paces(PILA.far)} paces` : 'Pila all thrown: fighting with the sword');
      const b = relieverFor(h); if (h.melee || h.fat > 30) lines.push(b ? `${b.short} can relieve them (E)` : 'Nobody fresh is close enough behind to relieve them'); }
    if (h.kind === 'art') lines.push(`Bolts reach ${paces(h.ty.range)} paces, further from high ground`);
    if (h.ty.spears) lines.push(h.brace ? 'Spears planted: very hard to break from the front' : 'Standing still, they plant their spears when anyone charges');
    if (h.kind === 'skirm') lines.push(`Javelins reach ${paces(h.ty.range)} paces`);
    lines.push(...terrainNotes(h));
    tipBox(lines);
  } else if (mouseV && !drag) {
    const t = groundTip(v2w(mouseV.x, mouseV.y), sel && sel.side === 'ro' ? sel : null); if (t.length) tipBox(t);
  }
  drawMini();
  drawTut(ctx);
  if (drag && drag.form && sel) {
    const a = w2v(drag.wa.x, drag.wa.y), b = w2v(drag.wb.x, drag.wb.y);
    ctx.strokeStyle = 'rgba(255,226,140,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(mid.x + dy / L * 26, mid.y - dx / L * 26); ctx.stroke();
    ctx.fillStyle = 'rgba(255,226,140,.95)'; ctx.beginPath(); const tx = mid.x + dy / L * 30, ty = mid.y - dx / L * 30; ctx.arc(tx, ty, 3.5, 0, 7); ctx.fill();
    // how deep the line will stand, so a longer drag visibly thins it out
    const ms = mine().filter(m => m.kind !== 'art'), wl = Math.hypot(drag.wb.x - drag.wa.x, drag.wb.y - drag.wa.y);
    let txt = '';
    if (ms.length === 1 && ms[0].kind === 'line') { const n = alive(ms[0]).length, f = clamp(Math.round(wl / FILE) + 1, 3, n), rk = Math.ceil(n / f); txt = `${f} men wide, ${rk} rank${rk > 1 ? 's' : ''} deep`; }
    else if (ms.length === 1 && ms[0].kind === 'cav') { const n = alive(ms[0]).length, f = clamp(Math.round(wl / HFILE) + 1, 1, n), rk = Math.ceil(n / f); txt = `${f} troopers wide, ${rk} rank${rk > 1 ? 's' : ''} deep`; }
    else if (ms.length === 1 && ms[0].kind === 'skirm') txt = `skirmish line, about ${Math.round(clamp(wl / Math.max(1, alive(ms[0]).length - 1), 12, 40))} paces apart`;
    else if (ms.length > 1) txt = `${ms.length} units side by side`;
    if (txt) { ctx.font = '600 12px "EB Garamond",Georgia,serif'; const w = ctx.measureText(txt).width + 14, lx = mid.x - dy / L * 26 - w / 2, ly = mid.y + dx / L * 26 - 10;
      ctx.fillStyle = 'rgba(20,16,10,.85)'; ctx.fillRect(lx, ly, w, 20); ctx.fillStyle = '#ffe28c'; ctx.fillText(txt, lx + 7, ly + 14); }
  }
}
// a regiment's route as a dashed line: by way of any bridge or ford, to where it is marching, then on through
// each stop queued with Shift (numbered); a charge is drawn in red straight at its target
function drawRoute(ctx, r, v) {
  ctx.save(); ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -performance.now() / 60;
  if (r.charge || r.mode) { const q = r.charge || r.mode.t, t = w2v(q.x, q.y); ctx.strokeStyle = !r.charge && r.mode.k === 'fire' ? 'rgba(255,205,110,.9)' : 'rgba(255,120,90,.85)'; ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.restore(); return; }
  const pts = (r.moving ? r.path.concat([{ x: r.tx, y: r.ty2 }]) : []).concat(r.queue);
  ctx.strokeStyle = 'rgba(255,226,140,.8)'; ctx.beginPath(); ctx.moveTo(v.x, v.y);
  for (const p of pts) { const q = w2v(p.x, p.y); ctx.lineTo(q.x, q.y); }
  ctx.stroke(); ctx.setLineDash([]);
  // a marker at the end of each leg, numbered when there is more than one
  const stops = (r.moving ? [{ x: r.tx, y: r.ty2 }] : []).concat(r.queue);
  ctx.font = '700 10px "EB Garamond",Georgia,serif'; ctx.textAlign = 'center';
  stops.forEach((p, i) => { const q = w2v(p.x, p.y); ctx.fillStyle = 'rgba(20,16,10,.85)'; ctx.beginPath(); ctx.arc(q.x, q.y, stops.length > 1 ? 8 : 4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,140,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); if (stops.length > 1) { ctx.fillStyle = '#ffe28c'; ctx.fillText(String(i + 1), q.x, q.y + 3.5); } });
  ctx.restore();
}
// a tip box by the pointer: the first line is the heading
function tipBox(lines) {
  const ctx = vctx; ctx.font = '12px "EB Garamond",Georgia,serif';
  const w = Math.max(...lines.map(s => ctx.measureText(s).width)) + 16, hh = lines.length * 16 + 10;
  const x = Math.min(mouseV.x + 16, W - w - 8), y = Math.min(mouseV.y + 18, H - hh - 8);
  ctx.fillStyle = 'rgba(20,16,10,.88)'; ctx.fillRect(x, y, w, hh);
  lines.forEach((s, i) => { ctx.fillStyle = i ? '#f1e6c8' : '#d8b25a'; ctx.fillText(s, x + 8, y + 18 + i * 16); });
}
// what the ground a regiment stands on is doing for it (or against it) right now
function terrainNotes(r) {
  const out = [], g = MAP.at(r.x, r.y), sk = r.form === 'skirm';
  if (r.garrison) out.push(`Garrisoned in ${r.garrison.name}: a third of the hits, safe from horse, hard to storm`);
  else if (g === G.WOOD) out.push(...(sk ? ['In the wood: take a third of the hits and aim a quarter better,', `hidden beyond ${paces(TERR.wood.hide)} paces until they throw, very hard to shift`]
    : ['In the wood: some cover and safe from horse, but formed ranks', 'crawl, stay disordered, throw badly and cannot form an orbis. Use the paths']));
  else if (g === G.PATH && !sk) out.push('On a forest path: strung out three abreast, and light troops', 'throwing from the trees hit you a third more often');
  else if (MAP.nearHedge(r.x, r.y, 30)) out.push('Lining a fence or bank: cover from missiles coming over it, holds better in melee');
  if (r.dis > 0) out.push('Disordered from crossing an obstacle: throwing and fighting worse for a moment');
  if (g === G.WATER || g === G.FORD || g === G.BROOK) out.push('Wading: slow going, and the ranks fall into disorder');
  else if (g === G.ROAD && r.form === 'column') out.push('On the road: the column marches faster');
  else if (g === G.PLOUGH && (r.kind === 'cav' || r.kind === 'art')) out.push('Ploughland: heavy going for horses and engines');
  if (r.kind === 'art' && MAP.elevAt(r.x, r.y) > 12) out.push('On high ground: the engine sees and reaches further');
  const guns = regs.filter(e => e.side !== r.side && e.kind === 'art' && e.state === 'ok' && !e.hidden && strength(e) && Math.hypot(e.x - r.x, e.y - r.y) < (e.ty.range || 1400) * (1 + TERR.crest));
  if (guns.length && guns.every(e => !canSee(e, r))) out.push('Out of sight of the enemy engines');
  else if (guns.length) out.push(`In view of ${guns.filter(e => canSee(e, r)).length === 1 ? 'an enemy engine' : guns.filter(e => canSee(e, r)).length + ' enemy engines'}`);
  return out;
}
// what a piece of ground does, worded for the regiment you have selected
function groundTip(w, s) {
  const bd = buildingAt(w), g = MAP.at(w.x, w.y), hd = MAP.hedgeAt(w.x, w.y), horse = s && (s.kind === 'cav' || s.kind === 'art'), what = s && s.kind === 'cav' ? 'horse' : 'engines';
  if (bd) { const o = MAP.objectives.find(q => q.buildings.includes(bd));
    return [bd.name[0].toUpperCase() + bd.name.slice(1), bd.holder ? (bd.holder.side === 'ro' ? `Held by ${bd.holder.short}` : 'Held by the Gauls: storm it by clicking their garrison') : s && (s.kind === 'line' || s.kind === 'skirm') ? `Click to garrison it with ${s.short}` : 'Empty: select infantry and click to garrison it',
      `Walls ${Math.round(wallsUp(bd) * 100)}% standing: a garrison takes ${Math.round(garr(bd, 'fire') * 100)}% of the missiles`,
      'Horse cannot charge it, and storming it is hard while the walls stand', o ? `${o.name[0].toUpperCase() + o.name.slice(1)} is worth ${o.value} point${o.value > 1 ? 's' : ''} and ${Math.round(GROW.point * o.value * bigK())} men for your reserve a minute` : '', o && o.gives ? GIVES[o.gives][1]() : ''].filter(Boolean); }
  { const o = MAP.objectives.find(q => q.gives && !q.buildings.length && Math.hypot(q.x - w.x, q.y - w.y) < 62); if (o) return [o.name[0].toUpperCase() + o.name.slice(1), `Worth ${o.value} point${o.value > 1 ? 's' : ''} a minute: march a unit onto it to take it`, GIVES[o.gives][1]()]; }
  { const h = hd && MAP.nearHedge(w.x, w.y, 14); if (h && h.wall === 'ruin') return ['Broken wall', 'Men lining it take about half the hits and hold better in melee']; if (h && h.log) return ['Fallen tree', 'Men behind it take seven tenths of the hits and hold better in melee']; }
  if (hd === 3) return [MAP.kind === 'colony' ? 'Town wall' : 'Town bank', 'Men behind it take about half the hits and hold better in melee', 'Climbing it is very slow and leaves a unit disordered for 7 seconds: use the gates'];
  if (hd === 2) return ['Bank and palisade', 'Men lining it take about half the hits and hold better in melee', 'Climbing over leaves a unit disordered for 4 seconds'];
  if (hd) return ['Hedge or wattle fence', 'Men lining it take seven tenths of the hits and hold better in melee', 'Pushing through leaves a unit disordered for 3 seconds, which blunts a charge'];
  if (g === G.WOOD) return ['Wood', ...(horse ? [`Your ${what} cannot go in`] : []), 'Skirmishers move freely, take a third of the hits, aim a quarter better,',
    `stay hidden beyond ${paces(TERR.wood.hide)} paces until they throw, and are very hard to shift`, 'Formed troops crawl at a third of their speed and stay disordered: send them by the paths',
    'Horse can only go by the paths'];
  if (g === G.PATH) return ['Forest path', 'The way through for formed troops and horse, three abreast', 'Light troops in the trees beside it hit them a third more often'];
  if (g === G.BROOK) return ['Brook', 'Easily waded, but it slows men and breaks their ranks for a moment'];
  if (g === G.WATER && MAP.deep) return ['Deep river', 'Too deep to wade: marches go round by the nearest bridge or ford', 'Javelins carry across it'];
  if (g === G.WATER) return ['Stream', 'Wading is slow and throws the ranks into disorder', 'Marches cross at the nearest bridge or ford by themselves'];
  if (g === G.FORD) return ['Ford', 'A slow crossing, with a moment of disorder', ...(MAP.deep ? ['One of the few ways over: a good place to catch the enemy half across'] : [])];
  if (g === G.BRIDGE) return ['Bridge', 'Crosses the stream at road speed: a chokepoint worth holding'];
  if (g === G.ROAD) return MAP.squares.some(q => Math.abs(w.x - q.x) < q.w / 2 && Math.abs(w.y - q.y) < q.h / 2) ? [MAP.kind === 'colony' ? 'Forum' : 'Assembly ground', 'Open ground: room to form, nowhere to hide'] : ['Road or street', 'Columns march about a third faster'];
  const ridge = MAP.elevAt(w.x, w.y) > 14 ? ['High ground: men just behind the crest are hidden from the enemy'] : [];
  if (g === G.PLOUGH) return ['Ploughland', 'Heavy going for horses', ...ridge];
  if (g === G.CROP) return ['Standing crops', 'Slightly slower going', ...ridge];
  return ridge.length ? ['Ridge', ...ridge] : [];
}
// the map in the corner: the whole field, both armies, the places worth holding and what you are looking at
function drawMini() {
  const c = $('mini'); if (!c || !miniBg) return; const g = c.getContext('2d'), kx = 240 / WW, ky = 180 / WH;
  g.drawImage(miniBg, 0, 0);
  for (const o of MAP.objectives) { g.strokeStyle = o.holder === 'ro' ? '#e0483c' : o.holder === 'ga' ? '#62b084' : o.holder === 'contested' ? '#d8b25a' : '#cfc6ad'; g.lineWidth = 2; g.beginPath(); g.arc(o.x * kx, o.y * ky, 7, 0, 7); g.stroke(); }
  for (const r of regs) { if (r.state === 'gone' || r.hidden) continue;
    g.fillStyle = r.side === 'ro' ? (group.has(r) ? '#ffe28c' : '#d8352c') : '#3f8a62'; if (r.state === 'rout') g.globalAlpha = .45;
    const s = r.kind === 'art' ? 3 : r.kind === 'cav' ? 3.5 : 4; g.fillRect(r.x * kx - s / 2, r.y * ky - s / 2, s, s); g.globalAlpha = 1; }
  const a = v2w(0, 0), b = v2w(W, H); g.strokeStyle = 'rgba(255,240,200,.85)'; g.lineWidth = 1; g.strokeRect(a.x * kx, a.y * ky, (b.x - a.x) * kx, (b.y - a.y) * ky);
}
function label(ctx, r, x, y) {
  const n = strength(r), mine = r.side === 'ro', w = 132;
  ctx.font = '600 12px "EB Garamond",Georgia,serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(24,20,14,.78)'; ctx.fillRect(x - w / 2, y - 26, w, 30);
  ctx.fillStyle = mine ? '#f3e3b6' : '#f4c2b4'; ctx.fillText(r.short + ' · ' + n, x, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x - 56, y - 6, 112, 5);
  ctx.fillStyle = r.morale > 50 ? '#8fc46a' : r.morale > 25 ? '#e0b24a' : '#d9553f'; ctx.fillRect(x - 56, y - 6, 112 * clamp(r.morale, 0, 100) / 100, 5);
  ctx.textAlign = 'left';
}

// ---------------- input ----------------
let drag = null, hoverReg = null, keys = {}, paused = false, speedMul = 1;
// The regiment under the pointer. First a man's own figure (made generous), then the whole block the regiment
// covers: the box round its men along its facing, widened by about 16 screen pixels so even a thin line or a
// zoomed-out regiment is easy to point at. Where blocks overlap, the one whose middle is nearer wins.
function regAt(w) {
  let best = null, bd = 1e9;
  for (const m of figs) { if (!m.alive || m.reg.hidden || m.reg.state === 'gone') continue; const big = m.reg.kind === 'cav' || m.role === 'gun';
    const dx = Math.abs(w.x - m.x), dy = w.y - (m.y - (big ? 18 : 12) * US); if (dx < (big ? 22 : 10) * US + 2 && Math.abs(dy) < (big ? 22 : 16) * US + 2) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = m.reg; } } }
  if (best) return best;
  const pad = Math.max(10, 16 / cam.z);
  for (const r of regs) {
    if (r.hidden || r.state === 'gone') continue; const ms = alive(r); if (!ms.length) continue;
    const f = FWD(r.face), l = LAT(r.face); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const m of ms) { const px = m.x - r.x, py = m.y - r.y, a = px * l.x + py * l.y, b = px * f.x + py * f.y; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    // figures stand up from their feet, so the box reaches a little further up the screen
    const px = w.x - r.x, py = w.y + 10 - r.y, a = px * l.x + py * l.y, b = px * f.x + py * f.y;
    if (a < a0 - pad || a > a1 + pad || b < b0 - pad - 8 || b > b1 + pad + 8) continue;
    const d = Math.hypot(w.x - r.x, w.y - r.y); if (d < bd) { bd = d; best = r; }
  }
  return best;
}
view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('pointerdown', e => {
  view.setPointerCapture(e.pointerId); userT = performance.now();
  const w = v2w(e.offsetX, e.offsetY);
  drag = { b: e.button, sx: e.offsetX, sy: e.offsetY, wa: w, wb: w, moved: false, cam: { ...cam } };
});
view.addEventListener('pointermove', e => {
  mouseV = { x: e.offsetX, y: e.offsetY }; const w = v2w(e.offsetX, e.offsetY);
  if (!drag) { hoverReg = regAt(w); view.style.cursor = pickFor || aim ? 'crosshair' : hoverReg ? 'pointer' : 'default'; return; }
  const dx = e.offsetX - drag.sx, dy = e.offsetY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; if (drag.b === 0 && sel && sel.side === 'ro' && sel.kind !== 'art') drag.form = true; }
  if (!drag.moved) return;
  if (drag.b === 2 || drag.b === 1 || (drag.b === 0 && !drag.form)) { follow = false; cam.x = drag.cam.x - dx / cam.z; cam.y = drag.cam.y - dy / cam.z; clampCam(); view.style.cursor = 'grabbing'; }
  if (drag.form) drag.wb = w;
});
view.addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; view.style.cursor = 'default';
  const w = v2w(e.offsetX, e.offsetY);
  if (d.form && d.moved) { formGroup(d.wa, w); follow = true; return; }
  if (d.moved) return;
  if (d.b !== 0) return;
  if (pickFor) { const t = pickFor; pickFor = null; if (t.cmd) { t.cmd = { ...t.cmd, x: w.x, y: w.y }; toast({ side: 'ro' }, `${t.name} will ${STANCES[t.cmd.stance][0].toLowerCase()} there`); } buildCards(); return; }
  const r = regAt(w);
  if (aim) { if (r && r.side === 'ga') { aimAt(r); return; } aim = null; buildCards(); if (!r) { toast(sel, 'No enemy there: order dropped'); return; } }
  if (r && r.side === 'ro') { if (e.shiftKey || e.ctrlKey || e.metaKey) toggleGroup(r); else select(r); return; }
  if (r && r.side === 'ga' && sel && sel.side === 'ro') {
    if (!tutGate('attack')) return; tutOn('attack');
    for (const m of mine()) { order(m, { type: 'attack', target: r, player: m === sel });
      if (m.kind === 'line' || m.kind === 'skirm') { const a = Math.atan2(r.y - m.y, r.x - m.x), want = (m.ty.range || 200) * .8, dd = Math.hypot(r.x - m.x, r.y - m.y); if (dd > want && !m.garrison) { m.tx = r.x - Math.cos(a) * want; m.ty2 = r.y - Math.sin(a) * want; m.path = routeFor(m, m.tx, m.ty2); } m.tface = a; } }
    return; }
  const bd = buildingAt(w);
  if (bd && sel && sel.side === 'ro' && (sel.kind === 'line' || sel.kind === 'skirm') && mine().length === 1) {
    if (bd.holder && bd.holder.side === 'ga') { toast(sel, `The Gauls hold ${bd.name}: storm it by clicking their garrison`, true); return; }
    if (!tutGate('garrison')) return; order(sel, { type: 'garrison', b: bd, player: true }); tutOn('garrison'); return; }
  if (sel && sel.side === 'ro') moveGroup(w, e.shiftKey);
});
// the regiments the next order goes to: the selected group, or just the selected regiment
function mine() { const g = [...group].filter(r => r.side === 'ro' && r.state !== 'gone' && r.state !== 'rout'); return g.length ? g : sel && sel.side === 'ro' ? [sel] : []; }
function toggleGroup(r) { if (group.has(r) && group.size > 1) { group.delete(r); if (sel === r) sel = [...group][0]; } else { group.add(r); sel = r; } follow = true; buildCards(); }
// a group keeps its shape: each regiment marches to the spot the same distance from the click as it is now from the leader
// where a regiment will be once its present orders are done: the last queued stop, else where it is marching to
const destOf = r => r.queue.length ? r.queue[r.queue.length - 1] : r.moving ? { x: r.tx, y: r.ty2 } : { x: r.x, y: r.y };
function moveGroup(w, queued) {
  if (!tutGate('move')) return; tutOn('move');
  for (const m of mine()) if (m.auto) setAuto(m, false, true);
  const ms = mine();
  if (queued) { // Shift: add a stop after the ones already given, keeping the group's shape
    const d0 = destOf(sel);
    for (const m of ms) { const dm = destOf(m); m.queue.push({ x: clamp(w.x + dm.x - d0.x, 30, WW - 30), y: clamp(w.y + dm.y - d0.y, 30, WH - 30) }); m.charge = null; m.target = null; }
    SND.ack(true, sel.x, sel.y); return;
  }
  const a = Math.atan2(w.y - sel.y, w.x - sel.x), far = Math.hypot(w.x - sel.x, w.y - sel.y) > 30;
  for (const m of ms) order(m, { type: 'move', x: clamp(w.x + m.x - sel.x, 30, WW - 30), y: clamp(w.y + m.y - sel.y, 30, WH - 30), face: ms.length > 1 && far ? a : null, player: m === sel });
}
// dragging a line with a group selected shares the frontage out between them, in their order from left to right
function formGroup(pa, pb) {
  if (!tutGate('form')) return; tutOn('form');
  for (const m of mine()) if (m.auto) setAuto(m, false, true);
  const ax = pa.x, ay = pa.y, bx = pb.x, by = pb.y, L = Math.max(1, Math.hypot(bx - ax, by - ay)), ux = (bx - ax) / L, uy = (by - ay) / L;
  const fa = Math.atan2(-ux, uy);
  const ms = mine(), liners = ms.filter(m => m.kind !== 'art').sort((p, q) => (p.x * ux + p.y * uy) - (q.x * ux + q.y * uy));
  const need = m => m.kind === 'cav' ? alive(m).length * HFILE : m.kind === 'skirm' ? alive(m).length * 20 : alive(m).length / 2 * FILE;
  const gap = liners.length > 1 ? 20 : 0;   // room between regiments sharing one line, none for a single one
  const tot = liners.reduce((t, m) => t + need(m) + gap, 0) || 1; let t0 = 0;
  for (const m of liners) {
    const segL = L * (need(m) + gap) / tot, mid = t0 + segL / 2, use = Math.max(8, segL - gap * L / tot), n = alive(m).length; t0 += segL;
    const files = m.kind === 'cav' ? clamp(Math.round(use / HFILE) + 1, 1, n) : m.kind === 'skirm' ? 0 : clamp(Math.round(use / FILE) + 1, 3, n);
    if (m.kind === 'skirm') m.files = clamp(use / Math.max(1, n - 1), 12, 40);
    order(m, { type: 'form', x: ax + ux * mid, y: ay + uy * mid, face: fa, files: m.kind === 'skirm' ? m.files : files, player: m === sel });
  }
  for (const m of ms) if (m.kind === 'art') order(m, { type: 'move', x: m.x + (ax + bx) / 2 - sel.x, y: m.y + (ay + by) / 2 - sel.y, face: fa });
}
view.addEventListener('wheel', e => { e.preventDefault(); const before = v2w(e.offsetX, e.offsetY); cam.z = clamp(cam.z * Math.exp(-e.deltaY * .0015), Math.max(W / WW, H / WH) * .98, 3.5);
  if (!follow) { const after = v2w(e.offsetX, e.offsetY); cam.x += before.x - after.x; cam.y += before.y - after.y; } clampCam(); syncLensUI(); }, { passive: false });
function select(r) { sel = r; group = new Set([r]); aim = null; follow = !TUT.frozen; buildCards(); tutOn('select', r); }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.key.toLowerCase()] = true; const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); togglePause(); }
  if (k === 'tab') { e.preventDefault(); const ros = regs.filter(r => r.side === 'ro' && r.state !== 'gone'); select(ros[(ros.indexOf(sel) + 1) % ros.length]); }
  if (k >= '1' && k <= '9') { const r = tabOrder()[+k - 1]; if (r && r.state !== 'gone') { if (e.shiftKey) toggleGroup(r); else select(r); } }
  if (k === 'b' && sel && teamOf(sel)) selectTeam(teamOf(sel));
  if (k === 'escape') { if (pickFor) toast({ side: 'ro' }, `${pickFor.name} will choose for himself`); pickFor = null; if (aim) { aim = null; buildCards(); } closePop(); }
  if (k === 'f') follow = !follow;
  if (k === 'm') $('bSound').click();
  if (k === 'u' && !e.repeat) toggleUi();
  if (k === 'p' && !e.repeat) toggleMap();
  const cmd = { v: 'fire', n: 'attack', l: 'line', c: 'column', q: 'square', t: 'testudo', e: 'relieve', x: 'charge', h: 'hold', z: 'halt', r: 'reinforce', o: 'auto', g: 'breakoff', y: 'rally' }[k];
  if (cmd) command(cmd);
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function command(c) {
  const ms = mine(); if (!ms.length) return;
  if (!tutGate(c)) return; tutOn(c);
  if (c === 'fire' || c === 'attack') { aimOrder(c); buildCards(); return; }
  aim = null;
  SND.ack(true, sel.x, sel.y);
  if (c === 'auto') { const on = !ms.every(r => r.auto); for (const r of ms) setAuto(r, on, ms.length > 1); if (ms.length > 1) toast(sel, on ? `${ms.length} units act on their own orders` : `${ms.length} units back under your command`); buildCards(); return; }
  if (c === 'rally') { for (const r of ms) rallyNow(r, ms.length === 1); buildCards(); return; }   // rallying does not take a unit back from the AI
  for (const r of ms) { if (r.auto) setAuto(r, false, true); commandOne(r, c, ms.length === 1); }
  buildCards();
}
function commandOne(r, c, solo) {
  if (c === 'rally') { rallyNow(r, solo); return; }
  if (c === 'breakoff') { if (!breakOff(r) && solo) toast(r, breakWhy(r) || 'They cannot break off now', true); return; }
  if (c === 'line' || c === 'column' || c === 'square' || c === 'testudo' || c === 'skirm') { setForm(r, c); if (c === 'square') r.charge = null; }
  if (c === 'relieve') { if (!relieve(r) && solo) toast(r, r.kind !== 'line' ? 'Only the lines relieve each other' : `Nobody fresh is close enough behind ${r.short}`); }
  if (c === 'hold') r.hold = !r.hold;
  if (c === 'halt') { r.mode = null; r.target = null; r.tx = r.x; r.ty2 = r.y; r.charge = null; r.path = []; r.wantG = null; r.queue = []; }
  if (c === 'reinforce') { if (!reinforce(r) && solo) toast(r, reserves.ro <= 0 ? 'No reserves left' : strength(r) >= r.maxMen ? `${r.short} are at full strength` : T - (r.reinfT || -99) <= 20 ? 'A draft is already on its way' : 'Pull them back out of contact to take on a draft'); }
  if (c === 'charge' && r.kind !== 'art') { const t = r.target && r.target.state !== 'gone' ? r.target : nearestEnemyReg(r, r.kind === 'cav' ? 700 : 260, r.kind === 'cav' ? 3.2 : 1.2); if (t) order(r, { type: 'charge', target: t, player: solo }); else if (solo) toast(r, 'No enemy close enough to charge', true); }
}

// ---------------- HUD ----------------
function buildCards() { renderStrip(); dockCard(); paintOrders(); }
// the order buttons, showing the state of the unit whose card is open
function paintOrders() {
  const s = hcardR || (sel && sel.side === 'ro' ? sel : null);
  if (s) {
    const us = mine().includes(s) ? mine() : [s];   // the card's orders go to its unit, or to the whole selection it belongs to
    const n = mine().length; $('oname').textContent = sel && sel.side === 'ro' ? (n > 1 ? `${n} units` : sel.name) : '';   // the selection, whichever card is open
    for (const b of $('orders').querySelectorAll('[data-c]')) {
      const c = b.dataset.c, k = s.kind;
      const eng = c === 'fire' || c === 'attack', off = eng ? !us.some(r => canEngage(r, c)) : (k === 'art' && c !== 'hold' && c !== 'halt' && c !== 'reinforce' && c !== 'rally') || (k === 'cav' && (c === 'square' || c === 'skirm' || c === 'testudo')) || (c === 'skirm' && k !== 'skirm') || ((c === 'square' || c === 'testudo' || c === 'relieve') && k !== 'line');
      b.classList.toggle('off', off); b.setAttribute('aria-disabled', off);
      b.classList.toggle('arm', aim === c); b.classList.toggle('on', (eng && !!s.mode && s.mode.k === c) || (c === s.form) || (c === 'hold' && s.hold) || (c === 'auto' && s.auto) || (c === 'column' && s.form === 'cavcol') || (c === 'line' && s.form === 'cavline'));
    }
  }
}
function updateCards() {
  for (const b of $('cards').querySelectorAll('.tab')) {
    const r = regs[+b.dataset.i];
    setBars(b, r); b.querySelector('.n').textContent = strength(r); b.classList.toggle('shaken', live(r) && r.morale < 35);
    b.classList.toggle('dead', r.state === 'gone' || r.state === 'rout'); b.classList.toggle('fight', !!r.melee); b.classList.toggle('auto', !!r.auto);
    b.title = `${r.short}: ${strength(r)}/${r.maxMen}, ${r.auto && live(r) ? aiNote(r) : statusOf(r)}`;
  }
  updateHcard(); updateReadout();
  const sum = s => regs.filter(r => r.side === s).reduce((a, r) => a + strength(r), 0), max = s => regs.filter(r => r.side === s).reduce((a, r) => a + r.maxMen, 0);
  $('robar').style.width = (100 * sum('ro') / max('ro')) + '%'; $('gabar').style.width = (100 * sum('ga') / max('ga')) + '%';
  $('reserves').textContent = `Reserves ${reserves.ro}${reserves.ro < capR.ro ? ` +${Math.round(growth('ro'))}/min` : ' (full)'}`;
  const lb = $('orders').querySelector('[data-c=relieve]'); if (lb && sel) lb.classList.toggle('ready', sel.side === 'ro' && sel.kind === 'line' && (sel.melee || sel.fat > 30) && !!relieverFor(sel));
  const rb = $('orders').querySelector('[data-c=reinforce]'); if (rb && sel) rb.classList.toggle('ready', canReinforce(sel));
  const kb = $('orders').querySelector('[data-c=breakoff]'); if (kb && sel) kb.classList.toggle('ready', sel.side === 'ro' && !!sel.melee && !breakWhy(sel));
  for (const c of ['fire', 'attack']) { const b = $('orders').querySelector(`[data-c=${c}]`); if (b) { b.classList.toggle('on', !!(sel && sel.mode && sel.mode.k === c)); b.classList.toggle('arm', aim === c); } }
  refreshTip();
  const left = Math.max(0, TERR.limit - T), m = Math.floor(left / 60), s2 = Math.floor(left % 60); $('clock').textContent = `${m}:${String(s2).padStart(2, '0')}`;
  $('score').textContent = `${score.ro} : ${score.ga}`;
}
let toasts = [];
function toast(r, text, important) {
  text = text[0].toUpperCase() + text.slice(1);
  if (toasts.find(t => t.text === text && T - t.T < 6)) return;
  (window.__log = window.__log || []).push(`${Math.round(T)} ${text}`); if (window.__log.length > 400) window.__log.shift();
  const el = document.createElement('div'); el.className = 'toast' + (r && r.side === 'ro' ? ' ro' : ' ga'); el.textContent = text;
  $('toasts').prepend(el); toasts.push({ text, T, el }); setTimeout(() => el.classList.add('out'), 4200); setTimeout(() => el.remove(), 5000);
  while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
}
// ---------------- hover tips for the panels ----------------
// What each kind of unit is for, in a line or two (used by its card and by pointing at it on the field)
const ABOUT = {
  ro_hast: ['Your first line: steady men with a big shield and two volleys of pila.', 'Let them take the rush, then swap them out before they tire.'],
  ro_prin: ['Your best fighters: mail shirts, so fewer blows get through, and they hit harder.', 'Keep them fresh just behind the hastati, ready to relieve them.'],
  ro_tri: ['The oldest soldiers, in mail, with long spears instead of pila. The last reserve, half the size of a maniple.', 'Leave them kneeling behind the line until the others give way. Standing still with spears planted, they are nearly twice as hard for horse to break from the front.'],
  ro_eq: ['Citizen horsemen with a spear and a round shield: fast, and quick to tire.', 'Send them (X) at a flank, at javelin men, at tired men or at anyone running. A frontal charge on ready foot is a waste, and planted spears or a wood stop them dead.'],
  ro_scorp: ['A bolt-thrower and two crew: one bolt every eleven seconds or so, straight through shield and mail.', 'Put it where it can see over your line. The crew cannot fight: if the enemy reach them the engine falls silent until new men come up.'],
  ga_spear: ['Spearmen: a softer rush than a warband, but a long reach.', 'Do not ride at them from the front. Pila and velites work as well as on any warband.'],
  ga_sold: ['Soldurii: nobles in mail, sworn to die with their chief. They ring him behind the host.', 'They come in when the host is in trouble. Keep the triarii or a fresh maniple back for them.'],
  ga_horse: ['Noble horse: mailed, well mounted, with the fiercest charge on the field.', 'Face them, and they waste themselves. Kneeling triarii or an orbis stop them; your scorpio and velites are what they hunt.'],
  ro_vel: ['Light troops who throw javelins without being told.', 'At their best among trees: hidden, hard to hit, and deadly to anyone strung out on a path. In the open, pull them back before a charge lands.'],
  ga_jav: ['Gallic light troops: they throw javelins from cover and give ground when you come close.', 'Do not chase them into the trees with hastati. Send velites in after them, or keep to open ground.'],
  ga_band: ['A warband: many men and a fierce first rush, but they tire nearly twice as fast as Romans.', 'Meet them with pila, hold for ten seconds, then wear them down.'],
  ga_gaes: ['Gaesatae: bare-chested, the hardest first rush of all and slow to lose heart.', 'They wear no armour, so pila and javelins hurt them most.'],
};
// each order: its key, what it does, and when to use it. The numbers come from the rules, so they cannot drift apart
const ORDERS = {
  fire: ['Throw at', 'V', ['Press it, then click an enemy: your men come within a throw, let fly at that unit and stay out of the hand to hand fight.', 'Hastati and principes throw their pila (two volleys), velites keep up their javelins, a scorpio turns its bolts on that target.', 'Press it twice to take the nearest enemy.'], 'Use it to thin out or shake a unit before anyone goes in. It lets go of Hold pila.'],
  attack: ['Attack', 'N', ['Press it, then click an enemy: your men walk up to that unit, following if it moves, and go in at a run for the last few paces.', 'They throw their pila on the way in if they have any. Horse charge at once. Velites follow and keep throwing rather than close.', 'Press it twice to take the nearest enemy.'], 'The steady way to start a fight: Charge (X) runs the whole way and tires them.'],
  breakoff: ['Break off', 'G', ['Pulls a unit out of a melee: it turns and falls back about 70 paces at a run.', 'Turning your back costs blood: the enemy gets a last round of blows (more the better they were doing), and the unit comes out shaken and disordered.', 'Horse get away from foot at half the cost. Foot cannot outrun horse.'], 'Click or press G while they are fighting'],
  auto: ['Own orders', 'O', ['Leaves the unit to fight on its own, with the same judgement as the enemy commander, or under its group\'s AI commander if it has one.', 'Give it any order yourself, or press O again, to take it back.'], 'Click or press O'],
  line: ['Line', 'L', ['The normal way to fight: a wide front, three ranks deep.', 'Drag on the ground to choose the width yourself. Wider brings more men into the fight, deeper keeps men back to fill the gaps.'], 'Use it for nearly everything, above all when a fight is coming.'],
  column: ['Column', 'C', [`Narrow and quick: marches about ${Math.round((SPEED.column / SPEED.line - 1) * 100)}% faster than a line, and faster still on a road.`, 'Bad place to be attacked: men in column defend about a quarter worse.'], 'Use it to get somewhere, then go back to line before you meet anyone.'],
  testudo: ['Testudo', 'T', ['Shields locked in front and overhead.', `Only about ${Math.round(FIRE_AT.testudo * 100)}% of the missiles that would have hit get through.`, 'Moves at half speed, cannot throw pila and fights poorly hand to hand.'], 'Use it to cross ground under missiles. This early build has no Gallic slingers or archers yet, so you will rarely need it.'],
  square: ['Orbis', 'Q', ['A ring of shields facing every way, so nobody can hit you from the flank or behind.', 'Takes about three seconds to form and can only shuffle along.'], 'Use it when surrounded, or when horse are coming at your flank: they cannot break it.'],
  charge: ['Charge', 'X', ['Run at the nearest enemy in front, or the one you last clicked, and fight hand to hand.', 'Your men throw their pila on the way in if they have any.', 'Running tires them, so do not start from too far off.'], 'Best against men who are tired, disordered or facing the other way. Point at an enemy first to see the odds.'],
  relieve: ['Relieve the line', 'E', ['The nearest fresh unit behind comes up and takes over the fight, throwing its pila first.', 'The tired unit takes the fresh one\'s place behind the line and rests.', `The enemy is caught off balance and cannot charge for ${RELIEF.stun} seconds.`], 'Your best trick. Press it when the blue stamina bar is about half gone. The button glows green when it would help.'],
  hold: ['Hold pila', 'H', ['Your men keep their pila or javelins in hand until you press this again.', `Otherwise a line throws by itself at about ${paces(PILA.far)} paces, and velites whenever someone is in reach.`], 'Use it to save a volley for a better target.'],
  halt: ['Halt', 'Z', ['Stop here and forget every order: the march, the charge and any queued stops.', 'It does not pull men out of a fight that has already started.'], 'Use it to call off a charge, or to let men catch their breath.'],
  rally: ['Rally', 'Y', ['Out of contact: they halt and dress their ranks for 8 seconds. Morale climbs fast, but they cannot move or throw. Any new order ends it.', 'In the fight (a melee, under missiles or the enemy close): the officer steadies them where they stand and they keep fighting: morale jumps by 30 and to at least 75, climbs for 8 seconds, and any loss of morale meanwhile is halved. Needs a living officer.', 'Once every 30 seconds.']],
  reinforce: ['Reinforce', 'R', ['Up to 8 men from your reserve march up to join this unit.', 'They bring a full load of pila for everyone and lift morale a little.', 'The reserve fills up again over time, faster for every farm, hamlet and town quarter you hold.'], 'Pull a battered unit back out of contact first, then press it.'],
};
// what an order would do for this unit at this moment: { ok, text }
function orderNow(c, r) {
  const yes = text => ({ ok: true, text }), no = text => ({ ok: false, text }), who = r.short;
  if (r.state === 'gone') return no(`${who} have left the field`);
  if (r.state === 'rout') return no(`${who} are running and will not listen until they rally`);
  if (c === 'breakoff') { const w = breakWhy(r); return w ? no(w) : yes(`They would fall back about 70 paces, losing about ${Math.round(clamp(BREAK.kill * meleeOdds(r), .02, BREAK.killMax) * strength(r) * (r.kind === 'cav' && r.melee.kind !== 'cav' ? BREAK.cavCost : 1))} men as they turn`); }
  if (c === 'fire' || c === 'attack') {
    if (!canEngage(r, c)) return no(c === 'attack' ? 'The crew cannot fight hand to hand: give them a target instead (V)' : r.kind === 'cav' ? 'Horsemen carry nothing to throw: use Attack' : 'They carry spears, not pila: use Attack');
    if (r.melee) return no(`Already fighting ${r.melee.short}`);
    if (c === 'fire' && r.kind === 'line' && r.pila <= 0) return no('Their pila are all thrown. Reinforce brings more');
    if (r.mode && r.mode.k === c) return yes(`Their target now: ${r.mode.t.short}`);
    const t = nearestFoe(r); return t ? yes(`Click an enemy to choose. Nearest: ${t.short}, about ${paces(Math.hypot(t.x - r.x, t.y - r.y))} paces away`) : no('No enemy in sight yet');
  }
  if (c === 'auto') return r.auto ? yes('Acting on their own now: press again, or give them any order, to take them back') : yes(`They would act on ${teamOf(r) && teamOf(r).cmd ? 'their group commander\'s stance' : 'their own judgement'}`);
  const light = r.kind === 'skirm';
  if (c === 'rally') { const w = rallyWhy(r); return w ? no(w) : yes(inBattle(r) ? 'The officer would steady them where they stand: morale up by 30 and to at least 75, losses halved for 8 seconds, still fighting' : 'They would halt and dress ranks for 8 seconds: morale climbs fast, but they cannot move or throw'); }
  if (r.kind === 'art' && !['hold', 'halt', 'reinforce'].includes(c)) return no('The crew serve their engine: they shoot by themselves, and move where you click');
  if (r.kind === 'cav' && ['testudo', 'square', 'relieve'].includes(c)) return no('Horsemen cannot do this');
  if (light && (c === 'testudo' || c === 'square' || c === 'relieve')) return no(c === 'relieve' ? 'Velites cannot do this: only hastati and principes relieve each other' : 'Velites cannot do this: their shields are too small and they fight spread out');
  if (['line', 'column', 'testudo', 'square'].includes(c)) {
    if (r.form === c) return yes('They are in this formation now');
    if (r.garrison) return no(`${who} are holding ${r.garrison.name}: march them out first`);
    if (c === 'square' && MAP.isWood(r.x, r.y)) return no('No room to form it among the trees');
    return r.melee ? yes('They are already fighting, so it will not help until this fight is over') : yes(`${who} will change formation now`);
  }
  if (c === 'charge') {
    if (r.melee) return no(`Already fighting ${r.melee.short}`);
    if (r.garrison) return no(`${who} are holding ${r.garrison.name}: march them out first`);
    const far = r.kind === 'cav' ? 700 : 260, t = r.target && r.target.state !== 'gone' ? r.target : nearestEnemyReg(r, far, r.kind === 'cav' ? 3.2 : 1.2); if (!t) return no(`Nobody to charge: no enemy within about ${paces(far)} paces${r.kind === 'cav' ? '' : ' in front'}`);
    const mu = matchup(r, t); return yes(`Would charge ${t.short}: ${rating(mu.adv)}, ×${mu.adv.toFixed(1)}${mu.why.length ? ' (' + mu.why.slice(0, 2).join(', ') + ')' : ''}`);
  }
  if (c === 'relieve') {
    if (r.garrison) return no(`${who} are behind walls: nobody can step in for them there`);
    const b = relieverFor(r); return b ? yes(`${b.short} would take over from ${who}`) : no(`Nobody can step in: it needs a fresh, steady unit of foot within about ${paces(RELIEF.reach)} paces that is not fighting`);
  }
  if (c === 'hold') return r.hold ? yes('Holding now: press again to let them throw') : r.ty.pila && !r.pila ? no('Nothing to hold: their pila are all thrown. Reinforce brings more') : r.kind === 'art' ? yes('The engine is shooting whenever it has a target') : r.kind !== 'skirm' && !r.ty.pila ? no('Nothing to hold: they carry nothing to throw') : yes(r.ty.pila ? `${r.pila} volley${r.pila > 1 ? 's' : ''} left, thrown when the enemy is close` : 'They are throwing freely');
  if (c === 'halt') return r.melee ? no('They are in a fight and cannot simply stop') : r.moving || r.charge || r.queue.length ? yes('They would stop where they are') : yes('They are standing still already');
  if (c === 'reinforce') {
    if (strength(r) >= r.maxMen) return no(`${who} are at full strength`); if (reserves.ro <= 0) return no('Your reserve is empty');
    if (r.melee || nearestEnemyReg(r, 260)) return no(`The enemy is too close: pull them back about ${paces(260)} paces first`);
    const w = Math.ceil(20 - (T - (r.reinfT || -99))); if (w > 0) return no(`A draft has just gone: ready again in ${w} seconds`);
    const k = Math.min(r.kind === 'art' ? 2 : r.kind === 'cav' ? 3 : 8, r.maxMen - strength(r), reserves.ro); return yes(`${k} ${r.kind === 'cav' ? 'horsemen' : 'men'} would join, leaving ${reserves.ro - k} in reserve`);
  }
  return yes('');
}
const tiredWord = f => f < 20 ? 'fresh' : f < 45 ? 'warmed up' : f < 70 ? 'tired' : 'exhausted';
const heartWord = m => m > 75 ? 'steady' : m > 50 ? 'holding' : m > 35 ? 'shaken' : 'about to run';
// what the card's one-word state means, when it needs saying
function stateNote(r) {
  if (r.state === 'gone') return 'They have left the field.';
  if (r.state === 'rout') return r.rallied >= 3 ? 'Routing: they have broken too often and will not come back.' : 'Routing: they run for the rear, and rally by themselves once nobody is near them.';
  if (r.dis > 0) return 'Disordered: ranks broken up by a fence, a stream or pila. They fight and throw worse for a few seconds.';
  if (T < r.pin) return 'Shields dragged down by pila: they fight a fifth worse for a moment.';
  if (r.morale < 35) return 'Wavering: they are close to running. Relieve them or pull them back.';
  if (r.fat > 45) return 'Tired: they hit noticeably weaker. Relieve them, or let them stand still to recover.';
  return null;
}
const PANEL = {
  brk: ['Break marker', ['The units after a break, up to the next one, are a group. Click for the group\'s menu: select it, hand it to an AI commander, or remove the break.', 'Drag a break to where a group should start; drag it off the strip to remove it.']],
  bai: ['Group AI', ['Hand every unit in this group (from this break to the next) to an AI commander in one click, using his own judgement. Click again to take them all back. Click the break itself to give the commander a stance or a place.']],
  newbreak: ['Add a break', ['Drag it between two tabs to split a group there, or click to put one before the selected unit.']],
  team: ['Group', ['Click to select every unit in the group. Double-click to rename it.', 'Drag a card here from another group to move it, or use the small menu on a card.']],
  teamcmd: ['Commander', ['Hand the whole group to an AI commander: Attack, Hold, Defend a place, Support another group, or his own judgement.', 'Then click the map to show him where. Give any unit an order yourself to take it back.']],
  cardmenu: ['Unit menu', ['Let this unit act on its own orders, or move it to another group.']],
  newteam: ['New group', ['Makes an empty group. Drag cards onto it, or drop a card here to start a group with it.']],
  strength: ['Strength of the armies', ['How many of each side are still standing. Rome in red, the Gauls in green.', 'An army is beaten when three fifths of its units stay broken for about half a minute.']],
  clock: ['Time until nightfall', ['When it runs out, the side with more points wins.']],
  reserves: ['Reserve', ['Men waiting behind the lines. Select a battered unit and press Reinforce (R) to send up to 8 of them.', `It fills up again by itself: ${GROW.base} men a minute from the rear, and ${GROW.point} more for each point of every place with buildings that you hold (more in a grand battle).`, 'Take the camp early: the first side there gets a dozen men or more at once.']],
  points: ['Points, Rome first', ['Scored every minute for each place you hold.', 'March a unit into a farmstead, hamlet or hall, or click its houses to put men inside.']],
  bSpeed: ['Game speed', ['Switch between normal and double speed.']], bPause: ['Pause', ['Space does the same. You can still give orders while paused.']],
  bMap: ['Map of the field', ['Shows or hides the small map of the whole field in the corner (P). Click on the map to look there.', 'Hidden at first; the game remembers your choice.']],
  bHide: ['Hide the interface', ['Clears everything off the screen: panels, names, bars and tips (U). Press U again, or the small Show button, to bring it all back.', 'Your orders and keys still work while it is hidden.']],
  bSound: ['Sound', ['Turn all sound on or off (M). Music and effects have their own sliders in Settings.']], bLens: ['Settings', ['Zoom, the lens and film grain, the look, picture quality and volume.']], bHelp: ['Controls', ['Every order and key, and how to fight, on one page.']],
  mini: ['The field', ['Click to look there. Red squares are yours (gold when selected), green are Gauls, rings are places worth points.']],
};
// { title, key, lines, now, use } for whatever part of the panels is under the pointer
function panelTip(el) {
  if (el.dataset.c) { const o = ORDERS[el.dataset.c]; if (!o) return null; const n = sel && sel.side === 'ro' ? mine().length : 0;
    return { title: o[0], key: o[1], lines: o[2], use: o[3], now: n > 1 ? { ok: true, text: `Goes to all ${n} units you have selected` } : n || sel ? orderNow(el.dataset.c, sel) : null }; }
  if (el.classList.contains('card')) { const r = regs[+el.dataset.i]; if (!r) return null; const b = r.kind === 'line' && r.state === 'ok' ? relieverFor(r) : null;
    const lines = [...(ABOUT[r.type] || []), `${strength(r)} of ${r.maxMen} men standing${!r.ty.off || (r.off && r.off.alive) ? '' : '. Their centurion is dead, so they recover heart slowly'}`];
    if (r.ty.pila) lines.push(r.pila ? `Arrows: ${r.pila} volley${r.pila > 1 ? 's' : ''} of pila left` : 'No arrows: pila all thrown, fighting with the sword');
    return { title: r.name, key: String(regs.filter(q => q.side === 'ro').indexOf(r) + 1), lines, bars: [['heart', `Morale ${Math.round(r.morale)}: ${heartWord(r.morale)}. Below about 28 they run`, r.morale], ['wind', `Energy ${Math.round(100 - r.fat)}: ${tiredWord(r.fat)}. Spent men hit half as hard; standing still brings it back`, 100 - r.fat]],
      state: stateNote(r), use: r.state !== 'ok' ? null : b && (r.melee || r.fat > 30) ? `${b.short} can relieve them: press E` : 'Click to command them. Shift-click to add them to a group' }; }
  const p = PANEL[el.dataset.tip]; return p ? { title: p[0], lines: p[1] } : null;
}
let tipEl = null, tipFor = '';
const TIPPED = '[data-c],[data-tip]';   // unit tabs open their own card instead
function showTip(el) {
  const box = $('tip'), t = el && panelTip(el); tipEl = t ? el : null;
  if (!t) { box.hidden = true; tipFor = ''; return; }
  const add = (cls, text, tag = 'p') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
  const kids = [add('', t.title, 'h4')]; if (t.key) kids[0].append(add('', t.key, 'kbd'));
  for (const l of t.lines) kids.push(add('', l));
  for (const [cls, text, v] of t.bars || []) { const d = add('tb ' + cls, text), i = document.createElement('i'), u = document.createElement('u'); u.style.width = clamp(v, 0, 100) + '%'; if (cls === 'heart') u.style.background = v > 50 ? '#5f9a3c' : v > 25 ? '#c08a1e' : '#c03a26'; i.append(u); d.prepend(i); kids.push(d); }
  if (t.state) kids.push(add('no', t.state)); if (t.use) kids.push(add('use', t.use)); if (t.now && t.now.text) kids.push(add(t.now.ok ? 'yes' : 'no', `Now: ${t.now.text}`));
  // only touch the page when the words change, so a tip left open does not flicker
  const sig = kids.map(k => k.textContent).join('|'); if (sig !== tipFor) { box.replaceChildren(...kids); tipFor = sig; }
  box.hidden = false; const rc = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  const top = el.closest('#bottom') ? $('bottom').getBoundingClientRect().top : rc.top; // clear of the order buttons
  box.style.left = clamp(rc.left + rc.width / 2 - w / 2, 8, W - w - 8) + 'px'; box.style.top = (top - h - 8 > 6 ? top - h - 8 : Math.min(H - h - 8, rc.bottom + 10)) + 'px';
}
// the cards are rebuilt whenever the selection changes, so an open tip finds its card or button again by what it stands for
function refreshTip() {
  if (!tipEl) return; let el = tipEl;
  if (!el.isConnected) el = el.classList.contains('card') ? document.querySelector(`.card[data-i="${el.dataset.i}"]`) : document.querySelector(`[data-tip="${el.dataset.tip}"]${el.dataset.t ? `[data-t="${el.dataset.t}"]` : el.dataset.i ? `[data-i="${el.dataset.i}"]` : ''}`);
  showTip(el);
}
document.addEventListener('pointerover', e => showTip(e.target.closest ? e.target.closest(TIPPED) : null));
document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) showTip(e.target.closest(TIPPED)); });
document.documentElement.addEventListener('pointerleave', () => showTip(null));
document.addEventListener('keydown', e => { if (e.key === 'Escape') showTip(null); });
function togglePause() { paused = !paused; $('bPause').textContent = paused ? 'Resume' : 'Pause'; $('bPause').classList.toggle('on', paused); }
function syncLensUI() { $('sZoom').value = Math.round(cam.z * 100); }
let endHold = { ro: 0, ga: 0 };
function checkEnd(dt = 0) {
  if (over) return;
  const lost = side => regs.filter(r => r.side === side).reduce((a, r) => a + r.maxMen - strength(r), 0);
  const mins = () => T < 90 ? 'barely a minute' : Math.round(T / 60) + ' minutes';
  const finish = (title, text, won) => { over = true; $('endT').textContent = title; $('endP').textContent = `${text} Points ${score.ro} to ${score.ga}. Roman losses ${lost('ro')} men, Gallic ${lost('ga')}.`; $('end').hidden = false; SND.stinger(won); if (DEMO) setTimeout(() => { $('end').hidden = true; setup(); }, 8000); };
  for (const s of ['ro', 'ga']) {
    const rs = regs.filter(r => r.side === s && r.kind !== 'art' && !(s === 'ga' && r.hidden));
    const broken = rs.filter(r => r.state === 'rout' || r.state === 'gone' || strength(r) < r.maxMen * .25).length;
    const dead = rs.filter(r => r.state === 'gone' || strength(r) < r.maxMen * .25).length;
    endHold[s] = broken >= Math.ceil(rs.length * .6) ? endHold[s] + dt : 0;
    if (endHold[s] > 35 || // long enough that nobody is coming back: broken men often rally within half a minute
       dead >= Math.ceil(rs.length * .6)) {
      if (s === 'ga') finish('The Gauls break', `After ${mins()} of fighting the warbands stream away into the hills.`, true);
      else finish('Your legion is broken', `The Gauls carry the field after ${mins()}.`, false);
      return;
    }
  }
  if (T >= TERR.limit) {
    if (score.ro > score.ga) finish('The field is yours', 'Night falls with your men holding the ground that matters.', true);
    else if (score.ga > score.ro) finish('The Gauls hold the field', 'Night falls with the Gauls holding more of the ground that matters.', false);
    else finish('Neither side gives way', 'Night falls on a drawn field.', false);
  }
}

// ---------------- the loop ----------------
let last = 0;
let ema = 16, qT = 0, errs = 0;
function guard(fn, what) { try { fn(); } catch (e) { errs++; if (errs < 5) console.error(what, e); } }
function frame(ts) {
  requestAnimationFrame(frame);
  const raw = (ts - last) || 16, rdt = Math.min(.05, raw / 1000); last = ts;
  ema += (Math.min(raw, 100) - ema) * .05; qT += rdt;
  if (quality === 'auto' && qT > 2) { qT = 0;
    if (ema > 24 && Q > .55) { Q = Math.round((Q - .1) * 100) / 100; sizeBuffers(); }
    else if (ema < 15 && Q < 1) { Q = Math.round((Q + .05) * 100) / 100; sizeBuffers(); } }
  tutTick(rdt);
  if (!paused && !over && !(TUT.active && TUT.frozen)) {
    let left = rdt * speedMul; while (left > 0) { const dt = Math.min(.033, left); left -= dt; guard(() => step(dt), 'step'); }
  }
  // camera
  const pan = 520 / cam.z * rdt;
  if (keys.w || keys.arrowup) { cam.y -= pan; follow = false; } if (keys.s || keys.arrowdown) { cam.y += pan; follow = false; }
  if (keys.a || keys.arrowleft) { cam.x -= pan; follow = false; } if (keys.d || keys.arrowright) { cam.x += pan; follow = false; }
  // the followed unit sits low in the middle of the screen (CAM_LEAD of the screen's height below centre), so you see
  // the ground ahead of it
  if (follow && sel && sel.state !== 'gone' && !(drag && drag.form)) { const k = Math.min(1, rdt * 3); cam.x += (sel.x - cam.x) * k; cam.y += (sel.y - 20 - H * CAM_LEAD / cam.z - cam.y) * k; }
  clampCam();
  // the preview's camera moves to wherever the fighting is hottest every 14 seconds, unless you have just taken over
  if (DEMO && !paused && !over && performance.now() - userT > 30000 && (dirT += rdt) > 14) { dirT = 0;
    let best = null, bs = -1; for (const r of regs) { if (r.state === 'gone' || r.hidden || !strength(r)) continue;
      const sc = (r.melee ? 50 : 0) + (r.charge ? 30 : 0) + (r.state === 'rout' ? 10 : 0) + Math.max(0, 20 - (T - r.lastHit)) + (T - (r.lastFired || -99) < 4 ? 8 : 0) + (r.side === 'ro' ? 2 : 0);
      if (sc > bs) { bs = sc; best = r; } }
    if (best) { sel = best; group = new Set(best.side === 'ro' ? [best] : []); follow = true; buildCards(); } }
  // lens focus: the followed regiment, else the mouse, else the middle
  let f, ga = 0;
  if (follow && sel && sel.state !== 'gone') { f = w2v(sel.x, sel.y - 12); ga = regRadius(sel) * cam.z * .55; }
  else if (mouseV) f = mouseV; else f = { x: W / 2, y: H / 2 };
  const k = Math.min(1, rdt * 8); focus.x += (f.x - focus.x) * k; focus.y += (f.y - focus.y) * k; focus.r += (ga - focus.r) * k;
  guard(drawScene, 'draw'); guard(composite, 'lens'); guard(drawOverlay, 'overlay');
  if ((uiT = (uiT || 0) + rdt) > .25) { uiT = 0; guard(updateCards, 'hud'); }
}
let uiT = 0;
function step(dt) {
  T += dt;
  aiT -= dt; if (aiT <= 0) { aiT = .8; if (!TUT.active) { aiTick('ga'); aiTick('ro'); } }
  for (const r of regs) updateReg(r, dt);
  for (const m of figs) if (m.alive) updateFig(m, dt);
  for (const m of bodies) if (m.deadT < 3) updateFig(m, dt);
  if ((pruneT = (pruneT || 0) + dt) > 1) { pruneT = 0; figs = figs.filter(m => m.alive); }
  for (const r of regs) if (alive(r).some(m => m.anim === 'fire' || m.anim === 'fire-kneel' || m.anim === 'fire-gun')) r.lastFired = T;
  updateDarts(dt);
  updateObjectives(dt); growReserves(dt);
  updateDamage(dt);
  checkContacts(dt);
  for (const r of regs) if (r.kind === 'cav' && r.moving && r.state !== 'gone') { const fast = r.charge || r.recoil > 0 || r.state === 'rout'; if (Math.random() < dt * (fast ? 14 : 6)) { const m = alive(r)[Math.random() * alive(r).length | 0]; if (m) SND.hoof(m.x, m.y); } }
  // men on foot: each unit beats its own time, set by how fast it is really going (line, column, testudo, wading, running)
  for (const r of regs) { if (r.kind === 'cav' || r.kind === 'art' || !r.moving || r.state === 'gone' || r.hidden || !(r.spd > 1)) { r.stepT = 0; continue; }
    r.stepT = (r.stepT || 0) - dt; if (r.stepT > 0) continue; const loose = r.kind === 'skirm' || r.state === 'rout' || r.charge || r.dis > 0;
    SND.march(r.x, r.y, strength(r) / r.maxMen, !!loose); r.stepT = clamp(MARCH.beat * Math.pow(SPEED.line / r.spd, MARCH.bend), MARCH.quick, MARCH.slow) * (loose ? rnd(.75, 1.25) : rnd(.98, 1.02)); }
  for (const f of fx) { f.t += dt;
    if (f.k === 'chip') { f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 160 * dt; f.z = Math.max(0, f.z + f.vz * dt); }
    if (f.k === 'drop') { f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 220 * dt; f.z += f.vz * dt; if (f.z <= 0) { f.t = f.life; splat(f.x, f.y, .25, rnd(0, 6.28)); } } }
  fx = fx.filter(f => f.t < f.life);
  const wind = { x: 7, y: -2.5 };
  for (const s of smoke) { s.t += dt; s.r += s.vr * dt; s.vr *= .992; s.x += wind.x * dt; s.y += wind.y * dt; }
  smoke = smoke.filter(s => s.t < s.life);
  if (bodies.some(m => m.deadT > 2.5)) {
    for (const m of bodies) if (m.deadT > 2.5) { drawSprite(bctx, m.key, m.anim, m.dir, m.t, m.x, m.y, 1, null, false, m); }
    bctx.setTransform(1, 0, 0, 1, 0, 0); bodies = bodies.filter(m => m.deadT <= 2.5);
  }
  if (fx.length > 1400) fx.splice(0, fx.length - 1400);
  checkEnd(dt);
}

// ---------------- the tutorial ----------------
// The steps come once the orders are settled; until then the button is left off the start screen.
const TUT = { active: false, i: 0, frozen: false, play: 0, glide: 0, goal: null };
const TSTEPS = [];
function tutStart() { /* to come */ }
function tutStep() {
  const st = TSTEPS[TUT.i]; TUT.frozen = true; TUT.glide = 1.4;
  $('tutText').textContent = st.text(); $('tutNext').hidden = !st.button; if (st.button) $('tutNext').textContent = st.button; $('tutSkip').hidden = st.expect === 'done';
  $('tutBox').hidden = false;
  const g = st.at ? st.at() : null; TUT.goal = g; if (g) follow = false;
}
function tutOn(kind, who) {
  if (!TUT.active || !TUT.frozen) return; const st = TSTEPS[TUT.i]; if (kind !== st.expect) return;
  if (st.who && who !== st.who()) return;
  TUT.frozen = false; TUT.play = st.play || 0; $('tutBox').hidden = true; if (st.after) st.after(); if (!TUT.play) tutNext();
}
function tutNext() { TUT.i++; if (TUT.i >= TSTEPS.length) tutEnd(); else tutStep(); }
function tutEnd() {
  TUT.active = false; TUT.frozen = false; $('tut').hidden = true; follow = true;
  try { localStorage.setItem('antiquity.tutorial', 'done'); } catch (_) { /* private mode: it will simply be offered again */ }
}
function tutTick(dt) {
  if (!TUT.active) return;
  if (!TUT.frozen && TUT.play > 0) { TUT.play -= dt; if (TUT.play <= 0) tutNext(); }
  if (TUT.frozen && TUT.goal && TUT.glide > 0) { TUT.glide -= dt; const k = Math.min(1, dt * 5); cam.x += (TUT.goal.x - cam.x) * k; cam.y += (TUT.goal.y - cam.y) * k; clampCam(); }
}
// only the action being taught goes through while a step waits; nothing goes through while the battle plays on
function tutGate(kind) {
  if (!TUT.active) return true;
  if (TUT.frozen && TSTEPS[TUT.i].expect === kind) return true;
  toast({ side: 'ro' }, TUT.frozen ? 'Follow the orange marker, or skip the tutorial' : 'Watch for a moment');
  return false;
}
// dim everything but the spot to use, ring it with a turning dashed circle and draw a line to it from the box
function drawTut(ctx) {
  if (!TUT.active || !TUT.frozen) return;
  const st = TSTEPS[TUT.i]; let tx, ty;
  if (st.el) { const el = document.querySelector(st.el); if (!el) return; const rc = el.getBoundingClientRect(); tx = rc.left + rc.width / 2; ty = rc.top + rc.height / 2; }
  else if (st.at) { const p = st.at(); if (!p) return; const v = w2v(p.x, p.y); tx = v.x; ty = v.y; }
  const box = $('tut'); box.classList.toggle('top', tx === undefined || ty > H * .48); box.classList.toggle('bottom', tx !== undefined && ty <= H * .48);
  if (tx === undefined) return;
  const now = performance.now() / 1000, R = (st.el ? 26 : 34) + Math.sin(now * 4) * 3;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(tx + R + 14, ty); ctx.arc(tx, ty, R + 14, 0, Math.PI * 2, true); ctx.fill('evenodd');
  const br = $('tutBox').getBoundingClientRect(), ax = clamp(tx, br.left + 24, br.right - 24), ay = ty > br.bottom ? br.bottom : br.top;
  const d = Math.hypot(tx - ax, ty - ay) || 1, ex = tx - (tx - ax) / d * (R + 4), ey = ty - (ty - ay) / d * (R + 4);
  ctx.lineCap = 'round'; ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.arc(tx, ty, R, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
window.__dmg = { damageTree: (p, a, f) => damageTree(p, a, f), damageBuilding: (b, a) => damageBuilding(b, a), treesNear: (x, y, r) => treesNear(x, y, r), wear: () => { let n = 0, h = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < wearS.length; i++) { if (wearN[i] > 0) n++; h[wearS[i]]++; } return { n, h }; } };   // for the tests
window.__tut = { TUT, TSTEPS };   // for the tests
// the preview page has no tutorial, so these buttons may be absent
const onClick = (id, f) => { const e = $(id); if (e) e.onclick = f; };
onClick('tutSkip', () => tutEnd());
onClick('tutNext', () => { if (TSTEPS[TUT.i].expect === 'done') tutEnd(); else tutOn('next'); });
onClick('bTut', () => { startSound(); tutStart(); });
try { if (localStorage.getItem('antiquity.tutorial') !== 'done') $('bTut').classList.add('first'); } catch (_) { /* no storage: no highlight */ }

// ---------------- wiring ----------------
$('orders').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (b.classList.contains('off')) { if (sel) toast(sel, orderNow(b.dataset.c, sel).text); return; } command(b.dataset.c); });
{ const mc = $('mini'); let down = false; const go = e => { const rc = mc.getBoundingClientRect(); follow = false; cam.x = (e.clientX - rc.left) / rc.width * WW; cam.y = (e.clientY - rc.top) / rc.height * WH; clampCam(); };
  mc.addEventListener('pointerdown', e => { down = true; mc.setPointerCapture(e.pointerId); go(e); }); mc.addEventListener('pointermove', e => { if (down) go(e); }); mc.addEventListener('pointerup', () => { down = false; }); }
$('bPause').onclick = togglePause;
$('bSpeed').onclick = () => { speedMul = speedMul === 1 ? 2 : 1; $('bSpeed').textContent = speedMul + '×'; };
$('bLens').onclick = () => { $('lensbox').hidden = !$('lensbox').hidden; };
for (const id of ['bHide', 'bShow']) $(id).onclick = e => { e.currentTarget.blur(); toggleUi(); };
$('bHelp').onclick = () => { $('help').hidden = !$('help').hidden; };
$('sZoom').oninput = e => { cam.z = e.target.value / 100; clampCam(); };
$('sBand').oninput = e => lens.band = e.target.value / 100;
$('sBlur').oninput = e => lens.blur = e.target.value / 100;
$('sLens').oninput = e => lens.lens = e.target.value / 100;
$('sGrain').oninput = e => lens.grain = e.target.value / 100;
$('cSun').onchange = e => lens.sun = e.target.checked;
$('sMood').onchange = e => { lens.grim = e.target.value === 'grim'; };
$('sTorch').onchange = e => { TORCH.when = e.target.value; };
$('sQual').onchange = e => { quality = e.target.value; if (quality !== 'auto') { Q = +quality; } sizeBuffers(); };
document.querySelectorAll('.diff button').forEach(b => b.onclick = () => {
  diff = b.dataset.d; document.querySelectorAll('.diff button').forEach(x => x.classList.toggle('on', x.dataset.d === diff));
  if (!over && T < 1) { D = DIFFS[diff]; startReserves(); } });
document.querySelectorAll('.ground button').forEach(b => b.onclick = () => {
  groundPick = b.dataset.g; document.querySelectorAll('.ground button').forEach(x => { x.classList.toggle('on', x.dataset.g === groundPick); x.setAttribute('aria-pressed', x.dataset.g === groundPick); });
  if (!over && T < 1) { setup(); clampCam(); } });
document.querySelectorAll('.size button[data-s]').forEach(b => b.onclick = () => {
  size = b.dataset.s; document.querySelectorAll('.size button[data-s]').forEach(x => { x.classList.toggle('on', x.dataset.s === size); x.setAttribute('aria-pressed', x.dataset.s === size); });
  if (!over && T < 1) { setup(); clampCam(); } });
// the era on the start screen: the two games are neighbours on the site, each a page of its own. The row stays
// hidden where the other one is not next door (a copy of this game on its own somewhere else).
if (location.pathname.includes('/not-so-fragile-antiquity/')) document.querySelectorAll('.era').forEach(row => { row.hidden = false;
  row.querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.era !== 'not-so-fragile-antiquity') location.href = `../${b.dataset.era}/`; }; }); });
$('again').onclick = () => { $('end').hidden = true; setup(); };
addEventListener('resize', () => { resize(); clampCam(); });
resize(); makeSmokeBlob();
loadSprites(p => { $('prog').style.width = Math.round(p * 100) + '%'; }).then(() => {
  setup(); $('begin').disabled = false; if ($('bTut')) $('bTut').disabled = false; $('begin').textContent = 'Take command';
  if (DEMO) { $('intro').hidden = true; paused = false; document.querySelector('#top h1').textContent = 'A Not So Fragile Antiquity · preview, AI against AI'; }
  requestAnimationFrame(frame);
}).catch(e => { $('begin').textContent = 'Sprites failed to load'; console.error(e); });
// the map of the whole field: hidden unless you want it (Map button or P), remembered between battles
function toggleMap(on) {
  const box = $('minibox'); on = on ?? box.hidden; box.hidden = !on; $('bMap').classList.toggle('on', on); $('bMap').setAttribute('aria-pressed', on);
  try { localStorage.setItem('antiquity.map', on ? 'on' : 'off'); } catch (_e) { /* private mode: just not remembered */ }
}
onClick('bMap', () => toggleMap());
try { if (localStorage.getItem('antiquity.map') === 'on') toggleMap(true); } catch (_e) { /* private mode */ }
// the menu in the top right corner: opens and closes on its button; picking an item closes it (except the quick
// toggles, speed and sound), and so does a click anywhere else or Escape
function menuOpen(on) { $('menu').hidden = !on; $('bMenu').setAttribute('aria-expanded', on); $('bMenu').classList.toggle('on', on); }
onClick('bMenu', () => menuOpen($('menu').hidden));
$('menu').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id !== 'bSpeed' && b.id !== 'bSound') menuOpen(false); });
addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#topbtns')) menuOpen(false); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) menuOpen(false); });
paused = true;
const EAR = 130;   // px round the selected unit within which everything can be heard, wherever the camera is
const startSound = () => SND.init((x, y) => ({ ...w2v(x, y), W, H, z: cam.z, own: !!sel && sel.state !== 'gone' && Math.hypot(x - sel.x, y - sel.y) < EAR }));
// Running water is heard only close to it: full on the bank, fading to nothing a little way off, measured on the
// ground from whichever is nearer, the selected unit or the middle of the screen (zoomed in close enough to listen)
const WATER_EAR = { near: 40, far: 260, zoom: 1.1 };   // px of full sound, px where it has gone, least zoom for the screen to listen
function hearWater() {
  if (!SND.ready) return; let best = null, bl = 0;
  const ears = []; if (cam.z >= WATER_EAR.zoom) ears.push(cam); if (sel && sel.state !== 'gone') ears.push(sel);
  for (const [line, k] of [[MAP.stream, 1], ...(MAP.brooks || []).map(b => [b, .6])]) for (const e of ears) {
    if (!line || line.length < 2) continue; let q = null, bd = 1e12;
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((e.x - a.x) * dx + (e.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), x = a.x + dx * t, y = a.y + dy * t, d = (x - e.x) ** 2 + (y - e.y) ** 2; if (d < bd) { bd = d; q = { x, y }; } }
    const lvl = k * clamp(1 - (Math.sqrt(bd) - WATER_EAR.near) / (WATER_EAR.far - WATER_EAR.near), 0, 1);
    if (q && lvl > bl) { bl = lvl; best = q; }
  }
  if (best) SND.water(best.x, best.y, bl * bl); else SND.water(0, 0, 0);
}
setInterval(hearWater, 250);
$('begin').onclick = () => { $('intro').hidden = true; paused = false; startSound(); };
view.addEventListener('pointerdown', startSound);
$('bSound').onclick = () => { SND.setOn(!SND.on); $('bSound').textContent = SND.on ? 'Sound on' : 'Sound off'; $('bSound').classList.toggle('on', !SND.on); };
$('sMusic').oninput = e => SND.setMusic(e.target.value / 100);
$('sFx').oninput = e => SND.setFx(e.target.value / 100);
window.__perf = (n = 20) => { const out = {}; for (const [k, f] of [['scene', drawScene], ['lens', composite], ['overlay', drawOverlay]]) { const t0 = performance.now(); for (let i = 0; i < n; i++) f(); out[k] = +((performance.now() - t0) / n).toFixed(2); } out.alive = figs.filter(m => m.alive).length; out.bodies = bodies.length; out.smoke = smoke.length; out.fx = fx.length; return out; };
window.__dbg = { drawSprite,  relieve: r => relieve(r), get darts() { return darts; },  get regs() { return regs; }, get T() { return T; }, get map() { return MAP; }, get score() { return score; }, get teams() { return teams; }, get strip() { return strip; }, setCommand, setAuto, get stats() { return STATS; }, get reserves() { return { ...reserves }; }, growth: s => growth(s), concealed: (r, d) => concealed(r, d), cam, step: (n, dt = .033) => { for (let i = 0; i < n; i++) step(dt); }, setFollow: v => follow = v, order, enterGarrison, select: i => select(regs[i]), command };
}
