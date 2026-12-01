// Code-drawn placeholder art (section 10.5): a base colour per terrain plus a
// seeded pixel pattern (grass tufts, hill bumps, forest trees, waves), so the
// map is readable and pleasant with no image files at all.
//
// Patterns use fxRandom (cosmetic), never the game's random stream.

import { fxRandom, idSeed } from '../fxRandom.js';

// Default colours by terrain role, used when the skin does not name one.
const DEFAULTS = {
  terrain: {
    grassland: '#6f9a3e', plains: '#a7a052', desert: '#dcc27c', tundra: '#8b9479', snow: '#e8eef0',
    coast: '#4d8db5', ocean: '#285e8c', lake: '#4f97b8', mountain: '#7b7268',
  },
  feature: { forest: '#2f5a2a', jungle: '#2d6b35', marsh: '#5f7d63', floodplain: '#8fa35a', oasis: '#3f9bb5', reef: '#e48c8c' },
  resource: { bonus: '#f4e6a1', luxury: '#c77dd8', strategic: '#c9c9c9' },
  // Graphics overhaul G3: the colours of everything else on the map (a skin's "placeholders.map" overrides any).
  map: {
    parchment: '#d8c59a', parchmentInk: '#6b5434', foam: '#e8f3f4', beach: '#d9c58c', snow: '#eef2f4',
    river: '#3f86ad', riverLight: '#8fc8df', road: '#7d5f35', roadStone: '#b7a27c', bridge: '#6b4a2b',
    ink: '#3b2a17', crop: '#d8c26a', spoil: '#8c7a62', timber: '#7a5530', metal: '#c2c7cc', fence: '#e3d6b8',
    bush: '#4c7a2c', stone: '#c4bdb1', hide: '#b08454',
  },
};

function hashColour(id) {
  const h = (idSeed(id) >>> 0) % 360;
  return `hsl(${h} 35% 50%)`;
}

export function placeholderColour(registry, group, id) {
  return registry.placeholders?.[group]?.[id] ?? DEFAULTS[group]?.[id] ?? hashColour(id);
}

/** Lighten (amount > 0) or darken (amount < 0) a #rrggbb colour (remembered, as the terrain asks for the same ones often). */
const SHADES = new Map();
export function shade(hex, amount) {
  const key = `${hex}|${amount}`;
  let out = SHADES.get(key);
  if (out === undefined) { out = shadeOf(hex, amount); SHADES.set(key, out); }
  return out;
}

function shadeOf(hex, amount) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amount)));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Is a point inside a pointy-top hex of `size` centred at the origin? */
function inside(x, y, size) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const w = (Math.sqrt(3) / 2) * size;
  return ax <= w - 0.5 && ay <= size - 0.5 && ay <= size - ax / Math.sqrt(3) - 0.5;
}

function dots(ctx, cx, cy, size, rand, count, colour, w = 1, h = 1) {
  ctx.fillStyle = colour;
  for (let n = 0; n < count; n += 1) {
    const x = Math.round((rand() * 2 - 1) * size);
    const y = Math.round((rand() * 2 - 1) * size);
    if (inside(x, y, size - 1)) ctx.fillRect(cx + x, cy + y, w, h);
  }
}

