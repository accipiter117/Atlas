// What the rider sees of himself: gloved hands on the controls, sleeves that follow them, and his legs. Each machine says where its grips are.
// O.grips: [{ p: the group that moves, at: the middle of the grip, ax: along it, to: roughly where the wrist sits }], left hand first.
'use strict';
function firstView(K, FK, O) {
  const { T, group } = K, { fine, V } = FK, b = O.body, mv = q => { O.mov.push(q); return q; }, coat = O.coat || 'waxcoat', E = V(...O.eye);
  // his legs stay when the rest of him is hidden
  if (O.rider && O.rider.children.length === 18) { const c = [...O.rider.children], L = O.low = mv(group(b)); for (const i of [0, 1]) for (let k = 4; k < 8; k++) L.add(c[2 + i * 8 + k]); }
  O.sleeves = (O.grips || []).map((g, i) => { const s = i ? 1 : -1, H = mv(group(g.p, ...g.at)), f = fine(H), Y = V(...g.ax).normalize(), X = V(...g.to); X.addScaledVector(Y, -X.dot(Y)).normalize(); const Z = X.clone().cross(Y); H.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
    // the thumb goes over the top, towards his middle
    const side = Z.x * s > 0 ? -1 : 1; for (let k = 0; k < 4; k++) { const y = -.036 + k * .0235, q = new T.TorusGeometry(.03 - Math.abs(k - 1.6) * .0012, .0118, 7, 12, 4.1); q.rotateX(1.5708); q.rotateY(side > 0 ? .75 : 1.45); f.add(q, 'leather', 0, y, 0); f.block('hsub', .013, .015, .017, .02, y, -side * .034, 0, side * .6, 0, .003); }
    f.block('leather', .038, .1, .05, .036, -.002, -side * .008, 0, 0, 0, .012); f.block('hsub', .03, .062, .014, .05, .002, -side * .036, 0, side * .35, 0, .005); f.rod('leather', [.044, .036, side * .012], [.008, .056, side * .034], .0145, .013, 8); f.rod('leather', [.008, .056, side * .034], [-.022, .047, side * .026], .013, .011, 8); f.ball('leather', .0145, .008, .056, side * .034); f.ball('leather', .036, .066, -.006, -side * .004, 1, 1, .85);
    const A = mv(group(b)), a = fine(A), U = mv(group(b)), u = fine(U), y = 1.5708; void y;
    // forearm, from the wrist at 0 up to the elbow at .3
    a.rod('leather', [0, -.012, 0], [0, .05, 0], .031, .038, 12); a.rod('hsub', [0, .03, 0], [0, .046, 0], .041, .041, 12); a.rod(coat, [0, .048, 0], [0, .3, 0], .041, .057, 12); a.ball(coat, .058, 0, .3, 0); for (let k = 0; k < 4; k++) a.rod('c_webbing', [0, .068 + k * .02, 0], [(k % 2 ? .003 : -.003), .078 + k * .02, .002], .0445 + k * .0013, .0445 + k * .0013, 12);
    if (s < 0) { a.block('hgry', .05, .07, .022, 0, .19, .053, 0, 0, 0, .006); a.block('hsub', .036, .034, .006, 0, .198, .066, 0, 0, 0, .002); a.strip('cabin', .022, .004, .002, 0, .204, .0695); }
    u.rod(coat, [0, 0, 0], [0, .24, 0], .058, .07, 12); return { s, H, A, U, w: V(.074, -.008, 0) }; });
  const w = V(), e = V(), d = V(), n = V(0, 1, 0), h = V();
  // put the sleeves between the hands and the shoulders
  O.reach = () => { for (const q of O.sleeves) { b.worldToLocal(q.H.localToWorld(w.copy(q.w))); h.set(E.x + q.s * .21, E.y - .27, E.z + .1); e.set(E.x + q.s * .36, Math.min(w.y, E.y - .4) - .08, E.z + .02); d.copy(e).sub(w).normalize(); q.A.position.copy(w); q.A.quaternion.setFromUnitVectors(n, d); q.U.position.copy(w).addScaledVector(d, .3); d.copy(h).sub(q.U.position).normalize(); q.U.quaternion.setFromUnitVectors(n, d); } };
  // O.shy is a part that would sit right by his eye, and some machines have him lie so far back that his knees hide everything
  O.self = on => { if (O.shy) O.shy.visible = !on; if (O.low && O.kneesUp && on) O.low.visible = false; for (const q of O.sleeves) q.H.visible = q.A.visible = q.U.visible = on; }; O.self(false);
}
