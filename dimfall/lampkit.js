// The torch itself. Light always comes out of something you can see: clipped to the left shoulder, held up and out in the left hand when the gun is away, strapped to the head, or bolted to the gun.
'use strict';
function torchBody(kind, mat, lens, g = new THREE.Group()) { // lens at the origin, looking down -z
  const m = (geo, t, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, typeof t === 'string' ? mat(t) : t); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.frustumCulled = false; g.add(q); return q; }, turn = (t, rows, x = 0, y = 0, z = 0) => m(lathe(rows, 12), t, x, y, z, 1.5708);
  if (kind === 'wind') { turn('ochre', [[-.004, .02], [-.004, .031], [.018, .031], [.026, .026], [.075, .025], [.108, .021], [.11, .001]]); turn('black', [[.03, .0262], [.034, .0272], [.05, .0272], [.054, .0262]]); m(boxG(.008, .012, .04), 'metal', .03, -.002, .072); m(boxG(.016, .008, .008), 'black', .038, -.002, .055); m(boxG(.012, .006, .02), 'black', 0, .0265, .06); }
  else if (kind === 'red') { m(boxG(.056, .066, .03), 'olive', 0, -.004, .018); m(boxG(.03, .012, .034), 'black', 0, .034, .02); turn('metal', [[-.003, .018], [-.003, .024], [.008, .024], [.008, .001]]); }
  else { turn('olive', [[-.003, .02], [-.003, .029], [.02, .029], [.028, .022], [.04, .001]]); m(lathe([[-.115, .001], [-.115, .021], [.0, .021], [.022, .014], [.022, .001]], 12), 'olive', 0, -.008, .024); m(lathe([[-.118, .001], [-.118, .0225], [-.1, .0225], [-.1, .02]], 12), 'black', 0, -.008, .024); m(boxG(.012, .02, .007), 'metal', 0, -.02, .0); }
  m(boxG(.007, .007, .004), lens, 0, .008, kind === 'wind' ? .1105 : kind === 'red' ? .0345 : .0215); m(boxG(.016, kind === 'hand' ? .062 : .036, kind === 'hand' ? .005 : .026), kind === 'hand' ? 'metal' : 'black', 0, kind === 'hand' ? -.03 : -.041, kind === 'wind' ? .05 : .045); const face = turn(lens, [[-.005, kind === 'red' ? .0175 : .0195], [-.0055, .001]]); g.face = face; return g;
}
function makeLampKit(X) {
  const { S, T, V3 } = X, Q = { hand: 0, at: V3(), on: false }, kinds = ['wind', 'hand', 'red'], sets = {}; let shown = '';
  const lens = X.lens(), discs = [], disc = (layer, r, parent) => { const q = new T.Mesh(lathe([[0, r], [-.001, .001]], 12), lens); q.rotation.x = 1.5708; q.frustumCulled = false; q.layers.set(layer); q.visible = false; discs.push(q); return q; };
  for (const [v, mat, layer] of [['me', X.meMat, 2], ['fp', X.fpMat, 3]]) { sets[v] = { all: {}, gun: disc(layer, .013), g: new T.Group() }; for (const k of kinds) { const b = sets[v].all[k] = torchBody(k, mat, lens); b.visible = false; if (v === 'me') b.scale.setScalar(1.25); sets[v].g.add(b); } sets[v].g.traverse(o => { o.layers.set(layer); o.frustumCulled = false; }); } const head = disc(2, .0135);
  // Can the left hand hold it up? Only with the gun away and nothing else to do
  Q.wants = () => { const L = lampNow(); return !!(S.torch && L && L.at === 'chest' && S.hol && S.mode === 'play' && !S.dead && !S.ride && !S.act && !S.climb && !S.bash && !(S.lockT > 0) && !(S.pickT > 0) && !X.busy() && !(S.doK > .3)); };
  // Where it clips on: the top of the left shoulder, over whatever you are wearing, measured. It can be seen from behind there as well as from in front
  const clip = me => { const key = me.cloth; if (Q.key === key && Q.kk === Own.lamp) return Q.clip; Q.key = key; Q.kk = Own.lamp; let y = .44; for (const c of key || []) for (let i = 0, j = 0; i < c.N; i++, j += 3) if (c.b[j] === 0 && c.w[j] > .5 && Math.abs(c.bind[j] + .135) < .035 && Math.abs(c.bind[j + 2] + .02) < .07) y = Math.max(y, c.bind[j + 1] - .93); return Q.clip = V3(-.135, Math.min(.56, y) + (Own.lamp === 'hand' ? .03 : .02), -.075); };
  Q.step = dt => { const w = Q.wants() ? 1 : 0; Q.hand += (w - Q.hand) * (1 - Math.exp(-dt * 11)); if (Math.abs(w - Q.hand) < .004) Q.hand = w; };
  // Third person: the hand that carries it, in the body's own frame
  Q.grip = (h, u) => V3(-.375 + .01 * u, h + .43 + .015 * Math.abs(u), -.2);
  const k_ = () => Own.lamp, gunHas = g => g && g.torch;
  Q.draw = (me, fp, fpGun, third, hs) => { const L = lampNow(), k = k_(), lit = S.torch && L && !(L.at === 'gun' && S.holK > .4 && S.mode === 'play'), play = S.mode === 'play' || S.mode === 'end' || S.dress; Q.on = !!lit; { const c = L ? L.c : [1, 1, 1], b = lit ? (k === 'red' ? .32 : 1.3) * X.dim() : 0; lens.uniforms.uEmis.value.set(c[0] * b, c[1] * b, c[2] * b); }
    if (sets.me.g.parent !== me.root) me.root.add(sets.me.g); if (sets.fp.g.parent !== fp) fp.add(sets.fp.g); const inHand = Q.hand > .5; for (const n of kinds) { sets.me.all[n].visible = !!(L && L.at === 'chest' && n === k && play); sets.fp.all[n].visible = !third && inHand && n === k && S.mode === 'play'; }
    const m = sets.me.all[k]; if (m) { if (inHand && me.J && me.J[0]) { const J = me.J[0]; m.position.copy(J.hd).add(V3(.004, .012, -.055)); m.rotation.set((S.pitch || 0) * .5, 0, 0); m.quaternion.multiply(_lq.setFromEuler(_le.set(-.04, 0, 0))); } else { me.torso.updateMatrix(); m.position.copy(clip(me)).applyMatrix4(me.torso.matrix); m.quaternion.setFromRotationMatrix(me.torso.matrix); m.quaternion.multiply(_lq.setFromEuler(_le.set(.12, 0, 0))); } m.updateMatrixWorld(true); }
    const f = sets.fp.all[k]; if (f && f.visible) { f.position.copy(hs[0]).add(V3(.004, .014, -.058)); f.rotation.set(.02, -.03, .15); }
    if (head.parent !== me.head) me.head.add(head); head.position.set(0, .172, -.1775); head.visible = !!(lit && L.at === 'head' && play); for (const [s, g] of [[sets.me, me.gun], [sets.fp, fpGun]]) { const d = s.gun; d.visible = !!(lit && L.at === 'gun' && gunHas(g)); if (d.visible) { if (d.parent !== g) g.add(d); d.position.copy(g.torch).add(V3(0, 0, .012)); } } };
  // Where the light leaves from, in the world
  Q.from = (me, third) => { const L = lampNow(); if (!L) return null; if (L.at === 'chest') { const v = !third && Q.hand > .5 ? sets.fp.all[k_()] : sets.me.all[k_()]; return v ? v.localToWorld(Q.at.set(0, 0, -.02)).clone() : null; } if (L.at === 'head' && third) return me.head.localToWorld(Q.at.set(0, .172, -.2)).clone(); return null; };
  Q.sets = sets; return Q;
}
const _lq = new THREE.Quaternion(), _le = new THREE.Euler();
