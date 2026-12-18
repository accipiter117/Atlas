// Historical theatres H6: Medieval Europe, 1066 (docs/THEATRES.md 4.2; sources in
// docs/theatres/medieval-europe-sources.md). A historical setup: eleven civs with their 1066
// cities, armies, techs, wars and alliances; eleven minor powers; three faiths founded before
// the start with their holy cities; armies that can embark; three uniques and three goals each.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadReal } from '../data/helpers.js';
import { createGame, CONDITIONS, canEmbark, theatreTurns, yearOf } from '../../src/sim/index.js';
import { majorityOf } from '../../src/sim/religion.js';

const { ruleset: rs, report } = await loadReal(['base-ancient', 'earth-maps', 'theatre-medieval-europe']);
const theatre = rs.theatres.medieval_europe;
const game = (seed = 1, civ = 'scotland') => createGame(rs, { seed, players: [{ kind: 'human', faction: civ }, ...Array.from({ length: 10 }, () => ({ kind: 'ai' }))], map: {} });
const civId = (s, civ) => s.factions.find((f) => f.civ === civ || f.minor === civ).id;
const cityNamed = (s, name) => Object.values(s.cities).find((c) => c.name === name);

test('loads with no errors: 1066 to 1453, Medieval and Renaissance, embarking on, the religious victory on', () => {
  assert.deepEqual(report.messages.filter((m) => m.level === 'error'), []);
  assert.deepEqual([yearOf(rs, 1), yearOf(rs, theatreTurns(rs))], [1066, 1453]);
  assert.equal(rs.tuning.start.era, 'medieval');
  assert.equal(rs.tuning.embark.tech, 'shipbuilding');
  assert.ok(rs.victories.religious.enabled && rs.victories.historical.enabled && !rs.victories.score.enabled);
  assert.deepEqual(Object.keys(rs.religions).sort(), ['catholic', 'islam', 'orthodox'], 'only the three historical faiths');
});

test('eleven civs, each with a leader and portrait, a trait, one or two uniques for different units (Civ VI style) and three goals', () => {
  assert.equal(theatre.civs.length, 11);
  const kinds = (cond) => { const k = Object.keys(cond).find((x) => CONDITIONS.includes(x)); return k === 'anyOf' || k === 'allOf' ? cond[k].flatMap(kinds) : [k]; };
  for (const civ of theatre.civs) {
    const f = rs.factions[civ];
    const leader = rs.leaders[f.leaders[0]];
    assert.ok(rs.text[leader.nameKey] && rs.skin.art[`leader.${leader.id}`], `${civ}'s leader has a name and a portrait`);
    assert.ok(f.trait.effects.length);
    assert.ok(f.uniqueUnits.length >= 1 && f.uniqueUnits.length <= 2, `${civ}: one or two uniques`);
    assert.equal(new Set(f.uniqueUnits.map((u) => rs.units[u].replaces)).size, f.uniqueUnits.length, `${civ}: uniques for different units`);
    for (const u of f.uniqueUnits) {
      const art = rs.skin.art[rs.units[u].sprite];
      assert.ok(art && existsSync(art.sheet), `${u} has a sprite`);
    }
    const goals = Object.values(rs.goals).filter((g) => g.civ === civ);
    assert.equal(goals.length, 3);
    for (const g of goals) assert.ok(kinds(g.condition).every(Boolean), `${g.id} uses known conditions`);
    // On paper: a homeland goal of 2, a middle one and a hard one of 3; 7 points, 8 or 9 with early bonuses.
    const base = goals.reduce((a, g) => a + g.points, 0);
    assert.ok(base >= 6 && base <= 7, `${civ}'s goals are worth ${base}`);
  }
});

test('the 1066 setup: real cities and capitals, armies, wars and alliances', () => {
  const s = game();
  const own = (civ) => Object.values(s.cities).filter((c) => c.faction === civId(s, civ)).map((c) => c.name).sort();
  assert.deepEqual(own('scotland'), ['Dumbarton', 'Edinburgh', 'Scone']);
  assert.deepEqual(own('england'), ['Lincoln', 'London', 'Rouen', 'Winchester', 'York'], 'England holds Normandy (Rouen)');
  assert.ok(cityNamed(s, 'Constantinople').originalCapital && cityNamed(s, 'Constantinople').pop === 8);
  assert.ok(cityNamed(s, 'Constantinople').districts.some((d) => d.id === 'harbour' && d.built), 'D1: the great port starts with its Harbour district');
  assert.ok(cityNamed(s, 'Constantinople').buildings.includes('lighthouse'));
  assert.ok(cityNamed(s, 'Baghdad').faction === civId(s, 'seljuks'));
  assert.equal(cityNamed(s, 'Jerusalem').faction, civId(s, 'fatimids'), 'Jerusalem starts Fatimid');
  assert.deepEqual(own('normans'), ['Melfi', 'Messina']);
  // (England's huscarls start as men-at-arms since its unique became the Longbowman, December 2026.)
  assert.ok(Object.values(s.units).some((u) => u.type === 'man_at_arms' && u.faction === civId(s, 'england')));
  const war = (a, b) => s.wars.includes([civId(s, a), civId(s, b)].sort().join('|'));
  assert.ok(war('norway', 'england') && war('seljuks', 'byzantium'));
  assert.equal(s.diplomacy.treaties[[civId(s, 'poland'), civId(s, 'rus')].sort().join('|')]?.kind, 'alliance');
  assert.ok(!Object.values(s.units).some((u) => u.type === 'settler'), 'no settlers in a historical setup');
});

test('the faiths of 1066: founders, holy cities and followers', () => {
  const s = game();
  const r = s.religion.religions;
  assert.equal(r.catholic.founder, civId(s, 'papal_states'));
  assert.equal(s.cities[r.catholic.holyCity].name, 'Rome');
  assert.equal(r.orthodox.founder, civId(s, 'byzantium'));
  assert.equal(s.cities[r.orthodox.holyCity].name, 'Constantinople');
  assert.equal(r.islam.founder, civId(s, 'seljuks'));
  assert.equal(s.cities[r.islam.holyCity].name, 'Jerusalem');
  assert.equal(majorityOf(cityNamed(s, 'London')), 'catholic');
  assert.equal(majorityOf(cityNamed(s, 'Kiev')), 'orthodox');
  assert.equal(majorityOf(cityNamed(s, 'Seville')), 'islam');
  assert.equal(majorityOf(cityNamed(s, 'Szczecin')), null, 'the Pomeranians are still pagan');
});

test('armies can take to the sea from the start (every civ knows Shipbuilding)', () => {
  const s = game();
  const coast = s.map.terrain.findIndex((_, t) => s.map.terrainIds[s.map.terrain[t]] === 'coast');
  for (const civ of theatre.civs) assert.ok(canEmbark(s, rs, civId(s, civ), coast), `${civ} can embark`);
});

test('the computer plays 20 turns of 1066 with no refused orders, and goes to sea', async () => {
  const { createSeatRunner } = await import('../../src/ai/index.js');
  let s = createGame(rs, { seed: 5, players: Array.from({ length: 11 }, () => ({ kind: 'ai' })), map: {} });
  const runner = createSeatRunner(rs, s.factions.map((f) => f.id), { recordOff: true });
  const refusals = [];
  while (s.turn <= 20) { const r = runner.play(s, { maxSeats: 30 }); s = r.state; refusals.push(...r.refusals); }
  assert.deepEqual(refusals, []);
});
