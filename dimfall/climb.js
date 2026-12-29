// Getting over things. Space at a ledge you can reach: a hand on it and over if it is thin, up on top if it is deep, or through if it is a window. Crouched, you do it slowly and almost without a sound.
'use strict';
const CLIMB = { reach: 2.25, air: 1.5, min: .5, gap: .74, thin: .85, drop: 3.2 };
function makeClimb(X) {
  const { S, T, cam, cl, mix } = X, Q = {}, ez = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Everything solid that stands over one spot, as [bottom, top], floors included
  const column = (x, z, r, lo, hi) => { const L = W.SOL, out = []; for (let i = 0; i < L.length; i += 6) if (x + r > L[i] && x - r < L[i + 3] && z + r > L[i + 2] && z - r < L[i + 5] && L[i + 4] > lo && L[i + 1] < hi) out.push([L[i + 1], L[i + 4], i]); for (const f of floors) if (x + r > f[0] && x - r < f[2] && z + r > f[1] && z - r < f[3] && f[4] > lo && f[4] - .2 < hi) out.push([f[4] - .2, f[4], -1]); return out; };
  // How much air there is above height b in a column. 0 if b is inside something
  const headroom = (c, b) => { let h = 9; for (const [u, v] of c) if (v > b + .05) h = Math.min(h, u - b); return Math.max(0, h); };
  const free = (x, z, y, r, h) => !blocked(x, z, y, r, h) && !X.shut(x, z, y, r, h), under = (x, z, y) => Math.max(groundAt(x, z, y), X.topAt(x, z, y)), sealed = (x, z, r, y) => X.overWall(x, z, r, groundAt(x, z, y + .46));
  // One straight try from p along d. Returns what there is to climb, or null
  function probeAt(p, dx, dz, far, reach) {
    let s0 = 0, col = null, b = 0; const lo = p.y + .46;
    for (let s = .16; s <= far; s += .04) { const x = p.x + dx * s, z = p.z + dz * s, c = column(x, z, .1, lo, p.y + reach + .1); if (!c.length) continue; if (X.shut(x, z, p.y, .05, 1.9)) return null;
      const all = column(x, z, .1, lo, p.y + reach + 2.2), tops = [...new Set(c.map(q => q[1]))].filter(v => v - p.y >= CLIMB.min && v - p.y <= reach).sort((q, w) => q - w), t = tops.find(v => headroom(all, v) >= CLIMB.gap); if (t === undefined) { if (c.some(q => q[0] < p.y + 1.5)) return null; continue; } s0 = s; b = t; col = all; break; }
    if (!col) return null; const h = b - p.y; let head = headroom(col, b);
    // Room to rise beside it
    { const c = column(p.x, p.z, .14, p.y + .9, b + .8).filter(q => q[0] > p.y + .7); if (c.length) return null; }
    // How deep is it, and is the way over it clear
    let s1 = s0; for (let s = s0 + .04; s < s0 + 1.1; s += .04) { const x = p.x + dx * s, z = p.z + dz * s, c = column(x, z, .1, b - .3, b + 2.2); if (!c.some(q => q[1] > b - .12 && q[1] <= b + .13 && q[0] < b)) break; head = Math.min(head, headroom(c, b + .1) + .1); if (head < CLIMB.gap) break; s1 = s; }
    // Nothing you can see may be in the way, even where it was never meant to be touched
    const seen = s => { for (const y of [.3, Math.min(.85, head - .15)]) { const from = Math.max(0, s0 - .25), l = s - from; if (ray(p.x + dx * from, b + y, p.z + dz * from, dx, 0, dz, l + .1, W.SHOT) < l) return false; } return true; };
    const at = s => [p.x + dx * s, p.z + dz * s], deep = s1 - s0, thin = deep < CLIMB.thin && head >= CLIMB.gap;
    if (thin) for (const e of [.36, .46, .58, .7]) { const s = s1 + e, [x, z] = at(s), gy = under(x, z, b + .1), fall = b - gy; if (gy < -9 || fall > CLIMB.drop || fall < .2) continue; const [mx, mz] = at(s1 + .2); if (!free(x, z, gy, .25, 1) || !free(x, z, b - .4, .2, 1.2) || !free(mx, mz, b - .4, .12, 1.1) || sealed(x, z, .25, gy) || sealed(...at((s0 + s1) / 2), .06, b) || !seen(s)) continue; return { over: 1, s0, s1, s, b, h, gy, head }; }
    const s = thin && deep < .5 ? (s0 + s1) / 2 : s0 + .3, [x, z] = at(s); if (under(x, z, b + .04) < b - .1 || !free(x, z, b, deep < .5 ? .12 : .25, 1) || sealed(x, z, .2, b) || !seen(s)) return null; return { over: 0, s0, s1, s, b, h, gy: b, head: free(x, z, b, .22, 1.6) ? 9 : 1.05 };
  }
  // The best ledge in the direction d: square on to its face, and shifted to the side a little if that is what it takes to fit
  Q.find = (dx, dz) => {
    const p = S.pos, sp = Math.hypot(S.vx, S.vz), far = .72 + sp * .13, reach = S.fell ? CLIMB.air : CLIMB.reach; const dirs = Math.abs(dx) > Math.abs(dz) ? [[Math.sign(dx), 0], [0, Math.sign(dz)]] : [[0, Math.sign(dz)], [Math.sign(dx), 0]];
    for (const [ax, az] of dirs) { if (Math.abs(ax * dx + az * dz) < .5) continue; for (const o of [0, .12, -.12, .24, -.24, .38, -.38, .52, -.52]) { const q = { x: p.x - az * o, y: p.y, z: p.z + ax * o }; if (o && !free(q.x, q.z, p.y, .2, 1)) continue; const r = probeAt(q, ax, az, far, reach); if (r) { r.d = [ax, az]; r.q = q; return r; } } } return null; };
  const heading = () => { const v = Math.hypot(S.vx, S.vz), m = X.moving(); if (m) return m; if (v > .6) return [S.vx / v, S.vz / v]; const w = X.yaw(); return [-Math.sin(w), -Math.cos(w)]; };
  Q.can = () => !(S.climb || S.dead || S.ride || S.lockT > 0 || S.pickT > 0 || S.leave || S.act && S.act.k === 'sleep' || X.busy());
  // Space comes here first. True if it was a climb
  Q.go = () => {
    if (!Q.can()) return false; const r = Q.find(...heading()); if (!r) return false; if (S.bag.includes('Walker core')) { X.note('Not with that on your back.', 1.8); return true; } if (S.stam < .06) { X.note('No breath left for that.', 1.4); return true; }
    const p = S.pos, [ax, az] = r.d, soft = S.crouchOn || S.low, quiet = X.boot(), v = (s, y) => X.V3(r.q.x + ax * s, y, r.q.z + az * s), low = r.over && r.h < 1.3, fast = low && S.run > .4;
    const c = S.climb = { t: 0, ...r, low, soft, fast, w: Math.atan2(-ax, -az), a: p.clone(), f: v(Math.max(0, r.s0 - .3), p.y), e: v(r.s0, r.b), x: v(r.s1, r.b), g: v(r.s, r.gy), duck: soft || r.head < 1.65 ? 1 : 0, said: 0 };
    c.d = (low ? fast ? .44 : .62 : .62 + r.h * .3) * (soft ? 1.5 : 1) * (r.over && !low ? 1.25 : 1); c.fall = r.over && r.b - r.gy > 1.25; S.stam = cl(S.stam - (.03 + .055 * r.h) * (soft ? .8 : 1)); S.energy = Math.max(0, S.energy - .002); S.fell = 0; S.vy = 0; S.peak = null; S.aimOn = false; S.trig = false; S.queued = false; S.relT = 0; S.clearing = 0; S.bash = null; X.clear();
    X.Snd.foley(low ? 'cloth' : 'sling'); X.Snd.hit(r.h > 1 ? 420 : 620, 1.2, .07, soft ? .1 : .32, 'bandpass', .25, low ? .05 : .16); X.noise(p, (soft ? 1.2 : low ? 3 : 4) * quiet); return true;
  };
  Q.step = dt => {
    const c = S.climb, p = S.pos; if (!c) return; if (S.dead || S.ride) { S.climb = null; return; } c.t += dt; const u = Math.min(1, c.t / c.d), was = p.clone(), top = c.b, near = c.f;
    if (c.low) { // a hand down and both legs over, in one go
      const k = u < .4 ? mix(0, .42, u / .4) : u < .72 ? mix(.42, .74, (u - .4) / .32) : mix(.74, 1, (u - .72) / .28), up = ez(0, .4, u), dn = ez(.66, 1, u); p.x = mix(c.a.x, c.g.x, k); p.z = mix(c.a.z, c.g.z, k); const y0 = mix(c.a.y, Math.max(c.a.y, top - .4), up); p.y = c.fall ? y0 : mix(y0, c.gy, dn);
    } else { const in_ = ez(0, .2, u), up = c.over ? ez(.1, .56, u) : .8 * ez(.1, .6, u) + .2 * ez(.58, .9, u), y0 = mix(c.a.y, top, up); p.x = mix(c.a.x, near.x, in_); p.z = mix(c.a.z, near.z, in_);
      if (!c.over) { const k = ez(.52, .96, u); p.x = mix(p.x, c.g.x, k); p.z = mix(p.z, c.g.z, k); p.y = y0; } else { const k = ez(.46, .97, u); p.x = mix(p.x, c.g.x, k); p.z = mix(p.z, c.g.z, k); p.y = c.fall ? y0 : mix(y0, c.gy, ez(.78, 1, u)); } }
    S.vx = S.vz = 0; if (!c.said && u > (c.low ? .3 : .55)) { c.said = 1; X.Snd.foley('cloth'); if (!c.soft) X.Snd.step(X.surf(p), .5); }
    if (u < 1) return; S.climb = null; p.x = c.g.x; p.z = c.g.z; const v = c.fast ? 4.2 : c.over ? 1.6 : .8; S.vx = -Math.sin(c.w) * v; S.vz = -Math.cos(c.w) * v;
    if (c.fall) { S.fell = 1; S.vy = .6; S.peak = Math.max(p.y, c.b - .1); } else { p.y = c.gy; X.Snd.step(X.surf(p), c.soft ? .25 : .8); S.dip = Math.max(S.dip || 0, c.soft ? .03 : .09); X.noise(p, (c.soft ? 1.2 : 3.2) * X.boot()); }
  };
  Q.shift = (dx, dz) => { const c = S.climb; if (c) for (const v of [c.a, c.f, c.e, c.x, c.g]) { v.x -= dx; v.z -= dz; } };
  // How high the eyes ride: under the lintel while going through
  Q.eye = h => { const c = S.climb; if (!c) return h; const u = c.t / c.d, k = Math.sin(cl((u - .25) / .7) * Math.PI); return mix(h, Math.min(h, c.b - S.pos.y + c.head - .24), cl(k * 1.8)); };
  // Hands, as points in the world: on the edge while the body goes up, then pushing down on it
  const hand = k => { const c = S.climb, u = c.t / c.d, sd = k ? 1 : -1, rx = Math.cos(c.w), rz = -Math.sin(c.w), l = c.low ? k ? .3 : -.12 : .2 * sd, on = ez(0, c.low ? .14 : .16, u) * (1 - ez(c.low ? .62 : .72, c.low ? .9 : .97, u)) * (c.low && k ? .0 : 1); return { on, v: X.V3(c.e.x + rx * l - Math.sin(c.w) * .06, c.b + .035, c.e.z + rz * l - Math.cos(c.w) * .06) }; };
  Q.pose = () => { if (!S.climb) return null; const h = [], r = [], pt = cam.rotation.x; for (const k of [0, 1]) { const sd = k ? 1 : -1, { on, v } = hand(k), q = cam.worldToLocal(v), rest = X.V3(sd * .3, -.55, -.2), k2 = on * cl((-q.z - .02) / .2); q.set(cl(q.x, -.42, .42), cl(q.y, -.62, .22), cl(q.z, -.66, -.2)); q.y = Math.max(q.y, q.z * .5); h.push(rest.lerp(q, k2)); r.push([-pt * k2, -sd * .12, 0]); } return { h, r, climb: 1 }; };
  Q.body = me => { const c = S.climb; if (!c) return null; const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), h = [], r = []; for (const k of [0, 1]) { const sd = k ? 1 : -1, { on, v } = hand(k), dx = (v.x - S.pos.x) / me.sc, dz = (v.z - S.pos.z) / me.sc, w = X.V3(dx * cy - dz * sy, (v.y - S.pos.y) / me.sc, dx * sy + dz * cy); h.push(X.V3(sd * .26, me.hipY + .12, -.16).lerp(w, on)); r.push([0, -sd * .15, 0]); } return { h, r }; };
  // Feet in the body's own space, and how much they follow it
  Q.legs = () => { const c = S.climb; if (!c) return null; const u = c.t / c.d, V = X.V3; if (c.low) { const k = Math.sin(cl(u / .95) * Math.PI); return { k: cl(k * 1.5), f: [V(.02, .34 * k, -.3 + .5 * ez(.3, .8, u)), V(.2, .46 * k, -.42 + .5 * ez(.4, .9, u))], tilt: .3 * k, bend: .28 * k }; }
    const m = ez(.08, .3, u) * (1 - ez(.86, 1, u)), st = Math.sin(u * 15) * .5 + .5, a = ez(.42, .7, u), b = ez(.6, .88, u), on = cl(c.b - S.pos.y, 0, .5); return { k: m, f: [V(-.13, mix(.12 + .34 * st, on + .03 * (1 - b), a), mix(-.06, -.3 + .3 * b, a)), V(.13, mix(.12 + .34 * (1 - st), on + .16 * Math.sin(b * Math.PI), Math.max(b, a * .5)), mix(-.04, .24 * (1 - b), a))], tilt: 0, bend: .1 + .55 * ez(.4, .66, u) * (1 - ez(.8, 1, u)) }; };
  return Q;
}
