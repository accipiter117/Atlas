// Things drawn fresh each frame on top of the terrain: the hex grid and
// markers (start positions in the dev viewer, later selection and paths).

import { crispFrame } from '../art/crispScale.js';
import { HEX_SCREEN, ART_SCALE, cornerOffsets, edgeCorners, tileCentre, tracePath } from '../hexDraw.js';
import { DIST_W, DIST_H, DIST_BASE } from '../art/districtArt.js';
import { drawIcon } from '../art/icons.js';

export function drawGrid(ctx, map, cam, view) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom);
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.22)';
  ctx.lineWidth = 1;
  const rowH = HEX_SCREEN * 1.5;
  const r0 = Math.max(0, Math.floor(view.y / rowH) - 1);
  const r1 = Math.min(map.height - 1, Math.ceil((view.y + view.h) / rowH) + 1);
  const colW = HEX_SCREEN * Math.sqrt(3);
  const c0 = Math.max(0, Math.floor(view.x / colW) - 1);
  const c1 = Math.min(map.width - 1, Math.ceil((view.x + view.w) / colW) + 1);
  ctx.beginPath();
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const p = tileCentre(map, r * map.width + c);
      const x = (p.x - cam.x) * cam.zoom;
      const y = (p.y - cam.y) * cam.zoom;
      ctx.moveTo(x + corners[0].x, y + corners[0].y);
      for (let k = 1; k < 6; k += 1) ctx.lineTo(x + corners[k].x, y + corners[k].y);
      ctx.closePath();
    }
  }
  ctx.stroke();
}

