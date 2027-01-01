// The other side of cover. Once a fight has started, a man with sense gets behind something: he keeps down, comes up or leans out to shoot, drops
// again, loads down there, and moves when it stops being any use to him. Shots close by keep him down. Stay in one place too long and one of them
// goes round while the others hold you there. None of it exists before the shooting starts, and none of it helps anybody find you.
'use strict';
// rest: how long he stays down between looks. up: how long he stays out. nerve: how much near misses shake him, 1 is a lot. eager: how readily he goes for cover.
// tidy: does he show only what he has to, or stand right up. wait: how long he keeps watching one place after he has lost you
const FOECOVER = {
  warden: { rest: [.7, 1.5], up: 1.5, nerve: .5, eager: 1, tidy: 1, wait: 5 }, corp: { rest: [.9, 1.8], up: 1.4, nerve: .75, eager: 1, tidy: 1, wait: 6.5 },
  crew: { rest: [1, 2.4], up: 1.9, nerve: .9, eager: .8, tidy: .5, wait: 7 }, raider: { rest: [1.2, 3], up: 2.2, nerve: 1.2, eager: .65, tidy: 0, wait: 8 },
  mate: { rest: [.9, 1.9], up: 1.6, nerve: .7, eager: 1, tidy: 1, wait: 4 },
  reach: 8.5, sup: { near: 1.25, max: 3.2, base: .3, add: .55 }, round: { after: 7, still: 3, every: 13, give: 14 }, load: [1.6, 3.2] };
Object.entries({ stuck: { warden: ['Heads down! Let him waste it!', 'Taking fire! Hold here!', 'He has the range. Stay low!'], corp: ['Suppressed! I am suppressed!', 'Cannot move! Shift him!', 'Contact is on me! Heads down!'], crew: ['Fuck me, that was close!', 'He has got me stuck here!', 'Keep your heads in!'], raider: ['Shit! Shit! Get him off me!', 'I am not putting my head up for that!', 'That went past my ear!'] },
  load: { warden: ['Loading! Cover!', 'Empty. Changing.'], corp: ['Reloading!', 'Mag! Cover me!'], crew: ['I am out! Hang on!', 'Loading, watch him!'], raider: ['Out! I am out!', 'Wait, wait, it is stuck. Got it.'] },
  round: { warden: ['Fix him there. I go round.', 'Hold him. Left side, moving!'], corp: ['Moving to flank! Covering fire!', 'Keep him busy, I am going wide!'], crew: ['Keep him looking at you, I will go round!', 'He is not moving. I will get behind him.'], raider: ['You keep shooting. I am going round the side.', 'Watch him! I know a way round!'] } }).forEach(([k, l]) => { for (const t in l) if (BARK[t]) BARK[t][k] = l[t]; });
