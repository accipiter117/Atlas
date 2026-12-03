// Sprite Forge presets: body templates, palette roles, faction palettes and parts packs.
//
// Nothing here touches the page, so the tests run it in Node. The data lives in
// forge/presets/ (templates, palettes, packs and an index), loaded on demand.
//
// Templates. A body template is a standard canvas (size and margins), named anchor
// points (head top, eye, hand, off hand, hip, back, foot line), the slots its parts
// fill in draw order (each slot drawn into one of the engine's layers), default
// timelines and which procedural weapon kinds fit.
//
// Palette roles. Parts are drawn in role ramps (skin, cloth A, cloth B, metal,
// leather, accent): five steps from dark to light, made from one base colour with
// a hue shift (shadows lean cool, highlights warm). A project keeps its roles
// (base colour and the five palette letters of each) and the resolved colours in its
// ordinary palette, so the sprites.js it exports is in exactly today's format. A
// faction palette fills every role at once, so one click recolours a whole army.
//
// Packs. A pack is a JSON file of parts (each fills a slot of one template, in one or
// more engine layers), unit builds (a list of parts plus the unit's settings), and
// optionally its own palette, timelines and faction palettes, with credits and a
// licence for every item. projectFromPack builds a Forge project from it.

import { clone, normalise, freeLetter } from './project.js';

export const PACK_FORMAT = 'sprite-forge-pack/1';
export const TEMPLATE_FORMAT = 'sprite-forge-template/1';

