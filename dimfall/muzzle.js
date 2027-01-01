// The flash at the end of somebody else's gun. A ragged star you can pick out at any distance, a tongue of flame along the barrel, and light on him and on whatever he is standing beside.
'use strict';
Object.assign(MATS, { mzstar: [1, 0, 0], mztongue: [1, 0, 0] });
Object.assign(PAINT, {
  mzstar: () => canvas(64, 64, g => { const r = rng(77); g.clearRect(0, 0, 64, 64); for (const [R, c] of [[31, '#c9761f'], [22, '#f0b64a'], [13, '#fff3cf']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, q = i % 2 ? R * .36 : R * (.62 + r() * .38); g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } g.fill(); } }),
  mztongue: () => canvas(64, 32, g => { const r = rng(78); g.clearRect(0, 0, 64, 32); for (const [w, h, c] of [[62, 15, '#b9651a'], [48, 10, '#efae3e'], [30, 6, '#fff0c4']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 16 - h * .35); for (let i = 1; i < 7; i++) g.lineTo(w * i / 7, 16 - h * (1 - i / 7.5) * (.7 + r() * .5)); g.lineTo(w, 16); for (let i = 6; i > 0; i--) g.lineTo(w * i / 7, 16 + h * (1 - i / 7.5) * (.7 + r() * .5)); g.lineTo(0, 16 + h * .35); g.fill(); } }) });
function makeMuzzle(X) {
  const { T, scene, cam, V3 } = X, pool = [], hot = n => { const m = X.material(n); m.uniforms.uEmis.value.set(7, 5.2, 3.2); m.uniforms.uTint.value.setScalar(.04); return m; }, Q = {}; let star, tongue, at = 0;
  const make = () => { star = star || hot('mzstar'); tongue = tongue || hot('mztongue'); const g = new T.Group(), a = new T.Mesh(new T.PlaneGeometry(1, 1), star), b = new T.Group(), p = new T.PlaneGeometry(1, .5).translate(.5, 0, 0).rotateY(Math.PI / 2); for (const w of [0, 1.05, 2.1]) { const q = new T.Mesh(p, tongue); q.rotation.z = w; b.add(q); } g.add(a, b); g.traverse(o => { o.frustumCulled = false; }); g.visible = false; scene.add(g); return { g, a, b, t: 0 }; };
  // p: the end of the barrel. d: the way it points. k: how big a gun
  Q.pop = (p, d, k = 1) => { const f = pool.length < 7 ? (pool.push(make()), pool[pool.length - 1]) : pool[at++ % 7], l = p.distanceTo(cam().position), far = 1 + Math.min(1.3, l * .035), r = .8 + Math.random() * .5; f.t = .075; f.g.visible = true; f.g.position.copy(p); f.b.quaternion.setFromUnitVectors(V3(0, 0, -1), d); f.b.rotateZ(Math.random() * 3); f.b.scale.set(.62 * k * r * far, .62 * k * r * far, .62 * k * r * far); f.a.position.copy(d).multiplyScalar(.1 * k); f.s = .52 * k * r * far; f.w = Math.random() * 6.28; };
  Q.update = dt => { for (const f of pool) { if (!f.g.visible) continue; f.a.quaternion.copy(cam().quaternion); f.a.rotateZ(f.w); f.a.scale.setScalar(f.s * (.55 + .45 * f.t / .075)); if (f.old) { f.t -= dt; if (f.t <= 0) { f.g.visible = false; f.old = 0; continue; } } f.old = 1; } };
  return Q;
}