// K11: the Extrasolar War's ground, one small pixel motif per look (lit from the top left).
// Each draws on top of the terrain's base colour; `rand` is the tile's own cosmetic stream.
const px = (ctx, x, y, w, h, colour) => { ctx.fillStyle = colour; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
const LOOKS = {
  ice(ctx, cx, cy, size, base, rand) {
    dots(ctx, cx, cy, size, rand, 6, shade(base, 0.08), 2, 1);
    for (let n = 0; n < 2; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size; px(ctx, x, y, 3, 1, shade(base, -0.12)); px(ctx, x + 2, y + 1, 2, 1, shade(base, -0.12)); }
  },
  frozen(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 7, shade(base, 0.18)); dots(ctx, cx, cy, size, rand, 5, shade(base, -0.16), 2, 1); },
  seaice(ctx, cx, cy, size, base, rand) {
    for (let n = 0; n < 3; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size; px(ctx, x, y, 4, 2, shade(base, 0.1)); px(ctx, x, y + 2, 4, 1, shade(base, -0.15)); }
  },
  bergs(ctx, cx, cy, size, base, rand) {
    dots(ctx, cx, cy, size, rand, 3, shade(base, 0.1), 3, 1);
    const x = cx + (rand() - 0.5) * size * 0.8; const y = cy + (rand() - 0.5) * size * 0.8;
    px(ctx, x, y, 3, 2, '#dfe8ec'); px(ctx, x + 1, y - 1, 1, 1, '#f4f8fa'); px(ctx, x, y + 2, 3, 1, '#8fa6b0');
  },
  ash(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 10, shade(base, 0.07)); dots(ctx, cx, cy, size, rand, 8, shade(base, -0.09), 2, 1); },
  rust(ctx, cx, cy, size, base, rand) {
    for (let n = 0; n < 3; n += 1) { const y = cy + (rand() - 0.5) * size; const x = cx + (rand() - 0.5) * size * 0.6; px(ctx, x, y, 5, 1, shade(base, 0.08)); px(ctx, x + 1, y + 1, 4, 1, shade(base, -0.1)); }
  },
  alien(ctx, cx, cy, size, base, rand) {
    dots(ctx, cx, cy, size, rand, 8, shade(base, -0.1), 2, 1);
    // Burster pods: small glowing bulbs.
    for (let n = 0; n < 3; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size; if (inside(x - cx, y - cy, size - 1)) { px(ctx, x, y, 2, 2, '#c7d84a'); px(ctx, x, y, 1, 1, '#f2ff9a'); } }
  },
  urban(ctx, cx, cy, size, base, rand) { blocks(ctx, cx, cy, size, base, rand, 4, '#ffb24a'); },
  suburb(ctx, cx, cy, size, base, rand) { blocks(ctx, cx, cy, size, base, rand, 3, '#ffe08a'); },
  industrial(ctx, cx, cy, size, base, rand) {
    px(ctx, cx - 5, cy + 1, 10, 1, shade(base, -0.16));
    px(ctx, cx - 5, cy - 3, 10, 1, shade(base, -0.16));
    for (let n = 0; n < 2; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size * 0.6; px(ctx, x, y - 3, 2, 4, '#3d3633'); px(ctx, x, y - 3, 1, 1, '#d24a2a'); }
  },
  scrap(ctx, cx, cy, size, base, rand) {
    for (let n = 0; n < 5; n += 1) { const x = cx + (rand() - 0.5) * size * 1.2; const y = cy + (rand() - 0.5) * size; px(ctx, x, y, 2 + Math.floor(rand() * 2), 1, n % 2 ? '#8a7f74' : '#4a3f36'); }
  },
  rad(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 8, shade(base, -0.15), 2, 1); dots(ctx, cx, cy, size, rand, 4, '#d7f04a'); },
  farm(ctx, cx, cy, size, base) { for (let y = -4; y <= 4; y += 3) px(ctx, cx - 5, cy + y, 10, 1, shade(base, y % 2 ? 0.08 : -0.08)); },
  woodland(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 9, shade(base, 0.08)); dots(ctx, cx, cy, size, rand, 6, shade(base, -0.1)); },
  rainforest(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 10, shade(base, -0.1), 2, 1); },
  swamp(ctx, cx, cy, size, base, rand) {
    for (let n = 0; n < 3; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size * 0.8; px(ctx, x, y, 3, 1, '#4a6a74'); px(ctx, x + 1, y - 1, 1, 1, shade(base, 0.12)); }
  },
  highland(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 7, shade(base, 0.1)); dots(ctx, cx, cy, size, rand, 6, shade(base, -0.14), 2, 1); },
  beach(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 10, shade(base, 0.07)); dots(ctx, cx, cy, size, rand, 4, shade(base, -0.08)); },
  regolith(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 10, shade(base, 0.06)); dots(ctx, cx, cy, size, rand, 8, shade(base, -0.08)); },
  crater(ctx, cx, cy, size, base) {
    // A rim lit top left, shadow bottom right.
    px(ctx, cx - 3, cy - 3, 6, 1, shade(base, 0.14)); px(ctx, cx - 4, cy - 2, 1, 4, shade(base, 0.14));
    px(ctx, cx - 3, cy + 2, 6, 1, shade(base, -0.16)); px(ctx, cx + 3, cy - 2, 1, 4, shade(base, -0.16));
  },
  icefield(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 8, shade(base, 0.1), 2, 1); dots(ctx, cx, cy, size, rand, 4, shade(base, -0.1)); },
  terraces(ctx, cx, cy, size, base) { for (let k = 0; k < 4; k += 1) { px(ctx, cx - 5 + k, cy - 4 + k * 2, 10 - k * 2, 1, shade(base, 0.12)); px(ctx, cx - 5 + k, cy - 3 + k * 2, 10 - k * 2, 1, shade(base, -0.14)); } },
  canyon(ctx, cx, cy, size, base, rand) {
    let x = cx - 6;
    let y = cy + Math.round((rand() - 0.5) * 3);
    for (let k = 0; k < 6; k += 1) { px(ctx, x, y, 2, 2, shade(base, -0.22)); px(ctx, x, y - 1, 2, 1, shade(base, 0.1)); x += 2; y += Math.round((rand() - 0.5) * 2); }
  },
  rock(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 8, shade(base, 0.08)); dots(ctx, cx, cy, size, rand, 7, shade(base, -0.12), 2, 1); },
  seam(ctx, cx, cy, size, base, rand) {
    dots(ctx, cx, cy, size, rand, 6, shade(base, -0.1));
    let x = cx - 5;
    let y = cy + Math.round((rand() - 0.5) * 4);
    for (let k = 0; k < 5; k += 1) { px(ctx, x, y, 2, 1, '#c46ad8'); if (k % 2) px(ctx, x, y, 1, 1, '#f0c2ff'); x += 2; y += rand() < 0.5 ? 1 : -1; }
  },
  debris(ctx, cx, cy, size, base, rand) {
    px(ctx, cx - 6, cy, 12, 1, '#2f2b28');
    for (let n = 0; n < 4; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size * 0.7; px(ctx, x, y, 2, 2, n % 2 ? '#7a7066' : '#4a443e'); }
  },
  void(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 2, '#cfd6e6'); dots(ctx, cx, cy, size, rand, 2, '#5d6680'); },
  hangar(ctx, cx, cy, size, base) { px(ctx, cx - 5, cy - 1, 10, 1, '#d8b43a'); px(ctx, cx - 5, cy + 2, 10, 1, shade(base, -0.12)); px(ctx, cx - 1, cy - 4, 2, 8, shade(base, 0.08)); },
  corridor(ctx, cx, cy, size, base) { for (let x = -5; x <= 5; x += 2) px(ctx, cx + x, cy, 1, 1, shade(base, 0.12)); px(ctx, cx - 6, cy - 3, 12, 1, shade(base, -0.12)); px(ctx, cx - 6, cy + 3, 12, 1, shade(base, -0.12)); },
  reactor(ctx, cx, cy) { px(ctx, cx - 3, cy - 3, 6, 6, '#2b3b48'); px(ctx, cx - 2, cy - 2, 4, 4, '#5fc8e8'); px(ctx, cx - 1, cy - 1, 2, 2, '#e6fbff'); },
  quarters(ctx, cx, cy, size, base) { for (const [x, y] of [[-4, -3], [1, -3], [-4, 1], [1, 1]]) { px(ctx, cx + x, cy + y, 3, 2, shade(base, 0.1)); px(ctx, cx + x, cy + y + 2, 3, 1, shade(base, -0.12)); } },
  cargo(ctx, cx, cy, size, base, rand) {
    for (let n = 0; n < 3; n += 1) { const x = cx + (rand() - 0.5) * size; const y = cy + (rand() - 0.5) * size * 0.7; px(ctx, x, y, 3, 3, n % 2 ? '#8a6a3a' : '#6a7a4a'); px(ctx, x, y, 3, 1, shade(n % 2 ? '#8a6a3a' : '#6a7a4a', 0.12)); }
  },
  breach(ctx, cx, cy, size, base, rand) { dots(ctx, cx, cy, size, rand, 3, '#cfd6e6'); px(ctx, cx - 4, cy - 4, 2, 1, '#7a828c'); px(ctx, cx + 3, cy + 3, 2, 1, '#7a828c'); px(ctx, cx - 5, cy + 2, 1, 2, '#e0763a'); },
  shaft(ctx, cx, cy, size, base) { for (let y = -4; y <= 4; y += 2) px(ctx, cx - 2, cy + y, 4, 1, shade(base, y % 4 ? 0.1 : -0.12)); },
  bulkhead(ctx, cx, cy, size, base) { px(ctx, cx - 6, cy - 2, 12, 1, shade(base, 0.08)); px(ctx, cx - 6, cy + 2, 12, 1, shade(base, -0.08)); px(ctx, cx - 4, cy - 1, 1, 1, shade(base, 0.16)); px(ctx, cx + 3, cy - 1, 1, 1, shade(base, 0.16)); },
};

