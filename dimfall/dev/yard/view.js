// What the rider does with himself: gloved hands on the controls, arms that bend to follow them, a head that looks about, and a finger for every switch.
// O.grips: [{ p: the group that moves, at: the middle of the grip, ax: along it, to: roughly where the wrist sits }], left hand first.
// Switches come from switches.js. The left thumb is always the boost.
'use strict';
function firstView(K, FK, O) {
  const { T, group } = K, { fine, V } = FK, b = O.body, mv = q => { O.mov.push(q); return q; }, coat = O.coat || 'waxcoat', spec = O.rider && O.rider.spec || {}, UP = V(0, 1, 0), cl = (v, a, c) => Math.max(a, Math.min(c, v)), ez = u => u * u * (3 - 2 * u);
  O.btn = O.btn || {};
  // his own arms go, since these replace them; his legs stay when the rest of him is hidden; his head turns
  if (O.rider) { const c = [...O.rider.children], full = c.length === 18, n = full ? 8 : 4; for (const i of [0, 1]) for (let k = 0; k < 4; k++) O.rider.remove(c[2 + i * n + k]); if (full) { const L = O.low = mv(group(b)); for (const i of [0, 1]) for (let k = 4; k < 8; k++) L.add(c[2 + i * 8 + k]); } O.nod = mv(c[1]); O.nod.base = [c[1].rotation.x, c[1].rotation.y]; }
  const at = (g, x, y, z) => { const Y = V(...g.ax).normalize(), X = V(...g.to); X.addScaledVector(Y, -X.dot(Y)).normalize(); return new T.Matrix4().makeBasis(X, Y, X.clone().cross(Y)).setPosition(V(...g.at)); };
  O.sleeves = (O.grips || []).map((g, i) => { const s = i ? 1 : -1, local = at(g), X = V().setFromMatrixColumn(local, 0), Z = V().setFromMatrixColumn(local, 2), side = Z.x * s > 0 ? -1 : 1; void X;
    // a fist, for grips and levers. The thumb goes over the top, towards his middle
    const H = mv(group(b)), f = fine(H); for (let k = 0; k < 4; k++) { const y = -.036 + k * .0235, q = new T.TorusGeometry(.03 - Math.abs(k - 1.6) * .0012, .0118, 7, 12, 4.1); q.rotateX(1.5708); q.rotateY(side > 0 ? .75 : 1.45); f.add(q, 'leather', 0, y, 0); f.block('hsub', .013, .015, .017, .02, y, -side * .034, 0, side * .6, 0, .003); }
    f.block('leather', .038, .1, .05, .036, -.002, -side * .008, 0, 0, 0, .012); f.block('hsub', .03, .062, .014, .05, .002, -side * .036, 0, side * .35, 0, .005); f.ball('leather', .036, .066, -.006, -side * .004, 1, 1, .85);
    const TH = mv(group(H, .044, .036, side * .012)), h = fine(TH); h.rod('leather', [0, 0, 0], [-.036, .02, side * .022], .0145, .013, 8); h.rod('leather', [-.036, .02, side * .022], [-.066, .011, side * .014], .013, .011, 8); h.ball('leather', .0145, -.036, .02, side * .022); h.ball('leather', .0115, -.066, .011, side * .014);
    // an open hand with one finger out. The fingertip is at 0 and the finger points along y
    const P = mv(group(b)), p = fine(P); p.rod('leather', [0, .0, 0], [0, -.034, .004], .0085, .0105, 8); p.ball('leather', .0085, 0, 0, 0); p.rod('leather', [0, -.034, .004], [0, -.082, 0], .0105, .0125, 8); p.ball('leather', .011, 0, -.034, .004); p.block('leather', .078, .07, .032, -s * -.024, -.112, -.002, 0, 0, 0, .012); p.block('hsub', .05, .046, .012, -s * -.024, -.112, .018, 0, 0, 0, .004); for (let k = 0; k < 3; k++) { const x = s * (.023 + k * .021); p.rod('leather', [x, -.082, .002], [x, -.06, -.02], .0118, .0112, 8); p.rod('leather', [x, -.06, -.02], [x, -.09, -.034], .0112, .01, 8); p.ball('leather', .0118, x, -.06, -.02); } p.rod('leather', [-s * .012, -.118, -.006], [-s * .03, -.085, -.024], .0145, .0115, 8); p.ball('leather', .0115, -s * .03, -.085, -.024); p.ball('leather', .032, s * .02, -.15, 0, 1, 1, .8);
    // forearm, from the wrist at 0 up to the elbow at .3
    const A = mv(group(b)), a = fine(A), U = mv(group(b)), u = fine(U); a.rod('leather', [0, -.012, 0], [0, .05, 0], .031, .038, 12); a.rod('hsub', [0, .03, 0], [0, .046, 0], .041, .041, 12); a.rod(coat, [0, .048, 0], [0, .3, 0], .041, .057, 12); a.ball(coat, .058, 0, .3, 0); for (let k = 0; k < 4; k++) a.rod('c_webbing', [0, .068 + k * .02, 0], [(k % 2 ? .003 : -.003), .078 + k * .02, .002], .0445 + k * .0013, .0445 + k * .0013, 12);
    if (s < 0) { a.block('hgry', .05, .07, .022, 0, .19, .053, 0, 0, 0, .006); a.block('hsub', .036, .034, .006, 0, .198, .066, 0, 0, 0, .002); a.strip('cabin', .022, .004, .002, 0, .204, .0695); }
    u.rod(coat, [0, 0, 0], [0, .3, 0], .058, .075, 12); u.ball(coat, .078, 0, .3, 0);
    // the boost sits under his left thumb
    if (!i && !O.btn.boost) { const G = mv(group(g.p)); G.applyMatrix4(local); const q = fine(G); q.block('hsub', .026, .03, .02, -.016, .026, side * .03, 0, 0, 0, .005); q.block('hyel', .028, .005, .022, -.016, .036, side * .03, 0, 0, 0, .002); const C = mv(group(G, -.018, .041, side * .028)); fine(C).rod('hred', [0, -.004, 0], [0, .005, 0], .009, .008, 12); O.btn.boost = { thumb: 1, cap: C }; }
    return { s, i, H, P, A, U, TH, local, p: g.p, m: 0, th: 0, job: null, pos: V(), rot: new T.Quaternion() }; });
  const inv = new T.Matrix4(), M = new T.Matrix4(), W = V(), Q = new T.Quaternion(), sc = V(), n = V(), J = V(), d = V(), S = V(), h = V(), gp = V(), gq = new T.Quaternion(), bp = V(), bq = new T.Quaternion(), x = V(), y = V(), z = V(), F = new T.Matrix4().makeRotationX(-.5);
  void F; const frame = (p, local, pos, rot) => { M.copy(inv).multiply(p.matrixWorld).multiply(local); M.decompose(pos, rot, sc); };
  const one = new T.Matrix4(), tipFrame = (B, pos, rot) => { frame(B.p, one, pos, rot); pos.copy(V(...B.at)).applyMatrix4(M.copy(inv).multiply(B.p.matrixWorld)); n.set(...(B.n || [0, 0, 1])).applyQuaternion(rot).normalize(); };
  // start one hand off towards a switch. what: done when the finger lands
  O.tap = (k, what) => { const B = O.btn[k]; if (!B || B.thumb || !O.sleeves.length) return what && what(); const q = O.sleeves[B.hand === undefined ? 1 : B.hand]; if (q.job) { const w = q.job.what; q.job.what = null; if (w) w(); } q.job = { k, B, what, go: 'go', t: 0, from: q.pos.clone(), rot: q.rot.clone(), was: q.grab }; q.m = 0; };
  O.busy = 0; O.hands = (dt, held, st, fp) => { if (!O.sleeves.length) return; b.updateWorldMatrix(true, true); inv.copy(b.matrixWorld).invert(); const sp = Math.hypot(st.vx || 0, st.vz || 0); void sp; let busy = 0;
    for (const q of O.sleeves) { let j = q.job; if (!j) for (const k in O.btn) { const B = O.btn[k]; if (B.held && (B.hand === undefined ? 1 : B.hand) === q.i && held[k]) { O.tap(k); j = q.job; break; } }
      frame(q.p, q.local, gp, gq); q.grab = 1; if (j) { const B = j.B; if (j.go === 'go') { q.m += dt / (B.quick || .15); if (q.m >= 1) { q.m = 1; j.go = 'on'; const w = j.what; j.what = null; if (w) w(); } } else if (j.go === 'on') { j.t += dt; if (j.t > (B.lever ? .32 : .12) && !(B.held && held[j.k])) j.go = 'back'; } else { q.m -= dt / .24; if (q.m <= 0) { q.m = 0; q.job = j = null; } } }
      if (j) { const B = j.B, u = ez(q.m), a = j.go === 'back' ? gp : j.from, r = j.go === 'back' ? gq : j.rot; busy = Math.max(busy, u) * 1; q.look = 1;
        if (B.lever) { frame(B.cap, B.local, bp, bq); q.pos.copy(a).lerp(bp, u); q.rot.copy(r).slerp(bq, u); q.pos.z += Math.sin(u * 3.14) * .035; }
        else { q.grab = 0; tipFrame(B, bp, bq); y.copy(n).multiplyScalar(-1); y.y -= .25; y.x -= q.s * .22; y.z -= .25; y.normalize(); z.set(0, 1, .35); z.addScaledVector(y, -z.dot(y)).normalize(); x.copy(y).cross(z); bq.setFromRotationMatrix(M.makeBasis(x, y, z)); bp.addScaledVector(n, j.go === 'on' ? -.001 : .03 * (1 - u)); h.copy(a); if (j.go === 'back' || j.was !== 0) h.addScaledVector(y, .03); q.pos.copy(h).lerp(bp, u); q.pos.addScaledVector(n, Math.sin(u * 3.14) * .03); q.rot.copy(bq); } }
      else { q.pos.copy(gp); q.rot.copy(gq); }
      const T1 = q.i === 0 && held.boost && !j ? 1 : 0; q.th += (T1 - q.th) * (1 - Math.exp(-dt * 26)); q.TH.rotation.z = -.16 + .36 * q.th; if (q.i === 0 && O.btn.boost && O.btn.boost.thumb) O.btn.boost.cap.position.y = .041 - .0055 * q.th;
      const X = q.grab ? q.H : q.P; if (q.show) { q.H.visible = !!q.grab; q.P.visible = !q.grab; } X.position.copy(q.pos); X.quaternion.copy(q.rot);
      // bend the arm to it
      if (q.grab) W.set(.074, -.008, 0); else W.set(q.s * .02, -.165, .002); W.applyQuaternion(q.rot).add(q.pos); if (fp) S.set(O.eye[0] + q.s * (O.broad || .21), O.eye[1] - .28, O.eye[2] + .08); else { const c = Math.cos(spec.lean || 0), e = Math.sin(spec.lean || 0), [hx, hy, hz] = spec.hip || [0, .9, 0]; S.set(hx + q.s * .22, hy + .47 * c, hz - .47 * e); }
      d.copy(W).sub(S); const L = d.length(), k = Math.max(1, L / .585), l = .3 * k; d.normalize(); h.set(...(O.elbow || [.9, -.7, .5])); h.x *= q.s; h.addScaledVector(d, -h.dot(d)).normalize(); J.copy(S).addScaledVector(d, L / 2).addScaledVector(h, Math.sqrt(Math.max(0, l * l - L * L / 4)));
      q.A.position.copy(W); q.A.quaternion.setFromUnitVectors(UP, d.copy(J).sub(W).normalize()); q.A.scale.y = k; q.U.position.copy(J); q.U.quaternion.setFromUnitVectors(UP, d.copy(S).sub(J).normalize()); q.U.scale.y = k; }
    for (const k in O.btn) { const B = O.btn[k]; if (!B.upd) continue; let on = 0; for (const q of O.sleeves) if (q.job && q.job.B === B && q.job.go === 'on') on = 1; B.v = (B.v || 0) + (on - (B.v || 0)) * (1 - Math.exp(-dt * (B.lever ? 12 : 34))); B.upd(B.v, st, dt); }
    O.busy += (busy - O.busy) * (1 - Math.exp(-dt * 12)); };
  // where he looks, seen from outside
  O.gaze = (yaw, pitch) => { if (O.nod) O.nod.rotation.set(O.nod.base[0] + pitch * .5 - O.busy * .32, O.nod.base[1] + cl(yaw, -1.25, 1.25) * (1 - O.busy * .6), 0); };
  // O.shy is a part that would sit right by his eye, and some machines have him lie so far back that his knees hide everything
  O.self = (on, fp) => { if (O.shy) O.shy.visible = !fp; if (O.low) O.low.visible = !!on && !(fp && O.kneesUp); for (const q of O.sleeves) { q.show = !!on; q.A.visible = q.U.visible = !!on; if (!on) q.H.visible = q.P.visible = false; } }; O.self(false);
}
