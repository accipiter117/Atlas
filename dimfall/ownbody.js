// Looking down and seeing himself: his own clothes, legs and boots from his own eyes, in whatever he has on.
// It is the same figure the third person view shows, posed the same way. Here it is cut off flat below the collar, so that nothing of him stands between his eyes and the world,
// and moved to sit under the camera. An arm of it shows only while the first person arm on that side is away, so he never has two and never has none.
// Looks only: he is not moved, heard or seen any differently. His rig, his slung guns and his helmet are left out, as he could not see them.
'use strict';
const OWNBODY = { top: .37, /* where he is cut off, above the waist */ back: [.17, .29], /* how far his chest hangs behind his eyes, looking ahead and looking straight down */ under: .24, /* and how far below them at least */ from: -.3, /* how far down he looks before it is worth drawing */ far: .5, layer: 7, lit: 4 /* the same light his hands get */ };
function makeOwnBody(X) {
  const { S, T, cam, me } = X, Q = { on: false }, N = new T.Vector3(), O = new T.Vector3(), at = new T.Vector3(), moved = new T.Vector3(); let had = null, swapped = null, fresh = true;
  const ARM = k => [8 + k, 10 + k, 12 + k, 16 + k];
  // The same clothes with the head, the collar and the hidden arms drawn in to a point under the collar. Worked out once for each set of clothes and each pair of arms
  const cut = (c, arms) => { const key = 'own' + arms; if (c[key]) return c[key]; const gone = new Set([1, ...(arms & 1 ? [] : ARM(0)), ...(arms & 2 ? [] : ARM(1))]), b = c.bind.slice(), i3 = c.b.slice(), w = c.w.slice(), y0 = BIND[0].elements[13] + OWNBODY.top; let some = 0;
    const pin = [0, 1].map(k => { const e = (me.bind_ || BIND)[8 + k].elements; return [e[12] * .8, Math.min(y0, e[13]) - .01, e[14]]; }), lost = new Uint8Array(c.N);
    for (let i = 0, j = 0; i < c.N; i++, j += 3) { let out = 0, arm = -1, most = 0, trunk = 0; for (let k = 0; k < 3; k++) { const v = w[j + k], o = i3[j + k]; if (v <= 0) continue; if (o === 0) trunk += v; if (gone.has(o)) { out += v; if (v > most) { most = v; arm = o === 1 ? 2 : o % 2; } } }
      if (out > 0) { w[j] = 1; w[j + 1] = w[j + 2] = 0; i3[j] = 0; if (out > .5) { lost[i] = 1; const p = arm === 2 ? [0, y0 - .01, .02] : pin[arm]; b[j] = p[0]; b[j + 1] = p[1]; b[j + 2] = p[2]; } trunk = 1; } if (trunk > .5 && b[j + 1] > y0) b[j + 1] = y0; if (!lost[i]) some++; }
    // loose cloth that starts on a part he has lost, or hangs from his neck, would fly about. It goes too
    const sims = (c.sims || []).filter(s => { if (s.on !== 'legs') return false; for (let i = 0; i < s.n; i++) if (lost[s.s + i] || c.bind[(s.s + i) * 3 + 1] > y0) return false; return true; }); for (const s of c.sims || []) if (!sims.includes(s)) for (let i = 0; i < s.n; i++) { const j = (s.s + i) * 3; if (c.bind[j + 1] <= y0 && !lost[s.s + i] && s.on === 'legs') continue; }
    return c[key] = { bind: b, b: i3, w, sims, some, ride: c.ride && c.ride.s && c.ride.s.every(s => sims.includes(s)) ? c.ride : null }; };
  const swap = arms => { const L = me.cloth, y0 = BIND[0].elements[13] + OWNBODY.top, gone = new Set([1, ...(arms & 1 ? [] : ARM(0)), ...(arms & 2 ? [] : ARM(1))]); swapped = { L, dang: L.dang, was: L.map(c => [c, c.bind, c.b, c.w, c.sims, c.ride]), loose: me.loose }; for (const c of L) { if (c.cargo) { c.sims = []; continue; } const o = cut(c, arms); c.bind = o.bind; c.b = o.b; c.w = o.w; c.sims = o.sims; c.ride = o.ride; if (o.some) c.q.layers.enable(OWNBODY.layer); else c.q.layers.disable(OWNBODY.layer); } if (L.dang) { L.dang = L.dang.filter(g => !gone.has(g.bone) && !g.parts.some(p => p.c.cargo) && !(g.bone === 0 && (!g.at || g.at[1] > y0))); if (!L.dang.length) L.dang = null; } me.loose = !!L.dang || L.some(c => c.sims.length); };
  const back = () => { if (!swapped) return; const q = swapped; for (const [c, a, b, w, s, r] of q.was) { c.bind = a; c.b = b; c.w = w; c.sims = s; c.ride = r; } q.L.dang = q.dang; me.loose = q.loose; swapped = null; };
  // Put back where he really stands, before anything asks where he is
  Q.undo = () => { if (had) { me.root.position.sub(moved); had = null; } };
  // arms: which of the first person arms are away (1 left, 2 right)
  Q.draw = (third, pitch, arms, dt) => { const hid = third || S.mode !== 'play' || S.dead || S.ride || S.scoped || S.smith || S.dress || S.mod || S.kill || S.roll || S.seatK || X.lies() > .3 || S.act && S.act.k === 'sleep' || !me.J, on = Q.on = !hid && (cam.rotation.x < OWNBODY.from || !!S.slide || !!S.climb);
    if (!on) { cam.layers.disable(OWNBODY.layer); if (!fresh) { fresh = true; for (const c of me.cloth || []) for (const s of c.sims || []) s.fresh = 1; me.simT = undefined; } return; }
    fresh = false; swap(arms); try { X.drape(me); } finally { back(); }
    // his collar goes under his eyes and a little behind them, however he leans
    me.root.updateMatrixWorld(true); N.set(0, OWNBODY.top, 0).applyMatrix4(me.torso.matrix).applyMatrix4(me.root.matrixWorld); const y = X.yaw(), k = Math.min(1, Math.max(0, (-cam.rotation.x - .5) / .8)), b = OWNBODY.back[0] + (OWNBODY.back[1] - OWNBODY.back[0]) * k * k * (3 - 2 * k); me.db.value.y = Math.max(me.db.value.y, OWNBODY.lit); O.set(cam.position.x + Math.sin(y) * b - N.x, Math.min(0, cam.position.y - OWNBODY.under - N.y), cam.position.z + Math.cos(y) * b - N.z); O.y = Math.max(-.3, O.y); const l = Math.hypot(O.x, O.z); if (l > OWNBODY.far) { O.x *= OWNBODY.far / l; O.z *= OWNBODY.far / l; } moved.copy(O); me.root.position.add(moved); had = 1; cam.layers.enable(OWNBODY.layer); };
  return Q; }