/** Little lit blocks of buildings, with a lit window or two (urban ground). */
function blocks(ctx, cx, cy, size, base, rand, n, window) {
  for (let k = 0; k < n; k += 1) {
    const x = Math.round(cx + (rand() - 0.5) * size * 1.1);
    const y = Math.round(cy + (rand() - 0.5) * size * 0.9);
    const w = 2 + Math.floor(rand() * 2);
    const h = 2 + Math.floor(rand() * 3);
    if (!inside(x - cx, y - cy, size - 2)) continue;
    px(ctx, x, y - h, w, h, shade(base, 0.12));
    px(ctx, x + w, y - h + 1, 1, h, shade(base, -0.18));
    if (rand() < 0.5) px(ctx, x, y - h + 1, 1, 1, window);
  }
}

/** Pattern for a base terrain. `tile` seeds the pattern so every tile differs but never changes. K11: `look` picks a motif. */
export function drawTerrainPattern(ctx, cx, cy, size, terrainId, role, base, tile, look = terrainId) {
  const rand = fxRandom(tile, idSeed(terrainId));
  if (LOOKS[look]) { LOOKS[look](ctx, cx, cy, size, base, rand); return; }
  if (role === 'ocean' || role === 'coast' || role === 'lake') {
    ctx.fillStyle = shade(base, 0.12);
    for (let n = 0; n < 3; n += 1) {
      const x = Math.round((rand() * 2 - 1) * size * 0.6);
      const y = Math.round((rand() * 2 - 1) * size * 0.6);
      ctx.fillRect(cx + x, cy + y, 3, 1);
    }
  } else if (role === 'mountain') {
    for (let n = 0; n < 2; n += 1) {
      const x = Math.round(cx + (n ? 3 : -4) + (rand() - 0.5) * 2);
      const y = Math.round(cy + (n ? 2 : -1));
      const h = n ? 6 : 8;
      for (let k = 0; k < h; k += 1) {
        ctx.fillStyle = shade(base, -0.12);
        ctx.fillRect(x - k, y - h + k + 3, k * 2 + 1, 1);
      }
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(x - 1, y - h + 3, 3, 2);
    }
  } else {
    dots(ctx, cx, cy, size, rand, 9, shade(base, 0.09));
    dots(ctx, cx, cy, size, rand, 7, shade(base, -0.1));
  }
}