export function drawMarkers(ctx, map, cam, tiles, colour = '#ffffff') {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.82);
  tiles.forEach((i, n) => {
    const p = tileCentre(map, i);
    const x = (p.x - cam.x) * cam.zoom;
    const y = (p.y - cam.y) * cam.zoom;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111';
    tracePath(ctx, x, y, corners);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = `bold ${Math.round(14 * Math.max(cam.zoom, 0.7))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(String(n + 1), x, y);
  });
}

/** Outline one tile (hover, selection target). */
export function drawTileOutline(ctx, map, cam, tile, colour, width = 2) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.94);
  const p = tileCentre(map, tile);
  tracePath(ctx, (p.x - cam.x) * cam.zoom, (p.y - cam.y) * cam.zoom, corners);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

/**
 * A planned path: a line from the unit through each tile, with a numbered
 * badge where each turn ends ("1" is the end of this turn).
 */
export function drawPath(ctx, map, cam, from, plan) {
  if (!plan) return;
  const pts = [from, ...plan.tiles].map((t) => {
    const p = tileCentre(map, t);
    return { x: (p.x - cam.x) * cam.zoom, y: (p.y - cam.y) * cam.zoom };
  });
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // A route through the fog is a guess (plan.fog): dashed, and its turn counts end in "?".
  const guess = plan.fog === true;
  for (const [w, colour] of [[6, 'rgba(0,0,0,0.45)'], [3, '#fff3b0']]) {
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.lineWidth = w * Math.max(0.7, cam.zoom);
    ctx.strokeStyle = colour;
    ctx.setLineDash(guess ? [7 * Math.max(0.7, cam.zoom), 6 * Math.max(0.7, cam.zoom)] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const r = 11 * Math.max(0.8, cam.zoom);
  plan.tiles.forEach((t, k) => {
    const endsTurn = k === plan.tiles.length - 1 || plan.turns[k + 1] > plan.turns[k];
    if (!endsTurn) return;
    const p = pts[k + 1];
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2430';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff3b0';
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.font = `bold ${Math.round(r * 1.15)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${plan.turns[k] + 1}${guess ? '?' : ''}`, p.x, p.y + 0.5);
  });
}

/**
 * The front line (phase 19): each land tile tinted towards the side that holds
 * it (stronger the firmer its control), a bold line where control changes
 * hands, and each site as a marker in its holder's colour with its letter.
 * front: { control, sites, colours: [side 0, side 1], letters: { siteId: 'F' } }.
 */
export function drawFront(ctx, map, cam, view, front, nbs) {
  if (!front) return;
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.98);
  const rowH = HEX_SCREEN * 1.5;
  const colW = HEX_SCREEN * Math.sqrt(3);
  const r0 = Math.max(0, Math.floor(view.y / rowH) - 1);
  const r1 = Math.min(map.height - 1, Math.ceil((view.y + view.h) / rowH) + 1);
  const c0 = Math.max(0, Math.floor(view.x / colW) - 1);
  const c1 = Math.min(map.width - 1, Math.ceil((view.x + view.w) / colW) + 1);
  const { control } = front;
  const sideOf = (v) => (v > 0 ? 0 : v < 0 ? 1 : null);
  // Tiles grouped by side and by five strengths, each group filled as one shape, so
  // neighbouring hexes join without the seams that read as a grid (graphics overhaul G3).
  const full = cornerOffsets(HEX_SCREEN * cam.zoom);
  const groups = new Map();
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * map.width + c;
      const v = control[i] ?? 0;
      if (!v) continue;
      const key = `${sideOf(v)}|${Math.min(4, Math.floor(Math.abs(v) / 20))}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    }
  }
  for (const [key, tiles] of groups) {
    const [side, level] = key.split('|').map(Number);
    ctx.globalAlpha = 0.08 + ((level + 0.5) / 5) * 0.2;
    ctx.fillStyle = front.colours[side];
    ctx.beginPath();
    for (const i of tiles) {
      const p = tileCentre(map, i);
      const x = (p.x - cam.x) * cam.zoom;
      const y = (p.y - cam.y) * cam.zoom;
      ctx.moveTo(x + full[0].x, y + full[0].y);
      for (let k = 1; k < 6; k += 1) ctx.lineTo(x + full[k].x, y + full[k].y);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The line itself: every edge between tiles held by different sides.
  ctx.strokeStyle = '#f4ecd8';
  ctx.lineWidth = Math.max(2, 3.5 * cam.zoom);
  ctx.lineCap = 'round';
  ctx.setLineDash([Math.max(4, 8 * cam.zoom), Math.max(3, 5 * cam.zoom)]);
  ctx.beginPath();
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * map.width + c;
      const s = sideOf(control[i] ?? 0);
      if (s === null) continue;
      const p = tileCentre(map, i);
      const x = (p.x - cam.x) * cam.zoom;
      const y = (p.y - cam.y) * cam.zoom;
      for (let d = 0; d < 3; d += 1) {
        const j = nbs[i][d];
        if (j < 0) continue;
        const o = sideOf(control[j] ?? 0);
        if (o === null || o === s) continue;
        const [a, b] = edgeCorners(d);
        ctx.moveTo(x + corners[a].x, y + corners[a].y);
        ctx.lineTo(x + corners[b].x, y + corners[b].y);
      }
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Sites.
  const size = Math.max(10, 16 * cam.zoom);
  ctx.font = `bold ${Math.round(size * 0.7)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of Object.values(front.sites ?? {})) {
    const p = tileCentre(map, s.tile);
    const x = (p.x - cam.x) * cam.zoom;
    const y = (p.y - cam.y) * cam.zoom - size * 0.9;
    ctx.fillStyle = s.owner === null || s.owner === undefined ? '#d8d2c0' : front.colours[s.owner];
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.strokeRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = '#111';
    ctx.fillText(front.letters?.[s.site] ?? '?', x, y + 1);
  }
}

/**
 * Resources (graphics overhaul G5, docs/OVERHAUL.md 4.5): a small round token with the
 * resource's icon (assets/icons.svg, "res-<id>"), at the bottom right of its hex, at screen
 * resolution so it stays crisp at any zoom. Without the icon, a gem in the class's colour.
 */
export function drawResources(ctx, map, cam, view, atlas, classColour, forge = null) {
  const rowH = HEX_SCREEN * 1.5;
  const colW = HEX_SCREEN * Math.sqrt(3);
  const r0 = Math.max(0, Math.floor(view.y / rowH) - 1);
  const r1 = Math.min(map.height - 1, Math.ceil((view.y + view.h) / rowH) + 1);
  const c0 = Math.max(0, Math.floor(view.x / colW) - 1);
  const c1 = Math.min(map.width - 1, Math.ceil((view.x + view.w) / colW) + 1);
  const z = cam.zoom;
  const r = Math.max(6, Math.round(10 * Math.min(1.4, z)));
  for (let row = r0; row <= r1; row += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = row * map.width + c;
      if (map.resource[i] < 0 || map.terrain[i] < 0) continue;
      const id = map.resourceIds[map.resource[i]];
      const p = tileCentre(map, i);
      // The resource's objects stand round the hex (hidden once improved: the improvement shows it), a few of
      // them scattered by the skin's layout (art/forgeArt.js resourceSpots), clear of the centre for units.
      const sprite = forge?.sprite(id, map.improvement?.[i] >= 0);
      if (sprite) {
        const a = sprite.index.anims.idle ?? sprite.index.anims.walk;
        ctx.imageSmoothingEnabled = false;
        for (const s of forge.spots(id, i)) {
          // Shrunk once, cleanly, at a size rounded to 2 percent steps (art/crispScale.js), with a pixel of ink round it.
          const k = Math.round(sprite.scale * z * s.size * 50) / 50;
          const w = Math.ceil(a.frame.w * k);
          const h = Math.ceil(a.frame.h * k);
          const sx = Math.round((p.x - cam.x + s.dx * HEX_SCREEN) * z);
          const sy = Math.round((p.y - cam.y + s.dy * HEX_SCREEN) * z);
          const ox = Math.round(a.origin.x * k);
          const oy = Math.round(a.origin.y * k);
          const crisp = k < 1 ? crispFrame(ctx.canvas?.ownerDocument, sprite.image, 0, a.y, a.frame.w, a.frame.h, w, h, sprite.key) : null;
          if (s.mirror) {
            ctx.save();
            ctx.translate(sx, 0);
            ctx.scale(-1, 1);
          }
          const fx = s.mirror ? -ox : sx - ox;
          if (crisp) ctx.drawImage(crisp, fx - 1, sy - oy - 1);
          else ctx.drawImage(sprite.image, 0, a.y, a.frame.w, a.frame.h, fx, sy - oy, w, h);
          if (s.mirror) ctx.restore();
        }
      }
      const x = Math.round((p.x - cam.x) * z + 18 * z);
      const y = Math.round((p.y - cam.y) * z + 16 * z);
      // The icon marker floats above it; the plain circle and small icon stand in until it loads.
      const marker = forge?.marker(id);
      if (marker) {
        const s = Math.round(r * 2 * 64 / 58);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(marker, Math.round(x - s / 2), Math.round(y - s / 2), s, s);
        continue;
      }
      ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
      ctx.beginPath();
      ctx.arc(x + 1.5, y + 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#efe3c6';
      ctx.strokeStyle = classColour(id);
      ctx.lineWidth = Math.max(1.5, 2 * z);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!drawIcon(ctx, atlas, `res-${id}`, x, y, 16)) {
        ctx.fillStyle = classColour(id);
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  }
}

/**
 * K7: the landing planner's lens. Hexes where the waiting star map order can go are washed
 * green; hexes under enemy anti-air are hatched red (drawn under everything that stands there).
 */
export function drawZones(ctx, map, cam, visible, zones) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.96);
  const near = (t) => {
    const p = tileCentre(map, t);
    return p.x > visible.x - HEX_SCREEN * 2 && p.x < visible.x + visible.w + HEX_SCREEN * 2 && p.y > visible.y - HEX_SCREEN * 2 && p.y < visible.y + visible.h + HEX_SCREEN * 2 ? p : null;
  };
  ctx.save();
  for (const t of zones.antiAir ?? []) {
    const p = near(t);
    if (!p) continue;
    tracePath(ctx, (p.x - cam.x) * cam.zoom, (p.y - cam.y) * cam.zoom, corners);
    ctx.fillStyle = 'rgba(200, 50, 40, 0.28)';
    ctx.fill();
  }
  for (const t of zones.ok ?? []) {
    const p = near(t);
    if (!p) continue;
    tracePath(ctx, (p.x - cam.x) * cam.zoom, (p.y - cam.y) * cam.zoom, corners);
    ctx.fillStyle = 'rgba(80, 200, 110, 0.26)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, cam.zoom);
    ctx.strokeStyle = 'rgba(120, 230, 150, 0.7)';
    ctx.stroke();
  }
  ctx.restore();
}

// D1 (docs/DISTRICTS.md): each kind of district has a colour for its tile wash and outline (D6 draws
// the prop itself); a district without its own falls back on what it replaces, then on its prop.
const DISTRICT_COLOURS = { campus: '#3f7fd1', holy_site: '#e8d27a', encampment: '#b8433a', commercial_hub: '#d9a521', harbour: '#2b9fa8', theatre_square: '#9c5fc7', entertainment_complex: '#e07b39', industrial_zone: '#8a5a3c', government_plaza: '#c9a227', preserve: '#4f9b4f', aqueduct: '#7fc4e8', diplomatic_quarter: '#5a8fb0', landing_pad: '#2b9fa8', greenhouse: '#6fbf73', power: '#a0a4a8' };
export const districtColour = (id, def) => DISTRICT_COLOURS[id] ?? DISTRICT_COLOURS[def?.replaces] ?? DISTRICT_COLOURS[def?.prop] ?? '#d0c8b0';

/** districts: [{ tile, id, built, letter, colour }] */
export function drawDistricts(ctx, map, cam, visible, districts, { now = 0, smoke = false } = {}) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.9);
  const k = ART_SCALE * cam.zoom;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const d of districts) {
    const p = tileCentre(map, d.tile);
    if (p.x < visible.x - HEX_SCREEN * 2 || p.x > visible.x + visible.w + HEX_SCREEN * 2 || p.y < visible.y - HEX_SCREEN * 2 || p.y > visible.y + visible.h + HEX_SCREEN * 2) continue;
    const x = (p.x - cam.x) * cam.zoom;
    const y = (p.y - cam.y) * cam.zoom;
    // A light wash of the district's colour; dashed while only planned.
    tracePath(ctx, x, y, corners);
    ctx.globalAlpha = d.built ? 0.16 : 0.08;
    ctx.fillStyle = d.colour;
    ctx.fill();
    ctx.globalAlpha = d.built ? 0.7 : 0.9;
    ctx.setLineDash(d.built ? [] : [5, 4]);
    ctx.lineWidth = Math.max(1, 1.5 * cam.zoom);
    ctx.strokeStyle = d.colour;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (d.forge) {
      // A Sprite Forge district: its floor, then its buildings, both drawn at the hex centre.
      const a = d.forge.index.anims.idle ?? d.forge.index.anims.walk;
      const fk = d.forge.scale * cam.zoom;
      const fx = Math.round(x - a.origin.x * fk);
      const fy = Math.round(y - a.origin.y * fk);
      const fw = Math.ceil(a.frame.w * fk);
      const fh = Math.ceil(a.frame.h * fk);
      if (d.forge.floor) ctx.drawImage(d.forge.floor, 0, 0, a.frame.w, a.frame.h, fx, fy, fw, fh);
      ctx.drawImage(d.forge.image, 0, a.y, a.frame.w, a.frame.h, fx, fy, fw, fh);
    } else if (d.look) {
      const ax = Math.round(x - (DIST_W / 2) * k);
      const ay = Math.round(y - DIST_BASE * k + 7 * k);
      ctx.drawImage(d.look.canvas, ax, ay, Math.round(DIST_W * k), Math.round(DIST_H * k));
      // Smoke over a pillaged district (only while motion is allowed).
      if (smoke) for (const s of d.look.smoke) {
        for (let n = 0; n < 3; n += 1) {
          const t = ((now / 1600 + n / 3 + (s.x % 7) / 7) % 1);
          ctx.globalAlpha = 0.5 * (1 - t);
          ctx.fillStyle = '#4a4440';
          const r = (2 + t * 3) * k;
          ctx.fillRect(Math.round(ax + (s.x + t * 2) * k - r / 2), Math.round(ay + (s.y - t * 10) * k - r / 2), Math.ceil(r), Math.ceil(r));
        }
        ctx.globalAlpha = 1;
      }
    }
    // A planned district being built: a ring that fills as the work goes on.
    if (d.progress !== null && d.progress !== undefined) {
      const r = Math.max(6, 8 * cam.zoom);
      const cy = y + HEX_SCREEN * cam.zoom * 0.42;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(31, 36, 48, 0.85)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d.progress);
      ctx.lineWidth = 3;
      ctx.strokeStyle = d.colour;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** D6: a lens, [{ tile, colour, label? }]: each tile washed in its colour, with a short label if any. */
export function drawLensTiles(ctx, map, cam, visible, tiles) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.96);
  ctx.save();
  for (const l of tiles) {
    const p = tileCentre(map, l.tile);
    if (p.x < visible.x - HEX_SCREEN * 2 || p.x > visible.x + visible.w + HEX_SCREEN * 2 || p.y < visible.y - HEX_SCREEN * 2 || p.y > visible.y + visible.h + HEX_SCREEN * 2) continue;
    const x = (p.x - cam.x) * cam.zoom;
    const y = (p.y - cam.y) * cam.zoom;
    tracePath(ctx, x, y, corners);
    ctx.globalAlpha = l.label ? 0.42 : 0.34;
    ctx.fillStyle = l.colour;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (l.label) {
      ctx.lineWidth = Math.max(1.5, 2 * cam.zoom);
      ctx.strokeStyle = l.colour;
      ctx.stroke();
      ctx.font = `bold ${Math.round(Math.max(10, 11 * cam.zoom))}px system-ui, sans-serif`;
      const w = ctx.measureText(l.label).width + 8;
      const h = Math.round(Math.max(14, 15 * cam.zoom));
      ctx.fillStyle = 'rgba(31, 36, 48, 0.9)';
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), h);
      ctx.fillStyle = '#fff3b0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l.label, x, y + 0.5);
    }
  }
  ctx.restore();
}

/** Placement mode: sites: [{ tile, label, best }] each valid tile, green, with its adjacency in a badge. */
export function drawDistrictSites(ctx, map, cam, sites) {
  const corners = cornerOffsets(HEX_SCREEN * cam.zoom * 0.92);
  ctx.save();
  for (const s of sites) {
    const p = tileCentre(map, s.tile);
    const x = (p.x - cam.x) * cam.zoom;
    const y = (p.y - cam.y) * cam.zoom;
    tracePath(ctx, x, y, corners);
    // D6: a tile in reach that can't take it is greyed (the tooltip says why).
    if (s.invalid) {
      ctx.fillStyle = 'rgba(30, 30, 34, 0.5)';
      ctx.fill();
      continue;
    }
    ctx.fillStyle = s.best ? 'rgba(240, 200, 60, 0.3)' : 'rgba(80, 200, 110, 0.24)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2 * cam.zoom);
    ctx.strokeStyle = s.best ? 'rgba(250, 215, 90, 0.95)' : 'rgba(120, 230, 150, 0.8)';
    ctx.stroke();
    const r = Math.max(9, 12 * cam.zoom);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2430';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = s.best ? '#fad75a' : '#9ff0b4';
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.font = `bold ${Math.round(r * 1.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, x, y + 0.5);
    // D6: what gives the best tile its bonus, under its badge.
    if (s.best && s.sub && cam.zoom >= 0.8) {
      ctx.font = `600 ${Math.round(Math.max(10, 10 * cam.zoom))}px system-ui, sans-serif`;
      const w = ctx.measureText(s.sub).width + 8;
      const h = Math.round(Math.max(13, 13 * cam.zoom));
      ctx.fillStyle = 'rgba(31, 36, 48, 0.88)';
      ctx.fillRect(Math.round(x - w / 2), Math.round(y + r + 2), Math.round(w), h);
      ctx.fillStyle = '#fff3b0';
      ctx.fillText(s.sub, x, Math.round(y + r + 2 + h / 2) + 0.5);
    }
  }
  ctx.restore();
}
