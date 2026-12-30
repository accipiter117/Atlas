// Your man: what he wears, and the mirror in the arch where you change it. Looks only; nothing here alters how easily you are seen.
'use strict';
const DYES = [['olive', 'Army olive'], ['moss', 'Moss green'], ['camo', 'Old camouflage'], ['sand', 'Faded sand'], ['parka', 'Brown canvas'], ['leather', 'Dark leather'], ['rustwool', 'Rust wool'], ['ochre', 'Mustard'], ['hivis', 'Filthy hi-vis'], ['denim', 'Denim'], ['wool', 'Navy wool'], ['navy', 'Dark navy'], ['grey', 'Slate grey'], ['knit', 'Grey wool'], ['linen', 'Dirty white'], ['soot', 'Black'], ['waxcoat', 'Black wax']];
const CLOTHES = { // slot: [label, [value, name]...]
  head: ['Headgear', ['helmet', 'Steel helmet'], ['crew', 'Combat helmet'], ['hard', 'Hard hat'], ['beanie', 'Wool hat'], ['ush', 'Fur hat with flaps'], ['cap', 'Flat cap'], ['beret', 'Beret'], ['bush', 'Wide-brimmed hat'], ['band', 'Headscarf'], ['hood', 'Hood up'], ['bare', 'Nothing']],
  headc: ['Headgear colour', ['match', 'As it comes'], ...DYES],
  face: ['Face', ['gas', 'Gas mask, always on'], ['bare', 'Uncovered'], ['half', 'Dust respirator'], ['shades', 'Dark glasses'], ['scarf', 'Scarf'], ['bala', 'Balaclava'], ['goggles', 'Goggles and scarf']],
  neck: ['Neck', ['none', 'Nothing'], ['rustwool', 'Rust scarf'], ['ochre', 'Mustard scarf'], ['wool', 'Navy scarf'], ['knit', 'Grey scarf'], ['moss', 'Green scarf'], ['linen', 'White scarf']],
  hair: ['Hair', ['short', 'Short'], ['buzz', 'Shaved close'], ['bob', 'Jaw length'], ['long', 'Long'], ['locks', 'Dreadlocks'], ['tied', 'Tied back'], ['bun', 'Bun'], ['mohawk', 'Mohawk'], ['bald', 'Bald']],
  hairc: ['Hair colour', ['hairblack', 'Black'], ['hairbrown', 'Brown'], ['hairfair', 'Fair'], ['hairred', 'Red'], ['hairgrey', 'Grey']],
  beard: ['Beard', ['none', 'Clean shaven'], ['stubble', 'Stubble'], ['full', 'Full beard'], ['tache', 'Moustache']],
  skin: ['Skin', ['skin', 'Tan'], ['skin1', 'Pale'], ['skin2', 'Olive'], ['skin3', 'Brown'], ['skin4', 'Dark brown']],
  build: ['Build', ['mid', 'Average'], ['slim', 'Slight'], ['broad', 'Heavy']],
  tall: ['Height', ['mid', 'Average'], ['short', 'Short'], ['tall', 'Tall']],
  cut: ['Coat', ['long', 'Long coat'], ['trench', 'Trench coat'], ['parka', 'Parka'], ['field', 'Field jacket'], ['smock', 'Hooded smock'], ['jacket', 'Short jacket'], ['bomber', 'Bomber jacket'], ['flight', 'Fur-collared flying jacket'], ['puffer', 'Quilted jacket'], ['jerkin', 'Jerkin over a jumper'], ['jumper', 'Heavy jumper'], ['poncho', 'Rain cape']],
  coat: ['Coat colour', ...DYES],
  sleeve: ['Sleeves', ['match', 'Same as the coat'], ...DYES],
  armour: ['Armour', ['none', 'None'], ['plate', 'Scrap steel plates'], ['armour', 'Plate carrier'], ['shell', 'Salvaged Legion shell']],
  fit: ['Trouser cut', ['std', 'Straight'], ['cargo', 'Cargo pockets'], ['baggy', 'Baggy'], ['slim', 'Narrow']],
  legs: ['Trouser colour', ...DYES],
  knees: ['Knees', ['c_black', 'Black pads'], ['none', 'Nothing'], ['c_leather', 'Leather patches'], ['c_plate', 'Steel plates'], ['c_armour', 'Hard caps']],
  boots: ['Boots', ['c_boot', 'Brown boots'], ['c_black', 'Black boots'], ['c_sand', 'Desert boots'], ['tall', 'Tall riding boots'], ['welly', 'Wellingtons'], ['wrap', 'Boots and cloth wraps']],
  hands: ['Gloves', ['rubber', 'Rubber'], ['leather', 'Leather'], ['knit', 'Wool'], ['cut', 'Fingerless'], ['none', 'None']],
  rig: ['Webbing', ['full', 'Full pouches'], ['light', 'Light belt'], ['cross', 'Bandolier'], ['none', 'None']],
  webc: ['Webbing colour', ['webbing', 'Old khaki'], ['black', 'Black'], ['sand', 'Faded sand'], ['olive', 'Army olive'], ['leather', 'Leather'], ['camo', 'Old camouflage']],
  pack: ['Pack', ['ruck', 'Rucksack and bedroll'], ['frame', 'Frame pack'], ['small', 'Day pack'], ['bag', 'Satchel'], ['roll', 'Bedroll only'], ['none', 'Out of sight']],
  packc: ['Pack colour', ['match', 'Same as the coat'], ...DYES],
  band: ['Armband', ['none', 'None'], ['ochre', 'Yellow'], ['linen', 'White'], ['rustwool', 'Rust'], ['wool', 'Navy']],
  way: ['Walk', ['easy', 'Easy'], ['drifter', 'Drifter'], ['soldier', 'Soldier'], ['swagger', 'Swagger'], ['weary', 'Weary'], ['wary', 'Wary'], ['injury', 'Old injury'], ['cold', 'Cold']],
  pass: ['Passing the time', ['none', 'Nothing'], ['smoke', 'Smokes'], ['vape', 'Vapes'], ['flask', 'Hip flask'], ['bottle', 'Bottle'], ['mug', 'Hot mug'], ['tin', 'Eats from a tin']] };
