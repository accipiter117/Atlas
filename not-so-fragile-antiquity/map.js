// A Not So Fragile Antiquity, the battlefield. A new map each battle, on one of six kinds of ground: fields along a wide
// river, open farmland, deep forest cut by paths, hamlets, a Gallic town or an Italian colony. Pure data and the
// questions the battle asks of it (what is here, how fast can I move, can I see you, where do I cross). Drawing it is
// game.js's job.
window.MAPGEN = (() => {
  const CELL = 20;
  // ground kinds
  const G = { GRASS: 0, CROP: 1, PLOUGH: 2, WOOD: 3, ROAD: 4, WATER: 5, FORD: 6, BRIDGE: 7, YARD: 8, BUILT: 9, PATH: 10, BROOK: 11 };
  // how each kind of ground slows each kind of troops (1 is open grass)
  const MOVE = {
    // grass, crops, plough, wood, road, stream, ford, bridge, yard, built-up block, forest path, brook
    // Formed men flounder among trees, so they keep to the paths; light troops hardly notice them.
    inf: [1, .95, .9, .35, 1.1, .3, .55, 1.1, .8, .4, 1, .6],
    col: [1, .95, .9, .35, 1.35, .3, .55, 1.35, .8, .35, 1.2, .6],
    skirm: [1, .95, .95, .95, 1.1, .3, .6, 1.1, .85, .55, 1.05, .75],
    cav: [1, .9, .7, .4, 1.35, .35, .6, 1.35, .6, .2, 1.15, .65],
    art: [1, .85, .6, .3, 1.35, .15, .45, 1.35, .6, .1, .9, .4],
  };

  function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // what this game calls the places that help whoever holds them, and which sprite stands for the lookout
  const THEME = { lookout: 'the watchtower', tower: 'watchtower', spring: 'the spring', lookout2: 'the old watchtower', camp: 'the allied camp', shrine: 'the shrine', grove: 'the sacred grove' };
  // The kinds of ground. farms and woods are for the small field; the big one has about three times as many.
  // hw: half the width of the main water. deep: it can only be crossed at a bridge or a ford.
  const KINDS = {
    river:    { hw: 36, deep: true, farms: 2, woods: 5, small: true, brooks: 2 },
    country:  { hw: 12, farms: 2, woods: 6, small: true, brooks: 1 },
    forest:   { hw: 11, farms: 0, woods: 0, brooks: 0 },
    villages: { hw: 12, farms: 1, woods: 5, small: true, brooks: 0 },
    gaultown: { hw: 14, farms: 1, woods: 3, small: true, brooks: 0 },
    colony:   { hw: 14, farms: 1, woods: 2, small: true, brooks: 0 },
  };

  // opts: ground, one of KINDS; distances scale with the field's width
  function generate(W, H, seed, opts = {}) {
    const SC = W / 3200, S = Math.max(.7, SC), big = SC > .8;
    const rnd = mulberry(seed), R = (a, b) => a + rnd() * (b - a), pick = arr => arr[Math.floor(rnd() * arr.length)], take = arr => arr.splice(Math.floor(rnd() * arr.length), 1)[0];
    const clampV = (v, a, b) => Math.max(a, Math.min(b, v));
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    const ground = new Uint8Array(cols * rows), elev = new Float32Array(cols * rows), hedgeCell = new Uint8Array(cols * rows), bIdx = new Int16Array(cols * rows).fill(-1);
    const idx = (c, r) => r * cols + c, cellOf = (x, y) => [Math.max(0, Math.min(cols - 1, Math.floor(x / CELL))), Math.max(0, Math.min(rows - 1, Math.floor(y / CELL)))];
    const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
    const kind = KINDS[opts.ground] ? opts.ground : 'country', K = KINDS[kind], urban = kind === 'gaultown' || kind === 'colony', forest = kind === 'forest';
    const map = { W, H, CELL, cols, rows, ground, elev, hedgeCell, G, seed, hedges: [], buildings: [], objectives: [], crossings: [], roads: [], trails: [], stream: [], brooks: [], trees: [], fields: [], squares: [], paved: [], groves: [], towns: [], cleared: [], scenery: [], kind, deep: !!K.deep, riverW: K.hw };

    // ---- the main water, west to east. Beside a town it runs along one side; the wide river wanders more ----
    const sy = H * (urban ? .37 : R(.45, .55)), sAmp = urban ? R(14, 24) : K.deep ? R(60, 100) : R(50, 120), sPh = R(0, 6), tilt = K.deep ? R(-90, 90) : 0;
    for (let x = -20; x <= W + 20; x += 20) map.stream.push({ x, y: sy + tilt * (x / W - .5) * 2 + Math.sin(x / (K.deep ? 520 : 420) + sPh) * sAmp + Math.sin(x / 150 + sPh * 2) * (K.deep ? 10 : 18) });
    const streamY = x => { const i = Math.max(0, Math.min(map.stream.length - 2, Math.floor((x + 20) / 20))), a = map.stream[i], b = map.stream[i + 1]; return a.y + (b.y - a.y) * ((x - a.x) / 20); };
    map.streamY = streamY;

    // ---- elevation: each army's ridge, and a few hills between, falling away to the water ----
    const ridges = [
      { y: H * .76, amp: 24, sig: 130, wob: R(0, 6), side: 'ro' },
      { y: H * .22, amp: 16, sig: 120, wob: R(0, 6), side: 'ga' },
    ];
    const hills = []; for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) hills.push({ x: R(W * .1, W * .9), y: R(H * .33, H * .66), r: R(140, 300), amp: R(7, 16) });
    map.ridgeY = x => ridges[0].y + Math.sin(x / 700 + ridges[0].wob) * 50;
    map.gaRidgeY = x => ridges[1].y + Math.sin(x / 700 + ridges[1].wob) * 50;
    const height = (x, y) => {
      let h = 0;
      for (const rg of ridges) { const cy = rg.y + Math.sin(x / 700 + rg.wob) * 50; h += rg.amp * Math.exp(-((y - cy) ** 2) / (2 * rg.sig ** 2)); }
      for (const hl of hills) h += hl.amp * Math.exp(-((x - hl.x) ** 2 + (y - hl.y) ** 2) / (2 * (hl.r * .6) ** 2));
      return h * clampV((Math.abs(y - streamY(x)) - K.hw) / 110, .15, 1);
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) elev[idx(c, r)] = height((c + .5) * CELL, (r + .5) * CELL);

    // ---- fields on a jittered grid: small and square, as they were ploughed then, with fences and hedges along many edges ----
    const xs = [0], ys = [0], fw = K.small ? [200, 300] : [320, 460], fh = K.small ? [170, 250] : [280, 400];
    for (let x = R(...fw); x < W - fw[0] * .7; x += R(...fw)) xs.push(x); xs.push(W);
    for (let y = R(...fh); y < H - fh[0] * .7; y += R(...fh)) ys.push(y); ys.push(H);
    const crops = forest ? [G.GRASS, G.GRASS, G.GRASS, G.CROP] : [G.GRASS, G.CROP, G.CROP, G.CROP, G.PLOUGH, G.PLOUGH, G.GRASS];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const k = pick(crops), f = { x0: xs[i], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1], kind: k, slant: rnd() < .5, stooks: k === G.CROP && rnd() < .35 };
      map.fields.push(f);
      for (let r = Math.floor(f.y0 / CELL); r < Math.ceil(f.y1 / CELL) && r < rows; r++) for (let c = Math.floor(f.x0 / CELL); c < Math.ceil(f.x1 / CELL) && c < cols; c++) ground[idx(c, r)] = k;
    }
    // wall: false is a hedge or a fence, 'bank' a farm's bank and palisade, 'rampart' and 'stone' the defences of a town
    const putHedge = h => { map.hedges.push(h); const { x0, y0, x1, y1, wall } = h, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL / 2));
      for (let k = 0; k <= n; k++) { const [c, r] = cellOf(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); hedgeCell[idx(c, r)] = wall === 'rampart' || wall === 'stone' ? 3 : wall ? 2 : 1; } };
    const addHedge = (x0, y0, x1, y1, wall = false) => putHedge({ x0, y0, x1, y1, wall });
    const keepHedges = f => { const kp = map.hedges.filter(f); map.hedges = []; hedgeCell.fill(0); kp.forEach(putHedge); };
    // hedges come in runs with gaps (gateways), away from the deployment bands
    const hedgeRun = (x0, y0, x1, y1) => {
      const L = Math.hypot(x1 - x0, y1 - y0); let t = R(0, 40);
      while (t < L - 30) { const len = R(70, 180), t1 = Math.min(L - 20, t + len);
        if (rnd() < .75) addHedge(x0 + (x1 - x0) * t / L, y0 + (y1 - y0) * t / L, x0 + (x1 - x0) * t1 / L, y0 + (y1 - y0) * t1 / L);
        t = t1 + R(50, 100); }
    };
    const hp = forest ? .12 : .34;
    for (let i = 1; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (rnd() < hp && ys[j] > H * .14 && ys[j + 1] < H * .9) hedgeRun(xs[i], ys[j] + 15, xs[i], ys[j + 1] - 15);
    for (let j = 1; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) if (rnd() < hp && ys[j] > H * .14 && ys[j] < H * .9) hedgeRun(xs[i] + 15, ys[j], xs[i + 1] - 15, ys[j]);

    // ---- water on the ground: brooks run in from the sides to join it, then the main stream over them ----
    const nearLine = (pts, w, set) => { for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8);
      for (let q = 0; q <= n; q++) { const x = a.x + (b.x - a.x) * q / n, y = a.y + (b.y - a.y) * q / n;
        for (let r = Math.floor((y - w) / CELL); r <= Math.floor((y + w) / CELL); r++) for (let c = Math.floor((x - w) / CELL); c <= Math.floor((x + w) / CELL); c++) if (inside(c, r) && Math.hypot((c + .5) * CELL - x, (r + .5) * CELL - y) <= w) set(idx(c, r), x, y); } } };
    for (let k = 0; k < K.brooks * (big ? 2 : 1); k++) { const west = k % 2 === 0, up = rnd() < .5, x0 = west ? -10 : W + 10, y0 = H * (up ? R(.31, .37) : R(.62, .68)), x1 = W * (west ? R(.22, .42) : R(.58, .78)), y1 = streamY(x1), ph = R(0, 6), pts = [];
      if (Math.abs(y0 - streamY(clampV(x0, 0, W))) < 120) continue;
      for (let t = 0; t <= 1.001; t += .04) pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t * t + Math.sin(t * 9 + ph) * 26 * (1 - t) });
      map.brooks.push(pts); nearLine(pts, 12, i => { ground[i] = G.BROOK; }); }
    for (let c = 0; c < cols; c++) { const x = (c + .5) * CELL, y = streamY(x); for (let r = Math.floor((y - K.hw) / CELL); r <= Math.floor((y + K.hw) / CELL); r++) if (r >= 0 && r < rows) ground[idx(c, r)] = G.WATER; }
    // no hedge crosses the water
    keepHedges(h => { const my = (h.y0 + h.y1) / 2, mx = (h.x0 + h.x1) / 2; return Math.abs(my - streamY(mx)) > K.hw + 24 && !(Math.min(h.y0, h.y1) < streamY(mx) && Math.max(h.y0, h.y1) > streamY(mx)); });

    // ---- where a town would stand: on the south side of its stream, square across the main road ----
    const T = urban ? { x: W * R(.44, .56), y: H * .56, rx: kind === 'colony' ? (big ? 470 : 285) : (big ? 480 : 300), ry: kind === 'colony' ? (big ? 285 : 160) : (big ? 280 : 165) } : null;
    const inTown = (x, y, d = 0) => !!T && Math.abs(x - T.x) < T.rx + d && Math.abs(y - T.y) < T.ry + d;

    // ---- roads: north to south, and one behind each ridge; a bridge where they meet the water ----
    const roadLine = (pts) => { map.roads.push(pts);
      for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2));
        for (let q = 0; q <= n; q++) { const x = a.x + (b.x - a.x) * q / n, y = a.y + (b.y - a.y) * q / n, [c, r] = cellOf(x, y);
          const g = ground[idx(c, r)]; ground[idx(c, r)] = g === G.WATER || g === G.BRIDGE ? G.BRIDGE : G.ROAD; } } };
    // a ford: a stretch of shallows wide enough for a line three or four files across
    const ford = (fx, w = K.deep ? 46 : 34) => { const fy = streamY(fx); map.crossings.push({ x: fx, y: fy, kind: 'ford', w });
      for (let c = Math.floor((fx - w) / CELL); c <= Math.floor((fx + w) / CELL); c++) for (let r = Math.floor((fy - K.hw - 24) / CELL); r <= Math.floor((fy + K.hw + 24) / CELL); r++) if (inside(c, r) && (ground[idx(c, r)] === G.WATER || ground[idx(c, r)] === G.BRIDGE)) ground[idx(c, r)] = G.FORD; };
    const roadXs = urban ? [T.x, T.x < W / 2 ? W * R(.8, .88) : W * R(.12, .2)] : forest ? [W * R(.4, .6)] : [W * R(.26, .38), W * R(.62, .74)];
    roadXs.forEach((rx, k) => {
      const pts = [], ph = R(0, 6), at = y => { const wob = Math.sin(y / 500 + ph) * 90; return rx + (urban && !k ? wob * clampV((Math.abs(y - T.y) - T.ry - 20) / 160, 0, 1) : wob); };
      for (let y = -20; y <= H + 20; y += 20) pts.push({ x: at(y), y });
      roadLine(pts);
      let bx = at(sy); for (let q = 0; q < 6; q++) bx = at(streamY(bx));
      // on the wide river only one of the roads has a bridge: the other goes down to a ford
      if (K.deep && k === 1) ford(bx, 50); else { map.crossings.push({ x: bx, y: streamY(bx), kind: 'bridge' });
        // the bridge stands square to the bank whatever the road does, two carts wide
        for (let c = Math.floor((bx - 15) / CELL); c <= Math.floor((bx + 15) / CELL); c++) for (let r = Math.floor((streamY(bx) - K.hw - 30) / CELL); r <= Math.floor((streamY(bx) + K.hw + 30) / CELL); r++) if (inside(c, r) && ground[idx(c, r)] === G.WATER) ground[idx(c, r)] = G.BRIDGE; }
    });
    for (const ly of [map.ridgeY(W / 2) + 150, H * .22 - 140]) { const pts = [], ph = R(0, 6); for (let x = -20; x <= W + 20; x += 40) pts.push({ x, y: ly + Math.sin(x / 600 + ph) * 40 }); roadLine(pts); }
    const roadXAt = (i, y) => { let best = map.roads[i][0]; for (const p of map.roads[i]) if (Math.abs(p.y - y) < Math.abs(best.y - y)) best = p; return best.x; };
    // more fords, well away from the other crossings
    if (!forest) for (let tries = 0, made = 0; tries < 60 && made < (big ? 3 : urban ? 1 : 2); tries++) { const fx = R(W * .07, W * .93); if (map.crossings.some(c => Math.abs(c.x - fx) < (big ? 420 : 300))) continue; ford(fx); made++; }

    // ---- places worth holding ----
    const wetNear = (x, y, d) => Math.abs(y - streamY(x)) < d + K.hw;
    const clear = (x, y, d) => !wetNear(x, y, d) && !inTown(x, y, 130) && !map.buildings.some(b => Math.hypot(b.x - x, b.y - y) < Math.max(260, 380 * SC));
    // fence: 'bank' for a farm's bank and palisade, 'wattle' for a yard in a village, null for none.
    // tough: how much shot the walls take before they fall
    const addBuilding = (x, y, w, h, name, spots, fence, o = {}) => {
      const b = { x, y, w, h, name, houses: spots.length, spots, walled: !!fence, holder: null, r: Math.max(w, h) / 2 + 18, tough: o.tough || 1, built: !!o.built, tiled: !!o.tiled };
      const bi = map.buildings.length; map.buildings.push(b);
      // a built block takes only the cells whose middle lies inside it, and never a street, so the streets stay open
      for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x + w / 2) / CELL); c++) {
        if (!inside(c, r)) continue; const g = ground[idx(c, r)]; if (g === G.WATER || g === G.FORD) continue;
        if (o.built && (g === G.ROAD || g === G.BRIDGE || Math.abs((c + .5) * CELL - x) > w / 2 || Math.abs((r + .5) * CELL - y) > h / 2)) continue;
        ground[idx(c, r)] = o.built ? G.BUILT : G.YARD; bIdx[idx(c, r)] = bi; }
      if (fence) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, wl = fence === 'bank' ? 'bank' : false;
        addHedge(x0, y0, x1, y0, wl); addHedge(x0, y1, x0 + w * .38, y1, wl); addHedge(x0 + w * .62, y1, x1, y1, wl); addHedge(x0, y0, x0, y1, wl); addHedge(x1, y0, x1, y1, wl); }
      return b;
    };
    const place = (x, y, name, value, r, buildings, gives = null) => map.objectives.push({ x, y, name, value, r, buildings, gives, holder: null });
    // what share of a rectangle's cells are road or water or already built on
    const blocked = (x, y, w, h) => { let n = 0, k = 0;
      for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x + w / 2) / CELL); c++) {
        n++; if (!inside(c, r)) { k++; continue; } const g = ground[idx(c, r)]; if ([G.ROAD, G.BRIDGE, G.WATER, G.FORD, G.YARD, G.BUILT].includes(g)) k++; }
      return k / Math.max(1, n); };
    // clear a rectangle of field hedges and crops, leaving gardens and grass
    const clearArea = (x0, y0, x1, y1, crop = true) => { if (crop) map.cleared.push({ x0, y0, x1, y1 });
      keepHedges(h => Math.max(h.x0, h.x1) < x0 || Math.min(h.x0, h.x1) > x1 || Math.max(h.y0, h.y1) < y0 || Math.min(h.y0, h.y1) > y1);
      for (let r = Math.max(0, Math.floor(y0 / CELL)); r <= Math.min(rows - 1, Math.floor(y1 / CELL)); r++) for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.min(cols - 1, Math.floor(x1 / CELL)); c++) {
        const g = ground[idx(c, r)]; if (crop && (g === G.CROP || g === G.PLOUGH)) ground[idx(c, r)] = G.GRASS; }
    };
    // A Gallic household: a round house or a long hall, a lesser house, and a granary on posts, loosely round a yard
    const homestead = (x, y, w, h, hall) => { const f = rnd() < .5 ? 1 : -1, j = () => R(-4, 4), out = [];
      if (hall) out.push({ spr: 'hall', x: x - f * w * .14 + j(), y: y - h * .1, dir: f > 0 ? 0 : 4 }); else out.push({ spr: 'house', x: x - f * w * .22 + j(), y: y - h * .1 + j(), dir: pick([1, 2, 3]) });
      if (w > 88) out.push({ spr: 'house', x: x + f * w * .27 + j(), y: y + h * (hall ? .2 : .1) + j(), dir: pick([1, 2, 3]) });
      if (w * h > 7600 || hall) out.push({ spr: 'granary', x: x - f * w * .3 + j(), y: y + h * .32, dir: pick([1, 2, 3]) });
      if (w > 150) out.push({ spr: 'granary', x: x + f * w * .33 + j(), y: y - h * .26, dir: 2 });
      return out; };
    const village = (vx, vy, name, nB, value = 2) => {
      // no plan to it: fenced yards either side of a lane, where the road goes by
      clearArea(vx - 250 * S, vy - 150 * S, vx + 250 * S, vy + 150 * S, false);
      const lane = []; for (let x = vx - 230 * S; x <= vx + 230 * S; x += 40) lane.push({ x, y: vy + Math.sin(x / 80) * 9 }); roadLine(lane);
      const bs = [], cand = [[-1, -1], [1, 1], [1, -1], [-1, 1], [-2, -1], [2, 1], [-2, 1], [2, -1]];
      for (const [i, j] of cand) { if (bs.length >= nB) break;
        const w = R(96, 126) * Math.max(.85, S), h = R(80, 100) * Math.max(.85, S), x = vx + i * (w / 2 + 24) + (Math.abs(i) > 1 ? i * 26 : 0) + R(-8, 8), y = vy + j * (h / 2 + 20) + R(-10, 10);
        if (blocked(x, y, w, h) > .08 || wetNear(x, y, h / 2 + 18)) continue;
        bs.push(addBuilding(x, y, w, h, `${name} (${j < 0 ? 'north' : 'south'} ${i < 0 ? 'west' : 'east'}${Math.abs(i) > 1 ? ' end' : ''})`, homestead(x, y, w, h, !bs.length), 'wattle', { built: true })); }
      if (bs.length) place(vx, vy, name, value, 180 * S, bs);
      return bs.length;
    };
    const villageNames = ['Acerrae', 'Clastidium', 'Victumulae', 'Comum', 'Laumellum'];
    let vX = -1e4;
    if (kind === 'gaultown') {
      // ---- a Gallic town: a bank faced with timber, two gates on the road and one each side, and inside no streets to
      // speak of, only lanes left between fenced family yards. The open ground in the middle is for the assembly,
      // with the chief's hall beside it.
      map.towns.push({ x0: T.x - T.rx, y0: T.y - T.ry, x1: T.x + T.rx, y1: T.y + T.ry, round: true, name: pick(['Mediolanum', 'Felsina', 'Brixia']) });
      clearArea(T.x - T.rx - 50, T.y - T.ry - 40, T.x + T.rx + 50, T.y + T.ry + 40);
      const lane = [], lph = R(0, 6); for (let x = T.x - T.rx - 90; x <= T.x + T.rx + 90; x += 20) lane.push({ x, y: T.y + Math.sin(x / 95 + lph) * 14 * clampV((T.rx - Math.abs(x - T.x)) / 90, 0, 1) }); roadLine(lane);
      const N = big ? 48 : 34, pt = a => ({ x: T.x + Math.cos(a) * T.rx * (1 + .03 * Math.sin(a * 3 + lph)), y: T.y + Math.sin(a) * T.ry * (1 + .04 * Math.sin(a * 2 + lph)) });
      for (let k = 0; k < N; k++) { const a = pt(k / N * Math.PI * 2), b = pt((k + 1) / N * Math.PI * 2), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (Math.abs(mx - T.x) < 42 || Math.abs(my - T.y) < 36) continue; addHedge(a.x, a.y, b.x, b.y, 'rampart'); }
      const oval = (x, y, m) => ((x - T.x) / (T.rx - m)) ** 2 + ((y - T.y) / (T.ry - m)) ** 2 < 1;
      map.squares.push({ x: T.x + 6, y: T.y, w: 92 * S + 20, h: 84, earth: true });
      const hall = addBuilding(T.x + 100 * Math.max(.9, S), T.y - 46, 118, 72, 'the chief\'s hall', [{ spr: 'hall', x: T.x + 100 * Math.max(.9, S), y: T.y - 48, dir: 4 }, { spr: 'granary', x: T.x + 100 * Math.max(.9, S) + 40, y: T.y - 22, dir: 2 }], null, { built: true, tough: 1.5 });
      place(T.x + 20, T.y - 10, 'the assembly ground', 2, 120 * Math.max(.85, S), [hall]);
      const q = {}, qn = { nw: 'the smiths\' quarter', ne: 'the upper yards', sw: 'the weavers\' quarter', se: 'the cattle yards' };
      for (let t = 0, made = 0; t < 4000 && made < (big ? 30 : 14); t++) { const tight = t > 1200, w = R(66, tight ? 84 : 112), h = R(54, tight ? 62 : 76), x = T.x + R(-1, 1) * T.rx, y = T.y + R(-1, 1) * T.ry;
        if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => oval(x + a * w / 2, y + b * h / 2, 9))) continue;
        if (Math.abs(x - T.x) < w / 2 + 50 && Math.abs(y - T.y) < h / 2 + 46) continue; // the assembly ground stays open
        if (blocked(x, y, w - 4, h - 4) > 0 || map.buildings.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 13 && Math.abs(b.y - y) < (b.h + h) / 2 + 12)) continue;
        const k = (y < T.y ? 'n' : 's') + (x < T.x ? 'w' : 'e'); (q[k] ??= []).push(addBuilding(x, y, w, h, `yards in ${qn[k]}`, homestead(x, y, w, h, rnd() < .15 && w > 105), 'wattle', { built: true })); made++; }
      // and single houses with no yard of their own, fitted in wherever there was room
      for (let t = 0, made = 0; t < 3000 && made < (big ? 26 : 13); t++) { const w = 50, h = 42, x = T.x + R(-1, 1) * T.rx, y = T.y + R(-1, 1) * T.ry;
        if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => oval(x + a * w / 2, y + b * h / 2, 10)) || (Math.abs(x - T.x) < w / 2 + 48 && Math.abs(y - T.y) < h / 2 + 40)) continue;
        if (blocked(x, y, w - 8, h - 8) > 0 || map.buildings.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 8 && Math.abs(b.y - y) < (b.h + h) / 2 + 8)) continue;
        const k = (y < T.y ? 'n' : 's') + (x < T.x ? 'w' : 'e'); (q[k] ??= []).push(addBuilding(x, y, w, h, `a house in ${qn[k]}`, [{ spr: rnd() < .82 ? 'house' : 'granary', x, y: y + 6, dir: pick([1, 2, 3]) }], null, { built: true })); made++; }
      for (const [k, bs] of Object.entries(q)) { const ox = bs.reduce((a, b) => a + b.x, 0) / bs.length, oy = bs.reduce((a, b) => a + b.y, 0) / bs.length; place(ox, oy, qn[k], 1, Math.max(...bs.map(b => Math.hypot(b.x - ox, b.y - oy))) + 80, bs); }
      vX = T.x;
    } else if (kind === 'colony') {
      // ---- an Italian colony: laid out with a line and rods. Stone walls, a gate in the middle of each side, straight paved
      // streets, tiled houses shoulder to shoulder, and a forum at the crossing with its temple.
      map.towns.push({ x0: T.x - T.rx, y0: T.y - T.ry, x1: T.x + T.rx, y1: T.y + T.ry, name: pick(['Cosa', 'Ariminum', 'Sena Gallica']) });
      clearArea(T.x - T.rx - 40, T.y - T.ry - 30, T.x + T.rx + 40, T.y + T.ry + 30);
      const nx = big ? 6 : 4, ny = big ? 5 : 3, m = 24, bw = (T.rx * 2 - m * 2) / nx, bh = (T.ry * 2 - m * 2) / ny, X = i => T.x - T.rx + m + i * bw, Y = j => T.y - T.ry + m + j * bh, mid = (ny - 1) / 2;
      const street = (x0, y0, x1, y1) => { const pts = [], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 20); for (let k = 0; k <= n; k++) pts.push({ x: x0 + (x1 - x0) * k / n, y: y0 + (y1 - y0) * k / n }); roadLine(pts); map.paved.push({ x0: Math.min(x0, x1) - 9, y0: Math.min(y0, y1) - 9, x1: Math.max(x0, x1) + 9, y1: Math.max(y0, y1) + 9 }); };
      for (let i = 0; i <= nx; i++) street(X(i), Y(0), X(i), Y(ny));
      for (let j = 0; j <= ny; j++) street(X(0), Y(j), X(nx), Y(j));
      const gy = T.y + bh / 2; street(T.x, T.y - T.ry - 20, T.x, T.y + T.ry + 20);
      for (const s2 of [-1, 1]) roadLine([{ x: T.x + s2 * (T.rx - m), y: gy }, { x: T.x + s2 * (T.rx + 80), y: gy + R(-10, 10) }]);
      const [x0, x1, y0, y1] = [T.x - T.rx, T.x + T.rx, T.y - T.ry, T.y + T.ry], gate = 34;
      for (const y of [y0, y1]) { addHedge(x0, y, T.x - gate, y, 'stone'); addHedge(T.x + gate, y, x1, y, 'stone'); }
      for (const x of [x0, x1]) { addHedge(x, y0, x, gy - gate, 'stone'); addHedge(x, gy + gate, x, y1, 'stone'); }
      const q = {};
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const w = bw - 24, h = bh - 22, x = X(i) + bw / 2, y = Y(j) + bh / 2;
        if (j === mid && (i === nx / 2 - 1 || i === nx / 2)) { // the forum: open paving either side of the main street, the temple looking across it
          if (i === nx / 2) { map.squares.push({ x: T.x, y, w: bw * 2 - 18, h: bh - 14 });
            for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((T.x - bw + 12) / CELL); c <= Math.floor((T.x + bw * .5) / CELL); c++) if (inside(c, r)) ground[idx(c, r)] = G.ROAD;
            const tx = X(i + 1) - 40, tm = addBuilding(tx, y, 66, h, 'the temple', [{ spr: 'temple', x: tx - 2, y: y + 8, dir: 4 }], null, { built: true, tough: 1.8, tiled: true });
            place(T.x, y, 'the forum', 2, bw * .85, [tm]); }
          continue; }
        const sp = [], n = Math.max(2, Math.floor((w + 4) / 37)), st = w / n; // one row fronts each street, with yards and gardens between
        for (let k = 0; k < n; k++) { const hx = x - w / 2 + st * (k + .5); if (rnd() < .93) sp.push({ spr: 'domus', x: hx, y: y - h / 2 + 15, dir: 6 }); if (rnd() < .93) sp.push({ spr: 'domus', x: hx, y: y + h / 2 - 9, dir: 2 }); }
        const k = (j <= mid - 1 || (j === mid && rnd() < .5) ? 'north' : 'south') + (i < nx / 2 ? ' west' : ' east');
        (q[k] ??= []).push(addBuilding(x, y, w, h, `houses in the ${k} quarter`, sp, null, { built: true, tiled: true, tough: 1.3 })); }
      for (const [k, bs] of Object.entries(q)) { const ox = bs.reduce((a, b) => a + b.x, 0) / bs.length, oy = bs.reduce((a, b) => a + b.y, 0) / bs.length; place(ox, oy, `the ${k} quarter`, 1, Math.max(...bs.map(b => Math.hypot(b.x - ox, b.y - oy))) + 80, bs); }
      vX = T.x;
    } else if (kind === 'villages') {
      const ys3 = big ? [H * R(.34, .4), H * R(.47, .53), H * R(.6, .66)] : [H * R(.36, .42), H * R(.58, .64)];
      const placedV = [], tooNear = (ri, y) => wetNear(roadXAt(ri, y), y, 130) || placedV.some(v => Math.hypot(roadXAt(ri, y) - v.x, y - v.y) < 420 * S);
      ys3.forEach((vy, k) => { const ri = k % 2; let y = vy; for (let t = 0; t < 30 && tooNear(ri, y); t++) y = H * R(.33, .67); if (tooNear(ri, y)) return; placedV.push({ x: roadXAt(ri, y), y }); village(roadXAt(ri, y), y, take(villageNames), big ? 5 : 4); });
      vX = map.objectives.length ? map.objectives[0].x : -1e4;
    } else if (forest) {
      // ---- clearings in the forest, each worth holding: the sacred grove in the middle, a woodcutters' yard to one side and
      // the charcoal burners' to the other
      const spot = (x0, x1, y0, y1, d) => { let b = null; for (let k = 0; k < 60; k++) { const q = { x: W * R(x0, x1), y: H * R(y0, y1) }; if (!wetNear(q.x, q.y, d) && !map.groves.concat(map.buildings).some(o => Math.hypot(o.x - q.x, o.y - q.y) < 260) && Math.abs(q.x - roadXAt(0, q.y)) > 90) { b = q; break; } } return b; };
      const g = spot(.36, .64, .42, .6, 105); if (g) { map.groves.push({ ...g, r: 96, sacred: true }); place(g.x, g.y, THEME.grove, 2, 110, []); }
      const yards = [['the woodcutters\' yard', .1, .28], ['the charcoal burners\' yard', .72, .9], ...(big ? [['the hunters\' lodge', .3, .42], ['the swineherds\' yard', .6, .7]] : [])];
      for (const [name, a, b] of yards) { const q = spot(a, b, .36, .64, 90); if (!q) continue; map.groves.push({ ...q, r: 92 }); clearArea(q.x - 80, q.y - 70, q.x + 80, q.y + 70);
        const bd = addBuilding(q.x, q.y, 112, 88, name, homestead(q.x, q.y, 112, 88, false), 'wattle'); place(q.x, q.y, name, 1, 115, [bd]); }
    } else {
      // ---- fields, farms and one hamlet on a road ----
      const ri = rnd() < .5 ? 0 : 1; let vy = H * R(.36, .64); for (let k = 0; k < 40 && wetNear(roadXAt(ri, vy), vy, 120); k++) vy = H * R(.34, .66);
      vX = roadXAt(ri, vy); village(vX, vy, take(villageNames), big ? 4 : 3, kind === 'river' ? 1 : 2);
    }
    // on the wide river the crossings themselves are what the battle is for
    if (K.deep) { const br = map.crossings.find(c => c.kind === 'bridge'), fd = map.crossings.find(c => c.kind === 'ford'); if (br) place(br.x, br.y, 'the bridge', 2, 105, []); if (fd) place(fd.x, fd.y, 'the ford', 2, 105, []); }
    // a chief's farm, out on one flank of the open grounds
    let chx = W * .15, chy = H * .5;
    if (!forest && !urban) for (let k = 0; k < 80; k++) { const wide = k > 40 ? .1 : 0, x = rnd() < .5 ? R(W * .08, W * (.2 + wide)) : R(W * (.8 - wide), W * .92), y = R(H * .36, H * .64); if (!clear(x, y, 100) || blocked(x, y, 180, 130) > .05) continue;
      chx = x; chy = y; clearArea(x - 100, y - 75, x + 100, y + 75, false); place(x, y, 'the chieftain\'s farm', 1, 150, [addBuilding(x, y, 176, 124, 'the chieftain\'s farm', homestead(x, y, 176, 124, true), 'bank', { tough: 1.5 })]); break; }
    const farmNames = ['the smith\'s farmstead', 'the ford farmstead', 'the hill farmstead', 'the oak farmstead', 'the cattle farmstead', 'the old farmstead', 'the orchard farmstead'];
    for (let tries = 0, farms = 0; tries < 120 && farms < K.farms * (big ? 2 : 1); tries++) {
      const x = R(W * .1, W * .9), y = R(H * .3, H * .69);
      if (!clear(x, y, 80) || Math.abs(x - vX) < 330 * S || blocked(x, y, 130, 104) > .05) continue;
      const name = take(farmNames); clearArea(x - 72, y - 60, x + 72, y + 60, false); place(x, y, name, 1, 135, [addBuilding(x, y, 126, 102, name, homestead(x, y, 126, 102, false), 'bank', { tough: 1.2 })]); farms++;
    }

    // ---- places that do something for whoever holds them, besides the points ----
    // lookout: sees into woods; spring: men there get their breath and their nerve back; camp: more men for the reserve;
    // shrine: the whole army recovers its nerve faster. game.js holds the numbers (GIVES).
    // a free spot of ground, dry and open, clear of roads, houses and other places. score picks the best of a few dozen
    const freeSpot = (half, gap, score = () => rnd(), y0 = .33, y1 = .67) => { let best = null, bs = -1e9;
      for (let k = 0; k < 90; k++) { const x = W * R(.07, .93), y = H * R(y0, y1);
        if (wetNear(x, y, half + 14) || [-1, 0, 1].some(i => [-1, 0, 1].some(j => ground[idx(...cellOf(x + i * half, y + j * half))] === G.BROOK)) || inTown(x, y, 90) || blocked(x, y, half * 2 + 20, half * 2 + 20) > 0 || map.objectives.some(o => Math.hypot(o.x - x, o.y - y) < gap + o.r * .5) || map.scenery.some(q => q.big && Math.hypot(q.x - x, q.y - y) < gap * .6)) continue;
        const v = score(x, y); if (v > bs) { bs = v; best = { x, y }; } }
      return best; };
    const scn = (k, x, y, o = {}) => map.scenery.push({ k, x, y, ...o });
    const give = { lookout: (name = THEME.lookout) => { const q = freeSpot(34, 250 * S, (x, y) => height(x, y) + rnd() * 6); if (!q) return false;
        clearArea(q.x - 45, q.y - 45, q.x + 45, q.y + 45, false); map.groves.push({ ...q, r: 74, plain: true });
        place(q.x, q.y, name, 1, 115, [addBuilding(q.x, q.y, 48, 44, name, [{ spr: THEME.tower, x: q.x, y: q.y + 12, dir: pick([1, 2, 3]) }], null, { tough: .8 })], 'lookout'); return true; },
      spring: () => { const q = freeSpot(40, 250 * S, (x, y) => rnd() * 5 - Math.abs(y / H - .5) * 20); if (!q) return false;
        clearArea(q.x - 50, q.y - 45, q.x + 50, q.y + 45, false); map.groves.push({ ...q, r: 78, plain: true }); scn('spring', q.x, q.y, { big: true }); place(q.x, q.y, THEME.spring, 1, 110, [], 'spring'); return true; },
      camp: () => { const q = freeSpot(56, 260 * S, (x, y) => rnd() * 5 - Math.abs(y / H - .5) * 30); if (!q) return false;
        clearArea(q.x - 70, q.y - 60, q.x + 70, q.y + 60); map.groves.push({ ...q, r: 96, plain: true });
        for (const [a, b] of [[-46, -26], [-6, -38], [38, -24], [-44, 24], [42, 26]]) scn('tent', q.x + a + R(-5, 5), q.y + b + R(-4, 4), { v: rnd() }); scn('campfire', q.x, q.y + 4, { big: true }); scn('cart', q.x + 4, q.y + 40, { v: rnd() }); scn('barrels', q.x - 18, q.y + 22);
        place(q.x, q.y, THEME.camp, 1, 125, [], 'camp'); return true; },
      shrine: () => { const q = freeSpot(34, 250 * S, (x, y) => rnd() * 5 - Math.abs(y / H - .5) * 14); if (!q) return false;
        clearArea(q.x - 45, q.y - 40, q.x + 45, q.y + 40, false); map.groves.push({ ...q, r: 74, plain: true }); scn('shrine', q.x, q.y, { big: true }); place(q.x, q.y, THEME.shrine, 1, 105, [], 'shrine'); return true; } };
    // the camp is always there; two of the others on a small field, all three (and a second lookout) on a big one
    give.camp(); { const rest = ['lookout', 'spring', 'shrine']; if (!big) take(rest); for (const k of rest) if (!(k === 'shrine' && forest && map.groves.some(g => g.sacred))) give[k](); if (big) give.lookout(THEME.lookout2); }
    for (const o of map.objectives) if (o.name === THEME.grove) o.gives = 'shrine';

    // ---- old works and wreckage worth standing behind: a banked enclosure open to one side, broken walls, fallen trees ----
    for (let k = 0; k < (big ? 3 : 1); k++) { const q = freeSpot(60, 200 * S); if (!q) continue; const f = rnd() < .5 ? 1 : -1, w = R(62, 80), h = R(34, 44);
      clearArea(q.x - w - 10, q.y - h - 10, q.x + w + 10, q.y + h + 10); map.groves.push({ ...q, r: 88, plain: true });
      addHedge(q.x - w, q.y - f * h, q.x + w, q.y - f * h, 'bank'); addHedge(q.x - w, q.y - f * h, q.x - w * 1.15, q.y + f * h * .5, 'bank'); addHedge(q.x + w, q.y - f * h, q.x + w * 1.15, q.y + f * h * .5, 'bank'); scn('works', q.x, q.y, { big: true, bare: true }); }
    for (let k = 0; k < (big ? 5 : 2); k++) { const q = freeSpot(36, 150 * S); if (!q) continue; const a = R(-.35, .35), L = R(40, 58), x = Math.cos(a) * L, y = Math.sin(a) * L;
      putHedge({ x0: q.x - x, y0: q.y - y, x1: q.x + x * .2, y1: q.y + y * .2, wall: 'ruin' }); putHedge({ x0: q.x + x * .5, y0: q.y + y * .5, x1: q.x + x, y1: q.y + y, wall: 'ruin' }); if (rnd() < .6) putHedge({ x0: q.x - x, y0: q.y - y, x1: q.x - x + 6, y1: q.y - y + 34, wall: 'ruin' }); scn('rubble', q.x + 6, q.y + 12, { big: true, bare: true }); }
    for (let k = 0; k < (big ? 6 : 3); k++) { const q = freeSpot(30, 130 * S); if (!q) continue; const a = R(-.5, .5), L = R(26, 36); putHedge({ x0: q.x - Math.cos(a) * L, y0: q.y - Math.sin(a) * L, x1: q.x + Math.cos(a) * L, y1: q.y + Math.sin(a) * L, wall: false, log: true }); }

    // ---- scenery that only dresses the field: orchards by the farms, ricks, carts, boulders, stones by the road ----
    const plain = (x, y, d = 16) => x > 30 && x < W - 30 && y > 30 && y < H - 30 && !wetNear(x, y, d) && !inTown(x, y, 30) && [G.GRASS, G.CROP, G.PLOUGH].includes(ground[idx(...cellOf(x, y))]) && !hedgeCell[idx(...cellOf(x, y))] && !map.objectives.some(o => o.gives && Math.hypot(o.x - x, o.y - y) < 80);
    const fruit = [];
    for (const b of map.buildings) { if (b.built || b.w < 100 || rnd() < .3) continue; const s2 = rnd() < .5 ? -1 : 1, ox = b.x + s2 * (b.w / 2 + 62), oy = b.y - 34;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = ox + (i - 1.5) * 25, y = oy + j * 23; if (plain(x, y)) fruit.push({ x: x + R(-2, 2), y: y + R(-2, 2), big: false, fruit: true }); } }
    for (const f of map.fields) { if (f.kind === G.GRASS && rnd() < .35 || f.kind === G.CROP && f.stooks) { const x = R(f.x0 + 30, f.x1 - 30), y = R(f.y0 + 30, f.y1 - 30), n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) if (plain(x + k * 27, y + (k % 2) * 9)) scn('rick', x + k * 27, y + (k % 2) * 9, { v: rnd() }); } }
    for (let k = 0; k < (big ? 26 : 11); k++) { const x = R(40, W - 40), y = R(H * .16, H * .84); if (plain(x, y)) scn('boulder', x, y, { v: rnd() }); }
    for (const rd of map.roads) for (let k = 6; k < rd.length - 4; k += 18) { const p = rd[k], x = p.x + (rnd() < .5 ? -20 : 20), y = p.y + 14; if (plain(x, y, 40) && rnd() < .5) scn(pick(['milestone', 'milestone', 'cart', 'woodpile']), x, y, { v: rnd() }); }
    for (const b of map.buildings) if (!b.tiled && b.w > 88 && rnd() < .7) { const x = b.x + R(-.2, .2) * b.w, y = b.y + b.h * .3; if (!b.spots.some(q => Math.hypot(q.x - x, q.y - y) < 26)) scn(pick(['well', 'barrels', 'woodpile', 'cart']), x, y, { v: rnd() }); }
    if (K.deep) for (let k = 0; k < (big ? 5 : 3); k++) { const x = R(W * .08, W * .92); if (map.crossings.some(c => Math.abs(c.x - x) < 130)) continue; scn('jetty', x, streamY(x) + K.hw - 4, { v: rnd() }); }

    // ---- woods, kept off roads, water, yards and deployment ----
    const noTree = new Set([G.WATER, G.FORD, G.BRIDGE, G.ROAD, G.YARD, G.BUILT, G.BROOK]);
    const y0w = H * (forest ? .27 : .25), y1w = H * (forest ? .71 : .74);
    const plant = (c, r) => { if (!inside(c, r)) return; const x = (c + .5) * CELL, y = (r + .5) * CELL; if (y < y0w || y > y1w || y > map.ridgeY(x) - 95 || y < map.gaRidgeY(x) + 95 || noTree.has(ground[idx(c, r)]) || inTown(x, y, 60) || map.groves.some(g => Math.hypot(g.x - x, g.y - y) < g.r)) return; ground[idx(c, r)] = G.WOOD; };
    const blobs = [];
    if (forest) { // nearly all of it is trees, with glades where the noise runs low
      const gs = 150, nw = Math.ceil(W / gs) + 2, lat = Array.from({ length: nw * (Math.ceil(H / gs) + 2) }, () => rnd());
      const noise = (x, y) => { const u = x / gs, v = y / gs, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, sm = t => t * t * (3 - 2 * t), a = lat[j * nw + i], b = lat[j * nw + i + 1], c = lat[(j + 1) * nw + i], d = lat[(j + 1) * nw + i + 1]; return (a + (b - a) * sm(f)) * (1 - sm(g)) + (c + (d - c) * sm(f)) * sm(g); };
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = (c + .5) * CELL, y = (r + .5) * CELL, edge = Math.min(y - y0w, y1w - y) / 90; if (noise(x, y) > .24 + .3 * clampV(1 - edge, 0, 1)) plant(c, r); }
    } else {
      blobs.push({ x: chx + (chx < W / 2 ? 1 : -1) * 60, y: chy - 190 * S, r: R(150, 210) * S });
      for (let i = 0; i < K.woods * (big ? 2 : 1) + Math.floor(rnd() * 2); i++) blobs.push({ x: R(W * .05, W * .95), y: R(H * .3, H * .7), r: R(140, 250) * S });
      for (const bl of blobs) { const ph = R(0, 6), m = bl.r * 1.35;
        for (let r = Math.floor((bl.y - m) / CELL); r <= Math.floor((bl.y + m) / CELL); r++) for (let c = Math.floor((bl.x - m) / CELL); c <= Math.floor((bl.x + m) / CELL); c++) {
          const x = (c + .5) * CELL, y = (r + .5) * CELL, a = Math.atan2(y - bl.y, x - bl.x), edge = bl.r * (1 + .22 * Math.sin(a * 3 + ph) + .12 * Math.sin(a * 7 + ph)); if (Math.hypot(x - bl.x, y - bl.y) <= edge) plant(c, r); } }
    }
    // ---- paths through the trees: three cells wide, room for horse two abreast or foot three abreast, and nothing more.
    // Where one meets the water there is a ford.
    const trail = (via, wob = 26) => { const pts = [], ph = R(0, 6); let run = 0;
      for (let k = 0; k < via.length - 1; k++) { const a = via[k], b = via[k + 1], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = Math.max(2, Math.ceil(L / 24)), px = -(b.y - a.y) / L, py = (b.x - a.x) / L;
        for (let q = k ? 1 : 0; q <= n; q++) { const t = q / n, w = Math.sin(run / 75 + ph) * wob * Math.sin(t * Math.PI); pts.push({ x: a.x + (b.x - a.x) * t + px * w, y: a.y + (b.y - a.y) * t + py * w }); run += L / n; } }
      // a path keeps to dry land beside a deep river and stops short of a town's walls: the longest clear stretch is the path
      let p2 = [], cur = []; for (const p of pts) { if (p.x > 0 && p.x < W && !inTown(p.x, p.y, 50) && !(map.deep && Math.abs(p.y - streamY(p.x)) < K.hw + 14)) cur.push(p); else cur = []; if (cur.length > p2.length) p2 = cur; }
      if (p2.length < 4) return; map.trails.push(p2); let wet = null;
      nearLine(p2, 31, (i, x) => { const g = ground[i]; if (g === G.WOOD) ground[i] = G.PATH; else if (g === G.WATER && !map.deep) { ground[i] = G.FORD; wet ??= x; } });
      if (wet !== null && !map.crossings.some(c => Math.abs(c.x - wet) < 50)) map.crossings.push({ x: wet, y: streamY(wet), kind: 'ford', w: 30 }); };
    if (forest) {
      const gs = map.groves.filter(g => !g.plain).sort((a, b) => a.x - b.x), top = y0w - 50, bot = y1w + 50;
      // one path north to south through every clearing, one more on each open flank, and one from clearing to clearing
      for (const g of gs) trail([{ x: clampV(g.x + R(-130, 130), 60, W - 60), y: top }, { x: g.x + R(-20, 20), y: g.y }, { x: clampV(g.x + R(-130, 130), 60, W - 60), y: bot }]);
      const taken = gs.map(g => g.x).concat(roadXAt(0, H / 2)); for (let k = 0, made = 0; k < 40 && made < (big ? 4 : 2); k++) { const x = R(W * .06, W * .94); if (taken.some(t => Math.abs(t - x) < 190)) continue; taken.push(x); made++; trail([{ x: x + R(-60, 60), y: top }, { x, y: H / 2 }, { x: x + R(-60, 60), y: bot }], 40); }
      if (gs.length > 1) trail([{ x: 20, y: gs[0].y + R(-60, 60) }, ...gs, { x: W - 20, y: gs[gs.length - 1].y + R(-60, 60) }], 34);
      // the lesser clearings each have a path to the nearest of those
      for (const g of map.groves) { if (!g.plain) continue; let b = null, bd = 1e9; for (const tr of map.trails.concat(map.roads)) for (const p of tr) { const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < bd && p.y > top && p.y < bot) { bd = d; b = p; } } if (b && bd > 40) trail([{ x: g.x, y: g.y }, { x: b.x, y: b.y }], 14); }
    } else for (const bl of blobs) if (bl.r > 110) { const a = Math.PI / 2 + R(-.6, .6), L = bl.r * 1.25; trail([{ x: bl.x - Math.cos(a) * L, y: bl.y - Math.sin(a) * L }, { x: bl.x + R(-20, 20), y: bl.y }, { x: bl.x + Math.cos(a) * L, y: bl.y + Math.sin(a) * L }], 18); }
    // where trees crowd a crossing, a path leads down to it from each side
    for (const c of map.crossings.slice()) for (const s2 of [-1, 1]) { const near = [90, 150, 210].some(d => [-40, 0, 40].some(e => { const [q, r] = cellOf(c.x + e, c.y + s2 * (K.hw + d)); return ground[idx(q, r)] === G.WOOD; })); if (near && !forest) trail([{ x: c.x, y: c.y + s2 * (K.hw + 16) }, { x: c.x + R(-30, 30), y: c.y + s2 * (K.hw + 330 * S) }], 10); }
    // every ford has firm banks: no trees within a few steps of a crossing
    for (const c of map.crossings) for (let r = 0; r < rows; r++) { const y = (r + .5) * CELL; if (Math.abs(y - c.y) > K.hw + 60) continue; for (let q = Math.floor((c.x - 44) / CELL); q <= Math.floor((c.x + 44) / CELL); q++) if (inside(q, r) && ground[idx(q, r)] === G.WOOD) ground[idx(q, r)] = G.PATH; }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (ground[idx(c, r)] === G.WOOD && rnd() < .5) map.trees.push({ x: (c + R(.1, .9)) * CELL, y: (r + R(.1, .9)) * CELL, big: rnd() < (forest ? .72 : .6) });
    for (const t of fruit) if (plain(t.x, t.y)) map.trees.push(t);
    map.scenery = map.scenery.filter(q => q.big || q.k === 'jetty' || q.k === 'tent' || ![G.WOOD, G.PATH].includes(ground[idx(...cellOf(q.x, q.y))]));
    // hedges inside woods vanish into them, and none stands across a road or a path
    keepHedges(h => { if (h.wall) return true; const n = Math.ceil(Math.hypot(h.x1 - h.x0, h.y1 - h.y0) / 12); for (let k = 0; k <= n; k++) { const [c, r] = cellOf(h.x0 + (h.x1 - h.x0) * k / n, h.y0 + (h.y1 - h.y0) * k / n), g = ground[idx(c, r)]; if (g === G.WOOD || g === G.PATH || (g === G.ROAD && !map.buildings.some(b => Math.abs(b.x - h.x0) < b.w && Math.abs(b.y - h.y0) < b.h)) || g === G.WATER || g === G.FORD) return false; } return true; });

    // ---- queries ----
    map.at = (x, y) => { const [c, r] = cellOf(x, y); return ground[idx(c, r)]; };
    map.elevAt = (x, y) => { const [c, r] = cellOf(x, y); return elev[idx(c, r)]; };
    map.hedgeAt = (x, y) => { const [c, r] = cellOf(x, y); return hedgeCell[idx(c, r)]; };
    map.moveMul = (kind, x, y) => { const g = map.at(x, y); return map.deep && g === G.WATER ? .1 : MOVE[kind][g] ?? 1; };
    map.onPath = (x, y) => map.at(x, y) === G.PATH;
    // does the straight way from a to b lie through deep water, or through more than a few steps of trees?
    const along = (ax, ay, bx, by, kind2) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 10); let k = 0; for (let q = 1; q < n; q++) if (map.at(ax + (bx - ax) * q / n, ay + (by - ay) * q / n) === kind2) k++; return k * 10; };
    map.wet = (ax, ay, bx, by) => map.deep && along(ax, ay, bx, by, G.WATER) > 0;
    map.woodRun = (ax, ay, bx, by) => along(ax, ay, bx, by, G.WOOD);
    // the nearest cover for light troops, well in among the trees, within max of a point
    map.nearestWood = (x, y, max) => { const [c0, r0] = cellOf(x, y), k = Math.ceil(max / CELL); let best = null, bd = max;
      for (let r = Math.max(1, r0 - k); r <= Math.min(rows - 2, r0 + k); r++) for (let c = Math.max(1, c0 - k); c <= Math.min(cols - 2, c0 + k); c++) { if (ground[idx(c, r)] !== G.WOOD || ground[idx(c, r - 1)] !== G.WOOD || ground[idx(c, r + 1)] !== G.WOOD) continue; const px = (c + .5) * CELL, py = (r + .5) * CELL, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = { x: px, y: py }; } }
      return best; };
    map.isWood = (x, y) => map.at(x, y) === G.WOOD;
    map.isBuilt = (x, y) => map.at(x, y) === G.BUILT;
    // nearest point horse and guns can stand on (not wood, not houses), searching outwards cell by cell
    map.nearestOpen = (x, y) => { const [c0, r0] = cellOf(x, y);
      for (let k = 0; k < 12; k++) { let best = null, bd = 1e9;
        for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) { if (Math.max(Math.abs(dr), Math.abs(dc)) !== k) continue; const c = c0 + dc, r = r0 + dr; if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const g = ground[idx(c, r)]; if (g === G.WOOD || g === G.BUILT || g === G.WATER) continue; const px = (c + .5) * CELL, py = (r + .5) * CELL, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = { x: px, y: py }; } }
        if (best) return best; }
      return null; };
    // can horse or guns go straight from a to b, with no wood or houses in the way?
    map.clearRun = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 10); for (let k = 1; k < n; k++) { const g = map.at(ax + (bx - ax) * k / n, ay + (by - ay) * k / n); if (g === G.WOOD || g === G.BUILT) return false; } return true; };
    // is a hedge or wall within d of this point? (for telling a regiment it lines one)
    map.nearHedge = (x, y, d) => map.hedges.find(h => { const vx = h.x1 - h.x0, vy = h.y1 - h.y0, L2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - h.x0) * vx + (y - h.y0) * vy) / L2)); return Math.hypot(h.x0 + vx * t - x, h.y0 + vy * t - y) < d; });
    // can a man at a (eye height ha above the ground) see b? Woods deeper than 50 px and the lie of the land block the view.
    map.sight = (ax, ay, bx, by, ha = 3, hb = 2) => {
      const d = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.floor(d / 25)), h0 = map.elevAt(ax, ay) + ha, h1 = map.elevAt(bx, by) + hb;
      let wood = 0, built = 0; const ba = bIdx[idx(...cellOf(ax, ay))], bb = bIdx[idx(...cellOf(bx, by))];
      for (let k = 1; k < n; k++) { const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, g = map.at(x, y);
        if (g === G.WOOD) { wood += d / n; if (wood > 50) return false; }
        // the houses of a block block the view, unless it is the block the looker or the target stands in
        if (g === G.BUILT) { const bi = bIdx[idx(...cellOf(x, y))]; if (bi !== ba && bi !== bb) { built += d / n; if (built > 30) return false; } }
        const line = h0 + (h1 - h0) * t, ground2 = map.elevAt(x, y) + (g === G.WOOD ? 6 : 0) + (g === G.YARD ? 5 : 0);
        if (ground2 > line + .5 && t * d > 20 && (1 - t) * d > 20) return false; } // only the ground right under each end is ignored
      return true;
    };
    // does a shot from a to b cross a hedge or wall in the last stretch before b (cover for b)?
    map.hedgeCover = (ax, ay, bx, by) => {
      for (const h of map.hedges) {
        const d = segX(ax, ay, bx, by, h.x0, h.y0, h.x1, h.y1); if (d === null) continue;
        const left = Math.hypot(bx - ax, by - ay) * (1 - d); if (left < 30) return h.wall ? .55 : .7;
      }
      return 1;
    };
    // a march from a to b: through the nearest crossing if the straight way wades the stream
    map.route = (ax, ay, bx, by) => {
      const sideA = ay < streamY(ax), sideB = by < streamY(bx);
      if (sideA === sideB) return [{ x: bx, y: by }];
      let best = null, bd = 1e9;
      for (const c of map.crossings) { const d = Math.hypot(c.x - ax, c.y - ay) + Math.hypot(bx - c.x, by - c.y); if (d < bd) { bd = d; best = c; } }
      const direct = Math.hypot(bx - ax, by - ay);
      if (!best || bd > direct * 2.2 + 400) return [{ x: bx, y: by }];
      const dy = sideA ? -1 : 1;
      return [{ x: best.x, y: best.y - dy * (map.riverW + 22) }, { x: best.x, y: best.y + dy * (map.riverW + 22) }, { x: bx, y: by }];
    };
    // the best way across the field for a kind of troops (A* over the ground cells): slow ground costs more,
    // wading costs a lot, horse and guns never enter woods. Returns waypoints ending at the destination.
    map.findPath = (kind, ax, ay, bx, by) => {
      const mv = MOVE[kind] || MOVE.inf, noWood = kind === 'cav' || kind === 'art';
      const cost = i => { const g = ground[i]; if (noWood && (g === G.WOOD || g === G.BUILT || (map.deep && g === G.WATER))) return Infinity; return 1 / mv[g] + (g === G.WATER ? (map.deep ? 60 : 4) : 0) + (g === G.WOOD && kind !== 'skirm' ? 1.5 : 0) + (hedgeCell[i] === 3 ? 30 : hedgeCell[i] ? .5 : 0); };
      const [sc, sr] = cellOf(ax, ay), [ec, er] = cellOf(bx, by), N = cols * rows, start = idx(sc, sr), goal = idx(ec, er);
      if (!isFinite(cost(goal))) return null;
      const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [];
      const hmin = 1 / Math.max(...mv.filter(Number.isFinite)), h = i => Math.hypot(i % cols - ec, (i / cols | 0) - er) * hmin;
      const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
      gs[start] = 0; push(start, h(start)); let n = 0;
      while (heap.length && n++ < 60000) {
        const i = pop(); if (i === goal) break; if (done[i]) continue; done[i] = 1;
        const c = i % cols, r = i / cols | 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dc && !dr) continue; const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
          const j = idx(nc, nr), k = cost(j); if (!isFinite(k)) continue;
          if (dc && dr && map.deep && (ground[idx(c + dc, r)] === G.WATER || ground[idx(c, r + dr)] === G.WATER)) continue; // nor the corner of a deep river
          if (dc && dr && noWood && (!isFinite(cost(idx(c + dc, r))) || !isFinite(cost(idx(c, r + dr))))) continue; // no cutting wood corners
          const ng = gs[i] + k * (dc && dr ? 1.414 : 1); if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + h(j)); }
        }
      }
      if (from[goal] < 0 && goal !== start) return null;
      const cells = []; for (let i = goal; i !== start && i >= 0; i = from[i]) cells.push(i); cells.reverse();
      // pull the string: keep only the corners, skipping cells while a straight line stays on ground as easy as its ends
      const pt = i => ({ x: (i % cols + .5) * CELL, y: ((i / cols | 0) + .5) * CELL });
      const easy = (p, q) => { const lim = Math.max(1 / mv[G.GRASS] + .01, ...[p, q].map(e => cost(idx(...cellOf(e.x, e.y)))).filter(Number.isFinite)), n2 = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (map.deep ? 3 : 8));
        for (let k = 1; k < n2; k++) { const x = p.x + (q.x - p.x) * k / n2, y = p.y + (q.y - p.y) * k / n2; if (cost(idx(...cellOf(x, y))) > lim) return false; } return true; };
      const out = []; let cur = { x: ax, y: ay }, k = 0;
      while (k < cells.length) { let j = cells.length - 1; while (j > k && !easy(cur, pt(cells[j]))) j--; cur = j === cells.length - 1 ? { x: bx, y: by } : pt(cells[j]); out.push(cur); k = j + 1; }
      if (!out.length || out[out.length - 1].x !== bx || out[out.length - 1].y !== by) out.push({ x: bx, y: by });
      return out;
    };
    // nowhere worth holding is shut in by trees: if horse cannot ride there from the south, cut a path to the nearest road
    let cut = 0; for (const o of map.objectives) { const q = map.nearestOpen(o.x, o.y); if (q && map.findPath('cav', W / 2, map.ridgeY(W / 2), q.x, q.y) && map.findPath('cav', W / 2, map.gaRidgeY(W / 2), q.x, q.y)) continue;
      let b = null, bd = 1e9; for (const rd of map.roads) for (const p of rd) { const d = Math.hypot(p.x - o.x, p.y - o.y) + (map.deep && (p.y < streamY(p.x)) !== (o.y < streamY(o.x)) ? 1e6 : 0); if (d < bd) { bd = d; b = p; } } if (b) { trail([{ x: o.x, y: o.y }, { x: b.x, y: b.y }], 12); cut++; } }
    if (cut) map.trees = map.trees.filter(t => t.fruit ? map.at(t.x, t.y) !== G.PATH : map.at(t.x, t.y) === G.WOOD);
    return map;
  }
  // where along a (0 to 1) segment a crosses segment b, or null
  function segX(ax, ay, bx, by, cx, cy, dx, dy) {
    const r1x = bx - ax, r1y = by - ay, r2x = dx - cx, r2y = dy - cy, den = r1x * r2y - r1y * r2x;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((cx - ax) * r2y - (cy - ay) * r2x) / den, u = ((cx - ax) * r1y - (cy - ay) * r1x) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  return { generate, CELL, G };
})();
