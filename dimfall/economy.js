// What things cost, what runs out, and what you can make when you have neither. Every number for looting, trading and running costs is in ECO.
// The idea: a trip should leave you a little ahead, never rich. Rounds are the scarcest thing there is. Junk is worth more in your hands than on a stall.
'use strict';
const ECO = {
  box: { pistol: 12, rifle: 8, shell: 4, cell: 8, bolt: 4, rivet: 8, fuel: 40 }, // how many come in one box
  price: { pistol: 22, rifle: 36, shell: 28, cell: 48, bolt: 24, rivet: 22, fuel: 45 },
  lots: { guns: 3, 1: 1, hermit: 0 }, // boxes of each kind on a stall in one trip
  body: { pistol: [3, 7], rifle: [2, 5], shell: [1, 3], cell: [3, 6], bolt: [1, 2], rivet: [3, 6], fuel: [8, 20], scrap: .5, stuff: .45, bottle: .4, aid: .16, filt: .2, nade: .07, inGun: [.08, .36] },
  steel: { body: .4, loose: .3 }, // how often a dead man's weapon still works, and how often one of the men without a gun has a few rounds on him
  floor: { gone: .4, tops: [7, 4], none: .12, two: .34, three: .08 }, // what is missing from the ground, and how much is in a drawer
  till: { 1: 260, guns: 320, kit: 200, medic: 140, hermit: 120 }, cut: { 1: 1, guns: 1.15, kit: 1.1, medic: 1.3, hermit: .8 }, glut: [.85, .4], // money on a stall, how well it pays, and what the second, third and fourth of a thing are worth
  wear: 1.5, dirt: [2, .012], // guns wear faster than they did. Rounds loaded in a hurry are worse still
  upkeep: false, // batteries and the meter at home. Off while he is playtesting (30 Dec 2026): torches, goggles and powered close weapons run free and home always has power. true brings it all back
  light: { hand: 900, head: 900, red: 1500, gun: 600 }, eyes: { green: 420, white: 360, heat: 270, quad: 270 }, // seconds in a set of batteries
  meter: 4, feed: { coin: [40, 2], Batteries: 1, 'Solid-state cell': 3, 'Fuel can': 4, 'Power cell': 8 }, // trips of power at home, and what buys more
  pay: .75, inKind: .5 }; // work pays less in money, and half the time a box of rounds comes with it

// ---------- rounds. Six kinds, and a gun eats one of them
const calOf = k => GUNS[k].cal || 'pistol';
const ROUNDS = { 'Short slugs': 'pistol', 'Long slugs': 'rifle', 'Blast charges': 'shell', 'Cutter cells': 'cell', 'Dock nails': 'rivet' }, boxOfCal = c => Object.keys(ROUNDS).find(n => ROUNDS[n] === c);
{ const M = (tone, h, n) => (b, c) => { b(.09, h * .7, .07, tone, 0, h * .35); b(.092, .008, .072, 'black', 0, h * .3); for (let i = 0; i < n; i++) c(.0065, .012, 'casing', -.03 + (i % 4) * .02, h * .7, -.018 + (i / 4 | 0) * .036); };
  const D = { 'Short slugs': [22, 'Twelve, caseless, short and fat. Count them twice.', M('olive', .05, 8), { chem: 1 }], 'Long slugs': [36, 'Eight of them, mixed makers, one with a name scratched on it. Not yours.', M('buspaint', .07, 8), { chem: 1, scrap: 1 }], 'Blast charges': [28, 'Four. The casing has swollen, but they still fit.', M('ochre', .08, 4), { chem: 1, scrap: 1 }], 'Cutter cells': [48, 'A strip of charge for anything that hums.', M('blue', .06, 4), { wire: 2, chem: 1 }], 'Dock nails': [22, 'Eight, on a strip, as long as your finger. Anything off the docks will throw them.', M('rustcar', .05, 8), { scrap: 2 }], 'Repair roll': [40, 'Springs, oil, emery and tape in a rag. Sees to one gun, anywhere.', (b, c) => { c(.03, .15, 'c_canvas' in PAINT ? 'c_canvas' : 'olive', 0, .03, .075, -1.5708); b(.064, .064, .012, 'leather', 0, .03, .03); b(.064, .064, .012, 'leather', 0, .03, -.03); c(.005, .17, 'metal', .008, .03, .085, -1.5708); }, null] };
  for (const n in D) { const [v, d, m, s] = D[n]; VALUE[n] = v; ABOUT[n] = d; JUNKMODEL[n] = m; STACKS[n] = n === 'Repair roll' ? 3 : 5; if (s) STRIP[n] = s; }
  for (const [k, ...l] of [['locker', 'Short slugs', 'Dock nails'], ['drawers', 'Short slugs'], ['tools', 'Blast charges', 'Dock nails', 'Dock nails'], ['kit', 'Long slugs', 'Long slugs', 'Cutter cells'], ['crate', 'Blast charges', 'Long slugs', 'Dock nails'], ['tech', 'Cutter cells']]) FINDS[k][0].push(...l); }