function makeTakeCover(X) {
  const { S, V3, damp } = X, C = FOECOVER, Q = {}, rnd = Math.random, of = g => C[g.team] || (g.mate ? C.mate : C.crew), up_ = c => ss_(c.out) * ss_(c.k), between = ([a, b]) => a + rnd() * (b - a);
  const clear = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; return ray(a.x, a.y, a.z, x / l, y / l, z / l, l, W.SHOT) >= l - .05; };
  const step = a => Math.min(COVERS.step, Math.max(.1, a + .1));
  // Who may use it at all: not the ones who run at you, walk into it, or sit behind a machine gun
  Q.will = g => !g.blade && !g.rl.bare && !/rush|blade|heavy|gun/.test(g.rl.how) || g.rl.how === 'rush' && !!g.rl.wait;
  // Somewhere within reach that stands between him and T, that he can shoot from. ok(p) has the last word on a place
  Q.find = (s, T, want, ok, reach = C.reach) => {
    const L = W.SHOT, px = s.pos.x, pz = s.pos.z, y = s.pos.y, l = [], Tc = V3(T.x, T.y + 1.15, T.z), R2 = reach + .5;
    for (let i = 0; i < L.length; i += 6) { if (L[i] > px + R2 || L[i + 3] < px - R2 || L[i + 2] > pz + R2 || L[i + 5] < pz - R2 || L[i + 1] > y + .4 || L[i + 4] < y + .75) continue; const x0 = L[i], z0 = L[i + 2], x1 = L[i + 3], z1 = L[i + 5], h = L[i + 4] - y, gap = h < COVERS.low[1] ? COVERS.gapLow : COVERS.gap + .04;
      for (const [nx, nz, cx, cz, a, b] of [[1, 0, x1, 0, z0, z1], [-1, 0, x0, 0, z0, z1], [0, 1, 0, z1, x0, x1], [0, -1, 0, z0, x0, x1]]) { if (b - a < .5) continue; const f = (a + b) / 2, tx = T.x - (nx ? cx : f), tz = T.z - (nx ? f : cz), tl = Math.hypot(tx, tz) || 1; if (nx * tx / tl + nz * tz / tl > -.35) continue; const me = nx ? pz : px, at = new Set([a + .22, b - .22, Math.max(a + .3, Math.min(b - .3, me))]); for (const t of at) { const x = nx ? cx + nx * gap : t, z = nx ? t : cz + nz * gap, d = Math.hypot(x - px, z - pz); if (d > reach) continue; const td = Math.hypot(x - T.x, z - T.z); if (td < 4.5) continue; l.push([d + Math.abs(td - want) * .22 + rnd() * 1.1 + (h > COVERS.low[1] ? .8 : 0), x, z, nx, nz, d]); } } }
    l.sort((a, b) => a[0] - b[0]); let n = 0, best = null;
    for (const [w, x, z, nx, nz, d] of l) { if (n > 11 || best && w > best.w) break; const p = V3(x, groundAt(x, z, y + .5), z); if (Math.abs(p.y - y) > .5 || blocked(x, z, p.y, .2, 1.5) || !ok(p)) continue; n++;
      const near = coverNear(p, L), a = coverAt(p, near, COVERS.reach).find(q => q.n[0] === nx && q.n[1] === nz); if (!a || a.ends[0] + a.ends[1] < .5) continue; if (clear(V3(x, p.y + (a.low ? Math.min(.7, a.h - .12) : 1.25), z), Tc)) continue;
      const ways = []; if (a.low) { const e = V3(x, p.y + Math.min(1.6, a.h + COVERS.over), z); if (clear(e, Tc) && !(LAND.on && LAND.hill(e, Tc))) ways.push(0); } for (const i of [0, 1]) if (a.ends[i] < .36) { const q = (i ? 1 : -1) * (step(a.ends[i]) + .12), e = V3(x + a.r[0] * q, p.y + (a.low ? 1.15 : 1.55), z + a.r[1] * q); if (!blocked(x + a.r[0] * q * .7, z + a.r[1] * q * .7, p.y, .12, 1.5) && clear(e, Tc) && !(LAND.on && LAND.hill(e, Tc))) ways.push(i ? 1 : -1); } if (!ways.length) continue;
      const W2 = w + (canWalk(s.pos, p) ? 0 : 3); if (!best || W2 < best.w) best = { w: W2, p, a, ways, d }; }
    return best;
  };
  const fresh = Q.fresh = (g, b) => ({ p: b.p, t: 0, fit: b, ph: 'go', pt: 0, there: 0 });
  // A place of his own: not one a friend has, not on his way back past you
  Q.take = (g, T, ok) => { const r = g.rl || {}, want = r.keep ? r.keep + 4 : 12, b = Q.find(g.S, T, want, p => ok(p) && !(X.men() || []).some(o => o !== g && !o.dead && (o.cov && o.cov.p.distanceTo(p) < 1.7 || o.S && o.S.pos.distanceTo(p) < 1.1))); if (!b) return null; g.duck = false; return g.cov = fresh(g, b); };
  const settle = (g, a) => { const c = g.cv = g.cv || { k: 0, out: 0, way: 0, side: 1, go: 0, at: null, off: [0, 0], gi: 1 }; if (a) c.at = a; return c; };
  Q.on = g => !!(g.cov && g.cov.fit && g.cov.there), Q.off = g => g.cv && g.cv.at && !g.dead ? g.cv.off : null;
  // What he does there. Nothing back means he has given the place up. go: where to walk. fire: he may shoot now
  const out = { go: null, v: 0, fire: false };
  Q.hold = (g, T, vis, dt, now, o = {}) => {
    const K = g.cov, s = g.S, a = K.fit.a, P = of(g), c = settle(g, null); K.t += dt; K.pt += dt; out.go = null; out.v = 0; out.fire = false;
    if (!K.there) { const d = Math.hypot(K.p.x - s.pos.x, K.p.z - s.pos.z); if (K.t > 7) return null; if (d > .3) { out.go = K.p; out.v = 3.2; out.fire = vis && d < 5; s.crouch = damp(s.crouch, d < 2 && a.low ? .7 : .15, 6, dt); return out; } K.there = 1; K.ph = 'rest'; K.pt = 0; K.rest = .25 + rnd() * .5; K.t = 0; c.at = a; c.out = 0; c.way = 0; c.gi = 1; }
    s.pos.x = damp(s.pos.x, K.p.x, 9, dt); s.pos.z = damp(s.pos.z, K.p.z, 9, dt); s.vx = s.vz = 0; c.hold = true; c.go = 0;
    // Is it still between them, as far as he knows? If you have got round the side and he sees you, it is only a wall
    const tx = T.x - s.pos.x, tz = T.z - s.pos.z, tl = Math.hypot(tx, tz) || 1, front = -(a.n[0] * tx + a.n[1] * tz) / tl; if (vis && front < .12 || vis && tl < 3.6) return null;
    const pinned = (g.sup || 0) > now, w0 = Math.atan2(-tx, -tz);
    if (K.ph === 'rest') { c.go_ = false; g.duck = true; c.look = w0; if (g.dry_ && !(s.reload > 0)) { s.reload = .001; K.load = Math.max(C.load[0], Math.min(C.load[1], (GUNS[g.gunKind] || {}).reload || 2)) * (P.tidy ? 1 : 1.25); o.load && o.load(); }
      if (!pinned && !(s.reload > 0) && c.k > .9 && K.pt > K.rest) { // up again, not always the same side
        const l = K.fit.ways; c.way = l.length > 1 && l.includes(K.last) && rnd() < .6 ? l.filter(q => q !== K.last)[rnd() * (l.length - 1) | 0] : l[rnd() * l.length | 0]; K.last = c.way; K.ph = 'out'; K.pt = 0; K.n = 0; K.seen = 0; K.stay = P.up * (.75 + rnd() * .5); } }
    else { if (vis) K.seen = 1; const done = K.pt > K.stay && !(o.mid && o.mid()) || K.pt > K.stay + 1.2 || !vis && K.pt > 1.1 && !K.seen || g.dry_; if (pinned || done) { K.ph = 'rest'; K.pt = 0; K.rest = between(P.rest) * (o.calm ? .8 : 1); } }
    const go = K.ph === 'out'; c.go_ = go; c.out = Math.max(0, Math.min(1, c.out + (go ? dt / .3 : pinned ? -dt / .2 : -dt / .3))); if (!go && !c.out) c.way = 0;
    if (Math.min(...a.ends) < COVERS.edge && c.out < .05) c.side = a.ends[1] <= a.ends[0] ? 1 : -1;
    // How high: as far as the gun needs, or, if nobody taught him, right up
    const need = a.low ? Math.max(0, Math.min(1, (1.62 - (a.h + COVERS.over)) / .57)) * P.tidy : 0, cr = a.low ? go && !c.way ? need : 1 : 0; s.crouch = damp(s.crouch, cr, go ? 9 : 11, dt);
    const rest = a.w - c.side * (Math.PI / 2 - (a.low ? .5 : -.35)), w = go || c.bw || s.reload > 0 && !a.low ? w0 : rest; s.yaw += wrap_(w - s.yaw) * Math.min(1, dt * (go ? 10 : 7)); s.pitch = damp(s.pitch, go ? Math.atan2(T.y + 1.1 - (s.pos.y + 1.6 - s.crouch * .45), tl) : 0, 9, dt);
    out.fire = go && c.out > .85 && vis; return out;
  };
  // Every frame, for everybody: the easing in and out, and the loading, which goes on wherever he is
  Q.tick = (g, dt) => { const s = g.S, c = g.cv; if (s.reload > 0) { const d = g.cov && g.cov.load || g.loadT || 2.2; s.reload += dt / d; if (s.reload >= 1) { s.reload = 0; g.dry_ = 0; g.shot_ = 0; } } if (!c) return; if (!(g.cov && g.cov.there)) { c.hold = false; c.go_ = false; c.out = Math.max(0, c.out - dt / .25); } if (!c.hold) c.bw = 0; c.bl = Math.max(0, Math.min(1, (c.bl || 0) + (c.bw ? dt / .22 : -dt / .25))); c.k = Math.max(0, Math.min(1, c.k + (c.hold ? dt / .3 : -dt / .22))); if (!c.k && !c.hold) { c.at = null; c.off = [0, 0]; c.out = 0; c.way = 0; } };
  // Hit, and still standing: the first thing he wants is to be lower
  Q.hurt = (g, now) => { g.sup = Math.max(g.sup || 0, now + 1.1 * of(g).nerve * (/blade|heavy|rush|gun/.test(g.rl.how) ? 0 : 1)); }; Q.of = of;
  Q.drop = g => { g.cov = null; if (g.cv) g.cv.hold = false; };
  // His eyes, wherever he has put them. Down behind something he sees nothing over the top of it
  Q.eye = (g, e) => { const c = g.cv; if (!c || !c.at || !c.hold || c.k < .6) return e; const a = c.at, o = up_(c); if (c.way) { const l = c.way * (step(a.ends[c.way > 0 ? 1 : 0]) + .12) * o; e.x += a.r[0] * l; e.z += a.r[1] * l; } if (a.low && !(c.out > .6)) e.y = Math.min(e.y, g.S.pos.y + a.h - .08); return e; };
  // Where his body is for a bullet: beside his feet when he leans out
  Q.at = g => { const p = g.S.pos, c = g.cv; if (!c || !c.at || c.k < .3 || g.dead) return p; const o = c.way ? up_(c) * c.way * .1 : 0; return Q.p_.set(p.x + c.off[0] + c.at.r[0] * o, p.y, p.z + c.off[1] + c.at.r[1] * o); }; Q.p_ = V3();
  // The drawing. The same pose the player uses, on anybody
  Q.pre = (g, dt) => { const c = g.cv, s = g.S; if (c && c.at && c.k > .01 && !g.dead && !g.down_) { coverPose(g, s, c, s.yaw + wrap_((c.look ?? s.yaw) - s.yaw), s.pitch, dt); return true; } g.headTop = undefined; return false; };
  Q.after = g => { if (g.cv && g.cv.was) coverAfter(g, g.S, g.cv); };
  // ---------- shots that go close
  Q.whiz = (men, o, d, l, hit, now, k = 1) => { for (const g of men) { if (g === hit || g.dead || g.down_ || g.mode !== 'fight' || g.plan && g.plan.gone) continue; const p = Q.at(g), x = p.x - o.x, y = p.y + (g.S.crouch > .5 ? .8 : 1.25) - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 2 || t > l + 1.1) continue; const m = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t); if (m > C.sup.near) continue; const how = g.rl.how, n = of(g).nerve * (/blade|heavy/.test(how) ? 0 : /rush|gun/.test(how) ? .35 : /lead/.test(how) ? .7 : 1); if (!n) continue; g.sup = Math.min(now + C.sup.max * Math.min(1, n + .3), Math.max(now, g.sup || 0) + (C.sup.base + C.sup.add * (1 - m / C.sup.near)) * n * k); g.shook = Math.max(g.shook || 0, now + .7 * n); if (now > (Q.sayT || 0) && g.sup > now + .9 && rnd() < .4) { Q.sayT = now + 6; X.say(g, 'stuck'); } } };
  // ---------- somebody goes round. They only know where you were last seen
  let mark = null, since = 0, next = 0; Q.reset = () => { mark = null; since = 0; next = 0; Q.sayT = 0; };
  Q.squad = (men, now, ok) => { const l = men.filter(g => g.mode === 'fight' && !g.dead && !g.down_ && !g.plan.gone && g.last && !g.tgt); if (l.length < 2) { mark = null; return; } const seen = l.filter(g => g.lost < 5).sort((a, b) => a.lost - b.lost)[0]; if (!seen) { mark = null; return; } const T = seen.last; if (!mark || mark.distanceTo(T) > C.round.still) { mark = T.clone(); since = now; return; } if (now - since < C.round.after || now < next || l.some(g => g.round)) return; next = now + 1.5;
    const c = l.filter(g => /line|call|flank/.test(g.rl.how) && !((g.sup || 0) > now) && g.hp > 45 && !(g.S.reload > 0) && g.S.pos.distanceTo(T) > 6).sort((a, b) => a.S.pos.distanceTo(T) - b.S.pos.distanceTo(T))[0]; if (!c || l.length - 1 < 1) return; const a0 = Math.atan2(c.S.pos.z - T.z, c.S.pos.x - T.x), k = rnd() < .5 ? 1 : -1;
    for (const [w, r] of [[1.5, 9], [-1.5, 9], [1.9, 7], [-1.9, 7], [1.2, 11], [-1.2, 11]]) { const p = V3(T.x + Math.cos(a0 + w * k) * r, T.y, T.z + Math.sin(a0 + w * k) * r); p.y = groundAt(p.x, p.z, p.y + .5); if (Math.abs(p.y - T.y) > 1 || blocked(p.x, p.z, p.y, .3, 1.5) || !ok(c, p) || !clear(V3(p.x, p.y + 1.5, p.z), V3(T.x, T.y + 1, T.z))) continue; Q.drop(c); c.round = { p, t: 0 }; next = now + C.round.every; X.say(c, 'round'); return; } };
  // On his way. Nothing back once he is there, or it has gone on too long
  Q.going = (g, dt) => { const r = g.round; if (!r) return null; r.t += dt; if (r.t > C.round.give || g.S.pos.distanceTo(r.p) < 1.1) { g.round = null; g.findT = 0; return null; } return r.p; };
  // Rounds in the gun. When it is empty he has to do something about it
  Q.shot = g => { const G = GUNS[g.gunKind]; if (!G || g.rl && g.rl.bare) return; g.shot_ = (g.shot_ || 0) + 1; if (g.shot_ >= Math.max(3, Math.min(60, G.mag || 12))) { g.dry_ = 1; if (!Q.on(g) && !(g.S.reload > 0)) { g.S.reload = .001; g.loadT = Math.max(C.load[0], Math.min(C.load[1], G.reload || 2)); X.say(g, 'load', .5); } } };
  return Q;
}