const ISSUE = { head: 'helmet', headc: 'match', face: 'gas', neck: 'none', hair: 'short', hairc: 'hairbrown', beard: 'stubble', skin: 'skin', build: 'mid', tall: 'mid', cut: 'long', coat: 'olive', sleeve: 'match', armour: 'none', fit: 'std', legs: 'olive', knees: 'c_black', boots: 'c_boot', hands: 'rubber', rig: 'full', webc: 'webbing', pack: 'ruck', packc: 'match', band: 'none', way: 'easy', pass: 'none' };
let lookOf = () => { const l = Own.look || (Own.look = {}); for (const k in CLOTHES) if (!CLOTHES[k].slice(1).some(o => o[0] === l[k])) l[k] = ISSUE[k]; return l; };
// Five outfits kept at the mirror. They have a place of their own in the browser, so loading an older save never loses them
const FITS = { n: 5, key: 'carrick' + (window.BUILD_TAG || '') + '-outfits', mem: null,
  all: () => { if (FITS.mem) return FITS.mem; let l = []; try { l = (JSON.parse(localStorage.getItem(FITS.key) || '{}') || {}).list || []; } catch (e) { } return FITS.mem = Array.from({ length: FITS.n }, (_, i) => l[i] && typeof l[i] === 'object' ? l[i] : null); },
  // An outfit from before a kind of clothing existed gets the standard issue for it
  full: l => { const o = {}; for (const k in CLOTHES) o[k] = CLOTHES[k].slice(1).some(q => q[0] === l[k]) ? l[k] : ISSUE[k]; return o; },
  same: (a, b) => { const p = FITS.full(a), q = FITS.full(b); return Object.keys(CLOTHES).every(k => p[k] === q[k]); },
  put: (i, l) => { FITS.all()[i] = FITS.full(l); try { localStorage.setItem(FITS.key, JSON.stringify({ v: 1, list: FITS.mem })); return true; } catch (e) { return false; } } };