const fitsBox = (S, n) => ROUNDS[n] ? S.slots.filter(k => calOf(k) === ROUNDS[n]).sort((a, b) => S.guns[a].spare / gunOf(a).mag - S.guns[b].spare / gunOf(b).mag)[0] : null;
const roundsWord = (c, n) => `${n} ${{ pistol: 'short slug', rifle: 'long slug', shell: 'charge', cell: 'cell', bolt: 'bolt', rivet: 'nail', fuel: 'litre' }[c]}${n === 1 ? '' : 's'}${c === 'fuel' ? ' of fuel' : ''}`;
// Rounds into a gun you are carrying. False if nothing on you takes them
const loadBox = (S, n) => { const k = fitsBox(S, n); if (!k) return false; S.guns[k].spare += ECO.box[ROUNDS[n]]; Snd.foley('part'); return k; };
const giveRounds = (S, c, n) => { const k = S.slots.filter(q => calOf(q) === c).sort((a, b) => S.guns[a].spare / gunOf(a).mag - S.guns[b].spare / gunOf(b).mag)[0]; if (k) S.guns[k].spare += n; return k; };
const some_ = ([a, b]) => a + (Math.random() * (b - a + 1) | 0);
// Before you go out: fill the guns in your hands from their own spares, then from the boxes on the shelf, up to one magazine in and one to follow
function loadUp() { Own.hands = Own.hands.map(h => { if (!h) return h; const d = readGun(h), full = gunOf(d.k, d.p).mag, box = boxOfCal(calOf(d.k)); while (box && d.m + d.s < full * 2) { const i = Own.stash.indexOf(box); if (i < 0) break; Own.stash.splice(i, 1); d.s += ECO.box[calOf(d.k)]; } const n = Math.min(d.s, Math.max(0, full - d.m)); return packGun(d.k, d.p, d.m + n, d.s - n, d.w); }); }
const lootMag = k => { const [a, b] = ECO.body.inGun; return Math.max(1, Math.round(gunOf(k).mag * (a + Math.random() * (b - a)))); };

