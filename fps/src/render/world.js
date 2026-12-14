// Builds the 3D colony from the map grid: ground painted from the tiles, then
// prefab walls, containers, crates, solar panels, barriers, silos and domes,
// all drawn in code (no model files). Textures are small canvases with noise,
// the way Arkside's terrain kit makes them. Presentation only.

import { fxRandom } from './fxRandom.js';

const textures = new Map();

function canvasTex(name, size, paint) {
  if (textures.has(name)) return textures.get(name);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  paint(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  textures.set(name, t);
  return t;
}

function noise(g, s, alpha, n, rnd, light = false) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${alpha * rnd()})` : `rgba(0,0,0,${alpha * rnd()})`;
    const w = 1 + rnd() * 3;
    g.fillRect(rnd() * s, rnd() * s, w, w);
  }
}

const TEX = {
  prefab: (g, s, r) => {
    g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#c4c0b7';
    for (let x = 0; x < s; x += s / 4) g.fillRect(x, 0, 2, s);
    g.fillStyle = '#c8642c'; g.fillRect(0, s * 0.66, s, s * 0.08);
    g.fillStyle = '#3c4148'; g.fillRect(s * 0.3, s * 0.2, s * 0.4, s * 0.18);
    g.fillStyle = '#8fb6c9'; g.fillRect(s * 0.32, s * 0.22, s * 0.36, s * 0.14);
    noise(g, s, 0.12, 260, r);
  },
  corr: (g, s, r) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 8) { g.fillStyle = x % 16 ? '#d8d8d8' : '#fff'; g.fillRect(x, 0, 8, s); }
    noise(g, s, 0.15, 200, r);
  },
  crate: (g, s, r) => {
    g.fillStyle = '#6d7059'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#4e5140'; g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6);
    g.beginPath(); g.moveTo(6, 6); g.lineTo(s - 6, s - 6); g.stroke();
    g.fillStyle = '#e0a13a'; g.fillRect(s * 0.62, s * 0.12, s * 0.24, s * 0.1);
    noise(g, s, 0.2, 200, r);
  },
  concrete: (g, s, r) => { g.fillStyle = '#b8b2a6'; g.fillRect(0, 0, s, s); noise(g, s, 0.16, 300, r); },
  silo: (g, s, r) => {
    g.fillStyle = '#cfcac0'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#b5aea2'; for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 2);
    g.fillStyle = '#c8642c'; g.fillRect(0, s * 0.1, s, 6);
    noise(g, s, 0.12, 200, r);
  },
  solar: (g, s) => {
    g.fillStyle = '#1d2c44'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#6d86a8'; g.lineWidth = 2;
    for (let i = 0; i <= s; i += s / 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
  },
  rock: (g, s, r) => { g.fillStyle = '#8a5a3c'; g.fillRect(0, 0, s, s); noise(g, s, 0.3, 500, r); noise(g, s, 0.15, 200, r, true); },
  dust: (g, s, r) => { g.fillStyle = '#b07a52'; g.fillRect(0, 0, s, s); noise(g, s, 0.18, 900, r); noise(g, s, 0.08, 400, r, true); },
};

function tex(name, size = 128) {
  const r = fxRandom(name.length * 977 + 13);
  return canvasTex(name, size, (g, s) => TEX[name](g, s, r));
}

/** The floor of the map: one canvas painted tile by tile. */
function floorTexture(map, colours) {
  const px = 24;
  const c = document.createElement('canvas');
  c.width = map.w * px; c.height = map.h * px;
  const g = c.getContext('2d');
  const r = fxRandom(7);
  g.fillStyle = '#b07a52'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < map.w * map.h * 6; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(60,30,15,${0.12 * r()})` : `rgba(255,220,180,${0.08 * r()})`;
    g.fillRect(r() * c.width, r() * c.height, 1 + r() * 5, 1 + r() * 5);
  }
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      const kind = map.kinds[row * map.w + col];
      const x = col * px, y = row * px;
      if (kind === 'road') { g.fillStyle = 'rgba(70,58,48,0.55)'; g.fillRect(x, y, px, px); }
      if (kind === 'pad') { g.fillStyle = '#8c8880'; g.fillRect(x, y, px, px); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(x + 0.5, y + 0.5, px - 1, px - 1); }
      if (kind === 'spawn') {
        const team = map.grid[row][col] === 'L' ? 0 : 1;
        g.fillStyle = colours[team]; g.globalAlpha = 0.25; g.fillRect(x, y, px, px); g.globalAlpha = 1;
      }
    }
  }
  // Landing pad ring and letter.
  const pads = [];
  map.kinds.forEach((k, i) => { if (k === 'pad') pads.push(i); });
  if (pads.length) {
    let minC = 1e9, maxC = -1, minR = 1e9, maxR = -1;
    for (const i of pads) { const cc = i % map.w, rr = (i - cc) / map.w; minC = Math.min(minC, cc); maxC = Math.max(maxC, cc); minR = Math.min(minR, rr); maxR = Math.max(maxR, rr); }
    const cx = (minC + maxC + 1) / 2 * px, cy = (minR + maxR + 1) / 2 * px;
    const rad = Math.min(maxC - minC + 1, maxR - minR + 1) * px * 0.42;
    g.strokeStyle = '#e8c33a'; g.lineWidth = px * 0.4;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8c33a'; g.font = `bold ${rad}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('H', cx, cy);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

export function buildWorld(scene, map, colours) {
  const t = map.tile;
  const group = new THREE.Group();
  scene.add(group);

  // Sky, fog and light (sun from the north west, the "top left" of the map).
  const sky = new THREE.Color('#d8a47c');
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 70, 220);
  scene.add(new THREE.HemisphereLight('#ffe3c4', '#6b4a33', 0.75));
  const sun = new THREE.DirectionalLight('#fff1dc', 0.85);
  sun.position.set(-40, 70, -30);
  sun.target.position.set(map.width / 2, 0, map.depth / 2);
  sun.position.add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 220;
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  // Ground: a wide plain, the painted map on top.
  const dust = tex('dust', 256);
  dust.repeat.set(60, 60);
  const plain = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ map: dust }));
  plain.rotation.x = -Math.PI / 2;
  plain.position.set(map.width / 2, -0.02, map.depth / 2);
  plain.receiveShadow = true;
  group.add(plain);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.width, map.depth), new THREE.MeshLambertMaterial({ map: floorTexture(map, colours) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(map.width / 2, 0, map.depth / 2);
  floor.receiveShadow = true;
  group.add(floor);

  const r = fxRandom(42);
  const boxes = { prefab: [], container: [], crate: [], solar: [], barrier: [], silo: [] };
  const domeTiles = new Set();
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      const kind = map.kinds[row * map.w + col];
      if (kind === 'dome') domeTiles.add(row * map.w + col);
      else if (boxes[kind]) boxes[kind].push({ col, row, h: map.heights[row * map.w + col] });
    }
  }
  const at = (b) => [(b.col + 0.5) * t, (b.row + 0.5) * t];
  const solid = (geo, mat, list, place) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    list.forEach((b, i) => {
      const o = place(b, i);
      p.set(o.x, o.y, o.z);
      q.setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, 0));
      s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (o.colour && mesh.setColorAt) mesh.setColorAt(i, new THREE.Color(o.colour));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };

  const prefabTex = tex('prefab');
  solid(new THREE.BoxGeometry(t, 3.2, t), [
    new THREE.MeshLambertMaterial({ map: prefabTex }), new THREE.MeshLambertMaterial({ map: prefabTex }),
    new THREE.MeshLambertMaterial({ color: '#8d8a84' }), new THREE.MeshLambertMaterial({ color: '#8d8a84' }),
    new THREE.MeshLambertMaterial({ map: prefabTex }), new THREE.MeshLambertMaterial({ map: prefabTex }),
  ], boxes.prefab, (b) => { const [x, z] = at(b); return { x, y: 1.6, z }; });

  const containerColours = ['#a4462c', '#2f6e8a', '#c98a2a', '#4f6b3a', '#7a7f86'];
  solid(new THREE.BoxGeometry(t, 2.6, t), new THREE.MeshLambertMaterial({ map: tex('corr') }), boxes.container, (b) => {
    const [x, z] = at(b);
    const group = Math.floor(b.col / 2) * 31 + Math.floor(b.row / 2) * 17;
    return { x, y: 1.3, z, colour: containerColours[group % containerColours.length] };
  });

  solid(new THREE.BoxGeometry(t * 0.92, 1.0, t * 0.92), new THREE.MeshLambertMaterial({ map: tex('crate') }), boxes.crate, (b) => {
    const [x, z] = at(b); return { x, y: 0.5, z, ry: (r() - 0.5) * 0.3 };
  });

  // Solar panels: a tilted dark panel on a post.
  solid(new THREE.BoxGeometry(t * 0.95, 0.08, t * 0.8), new THREE.MeshLambertMaterial({ map: tex('solar') }), boxes.solar, (b) => {
    const [x, z] = at(b); return { x, y: 0.8, z, rx: -0.45 };
  });
  solid(new THREE.BoxGeometry(0.12, 0.8, 0.12), new THREE.MeshLambertMaterial({ color: '#5a5d62' }), boxes.solar, (b) => {
    const [x, z] = at(b); return { x, y: 0.4, z };
  });

  // Barriers run along their neighbours.
  const isKind = (c, rr, k) => c >= 0 && rr >= 0 && c < map.w && rr < map.h && map.kinds[rr * map.w + c] === k;
  solid(new THREE.BoxGeometry(t, 1.0, 0.7), new THREE.MeshLambertMaterial({ map: tex('concrete') }), boxes.barrier, (b) => {
    const [x, z] = at(b);
    const alongX = isKind(b.col - 1, b.row, 'barrier') || isKind(b.col + 1, b.row, 'barrier');
    return { x, y: 0.5, z, ry: alongX ? 0 : Math.PI / 2 };
  });

  // Silos.
  const siloMat = new THREE.MeshLambertMaterial({ map: tex('silo') });
  for (const b of boxes.silo) {
    const [x, z] = at(b);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.48, t * 0.5, b.h, 14), siloMat);
    body.position.set(x, b.h / 2, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(t * 0.5, 1.1, 14), new THREE.MeshLambertMaterial({ color: '#8d8a84' }));
    cap.position.set(x, b.h + 0.55, z);
    body.castShadow = body.receiveShadow = cap.castShadow = true;
    group.add(body, cap);
  }

  // Domes: one per block of dome tiles.
  const domeMat = new THREE.MeshLambertMaterial({ color: '#e6e2d8' });
  const ringMat = new THREE.MeshLambertMaterial({ color: '#c8642c' });
  const seen = new Set();
  for (const start of domeTiles) {
    if (seen.has(start)) continue;
    const stack = [start], cells = [];
    seen.add(start);
    while (stack.length) {
      const k = stack.pop(); cells.push(k);
      const c = k % map.w, rr = (k - c) / map.w;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = (rr + dr) * map.w + c + dc;
        if (domeTiles.has(nk) && !seen.has(nk) && c + dc >= 0 && c + dc < map.w) { seen.add(nk); stack.push(nk); }
      }
    }
    let minC = 1e9, maxC = -1, minR = 1e9, maxR = -1;
    for (const k of cells) { const c = k % map.w, rr = (k - c) / map.w; minC = Math.min(minC, c); maxC = Math.max(maxC, c); minR = Math.min(minR, rr); maxR = Math.max(maxR, rr); }
    const cx = (minC + maxC + 1) / 2 * t, cz = (minR + maxR + 1) / 2 * t;
    const rad = Math.min(maxC - minC + 1, maxR - minR + 1) * t * 0.6;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 1.3, 24), domeMat);
    base.position.set(cx, 0.65, cz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, 0.18, 24), ringMat);
    ring.position.set(cx, 1.2, cz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    cap.position.set(cx, 1.3, cz);
    cap.scale.y = 0.85;
    for (const m of [base, ring, cap]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  }

  // Cliffs and far hills round the edge, so the map has a horizon.
  const rockMat = new THREE.MeshLambertMaterial({ map: tex('rock') });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rocks = [];
  const per = (len) => Math.ceil(len / 4.5);
  for (let i = 0; i <= per(map.width); i++) rocks.push([i * 4.5, -3], [i * 4.5, map.depth + 3]);
  for (let i = 0; i <= per(map.depth); i++) rocks.push([-3, i * 4.5], [map.width + 3, i * 4.5]);
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  const m = new THREE.Matrix4();
  rocks.forEach(([x, z], i) => {
    const s = 3 + r() * 2.5;
    m.compose(new THREE.Vector3(x, s * 0.5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), new THREE.Vector3(s, s * (1 + r()), s));
    rockMesh.setMatrixAt(i, m);
  });
  rockMesh.castShadow = rockMesh.receiveShadow = true;
  group.add(rockMesh);
  const hillMat = new THREE.MeshLambertMaterial({ color: '#9c6a4c' });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const d = 140 + r() * 40;
    const h = 18 + r() * 30;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(25 + r() * 20, h, 6), hillMat);
    hill.position.set(map.width / 2 + Math.cos(a) * d, h / 2 - 2, map.depth / 2 + Math.sin(a) * d);
    hill.rotation.y = r() * 3;
    group.add(hill);
  }
  return group;
}

/** Capture point markers: a ring on the ground, a pole with a flag and a letter. */
export function buildPoints(scene, points, neutral) {
  return points.map((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(p.r - 0.25, p.r, 48), new THREE.MeshBasicMaterial({ color: neutral, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6), new THREE.MeshLambertMaterial({ color: '#d0d0d0' }));
    pole.position.y = 2.1;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshLambertMaterial({ color: neutral, side: THREE.DoubleSide }));
    flag.position.set(0.62, 3.7, 0);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const cg = c.getContext('2d');
    cg.fillStyle = 'rgba(0,0,0,0.55)'; cg.beginPath(); cg.arc(32, 32, 30, 0, Math.PI * 2); cg.fill();
    cg.fillStyle = '#fff'; cg.font = 'bold 40px sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(p.id, 32, 34);
    const letter = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    letter.position.y = 5.2; letter.scale.set(1.4, 1.4, 1);
    letter.renderOrder = 5;
    g.add(ring, pole, flag, letter);
    scene.add(g);
    return { group: g, ring, flag, letter, id: p.id };
  });
}
