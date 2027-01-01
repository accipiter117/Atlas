// Cover. There is no key for it: crouch by something low, or slow down beside a wall with a weapon out, and he settles in against it.
// He looks for flat faces by measuring the solid boxes round him, so nothing in the world has to be marked. Low cover is shot over, or round
// the end of it. Tall cover is shot round. Step away and it lets go. It never pulls him in, and never makes him easier to see.
'use strict';
const COVERS = { reach: .62, keep: .8, low: [.55, 1.45], tall: 1.72, edge: .8, slow: 2.4, gap: .3, gapLow: .34, over: .3, step: .42, tilt: .3 };
const ss_ = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, wrap_ = a => Math.atan2(Math.sin(a), Math.cos(a));
// The faces round one spot. near: boxes [x0, y0, z0, x1, y1, z1] as one flat list
function coverNear(p, list, extra) { const out = []; for (const L of extra ? [extra, list] : [list]) for (let i = 0; i < L.length; i += 6) if (L[i] < p.x + 2 && L[i + 3] > p.x - 2 && L[i + 2] < p.z + 2 && L[i + 5] > p.z - 2 && L[i + 4] > p.y + .3 && L[i + 1] < p.y + 2) out.push([L[i], L[i + 1], L[i + 2], L[i + 3], L[i + 4], L[i + 5]]); return out; }
function coverAt(p, near, reach) {
  const inAt = (x, y, z) => { for (const b of near) if (x > b[0] && x < b[3] && z > b[2] && z < b[5] && y > b[1] && y < b[4]) return b; return null; }, out = [];
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // n points from the wall to him
    let d = 9; for (const b of near) { if (b[1] > p.y + .4) continue; const side = nx ? p.z > b[2] - .02 && p.z < b[5] + .02 : p.x > b[0] - .02 && p.x < b[3] + .02; if (!side) continue; const g = nx > 0 ? p.x - b[3] : nx < 0 ? b[0] - p.x : nz > 0 ? p.z - b[5] : b[2] - p.z; if (g > -.05 && g < d) d = g; } if (d > reach) continue;
    const fx = p.x - nx * (d + .06), fz = p.z - nz * (d + .06), topAt = (x, z) => { let y = p.y + .38, n = 0; for (let b; (b = inAt(x, y, z)) && n++ < 9;) y = b[4] + .02; return y - .02 - p.y; }, h = topAt(fx, fz); if (h < COVERS.low[0]) continue;
    const low = h <= COVERS.low[1], tall = h >= COVERS.tall; if (!low && !tall) continue; if (low && (inAt(fx, p.y + h + .3, fz) || inAt(fx, p.y + h + .5, fz))) continue; // nothing to see over
    // Along it to the right, as he faces it, and to the left: how far the wall goes on, and whether there is really a corner there
    const rx = nz, rz = -nx, need = low ? h - .12 : 1.5, ends = [-1, 1].map(s => { let e = 0; for (; e < 1.6; e += .05) { const x = fx + rx * s * e, z = fz + rz * s * e; if (topAt(x, z) < need) break; } if (e >= 1.6) return 9; const x = p.x + rx * s * (e + .22), z = p.z + rz * s * (e + .22); for (const k of [0, .5, 1]) if (inAt(x - nx * (d + .15) * k * 1.6, p.y + 1.1, z - nz * (d + .15) * k * 1.6)) return 9; return e; });
    out.push({ n: [nx, nz], w: Math.atan2(nx, nz), r: [rx, rz], d, h, low, ends }); }
  return out;
}
// What the body does with it. c: { at, k: how settled he is, out: how far he has come out, way: 0 over, -1 or 1 round that end, side: which way he faces along it, go: speed along it }
function coverPose(me, s, c, yaw, pitch, dt) {
  const a = c.at, k = ss_(c.k), o = ss_(c.out) * k, r = k - o, sc = me.sc || 1, move = Math.min(1, c.go / 1), still = 1 - move, over = c.way === 0 ? o : 0, round = c.way ? o : 0, V = (x, y, z) => new THREE.Vector3(x, y, z), low = a.low || s.crouch > .5;
  const keep = {}; for (const q of ['kneel', 'bend', 'nod', 'nodK', 'glance', 'turn', 'sink', 'crouch', 'clF', 'clK', 'clToe', 'clPole', 'clTilt', 'prG', 'gx']) keep[q] = s[q]; c.was = keep;
  // How far into the wall he leans, and how far out past the end of it he has stepped
  const gap = low ? COVERS.gapLow : COVERS.gap, into = Math.max(-.2, Math.min(.42, a.d - gap - .14 * Math.max(over, low ? ss_((Math.cos(wrap_(s.yaw - a.w)) - .5) / .4) : 0))), e = c.way ? a.ends[c.way > 0 ? 1 : 0] : 0, out = c.way ? Math.min(COVERS.step, Math.max(.1, e + .1)) : 0;
  c.off = [-a.n[0] * into * k + a.r[0] * c.way * out * round, -a.n[1] * into * k + a.r[1] * c.way * out * round];
  if (low) { // down behind it: one knee under him, his back bent, his head below the top. Coming up, only as far as the gun needs
    const top = a.low ? a.h : 1.3, want = a.low ? Math.max(0, Math.min(1, (1.62 - (a.h + COVERS.over)) / .57)) : 1; s.crouch = s.crouch + (Math.min(s.crouch, want) - s.crouch) * over;
    s.kneel = Math.max(s.kneel || 0, .85 * r * still); s.bend = (s.bend || 0) + r * (.16 + .36 * move); c.sink = c.sink || 0; if (me.headTop !== undefined && r > .6) { const t = me.headTop - (top - .13); c.sink = Math.max(-.36 + .22 * move, Math.min(0, c.sink - t * Math.min(1, dt * 5))); } s.sink = (s.sink || 0) + c.sink * r; }
  // Looking where you look, as far as a neck goes
  const g = wrap_(yaw - s.yaw); s.glance = (s.glance || 0) * (1 - r) + Math.max(-1.05, Math.min(1.05, g)) * .85 * r; s.nod = (s.nod || 0) + (low ? .34 : .02) * r + Math.max(-.4, Math.min(.35, pitch)) * .5 * r; s.nodK = Math.max(s.nodK || 0, r);
  // The rifle held in close, muzzle up and clear of the wall, or down along his leg when he is on the move
  c.gi = Math.max(0, Math.min(1, (c.gi ?? 1) + (c.go_ && c.out > (low ? .45 : .2) ? -dt / .18 : dt / .13))); const gi = ss_(c.gi) * k; if (gi > .01 && !(s.holK > .3) && !(s.prG && s.prG.k > .05)) { const rl = Math.sin((s.reload || 0) * Math.PI), gk = gi * (1 - .75 * rl), neck = me.hipY + me.P.tor * .98, side = c.side, pist = me.gun && me.gun.fore && me.gun.fore.z > -.2; const p = low ? V(.1 - .02 * side, neck - .3 + .04 * still - .04 * move, -.3 - .13 * move) : V(.09 - .03 * side, neck - .24, -.23); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(low ? .34 - .4 * move : pist ? 1 : .98 - .5 * move, (low ? -.18 - .1 * move : -.12) * side, .1 * side, 'YXZ')); if (c.bl > .01) { const b = ss_(c.bl), top = low ? Math.max(.1, (a.low ? a.h : 1.3) + .2) : neck + .02; p.lerp(low ? V(.02, Math.min(neck + .55, top), -.34) : V(side * .42, neck - .05, -.3), b); q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, 0, low ? .35 * side : .1, 'YXZ')), b); } c.g = c.g || { p, q, k: 0 }; c.g.p.lerp(p, Math.min(1, dt * 12)); c.g.q.slerp(q, Math.min(1, dt * 12)); if (c.k < .1) { c.g.p.copy(p); c.g.q.copy(q); } c.g.k = gk; s.prG = c.g; }
  // Round the end: the near foot stays behind the wall, the other steps out, and he tips after it
  if (round > .01) { const yw = s.yaw, cy = Math.cos(yw), sy = Math.sin(yw), root = [s.pos.x + c.off[0], s.pos.z + c.off[1]], fwd = [-a.n[0], -a.n[1]], at = (al, f) => { const x = s.pos.x + a.r[0] * al + fwd[0] * f - a.n[0] * into - root[0], z = s.pos.z + a.r[1] * al + fwd[1] * f - a.n[1] * into - root[1]; return V((x * cy - z * sy) / sc, .02, (x * sy + z * cy) / sc); };
    const w = c.way, P = me.P, near_ = at(w * (out - .5), -.08), far_ = at(w * (out + .14), .07), lift = Math.sin(Math.min(1, c.out) * Math.PI) * .07; far_.y += lift; s.clF = w > 0 ? [near_, far_] : [far_, near_]; s.clK = Math.max(s.clK || 0, ss_(round * 1.3)); s.clToe = w > 0 ? [-.25, 0] : [0, -.25]; s.clPole = null; s.clTilt = (s.clTilt || 0) + w * COVERS.tilt * round * (low ? .8 : 1); s.kneel = (s.kneel || 0) * (1 - round * .4); s.gx = w * Math.sin(COVERS.tilt * round) * me.P.tor * .85; }
  // Standing, his shoulder blades find the wall
  if (!low) { s.bend = (s.bend || 0) - .05 * r; }
}
function coverAfter(me, s, c) { me.root.position.x += c.off[0]; me.root.position.z += c.off[1]; me.root.updateMatrix(); me.headTop = me.head.position.y * (me.sc || 1) + .27; if (c.was) { Object.assign(s, c.was); c.was = null; } }
// The player's own
function makeCover(X) {
  const { S, damp } = X, c = { k: 0, out: 0, way: 0, side: 1, go: 0, at: null, off: [0, 0] }, Q = { c, extra: null, hand: 1, side: 1 }; let look = 0, rest = 0, pop = 0, near = [], nearT = 0;
  const can = () => S.mode === 'play' && !(S.prone || S.pr > .05 || S.roll || S.slide || S.climb || S.fell || S.dead || S.ride || S.kill || S.bash || S.mod || S.leave || S.onTop || S.lockT > 0 || S.run > .35 || S.ld || X.busy());
  Q.on = () => c.k > .5 ? c.at : null; Q.wants = () => S.aimOn || S.trig || S.queued || pop > 0;
  // Is he looking at the wall, or past an end of it, rather than away from it
  const facing = a => Math.cos(wrap_(X.yaw() - a.w));
  // With the gun up he only counts as in cover if there is something to shoot over or round, and he is facing it. Otherwise it lets go and he aims as he would anywhere
  const use = q => !Q.wants() || (q.low ? facing(q) > -.1 : facing(q) > -.25 && Math.min(...q.ends) <= COVERS.edge);
  Q.step = dt => {
    pop = Math.max(0, pop - dt); const sp = Math.hypot(S.vx, S.vz); let a = c.at; if ((look -= dt) <= 0 || a && sp > .1) { look = .1; let b = null; if (can()) { if ((nearT -= .1) <= 0 || sp > 2) { near = coverNear(S.pos, X.solid(), Q.extra); nearT = .3; } const l = coverAt(S.pos, near, a ? COVERS.keep : COVERS.reach); for (const q of l) { const same = a && a.n[0] === q.n[0] && a.n[1] === q.n[1], off = S.vx * q.n[0] + S.vz * q.n[1]; if (off > .45 && !Q.wants() || !use(q)) continue; if (q.low ? !(S.crouchOn || S.low) : S.hol || sp > COVERS.slow || !same && sp < .2 && rest < .25 && Math.min(...q.ends) > 1.2) continue; q.score = q.d - (same ? .25 : 0) - Math.min(...q.ends) * -.02; if (!b || q.score < b.score) b = q; } } if (b && a && (b.n[0] !== a.n[0] || b.n[1] !== a.n[1])) { if (c.k > .05) b = null; } if (b) { c.at = a = b; c.hold = true; } else c.hold = false; }
    { const w = c.at && c.out > .02 && c.way ? c.way : Q.hand; Q.side = damp(Q.side, w, 9, dt); } rest = sp < .2 ? rest + dt : 0; c.k = Math.max(0, Math.min(1, c.k + (c.hold ? dt / .28 : -dt / .2))); if (!c.k && !c.hold) { c.at = null; c.out = 0; c.way = 0; c.gi = 1; return; } if (!a) return;
    const al = S.vx * a.r[0] + S.vz * a.r[1]; c.go = damp(c.go, Math.abs(al), 10, dt); if (Math.abs(al) > .35) c.side = Math.sign(al); else if (!Q.wants()) { const [l, r] = a.ends; if (Math.min(l, r) < COVERS.edge && c.out < .05) c.side = r <= l ? 1 : -1; }
    // Which way out. Decided as he starts, and kept until he is back in
    const f = facing(a), ok = Q.wants() && f > (a.low ? -.1 : -.25) && c.k > .4; if (ok && c.out < .06) { const lean = -Math.sin(wrap_(X.yaw() - a.w)), cost = i => a.ends[i] > COVERS.edge ? 9 : a.ends[i] - (i ? 1 : -1) * lean * .5, l = cost(0), r = cost(1), best = Math.min(l, r); c.way = a.low && best > .16 ? 0 : best < 5 ? (r <= l ? 1 : -1) : 0; c.none = !a.low && best > 5; }
    const go = ok && !c.none; c.go_ = go; if (!Q.wants() && c.k > .5) S.faceT = Math.min(S.faceT || 0, .1); c.out = Math.max(0, Math.min(1, c.out + (go ? dt / .24 : -dt / .3)));
  };
  // Which way he faces while he waits: along it, turned in a little when he is low
  Q.yaw = () => { const a = c.at; if (!a || c.k < .3 || c.out > .3 || Q.wants()) return null; const m = Math.min(1, c.go * 1.4), low = a.low || S.crouch > .5; return a.w - c.side * (Math.PI / 2 - (S.reload > 0 ? low ? .08 : -.5 : (low ? .5 : X.pack() ? -.2 : -.8) * (1 - m) + .06 * m)); };
  Q.pre = (me, dt) => { if (c.k > .01 && c.at) coverPose(me, S, c, X.yaw(), X.pitch(), dt); else me.headTop = undefined; };
  Q.after = me => { if (c.was) coverAfter(me, S, c); };
  // Where the view sits. From his own eyes: just over the top of low cover, and up with him when he comes out. From behind: high enough to see over it
  Q.eye = (y, third) => { const a = c.at, k = a ? ss_(c.k) : 0; let w = y; if (k && a.low) { const f = ss_((facing(a) + .1) / .6), o = c.way ? 0 : ss_(c.out); w = third ? Math.max(y, a.h + .22 + .2 * o) : Math.max(y, Math.min(1.62, a.h + .1 + (COVERS.over - .1) * o)); w = y + (w - y) * k * f; } return w; };
  // Leaning out moves the view with him. [across x, across z, how far it tips]
  Q.lean = third => { const a = c.at; if (!a || !c.way || !c.out) return null; const e = a.ends[c.way > 0 ? 1 : 0], o = ss_(c.out) * ss_(c.k), l = Math.min(COVERS.step, Math.max(.1, e + .1)) + (third ? 0 : .14); return [a.r[0] * c.way * l * o, a.r[1] * c.way * l * o, third ? 0 : -c.way * .06 * o]; };
  // What of him can be seen, and so hit: [x, height, z] of the middle of what shows. Nothing changes until he comes up or leans out
  Q.shows = () => { const a = c.at, o = a ? ss_(c.out) * ss_(c.k) : 0; if (o < .35) return null; const low = S.crouch > .5; if (!c.way) return [0, Math.max(.75, a.h + .16), 0]; const l = Q.lean(true); return [l[0] + a.r[0] * c.way * .08, low ? .85 : 1.25, l[1] + a.r[1] * c.way * .08]; };
  Q.swap = () => { Q.hand = -Q.hand; };
  // A shot waits until the gun is clear
  Q.wait = () => c.at && c.k > .5 && !c.none && facing(c.at) > (c.at.low ? -.1 : -.25) ? (pop = .55, S.tp && (c.out < .82 || c.gi > .25)) : false;
  // He comes round to the shot a little slower than in the open, so that you see him do it
  Q.turn = () => c.k > .4 ? 12 : 22;
  return Q;
}
