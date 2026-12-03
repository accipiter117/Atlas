// Sprite Forge engine: turns a project (palette, layers, pose recipes) into pixels.
//
// This file is self-contained on purpose. The editor uses it to draw every
// frame, and the generator copies its text, unchanged, into the sprites.js it
// exports, so a sprite looks exactly the same in the Forge and in the game.
// It follows the Woodland sprites (accipiter117/Root) step for step: layers are
// stamped into a grid of palette letters first, then shaded from the top left.
//
// FORGE-ENGINE-START

const ENGINE_ORDER = ['shadow', 'back', 'tail', 'legs', 'body', 'shield', 'weapon'];
const STRIKE_COLOURS = { blade: 'M', edge: 'W', guard: 'Y', grip: 'B', shaft: 'P', tip: 'M', point: 'W', pennant: 'R' };

// A unit may have its own body grid (size and margins), so one set can mix small beasts and big monsters.
function gridOf(p, unitId) {
  const u = unitId && p.units[unitId];
  return u && u.grid ? { ...p.grid, ...u.grid } : p.grid;
}
// Frame size: the body plus the margins around it, so swings and jabs can reach outside the body.
function frameSize(p, unitId) {
  const g = gridOf(p, unitId);
  return { cw: g.w + g.ox + g.right, ch: g.h + g.oy + (g.bottom || 0) };
}

const LIGHT = (hex, a) => {
  if (!hex.startsWith('#')) return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * a)));
  return `#${((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1)}`;
};

// A wave runs down the tail: the tip moves most, the root stays put.
function tailWave(ph) {
  return (k, n) => (k < n * 0.45 ? Math.round(Math.sin(ph) * 1.2) : k < n * 0.7 ? Math.round(Math.sin(ph - 0.8) * 0.6) : 0);
}

// Paint a layer into the letter grid (not straight to pixels) so it can be shaded afterwards.
// o: dx, dy, lid (blink), eye, wave (per-row x offset), earUp with ear { maxRow, minX }.
function stamp(c, layer, o = {}) {
  if (!layer) return;
  layer.rows.forEach((row, k) => {
    const rowDx = (o.wave ? o.wave(k, layer.rows.length) : 0) + (o.dx || 0);
    for (let x = 0; x < row.length; x++) {
      let ch = row[x];
      if (ch === '.') continue;
      if (ch === 'E') ch = o.lid || o.eye || c.outline;
      let y = layer.y + k + (o.dy || 0) + c.oy;
      if (o.earUp && o.ear && layer.y + k <= o.ear.maxRow && x >= o.ear.minX) y -= 1;
      const X = x + (layer.x || 0) + rowDx + c.ox;
      if (y < 0 || y >= c.ch || X < 0 || X >= c.cw) { c.clipped++; continue; }
      c.grid[y][X] = ch;
    }
  });
}

