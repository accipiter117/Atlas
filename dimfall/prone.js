// Flat on the ground. Hold C to go down, tap it to come up on to your heels. Lower than cover, slower than anything, and very hard to see.
'use strict';
function makeProne(X) {
  const { S, T, V3, cl, mix, cam, Snd } = X, Q = {}, wr = a => Math.atan2(Math.sin(a), Math.cos(a)), ez = x => { x = cl(x); return x * x * (3 - 2 * x); }, UP = V3(0, 1, 0), RX = V3(1, 0, 0), one = V3(1, 1, 1), qy = new T.Quaternion(), qa = new T.Quaternion(), qb = new T.Quaternion(), R = { p: V3(), q: new T.Quaternion() }, M = new T.Matrix4(), G = { p: V3(), q: new T.Quaternion(), k: 0 }; let cAt = null, late = 0, ph = 0, drag = 0, tip = 0, crawl = 0, pull = 0, lift = 0;
  S.pr = 0; const e = () => ez(S.pr || 0);
  // Not enough height here to get up on your heels
  Q.tight = () => X.blocked(S.pos.x, S.pos.z, S.pos.y + .5, .2, .5);
  const can = () => S.mode === 'play' && !(S.roll || S.slide || S.climb || S.fell || S.dead || S.ride || S.kill || S.bash || S.mod || S.act || S.lockT > 0 || S.pickT > 0 || S.leave || S.onTop || X.home() || X.busy());
  Q.up = stand => { if (!S.prone) return true; if (Q.tight()) { X.note('There is no room to get up.', 1.4); return false; } S.prone = false; S.crouchOn = !stand; Snd.foley('cloth'); return true; };
  Q.go = () => { if (!can() || S.prone) return false; if (S.bag.includes('Walker core')) { X.note('Not with that on your back.', 1.8); return false; } S.prone = true; S.crouchOn = true; S.run = 0; S.prW = S.yaw; if (feet(S.prW)) for (const a of [.4, -.4, .8, -.8, 1.2, -1.2]) if (!feet(S.yaw + a)) { S.prW = S.yaw + a; break; } Snd.foley('cloth'); Snd.hit(210, 1, .16, .22, 'lowpass', .3, .16); X.noise(S.pos, 2 * X.boot()); return true; };
  // C. Standing, you drop into a crouch at once; crouched, you only stand up when you let go, so that holding it never makes you bob up first
  Q.key = held => { if (S.prone) { Q.up(0); cAt = null; late = 0; return; } if (S.slide) { X.stopSlide(); cAt = held ? S.t : null; late = 0; return; } if (!S.crouchOn) { S.crouchOn = true; late = 0; } else if (held) late = 1; else S.crouchOn = false; cAt = held ? S.t : null; };
  Q.wait = () => { cAt = S.t; late = 0; };
  Q.let = () => { if (cAt !== null && late && !S.prone && !S.roll) S.crouchOn = false; cAt = null; late = 0; };
  // Where the legs would be. They should not go through a wall because you turned your head
  const feet = w => { for (const d of [.55, 1, 1.4]) if (X.blocked(S.pos.x + Math.sin(w) * d, S.pos.z + Math.cos(w) * d, S.pos.y + .12, .1, .22)) return true; return false; };
  Q.step = dt => { if (cAt !== null && S.t - cAt > .3 && !S.slide && !S.roll) { cAt = null; late = 0; Q.go(); }
    if (S.prone) { if (S.dead || S.fell || S.climb || S.ride || S.kill || S.leave || X.home()) S.prone = false; else if (!S.crouchOn && !Q.up(1)) S.crouchOn = true; }
    // Anything that takes both hands is done up on the heels, if there is room for it
    const want = S.prone && !((X.busy() || S.bash || S.act || S.mod || S.pickT > 0 || S.lockT > 0) && !Q.tight()) ? 1 : 0; S.pr = want ? Math.min(1, S.pr + dt / .5) : Math.max(0, S.pr - dt / .42); if (!S.pr) return;
    const v = Math.hypot(S.vx, S.vz); { // How far he gets on one pull of each arm. Slow and careful it is short; in a hurry he reaches further. The ground decides the pace of his limbs, so what is planted stays put
      const go = v > .12 ? 1 : 0; pull = v > .05 ? cl((v - .8) / .6) : pull; crawl += (go - crawl) * (1 - Math.exp(-dt * (go ? 9 : 6))); if (crawl < .01) crawl = 0; ph = (ph + v * dt * TAU / stride()) % TAU; } if (v > .3 && (drag -= dt * v) < 0) { drag = .5; Snd.hit(X.surf(S.pos) === 'water' ? 1200 : 480, .6, .28, .05 + .05 * (S.dash || 0), 'bandpass', .15); }
    { const d = wr(S.yaw - (S.prW ?? S.yaw)), n = (S.prW ?? S.yaw) + Math.max(-dt * 3.2, Math.min(dt * 3.2, d)); if (!feet(n) || feet(S.prW)) S.prW = n; } };
  // ---- the crawl itself. One hand and the opposite foot take hold of the ground and stay there while he goes past them, then the other pair
  const TAU = Math.PI * 2, HOLD = .58, stride = () => mix(.6, .84, pull), sw = Math.sin, free = () => 1 - Math.max(S.aim || 0, S.trig ? 1 : 0);
  // Where a limb is along the body, 0 at the middle of its reach, and how high it is carried
  const cycle = off => { const u = (((ph / TAU + off) % 1) + 1) % 1, r = HOLD * stride(); if (u < HOLD) return [r * (.5 - u / HOLD), 0]; const t = (u - HOLD) / (1 - HOLD), q = t * t * (3 - 2 * t); return [r * (q - .5), sw(t * Math.PI)]; };
  // From ahead, across and up (metres, from where he is) to the body's own measure
  const spot = (me, f, x, u) => { const w = R.w || S.yaw, sc = me.sc || 1; return V3(S.pos.x - Math.sin(w) * f + Math.cos(w) * x, S.pos.y + u - lift, S.pos.z - Math.cos(w) * f - Math.sin(w) * x).sub(R.p).applyQuaternion(qb.copy(R.q).invert()).divideScalar(sc); };
  const hand = (me, k) => { const s = k ? 1 : -1, [a, h] = cycle(k ? .5 : 0); return spot(me, .33 + a + .04 * pull, s * (.24 + .05 * h + .03 * pull), .055 + (.05 + .04 * pull) * h); };
  const flat = (s, c) => [mix(-.25, 1.42, c), s * -.15, s * -.1, 'YXZ']; // palm down, fingers ahead
  const lay = me => { const k = e(), sc = me.sc || 1, p = S.pos, w = R.w = S.yaw + wr((S.prW ?? S.yaw) - S.yaw) * k, fx = -Math.sin(w), fz = -Math.cos(w), c = crawl * k; const gy = X.ground(p.x - fx * 1.2, p.z - fz * 1.2, p.y + .45), dy = gy > -9 ? Math.max(-.5, Math.min(.4, gy - p.y)) : 0; if (dy !== R.dy) R.dy = dy; qy.setFromAxisAngle(UP, w); R.q.copy(qy).multiply(qa.setFromAxisAngle(RX, -(1.44 + Math.atan2(tip, 1.2)) * k)); // his chest rolls on to the arm that is holding, and he comes forward in pulls
    R.q.multiply(qa.setFromAxisAngle(UP, -sw(ph - .5) * mix(.1, .17, pull) * c)); const surge = sw(ph * 2 + .6) * mix(.012, .024, pull) * c, v = V3(0, me.hipY + .42, 0).multiplyScalar(sc).applyQuaternion(R.q); R.p.set(p.x + fx * (.06 + surge), p.y + .2, p.z + fz * (.06 + surge)).sub(v); R.p.lerpVectors(p, R.p, k); };
  // How far his clothes hold him off the floor. Measured lying still, and kept while he crawls, or his own planted hands would push him up
  Q.lying = y => { if (crawl < .05 || S.pr < 1) lift = y; return lift; };
  Q.speed = () => mix(.8, 1.45, S.dash || 0); Q.tall = () => S.prone && S.pr > .6 ? .5 : 1;
  Q.eye = (h, third) => mix(h, third ? .66 : S.low ? .33 : .4, e());
  Q.view = () => { const k = e(); if (k < .02) return null; const v = Math.min(1, Math.hypot(S.vx, S.vz) / 1.2) * (1 - S.aim), m = Math.sin(Math.min(1, S.pr) * Math.PI) * .09 * (S.prone ? -1 : -.5); return [m, Math.sin(ph) * .02 * v * k]; };
  // ---- your body, seen from outside
  Q.body = me => { const k = e(); if (k < .3) return null; const hy = me.hipY, c = crawl * (S.hol ? 1 : free()), rest = s => V3(s * .23, hy + .74, -.17); let P = null;
    if (S.hol) P = { h: [0, 1].map(i => rest(i ? 1 : -1).lerp(hand(me, i), c)), r: [flat(-1, c), flat(1, c)] };
    else if (c > .03 && !S.reload) { const g = me.gun, f = S.prG && g && g.fore ? g.fore.clone().applyQuaternion(G.q).add(G.p) : rest(-1); P = { h: [f.lerp(hand(me, 0), c), null], r: [flat(-1, c), null] }; } // the rifle rides in his right hand while the left takes hold of the ground
    return { P, kneel: 0, bend: -.3 * k, nod: (.92 + .05 * sw(ph * 2) * crawl + Math.max(-.35, Math.min(.3, X.pitch() * .6))) * k }; };
  // For your own eyes: which way he lies, and how far each hand is through its reach. free: how much of each hand the crawl may have
  Q.reach = () => { const k = e(), c = crawl * k; if (k < .05) return null; const g = S.hol ? 1 : S.reload || S.relT > 0 ? 0 : cl(c * 1.6) * free(); return { k, w: S.prW ?? S.yaw, pull, at: [0, 1].map(i => { const [a, u] = cycle(i ? .5 : 0); return [a * crawl, u * crawl]; }), free: [g > .04 ? g : 0, S.hol ? 1 : 0] }; };
  // Elbows out and down on the ground, not up in the air behind him
  Q.elbows = () => { const c = e() * crawl * (S.hol ? 1 : free()); return c > .02 ? { k: c, p: [V3(-1, -.45, -.55), V3(1, -.45, -.55)] } : null; };
  Q.legs = me => { const k = ez(S.pr * 2.4), h = sw(Math.PI * Math.min(1, S.pr)); if (k < .01) return null; lay(me); const t = [0, 1].map(i => { const s = i ? 1 : -1, o = V3(s * .15, -.12 + (i ? .56 : .5) * h, (i ? .3 : .24) * h); if (crawl < .01 || S.pr < .7) return o; const [a, u] = cycle(i ? 0 : .5); return o.lerp(spot(me, -1.13 + a + .03 * pull, s * mix(.2, .27, pull), .05 + .035 * u), crawl * ez((S.pr - .7) / .3)); });
    return { k, f: t, toe: [-1.2, -1.2], pole: [-1, 1].map(s => V3(s * (.6 + 2 * crawl), .1, -.35)), tilt: -sw(ph - .3) * mix(.07, .12, pull) * crawl * e(), bend: 0 }; };
  // Work out how he lies before he is posed, so that his gun can be put where he is really looking
  Q.pre = me => { const k = e(); S.prG = null; S.elPole = null; if (k < .01) { lift = 0; return; } lay(me); tip += ((R.dy || 0) - tip) * .2; S.elPole = Q.elbows(); const p = S.pos, sc = me.sc || 1;
    if (S.hol) return; const y = X.yaw(), pt = X.pitch(), v = 0, r = S.rec || { b: 0, u: 0 }, lx = -Math.sin(y), lz = -Math.cos(y), off = .5 - r.b * .07 - .06 * v; G.p.set(p.x + lx * off + Math.cos(y) * .07 * (1 - S.aim), p.y + .27 + .05 * S.aim + Math.sin(pt) * .3 - .07 * v, p.z + lz * off - Math.sin(y) * .07 * (1 - S.aim)); G.q.setFromEuler(new T.Euler(pt + r.u * .14 + .05 * v, y + .55 * v, 0, 'YXZ'));
    qb.copy(R.q).invert(); G.p.sub(R.p).applyQuaternion(qb).divideScalar(sc); G.q.premultiply(qb); { const c = crawl * free() * (S.reload ? 0 : 1); if (c > .01 && me.gun && me.gun.grip) { const h = hand(me, 1), q = new T.Quaternion().setFromEuler(new T.Euler(.16, (R.w ?? y) + .42, .5, 'YXZ')).premultiply(qb.copy(R.q).invert()); G.q.slerp(q, c); G.p.lerp(h.sub(me.gun.grip.clone().applyQuaternion(G.q)), c); } } G.k = ez((S.pr - .35) / .5); S.prG = G; };
  Q.turn = me => { const k = e(); if (k < .01) return; me.root.position.copy(R.p); me.root.quaternion.copy(R.q); };
  Q.lies = () => e(); return Q;
}
