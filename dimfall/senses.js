// What he feels, on the screen and in his ears: blood when he is hit and as he weakens, drink, vapour, tobacco and bad air.
// Looks and sounds only. Nothing here changes what anybody sees of him, how he shoots or how much he can take. The drawing is at the end of FILM in shaders.js.
'use strict';
const SENSES = {
  blood: { from: .74, full: .1, hit: 3.2 }, // health at which it starts and at which it is worst, and how many seconds a hit stays on the glass
  drink: { gulp: { bottle: .15, flask: .24 }, last: 100 }, vape: { pull: .62, last: 45 }, // how much each one adds, and seconds from the worst of it to nothing
  smoke: { last: 1.3 }, air: { fade: 3 } };
const PACKVICE = { Vape: ['vape', 'Have a pull on it', 0, 'Having a pull on it'], Cigarettes: ['smoke', 'Smoke one', 6, 'Having a smoke'], Whisky: ['bottle', 'Have a drink', 4, 'Having a drink'] }; // [the movement, what the button says, how many go before it is empty: 0 never, what he is doing]
// One picture made once. R: the order the drops come in as he gets worse. G: a splash with its root on the edge, for a hit from that side. B: thick and thin
function bloodPicture(T) {
  const W = 512, H = 288, rnd = rng(77), mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighten'; return [c, g]; }, [a, ga] = mk(), [b, gb] = mk();
  const drop = (g, x, y, r, v, st = 1, w = 0) => { g.save(); g.translate(x, y); g.rotate(w); g.scale(1, st); const q = g.createRadialGradient(0, 0, 0, 0, 0, r), c = k => { const n = Math.max(0, Math.min(255, k * 255 | 0)); return `rgb(${n},${n},${n})`; }; q.addColorStop(0, c(v)); q.addColorStop(.72, c(v - .05)); q.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 6.29); g.fill(); g.restore(); };
  // Coming in from the edges, never quite reaching the middle
  for (let i = 0; i < 150; i++) { const w = rnd() * 6.283, k = Math.pow(rnd(), 1.5), e = 1.12 - k * .62, x = W / 2 + Math.cos(w) * W * .53 * e, y = H / 2 + Math.sin(w) * H * .55 * e, v = Math.max(.1, .98 - k * .82 - rnd() * .16), r = 5 + rnd() * rnd() * 30 * (1.1 - k * .6);
    drop(ga, x, y, r, v, .7 + rnd() * .5, w); for (let j = 0, n = 3 + rnd() * 9; j < n; j++) { const q = rnd() * 6.283, d = r * (1 + rnd() * 1.9); drop(ga, x + Math.cos(q) * d, y + Math.sin(q) * d, .8 + rnd() * rnd() * 5, v - rnd() * .12, 1 + rnd(), q + 1.57); }
    if (r > 15 && rnd() < .55) { let l = 12 + rnd() * 46, yy = y, ww = 1.6 + rnd() * 2; for (let s = 0; s < l; s += 1.5) drop(ga, x + Math.sin(s * .13) * 1.2, yy + s, ww * (1 - s / l * .4), v - .04 - s / l * .22); drop(ga, x, yy + l, ww * 1.5, v - .2); } }
  // A splash thrown inwards: heavy at the edge, then streaks, then drops
  for (let i = 0; i < 120; i++) { const k = Math.pow(rnd(), 1.7), sp = .12 + k * .34, x = W * (.5 + (rnd() + rnd() - 1) * sp), y = H * (-.03 + k * .98), r = (1 - k) * (8 + rnd() * 24) + 1.6 + rnd() * 3, lean = Math.atan2(x - W / 2, H * (.35 + k)); drop(gb, x, y, r, 1 - k * .72 - rnd() * .12, 1 + rnd() * 1.6 * (.3 + k), -lean); }
  const A = ga.getImageData(0, 0, W, H).data, B = gb.getImageData(0, 0, W, H).data, N = field(5, 24, 3), o = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { o[i * 4] = A[i * 4]; o[i * 4 + 1] = B[i * 4]; o[i * 4 + 2] = N[((i / W | 0) % 256) * 256 + i % W % 256] * 255; o[i * 4 + 3] = 255; }
  const t = new T.DataTexture(o, W, H, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.flipY = false; t.needsUpdate = true; return t; }
