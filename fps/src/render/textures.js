// Small painted textures for the shooter's buildings and props, drawn in code
// on canvases (no image files), with seeded noise so they never change.

import { fxRandom } from './fxRandom.js';

const cache = new Map();
// Another look can paint its own version of any texture (the Decay look does): it is given
// the texture's name and options and returns a canvas, or null to keep the standard one.
let painter = null;
/** Set (or clear) a painter for every texture made from now on. Presentation only. */
export function setPainter(fn) { painter = fn; cache.clear(); }

function speckle(g, s, r, alpha, n, light = false) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${alpha * r()})` : `rgba(0,0,0,${alpha * r()})`;
    const w = 1 + r() * 3;
    g.fillRect(r() * s, r() * s, w, w);
  }
}

function streaks(g, s, r, n, from = 0.5) {
  for (let i = 0; i < n; i++) {
    const x = r() * s, w = 1 + r() * 3, top = s * (from + r() * (1 - from) * 0.5);
    const grad = g.createLinearGradient(0, top, 0, s);
    grad.addColorStop(0, 'rgba(40,25,15,0)');
    grad.addColorStop(1, `rgba(40,25,15,${0.12 + r() * 0.18})`);
    g.fillStyle = grad;
    g.fillRect(x, top, w, s - top);
  }
}

function hazard(g, x, y, w, h, step = 10) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#e2b32c'; g.fillRect(x, y, w, h);
  g.fillStyle = '#1b1b1b';
  for (let i = -h; i < w + h; i += step * 2) {
    g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.lineTo(x + i + h + step, y); g.lineTo(x + i + step, y + h); g.closePath(); g.fill();
  }
  g.restore();
}

function rivets(g, s, xs, ys) {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (const x of xs) for (const y of ys) { g.beginPath(); g.arc(x * s, y * s, 1.6, 0, Math.PI * 2); g.fill(); }
}

function windowPane(g, x, y, w, h, lit) {
  g.fillStyle = '#2b2f35'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = '#9aa0a6'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (lit) {
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#ffe39a'); grad.addColorStop(1, '#f0a84a');
    g.fillStyle = grad;
  } else {
    const grad = g.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#7fa9c2'); grad.addColorStop(0.5, '#3d5566'); grad.addColorStop(1, '#22303a');
    g.fillStyle = grad;
  }
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(x + w * 0.1, y + h); g.lineTo(x + w * 0.45, y); g.lineTo(x + w * 0.6, y); g.lineTo(x + w * 0.25, y + h); g.fill();
  g.fillStyle = '#2b2f35'; g.fillRect(x + w / 2 - 1.5, y, 3, h);
}

const PAINT = {
  // Prefab wall panel, 2 m wide by 3.2 m tall (the texture is drawn tall).
  panel: (g, s, r, o) => {
    g.fillStyle = '#d8d4ca'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#cfcbc1' : '#dcd8cf'; g.fillRect(i * s / 2 + 3, 3, s / 2 - 6, s - 6); }
    g.fillStyle = '#a9a59c'; g.fillRect(s / 2 - 2, 0, 4, s); g.fillRect(0, 0, s, 4); g.fillRect(0, s - 4, s, 4);
    g.fillStyle = '#c8642c'; g.fillRect(0, s * 0.7, s, s * 0.06);
    g.fillStyle = '#7d3a1a'; g.fillRect(0, s * 0.76, s, 2);
    rivets(g, s, [0.03, 0.47, 0.53, 0.97], [0.05, 0.35, 0.65, 0.95]);
    if (o.kind === 'window') windowPane(g, s * 0.2, s * 0.22, s * 0.6, s * 0.3, o.lit);
    if (o.kind === 'door') {
      hazard(g, s * 0.22, s * 0.3, s * 0.56, s * 0.7, 8);
      g.fillStyle = '#4a5058'; g.fillRect(s * 0.27, s * 0.35, s * 0.46, s * 0.65);
      g.fillStyle = '#383d44'; g.fillRect(s * 0.27, s * 0.62, s * 0.46, 3);
      g.fillStyle = o.lit ? '#ffcf6a' : '#8fb6c9'; g.fillRect(s * 0.42, s * 0.4, s * 0.16, s * 0.12);
      g.fillStyle = '#d0452f'; g.fillRect(s * 0.62, s * 0.3 - 10, 8, 6);
    }
    if (o.kind === 'vent') {
      g.fillStyle = '#5b6067'; g.fillRect(s * 0.3, s * 0.25, s * 0.4, s * 0.22);
      g.fillStyle = '#2c2f33'; for (let y = 0; y < 6; y++) g.fillRect(s * 0.32, s * 0.27 + y * s * 0.033, s * 0.36, 3);
      g.fillStyle = '#e2b32c'; g.font = `bold ${s * 0.06}px sans-serif`; g.fillText(`${(o.n % 9) + 1}-0${(o.n % 7) + 2}`, s * 0.08, s * 0.62);
    }
    streaks(g, s, r, 14, 0.6);
    speckle(g, s, r, 0.1, 500);
  },
  roof: (g, s, r) => { g.fillStyle = '#5d5f60'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.25, 1600); speckle(g, s, r, 0.08, 600, true); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(2, 2, s - 4, s - 4); },
  trim: (g, s, r) => { g.fillStyle = '#8d8a84'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.15, 300); },
  hazard: (g, s) => hazard(g, 0, 0, s, s, s / 8),
  corr: (g, s, r) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 10) {
      const grad = g.createLinearGradient(x, 0, x + 10, 0);
      grad.addColorStop(0, '#f4f4f4'); grad.addColorStop(0.5, '#bdbdbd'); grad.addColorStop(1, '#f4f4f4');
      g.fillStyle = grad; g.fillRect(x, 0, 10, s);
    }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, s, 6); g.fillRect(0, s - 6, s, 6);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `bold ${s * 0.09}px sans-serif`; g.fillText('FC 40-' + Math.floor(r() * 900 + 100), s * 0.1, s * 0.2);
    streaks(g, s, r, 10, 0.3); speckle(g, s, r, 0.18, 400);
  },
  containerEnd: (g, s, r) => {
    g.fillStyle = '#eee'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#c9c9c9'; g.fillRect(4, 4, s / 2 - 6, s - 8); g.fillRect(s / 2 + 2, 4, s / 2 - 6, s - 8);
    g.fillStyle = '#7a7a7a';
    for (const x of [0.18, 0.32, 0.68, 0.82]) g.fillRect(x * s - 2, 6, 4, s - 12);
    for (const x of [0.18, 0.32, 0.68, 0.82]) { g.fillRect(x * s - 6, s * 0.5, 12, 6); }
    streaks(g, s, r, 8, 0.3); speckle(g, s, r, 0.18, 300);
  },
  crate: (g, s, r, o) => {
    g.fillStyle = o.tone ?? '#6d7059'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = s * 0.05; g.strokeRect(s * 0.04, s * 0.04, s * 0.92, s * 0.92);
    g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(s * 0.1, s * 0.1); g.lineTo(s * 0.9, s * 0.9); g.stroke();
    g.fillStyle = '#e2b32c'; g.fillRect(s * 0.58, s * 0.12, s * 0.28, s * 0.09);
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = `bold ${s * 0.1}px sans-serif`; g.fillText('AMMO', s * 0.12, s * 0.86);
    g.fillStyle = '#333'; g.fillRect(s * 0.44, s * 0.02, s * 0.12, s * 0.05);
    speckle(g, s, r, 0.2, 400);
  },
  concrete: (g, s, r) => { g.fillStyle = '#b8b2a6'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.16, 900); speckle(g, s, r, 0.06, 300, true); },
  barrier: (g, s, r) => {
    g.fillStyle = '#bdb6a8'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.16, 900);
    hazard(g, 0, s * 0.3, s, s * 0.14, s / 14);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, s - 6, s, 6);
  },
  tank: (g, s, r) => {
    g.fillStyle = '#d2cdc2'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#b6afa3'; for (let y = 0; y < s; y += s / 6) g.fillRect(0, y, s, 3);
    hazard(g, 0, s * 0.82, s, s * 0.07, s / 24);
    g.fillStyle = '#c8642c'; g.fillRect(0, s * 0.12, s, s * 0.05);
    g.fillStyle = '#3d4148'; g.font = `bold ${s * 0.09}px sans-serif`; g.fillText('FUEL', s * 0.08, s * 0.4); g.fillText('FUEL', s * 0.58, s * 0.4);
    streaks(g, s, r, 20, 0.2); speckle(g, s, r, 0.12, 600);
  },
  hallWall: (g, s, r) => {
    g.fillStyle = '#8f9496'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 8) { g.fillStyle = x % 16 ? '#848a8c' : '#9ba0a2'; g.fillRect(x, 0, 8, s); }
    g.fillStyle = '#5a6064'; g.fillRect(0, s * 0.5 - 3, s, 6);
    for (let x = 6; x < s; x += s / 4) windowPane(g, x + 4, s * 0.1, s / 4 - 20, s * 0.14, false);
    g.fillStyle = 'rgba(90,40,20,0.35)';
    for (let i = 0; i < 6; i++) g.fillRect(r() * s, s * 0.55 + r() * s * 0.3, 2 + r() * 4, s * 0.15);
    streaks(g, s, r, 24, 0.25); speckle(g, s, r, 0.12, 800);
  },
  hallWallLit: (g, s, r) => {
    PAINT.hallWall(g, s, r);
    for (let x = 6; x < s; x += s / 4) windowPane(g, x + 4, s * 0.1, s / 4 - 20, s * 0.14, true);
  },
  rollerDoor: (g, s, r) => {
    hazard(g, 0, 0, s, s, s / 10);
    g.fillStyle = '#6c7174'; g.fillRect(s * 0.08, s * 0.08, s * 0.84, s * 0.92);
    for (let y = s * 0.08; y < s; y += 7) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(s * 0.08, y, s * 0.84, 2); }
    speckle(g, s, r, 0.15, 300);
  },
  olive: (g, s, r) => {
    g.fillStyle = '#4c5638'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 2, s); }
    for (let y = 0; y < s; y += s / 4) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y, s, 3); }
    speckle(g, s, r, 0.2, 700);
  },
  habWall: (g, s, r, o) => {
    g.fillStyle = '#3a3d40'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#2d3033'; g.fillRect(0, 0, s, s * 0.08);
    hazard(g, 0, s * 0.9, s, s * 0.1, s / 16);
    for (const x of [0.15, 0.6]) {
      g.fillStyle = '#1c1e20'; g.fillRect(s * x - 3, s * 0.3 - 3, s * 0.25 + 6, s * 0.22 + 6);
      g.fillStyle = o.lit ? '#ffc35a' : '#e0b45a'; g.fillRect(s * x, s * 0.3, s * 0.25, s * 0.22);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(s * x, s * 0.3 + s * 0.11, s * 0.25, 2);
    }
    speckle(g, s, r, 0.15, 500);
  },
  ruin: (g, s, r) => {
    g.fillStyle = '#9b968a'; g.fillRect(0, 0, s, s);
    speckle(g, s, r, 0.2, 1200);
    g.strokeStyle = 'rgba(40,35,30,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      let x = r() * s, y = r() * s;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += r() * 25; g.lineTo(x, y); }
      g.stroke();
    }
    const grad = g.createRadialGradient(s * 0.7, s * 0.3, 2, s * 0.7, s * 0.3, s * 0.4);
    grad.addColorStop(0, 'rgba(20,18,16,0.7)'); grad.addColorStop(1, 'rgba(20,18,16,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, s * 0.5, s, 3);
  },
  sandbag: (g, s, r) => {
    g.fillStyle = '#9c8a62'; g.fillRect(0, 0, s, s);
    const rowH = s / 4;
    for (let row = 0; row < 4; row++) {
      for (let x = (row % 2) * -s / 6; x < s; x += s / 3) {
        const grad = g.createRadialGradient(x + s / 6, row * rowH + rowH * 0.4, 2, x + s / 6, row * rowH + rowH / 2, s / 5);
        grad.addColorStop(0, '#b3a174'); grad.addColorStop(1, '#6e5f40');
        g.fillStyle = grad;
        g.beginPath(); g.ellipse(x + s / 6, row * rowH + rowH / 2, s / 6 - 2, rowH / 2 - 2, 0, 0, Math.PI * 2); g.fill();
      }
    }
    speckle(g, s, r, 0.15, 600);
  },
  armour: (g, s, r) => {
    g.fillStyle = '#3f453a'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) g.strokeRect(i * s / 4 + 2, 2, s / 4 - 4, s - 4);
    rivets(g, s, [0.06, 0.19, 0.31, 0.44, 0.56, 0.69, 0.81, 0.94], [0.08, 0.92]);
    speckle(g, s, r, 0.2, 600); speckle(g, s, r, 0.05, 300, true);
  },
  metal: (g, s, r) => { g.fillStyle = '#6a6e72'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.2, 700); speckle(g, s, r, 0.06, 200, true); },
  rust: (g, s, r) => { g.fillStyle = '#7a4a2c'; g.fillRect(0, 0, s, s); speckle(g, s, r, 0.3, 900); speckle(g, s, r, 0.12, 500, true); },
  solar: (g, s) => {
    g.fillStyle = '#0f1a2c'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) {
      const grad = g.createLinearGradient(0, y * s / 4, 0, (y + 1) * s / 4);
      grad.addColorStop(0, '#2c4a78'); grad.addColorStop(1, '#16243e');
      g.fillStyle = grad; g.fillRect(x * s / 6 + 2, y * s / 4 + 2, s / 6 - 4, s / 4 - 4);
    }
    g.strokeStyle = '#b8c0c8'; g.lineWidth = 3; g.strokeRect(1, 1, s - 2, s - 2);
  },
  ground: (g, s, r, o) => {
    g.fillStyle = o.base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = r() < 0.6 ? hexA(o.speck, 0.18 * r()) : `rgba(255,240,220,${0.07 * r()})`;
      const w = 1 + r() * 4;
      g.fillRect(r() * s, r() * s, w, w * (0.5 + r()));
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = hexA(o.speck, 0.25); g.beginPath(); g.arc(r() * s, r() * s, 1 + r() * 3, 0, Math.PI * 2); g.fill(); }
  },
};

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

/** A texture by name; options pick a variant (a window, a door, lit at night, a tint). */
export function texture(name, opts = {}, size = 256) {
  const key = `${name}:${JSON.stringify(opts)}:${size}`;
  if (cache.has(key)) return cache.get(key);
  let c = painter?.(name, opts) ?? null;
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    let seed = 17;
    for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    PAINT[name](g, size, fxRandom(seed >>> 0), opts);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