export function drawFeature(ctx, cx, cy, size, featureId, colour, tile) {
  const rand = fxRandom(tile, idSeed(featureId));
  switch (featureId) {
    case 'forest':
    case 'jungle': {
      const count = featureId === 'jungle' ? 9 : 7;
      for (let n = 0; n < count; n += 1) {
        const x = Math.round(cx + (rand() * 2 - 1) * size * 0.62);
        const y = Math.round(cy + (rand() * 2 - 1) * size * 0.55);
        ctx.fillStyle = colour;
        ctx.fillRect(x - 1, y - 1, 3, 2);
        ctx.fillRect(x, y - 2, 1, 1);
        ctx.fillStyle = shade(colour, -0.12);
        ctx.fillRect(x, y + 1, 1, 1);
      }
      break;
    }
    case 'marsh':
      ctx.fillStyle = colour;
      for (let n = 0; n < 5; n += 1) ctx.fillRect(Math.round(cx + (rand() * 2 - 1) * size * 0.55), Math.round(cy + (rand() * 2 - 1) * size * 0.5), 3, 1);
      break;
    case 'floodplain':
      ctx.fillStyle = colour;
      for (let y = -4; y <= 4; y += 4) ctx.fillRect(cx - 5, cy + y, 10, 1);
      break;
    case 'oasis':
      ctx.fillStyle = colour;
      ctx.fillRect(cx - 2, cy - 1, 5, 3);
      ctx.fillStyle = '#2f7a3f';
      ctx.fillRect(cx - 4, cy - 3, 2, 2);
      ctx.fillRect(cx + 3, cy - 2, 2, 2);
      break;
    default:
      dots(ctx, cx, cy, size, rand, 6, colour, 2, 1);
  }
}
