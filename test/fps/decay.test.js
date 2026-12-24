// The Decay look's data: every map and condition gets a theme, weather fog is never
// lengthened, per-map overrides apply, and the grain settings are sane. Presentation only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRules } from './helpers.js';
import { decayTheme } from '../../fps/src/render/decay.js';

const rules = loadRules();
const cfg = JSON.parse(readFileSync(new URL('../../fps/rules/looks/decay.json', import.meta.url)));

function themeFor(id, condId) {
  const base = rules.maps[id].theme;
  const cond = rules.conditions.conditions[condId];
  const theme = !cond?.theme ? base : { ...base, ...cond.theme, sun: { ...base.sun, ...cond.theme.sun }, hemi: { ...base.hemi, ...cond.theme.hemi } };
  return { theme, decay: decayTheme(theme, id, condId, cfg) };
}

test('every map and condition gets a Decay theme with a sky, a haze and a fog no longer than the weather allows', () => {
  for (const id of Object.keys(rules.maps)) {
    for (const c of rules.conditions.order) {
      const { theme, decay } = themeFor(id, c);
      assert.ok(decay.sky && decay.haze, `${id} ${c} has colours`);
      if (theme.fog && decay.fog) assert.ok(decay.fog[1] <= Math.max(theme.fog[1], cfg.themes?.[id]?.fog?.[1] ?? Infinity), `${id} ${c} fog`);
      for (const k of ['sun', 'hemi']) if (decay[k]?.intensity !== undefined) assert.ok(Number.isFinite(decay[k].intensity) && decay[k].intensity >= 0, `${id} ${c} ${k}`);
    }
  }
});

test('per map, per condition overrides win over the shared condition colours', () => {
  const { decay: outpostNight } = themeFor('outpost', 'night');
  assert.equal(outpostNight.haze, cfg.themes.outpost.conditions.night.haze);
  const { decay: colonyNight } = themeFor('colony', 'night');
  assert.equal(colonyNight.haze, cfg.conditions.night.haze);
  const { decay: halvardDay } = themeFor('halvard', 'day');
  assert.equal(halvardDay.hemi.intensity, cfg.themes.halvard.conditions.day.hemi.intensity);
  assert.ok(!('conditions' in halvardDay), 'the override table itself is not left in the theme');
});

test('film grain settings are in range', () => {
  const g = cfg.grain;
  assert.ok(g.strength > 0 && g.strength <= 0.3);
  assert.ok(g.size >= 1 && g.size <= 4);
  assert.ok(g.colour >= 0 && g.colour <= 1);
  assert.ok(g.fps >= 1 && g.fps <= 60);
});

test("Decay's own art: the settings name real patterns and shapes, and every number is in range", () => {
  const A = cfg.art;
  const hex = /^#[0-9a-f]{6}$/i;
  assert.ok(A.neon.length >= 2 && A.neon.every((c) => hex.test(c)), 'neon colours');
  for (const [kind, pat] of Object.entries(A.floor)) assert.ok(A.floorPatterns.includes(pat), `floor ${kind} uses a known pattern`);
  for (const [id, s] of Object.entries(A.sky)) {
    if (s.silhouette) assert.ok(['hills', 'mesas', 'city', 'stacks', 'masts'].includes(s.silhouette), `sky ${id} silhouette`);
    for (const c of s.glows ?? []) assert.ok(hex.test(c), `sky ${id} glow colour`);
    if (s.height !== undefined) assert.ok(s.height > 0 && s.height <= 30, `sky ${id} skyline stays low on the horizon`);
    if (s.shade) assert.ok(s.shade.every((v) => v >= 0.75 && v <= 1), `sky ${id} skyline stays close to the fog colour (spotting rule)`);
  }
  for (const id of Object.keys(A.sky)) if (id !== '*') assert.ok(rules.maps[id], `sky ${id} is a map`);
  const B = A.bake;
  for (const k of ['foot', 'under', 'contact']) assert.ok(B[k] > 0.2 && B[k] <= 1, `bake ${k} darkens, never blacks out`);
  assert.ok(B.top >= 1 && B.top < 1.5);
  const D = A.dress;
  for (const k of ['signs', 'strips', 'ac', 'pipes', 'posters', 'cables', 'boards', 'puddles']) assert.ok(D[k] >= 0 && D[k] <= 0.5, `dress ${k} share`);
  assert.ok(D.cableMinHeight >= 3, 'cables are strung above head height');
});

