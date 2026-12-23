// A Not So Fragile Antiquity, the battlefield (from Over the Top: 1815). A new map each battle: fields and hedgerows, a ridge for each
// army, a stream with bridges and fords, roads, woods, farms, a chateau and villages or a town. Pure data and
// the questions the battle asks of it (what is here, how fast can I move, can I see you, where do I
// cross). Drawing it is game.js's job.
window.MAPGEN = (() => {
  const CELL = 20;
  // ground kinds
  const G = { GRASS: 0, CROP: 1, PLOUGH: 2, WOOD: 3, ROAD: 4, WATER: 5, FORD: 6, BRIDGE: 7, YARD: 8, BUILT: 9 };
  // how each kind of ground slows each kind of troops (1 is open grass)
  const MOVE = {
    // the last column is a built-up block (houses, yards, garden walls): slow for foot, closed to horse and guns
    inf: [1, .95, .9, .55, 1.1, .3, .55, 1.1, .8, .4],
    col: [1, .95, .9, .55, 1.35, .3, .55, 1.35, .8, .35],
    skirm: [1, .95, .95, .9, 1.1, .3, .6, 1.1, .85, .55],   // light troops in open order slip through the trees
    cav: [1, .9, .7, .4, 1.35, .35, .6, 1.35, .6, .2],
    art: [1, .85, .6, .3, 1.35, .15, .45, 1.35, .6, .1],
  };

  function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // opts: farms (how many walled farms to try for), woods (how many extra woods) and ground ('country' for one village,
  // 'villages' for several, 'town' for a market town across the stream); distances scale with the field's width
  function generate(W, H, seed, opts = {}) {
    const SC = W / 3200, nFarms = opts.farms ?? 3;
    const rnd = mulberry(seed), R = (a, b) => a + rnd() * (b - a), pick = arr => arr[Math.floor(rnd() * arr.length)];
    const clampY = (v, a, b) => Math.max(a, Math.min(b, v));
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    const ground = new Uint8Array(cols * rows), elev = new Float32Array(cols * rows), hedgeCell = new Uint8Array(cols * rows), bIdx = new Int16Array(cols * rows).fill(-1);
    const idx = (c, r) => r * cols + c, cellOf = (x, y) => [Math.max(0, Math.min(cols - 1, Math.floor(x / CELL))), Math.max(0, Math.min(rows - 1, Math.floor(y / CELL)))];
    const map = { W, H, CELL, cols, rows, ground, elev, hedgeCell, G, seed, hedges: [], buildings: [], objectives: [], crossings: [], roads: [], stream: [], trees: [], fields: [], squares: [], towns: [], cleared: [], kind: opts.ground || 'country' };

    // ---- elevation: each army's ridge, and a few hills between ----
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
      return h;
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) elev[idx(c, r)] = height((c + .5) * CELL, (r + .5) * CELL);

    // ---- fields on a jittered grid, with hedgerows along many edges ----
    const xs = [0], ys = [0];
    for (let x = R(300, 420); x < W - 250; x += R(320, 460)) xs.push(x); xs.push(W);
    for (let y = R(260, 360); y < H - 220; y += R(280, 400)) ys.push(y); ys.push(H);
    const crops = [G.GRASS, G.CROP, G.CROP, G.PLOUGH, G.GRASS];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const kind = pick(crops), f = { x0: xs[i], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1], kind, slant: rnd() < .5 };
      map.fields.push(f);
      for (let r = Math.floor(f.y0 / CELL); r < Math.ceil(f.y1 / CELL) && r < rows; r++) for (let c = Math.floor(f.x0 / CELL); c < Math.ceil(f.x1 / CELL) && c < cols; c++) ground[idx(c, r)] = kind;
    }
    const addHedge = (x0, y0, x1, y1, wall = false) => {
      map.hedges.push({ x0, y0, x1, y1, wall });
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL / 2));
      for (let k = 0; k <= n; k++) { const [c, r] = cellOf(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); hedgeCell[idx(c, r)] = wall ? 2 : 1; }
    };
    // hedges come in runs with gaps (gateways), away from the deployment bands
    const hedgeRun = (x0, y0, x1, y1) => {
      const L = Math.hypot(x1 - x0, y1 - y0); let t = R(0, 40);
      while (t < L - 30) { const len = R(80, 220), t1 = Math.min(L - 20, t + len);
        if (rnd() < .8) addHedge(x0 + (x1 - x0) * t / L, y0 + (y1 - y0) * t / L, x0 + (x1 - x0) * t1 / L, y0 + (y1 - y0) * t1 / L);
        t = t1 + R(30, 70); }
    };
    for (let i = 1; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (rnd() < .5 && ys[j] > H * .14 && ys[j + 1] < H * .9) hedgeRun(xs[i], ys[j] + 15, xs[i], ys[j + 1] - 15);
    for (let j = 1; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) if (rnd() < .45 && ys[j] > H * .14 && ys[j] < H * .9) hedgeRun(xs[i] + 15, ys[j], xs[i + 1] - 15, ys[j]);

    // ---- the stream: west to east across the middle, meandering ----
    const sy = H * R(.44, .56), sAmp = R(60, 140), sPh = R(0, 6);
    for (let x = -20; x <= W + 20; x += 20) map.stream.push({ x, y: sy + Math.sin(x / 420 + sPh) * sAmp + Math.sin(x / 150 + sPh * 2) * 18 });
    const streamY = x => { const i = Math.max(0, Math.min(map.stream.length - 2, Math.floor((x + 20) / 20))), a = map.stream[i], b = map.stream[i + 1]; return a.y + (b.y - a.y) * ((x - a.x) / 20); };
    map.streamY = streamY;
    for (let c = 0; c < cols; c++) { const x = (c + .5) * CELL, y = streamY(x); for (let r = Math.floor((y - 12) / CELL); r <= Math.floor((y + 12) / CELL); r++) if (r >= 0 && r < rows) ground[idx(c, r)] = G.WATER; }
    // no hedge crosses the water
    map.hedges = map.hedges.filter(h => { const my = (h.y0 + h.y1) / 2, mx = (h.x0 + h.x1) / 2; return Math.abs(my - streamY(mx)) > 30 && !(Math.min(h.y0, h.y1) < streamY(mx) && Math.max(h.y0, h.y1) > streamY(mx)); });
    hedgeCell.fill(0); const keep = map.hedges; map.hedges = []; for (const h of keep) addHedge(h.x0, h.y0, h.x1, h.y1, h.wall);

    // ---- roads: two north to south, one lateral behind each ridge; bridges where they meet the stream ----
    const roadLine = (pts) => { map.roads.push(pts);
      for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2));
        for (let s = 0; s <= n; s++) { const x = a.x + (b.x - a.x) * s / n, y = a.y + (b.y - a.y) * s / n, [c, r] = cellOf(x, y);
          const g = ground[idx(c, r)]; ground[idx(c, r)] = g === G.WATER || g === G.BRIDGE ? G.BRIDGE : G.ROAD; } } };
    const roadXs = [W * R(.28, .4), W * R(.6, .72)];
    for (const rx of roadXs) {
      const pts = [], ph = R(0, 6); for (let y = -20; y <= H + 20; y += 40) pts.push({ x: rx + Math.sin(y / 500 + ph) * 90, y });
      roadLine(pts);
      const yb = streamY(rx + Math.sin(sy / 500 + ph) * 90); const bx = rx + Math.sin(yb / 500 + ph) * 90;
      map.crossings.push({ x: bx, y: streamY(bx), kind: 'bridge' });
    }
    for (const ly of [map.ridgeY(W / 2) + 150, H * .22 - 140]) { const pts = [], ph = R(0, 6); for (let x = -20; x <= W + 20; x += 40) pts.push({ x, y: ly + Math.sin(x / 600 + ph) * 40 }); roadLine(pts); }
    // fords, well away from the bridges
    for (let tries = 0, made = 0; tries < 40 && made < 2; tries++) {
      const fx = R(W * .08, W * .92); if (map.crossings.some(c => Math.abs(c.x - fx) < 450 * SC)) continue;
      const fy = streamY(fx); map.crossings.push({ x: fx, y: fy, kind: 'ford' }); made++;
      for (let c = Math.floor((fx - 34) / CELL); c <= Math.floor((fx + 34) / CELL); c++) for (let r = Math.floor((fy - 16) / CELL); r <= Math.floor((fy + 16) / CELL); r++) if (c >= 0 && c < cols && r >= 0 && r < rows && ground[idx(c, r)] === G.WATER) ground[idx(c, r)] = G.FORD;
    }

    // ---- places worth holding ----
    const clear = (x, y, d) => Math.abs(y - streamY(x)) > d && !map.buildings.some(b => Math.hypot(b.x - x, b.y - y) < Math.max(280, 380 * SC));
    // tough: how much shot the walls take before they fall (a stone chateau stands longest)
    const addBuilding = (x, y, w, h, name, houses, walled, o = {}) => {
      const b = { x, y, w, h, name, houses, walled, holder: null, r: Math.max(w, h) / 2 + 18, tough: o.tough || 1, built: !!o.built, spots: o.spots || null };
      const bi = map.buildings.length; map.buildings.push(b);
      // a built block takes only the cells whose middle lies inside it, and never a street, so the streets stay open
      for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x + w / 2) / CELL); c++) {
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue; const g = ground[idx(c, r)]; if (g === G.WATER) continue;
        if (o.built && (g === G.ROAD || g === G.BRIDGE || Math.abs((c + .5) * CELL - x) > w / 2 || Math.abs((r + .5) * CELL - y) > h / 2)) continue;
        ground[idx(c, r)] = o.built ? G.BUILT : G.YARD; bIdx[idx(c, r)] = bi; }
      if (walled) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2;
        addHedge(x0, y0, x1, y0, true); addHedge(x0, y1, x0 + w * .42, y1, true); addHedge(x0 + w * .62, y1, x1, y1, true); addHedge(x0, y0, x0, y1, true); addHedge(x1, y0, x1, y1, true); }
      return b;
    };
    // what share of a rectangle's cells are road, bridge or water (blocks are not built over them)
    const blocked = (x, y, w, h) => { let n = 0, k = 0;
      for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x + w / 2) / CELL); c++) {
        n++; if (c < 0 || c >= cols || r < 0 || r >= rows) { k++; continue; } const g = ground[idx(c, r)]; if (g === G.ROAD || g === G.BRIDGE || g === G.WATER || g === G.FORD || g === G.YARD || g === G.BUILT) k++; }
      return k / Math.max(1, n); };
    const roadPts = i => map.roads[i];
    const roadXAt = (i, y) => { let best = roadPts(i)[0]; for (const p of roadPts(i)) if (Math.abs(p.y - y) < Math.abs(best.y - y)) best = p; return best.x; };
    // a town block: houses shoulder to shoulder along the street fronts, a gable end or two on the side streets
    const frontSpots = (x, y, w, h) => { const out = [], n = Math.max(2, Math.floor((w - 16) / 29)), step = (w - 16) / n;
      for (let i = 0; i < n; i++) { if (rnd() < .1) continue; const hx = x - w / 2 + 8 + step * (i + .5) + R(-2, 2);
        out.push({ x: hx, y: y - h / 2 + 24 + R(-1, 2), dir: 6 }); if (rnd() < .9) out.push({ x: hx + R(-3, 3), y: y + h / 2 - 12 + R(-2, 1), dir: 2 }); }
      if (h > 95) { out.push({ x: x - w / 2 + 16, y: y + R(-8, 8), dir: 4 }); out.push({ x: x + w / 2 - 16, y: y + R(-8, 8), dir: 0 }); }
      return out; };
    // clear a rectangle of field hedges and crops, leaving gardens and grass
    const clearArea = (x0, y0, x1, y1, crops = true) => { if (crops) map.cleared.push({ x0, y0, x1, y1 });
      map.hedges = map.hedges.filter(h => Math.max(h.x0, h.x1) < x0 || Math.min(h.x0, h.x1) > x1 || Math.max(h.y0, h.y1) < y0 || Math.min(h.y0, h.y1) > y1);
      hedgeCell.fill(0); const kp = map.hedges; map.hedges = []; for (const h of kp) addHedge(h.x0, h.y0, h.x1, h.y1, h.wall);
      for (let r = Math.max(0, Math.floor(y0 / CELL)); r <= Math.min(rows - 1, Math.floor(y1 / CELL)); r++) for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.min(cols - 1, Math.floor(x1 / CELL)); c++) {
        const g = ground[idx(c, r)]; if (crops && (g === G.CROP || g === G.PLOUGH)) ground[idx(c, r)] = G.GRASS; }
    };
    let villageX = -1e4, chx = 0, chy = 0;
    const kind = map.kind, S = Math.max(.7, SC);
    const village = (vx, vy, name, nB) => {
      // a lane across the main road, and houses in walled blocks either side of both
      clearArea(vx - 260 * S, vy - 170 * S, vx + 260 * S, vy + 170 * S, false);
      const lane = []; for (let x = vx - 240 * S; x <= vx + 240 * S; x += 40) lane.push({ x, y: vy + Math.sin(x / 90) * 6 }); roadLine(lane);
      const bs = [];
      const cand = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-2, -1], [2, 1], [-2, 1], [2, -1]];
      for (const [i, j] of cand) { if (bs.length >= nB) break;
        const w = R(92, 128) * S, h = R(72, 98) * S, x = vx + i * (w / 2 + 22 * S) + (Math.abs(i) > 1 ? i * 30 * S : 0) + R(-8, 8), y = vy + j * (h / 2 + 16 * S) + R(-6, 6);
        if (blocked(x, y, w, h) > .08 || Math.abs(y - streamY(x)) < h / 2 + 30) continue;
        const sp = frontSpots(x, y, w, h);
        bs.push(addBuilding(x, y, w, h, `${name} (${j < 0 ? 'north' : 'south'} ${i < 0 ? 'west' : 'east'}${Math.abs(i) > 1 ? ' end' : ''})`, sp.length, rnd() < .6, { built: true, spots: sp })); }
      if (bs.length) map.objectives.push({ x: vx, y: vy, name, value: 2, r: 190 * S, buildings: bs, holder: null });
      return bs.length;
    };
    if (kind === 'town') {
      // ---- a market town where a main road crosses the stream: a grid of streets, walled blocks of houses and
      // gardens, a market square by the church. Streets are the only quick way through and blocks hide movement.
      const ri = Math.abs(roadXs[0] - W / 2) < Math.abs(roadXs[1] - W / 2) ? 0 : 1;
      const cy0 = clampY(streamY(roadXs[ri]), H * .4, H * .6), cx = roadXAt(ri, cy0);
      const BW = R(170, 200) * S, BH = R(120, 145) * S, nx = SC > .8 ? 3 : 2, ny = 2, ST = 22 * S;
      const tx0 = cx - nx * BW, tx1 = cx + nx * BW, ty0 = Math.max(H * .3, cy0 - ny * BH), ty1 = Math.min(H * .7, cy0 + ny * BH);
      map.towns.push({ x0: tx0, y0: ty0, x1: tx1, y1: ty1, name: 'the oppidum' });
      clearArea(tx0 - 30, ty0 - 30, tx1 + 30, ty1 + 30);
      const xs2 = []; for (let i = -nx; i <= nx; i++) xs2.push(cx + i * BW + (i && Math.abs(i) < nx ? R(-14, 14) : 0));
      const ys2 = []; for (let j = -ny; j <= ny; j++) ys2.push(cy0 + j * BH + (j && Math.abs(j) < ny ? R(-10, 10) : 0));
      // cross streets run the width of the town; side streets stop at the water except one, which gets its own bridge
      for (const y of ys2) { let seg = []; // broken where the street would run into the water
        for (let x = tx0 - 60; x <= tx1 + 60; x += 20) { if (Math.abs(y - streamY(x)) > 34) seg.push({ x, y }); else { if (seg.length > 1) roadLine(seg); seg = []; } }
        if (seg.length > 1) roadLine(seg); }
      const bridgeAt = xs2[pick([0, xs2.length - 1].map(k => k + (k ? -1 : 1)))];
      for (const x of xs2) { if (Math.abs(x - cx) < 40) continue; const sy2 = streamY(x);
        if (Math.abs(x - bridgeAt) < 1) { roadLine([{ x, y: ty0 }, { x, y: ty1 }]); map.crossings.push({ x, y: sy2, kind: 'bridge' }); }
        else { roadLine([{ x, y: ty0 }, { x, y: sy2 - 30 }]); roadLine([{ x, y: sy2 + 30 }, { x, y: ty1 }]); } }
      // the market square and the church, on the block nearest the middle on the side away from the water
      const blocks = [];
      for (let i = 0; i < xs2.length - 1; i++) for (let j = 0; j < ys2.length - 1; j++) {
        const x = (xs2[i] + xs2[i + 1]) / 2, y = (ys2[j] + ys2[j + 1]) / 2, w = xs2[i + 1] - xs2[i] - 2 * ST, h = ys2[j + 1] - ys2[j] - 2 * ST;
        blocks.push({ x, y, w, h, d: Math.hypot(x - cx, (y - cy0) * 1.3) }); }
      blocks.sort((a, b) => a.d - b.d);
      const quarters = {};
      let squareDone = false;
      for (const bl of blocks) {
        const wet = Math.abs(bl.y - streamY(bl.x)) < bl.h / 2 + 24;
        // a block cut by the stream or the main road is split in two where there is room
        const parts = [];
        if (wet) { const sy2 = streamY(bl.x), top = bl.y - bl.h / 2, bot = bl.y + bl.h / 2;
          if (sy2 - 30 - top > 40 * S) parts.push({ x: bl.x, y: (top + sy2 - 30) / 2, w: bl.w, h: sy2 - 30 - top });
          if (bot - (sy2 + 30) > 40 * S) parts.push({ x: bl.x, y: (bot + sy2 + 30) / 2, w: bl.w, h: bot - sy2 - 30 }); }
        else parts.push(bl);
        for (const q of parts) {
          let { x, y, w, h } = q; const rx = roadXAt(ri, y);
          if (Math.abs(rx - x) < w / 2 + 14) { // the main road runs through: keep the larger side
            const lw = rx - 14 - (x - w / 2), rw = x + w / 2 - (rx + 14); if (Math.max(lw, rw) < 60 * S) continue;
            if (lw > rw) { w = lw; x = rx - 14 - lw / 2; } else { w = rw; x = rx + 14 + rw / 2; } }
          if (blocked(x, y, w - 24, h - 24) > .1) continue;
          const north = y < streamY(x), qk = `${north ? 'north' : 'south'} ${x < cx ? 'west' : 'east'}`;
          if (!squareDone && !wet) { squareDone = true;
            // the square: cobbles open to all, and the church on one side of it
            map.squares.push({ x, y, w: w * .62, h }); for (let r = Math.floor((y - h / 2) / CELL); r <= Math.floor((y + h / 2) / CELL); r++) for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x - w / 2 + w * .62) / CELL); c++) if (c >= 0 && c < cols && r >= 0 && r < rows) ground[idx(c, r)] = G.ROAD;
            map.squares[0].x = x - w / 2 + w * .31;
            const chw = w * .34, ch = addBuilding(x + w / 2 - chw / 2, y, chw, h * .8, 'the church', 2, true, { built: true, tough: 1.8, spots: [{ x: x + w / 2 - chw / 2, y: y + h * .05, dir: 4, tower: true }, { x: x + w / 2 - chw / 2 + 4, y: y + h * .28, dir: 4 }] });
            map.objectives.push({ x, y, name: 'the market square', value: 2, r: Math.max(w, h) * .7, buildings: [ch], holder: null });
            continue; }
          if (rnd() < .12) { // a walled garden instead of houses: cover, but nothing to garrison
            const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2; addHedge(x0, y0, x1, y0, rnd() < .5); addHedge(x1, y0, x1, y1, rnd() < .5); addHedge(x0, y1, x0 + w * .45, y1, rnd() < .5); continue; }
          const sp = frontSpots(x, y, w, h);
          const b = addBuilding(x, y, w, h, `houses in the ${qk} quarter`, sp.length, rnd() < .5, { built: true, spots: sp });
          (quarters[qk] ??= []).push(b);
        }
      }
      for (const [qk, bs] of Object.entries(quarters)) { const ox = bs.reduce((a, b) => a + b.x, 0) / bs.length, oy = bs.reduce((a, b) => a + b.y, 0) / bs.length;
        map.objectives.push({ x: ox, y: oy, name: `the ${qk} quarter`, value: 1, r: Math.max(...bs.map(b => Math.hypot(b.x - ox, b.y - oy))) + 90 * S, buildings: bs, holder: null }); }
      villageX = cx;
    } else if (kind === 'villages') {
      // ---- several villages on the roads, each a handful of walled blocks round a crossroads ----
      const names = ['Mediolacum', 'Acerrae', 'Clastidium', 'Brigantium', 'Comum'];
      const want = SC > .8 ? 3 : 2, ys3 = want === 3 ? [H * R(.34, .4), H * R(.47, .53), H * R(.6, .66)] : [H * R(.36, .42), H * R(.58, .64)];
      const placedV = [], tooNear = (ri, y) => Math.abs(y - streamY(roadXAt(ri, y))) < 150 || placedV.some(q => Math.hypot(roadXAt(ri, y) - q.x, y - q.y) < 420 * S);
      ys3.forEach((vy, k) => { const ri = k % 2; let y = vy; for (let t = 0; t < 30 && tooNear(ri, y); t++) y = H * R(.33, .67); if (tooNear(ri, y)) return; placedV.push({ x: roadXAt(ri, y), y });
        village(roadXAt(ri, y), y, names.splice(Math.floor(rnd() * names.length), 1)[0], SC > .8 ? 5 : 4); });
      villageX = map.objectives.length ? map.objectives[0].x : -1e4;
    } else {
      // ---- the open country: a village on a road ----
      const vx = roadXs[rnd() < .5 ? 0 : 1], vyRange = [H * .36, H * .64];
      let vy = R(vyRange[0], vyRange[1]); for (let k = 0; k < 20 && Math.abs(vy - streamY(vx)) < 160; k++) vy = R(vyRange[0], vyRange[1]);
      villageX = roadXAt(roadXs.indexOf(vx), vy);
      const vil = [addBuilding(villageX - 70, vy - 40, 110, 90, 'the village (west)', 2, false), addBuilding(villageX + 70, vy + 30, 110, 90, 'the village (east)', 2, false)];
      map.objectives.push({ x: villageX, y: vy, name: 'the village', value: 2, r: 170, buildings: vil, holder: null });
    }
    let placed = false;
    if (kind !== 'town' || SC > .8) for (let k = 0; k < 80 && !placed; k++) { const wide = k > 40 ? .1 : 0; chx = rnd() < .5 ? R(W * .07, W * (.2 + wide)) : R(W * (.8 - wide), W * .93); chy = R(H * .42, H * .62); placed = clear(chx, chy, 150) && !map.towns.some(t => chx > t.x0 - 200 && chx < t.x1 + 200); }
    if (placed) { // on a crowded small field there may be no room for it
      const chateau = addBuilding(chx, chy, 180, 140, 'the chieftain\'s hall', 3, true, { tough: 1.6 });
      map.objectives.push({ x: chx, y: chy, name: 'the chieftain\'s hall', value: 1, r: 160, buildings: [chateau], holder: null });
    } else { chx = W * .15; chy = H * .5; }
    const farmNames = ['the smith\'s farmstead', 'the ford farmstead', 'the hill farmstead', 'the oak farmstead', 'the cattle farmstead', 'the old farmstead'];
    let farms = 0; const nF = kind === 'town' ? Math.max(0, nFarms - 2) : kind === 'villages' ? Math.max(0, nFarms - 1) : nFarms;
    for (let tries = 0; tries < 80 && farms < nF; tries++) {
      const x = R(W * .12, W * .88), y = R(H * .32, H * .68);
      if (!clear(x, y, 150) || Math.abs(x - villageX) < 400 * SC || map.towns.some(t => x > t.x0 - 200 && x < t.x1 + 200 && y > t.y0 - 200 && y < t.y1 + 200)) continue;
      const name = farmNames.splice(Math.floor(rnd() * farmNames.length), 1)[0];
      const b = addBuilding(x, y, 130, 110, name, 2, true, { tough: 1.2 }); map.objectives.push({ x, y, name, value: 1, r: 140, buildings: [b], holder: null }); farms++;
    }

    // ---- woods: a wood by the chateau and a few more, kept off roads, water, yards and deployment ----
    const blobs = [{ x: chx + (chx < W / 2 ? 1 : -1) * 60, y: chy - 210 * Math.max(.7, SC), r: R(160, 220) * Math.max(.7, SC) }];
    for (let i = 0; i < (opts.woods ?? 3) + Math.floor(rnd() * 2); i++) blobs.push({ x: R(W * .05, W * .95), y: R(H * .3, H * .7), r: R(110, 230) * Math.max(.7, SC) });
    for (const bl of blobs) {
      const ph = R(0, 6);
      for (let r = Math.floor((bl.y - bl.r * 1.3) / CELL); r <= Math.floor((bl.y + bl.r * 1.3) / CELL); r++) for (let c = Math.floor((bl.x - bl.r * 1.3) / CELL); c <= Math.floor((bl.x + bl.r * 1.3) / CELL); c++) {
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue; const x = (c + .5) * CELL, y = (r + .5) * CELL;
        const a = Math.atan2(y - bl.y, x - bl.x), edge = bl.r * (1 + .22 * Math.sin(a * 3 + ph) + .12 * Math.sin(a * 7 + ph));
        if (Math.hypot(x - bl.x, y - bl.y) > edge || y < H * .25 || y > H * .74) continue;
        const g = ground[idx(c, r)]; if (g === G.WATER || g === G.FORD || g === G.BRIDGE || g === G.ROAD || g === G.YARD || g === G.BUILT || map.towns.some(t => x > t.x0 - 40 && x < t.x1 + 40 && y > t.y0 - 40 && y < t.y1 + 40)) continue;
        ground[idx(c, r)] = G.WOOD;
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (ground[idx(c, r)] === G.WOOD && rnd() < .42) map.trees.push({ x: (c + R(.1, .9)) * CELL, y: (r + R(.1, .9)) * CELL, big: rnd() < .6 });
    // hedges inside woods vanish into them
    map.hedges = map.hedges.filter(h => { const [c, r] = cellOf((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2); return ground[idx(c, r)] !== G.WOOD; });
    hedgeCell.fill(0); const keep2 = map.hedges; map.hedges = []; for (const h of keep2) addHedge(h.x0, h.y0, h.x1, h.y1, h.wall);

    // ---- queries ----
    map.at = (x, y) => { const [c, r] = cellOf(x, y); return ground[idx(c, r)]; };
    map.elevAt = (x, y) => { const [c, r] = cellOf(x, y); return elev[idx(c, r)]; };
    map.hedgeAt = (x, y) => { const [c, r] = cellOf(x, y); return hedgeCell[idx(c, r)]; };
    map.moveMul = (kind, x, y) => MOVE[kind][map.at(x, y)] ?? 1;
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
      return [{ x: best.x, y: best.y - dy * 34 }, { x: best.x, y: best.y + dy * 34 }, { x: bx, y: by }];
    };
    // the best way across the field for a kind of troops (A* over the ground cells): slow ground costs more,
    // wading costs a lot, horse and guns never enter woods. Returns waypoints ending at the destination.
    map.findPath = (kind, ax, ay, bx, by) => {
      const mv = MOVE[kind] || MOVE.inf, noWood = kind === 'cav' || kind === 'art';
      const cost = i => { const g = ground[i]; if (noWood && (g === G.WOOD || g === G.BUILT)) return Infinity; return 1 / mv[g] + (g === G.WATER ? 4 : 0) + (hedgeCell[i] ? .5 : 0); };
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
          if (dc && dr && noWood && (!isFinite(cost(idx(c + dc, r))) || !isFinite(cost(idx(c, r + dr))))) continue; // no cutting wood corners
          const ng = gs[i] + k * (dc && dr ? 1.414 : 1); if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + h(j)); }
        }
      }
      if (from[goal] < 0 && goal !== start) return null;
      const cells = []; for (let i = goal; i !== start && i >= 0; i = from[i]) cells.push(i); cells.reverse();
      // pull the string: keep only the corners, skipping cells while a straight line stays on ground as easy as its ends
      const pt = i => ({ x: (i % cols + .5) * CELL, y: ((i / cols | 0) + .5) * CELL });
      const easy = (p, q) => { const lim = Math.max(cost(idx(...cellOf(p.x, p.y))), cost(idx(...cellOf(q.x, q.y))), 1 / mv[G.GRASS] + .01), n2 = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 8);
        for (let k = 1; k < n2; k++) { const x = p.x + (q.x - p.x) * k / n2, y = p.y + (q.y - p.y) * k / n2; if (cost(idx(...cellOf(x, y))) > lim) return false; } return true; };
      const out = []; let cur = { x: ax, y: ay }, k = 0;
      while (k < cells.length) { let j = cells.length - 1; while (j > k && !easy(cur, pt(cells[j]))) j--; cur = j === cells.length - 1 ? { x: bx, y: by } : pt(cells[j]); out.push(cur); k = j + 1; }
      if (!out.length || out[out.length - 1].x !== bx || out[out.length - 1].y !== by) out.push({ x: bx, y: by });
      return out;
    };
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
