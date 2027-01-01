// Home, and the load comes off. He sets the rig down and lays what he brought back on the floor beside him, a piece at a time.
// Only for show: everything was put in the store before he came through the door (finish, in main.js), so it can be skipped, walked away from or shut half way and nothing is lost or doubled.
// Moving, or any key, skips it. He can look about while it happens, and in his own eyes he only goes down on a knee: where he looks is still up to him
'use strict';
function makeUnload(X) {
  const { S, T } = X, V = V3, Q = {}, still = matchMedia('(prefers-reduced-motion: reduce)'), EACH = .52, MOST = 8; let wait = null, run = null, lay = [], tidy = 0, group = null;
  const ez = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, sortOf = n => isGun(n) ? 2 : PIECE[n] ? 1 : 0;
  // What came home. Kept in memory only, never saved
  Q.arm = list => { Q.clear(); const l = list.filter(n => !(GOODS[n] && GOODS[n].t === 'place')); wait = l.length ? { all: l, n: Own.out } : null; };
  Q.on = () => !!run; Q.ghost = () => X.home() && (run ? run.left : wait && wait.n === Own.out ? wait.all : null) || null;
  Q.clear = () => { for (const p of lay) { p.q.geometry.dispose(); p.q.material.dispose(); if (p.q.parent) p.q.parent.remove(p.q); } lay = []; run = wait = null; };
  // Which things are laid out: one of each, the best of them, small things first because they are on the top
  const choose = all => { const l = [...new Set(all)].sort((a, b) => worth(b) - worth(a)), c = [0, 0, 0], out = []; for (const n of l) { const k = sortOf(n); if (c[k] >= [5, 3, 2][k] || out.length >= MOST) continue; c[k]++; out.push(n); } return out.sort((a, b) => sortOf(a) - sortOf(b)); };
  // Places on the floor to his right, as far to the side and as far in front. Guns lie side by side beyond the rest
  const SPOT = [[[.62, .3], [.66, -.08], [.98, .42], [1.02, .06], [.99, -.28]], [[1.36, .36], [1.38, -.02], [1.34, -.4]], [[1.72, .05], [1.98, .02]]];
  const begin = () => { const all = wait.all.filter(n => Own.stash.includes(n)); wait = null; if (!all.length) return; const show = choose(all), c = [0, 0, 0], w = S.yaw, fx = -Math.sin(w), fz = -Math.cos(w); if (!group) X.scene.add(group = new T.Group());
    for (const n of show) { const k = sortOf(n), [r0, f0] = SPOT[k][c[k]++], r = S.tp ? r0 : r0 - .42, f = S.tp ? f0 : f0 + 1.02, /* in his own eyes it goes down where he can see it */ x = S.pos.x - fz * r + fx * f, z = S.pos.z + fx * r + fz * f, y = X.groundAt(x, z, S.pos.y + .4), db = { value: new T.Vector2(1, 1) }, dv = { value: new T.Vector4() }, o = new Float32Array(6), q = X.load().model(n, { db, dv }); if (!q) continue; X.lightAt(x, y + .25, z, 0, 1, 0, o, 2); db.value.set(o[0], o[1]); dv.value.set(o[2], o[3], o[4], o[5]); const b = q.b, flat = k === 2, turn = flat ? w + .06 * c[2] : w + Math.sin(r * 91 + f * 37) * .5;
      const e = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), turn); if (flat) e.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)); const mid = b.getCenter(V()).applyQuaternion(e); q.quaternion.copy(e); q.visible = false; group.add(q); lay.push({ n, q, to: V(x - mid.x, y + .004 - (flat ? b.min.x : b.min.y), z - mid.z), mid, h: y, at: V(x, y, z) }); }
    run = { all, left: all.slice(), i: -1, t: 0, yaw: w, x: S.pos.x, z: S.pos.z, go: .35 }; if (!lay.length || still.matches) done(1); };
  const put = p => { p.q.visible = true; p.q.position.copy(p.to); p.down = 1; }, done = quiet => { for (const p of lay) if (!p.down) put(p); if (run && !quiet) X.Snd.foley('canvas'); run = null; X.CA().fast = 1; };
  // Off the rig it came from, or, in his own eyes, from over his shoulder
  const from = (p, me) => { if (S.tp && me.off) return V(.05, .42, .2).applyMatrix4(me.off.M).applyMatrix4(me.root.matrixWorld); const c = X.cam, d = V(.34, -.62, -.1).applyQuaternion(c.quaternion); return c.position.clone().add(d); };
  Q.skip = () => { if (run) done(); };
  Q.step = dt => { if (!X.home()) { if (lay.length || run) Q.clear(); return; } if (wait) { if (S.mode !== 'play' || X.busy()) { if (X.busy()) { begin(); Q.skip(); } return; } if (wait.n !== Own.out) { wait = null; return; } if ((wait.t = (wait.t || 0) + dt) < .8) return; begin(); return; }
    if (run) { if (X.busy() || X.moving() || Math.hypot(S.pos.x - run.x, S.pos.z - run.z) > .2) { done(); return; } if (X.CA().q < 1) return; run.t += dt; const i = Math.floor(run.t / EACH), n = lay.length;
      if (i !== run.i) { if (run.i >= 0 && lay[run.i]) { put(lay[run.i]); X.Snd.foley(run.i === n - 1 && isGun(lay[run.i].n) || isGun(lay[run.i].n) ? 'metal' : PIECE[lay[run.i].n] ? 'part' : 'box'); } run.i = i; if (i >= n) { done(1); return; }
        /* and that much less on the rig */ const later = lay.slice(i + 1).map(p => p.n), l = run.left, drop = m => { const j = l.indexOf(m); if (j >= 0) l.splice(j, 1); }; drop(lay[i].n); const keep = Math.max(later.length, Math.round(run.all.length * (n - 1 - i) / n)); for (let j = l.length - 1; j >= 0 && l.length > keep; j--) if (!later.includes(l[j])) l.splice(j, 1); run.left = l.slice(); lay[i].s = null; } return; }
    // Once he has gone off about his business and is not looking, it has been put away. Anything he sells or packs goes at once
    if (lay.length && (tidy -= dt) < 0) { tidy = .5; lay = lay.filter(p => { if (Own.stash.includes(p.n)) return true; p.q.geometry.dispose(); p.q.material.dispose(); group.remove(p.q); return false; }); if (lay.length) { const a = lay[lay.length >> 1].at, dx = a.x - S.pos.x, dz = a.z - S.pos.z, d = Math.hypot(dx, dz), v = X.cam.getWorldDirection(V()); if (d > 2.6 && (dx * v.x + dz * v.z) / d < .1) Q.clear(); } } };
  // The one that is on its way, moved after he has been posed
  const A = V(); Q.draw = me => { if (!run || run.i < 0 || !lay[run.i]) { Q.w = 0; return; } const p = lay[run.i], k = run.t / EACH - run.i, u = ez((k - .15) / .8); if (!p.s) p.s = from(p, me); p.q.visible = k > .12; A.copy(p.s).sub(p.mid).lerp(p.to, u); A.y = p.s.y + (p.to.y - p.s.y) * u * u + Math.sin(u * Math.PI) * .08; p.q.position.copy(A); Q.w = ez(k / .2) * (1 - ez((k - .8) / .2)); };
  // His hands, in his own eyes: one each side of it, until it is further off than he can reach
  Q.arms = () => { if (!run || S.tp || X.CA().q < .9) return null; const p = lay[run.i], low = [V(-.3, -.6, -.3), V(.3, -.6, -.3)], h = low.map(v => v.clone()); if (p && p.q.visible && !p.down) { X.cam.updateMatrixWorld(); const c = X.cam.worldToLocal(p.q.position.clone().add(p.mid)), l = c.length(); if (l > .72) c.multiplyScalar(.72 / l); c.z = Math.min(c.z, -.3); h[0].lerp(c.clone().add(V(-.1, -.02, .05)), Q.w); h[1].lerp(c.clone().add(V(.1, -.02, .05)), Q.w); } return { h, r: [[-.5, .25, .3, 'YXZ'], [-.5, -.25, -.3, 'YXZ']] }; };
  Q.reach = me => { const p = run && lay[run.i]; if (!p || !p.q.visible || !Q.w || p.down) return null; const c = me.root.worldToLocal(p.q.position.clone().add(p.mid)); return { p: c.clone().add(V(.06, .07, 0)), p2: c.clone().add(V(-.1, .07, 0)), w: Q.w }; };
  Q.look = () => ({ wait: !!wait, on: !!run, i: run ? run.i : -1, n: lay.map(p => p.n), down: lay.filter(p => p.down).length });
  addEventListener('keydown', e => { if (run && !/^(KeyV|Shift|Control|Alt|Meta|Caps)/.test(e.code)) Q.skip(); });
  return Q;
}