// ---------- money. A stall has only so much in the tin. After that it goes on the slate, to be spent there
const TILL = { who: null }, tillAt = () => TILL.who && !document.getElementById('panel').hidden ? TILL.who : null, slate = w => (Own.slate || {})[w] || 0;
const tillLeft = w => Math.max(0, Math.round((ECO.till[w] || 0) * (.8 + .4 * luck('till' + w))) - ((mart().out || {})[w] || 0)), tillMove = (w, n) => { const M = mart(); M.out = M.out || {}; M.out[w] = (M.out[w] || 0) + n; };
const canPay = n => Own.money + (tillAt() ? slate(tillAt()) : 0) >= n;
const priceFor = (w, n) => { const [k, low] = ECO.glut, had = soldTo(w).filter(q => q.t === mart().trip && nameOf(q.n) === nameOf(n)).length; return Math.max(1, Math.round(worth(n) * ECO.cut[w] * Math.max(low, Math.pow(k, had)))); };
const saleText = (w, v) => { const c = Math.min(v, tillLeft(w)); return c >= v ? `Sell Ƶ${v}` : c > 0 ? `Sell Ƶ${c}, Ƶ${v - c} on the slate` : `Ƶ${v} on the slate`; };
function takeCoin(w, v) { const c = Math.min(v, tillLeft(w)); Own.money += c; tillMove(w, c); if (v > c) { Own.slate = Own.slate || {}; Own.slate[w] = slate(w) + v - c; } }
const tillRow = (row, w) => { const c = tillLeft(w), s = slate(w); head(row, c ? `Ƶ${c} in the tin` : 'The tin is empty', `Four of the same thing are worth less than four different things.${c ? ' When the money runs out, the rest goes on your slate, to spend at this stall.' : ' Anything more goes on your slate, to spend at this stall.'}${s ? ` You have Ƶ${s} on it.` : ''}`); };
// Boxes of rounds, a few of each a trip
function roundRows(row, S, w) { const mine = new Set(S.slots.map(calOf)), all = w === 'guns' ? Object.keys(ECO.price).filter(c => mine.has(c) || boxOfCal(c)) : [...mine]; for (const c of all.sort((a, b) => mine.has(b) - mine.has(a))) { const p = ECO.price[c], n = ECO.box[c], key = 'rd' + w + c, left = ECO.lots[w] - goneOf(key), k = S.slots.find(q => calOf(q) === c), box = boxOfCal(c), room = k || hasRoom(S.bag, box); if (!box && !k) continue; const spare = k ? S.guns[k].spare : 0; row(box || (c === 'fuel' ? 'Flame fuel' : c === 'bolt' ? 'Bolts' : 'Rivets'), `${cap1(roundsWord(c, n))}. ${k ? `For your ${GUNS[k].name}: ${S.guns[k].mag} in it, ${spare} spare.` : 'Nothing on you takes these. They would go in your pack.'} ${left > 0 ? `${left} left this trip.` : ''}`, left <= 0 ? 'None left' : !room ? 'Pack full' : `Buy Ƶ${p}`, () => { if (goneOf(key) >= ECO.lots[w] || !pay(p)) return; takeOne(key); Snd.foley('coins'); if (!giveRounds(S, c, n)) S.bag.push(box); }, left <= 0 || !room || !canPay(p), k ? { gun: [k, buildOf(k)] } : { n: box }); } }
// The smith puts a gun right for money
function fixRows(row, S) { const L = S.slots.filter(k => (Own.wear[k] || 0) > .05); if (!L.length) return; head(row, 'Put right while you wait'); for (const k of L) { const w = Own.wear[k], p = Math.max(12, Math.round((GUNS[k].price || 160) * .55 * w)); row(`Overhaul the ${GUNS[k].name}`, `Condition: ${shabby(w)}. New springs, a clean barrel, no questions.`, `Pay Ƶ${p}`, () => { if (!pay(p)) return; Own.wear[k] = 0; Snd.foley('coins'); Snd.foley('screw'); }, !canPay(p), { gun: [k, buildOf(k)] }); } }

// ---------- batteries. Torches and goggles eat them, and there is one charge between the two
const drawOf = S => { let d = 0; if (!ECO.upkeep) return d; const l = lampNow(); if (S.torch && l && !l.wind && ECO.light[Own.lamp]) d += 1 / ECO.light[Own.lamp]; if (S.nv && eyesNow()) d += 1 / (ECO.eyes[Own.eye] || 360); if (S.steel && S.steel.on) d += 1 / STEEL[S.steel.k].drain; return d; };
function drainLight(S, dt, note) { const d = drawOf(S); if (!d) return; const was = S.charge ?? 1; S.charge = Math.max(0, was - d * dt); if (was > .15 && S.charge <= .15) note('The batteries are going.', 2.4); if (S.charge > 0) return; const i = S.bag.indexOf('Batteries'); if (i >= 0) { S.bag.splice(i, 1); S.charge = 1; Snd.foley('part'); note('You change the batteries by feel.', 2.4); return; } const l = lampNow(); if (l && !l.wind) S.torch = false; S.nv = false; if (S.steel) S.steel.on = 0; Snd.click(.4); note('Flat. You have no more batteries.', 3); }
const flat = S => ECO.upkeep && (S.charge ?? 1) <= 0 && !S.bag.includes('Batteries');