function makeSenses(X) {
  const { S, T, damp, U } = X, Q = { drunk: 0, high: 0, drag: 0, cloud: 0, hits: [], left: {} }, still = matchMedia('(prefers-reduced-motion: reduce)'), D = SENSES, cl_ = v => v < 0 ? 0 : v > 1 ? 1 : v; let drunkK = 0, highK = 0, health = 0, t = 0, was = 0, wasT = 0, fx = null, want = null, dead = false;
  Object.assign(U, { tBlood: { value: bloodPicture(T) }, uFeel: { value: new T.Vector4() }, uBlood: { value: 0 }, uBloodC: { value: new T.Vector3() }, uHitA: { value: [0, 1, 2].map(() => new T.Vector4()) } });
  // at: where it came from. Nothing known of it (a fall, gas) leaves only what his health shows
  Q.hit = (n, at) => { if (n < .015 || !at) return; const old = Q.hits.find(h => h.t < .5 && Math.hypot(h.x - at.x, h.z - at.z) < 1.5); if (old) { old.k = Math.min(1, old.k + n * .8); old.t = 0; return; } Q.hits.unshift({ x: at.x, z: at.z, k: Math.min(1, .5 + n * 1.4), t: 0, m: Math.random() < .5 ? -1 : 1 }); Q.hits.length = Math.min(3, Q.hits.length); };
  // Something out of the pack. He puts the gun away and does it there and then
  Q.take = n => { const v = PACKVICE[n]; if (!v) return; if (S.crouchOn || S.prone) { X.note('On your feet for that.', 2); return; } if (!X.bare() && !X.uncover()) return; want = { n, k: v[0], t: 0 }; X.away(); return true; };
  Q.want = () => want && want.k; Q.took = () => { const w = want; want = null; if (!w) return; const many = PACKVICE[w.n][2]; if (many) { Q.left[w.n] = (Q.left[w.n] ?? many) - 1; if (Q.left[w.n] <= 0) { delete Q.left[w.n]; const i = S.bag.indexOf(w.n); if (i >= 0) S.bag.splice(i, 1); X.note('That was the last of it.', 2.2); } } };
  // Follows whatever he is doing with his hands, whether he chose it or was passing the time
  const habit = () => { const b = X.me().hb; if (!b || b.off || b.w < .5) { was = 0; wasT = 0; return; } const K = HABITS.K[b.k], a = was === b.k && b.t >= wasT ? wasT : b.t; was = b.k; wasT = b.t; const got = q => a < q && b.t >= q; Q.pull = 0;
    if (D.drink.gulp[b.k]) for (const g of K.gulp || []) if (got(g[1])) Q.drunk = Math.min(1, Q.drunk + D.drink.gulp[b.k]);
    if (/^vape/.test(b.k)) for (const g of K.glow || []) if (got(g[1])) Q.high = Math.min(1, Q.high + D.vape.pull);
    if (/^smoke/.test(b.k)) for (const p of K.puff || []) if (b.t > p[0] - 1.5 && b.t < p[0] - .15) Q.pull = 1; };
  Q.clear = () => { Q.drunk = Q.high = Q.drag = Q.cloud = 0; Q.hits.length = 0; want = null; };
  Q.step = (dt, yaw, aspect) => {
    const play = S.mode === 'play'; if (dead && !S.dead) Q.clear(); dead = !!S.dead; if (S.act && S.act.k === 'sleep' && S.act.t > 2.5) Q.clear(); if (play) { t += dt; habit(); if (want && (want.t += dt) > 5) want = null; Q.drunk = Math.max(0, Q.drunk - dt / D.drink.last); Q.high = Math.max(0, Q.high - dt / D.vape.last); Q.drag = Q.pull ? Math.min(1, Q.drag + dt * 2.6) : Math.max(0, Q.drag - dt / D.smoke.last); Q.pull = 0; }
    drunkK = damp(drunkK, cl_(Q.drunk * 1.15), 1.2, dt); highK = damp(highK, cl_(Q.high * 1.5), 1.4, dt); const choke = S.chokeN ? .16 : 0; Q.cloud = damp(Q.cloud, S.dead || X.home() ? 0 : Math.max(choke, S.lung || 0), S.chokeN ? 1.6 : 1 / D.air.fade * 2.4, dt); U.uFeel.value.set(drunkK, highK, Q.drag, Q.cloud);
    const gore = X.gore(), b = D.blood, low = S.dead ? 1 : cl_((b.from - S.hp) / (b.from - b.full)), beat = S.dead ? 0 : low * .05 * Math.pow(Math.max(0, Math.sin(t * (4 + low * 4))), 6); health = damp(health, X.home() && !S.dead ? 0 : low, low > health ? 5 : 1.1, dt); U.uBlood.value = gore ? health + beat : 0; U.uBloodC.value.set(...(gore ? [.36, .012, .008] : [.012, .012, .012]));
    // Each hit stays on the side it came from as he turns round
    for (let i = 0; i < 3; i++) { const h = Q.hits[i], v = U.uHitA.value[i]; if (!h) { v.w = 0; continue; } if (play || S.dead) h.t += dt; const k = h.k * (1 - Math.pow(Math.min(1, h.t / b.hit), 2)); const dx = h.x - S.pos.x, dz = h.z - S.pos.z, l = Math.hypot(dx, dz) || 1, f = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l, r = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) / l; v.set(r, f, h.m, X.home() ? 0 : k); } while (Q.hits.length && Q.hits[Q.hits.length - 1].t > b.hit) Q.hits.pop();
    sound(); };
  // The room breathes and leans. Held steady while he aims, so that a shot still goes where he looks
  Q.view = (cam, aspect) => { const s = (1 - .85 * (S.aim || 0)) * (still.matches ? .25 : 1), h = highK * s, d = drunkK * s; cam.aspect = aspect * (1 + .16 * h * Math.sin(t * .62)); cam.fov = Math.max(8, cam.fov * (1 + h * (.13 + .15 * Math.sin(t * .41)) + d * .05 * Math.sin(t * .7))); cam.rotation.z += d * .06 * Math.sin(t * .55) + d * .02 * Math.sin(t * 1.3); cam.rotation.x += d * .012 * Math.sin(t * .83); };
  function sound() { if (!Snd.on || !Snd.fx) return; const f = Snd.fx, c = Snd.c.currentTime, set = (p, v) => p.setTargetAtTime(v, c, .12), d = drunkK; if (fx === null) fx = 0; const key = Math.round(d * 40) * 1e4 + Math.round(Q.drag * 40) * 100 + Math.round(Q.cloud * 20); if (key === fx) return; fx = key;
    set(f.lp.frequency, 20000 * Math.pow(.045, d * .8) * (1 - .45 * Q.cloud)); set(f.lpw.gain, 260 * d); set(f.dl.delayTime, .001 + .022 * d); set(f.wob.gain, .0085 * d); set(f.echo.gain, .34 * d); set(Snd.bed.gain, 1 - .82 * Q.drag); }
  return Q; }