let tab = 'Body';
// The panel by the mirror. First what you can change, then everything you could change it to, as pictures and cloth
let dressTurn = null, dressView = 'full', partOpen = null, dressRun = 0; const CLOTHPIC = {};
const PARTS_OF = { // name, [choices, colours...], how the camera and the little pictures look at it, what to take off for the picture
  Head: [['Headgear', ['head', 'headc'], 'head', 'head'], ['Face', ['face'], 'head', 'head'], ['Neck', ['neck'], 'head', 'neck']],
  Body: [['Coat', ['cut', 'coat'], 'top', 'top', { rig: 'none', armour: 'none', over: 'none', pack: 'none' }], ['Sleeves', ['sleeve'], 'top'], ['Armour', ['armour'], 'top', 'top', { rig: 'none', pack: 'none', over: 'none' }], ['Over the top', ['over'], 'top', 'top', { rig: 'none', pack: 'none' }], ['Gloves', ['hands'], 'top', 'hand'], ['Armband', ['band'], 'top', 'top']],
  Legs: [['Trousers', ['fit', 'legs'], 'legs', 'legs', { cut: 'jacket' }], ['Knees', ['knees'], 'legs', 'knee', { cut: 'jacket' }], ['Boots', ['boots'], 'legs', 'foot']],
  Kit: [['Webbing', ['rig', 'webc'], 'top', 'top', { pack: 'none' }], ['Pack', ['pack', 'packc'], 'top', 'back'], ['Small things', ['charm'], 'top', 'top']],
  Person: [['Hair', ['hair', 'hairc'], 'head', 'hair', { head: 'bare' }], ['Beard', ['beard'], 'head', 'head', { head: 'bare', face: 'bare', neck: 'none' }], ['Skin', ['skin'], 'head', 'head', { head: 'bare', face: 'bare' }], ['Build', ['build'], 'full', 'full'], ['Height', ['tall'], 'full', 'full'], ['Walk', ['way'], 'full', 'full'], ['Passing the time', ['pass'], 'full', 'full']] };