// ---------- power at home. A meter that wants feeding, until you have a core of your own
const meter = () => Own.meter ?? (Own.meter = ECO.meter), powered = () => !ECO.upkeep || !!works().core || meter() > 0;
function homePower(win, S) { if (!ECO.upkeep) { Own.charge = 1; return ''; } const had = powered(); Own.charge = win ? S.charge ?? 1 : .4; if (had) Own.charge = 1; if (works().core) return ''; Own.meter = Math.max(0, meter() - 1); return Own.meter ? '' : had ? ' The meter at home has run out.' : ' It is still dark at home.'; }
function powerRows(row) { if (!ECO.upkeep) return; if (works().core) { head(row, 'Power', 'Your own core. The meter on the wall can whistle.'); return; } const m = meter(), up = n => { Own.meter = meter() + n; Snd.foley('coins'); }, trips = n => `${n} trip${n > 1 ? 's' : ''}`; head(row, m ? `Power for ${trips(m)}` : 'The meter has run out', m ? 'It charges your batteries between trips and runs the iron.' : 'Nothing charges, and nothing that needs the iron can be made.'); const [p, t] = ECO.feed.coin; row('Feed the meter', `Coins in the slot. ${cap1(trips(t))} more.`, `Pay Ƶ${p}`, () => { if (pay(p)) up(t); }, !canPay(p)); for (const n in ECO.feed) { if (n === 'coin' || !Own.stash.includes(n)) continue; row(`Wire in ${/^[AEIOU]/.test(n) ? 'an' : n === 'Batteries' ? 'some' : 'a'} ${lower(n)}`, `Not how it is meant to be done. ${cap1(trips(ECO.feed[n]))} more.`, 'Use it', () => { const i = Own.stash.indexOf(n); if (i < 0) return; Own.stash.splice(i, 1); up(ECO.feed[n]); }, 0, { n }); } }

// ---------- made out of what is lying about. at: 'any' bench, or 'home', where there is an iron and it needs power
const toYou = (S, n) => { if (!S) Own.stash.push(n); else S.bag.push(n); };
const TECH = [
  { n: 'Batteries', c: { wire: 2, chem: 2, scrap: 1 }, d: 'Vinegar, copper and hope.' },
  { n: 'Repair roll', c: { scrap: 3, cloth: 1, tape: 1 }, d: 'Fixes a gun where you stand. Use it from your pack.' },
  { n: 'Cutter cells', c: { 'Solid-state cell': 1, wire: 1 }, x: 2, d: 'A car battery, divided by eight.' },
  { n: 'Arc jar', c: { Batteries: 1, 'Copper coil': 1, tape: 1 }, x: 2, bag: 'arcs', d: 'Two of them. ' + NADES.arc.d },
  { n: 'Stim pen', c: { 'Energy drink': 1, Painkillers: 1, chem: 1 }, d: 'It is orange. It should not be orange.' },
  { t: 'Needs the iron', at: 'home' },
  { gear: 'reader', at: 'home', c: { 'Cracked slab phone': 1, 'Circuit board': 1, wire: 2 }, d: 'Somebody\'s phone, taught to lie to doors.' },
  { gear: 'lens', at: 'home', c: { 'Smart glasses': 1, 'Air meter': 1, wire: 2 }, d: 'One good eye out of two bad ones.' },
  { gear: 'cut', at: 'home', c: { 'Magnet stack': 2, 'Solid-state cell': 1, 'Copper coil': 1 }, d: 'A very large magnet with a very short temper.' },
  { eyes: 'green', at: 'home', c: { 'Body camera': 1, 'Smart glasses': 1, 'Solid-state cell': 1, tape: 2 }, d: 'Heavy, green, and a little behind the times. About a second.' },
  { gear: 'noexit', at: 'home', c: { Batteries: 2, wire: 2, scrap: 5, tape: 2 }, d: 'You will need a road sign. There is no shortage of roads.' },
  { gun: 'laser', at: 'home', c: { 'Optic fibre': 3, 'Solid-state cell': 2, 'Coolant flask': 1, 'Hand drill': 1, scrap: 5 }, d: 'It cuts plate. Mind where you point it, and for how long.' },
  { gun: 'coil', at: 'home', c: { 'Copper coil': 3, 'Magnet stack': 3, 'Solid-state cell': 2, 'Circuit board': 1, scrap: 8 }, d: 'A nail, a kilometre and a half a second. Built on a kitchen table.' } ];