test("Decay's soldiers: every roster unit has a low-poly model with the same skeleton, animations, anchors, team colours and scale as its source", () => {
  const roster = [...new Set(Object.values(rules.factions.sides).flatMap((s) => Object.values(s.classes).flat()))];
  const dir = new URL(`../../fps/${cfg.soldiers.models}/`, import.meta.url);
  const index = JSON.parse(readFileSync(new URL('index.json', dir)));
  assert.deepEqual(index.units.map((u) => u.id).sort(), [...roster].sort());
  for (const id of roster) {
    const m = JSON.parse(readFileSync(new URL(`${id}.json`, dir)));
    const src = JSON.parse(readFileSync(new URL(`../../fps/assets/models/${id}.json`, import.meta.url)));
    assert.ok(m.triangles >= 400 && m.triangles <= 1000, `${id}: ${m.triangles} triangles`);
    assert.ok(m.triangles < src.quads.length * 2, `${id} is lighter than its source`);
    assert.equal(m.triangles, m.quads.length * 2);
    assert.deepEqual(m.skeleton, src.skeleton);
    assert.deepEqual(Object.keys(m.anims), Object.keys(src.anims));
    assert.deepEqual(m.anchors, src.anchors);
    assert.deepEqual(m.team, src.team);
    assert.equal(m.voxel, src.voxel);
    assert.deepEqual(m.stretch, src.stretch);
    // Faction colours are left for the game to set; every quad names a real bone and colour.
    for (const i of src.team?.colours ?? []) assert.equal(m.palette[i], src.palette[i]);
    for (const q of m.quads) { assert.ok(q[0] < m.skeleton.length); assert.ok(q[7] < m.palette.length); assert.ok(q[1] >= 0 && q[1] < 6); }
  }
});

test('Decay guns and muzzle fog settings are sane', () => {
  assert.ok(['low', 'standard'].includes(cfg.guns.detail));
  assert.match(cfg.muzzleFog.colour, /^#[0-9a-f]{6}$/i);
  assert.ok(cfg.muzzleFog.amount > 0 && cfg.muzzleFog.amount <= 1);
  assert.ok(cfg.muzzleFog.ms > 0 && cfg.muzzleFog.ms <= 400);
  assert.ok(cfg.soldiers.markGlow >= 0 && cfg.soldiers.markGlow <= 4);
});

test('Decay night light fades close up, torch lift has a ceiling, puddles stay dim, and map neon lists are colours', () => {
  const n = cfg.soldiers.night;
  assert.ok(n.nearFull >= 0 && n.farFull > n.nearFull && n.farFull <= 40);
  assert.ok(n.nearMin >= 0 && n.nearMin <= 1);
  assert.ok(n.liftMax >= 1 && n.liftMax <= 7);
  const dress = cfg.art.dress;
  for (const d of [dress, ...Object.values(dress.maps ?? {})]) {
    if (d.puddleOpacity !== undefined) assert.ok(d.puddleOpacity > 0 && d.puddleOpacity <= 0.6);
    if (d.puddleTint !== undefined) assert.ok(d.puddleTint >= 0 && d.puddleTint <= 0.6);
    for (const c of d.neon ?? []) assert.match(c, /^#[0-9a-f]{6}$/i);
  }
});

test('the light Decay for weak devices shortens the fog, drops the bloom and thins the dressing, without changing the original settings', async () => {
  const { weakLook, decayTheme } = await import('../../fps/src/render/decay.js');
  const before = JSON.stringify(cfg);
  const w = weakLook(cfg);
  assert.equal(JSON.stringify(cfg), before);
  assert.equal(w.glow.strength, cfg.glow.strength * cfg.weak.glow);
  assert.ok(w.art.dress.signs < cfg.art.dress.signs || cfg.weak.dressScale === 1);
  assert.ok(w.art.dress.maps.lantern.caps.signs <= cfg.art.dress.maps.lantern.caps.signs);
  const base = { fog: [60, 400], haze: '#000000' };
  const full = decayTheme(base, 'colony', 'day', cfg), light = decayTheme(base, 'colony', 'day', w);
  assert.ok(light.fog[1] < full.fog[1]);
  assert.ok(Math.abs(light.fog[1] - full.fog[1] * cfg.weak.fogScale) < 1e-9);
});