const PLAINPICK = /^(way|pass)$/; // no picture tells you anything about these: he shows you himself
const DYEPART = /^(headc|underc|coat|sleeve|legs|webc|packc|hairc)$/;
function clothPic(k, v) { const id = k === 'hairc' ? 'h_' + v : 'c_' + v; if (CLOTHPIC[id]) return CLOTHPIC[id]; const f = PAINT[id] || PAINT[v]; if (!f) return ''; try { const s = f(), c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.filter = 'brightness(1.45)'; g.drawImage(s, 0, 0, s.width, s.height, 0, 0, 64, 64); return CLOTHPIC[id] = c.toDataURL(); } catch (e) { return ''; } }
function wardrobe(el, done) {
  const L = lookOf(); let was = { ...L }; const mine = ++dressRun, E = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (p) p.append(e); return e; }, nameIn = k => CLOTHES[k].slice(1).find(q => q[0] === L[k])[1], again = () => wardrobe(el, done), changed = k => { settlePieces(was, L); was = { ...L }; saveKit(); Snd.foley(/coat|cut|legs|pack|rig/.test(k) ? 'canvas' : 'cloth'); done(); }; el.textContent = '';
  const jobs = [], work = () => { if (mine !== dressRun || !el.isConnected) return; const t0 = performance.now(); while (jobs.length && performance.now() - t0 < 12) jobs.shift()(); if (jobs.length) setTimeout(work, 16); };
  if (partOpen === 'outfits') { dressView = 'full'; const top = E('div', 'back', el), named = (l, k) => CLOTHES[k].slice(1).find(q => q[0] === l[k])[1]; E('button', '', top, 'Back').onclick = () => { partOpen = null; again(); }; E('b', '', top, 'Outfits'); const say = E('p', 'fitsay', el, 'Keep up to five. Each one remembers everything about you in the mirror.'); say.setAttribute('role', 'status');
    FITS.all().forEach((l, i) => { const r = E('div', 'fit', el), pic = E('img', '', r), t = E('div', '', r), o = l && FITS.full(l), on = o && FITS.same(o, L), name = `Outfit ${i + 1}`; pic.alt = ''; E('b', '', t, name); E('span', '', t, o ? `${named(o, 'cut')}, ${named(o, 'coat').toLowerCase()}` : 'Empty'); const bs = E('div', 'fitb', t); if (o) jobs.push(() => { pic.src = lookPhoto(o, 'full'); }); else pic.className = 'asis';
      if (o) { const w = E('button', '', bs, on ? 'Wearing' : 'Wear'); w.disabled = on; w.setAttribute('aria-label', `${on ? 'Wearing' : 'Wear'} ${name}`); w.onclick = () => { Object.assign(L, o); changed('coat'); again(); }; }
      if (!on) { const s = E('button', o ? 'quiet' : '', bs, o ? 'Replace' : 'Save this look'); s.setAttribute('aria-label', `${o ? 'Replace' : 'Save this look as'} ${name}`); let sure = !o; s.onclick = () => { if (!sure) { sure = true; s.textContent = 'Replace it?'; s.setAttribute('aria-label', `Press again to replace ${name}`); return; } const kept = FITS.put(i, L); Snd.foley('cloth'); again(); el.querySelector('.fitsay').textContent = kept ? `${name} saved.` : `This browser would not keep ${name}. It will be gone when you close the page.`; }; } });
    setTimeout(work, 30); return; }
  const P = partOpen && PARTS_OF[tab].find(p => p[0] === partOpen);
  if (!P) { partOpen = null; dressView = { Head: 'head', Body: 'top', Legs: 'legs', Kit: 'full', Tactical: 'full', Armour: 'full', Person: 'full' }[tab]; const tabs = E('div', 'pair top five', el); for (const n in PARTS_OF) { const b = E('button', '', tabs, n); b.setAttribute('aria-pressed', n === tab); b.onclick = () => { tab = n; again(); el.scrollTop = 0; }; }
    const G = E('div', 'parts', el); for (const [n, ks, , view, off] of PARTS_OF[tab]) { const b = E('button', '', G), pic = E('img', '', b), t = E('span', '', b); pic.alt = ''; E('b', '', t, n); E('i', '', t, ks.map(nameIn).join(', ')); b.onclick = () => { partOpen = n; dressTurn = view === 'back' ? 2.55 : -.35; again(); el.scrollTop = 0; Snd.click(.2); }; jobs.push(() => { pic.src = DYEPART.test(ks[0]) ? clothPic(ks[0], L[ks[0]] === 'match' ? L.coat : L[ks[0]]) : lookPhoto({ ...L, ...off }, view); }); }
    const bar = E('div', 'pair', el); E('button', '', bar, 'Outfits').onclick = () => { partOpen = 'outfits'; again(); el.scrollTop = 0; Snd.click(.2); }; for (const [n, fn] of [['Surprise me', () => { for (const k in CLOTHES) { if (PLAINPICK.test(k)) continue; const o = CLOTHES[k].slice(1).filter(q => !q[2]); L[k] = o[Math.random() * o.length | 0][0]; } if (L.face === 'gas' && Math.random() < .6) L.face = 'bare'; WEARKIT.surprise(L); }], ['Standard issue', () => Object.assign(L, ISSUE)]]) E('button', '', bar, n).onclick = () => { fn(); changed('coat'); again(); }; setTimeout(work, 30); return; }
  const [name, ks, cam_, view, off] = P; dressView = cam_; const top = E('div', 'back', el), bk = E('button', '', top, 'Back'); E('b', '', top, name); bk.onclick = () => { partOpen = null; again(); };
  const shoot = () => { jobs.length = 0; for (const [k, v, i] of shots) jobs.push(() => { i.src = lookPhoto(k === 'a_set' ? WEARKIT.setLook({ ...L }, v) : { ...L, ...off, [k]: v }, view); }); setTimeout(work, 30); }, shots = [];
  ks.forEach((k, at) => { if (at || /^Left /.test(CLOTHES[k][0])) E('h3', '', el, CLOTHES[k][0]); const dye = DYEPART.test(k), G = E('div', dye ? 'opts dyes' : 'opts', el), all = []; for (const [v, n, old] of CLOTHES[k].slice(1)) { if (old && L[k] !== v || v === 'clothes' && k === 'a_set' && !Own.ownClothes) continue; const b = E('button', '', G), i = E('img', '', b); i.alt = ''; E('span', '', b, n); b.setAttribute('aria-pressed', L[k] === v); all.push([b, v]); b.onclick = () => { if (L[k] === v && !(k === 'a_set' && v === 'none')) return; const b4 = { ...L }; L[k] = v; if (k === 'a_set') WEARKIT.setLook(L, v, 1); else if (/^a_/.test(k) && !/^a_(fin|acc)$/.test(k)) { fitUnder(b4, L, v); WEARKIT.mixed(L); } for (const [q, w] of all) q.setAttribute('aria-pressed', w === v); changed(k); shoot(); }; if (dye) { if (v === 'match') { i.className = 'asis'; } else dyeJobs.push(() => { i.src = clothPic(k, v); }); } else if (PLAINPICK.test(k)) i.remove(); else shots.push([k, v, i]); } });
  shoot(); jobs.unshift(...dyeJobs.splice(0)); const on = el.querySelector('.opts [aria-pressed=true]'); if (on) on.scrollIntoView({ block: 'nearest' }); el.scrollTop = 0;
}
const dyeJobs = [];