function techRows(row, S) { if (!S) { powerRows(row); head(row, 'Out of the junk', 'Read what comes home with you before you sell it.'); } else head(row, 'Out of the junk'); for (const q of TECH) { if (q.at === 'home' && S) continue; if (q.t) { head(row, q.t, powered() ? '' : 'The meter is out. Feed it first.'); continue; } const n = q.gear ? GEAR[q.gear][0] : q.eyes ? EYES[q.eyes][0] : q.gun ? GUNS[q.gun].name : q.n, x = q.x || 1, have = q.bag ? sup_(S)[q.bag] || 0 : (S ? S.bag : Own.stash).filter(v => v === n).length, ok = afford(S, q.c), dead = q.at === 'home' && !powered(), full = S && !q.bag && !Object.keys(q.c).some(k => !SHORTM[k]) && !hasRoom(S.bag, n); row(x > 1 && !q.bag ? `${n} x${x}` : n, `${have ? `You have ${have}. ` : ''}${q.d} Takes ${costText(q.c)}.`, dead ? 'No power' : full ? 'Pack full' : 'Make', () => { if (!afford(S, q.c)) return; spend(S, q.c); if (q.bag) { const p = sup_(S); p[q.bag] = (p[q.bag] || 0) + x; } else if (q.gun) Own.stash.push(newGun(q.gun)); else for (let i = 0; i < x; i++) toYou(S, n); Snd.foley('screw'); Snd.foley('part'); }, !ok || dead || full, q.gun ? { gun: [q.gun, {}] } : q.bag ? {} : { n }); } }
// Loading your own. At a bench out there it is quick and dirty: those rounds wear the gun and jam it. At home you have time to do it properly
function reloadRows(row, S) { const C = { pistol: { scrap: 1, chem: 1 }, rifle: { scrap: 2, chem: 1 }, shell: { scrap: 1, chem: 1, cloth: 1 } }; if (!S) { for (const n in ROUNDS) { const c = C[ROUNDS[n]]; if (!c) continue; row(n, `You have ${Own.stash.filter(q => q === n).length}. ${cap1(roundsWord(ROUNDS[n], ECO.box[ROUNDS[n]]))}, measured properly. Your guns are filled from these when you leave. Takes ${costText(c)}.`, 'Load', () => { if (!afford(null, c)) return; spend(null, c); Own.stash.push(n); Snd.foley('part'); }, !afford(null, c), { n }); } return; }
  for (const k of S.slots) { const q = calOf(k), c = q === 'rivet' ? { scrap: 2 } : C[q]; if (!c) continue; const n = ECO.box[q]; row(`Rounds for the ${GUNS[k].name}`, `${cap1(roundsWord(q, n))}, ${q === 'rivet' ? 'cut and pointed' : 'loaded in a hurry. Dirty: they wear the gun and may jam it'}. You have ${S.guns[k].spare} spare. Takes ${costText(c)}.`, 'Make', () => { if (!afford(S, c)) return; spend(S, c); S.guns[k].spare += n; if (q !== 'rivet') S.guns[k].dirt = (S.guns[k].dirt || 0) + n; Snd.foley('part'); }, !afford(S, c)); } }
// The work on offer pays less in coin than it did
const inCoin = p => Math.round(p * ECO.pay / 10) * 10;
for (const w in QUESTS) for (const q of QUESTS[w].list || []) if (q.pay) q.pay = inCoin(q.pay);
for (const w in SIDE) for (const q of SIDE[w]) if (q.pay) q.pay = inCoin(q.pay);
for (const k in BOUNTY) { BOUNTY[k].pay = inCoin(BOUNTY[k].pay); if (BOUNTY[k].quiet) BOUNTY[k].quiet = inCoin(BOUNTY[k].quiet); }
// Putting a gun right yourself. Scrap for any of them, wire for the clever ones, tape once it is properly shaken loose
for (const k in STEEL) RARE[GEAR[k][0]] = { daily: .7, noexit: 0, breach: .12, loose: .06, yard: .25, lineman: .22, shutter: .22 }[k] ?? .34;
const mendCost = (k, w) => { const c = { scrap: Math.max(1, Math.ceil(w * 9)) }; if (GUNS[k].beam || /^coil|smart/.test(k)) c.wire = Math.max(1, Math.ceil(w * 5)); if (w > .55) c.tape = 1; return c; };
// Somebody starting out has two boxes on the shelf and nothing else to his name
if (!Own.ecoV) { if (!Own.runs && !Own.out && Own.money <= 100) Own.stash.push('Dock nails', 'Dock nails', 'Short slugs'); Own.ecoV = 1; }
