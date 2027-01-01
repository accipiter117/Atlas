// The inside of a helmet, from inside. The plates come up, in and down across his eyes, every one a real piece with a back to it, and lock.
// Then half a second of nothing at all. Then the inside of the helmet, which is all small lit panels, comes on in a ripple from the middle out, until he has his whole view
// back with the corners dark. K again: the panels go out from the edges in, and the daylight comes in between the plates.
'use strict';
const INHELM = {
  // Helmets whose faces are plate, so he sees by a screen. Glass ones you simply look through, and they keep the plain visor
  on: /^(splitf|slab|conem|relic|ragm|door|brk|deep_|wrth|mono|arr_|carm|jnk|yrd|lgn|anch|slit|blank|sensor|canist|cage|robo|tunnel|corp|legion|deep)$/,
  dark: .5, sweep: .6, settle: .4, // seconds: black, the ripple crossing his view, and the last panels clearing
  off: .34, slow: 1.2, fov: 35,
  // the light of the screen, and of the small lamps
  glow: [.62, .86, .92], lamp: [1, .2, .1] };
function makeInHelm(X) {
  const { T, gl, U, S } = X, Q = { p: 0, b: 0, to: 0 }, D = Math.PI / 180, cl = v => Math.max(0, Math.min(1, v)), ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const P = (a, e, r = 11) => [r * Math.sin(a * D) * Math.cos(e * D), r * Math.sin(e * D), -r * Math.cos(a * D) * Math.cos(e * D)];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // ---------- paint: worn metal that repeats, and a sheet of small print
  const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const metalT = () => paint(256, 256, (g, w, h) => { g.fillStyle = '#8d8d8d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const v = rnd() < .6 ? 60 : 200; g.fillStyle = `rgba(${v},${v},${v},${.03 + rnd() * .07})`; const r = 4 + rnd() * 34; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * (.3 + rnd() * .7), rnd() * 3, 0, 7); g.fill(); } for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(${rnd() < .7 ? '235,235,235' : '20,20,20'},${.12 + rnd() * .3})`; g.lineWidth = .6 + rnd(); const x = rnd() * w, y = rnd() * h, a = -.5 + rnd() * 1.1, l = 6 + rnd() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  const WORDS = ['CORVANE', 'LATCH 04  >>', 'SEAL CHECK', 'DO NOT LOAD PAD', 'OPTIC  L / R', '7.2 V', 'REV C  0117', 'HEAD THIS WAY UP'];
  const wordT = () => paint(256, 256, (g, w) => { g.clearRect(0, 0, w, 256); g.fillStyle = '#fff'; g.textBaseline = 'middle'; WORDS.forEach((s, i) => { g.font = `bold ${i ? 19 : 26}px monospace`; g.fillText(s, 4, i * 32 + 17, 248); }); });
  // ---------- building. Each corner: how light, how much it glows, how shiny, and what it is (0 metal, 1 print, 2 the screen)
  const part = (name, move) => ({ name, move, v: [], n: [], t: [], k: [] });
  const tri = (o, a, b, c, k, uv) => { const n = unit(cross(sub(b, a), sub(c, a))); [a, b, c].forEach((p, i) => { o.v.push(...p); o.n.push(...n); o.t.push(...(uv ? uv[i] : [p[0] * .11 + p[2] * .05, p[1] * .11 + p[2] * .03])); o.k.push(...k); }); };
  const quad = (o, a, b, c, d, k, uv) => { tri(o, a, b, c, k, uv && [uv[0], uv[1], uv[2]]); tri(o, a, c, d, k, uv && [uv[0], uv[2], uv[3]]); };
  const M = (a, s = .5, e = 0) => [a, e, s, 0], STEEL = M(.5, .7), DARK = M(.24, .35), PAD = M(.13, .05), BRIGHT = M(.85, 1), RUB = M(.09, .5), LED = [.3, 1, 0, 0];
  // A plate with a bevelled edge. Corners in degrees as he sees them, so plates that share corners meet exactly
  const slab = (o, pts, k = STEEL, { r = 11, bev = .55, in_ = 1.5, th = 1.3, mid = 0, skin } = {}) => { const c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]), N = pts.length, ins = pts.map(p => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return P(c[0] + (p[0] - c[0]) * (1 - in_ / l), c[1] + (p[1] - c[1]) * (1 - in_ / l), r - bev); }), rim = pts.map(p => P(p[0], p[1], r)), back = pts.map(p => P(p[0], p[1], r + th)), m = P(c[0], c[1], r - bev - mid);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(o, m, ins[i], ins[j], skin || k); quad(o, ins[i], rim[i], rim[j], ins[j], [k[0] * 1.5, 0, Math.min(1, k[2] + .3), 0]); quad(o, rim[i], back[i], back[j], rim[j], [k[0] * .8, 0, k[2], 0]); } };
  const frame = (a, e) => { const n = unit(P(a, e, -1)), x = unit([Math.cos(a * D), 0, Math.sin(a * D)]); return [x, unit(cross(n, x)), n]; };
  const box = (o, a, e, r, w, h, d, k = DARK, turn = 0) => { const c = P(a, e, r); let [x, y, n] = frame(a, e); const q = Math.cos(turn), s = Math.sin(turn), x2 = add([x[0] * q, x[1] * q, x[2] * q], y, s), y2 = add([y[0] * q, y[1] * q, y[2] * q], x, -s), g = (i, j, l) => add(add(add(c, x2, i * w / 2), y2, j * h / 2), n, l * d), F = [g(-1, -1, 1), g(1, -1, 1), g(1, 1, 1), g(-1, 1, 1)], R = [g(-1.08, -1.12, 0), g(1.08, -1.12, 0), g(1.08, 1.12, 0), g(-1.08, 1.12, 0)]; quad(o, ...F, k); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(o, F[i], R[i], R[j], F[j], [k[0] * 1.25, k[1], k[2], 0]); } };
  const can = (o, a, e, r, rad, d, k = STEEL, n = 8, hole = 0) => { const c = P(a, e, r), [x, y, z] = frame(a, e), ring = (q, l) => Array.from({ length: n }, (_, i) => add(add(add(c, x, Math.cos(i / n * 6.2832) * q), y, Math.sin(i / n * 6.2832) * q), z, l)), A = ring(rad, 0), B = ring(rad * .92, d), C = ring(rad * .62, d - hole), m = add(c, z, d - hole); for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(o, A[i], A[j], B[j], B[i], k); quad(o, B[i], B[j], C[j], C[i], [k[0] * 1.2, k[1], k[2], 0]); tri(o, C[i], C[j], m, hole ? [.03, 0, .2, 0] : k); } };
  const bolt = (o, a, e, r = 10.4) => { can(o, a, e, r, .24, .16, BRIGHT, 6); box(o, a, e, r - .15, .3, .06, .02, [.05, 0, 0, 0], a + e); };
  const hose = (o, pts, rad, k = RUB, ribs = 0) => { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...P(...p)))), n = pts.length * 5, F = cv.computeFrenetFrames(n, false), R = []; for (let i = 0; i <= n; i++) { const c = cv.getPoint(i / n), q = rad * (ribs && i % 2 ? .8 : 1); R.push(Array.from({ length: 6 }, (_, j) => { const u = Math.cos(j * 1.0472) * q, v = Math.sin(j * 1.0472) * q, a = F.normals[i], b = F.binormals[i]; return [c.x + a.x * u + b.x * v, c.y + a.y * u + b.y * v, c.z + a.z * u + b.z * v]; })); } for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) quad(o, R[i][j], R[i + 1][j], R[i + 1][(j + 1) % 6], R[i][(j + 1) % 6], k); };
  const print = (o, a, e, r, w, i, turn = 0) => { const c = P(a, e, r), [x, y] = frame(a, e), h = w * .125, q = Math.cos(turn), s = Math.sin(turn), x2 = add([x[0] * q, x[1] * q, x[2] * q], y, s), y2 = add([y[0] * q, y[1] * q, y[2] * q], x, -s), g = (u, v) => add(add(c, x2, u * w / 2), y2, v * h / 2), v1 = 1 - i / 8, v0 = v1 - 1 / 8; quad(o, g(-1, -1), g(1, -1), g(1, 1), g(-1, 1), [.62, 0, .1, 1], [[0, v0], [1, v0], [1, v1], [0, v1]]); };
  const pad = (o, pts, r) => slab(o, pts, PAD, { r, bev: .7, in_: 3, th: .5, mid: .35 });
  const RING = [[7.5, 9], [21, 14], [35, 11], [37, 0], [33, -13], [16, -15], [6, -10]];
  // ---------- how each comes in. u: 0 out of sight, 1 home
  const m4 = new T.Matrix4(), m5 = new T.Matrix4(), ax = new T.Vector3(), turn = (x, y, z, a, px, py, pz, ox = 0, oy = 0, oz = 0) => { m4.makeTranslation(px + ox, py + oy, pz + oz); m4.multiply(m5.makeRotationAxis(ax.set(x, y, z).normalize(), a * D)); return m4.multiply(m5.makeTranslation(-px, -py, -pz)); };
  let parts = null, scene, cam, mat, RT = null, dirty = 1, size = '';
  function build() {
    parts = []; const put = o => { const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', o.v, 3], ['normal', o.n, 3], ['uv', o.t, 2], ['kind', o.k, 4]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); o.m = new T.Mesh(g, mat); o.m.matrixAutoUpdate = false; o.m.frustumCulled = false; scene.add(o.m); parts.push(o); delete o.v; delete o.n; delete o.t; delete o.k; };
    scene = new T.Scene(); cam = new T.PerspectiveCamera(70, 1, .3, 60);
    mat = new T.ShaderMaterial({ side: T.DoubleSide, blending: T.NoBlending, uniforms: { tM: { value: metalT() }, tW: { value: wordT() }, uIn: { value: 0 }, uBl: { value: 0 } },
      vertexShader: 'attribute vec4 kind; varying vec3 vP,vN; varying vec2 vT; varying vec4 vK; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; vT=uv; vK=kind; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `precision highp float; varying vec3 vP,vN; varying vec2 vT; varying vec4 vK; uniform sampler2D tM,tW; uniform float uIn,uBl;
void main(){ if(vK.w>1.5){ gl_FragColor=vec4(0.,0.,0.,.5); return; } float al=vK.x; if(vK.w>.5){ float t=texture2D(tW,vT).a; if(t<.45) discard; } else { float t=texture2D(tM,vT*1.7).r; al*=.25+1.5*t*t*1.6; }
  vec3 N=normalize(vN),V=normalize(-vP); if(dot(N,V)<0.) N=-N; vec3 o=normalize(vec3(.25,.55,-.8)),b=normalize(vec3(-.3,.75,.6)); float hl=pow(max(dot(reflect(-o,N),V),0.),9.)*vK.z;
  float outl=al*(.20+.75*max(dot(N,b),0.)+1.5*max(dot(N,o),0.))+hl*.5; float inl=0.; for(int i=0;i<2;i++){ vec3 d=vec3(i==0?-3.7:3.7,0.,-8.6)-vP; float l=length(d); d/=l; inl+=(al*(.25+max(dot(N,d),0.))+.5*vK.z*pow(max(dot(reflect(-d,N),V),0.),14.))*5./(4.+l*l); }
  gl_FragColor=vec4(outl,inl*uIn,vK.y*uBl,1.); }` });
    for (const s of [1, -1]) { const m = l => l.map(([a, ...q]) => [a * s, ...q]);
      // cheeks: up from under the jaw
      let o = part('cheek', u => { u = ss(-.2, .38, u); return [u, turn(1, 0, s * .22, -64 * (1 - u), s * 2, -5, 2, s * 2.4 * (1 - u), -1.5 * (1 - u), 0)]; });
      slab(o, m([[33, -13], [80, -22], [80, -72], [24, -72], [16, -15]]), STEEL); pad(o, m([[37, -21], [66, -27], [62, -56], [33, -52]]), 10.5); for (let i = 0; i < 4; i++) box(o, s * (24 + i * .9), -24 - i * 5, 10.5, 1.5, .34, .3, DARK, s * .12); bolt(o, s * 32, -16.5); bolt(o, s * 20.5, -18.5); bolt(o, s * 72, -27); hose(o, m([[76, -16, 9.6], [58, -19, 9.3], [40, -17, 9.5], [30, -20, 9.9], [26, -34, 9.7], [30, -62, 9.6]]), .24, RUB, 1); print(o, s * 52, -17.6, 10.3, 2.6, s > 0 ? 1 : 2, -s * .16); put(o);
      // the sides: forward from behind the ears
      o = part('side', u => { u = ss(-.08, .46, u); return [u, turn(0, 1, 0, -s * 56 * (1 - u), 0, 0, 2, s * 1.5 * (1 - u), 0, 0)]; });
      slab(o, m([[35, 11], [37, 0], [33, -13], [80, -22], [80, 18]]), DARK, { bev: .7 }); for (let i = 0; i < 5; i++) box(o, s * (44 + i * 3.1), 1.5, 10.4, .26, 2.3 - i * .12, .22, i % 2 ? STEEL : RUB, s * .2); can(o, s * 68, -2, 10.4, 1.25, .5, STEEL, 10, .3); for (const [a, e] of [[39, 8], [37.5, -11], [62, 11]]) bolt(o, s * a, e); hose(o, m([[78, 8, 9.5], [64, 10, 9.3], [50, 8, 9.4], [40, 5, 9.9]]), .16); hose(o, m([[78, 5.5, 9.6], [64, 7.6, 9.4], [50, 5.8, 9.6], [41, 2, 10]]), .12, M(.3, .4)); print(o, s * 52, -10.5, 10.2, 2.2, s > 0 ? 5 : 6, 0); box(o, s * 42, -8, 10.3, .5, .16, .1, LED); put(o);
      // over the temples: down from the crown
      o = part('temple', u => { u = ss(.06, .54, u); return [u, turn(1, 0, -s * .3, 66 * (1 - u), s * 2, 5, 2, s * (1 - u), 1.6 * (1 - u), 0)]; });
      slab(o, m([[21, 14], [35, 11], [80, 18], [80, 72], [26, 72]]), STEEL, { mid: .2 }); pad(o, m([[32, 23], [60, 25], [58, 50], [34, 48]]), 10.5); for (const [a, e] of [[24.5, 17], [34, 14], [70, 21]]) bolt(o, s * a, e); box(o, s * 46, 16.5, 10.4, 3.4, .5, .34, DARK, -s * .06); for (let i = 0; i < 3; i++) box(o, s * (41 + i * 5), 16.5, 10.05, .7, .2, .1, BRIGHT, 0); print(o, s * 27.6, 32, 10.2, 2.4, s > 0 ? 0 : 3, s * 1.5); put(o);
      // the chin, in two halves that bite together
      o = part('chin', u => { const k = ss(.25, .6, u), j = ss(.55, .72, u); return [k, turn(1, 0, 0, -104 * (1 - k), 0, -5, 2, s * 3.4 * (1 - j), -1.2 * (1 - k), 0)]; });
      slab(o, m([[0, -10], [6, -10], [16, -15], [24, -72], [0, -72]]), DARK, { r: 10.9, in_: 1.1 }); for (let i = 0; i < 5; i++) { box(o, s * (i % 2 ? .9 : 2.3), -15 - i * 5.2, 10.15, .62, .66, .5, STEEL); box(o, s * 2.9, -17.6 - i * 5.2, 10.2, .5, .1, .12, i < 2 ? LED : RUB); } can(o, s * 11.5, -27, 10.2, 1.3, .8, STEEL, 12, .55); for (let i = 0; i < 4; i++) box(o, s * 11.5, -23.4 - i * 2.4, 9.55, 1.7, .13, .1, BRIGHT); can(o, s * 12, -42, 10.2, .9, .5, RUB, 10, .2); bolt(o, s * 13.4, -17.4, 10.2); put(o);
      // the eye pieces, last, on their arms
      o = part('eye', u => { u = ss(.58, .9, u); m4.makeRotationAxis(ax.set(0, 1, 0), -s * 82 * (1 - u) * D); return [u, m4.multiply(m5.makeScale(...Array(3).fill(.72 + .28 * ss(.72, 1, u))))]; });
      slab(o, m(RING), STEEL, { r: 10.9, bev: .8, in_: 2.2 }); // over each eye, a tray of little panels, not lit yet
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const a = 12.6 + i * 4.1, e = 5.6 - j * 4.2; if (i === 0 && j === 3 || i === 4 && j === 3) continue; box(o, s * a, e, 10.05, .66, .66, .1, RUB); box(o, s * a, e, 9.93, .5, .5, .03, [.2, 0, 1, 0]); }
      for (const [a, e] of [[13, 10], [29, 10.4], [34, 3], [31.6, -10], [19, -12.3], [9, -9.2]]) bolt(o, s * a, e, 9.95); box(o, s * 35, -3, 9.95, .5, 1.2, .5, STEEL); hose(o, m([[36, -5, 9.5], [48, -4, 9], [66, 2, 8.6], [86, 3, 8.6]]), .2, RUB, 1); print(o, s * 21, 11.4, 9.85, 1.7, 4, s * .18); put(o); }
    // the middle of the brow, and the bridge of the nose
    let o = part('brow', u => { u = ss(.34, .7, u); return [u, turn(1, 0, 0, 100 * (1 - u), 0, 5, 2, 0, 1.5 * (1 - u), 0)]; });
    slab(o, [[-26, 72], [26, 72], [21, 14], [7.5, 9], [-7.5, 9], [-21, 14]], DARK, { r: 10.9, bev: .6 }); pad(o, [[-17, 46], [17, 46], [16, 25], [-16, 25]], 10.3); box(o, 0, 17, 10.3, 3.6, 1.1, .7, STEEL); for (const a of [-5, 0, 5]) box(o, a, 17, 9.6, .5, .5, .12, a ? BRIGHT : RUB), box(o, a, 17, 9.45, .16, .16, .05, a ? RUB : LED); for (let i = -3; i < 4; i++) box(o, i * 1.1, 22.5, 10.2, .1, 1.6, .18, M(.4, .6)); for (const a of [-16, 16]) { bolt(o, a, 16.2, 10.25); hose(o, [[a, 20, 10], [a * 1.1, 32, 9.5], [a * .8, 58, 9.5]], .18); } print(o, 0, 12.3, 10.2, 2.1, 7); put(o);
    o = part('nose', u => { u = ss(.5, .78, u); return [u, turn(1, 0, 0, 84 * (1 - u), 0, 4, 1)]; });
    slab(o, [[-7.5, 9], [7.5, 9], [6, -10], [-6, -10]], STEEL, { r: 10.9, bev: .8, in_: 2.2 }); bolt(o, 0, 6, 10); bolt(o, 0, -7, 10); for (let i = 0; i < 4; i++) box(o, 0, 3 - i * 2.2, 10.05, 1, .14, .16, RUB); put(o);
  }
  // ---------- seeing
  const V4 = () => new T.Vector4(), BOOT = INHELM.dark + INHELM.sweep + INHELM.settle;
  Object.assign(U, { tVz: { value: null }, uVz: { value: V4() }, uVm: { value: V4() }, uVh: { value: 0 }, uVg: { value: new T.Vector3(...INHELM.glow) }, uVl: { value: new T.Vector3(...INHELM.lamp) } });
  // One frame of it. o: { shut: the helmet is shut or shutting, moving, d: how long its plates take, see: from his own eyes, yaw, pitch, aim, w, h }
  Q.step = (dt, o) => {
    const had = Q.on; Q.on = o.fits; if (!o.fits) { Q.p = Q.b = 0; U.uVz.value.x = 0; return; } const to = o.shut ? 1 : 0;
    if (!had || o.snap) { Q.p = Q.b = to; Q.to = to; dirty = 1; } else if (to !== Q.to) { Q.to = to; Q.d = o.d * INHELM.slow; if (o.see) (to ? shutSound : openSound)(Q.d); }
    const p0 = Q.p; if (Q.to) { if (Q.p < 1) Q.p = Math.min(1, Q.p + dt / (Q.d || 1)); else Q.b = Math.min(1, Q.b + dt / BOOT); } else if (Q.b > 0) { Q.b -= dt / INHELM.off * (1 - INHELM.dark / BOOT); if (Q.b * BOOT <= INHELM.dark) Q.b = 0; } else Q.p = Math.max(0, Q.p - dt / (Q.d || 1));
    if (o.see && p0 < .9 && Q.p >= .9 && Q.to) S.shake = Math.max(S.shake || 0, .2); if (!o.see || Q.p <= 0) { U.uVz.value.x = 0; dirty = 1; return; }
    if (!parts) build(); const sz = o.w + 'x' + o.h; if (sz !== size) { size = sz; if (RT) RT.dispose(); RT = new T.WebGLRenderTarget(o.w, o.h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); U.tVz.value = RT.texture; dirty = 1; }
    const asp = o.w / o.h, tv = Math.max(Math.tan(INHELM.fov * D), 1.12 / asp);
    U.uVz.value.set(1, Q.p, Q.b, Q.to ? 0 : ss(.95, .6, Q.p) * ss(.05, .5, Q.p)); U.uVm.value.set(Q.b * BOOT - INHELM.dark, INHELM.sweep, 1 - .6 * (o.aim || 0), 0); U.uVh.value = 1.9 * Math.pow(1 - Q.p, .45);
    if (!dirty && p0 === Q.p) return; dirty = 0;
    for (const q of parts) { const [u, M4] = q.move(Q.p); q.m.visible = u > .001; q.m.matrix.copy(M4); q.m.matrixWorldNeedsUpdate = true; }
    const clunk = Q.to && Q.p < 1 ? 1 + .035 * ss(.86, .92, Q.p) * (1 - ss(.92, 1, Q.p)) : 1; cam.projectionMatrix.makePerspective(-tv * asp * .3 / clunk, tv * asp * .3 / clunk, tv * .3 / clunk, -tv * .3 / clunk, .3, 60); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    mat.uniforms.uIn.value = 0; mat.uniforms.uBl.value = ss(.5, .6, Q.p) * (1 - ss(.9, .97, Q.p));
    const t0 = gl.getRenderTarget(), a0 = gl.getClearAlpha(); gl.setRenderTarget(RT); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(t0); gl.setClearColor(0, a0);
  };
  // ---------- hearing
  const H = (...a) => Snd.hit(...a);
  function shutSound(d) { for (const [u, f, v] of [[.4, 1500, .22], [.48, 1900, .2], [.56, 1700, .22], [.7, 760, .34], [.76, 2300, .2], [.88, 1200, .3]]) { H(f, 3, .035, v, 'bandpass', .25, d * u); H(f * 2.6, 6, .02, v * .6, 'bandpass', .2, d * u + .012); } H(620, 2.2, d * .7, .1, 'bandpass', .1, 0, 380); H(210, 1, .1, .5, 'lowpass', .2, d * .92); H(4200, .7, .3, .09, 'highpass', .1, d * .94);
    // nothing while it is black. Then the panels, ticking on quicker and quicker, and a hum that settles under them
    const b = d + INHELM.dark, w = INHELM.sweep; H(2900, 9, .02, .26, 'bandpass', .05, b - .02); for (let i = 0; i < 22; i++) { const u = Math.pow(i / 22, .7); H(2300 + 2600 * Math.random(), 12, .018, .05 + .09 * (1 - u), 'bandpass', .12, b + w * u + Math.random() * .03); } H(700, .8, w + .3, .07, 'bandpass', .05, b, 2600); Snd.tone(62, w + .5, .05, 'sawtooth', 118, b); Snd.tone(1180, .09, .02, 'sine', 0, b + w + .2); }
  function openSound(d) { for (let i = 0; i < 9; i++) H(4200 - i * 260, 12, .018, .1, 'bandpass', .1, i * .03); Snd.tone(118, .34, .05, 'sawtooth', 40, 0); const o = INHELM.off; H(4200, .6, .34, .12, 'highpass', .1, o); for (const [u, f, v] of [[.08, 1200, .3], [.24, 2300, .2], [.3, 760, .28], [.44, 1700, .2], [.52, 1900, .2], [.6, 1500, .2]]) H(f, 3, .035, v, 'bandpass', .25, o + d * u); H(420, 2.2, d * .7, .1, 'bandpass', .1, o, 1250); }
  return Q;
}
