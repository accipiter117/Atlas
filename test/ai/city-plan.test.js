// Districts D7 (docs/DISTRICTS.md 7.3): the computer's city plans. Each city plans a tile for every
// district it may build, together, so they help each other; the production planner places
// districts on those tiles and the journal says why; housing and district techs are valued.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, currentFactionId, placementProblem, view as viewOf, neighbourCache } from '../../src/sim/index.js';
import { planCity } from '../../src/ai/cityPlan.js';
import { rankProduction } from '../../src/ai/planners/economy.js';
import { rankTechs } from '../../src/ai/planners/science.js';

const { ruleset: rs } = await loadReal(['base-ancient']);

function bigCity(seed = 4) {
  let s = createGame(rs, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const me = currentFactionId(s);
  const settler = Object.values(s.units).find((u) => u.faction === me && u.type === 'settler');
  s = applyCommand(s, { type: 'foundCity', faction: me, unit: settler.id }, rs).state;
  const city = Object.values(s.cities).find((c) => c.faction === me);
  // Two rings of land, as a city of a few turns would have.
  for (const j of neighbourCache(s.map)[city.tile]) for (const k of j >= 0 ? neighbourCache(s.map)[j] : []) if (k >= 0 && s.owner[k] === null) s.owner[k] = city.id;
  city.pop = 7;
  return { s, me, city };
}

test('a city plan gives each district its own valid tile, and is the same every time', () => {
  const { s, city } = bigCity();
  const a = planCity(s, rs, city);
  const b = planCity(s, rs, city);
  assert.ok(a.size >= 4, `planned ${a.size}`);
  const tiles = new Set();
  for (const [id, p] of a) {
    assert.equal(placementProblem(s, rs, city, id, p.tile), null, id);
    assert.ok(Number.isFinite(p.score) && Number.isFinite(p.gain));
    if (!rs.districts[id].replaces) { assert.ok(!tiles.has(p.tile), `${id} shares a tile`); tiles.add(p.tile); }
    assert.equal(b.get(id).tile, p.tile);
  }
});

test('the plan puts a Campus by mountains, and districts next to each other gain', () => {
  const { s, city } = bigCity();
  const ring2 = [...new Set(neighbourCache(s.map)[city.tile].flatMap((j) => (j >= 0 ? neighbourCache(s.map)[j] : [])))].filter((t) => t >= 0 && s.owner[t] === city.id && !neighbourCache(s.map)[city.tile].includes(t) && t !== city.tile);
  const mountainAt = ring2[0];
  s.map.terrain[mountainAt] = s.map.terrainIds.indexOf('mountain');
  const plan = planCity(s, rs, city);
  // It takes a mountain bonus (this one, or a better tile with two), never a bare tile.
  assert.ok(plan.get('campus').own >= 1, 'the Campus earns from a mountain');
  // A district planned next to another gains from it (the +0.5 per district, or a Harbour's +2).
  assert.ok([...plan.values()].some((p) => p.gain > 0), 'some district helps a neighbour');
});

test('the computer places a district on its planned tile and the journal says what it earns', () => {
  const { s, me, city } = bigCity();
  const f = s.factions.find((x) => x.id === me);
  f.research.known = [...f.research.known, 'writing', 'currency', 'bronze_working'];
  const v = viewOf(s, me);
  const memory = {};
  const ctx = { threatAt: () => 0, unhappy: () => false, atWar: false, sites: [] };
  const ranked = rankProduction(s, { ...v, me }, rs, memory, city, ctx);
  const d = ranked.find((r) => r.cmd.item.kind === 'district');
  assert.ok(d, 'some district is ranked');
  assert.equal(d.reasonKey, 'ai.reason.districtPlaced');
  assert.equal(d.cmd.item.tile, memory.cityPlans[`${v.turn}:${city.id}`].get(d.cmd.item.id).tile);
  assert.equal(typeof d.params.gain, 'object');
  assert.ok(Array.isArray(d.params.why));
});

test('research values the techs that open districts', () => {
  const { s, me } = bigCity();
  const v = viewOf(s, me);
  const withDistricts = rankTechs(s, { ...v, me }, rs, {});
  const plain = { ...rs, techs: Object.fromEntries(Object.entries(rs.techs).map(([k, t]) => [k, { ...t, unlocks: { ...t.unlocks, districts: [] } }])) };
  const without = rankTechs(s, { ...v, me }, plain, {});
  const score = (list, id) => list.find((r) => r.cmd.item === id)?.score ?? 0;
  const id = withDistricts.find((r) => rs.techs[r.cmd.item].unlocks?.districts?.length)?.cmd.item;
  if (id) assert.ok(score(withDistricts, id) > score(without, id), id);
});

test('the journal reads a placement in plain words', async () => {
  const { sentence } = await import('../../src/ui/journal.js');
  const { readFileSync } = await import('node:fs');
  const engine = JSON.parse(readFileSync(new URL('../../text/engine.en-GB.json', import.meta.url), 'utf8'));
  const text = { ...(engine.strings ?? engine), ...rs.text };
  const line = sentence(rs, text, (f) => f, { reasonKey: 'ai.reason.districtPlaced',
    params: { city: 'Tarraco', item: 'campus', gain: { science: 3 }, why: [{ from: { terrain: 'mountain' }, count: 2 }, { from: { anyDistrict: true }, count: 1 }] } });
  assert.equal(line, 'Tarraco places a Campus for +3 science (Mountains x2, district x1).');
});
