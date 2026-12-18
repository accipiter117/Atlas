// Historical theatres H7: East Asia, 300 BC (docs/THEATRES.md 4.3; sources in
// docs/theatres/east-asia-sources.md). A historical setup: ten powers with their cities, armies,
// techs and wars of about 300 BC; eight minor powers; the Ru teaching founded at Qufu; three
// uniques and three goals each; and the unification rule (all seven heartland regions make an
// empire, with a new name and a free policy slot).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadReal } from '../data/helpers.js';
import { createGame, CONDITIONS, canEmbark, theatreTurns, yearOf, heartlandHeld, unificationOf } from '../../src/sim/index.js';
import { majorityOf } from '../../src/sim/religion.js';

const { ruleset: rs, report } = await loadReal(['base-ancient', 'earth-maps', 'theatre-east-asia']);
const theatre = rs.theatres.east_asia;
const game = (seed = 1, civ = 'zhao') => createGame(rs, { seed, players: [{ kind: 'human', faction: civ }, ...Array.from({ length: 9 }, () => ({ kind: 'ai' }))], map: {} });
const civId = (s, civ) => s.factions.find((f) => f.civ === civ || f.minor === civ).id;
const cityNamed = (s, name) => Object.values(s.cities).find((c) => c.name === name);

test('loads with no errors: 300 BC to AD 220 with no year 0, Classical to Medieval, embarking on', () => {
  assert.deepEqual(report.messages.filter((m) => m.level === 'error'), []);
  assert.equal(yearOf(rs, 1), -300);
  assert.equal(yearOf(rs, 76), 1, '4 BC is followed by AD 1 (there is no year 0)');
  const last = yearOf(rs, theatreTurns(rs));
  assert.ok(last <= 220 && last > 220 - 4, `the last turn is in AD ${last}`);
  assert.equal(rs.tuning.start.era, 'classical');
  assert.equal(rs.tuning.embark.tech, 'sailing');
  assert.ok(rs.victories.historical.enabled && rs.victories.domination.enabled && !rs.victories.religious.enabled && !rs.victories.score.enabled);
});

test('ten civs, each with a leader and portrait, a trait, one or two uniques for different units (Civ VI style) and three goals', () => {
  assert.equal(theatre.civs.length, 10);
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
    const base = goals.reduce((a, g) => a + g.points, 0);
    assert.equal(base, 7, `${civ}'s goals are worth ${base}`);
  }
});

test('the 300 BC setup: real cities and capitals, armies, wars and alliances', () => {
  const s = game();
  const own = (civ) => Object.values(s.cities).filter((c) => c.faction === civId(s, civ)).map((c) => c.name).sort();
  assert.deepEqual(own('zhao'), ['Dai', 'Handan', 'Jinyang', 'Yunzhong']);
  assert.deepEqual(own('hann'), ['Shangdang', 'Xinzheng', 'Yangzhai'], 'Hann is small and squeezed');
  assert.ok(cityNamed(s, 'Xianyang').originalCapital && cityNamed(s, 'Xianyang').pop === 6);
  assert.equal(cityNamed(s, 'Chengdu').faction, civId(s, 'qin'), 'Qin has held Shu since 316 BC');
  assert.equal(cityNamed(s, 'Luoyang').faction, civId(s, 'zhou'), 'Luoyang is the neutral city of the Zhou kings');
  assert.equal(cityNamed(s, 'Lingshou').faction, civId(s, 'zhongshan'));
  assert.equal(cityNamed(s, 'Yoshinogari').faction, civId(s, 'wa'));
  assert.ok(Object.values(s.units).some((u) => u.type === 'steppe_horse_archer' && u.faction === civId(s, 'xiongnu')));
  const war = (a, b) => s.wars.includes([civId(s, a), civId(s, b)].sort().join('|'));
  assert.ok(war('qin', 'chu') && war('yan', 'gojoseon') && war('zhao', 'xiongnu'));
  assert.equal(s.diplomacy.treaties[[civId(s, 'wei'), civId(s, 'qi')].sort().join('|')]?.kind, 'alliance');
  assert.ok(!Object.values(s.units).some((u) => u.type === 'settler'), 'no settlers in a historical setup');
  assert.equal(majorityOf(cityNamed(s, 'Qufu')), 'ru', 'the Ru teaching is founded at Qufu');
  assert.equal(majorityOf(cityNamed(s, 'Linzi')), 'ru');
  assert.equal(majorityOf(cityNamed(s, 'Xianyang')), null, 'Qin follows the Legalists, not the Ru');
});

test('the heartland: seven regions, each home to its own Warring State at the start', () => {
  const s = game();
  const u = unificationOf(rs);
  assert.equal(u.regions.length, 7);
  for (const r of u.regions) assert.ok(s.map.regionIds.includes(r), `${r} is on the map`);
  assert.equal(rs.text[u.names.qin], 'The Qin Dynasty');
  assert.equal(rs.text[u.names.chu], 'Great Chu');
  for (const civ of ['qin', 'zhao', 'chu', 'qi', 'wei', 'hann', 'yan']) {
    const { held, of } = heartlandHeld(s, rs, civId(s, civ));
    assert.equal(of, 7);
    assert.ok(held <= 1, `${civ} starts with at most its own heartland region (${held})`);
  }
  assert.equal(s.empire ?? null, null);
});

test('armies can take to the sea from the start (every power knows Sailing)', () => {
  const s = game();
  const coast = s.map.terrain.findIndex((_, t) => s.map.terrainIds[s.map.terrain[t]] === 'coast');
  for (const civ of theatre.civs) assert.ok(canEmbark(s, rs, civId(s, civ), coast), `${civ} can embark`);
});

test('the computer plays 20 turns of 300 BC with no refused orders', async () => {
  const { createSeatRunner } = await import('../../src/ai/index.js');
  let s = createGame(rs, { seed: 5, players: Array.from({ length: 10 }, () => ({ kind: 'ai' })), map: {} });
  const runner = createSeatRunner(rs, s.factions.map((f) => f.id), { recordOff: true });
  const refusals = [];
  while (s.turn <= 20) { const r = runner.play(s, { maxSeats: 30 }); s = r.state; refusals.push(...r.refusals); }
  assert.deepEqual(refusals, []);
});