// Procedural weapons for attacks: pixel lines at an angle (0 = pointing right, -90 = straight up).
function put(c, x, y, ch, under = false) {
  x = Math.round(x) + c.ox; y = Math.round(y) + c.oy;
  if (y < 0 || y >= c.ch || x < 0 || x >= c.cw) { c.clipped++; return; }
  if (under && c.grid[y][x] !== '.') return;
  c.grid[y][x] = ch;
}
function ray(x, y, deg, len) {
  const a = (deg * Math.PI) / 180; const pts = [];
  for (let t = 0; t <= len; t += 0.5) { const p = [Math.round(x + Math.cos(a) * t), Math.round(y + Math.sin(a) * t)]; if (!pts.some((q) => q[0] === p[0] && q[1] === p[1])) pts.push(p); }
  return pts;
}
function outlined(c, pts, ch, tipCh) {
  for (const [x, y] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, x + dx, y + dy, c.outline, true);
  pts.forEach(([x, y], i) => put(c, x, y, i >= pts.length - 2 && tipCh ? tipCh : ch));
}
function sword(c, hx, hy, deg, col) {
  outlined(c, ray(hx, hy, deg, 11).slice(1), col.blade, col.edge);
  for (const [x, y] of ray(hx, hy, deg + 90, 2).concat(ray(hx, hy, deg - 90, 2))) put(c, x, y, col.guard);
  outlined(c, ray(hx, hy, deg + 180, 2).slice(1), col.grip);
}
function spear(c, hx, hy, deg, pennant, col, reach = 9, butt = 7) {
  const back = ray(hx, hy, deg + 180, butt).slice(1);
  const front = ray(hx, hy, deg, reach);
  outlined(c, back.reverse().concat(front), col.shaft);
  const end = front[front.length - 1];
  outlined(c, ray(end[0], end[1], deg, 3).slice(1), col.tip, col.point);
  if (pennant) { const [px, py] = front[front.length - 2]; put(c, px, py - 1, col.pennant); put(c, px - 1, py - 1, col.pennant); put(c, px - 1, py - 2, col.pennant); }
}
function axe(c, hx, hy, deg, col, reach = 9) {
  const shaft = ray(hx, hy, deg, reach);
  outlined(c, ray(hx, hy, deg + 180, 2).slice(1).reverse().concat(shaft), col.shaft);
  // The head: a wedge out to one side of the top of the haft, the cutting edge lightest.
  const a = (deg * Math.PI) / 180; const nx = Math.cos(a + Math.PI / 2); const ny = Math.sin(a + Math.PI / 2);
  const pts = [];
  for (let back = 0; back < 3; back++) {
    const [sx, sy] = shaft[shaft.length - 1 - back];
    for (let out = 1; out <= 3 - (back === 2 ? 1 : 0); out++) pts.push([Math.round(sx + nx * out), Math.round(sy + ny * out)]);
  }
  for (const [x, y] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, x + dx, y + dy, c.outline, true);
  pts.forEach(([x, y], i) => put(c, x, y, i % 3 === 2 ? col.edge : col.blade));
}
function mace(c, hx, hy, deg, col) {
  const shaft = ray(hx, hy, deg, 8);
  outlined(c, ray(hx, hy, deg + 180, 2).slice(1).reverse().concat(shaft), col.grip);
  const [ex, ey] = shaft[shaft.length - 1];
  const a = (deg * Math.PI) / 180; const cx = ex + Math.cos(a) * 1.5; const cy = ey + Math.sin(a) * 1.5;
  const head = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) head.push([Math.round(cx) + dx, Math.round(cy) + dy]);
  for (const [x, y] of head) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, x + dx, y + dy, c.outline, true);
  head.forEach(([x, y], i) => put(c, x, y, i === 0 ? col.edge : col.blade));
}
// A point in the weapon's own frame: u along the aim, v across it (rotated into body space).
function aim(hx, hy, deg, u, v) {
  const a = (deg * Math.PI) / 180;
  return [Math.round(hx + Math.cos(a) * u - Math.sin(a) * v), Math.round(hy + Math.sin(a) * u + Math.cos(a) * v)];
}
function line(a, b) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1); const pts = [];
  for (let i = 0; i <= n; i++) { const p = [Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n)]; if (!pts.some((q) => q[0] === p[0] && q[1] === p[1])) pts.push(p); }
  return pts;
}
// An arrow or bolt: shaft from tail to point along the aim, the last two pixels the head.
function arrow(c, hx, hy, deg, from, len, col) {
  const pts = line(aim(hx, hy, deg, from, 0), aim(hx, hy, deg, from + len, 0));
  pts.forEach(([x, y], i) => put(c, x, y, i === 0 ? col.edge : i >= pts.length - 2 ? col.tip : col.shaft));
}
function hammer(c, hx, hy, deg, col) {
  const shaft = ray(hx, hy, deg, 8);
  outlined(c, ray(hx, hy, deg + 180, 2).slice(1).reverse().concat(shaft), col.grip);
  const [ex, ey] = shaft[shaft.length - 1];
  const head = [-2, -1, 0, 1].map((v) => aim(ex, ey, deg, 1, v)).concat([-2, -1, 0, 1].map((v) => aim(ex, ey, deg, 2, v)), [aim(ex, ey, deg, 1, 2)]);
  for (const [x, y] of head) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, x + dx, y + dy, c.outline, true);
  head.forEach(([x, y], i) => put(c, x, y, i === 3 || i === 7 ? col.edge : col.blade));
}
// A bow held in the hand, string pulled back by draw (0 to 1); an arrow on the string, or in flight.
function bow(c, hx, hy, deg, st, col) {
  const draw = st.draw || 0;
  const stave = [];
  for (let v = -6; v <= 6; v++) stave.push(aim(hx, hy, deg, Math.round(1 - (v * v) / 12), v));
  outlined(c, stave, col.shaft);
  const nock = aim(hx, hy, deg, Math.round(-2 - draw * 5), 0);
  for (const p of line(aim(hx, hy, deg, -2, -6), nock).concat(line(nock, aim(hx, hy, deg, -2, 6)))) put(c, p[0], p[1], col.string || col.edge, true);
  if (st.arrow) arrow(c, hx, hy, deg, st.arrow - 3, 7, col);
  else if (draw > 0) { arrow(c, hx, hy, deg, Math.round(-2 - draw * 5), Math.round(6 + draw * 5), col); put(c, nock[0], nock[1], c.skin); }
}
// A crossbow along the aim: wooden stock, steel prod across the front, a bolt when spanned.
function crossbow(c, hx, hy, deg, st, col) {
  outlined(c, line(aim(hx, hy, deg, -4, 0), aim(hx, hy, deg, 5, 0)), col.shaft);
  const prod = [];
  for (let v = -4; v <= 4; v++) prod.push(aim(hx, hy, deg, 5 - Math.round(Math.abs(v) / 2), v));
  outlined(c, prod, col.blade);
  const back = st.draw ? 1 : 4;
  for (const p of line(aim(hx, hy, deg, 3, -4), aim(hx, hy, deg, back, 0)).concat(line(aim(hx, hy, deg, back, 0), aim(hx, hy, deg, 3, 4)))) put(c, p[0], p[1], col.string || col.edge, true);
  if (st.draw && !st.arrow) arrow(c, hx, hy, deg, 1, 6, col);
  if (st.arrow) arrow(c, hx, hy, deg, st.arrow, 5, col);
}
// A javelin: held like a short spear, or thrown (fly: how far it has gone from the hand).
function javelin(c, hx, hy, deg, st, col) {
  const [jx, jy] = aim(hx, hy, deg, st.fly || 0, 0);
  if (st.fly) { arrow(c, jx, jy, deg, -4, 11, { ...col, edge: col.shaft }); return; }
  spear(c, jx, jy, deg, false, col, 6, 4);
}
// Firearms: a gun along the aim (u forward, v across), stock behind the hand, barrel ahead.
// Each kind has a default build; the unit's strike.gun can change it (length, scope, drum and so on).
const GUNS = {
  rifle: { back: 4, wood: 6, len: 13, support: 5 },
  lmg: { back: 4, wood: 4, len: 13, support: 4, mag: 'top', bipod: true, thick: true },
  smg: { back: 3, wood: 2, len: 8, support: 3, mag: 'below' },
  pistol: { back: 0, wood: 1, len: 3, support: 0, grip: true },
  rocket: { back: 6, wood: 0, len: 9, support: 3, tube: true },
  flamer: { back: 2, wood: 2, len: 8, support: 3, nozzle: true },
};
function gun(c, hx, hy, deg, st, s, col) {
  const g = { ...GUNS[s.kind], ...(s.gun || {}) };
  const P = (u, v) => aim(hx, hy, deg, u, v);
  const body = [];
  if (g.tube) {
    for (let u = -g.back; u <= g.len; u++) body.push([P(u, 0), col.tube || col.blade], [P(u, -1), col.tube || col.blade]);
  } else {
    for (let u = -g.back; u <= g.len; u++) body.push([P(u, 0), u <= g.wood ? col.shaft : col.blade]);
    for (let u = -g.back; u < 0; u++) body.push([P(u, 1), col.shaft]); // the butt is two pixels deep
    if (g.thick) for (let u = 0; u <= g.wood + 3; u++) body.push([P(u, -1), col.blade]);
    if (g.grip) body.push([P(0, 1), col.grip], [P(0, 2), col.grip]);
    if (g.mag === 'below') body.push([P(3, 1), col.blade], [P(3, 2), col.blade], [P(4, 1), col.blade]);
    if (g.mag === 'top') body.push([P(2, -2), col.blade], [P(3, -2), col.blade], [P(3, -3), col.blade]);
    if (g.mag === 'drum') for (const [u, v] of [[2, 1], [3, 1], [2, 2], [3, 2]]) body.push([P(u, v), col.blade]);
    if (g.mag === 'side') body.push([P(3, -1), col.blade], [P(3, -2), col.blade]);
    if (g.scope) for (let u = 0; u <= 4; u++) body.push([P(u, -1), col.blade]);
    if (g.bipod) body.push([P(g.len - 2, 1), col.blade], [P(g.len - 1, 2), col.blade]);
    if (g.nozzle) body.push([P(g.len, -1), col.blade], [P(g.len, 1), col.blade]);
    if (g.bayonet || st.bayonet) for (let u = g.len + 1; u <= g.len + 4; u++) body.push([P(u, 0), u === g.len + 4 ? col.edge : col.blade]);
  }
  for (const [[x, y]] of body) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, x + dx, y + dy, c.outline, true);
  for (const [[x, y], ch] of body) put(c, x, y, ch);
  if (g.support) { const [x, y] = P(g.support, 1); put(c, x, y, c.skin); }
  const tip = g.len + (g.bayonet || st.bayonet ? 4 : 0);
  // Muzzle flash, then smoke drifting up and forward.
  if (st.fire) {
    const [mx, my] = P(g.len + 2, 0);
    const big = st.fire > 1;
    for (const [u, v, ch] of [[0, 0, 'y'], [1, 0, 'y'], [2, 0, 'q'], [0, -1, 'q'], [0, 1, 'q'], ...(big ? [[3, 0, 'q'], [1, -1, 'q'], [1, 1, 'q'], [-1, -1, 'y'], [-1, 1, 'y']] : [])]) {
      const [x, y] = aim(mx, my, deg, u, v); put(c, x, y, ch);
    }
  }
  if (st.smoke) {
    const k = st.smoke; const [mx, my] = P(g.len + 2, 0);
    for (const [dx, dy] of [[k, -k], [k + 1, -k], [k, -k - 1], [k + 2, -k - 1], [k - 1, -k + 1]]) put(c, mx + dx, my + dy, col.smoke || 'w', true);
  }
  // A rocket in flight with a smoke trail; the backblast behind the tube.
  if (st.shot) {
    for (let u = 0; u < 3; u++) { const [x, y] = P(g.len + st.shot + u, 0); put(c, x, y, u === 2 ? col.edge : col.blade); }
    for (let u = 1; u <= 3; u++) { const [x, y] = P(g.len + st.shot - u, u % 2 ? -1 : 0); put(c, x, y, u === 1 ? 'y' : col.smoke || 'w', true); }
  }
  if (st.backblast) for (const [u, v, ch] of [[-g.back - 1, 0, 'y'], [-g.back - 2, 0, 'q'], [-g.back - 2, -1, col.smoke || 'w'], [-g.back - 3, 1, col.smoke || 'w'], [-g.back - 4, 0, col.smoke || 'w'], [-g.back - 3, -2, col.smoke || 'w']]) { const [x, y] = P(u, v); put(c, x, y, ch); }
  // A flamethrower's stream: flickering fire along the aim, widening as it goes.
  if (st.flame) {
    for (let u = 1; u <= st.flame; u++) {
      const spread = Math.floor(u / 5);
      for (let v = -spread; v <= spread; v++) {
        if ((u + v + (st.flicker || 0)) % 3 === 0 && Math.abs(v) === spread && spread) continue;
        const [x, y] = P(g.len + u, v + (u > 6 ? Math.round(Math.sin(u + (st.flicker || 0)) * 0.6) : 0));
        put(c, x, y, Math.abs(v) === spread && spread ? col.flame2 || 'q' : u % 3 === 0 ? 'y' : col.flame || 'y');
      }
    }
  }
  return tip;
}
// A hand grenade: in the hand, or thrown (fly: distance ahead of the hand, lift: height), then the burst.
function grenade(c, hx, hy, st, s, col) {
  const stick = s.gun && s.gun.stick;
  if (st.boom) {
    const x0 = hx + st.boom; const y0 = hy + (st.drop || 0);
    for (const [dx, dy, ch] of [[0, 0, 'y'], [1, 0, 'y'], [-1, 0, 'y'], [0, -1, 'y'], [0, 1, 'q'], [2, -1, 'q'], [-2, -1, 'q'], [1, -2, 'q'], [-1, -2, 'q'], [0, -3, col.smoke || 'w'], [2, -3, col.smoke || 'w'], [-2, -3, col.smoke || 'w'], [3, 0, 'q'], [-3, 0, 'q'], [1, -4, col.smoke || 'w'], [-1, -4, col.smoke || 'w']]) put(c, x0 + dx, y0 + dy, ch);
    return;
  }
  const x = hx + (st.fly || 0); const y = hy - (st.lift || 0) - 1;
  const pts = stick ? [[x, y, col.blade], [x, y + 1, col.shaft], [x, y + 2, col.shaft]] : [[x, y, col.blade], [x + 1, y, col.blade], [x, y + 1, col.blade], [x + 1, y + 1, col.blade]];
  for (const [px, py] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(c, px + dx, py + dy, c.outline, true);
  for (const [px, py, ch] of pts) put(c, px, py, ch);
}
// Swoosh: a faint arc of light pixels along the path the weapon tip just travelled.
function smearArc(c, hx, hy, from, to, r) {
  for (let d = Math.min(from, to); d <= Math.max(from, to); d += 6) {
    const a = (d * Math.PI) / 180;
    put(c, hx + Math.cos(a) * r, hy + Math.sin(a) * r, 'w', true);
    put(c, hx + Math.cos(a) * (r - 1), hy + Math.sin(a) * (r - 1), 'w', true);
  }
}
// Where the weapon hand is in a pose (body space), so the editor can draw a handle on it.
function strikeHand(u, pose) {
  const st = pose.strike; const s = u.strike || {}; const h = s.hand || [16, 12];
  const [bx, by] = pose.body || [0, 0];
  return [h[0] + bx + st.hand[0], h[1] + by + (pose.bob || 0) + st.hand[1]];
}
function drawStrike(c, u, pose) {
  const st = pose.strike; const s = u.strike || {};
  const col = { ...STRIKE_COLOURS, ...(s.colours || {}) };
  const skin = s.skin || c.outline;
  const [hx, hy] = strikeHand(u, pose);
  if (st.smear) smearArc(c, hx, hy, st.smear[0], st.smear[1], 12);
  if (st.lines) for (let k = 0; k < 3; k++) for (let i = 0; i < st.lines; i++) put(c, hx - 4 - i - k * 2, hy - 2 + k * 2, 'w', true);
  c.skin = skin;
  if (st.empty) { /* the weapon has left the hand (a thrown javelin) */ } else if (s.kind === 'spear') spear(c, hx, hy, st.deg, !!s.pennant, col, s.reach || 9);
  else if (s.kind === 'axe') axe(c, hx, hy, st.deg, col, s.reach || 9);
  else if (s.kind === 'mace') mace(c, hx, hy, st.deg, col);
  else if (s.kind === 'hammer') hammer(c, hx, hy, st.deg, col);
  else if (s.kind === 'bow') bow(c, hx, hy, st.deg, st, col);
  else if (s.kind === 'crossbow') crossbow(c, hx, hy, st.deg, st, col);
  else if (s.kind === 'javelin') javelin(c, hx, hy, st.deg, st, col);
  else if (GUNS[s.kind]) gun(c, hx, hy, st.deg, st, s, col);
  else if (s.kind === 'grenade') grenade(c, hx, hy, st, s, col);
  else sword(c, hx, hy, st.deg, col);
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(c, hx + dx - 1, hy + dy - 1, dx + dy === 0 ? c.outline : skin);
  put(c, hx, hy, skin);
  if (st.spark) {
    const a = (st.deg * Math.PI) / 180;
    const tx = hx + Math.cos(a) * 12; const ty = hy + Math.sin(a) * 12;
    for (const [dx, dy, ch] of [[0, 0, 'y'], [2, 0, 'q'], [-2, 0, 'q'], [0, 2, 'q'], [0, -2, 'q'], [1, 1, 'y'], [-1, -1, 'y'], [1, -1, 'y'], [-1, 1, 'y'], [3, 0, 'q']]) put(c, tx + dx, ty + dy, ch);
  }
}

// How far a layer moves in a pose (body space). Row k matters only for the tail wave.
function layerShift(u, name, pose, k = 0, n = 1) {
  const bob = pose.bob || 0; const [bx, by] = pose.body || [0, 0];
  if (name === 'shadow') return [0, 0];
  if (name === 'legs') return [bx, 0];
  if (name === 'tail') return [bx + tailWave(pose.tailPhase || 0)(k, n), bob + by];
  if (name === 'shield') return [bx, bob + by + (pose.shield || 0)];
  if (name === 'weapon') { const [wx, wy] = pose.weapon || [0, 0]; return [bx + wx, bob + by + wy]; }
  return [bx, bob + by];
}

// Stamp every layer of a unit in its draw order. hidden: layer names the editor has switched off.
function composeGrid(p, unitId, pose, hidden) {
  const u = p.units[unitId];
  const g = gridOf(p, unitId);
  const { cw, ch } = frameSize(p, unitId);
  const c = { grid: Array.from({ length: ch }, () => Array(cw).fill('.')), cw, ch, ox: g.ox, oy: g.oy, outline: p.outline || 'K', clipped: 0 };
  // A pose can swap a layer for one of the unit's alternative drawings (pose.alt: { body: 'open' })
  // and hide layers for a frame (pose.hide), so claws can rise, wings open and a body can fall.
  const L = pose.alt && u.alt ? { ...u.layers } : u.layers;
  if (L !== u.layers) for (const [name, key] of Object.entries(pose.alt)) if (u.alt[name] && u.alt[name][key]) L[name] = u.alt[name][key];
  const bob = pose.bob || 0; const [bx, by] = pose.body || [0, 0];
  const off = (name) => (hidden && hidden.includes(name)) || (pose.hide && pose.hide.includes(name));
  for (const name of u.order || ENGINE_ORDER) {
    if (off(name)) continue;
    if (name === 'legs') {
      const lg = L.legs && L.legs[pose.legs || 'stand'];
      if (!lg) continue;
      stamp(c, lg, { dx: bx });
      if (bob && lg.rows.length) stamp(c, { y: lg.y - 1, rows: [lg.rows[0]] }, { dx: bx });
    } else if (name === 'tail') {
      if (L.tail) stamp(c, L.tail, { dx: bx, dy: bob + by, wave: tailWave(pose.tailPhase || 0) });
    } else if (name === 'body') {
      stamp(c, L.body, { dx: bx, dy: bob + by, lid: pose.blink ? u.lid : null, eye: u.eye, earUp: pose.earUp, ear: u.ear });
    } else if (name === 'weapon') {
      if (pose.strike) drawStrike(c, u, pose);
      else { const [dx, dy] = layerShift(u, 'weapon', pose); stamp(c, L.weapon, { dx, dy }); }
    } else {
      const [dx, dy] = layerShift(u, name, pose); stamp(c, L[name], { dx, dy });
    }
  }
  // Effect pixels for this frame (drips, splashes, sparks, a thrown glob), in body space.
  if (pose.fx) for (const [x, y, ch2] of pose.fx) put(c, x, y, ch2);
  return c;
}

// Light from the top left: open space above gives a highlight, an edge to the right falls
// into shadow, open space below darkens a little. Flat letters (ink, steel shine, effects) skip it.
function colourGrid(p, grid, flash) {
  const ch = grid.length; const cw = grid[0].length;
  const pal = p.palette; const flat = p.flat ?? 'KsWwyq'; const keep = p.keep ?? 'swq'; const openSet = p.open ?? 'Ks';
  const outline = p.outline || 'K'; const shade = p.shading !== false;
  const open = (x, y) => y < 0 || x < 0 || x >= cw || y >= ch || grid[y][x] === '.' || openSet.includes(grid[y][x]);
  const out = [];
  for (let y = 0; y < ch; y++) {
    const row = [];
    for (let x = 0; x < cw; x++) {
      const c = grid[y][x];
      if (c === '.') { row.push(null); continue; }
      let col = pal[c] || '#f0f';
      if (shade && !flat.includes(c)) {
        if (open(x, y - 1)) col = LIGHT(col, 0.1);
        else if (open(x + 1, y)) col = LIGHT(col, -0.09);
        else if (open(x, y + 1)) col = LIGHT(col, -0.05);
      }
      if (flash && !keep.includes(c)) col = c === outline ? '#7a2a1a' : '#fff1e8';
      row.push(col);
    }
    out.push(row);
  }
  return out;
}

// The pose recipes for one of a unit's animations (idle, walk, attack, hurt).
function framesOf(p, unitId, anim) {
  const u = p.units[unitId];
  const t = p.timelines[(u.anims && u.anims[anim]) || anim];
  return t ? t.frames : [];
}

// FORGE-ENGINE-END

export { ENGINE_ORDER, STRIKE_COLOURS, gridOf, frameSize, LIGHT, tailWave, layerShift, strikeHand, composeGrid, colourGrid, framesOf };
