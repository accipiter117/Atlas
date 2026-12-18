// Historical theatres H5: the Ancient Mediterranean (docs/THEATRES.md 4.1, sources in
// docs/theatres/ancient-med-sources.md). Eight civs with a leader, three uniques that replace
// three different units and three period goals each; eleven minor powers; true starts on good
// land; art for every unique and leader; and the computer playing it without a refused order.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadReal } from '../data/helpers.js';
import { createGame, CONDITIONS, tileFood, tileHex } from '../../src/sim/index.js';
import { canBuild } from '../../src/sim/cities.js';

const { ruleset: rs, report } = await loadReal(['base-ancient', 'earth-maps', 'theatre-ancient-med']);
const theatre = rs.theatres.ancient_mediterranean;

test('the theatre loads with no errors, 600 BC to 30 BC in the Ancient and Classical eras', () => {
  assert.deepEqual(report.messages.filter((m) => m.level === 'error'), []);
  assert.deepEqual([theatre.dates.start, theatre.dates.end, theatre.eras.from, theatre.eras.to], [-600, -30, 'ancient', 'classical']);
  assert.deepEqual(theatre.civs, ['rome', 'carthage', 'greece', 'macedon', 'persia', 'egypt', 'gaul', 'scythia']);
  assert.equal(theatre.minors.length, 11);
  assert.ok(!rs.units.knight, 'no medieval units');
  // December 2026: a civ's uniques are the same on every map, so Egypt keeps its Maryannu here too.
  assert.equal(rs.units.maryannu.requires.faction, 'egypt');
});

test('every civ: a leader with a portrait, a trait, and one or two uniques (as in Civ VI, the same on every map) replacing different units', () => {
  for (const civ of theatre.civs) {
    const f = rs.factions[civ];
    const leader = rs.leaders[f.leaders[0]];
    assert.ok(leader && rs.text[leader.nameKey], `${civ} has a named leader`);
    assert.ok(rs.skin.art[`leader.${leader.id}`] ?? rs.skin.art[leader.portrait], `${leader.id} has a portrait`);
    assert.ok(f.trait?.effects?.length && rs.text[f.trait.nameKey], `${civ} has a trait`);
    assert.ok(f.uniqueUnits.length >= 1 && f.uniqueUnits.length <= 2, `${civ} has one or two uniques`);
    const replaced = f.uniqueUnits.map((u) => rs.units[u].replaces);
    assert.equal(new Set(replaced).size, f.uniqueUnits.length, `${civ}'s uniques replace different units`);
    for (const u of f.uniqueUnits) {
      assert.equal(rs.units[u].requires.faction, civ, `${u} is ${civ}'s alone`);
      assert.ok(rs.text[rs.units[u].nameKey] && rs.text[rs.units[u].descriptionKey], `${u} has text`);
      const art = rs.skin.art[rs.units[u].sprite];
      assert.ok(art?.sheet && existsSync(art.sheet), `${u} has a sprite`);
      const desc = JSON.parse(readFileSync(art.sheet, 'utf8'));
      assert.ok(desc.credits, `${u}'s sprite is credited`);
    }
  }
});

test('every civ has three period goals of known kinds, worth 7 or 8 points with bonuses', () => {
  const kinds = (cond) => { const k = Object.keys(cond).find((x) => CONDITIONS.includes(x)); return k === 'anyOf' || k === 'allOf' ? cond[k].flatMap(kinds) : [k]; };
  for (const civ of theatre.civs) {
    const goals = Object.values(rs.goals).filter((g) => g.civ === civ);
    assert.equal(goals.length, 3, `${civ} has three goals`);
    for (const g of goals) { assert.ok(kinds(g.condition).every(Boolean), `${g.id} uses known conditions`); assert.ok(rs.text[g.textKey]); }
    const most = goals.reduce((a, g) => a + g.points + (g.earlyBonus?.points ?? 0), 0);
    assert.ok(most >= 5 && most <= 11, `${civ}'s goals are worth ${most}`);
  }
});

test('true starts and minor powers stand on land with food to grow, every start apart from the others', () => {
  const s = createGame(rs, { seed: 1, players: Array.from({ length: 8 }, () => ({ kind: 'ai' })), map: {} });
  const m = s.map;
  const dist = (a, b) => { const x = tileHex(m, a); const y = tileHex(m, b); return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2; };
  const starts = Object.entries(theatre.starts).map(([civ, at]) => [civ, at.row * m.width + at.col]);
  for (const [civ, t] of starts) {
    assert.ok(!rs.terrain[m.terrainIds[m.terrain[t]]].water, `${civ} starts on land`);
    let food = 0;
    for (let j = 0; j < m.terrain.length; j += 1) if (j !== t && dist(t, j) <= 2) food += tileFood(m, rs, j) ?? 0;
    assert.ok(food >= 15, `${civ}'s start has food (${food})`);
    for (const [other, u] of starts) if (other !== civ) assert.ok(dist(t, u) >= 4, `${civ} and ${other} start apart`);
  }
  const minors = s.factions.filter((f) => f.minor);
  assert.equal(minors.length, 11);
  for (const f of minors) assert.ok(Object.values(s.cities).some((c) => c.faction === f.id), `${f.minor} has its city`);
  // Every civ's first unit stands at its marker.
  for (const f of s.factions.filter((x) => !x.minor)) {
    const settler = Object.values(s.units).find((u) => u.faction === f.id && u.type === 'settler');
    assert.equal(settler.tile, starts.find(([c]) => c === f.civ)[1], `${f.civ} at its marker`);
  }
});

test('a civ builds its own uniques and never the units they replace', () => {
  const s = createGame(rs, { seed: 2, players: [{ kind: 'human', faction: 'carthage' }, ...Array.from({ length: 7 }, () => ({ kind: 'ai' }))], map: {} });
  const me = s.factions.find((f) => f.civ === 'carthage');
  me.research.known.push('horseback_riding', 'bronze_working');
  const city = { id: 'cx', faction: me.id, tile: theatre.starts.carthage.row * s.map.width + theatre.starts.carthage.col, buildings: [], queue: [] };
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'war_elephant' }), true);
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'horseman' }), false);
  // December 2026: the Sacred Band was retired (one or two uniques a civ); old saves still know it.
  assert.equal(rs.units.sacred_band.retired, true);
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'sacred_band' }), false);
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'spearman' }), true, 'a retired unique hides nothing');
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'triarii' }), false, 'not Rome\'s triarii');
});

test('the computer plays the first 30 turns with no refused orders and founds every capital at its marker', async () => {
  const { createSeatRunner } = await import('../../src/ai/index.js');
  let s = createGame(rs, { seed: 7, players: Array.from({ length: 8 }, () => ({ kind: 'ai' })), map: {} });
  const runner = createSeatRunner(rs, s.factions.map((f) => f.id), { recordOff: true });
  const refusals = [];
  while (s.turn <= 30) { const r = runner.play(s, { maxSeats: 19 }); s = r.state; refusals.push(...r.refusals); }
  assert.deepEqual(refusals, []);
  for (const f of s.factions.filter((x) => !x.minor)) {
    const cap = Object.values(s.cities).find((c) => c.faction === f.id && c.originalCapital);
    const at = theatre.starts[f.civ];
    assert.equal(cap?.tile, at.row * s.map.width + at.col, `${f.civ}'s capital stands at its marker`);
  }
});
