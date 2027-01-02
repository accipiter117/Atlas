// Finer parts for the machines: plates cut from an outline with a worn edge, bevelled blocks, curved hoses, small print, and things that move.
// Side outlines are [z, y] pairs, as you would draw the machine from its right. Angles round a wheel are degrees from the ground, positive towards the back.
'use strict';
function fineKit(K, glow, lit) {
  const { T, on, group } = K, V = (...a) => new T.Vector3(...a), D = Math.PI / 180, DENS = 1.7;
  const fine = g => { const B = on(g), add = B.add, uv = (q, s = DENS) => { const U = q.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * s, U.getY(i) * s); return q; };
    // An outline in x and y, w thick, centred on z
    const slab = (m, P, w, { c = .004, holes = [], s = DENS } = {}) => { const sh = new T.Shape(P.map(p => new T.Vector2(p[0], p[1]))); for (const h of holes) sh.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); const b = Math.min(c, w * .45), q = new T.ExtrudeGeometry(sh, { depth: w - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 4 }); q.translate(0, 0, -(w / 2 - b)); return uv(q, s); };
    const Q = Object.assign({}, B, {
      slab: (m, P, w, x, y, z, rx = 0, ry = 0, rz = 0, o) => add(slab(m, P, w, o), m, x, y, z, rx, ry, rz),
      // seen from the side: P is [z, y]
      cut: (m, P, x, w, o = {}) => { const f = L => L.map(p => [-p[0], p[1]]); return add(slab(m, f(P), w, { ...o, holes: (o.holes || []).map(f) }), m, x, 0, 0, 0, Math.PI / 2, 0); },
      block: (m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, c = .006) => { const a = w / 2, b = h / 2, k = Math.min(c, a * .8, b * .8); return add(slab(m, [[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]], d, { c: Math.min(c, d * .4) }), m, x, y, z, rx, ry, rz); },
      // part of a ring round (y0, z0), between two radii and two angles
      arc: (m, r0, r1, a0, a1, x, w, { n, c = .003, y = 0, z = 0 } = {}) => { n = n || Math.max(1, Math.round((a1 - a0) / 7)); const P = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D; P.push([z + Math.sin(a) * r1, y - Math.cos(a) * r1]); } for (let i = n; i >= 0; i--) { const a = (a0 + (a1 - a0) * i / n) * D; P.push([z + Math.sin(a) * r0, y - Math.cos(a) * r0]); } return Q.cut(m, P, x, w, { c }); },
      hose: (m, P, r = .008, n = 5, seg) => add(uv(new T.TubeGeometry(new T.CatmullRomCurve3(P.map(p => V(...p))), seg || P.length * 5, r, n), 1), m),
      // a drum on its side, from [x, radius] steps
      turn: (m, L, x, y, z, n = 18, ry = 0) => { const q = add(new T.LatheGeometry(L.map(p => new T.Vector2(Math.max(.0001, p[1]), p[0])), n), m, x, y, z, 0, ry, -1.5708); return q; },
      bolt: (x, y, z, r = .007, s = 1, m = 'hstl') => Q.turn(m, [[0, r * 1.5], [.002, r * 1.5], [.002, r], [.007, r], [.008, r * .7], [.008, 0]], x, y, z, 6, s < 0 ? Math.PI : 0),
      // one plate of small print. n is its place on the sheet; it faces along +z before it is turned
      ink: (n, w, x, y, z, rx = 0, ry = 0, rz = 0, h = w / 2) => { const sheet = n >= 100 ? 'vehink2' : 'vehink'; n %= 100; Q.block('hsub', w + .008, h + .008, .004, x, y, z, rx, ry, rz, .002); const q = new T.PlaneGeometry(w, h), U = q.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, (n % 4 + .012 + U.getX(i) * .976) / 4, 1 - ((n >> 2) + .02 + (1 - U.getY(i)) * .96) / 12); q.translate(0, 0, .0026); return add(q, sheet, x, y, z, rx, ry, rz); },
      screen: (n, w, h, x, y, z, rx = 0, ry = 0, rz = 0) => { const live = K.dash && K.dash.mesh(n, w, h); if (live) { live.o.position.set(x, y, z); live.o.rotation.set(rx, ry, rz); g.add(live.o); return live.o; } const q = new T.PlaneGeometry(w, h), U = q.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, (n % 2 + U.getX(i)) / 2, 1 - ((n >> 1) + 1 - U.getY(i)) / 8); const o = new T.Mesh(q, lit('vehscr')); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.frustumCulled = false; g.add(o); return o; },
      lamp: (k, r, x, y, z, rx = 1.5708) => { const q = new T.Mesh(new T.CylinderGeometry(r, r, .006, 16), glow(k)); q.position.set(x, y, z); q.rotation.x = rx; q.frustumCulled = false; g.add(q); return q; },
      strip: (k, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), glow(k)); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.frustumCulled = false; g.add(q); return q; } }); return Q; };
  return { fine, D, V };
}
// Melt each moving group into one piece per material, leaving the groups that move inside it alone
function setDown(T, O, isGlow) { const mov = new Set(O.mov); for (const g of [O.body, ...O.mov]) { const f = new T.Group(); for (const c of [...g.children]) if (!mov.has(c)) f.add(c); g.add(f); meld(f); } O.g.traverse(o => { if (o.isMesh) { o.castShadow = !isGlow(o.material); o.receiveShadow = true; } }); return O; }
