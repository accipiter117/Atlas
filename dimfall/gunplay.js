// How guns feel in the hand and what they do to a man in plate. Every number is in here.
// Slower guns, armour that is worth wearing, long bursts that wander, and a man who has not noticed you is easier to kill than one who has.
'use strict';
const GUNPLAY = {
  // Seconds between shots. It was .05 to .12 for anything automatic (500 to 1,200 a minute); now 340 to 550
  cool: { pistol: .2, hipower: .2, striker: .185, revolver: .46, machpist: .115, burstp: .12, coilp: .55, rivet: .5,
    smg: .135, tube: .175, tommy: .14, pdw: .125, flech: .12,
    kalash: .15, bullpup: .14, stg: .165, black: .135, modcarb: .135, caseless: .11, ctbull: .155,
    lmg: .145, saw: .13, lewis: .175,
    rifle: .25, carbine: .24, battle: .33, marks: .52, drag: .48, smart: .4, bolt: 1.15, chassis: 1.1,
    shotgun: .8, trench: .9, twin: .78, sawn: .32, drum: .44, breach: .5, laser: .42, pulse: .14, legion: .165, coil: 1.3 },
  burst: { gap: .62, rest: 2.3 }, // three quick ones, then a breath: both are shares of the figure above
  // How much gets through a full plate, by what is fired at it. bare is cloth, straps and whatever is in his pockets
  through: { pistol: [.56, .84], light: [.68, .92], mid: [.86, 1], big: [.97, 1], shell: [.62, 1], cell: [.8, .95], bolt: [.95, 1], rivet: [.85, 1], fuel: [1, 1] },
  // How good each lot's plate is, 1 being the best a man can walk in, and how much a plate stops before it breaks
  plate: { junker: .5, cutter: .68, control: .78, legion: .88, siege: 1, monolith: 1.1, other: .7 }, holds: 62,
  // Unseen: how much more it does, and for how long after the first one lands. A skill tree can raise both later
  stealth: { more: 1.25, for: 2 },
  // Holding the trigger down. free shots stay true, then it opens up over the next few. back is how many shots' worth settle in a second
  bloom: { free: 3, full: 8, back: 9, wide: 1.5, kick: .7 },
  beast: 1.3 }; // animals wear nothing. This keeps them as hard as they were, now that guns are slower
for (const k in GUNPLAY.cool) if (GUNS[k]) GUNS[k].cool = GUNPLAY.cool[k];
Object.assign(GUNS.pistol, { note: 'Quiet and light. One to the head, or a good half of the magazine into a plate.' }); GUNS.rifle.note = 'One shot a click. Two or three to the body, more through plate.'; GUNS.smg.note = 'Hold to fire. Best up close, and poor against plate.'; GUNS.machpist.note = 'Empties itself in two seconds. Room-sized reach, and plate laughs at it.';
const stealthMore = () => GUNPLAY.stealth.more + ((Own.skill || {}).unseen || 0);
const gunClass = (k, dmg) => { const c = k && typeof calOf === 'function' ? calOf(k) : 'rifle'; if (c !== 'rifle') return c; return dmg >= 75 ? 'big' : dmg >= 50 || k && GUNS[k].kind === 'Machine guns' ? 'mid' : 'light'; };
function makeGunplay(X) {
  const { S } = X, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), Q = {};
  // The plate he has where it landed: front or back, high or low, or that piece of that limb
  Q.slot = (g, p, d, part) => { if (part && part.i >= 0) { const e = part.i % 2 ? 'R' : 'L', leg = part.i > 1, o = leg ? (part.s < .42 ? 'thigh' : 'shin') : part.s < .28 ? 'upper' : 'fore'; return 'a_' + o + e; } const yaw = g.S.yaw, from = d.x * -Math.sin(yaw) + d.z * -Math.cos(yaw); return from > .35 ? 'a_back' : p.y - g.S.pos.y > 1.16 - (g.S.crouch || 0) * .35 ? 'a_chest' : 'a_belly'; };
  Q.unseen = g => g.mode === 'calm' || g.mode === 'look' && !g.sees || g.mode === 'fight' && g.tgt && !g.sees || (S.t - (g.snuck ?? -99)) < GUNPLAY.stealth.for && S.t >= (g.snuck ?? -99);
  // What one shot of yours is worth to this man. A head is a head, whatever he has on elsewhere
  Q.worth = (g, p, d, dmg, part, skull, k, ap) => { if (Q.unseen(g)) { if (!((S.t - (g.snuck ?? -99)) < GUNPLAY.stealth.for)) g.snuck = S.t; return dmg * (skull ? 1 : stealthMore()); } if (skull || g.S.fall > .5 || g.down_) return dmg;
    const c = gunClass(k, dmg), [full, bare] = GUNPLAY.through[c] || GUNPLAY.through.mid, at = Q.slot(g, p, d, part), w = g.wears && g.wears.plates && g.wears.plates[at], broke = g.broke_ || (g.broke_ = {}); if (!w || broke[at] >= 1) return dmg * bare;
    const q = GUNPLAY.plate[w] ?? GUNPLAY.plate.other, stop = q * (1 - full) * (ap ? .4 : 1), was = broke[at] || 0; broke[at] = was + dmg * Math.max(stop, .08) / (GUNPLAY.holds * q); if (S.t - (g.rang ?? -9) > .05) { g.rang = S.t; const gone = broke[at] >= 1; X.burst(p, d.clone().negate().setY(.4), 'spark', gone ? 9 : 4); Snd.at(p, 45, () => { if (gone) { Snd.hit(900, 3, .34, .9, 'bandpass', .5, 0, 380); Snd.hit(2600, 7, .2, .5, 'bandpass', .4, .03); } else { Snd.hit(1500 + Math.random() * 500, 8, .16, .55, 'bandpass', .35); Snd.hit(420, 3, .12, .35); } }); }
    return dmg * Math.min(bare, 1 - stop); };
  // Every shot you fire counts towards the gun opening up. Gives back 0 to 1
  Q.fired = g => { const since = S.t - (S.shotAt ?? -99), gone = since < 0 || since > 3 ? 99 : Math.max(0, since - g.cool * 1.25) * GUNPLAY.bloom.back, B = GUNPLAY.bloom; S.string = Math.max(0, (S.string || 0) - gone) + 1; S.shotAt = S.t; const free = B.free + (g.kind === 'Machine guns' ? 2 : 0); return S.bloom = g.auto ? cl((S.string - free) / B.full) : 0; };
  Q.reset = () => { S.string = 0; S.bloom = 0; S.shotAt = -99; }; return Q;
}
