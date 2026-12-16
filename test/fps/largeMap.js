// A big test battlefield for the large battles work: today's maps laid side by side
// in a grid (4 across and 3 down is about 380 x 240 m), built in memory only. Spawns
// stay only in the far corners and every copy's points are kept (A1, B1, C1, A2 ...).
// It is not a map to play; it lets tests and tools/fps-bench-large.mjs measure bots,
// routes and rules on a battlefield the size the plan aims for.

export function tiledMapData(rules, cols = 4, rows = 3, order = ['ridge', 'colony', 'outpost', 'refinery']) {
  const maps = order.map((id) => rules.maps[id]);
  const first = maps[0];
  const w = first.grid[0].length, h = first.grid.length;
  const legend = {};
  for (const m of maps) Object.assign(legend, m.legend);
  const grid = [], ground = [], decks = [], walls = [], ladders = [], points = [];
  for (let j = 0; j < rows; j++) {
    for (let r = 0; r < h; r++) {
      let line = '';
      for (let i = 0; i < cols; i++) {
        const m = maps[(i + j * cols) % maps.length];
        let row = m.grid[r];
        // Spawns only in the far corners: the Legion's in the top-left copy, the Coalition's in the bottom-right.
        if (!(i === 0 && j === 0)) row = row.replaceAll('L', '.');
        if (!(i === cols - 1 && j === rows - 1)) row = row.replaceAll('K', '.');
        line += row;
      }
      grid.push(line);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let r = 0; r <= h; r++) {
      if (j > 0 && r === 0) continue;
      const line = [];
      for (let i = 0; i < cols; i++) {
        const m = maps[(i + j * cols) % maps.length];
        const g = m.ground?.[r] ?? new Array(w + 1).fill(0);
        line.push(...(i === 0 ? g : g.slice(1)));
      }
      ground.push(line);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const m = maps[(i + j * cols) % maps.length];
      const dc = i * w, dr = j * h, n = j * cols + i + 1;
      for (const d of m.decks ?? []) decks.push({ ...d, c: d.c + dc, r: d.r + dr });
      for (const x of m.walls ?? []) walls.push({ ...x, c: x.c + dc, r: x.r + dr });
      for (const l of m.ladders ?? []) ladders.push({ ...l, c: l.c + dc, r: l.r + dr });
      for (const p of m.points) points.push({ ...p, id: `${p.id}${n}`, x: p.x + dc * m.tile, z: p.z + dr * m.tile });
    }
  }
  return { ...first, nameKey: first.nameKey, maxTeamSize: 32, grid, ground, decks, walls, ladders, legend, points };
}

/** Rules with the tiled battlefield added as the map 'large-test'. */
export function withLargeMap(rules, cols, rows) {
  return { ...rules, maps: { ...rules.maps, 'large-test': tiledMapData(rules, cols, rows) } };
}
