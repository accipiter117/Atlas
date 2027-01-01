// What a man does in a fight to stay alive, and to keep his mates alive. It all starts after the first shot: none of it helps anybody find you.
// Close fighters wait behind something until you load, look away or come too near. Anybody hurt gets out of it, and patches himself up if he has the
// means. Somebody who goes down can be dragged behind a wall and put back on his feet. Shoot the one doing it, or finish the one on the floor.
'use strict';
// saves: how likely one of them is to go back for a man. back: the share of his health at which he gives ground. meds: how many dressings. smoke: does he cover a rescue with it
const WITS = {
  warden: { saves: 1, back: .3, meds: 1, smoke: .7 }, corp: { saves: .85, back: .45, meds: 1, smoke: .6 }, crew: { saves: .7, back: .45, meds: .6, smoke: 0 }, raider: { saves: .45, back: .6, meds: .5, smoke: 0 },
  linger: .42, patch: 2.8, mend: .55, treat: 3.8, up: .5, drag: 1.15, rushers: 2, patience: [7, 13], look: .38 };
Object.entries({
  golurk: { warden: ['He is loading! Forward!', 'His eyes are off us! Now!'], corp: ['Reloading! Go, go!', 'He is not looking! Take him!'], crew: ['He is out! Get in there!', 'Now! While he is fucking about with it!'], raider: ['Empty! He is empty! Go!', 'He has turned round! Now!'] },
  giveback: { warden: ['Back to the next wall! In order!', 'Giving ground! Cover me!'], corp: ['Falling back! Cover!', 'Moving back! Hold him there!'], crew: ['Back! Get back!', 'Fuck this, further back!'], raider: ['Back, back, back!', 'I am not dying for copper!'] },
  patch: { warden: ['Dressing a wound. Hold him.', 'It is nothing. One moment.'], corp: ['I am hit, patching up!', 'Applying a dressing. Cover me.'], crew: ['Hang on, I am leaking!', 'Give me a second. Just a second.'], raider: ['It will not stop. It will not stop. There.', 'I am all right. I am all right.'] },
  fetch: { warden: ['Brother down! I have him!', 'Nobody is left. I am going.'], corp: ['Officer down, moving to him!', 'Cover me, I am getting him!'], crew: ['I am coming, you stupid bastard!', 'Cover me, I will get him!'], raider: ['Hold on! I have got you!', 'Do not you dare. I am coming.'] },
  getup: { warden: ['On your feet. You are still counted.', 'Up. You may fall later.'], corp: ['You are good. Up, up!', 'That will hold. Back in it.'], crew: ['Up you get. You owe me.', 'There. Now shoot somebody.'], raider: ['You are not dead. Get up.', 'There you go. Good as you ever were.'] } }).forEach(([k, l]) => { for (const t in l) if (BARK[t]) BARK[t][k] = l[t]; });