// ---------- Colour ----------

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export const rgbToHex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  return [hue, s, l];
}
export function hslToRgb([hue, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((hue % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
/** How bright a colour looks (0 to 1), for sorting and matching. */
export function luminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
}
const distance = (a, b) => {
  const p = hexToRgb(a); const q = hexToRgb(b);
  // Weighted the way the eye weighs red, green and blue.
  return Math.sqrt(2 * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + 3 * (p[2] - q[2]) ** 2);
};

// Shadows lean towards this hue (blue violet), highlights towards this one (warm yellow).
const COOL = 235;
const WARM = 50;
const toward = (hue, target, by) => {
  const diff = ((target - hue + 540) % 360) - 180;
  return hue + Math.sign(diff) * Math.min(Math.abs(diff), by);
};

/**
 * A five-step ramp from one base colour, dark to light, the base in the middle. Each
 * step darker turns its hue up to `shift` degrees towards blue violet; each step
 * lighter up to `shift` towards warm yellow; shadows are a touch more saturated and
 * highlights a touch less, so the ramp looks lit rather than just darker and lighter.
 */
export function ramp(base, { step = 0.12, shift = 12 } = {}) {
  const rgb = hexToRgb(base);
  if (!rgb) throw new Error(`Not a colour: ${base}`);
  const [h0, s0, l0] = rgbToHsl(rgb);
  const out = [];
  for (let k = -2; k <= 2; k++) {
    const hue = s0 < 0.04 ? h0 : toward(h0, k < 0 ? COOL : WARM, Math.abs(k) * shift);
    const s = Math.max(0, Math.min(1, s0 * (1 - 0.08 * k)));
    const l = Math.max(0.05, Math.min(0.95, l0 + k * step));
    out.push(rgbToHex(hslToRgb([hue, k === 0 ? s0 : s, k === 0 ? l0 : l])));
  }
  out[2] = rgbToHex(rgb);
  return out;
}

// ---------- Palette roles ----------

/**
 * Give a project its palette roles: for each role, five palette letters (kept if the
 * project has them, else new ones, preferring the role's own) filled with a ramp from
 * its base colour. bases: { roleId: '#rrggbb' }. roles: the role list from the data
 * ([{ id, name, prefer }]). Returns the project (changed in place).
 */
export function setRoles(p, roles, bases, opts = {}) {
  p.roles = p.roles || {};
  for (const r of roles) {
    const base = bases[r.id] || p.roles[r.id]?.base || r.base;
    if (!base) continue;
    const cur = p.roles[r.id] || { letters: '' };
    let letters = cur.letters || '';
    while (letters.length < 5) {
      const ch = freeLetter(p, [...(r.prefer || '')].filter((c) => !letters.includes(c)).join(''));
      if (!ch) throw new Error('The palette is full');
      letters += ch;
      p.palette[ch] = '#000000';
    }
    const colours = opts.ramps?.[r.id] || ramp(base);
    [...letters].forEach((ch, i) => { p.palette[ch] = colours[i]; });
    p.roles[r.id] = { name: r.name, base, letters };
  }
  return p;
}

/** The five colours of each role, read back from the palette (steps may have been edited by hand). */
export function roleRamps(p) {
  const out = {};
  for (const [id, r] of Object.entries(p.roles || {})) out[id] = [...r.letters].map((ch) => p.palette[ch]);
  return out;
}

/** Apply a faction palette: every role it names takes its base colour and a fresh ramp. */
export function applyFaction(p, roles, faction) {
  return setRoles(p, roles.filter((r) => faction.roles[r.id] || p.roles?.[r.id]), { ...faction.roles });
}

// ---------- Lospec ----------

/** The JSON address for a Lospec palette, from a slug or a palette page link. */
export function lospecUrl(input) {
  const s = String(input || '').trim();
  const m = /lospec\.com\/palette-list\/([a-z0-9-]+)/i.exec(s);
  const slug = (m ? m[1] : s).replace(/\.json$/i, '').toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null;
  return `https://lospec.com/palette-list/${slug}.json`;
}

/** Hex colours from Lospec's JSON ({ name, colors: ['rrggbb', ...] }) or pasted text (any hex codes in it). */
export function parsePalette(input) {
  let list = [];
  if (input && typeof input === 'object') list = input.colors || input.colours || [];
  else {
    const text = String(input || '');
    try { const j = JSON.parse(text); return parsePalette(j); } catch { /* plain text */ }
    list = text.match(/#?\b[0-9a-f]{6}\b/gi) || [];
  }
  const seen = new Set();
  return list.map((c) => `#${String(c).replace('#', '').toLowerCase()}`).filter((c) => /^#[0-9a-f]{6}$/.test(c) && !seen.has(c) && seen.add(c));
}

/**
 * Map an imported palette onto the roles by brightness: each role keeps its own five
 * steps from dark to light, each step snapped to the nearest imported colour (a
 * colour may serve several roles), so the whole sprite uses only that palette's
 * colours. Returns { roleId: [5 hex] }.
 */
export function mapPaletteToRoles(colours, p) {
  if (!colours.length) throw new Error('No colours found');
  const out = {};
  for (const [id, cur] of Object.entries(roleRamps(p))) {
    const steps = cur.map((c) => {
      const want = hexToRgb(c) ? c : '#808080';
      return colours.reduce((best, x) => (distance(x, want) < distance(best, want) ? x : best), colours[0]);
    });
    // Keep the ramp in order from dark to light.
    out[id] = steps.slice().sort((a, b) => luminance(a) - luminance(b));
  }
  return out;
}

/** Write mapped ramps into a project's role letters. */
export function setRamps(p, ramps) {
  for (const [id, colours] of Object.entries(ramps)) {
    const r = p.roles?.[id];
    if (!r) continue;
    [...r.letters].forEach((ch, i) => { if (colours[i]) p.palette[ch] = colours[i]; });
  }
  return p;
}

// ---------- Templates ----------

/** A blank project on a template: its size, margins, speeds, timelines and one empty unit; roles if given. */
export function projectFromTemplate(t, { name = 'new-set', title = 'New set', palette, roles, faction } = {}) {
  const p = {
    format: 'sprite-forge/1', name, title, template: t.id,
    grid: { w: t.size.w, h: t.size.h, ox: t.margins.ox, oy: t.margins.oy, right: t.margins.right, bottom: t.margins.bottom || 0, px: t.px || 8 },
    palette: { ...(palette || { K: '#2e2618', s: 'rgba(20,14,8,0.28)', W: '#f4f6f8', w: 'rgba(255,255,255,0.65)', q: 'rgba(255,244,200,0.9)', y: '#ffe680', M: '#c3c8cf', Y: '#d9b44a', B: '#6b4423', P: '#8a5a2b', R: '#c0392b' }) },
    flat: 'KsWwyq', keep: 'swq', open: 'Ks', outline: 'K', shading: true,
    speeds: clone(t.speeds), timelines: clone(t.timelines), units: {},
  };
  p.units.unit = templateUnit(t, 'New unit');
  if (roles) setRoles(p, roles, faction ? faction.roles : {});
  return normalise(p);
}

/** An empty unit on a template: its hand anchor, its default animations and a shadow. */
export function templateUnit(t, name) {
  const foot = t.anchors.foot ?? t.size.h - 2;
  const legsTop = t.anchors.legs ?? foot - 4;
  const w = t.size.w;
  const sw = Math.max(4, Math.round(w * 0.55));
  const x0 = Math.round((w - sw) / 2);
  return {
    name, lid: 'K', ear: { maxRow: 2, minX: Math.round(w * 0.55) },
    strike: { kind: (t.weaponKinds || [])[0] || 'sword', hand: clone(t.anchors.hand || [w - 4, Math.round(t.size.h / 2)]), skin: 'K', pennant: false },
    anims: clone(t.anims),
    layers: {
      shadow: { y: foot, rows: ['.'.repeat(x0) + 's'.repeat(sw) + '.'.repeat(w - x0 - sw)] },
      body: { y: 0, rows: [] },
      legs: { stand: { y: legsTop, rows: [] }, a: { y: legsTop, rows: [] }, b: { y: legsTop, rows: [] } },
    },
  };
}

// ---------- Packs ----------

/** Check a pack's shape and say what is wrong in plain words (an empty list means it is fine). */
export function checkPack(pack, templates = {}) {
  const errs = [];
  if (!pack || pack.format !== PACK_FORMAT) return ['This is not a Sprite Forge pack'];
  if (!pack.id || !/^[a-z0-9-]+$/.test(pack.id)) errs.push('The pack needs an id of lower case letters, numbers and dashes');
  if (!pack.licence) errs.push('The pack needs a licence');
  const t = templates[pack.template];
  if (pack.template && !t) errs.push(`Unknown template ${pack.template}`);
  const slots = new Set((t?.slots || []).map((s) => s.id));
  for (const [id, part] of Object.entries(pack.parts || {})) {
    if (t && !slots.has(part.slot)) errs.push(`Part ${id} fills slot ${part.slot}, which ${pack.template} does not have`);
    if (!part.layers || !Object.keys(part.layers).length) errs.push(`Part ${id} draws nothing`);
    if (!part.licence && !pack.licence) errs.push(`Part ${id} has no licence`);
  }
  for (const [id, b] of Object.entries(pack.units || {})) {
    for (const pid of b.parts || []) if (!pack.parts?.[pid]) errs.push(`Unit ${id} uses part ${pid}, which the pack does not have`);
  }
  return errs;
}

/**
 * Put a unit's layers together from its parts, in the template's slot order. Each part
 * draws into one or more engine layers (legs as stand, a and b). A layer only one part
 * draws is copied exactly; where several parts draw the same layer, their rows are laid
 * over each other by height, a later slot's pixels on top.
 */
export function assembleLayers(parts, template, width) {
  const order = (template?.slots || []).map((s) => s.id);
  const sorted = parts.slice().sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
  const groups = {};
  for (const part of sorted) {
    for (const [name, L] of Object.entries(part.layers)) {
      if (name === 'legs') { for (const [k, leg] of Object.entries(L)) (groups[`legs.${k}`] ||= []).push(leg); } else (groups[name] ||= []).push(L);
    }
  }
  const out = {};
  for (const [key, list] of Object.entries(groups)) {
    let merged;
    if (list.length === 1) merged = clone(list[0]);
    else {
      const top = Math.min(...list.map((L) => L.y));
      const bottom = Math.max(...list.map((L) => L.y + L.rows.length));
      const rows = Array.from({ length: bottom - top }, () => Array(width).fill('.'));
      for (const L of list) L.rows.forEach((r, k) => { [...r].forEach((ch, x) => { if (ch !== '.' && x < width) rows[L.y - top + k][x] = ch; }); });
      merged = { y: top, rows: rows.map((r) => r.join('')) };
    }
    if (key.startsWith('legs.')) (out.legs ||= {})[key.slice(5)] = merged; else out[key] = merged;
  }
  return out;
}

/** One unit from a pack build: its parts assembled plus its settings. */
export function buildUnit(pack, buildId, template) {
  const b = pack.units[buildId];
  return unitFromParts(pack, b.parts || [], template, { name: b.name, settings: b.settings });
}

// Settings merge one level deep (strike and anims are objects whose keys add up).
function mergeSettings(into, from) {
  for (const [k, v] of Object.entries(from || {})) {
    into[k] = v && typeof v === 'object' && !Array.isArray(v) && into[k] && typeof into[k] === 'object' ? { ...into[k], ...clone(v) } : clone(v);
  }
  return into;
}

/**
 * A unit put together from part ids: the layers assembled, then the build's settings with
 * each part's own settings on top (a weapon part brings its attack and strike kind).
 * The unit remembers its parts by slot, so a Build screen can swap one later.
 */
export function unitFromParts(pack, ids, template, { name = 'Soldier', settings } = {}) {
  const parts = ids.map((id) => pack.parts[id]).filter(Boolean);
  const width = template?.size?.w || pack.grid?.w;
  const s = mergeSettings({}, settings);
  for (const part of parts) mergeSettings(s, part.settings);
  const u = { name, ...s, layers: assembleLayers(parts, template, width) };
  if (parts.some((part) => part.settings) || pack.roles) u.parts = Object.fromEntries(ids.filter((id) => pack.parts[id]).map((id) => [pack.parts[id].slot, id]));
  return u;
}

/**
 * A whole Forge project from a pack: the template's grid, speeds and timelines (the
 * pack's own win), the pack's palette, and every unit build put together from parts.
 */
export function projectFromPack(pack, template) {
  const t = template;
  const p = {
    format: 'sprite-forge/1', name: pack.id, title: pack.title, template: pack.template, pack: pack.id,
    grid: { w: t.size.w, h: t.size.h, ox: t.margins.ox, oy: t.margins.oy, right: t.margins.right, bottom: t.margins.bottom || 0, px: t.px || 8 },
    palette: clone(pack.palette || {}),
    flat: pack.flat ?? 'KsWwyq', keep: pack.keep ?? 'swq', open: pack.open ?? 'Ks', outline: pack.outline ?? 'K', shading: pack.shading !== false,
    speeds: clone(pack.speeds || t.speeds), timelines: clone(pack.timelines || t.timelines), units: {},
  };
  if (pack.roles) p.roles = clone(pack.roles);
  for (const id of Object.keys(pack.units || {})) p.units[id] = buildUnit(pack, id, t);
  return normalise(p);
}

/**
 * A pack that extends another (pack.extends names it): the base's parts with the pack's
 * own parts added on top, and the pack's palette, roles, build settings and units where it
 * has them. Lets a faction pack reuse a whole library and add only what is its own.
 */
export function mergePack(base, pack) {
  if (!base) return pack;
  return {
    ...base, ...pack,
    // pack.inherit (slot ids) limits what comes from the base: a rifle army keeps the medieval
    // faces and legs but not its swords and bows.
    parts: { ...(pack.inherit ? Object.fromEntries(Object.entries(base.parts || {}).filter(([, part]) => pack.inherit.includes(part.slot))) : (base.parts || {})), ...(pack.parts || {}) },
    inherit: undefined,
    palette: pack.palette || base.palette,
    roles: pack.roles || base.roles,
    build: pack.build || base.build,
    units: pack.units || {},
    credits: [].concat(base.credits || [], pack.credits || []),
  };
}

/** Credits for everything a project's units were built from, one line each (for exports). */
export function packCredits(pack) {
  const lines = new Set();
  if (pack.credits) for (const c of [].concat(pack.credits)) lines.add(`${pack.title}: ${c} (${pack.licence})`);
  for (const [id, part] of Object.entries(pack.parts || {})) if (part.credits) lines.add(`${part.name || id}: ${part.credits} (${part.licence || pack.licence})`);
  return [...lines];
}