function makeWits(X) {
  const { S, V3, damp, TC, all, eye, clear, turn, say, sound, foe, Snd } = X, C = WITS, Q = {}, rnd = Math.random, of = g => C[g.team] || C.crew, full = g => (g.plan && g.plan.hp) || g.rl.hp || 100, out = {}, give = o => { out.go = out.face = out.hold = null; out.v = 0; out.cr = undefined; return Object.assign(out, o); };
  const live = o => !o.dead && !o.down_ && !(o.plan && o.plan.gone), pals = (g, r) => all.filter(o => o !== g && live(o) && !foe(o, g) && o.S.pos.distanceTo(g.S.pos) < r);
  Q.fresh_ = g => free(g);
  Q.fresh = g => { const P = of(g), m = P.meds; g.w = { meds: g.rl.how === 'heavy' ? 0 : rnd() < m ? 1 : 0, smoke: rnd() < P.smoke ? 1 : 0, st: '', t: 0, no: 0, backT: 0, chk: rnd(), rolled: null, hits: 0, wait: C.patience[0] + rnd() * (C.patience[1] - C.patience[0]) }; g.saved = 0; g.throwK = null; if (!g.throws && /line|call/.test(g.rl.how) && rnd() < .28) { g.throws = 1; g.throwK = g.team === 'raider' ? 'fire' : g.team === 'corp' ? 'flash' : 'frag'; } };
  const free = g => { const w = g.w; w.st = ''; w.hands = 0; w.t = 0; if (w.who && w.who.w) w.who.w.by = null; w.who = null; w.to = null; };
  // ---------- what he can tell about you: loading, or looking somewhere else
  const open_ = g => { const l = X.look(), x = g.S.pos.x - S.pos.x, z = g.S.pos.z - S.pos.z, d = Math.hypot(x, z) || 1, h = Math.hypot(l.x, l.z) || 1; return { load: S.relT > 0 || !S.hol && S.guns[S.cur] && S.guns[S.cur].mag === 0, away: (x * l.x + z * l.z) / (d * h) < C.look }; };
  let mark = null, since = 0; Q.camped = () => !!mark && X.now() - since > 6; Q.reset = () => { mark = null; };
  Q.tick = () => { const s = all.filter(g => live(g) && g.mode === 'fight' && g.last && g.lost < 3)[0]; if (!s) { mark = null; return; } if (!mark || mark.distanceTo(s.last) > 2.6) { mark = s.last.clone(); since = X.now(); } };
  const T_ = g => g.last || S.pos, hide = (g, want, reach, ok) => TC.take ? (() => { const b = TC.find(g.S, T_(g), want, p => sound(g, p) && !all.some(o => o !== g && !o.dead && (o.cov && o.cov.p.distanceTo(p) < 1.5)) && ok(p), reach); return b ? g.cov = TC.fresh(g, b) : null; })() : null;
  const inside = (g, dt, vis, down) => { const K = g.cov; if (!K || !K.fit) return null; if (down && K.there) { K.ph = 'rest'; K.pt = 0; K.rest = 9; } return TC.hold(g, T_(g), vis, dt, X.now(), {}); };

  // ---------- somebody on the floor
  Q.may = g => !g.saved && !!g.w && rnd() < C.linger && pals(g, 22).length > 0; Q.time = () => 15 + rnd() * 8;
  const savable = d => d.down_ > 1.2 && !d.dead && !(d.cuts && d.cuts.length) && !d.saved && d.w && !d.w.by && d.S.fall > .9;
  const seek = (g, td, vis) => { const P = of(g); if (/heavy|gun|lead/.test(g.rl.how) || g.hp < full(g) * .4 || vis && td < 8) return null; if (all.some(o => o !== g && !foe(o, g) && o.w && /fetch|drag|treat/.test(o.w.st) && live(o))) return null; let b = null, m = 17; for (const d of all) { if (d === g || foe(d, g) || !savable(d) || Math.abs(d.S.pos.y - g.S.pos.y) > 1.2 || d.S.pos.distanceTo(T_(g)) < 5.5) continue; if (!(d.w.asked || (d.w.asked = new Map())).has(g)) d.w.asked.set(g, rnd() < P.saves); if (!d.w.asked.get(g)) continue; const l = d.S.pos.distanceTo(g.S.pos); if (l < m) { m = l; b = d; } } return b; };
  const rescue = (g, vis, td, dt) => { const w = g.w, d = w.who, s = g.S; if (!d || d.dead || !d.down_ || td < 3.6 || g.hp < full(g) * .22) { free(g); return null; } const q = d.S.pos, l = Math.hypot(q.x - s.pos.x, q.z - s.pos.z); g.cool = Math.max(g.cool, .5);
    if (w.st === 'fetch') { if (w.t > 11) { free(g); return null; } if (l > .95) return give({ go: q, v: 3.3, cr: .3 });
      const seen = clear(V3(q.x, q.y + .5, q.z), V3(S.pos.x, S.pos.y + 1.3, S.pos.z)), c = seen ? TC.find(d.S, T_(g), d.S.pos.distanceTo(T_(g)) + 3, p => sound(g, p), 6.5) : null; w.to = c && c.p; w.st = c ? 'drag' : 'treat'; w.t = 0; }
    if (w.st === 'drag') { const e = Math.hypot(w.to.x - s.pos.x, w.to.z - s.pos.z); if (e < .35 || w.t > 8) { w.st = 'treat'; w.t = 0; } else { // backwards, with his hands under the man's arms
        const x = q.x - s.pos.x, z = q.z - s.pos.z, n = Math.hypot(x, z) || 1; if (n > .8) { X.slide(q, -x / n * (n - .8), -z / n * (n - .8), .22, .5); q.y = damp(q.y, groundAt(q.x, q.z, q.y + .5), 12, dt); } d.S.yaw += Math.atan2(Math.sin(Math.atan2(x, z) - d.S.yaw), Math.cos(Math.atan2(x, z) - d.S.yaw)) * Math.min(1, dt * 3); w.hands = 1; s.grip = [V3(-.13, g.hipY - .02, -.36), V3(.13, g.hipY - .02, -.36)]; if ((w.stain = (w.stain || 0) + dt) > .5) { w.stain = 0; X.stain(q); } return give({ go: w.to, v: C.drag, cr: .55, face: q }); } }
    w.hands = 1; const r = X.now() * 7; s.grip = [V3(-.1 + Math.sin(r) * .03, g.hipY - .12, -.42), V3(.1, g.hipY - .1 + Math.cos(r * .8) * .03, -.44)]; if ((w.snd = (w.snd || 0) - dt) < 0) { w.snd = .7 + rnd() * .5; Snd.at(s.pos, 17, () => Snd.hit(1500 + rnd() * 900, 1, .12, .28, 'bandpass', .2)); }
    if (w.t > C.treat) { Q.raise(d, g); say(g, 'getup', .5); free(g); return null; } return give({ face: q, cr: 1 }); };
  Q.raise = (d, g) => { d.down_ = 0; d.saved = 1; d.mode = 'fight'; d.hp = full(d) * C.up; d.sore = null; d.gunDrop = null; d.pleaT = 0; d.bled = 0; d.S.grip = null; d.angry = 1; d.aware = 1; d.cool = 1.2; d.shots = 0; d.lost = 1; d.far = 0; d.last = (g.last || S.pos).clone(); d.cov = d.round = d.flee = null; d.route = []; d.navT = 0; d.findT = 0; X.arm(d); d.w.by = null; d.w.meds = 0; d.w.st = ''; d.w.hands = 0; };
  // The man on the floor does not run out of time while somebody is working on him. True: leave him as he is
  Q.down = g => { const b = g.w && g.w.by; if (!b) return false; if (!live(b) || !b.w || b.w.who !== g) { g.w.by = null; return false; } if (b.w.st === 'fetch') return false; if (g.S.fall < 1) return false; g.S.vx = g.S.vz = 0; return true; };

  // ---------- the whole of it, for one man. Nothing back means he fights the way he always did
  Q.hurt = g => { const w = g.w; if (!w) return; w.hits++; if (w.st === 'patch') { free(g); w.no = X.now() + 3; } else if (/fetch|drag|treat/.test(w.st) && g.hp < full(g) * .5) free(g); else if (w.st === 'lurk') w.hit = 1; };
  Q.act = (g, vis, td, dt) => { const w = g.w, s = g.S, now = X.now(); if (!w) return null; w.t += dt; if (S.dead || g.flee || g.errand || g.round || g.reel > 0) { if (w.st) free(g); return null; } if (g.sw > 0) return null; const k = g.hp / full(g), P = of(g), T = T_(g);
    if (/fetch|drag|treat/.test(w.st)) return rescue(g, vis, td, dt);
    if (w.st === 'patch') { if (vis && td < 5) { free(g); return null; } const h = g.cov && inside(g, dt, vis, true); w.hands = 1; s.grip = [V3(-.06 + Math.sin(now * 5) * .03, g.hipY + .26, -.2), V3(.07, g.hipY + .3 + Math.cos(now * 4) * .03, -.21)]; if ((w.snd = (w.snd || 0) - dt) < 0) { w.snd = .8; Snd.at(s.pos, 15, () => Snd.hit(2600, 1, .2, .2, 'bandpass', .2)); } if (w.t > C.patch) { g.hp = Math.min(full(g) * .85, g.hp + full(g) * C.mend); g.sore = null; w.meds--; free(g); return null; } return give({ hold: h, cr: h ? undefined : 1 }); }
    w.chk -= dt; const look = w.chk < 0; if (look) w.chk = .35 + rnd() * .3;
    const safe = TC.on(g) && g.cov.ph === 'rest' || !vis && g.lost > .7 && !clear(eye(g), V3(S.pos.x, S.pos.y + 1.2, S.pos.z));
    if (k < .55 && w.meds > 0 && safe && now > w.no && td > 5) { w.st = 'patch'; w.t = 0; say(g, 'patch', .42); return null; }
    if (look) { const d = seek(g, td, vis); if (d) { free(g); w.st = 'fetch'; w.who = d; d.w.by = g; TC.drop(g); say(g, 'fetch', .55); if (w.smoke && clear(V3(d.S.pos.x, d.S.pos.y + .6, d.S.pos.z), V3(S.pos.x, S.pos.y + 1.3, S.pos.z))) { const x = T.x - d.S.pos.x, z = T.z - d.S.pos.z, l = Math.hypot(x, z) || 1; w.smoke = 0; X.lob(eye(g), V3(d.S.pos.x + x / l * 2.2, d.S.pos.y, d.S.pos.z + z / l * 2.2), 'smoke'); } return null; } }
    // Hurt, and it is not going well: further off, behind something
    if (look && k < P.back && now > w.backT && !/heavy/.test(g.rl.how)) { w.backT = now + 16; const was = g.cov; TC.drop(g); if (hide(g, td + 7, 13, p => p.distanceTo(T) > td + 1.5)) { w.st = g.blade ? 'lurk' : ''; w.t = 0; w.wait = 6 + rnd() * 5; w.rest = now + 4; if (rnd() < .7) say(g, 'giveback', .5); } else g.cov = was; }
    if (!g.blade) { // dry, and standing in the open: get behind something to load
      if (s.reload > 0 && !g.cov && look && !/heavy|gun/.test(g.rl.how)) hide(g, td + 1, 7, () => true); return null; }
    // ---- hands and steel
    if (w.st === 'rush') { const e = w.t > 1 && (w.hit2 >= 2 || k < .4 && !w.ran); if (g.cool > .9 && g.struck_ && !w.cnt) { w.cnt = 1; w.hit2++; } if (g.cool < .3) w.cnt = 0; if (e || w.t > 8 && td > 5) { w.ran = k < .4; w.st = ''; w.t = 0; w.wait = 4 + rnd() * 4; if (hide(g, td + 6, 11, p => p.distanceTo(S.pos) > 4.6)) w.st = 'lurk'; else w.st = 'rush'; w.hit2 = 0; } return w.st === 'rush' ? null : inside(g, dt, vis) && give({ hold: TC.hold(g, T, vis, 0, now, {}) }); }
    const go = (line) => { free(g); w.st = 'rush'; w.hit2 = 0; w.cnt = 0; TC.drop(g); if (line) say(g, 'golurk', .55); return null; };
    if (w.st !== 'lurk') { if (td < 4.8 || w.tried > now) { return td < 4.8 ? go() : null; } if (!look) return w.seen ? null : give({ cr: .2 }); w.seen = 1; if (hide(g, Math.max(6, Math.min(td - 1, 11)), 12, () => true)) { w.st = 'lurk'; w.t = 0; } else { w.tried = now + 2.5; return null; } }
    { const o = open_(g), n = all.filter(q => q !== g && live(q) && q.w && q.w.st === 'rush' && !foe(q, g)).length, room = n < C.rushers, there = TC.on(g), rest = now < (w.rest || 0); w.off = o.away && !o.load ? (w.off || 0) + dt : 0;
      if (td < 4.2 && dt) return go(); if (!rest && room && td < 21 && (o.load || w.off > .3)) return go(rnd() < .8); if (!rest && room && there && w.t > w.wait && td < 15) return go(); if (w.hit) { w.hit = 0; if (!there && td < 8) return go(); }
      if (there && w.t > w.wait && td >= 15) { w.t = 0; const was = g.cov; g.cov = null; if (!hide(g, Math.max(6, td - 6), 12, p => p.distanceTo(T) < td - 1)) g.cov = was; }
      const h = inside(g, dt, vis); if (!h) { TC.drop(g); w.st = ''; w.tried = now + .8; return null; } return give({ hold: h }); } };
  return Q;
}
