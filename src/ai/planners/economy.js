// Production planner (section 9.3): for each city, every buildable item gets
//   score = baseValue x pathWeight x personality x urgency / sqrt(turns)
// Settlers while there are good sites and room to grow, builders while land
// lies unimproved, defenders when a city has none (more under threat, and an
// army at war), buildings and wonders by what they would add here.

import { wantedTraders } from './trade.js';
import { wantsSpy } from './espionage.js';
import { buildOptions, itemCost, cityYields, adjacencyBonus, buildingDef, districtAdjacency, housingOf, housingGain, placementProblem, mayRecruit, prophetFounding, prophetKind, roomFor } from '../../sim/index.js';
import { planCity } from '../cityPlan.js';
import { categoryWeight, weightsOf, dist } from '../evaluate.js';

export function rankProduction(world, view, ruleset, memory, city, ctx) {
  const w = weightsOf(ruleset, 'economy');
  const gpWeight = (kind) => (mayRecruit(world, ruleset, view.me, kind) ? (w.greatPoint ?? 1) * (prophetFounding(ruleset) && kind === prophetKind(ruleset) ? 2 : 1) : 0);
  const exp = weightsOf(ruleset, 'expansion');
  const mil = weightsOf(ruleset, 'military');
  const prod = Math.max(1, cityYields(world, ruleset, city).total.production);
  const mine = view.units.filter((u) => u.faction === view.me);
  const myCities = view.cities.filter((c) => c.faction === view.me);
  const isTag = (u, tag) => (ruleset.units[u.type].tags ?? []).includes(tag);
  const combat = (id) => !ruleset.unitClasses[ruleset.units[id].class]?.civilian;
  const settlers = mine.filter((u) => isTag(u, 'founder')).length + myCities.filter((c) => c.queue[0]?.id === 'settler' && c.id !== city.id).length;
  const builders = mine.filter((u) => isTag(u, 'worker')).length;
  const defenders = mine.filter((u) => combat(u.type) && dist(view.map, u.tile, city.tile) <= 1).length;
  const options = buildOptions(world, ruleset, city);
  // D2: housing is worth most when the city is at or near its cap (economy.housingNear / housingFar).
  const housing = housingOf(world, ruleset, city);
  const room = housing ? Math.floor(housing.total) - city.pop : 99;
  // D7: at or over the cap a city grows at a quarter of its food or not at all, so housing is
  // worth most there (economy.housingAtCap), then one short of it (housingNear), else little.
  const housingValue = (item) => (housing ? housingGain(world, ruleset, city, item) * (room <= 0 ? w.housingAtCap ?? 5 : room <= 1 ? w.housingNear ?? 2.5 : w.housingFar ?? 0.4) : 0);
  // D7: the city's plan: the tile each district should go on, chosen together (cityPlan.js).
  const weight = (y) => categoryWeight(ruleset, view, memory, y);
  let plan = null;
  const planOf = () => {
    if (!plan) {
      if (memory.cityPlansTurn !== view.turn) { memory.cityPlans = {}; memory.cityPlansTurn = view.turn; }
      const key = `${view.turn}:${city.id}`;
      plan = memory.cityPlans[key] ??= planCity(world, ruleset, city, weight, { lostYield: w.planLostYield ?? 0.15, speculative: w.planSpeculative ?? 0.5 });
    }
    return plan;
  };
  const out = [];
  for (const item of options) {
    const turns = Math.max(1, Math.ceil(itemCost(ruleset, item, world, city) / prod));
    let value = 0;
    let reasonKey = 'ai.reason.build';
    const params = { item: item.id, city: city.name };
    if (item.kind === 'unit') {
      const def = ruleset.units[item.id];
      if ((def.tags ?? []).includes('founder')) {
        if (city.pop < 2 || settlers > Math.floor(myCities.length / 2) || myCities.length + settlers >= (exp.targetCities ?? 8) || !(ctx.sites?.length)) continue;
        // Early cities matter most: settling is worth far more while the empire is small.
        value = 10 * categoryWeight(ruleset, view, memory, 'settle') * (myCities.length < (exp.earlyCities ?? 3) ? (exp.earlyBoost ?? 3) : 1);
        reasonKey = 'ai.reason.settler';
      } else if ((def.tags ?? []).includes('worker')) {
        if (builders >= Math.min(w.maxBuilders ?? 4, Math.ceil(myCities.length * (w.builderPerCities ?? 1.5) / 2))) continue;
        value = 7 * categoryWeight(ruleset, view, memory, 'builder');
        reasonKey = 'ai.reason.builder';
      } else if ((def.tags ?? []).includes('spy')) {
        if (!wantsSpy(world, ruleset, view)) continue;
        value = (weightsOf(ruleset, 'espionage').value ?? 6) * categoryWeight(ruleset, view, memory, 'military') * 0.5 + 2;
        reasonKey = 'ai.reason.spy';
      } else if ((def.tags ?? []).includes('trader')) {
        // Traders while routes are short of the wanted number (each route was a trader).
        const routes = (view.trade?.routes ?? []).filter((r) => r.faction === view.me).length;
        const traders = mine.filter((u) => isTag(u, 'trader')).length;
        if (routes + traders >= wantedTraders(ruleset, view, memory)) continue;
        value = (weightsOf(ruleset, 'trade').value ?? 9) * categoryWeight(ruleset, view, memory, 'gold');
        reasonKey = 'ai.reason.trader';
      } else if ((def.tags ?? []).includes('archaeologist')) {
        // December 2026: one archaeologist while there are sites to dig and artifact slots free.
        if (mine.some((u) => isTag(u, 'archaeologist')) || !(view.antiquity?.length) || !roomFor(world, ruleset, view.me, 'artifact')) continue;
        value = 6 * categoryWeight(ruleset, view, memory, 'culture');
        reasonKey = 'ai.reason.archaeologist';
      } else if (def.class === 'recon') {
        // One scout while most of the map is unknown.
        const known = view.fog.filter((f) => f !== 0).length / view.fog.length;
        const scouts = mine.filter((u) => ruleset.units[u.type].class === 'recon').length;
        if (scouts > 0 || known > 0.35) continue;
        value = 11 * categoryWeight(ruleset, view, memory, 'settle');
        reasonKey = 'ai.reason.scout';
      } else if ((def.domain ?? ruleset.unitClasses[def.class]?.domain) === 'space') {
        // K5: warships when the star map planner wants them (the enemy holds or threatens our home orbit).
        const carrier = (def.space?.capacity ?? 0) > 0 && !def.strength;
        if (carrier ? !memory.carriersWanted : !memory.shipsWanted || !def.strength) continue;
        value = carrier ? weightsOf(ruleset, 'starmap').carrierValue ?? 9 : (weightsOf(ruleset, 'starmap').shipValue ?? 10) * (def.strength / 30);
        reasonKey = carrier ? 'ai.reason.carrier' : 'ai.reason.warship';
      } else if (combat(item.id)) {
        const strength = Math.max(def.strength, def.rangedStrength ?? 0);
        const needDefence = defenders < (mil.defendersPerCity ?? 1);
        const urgency = ctx.threatAt(city.tile) > 0 ? (mil.threatUrgency ?? 3) : 1;
        const war = ctx.atWar ? 1 : 0;
        const army = mine.filter((u) => combat(u.type)).length;
        // No new army while gold is falling: upkeep would bankrupt the faction.
        // K5: a fleet faction that wants an army group to carry (memory.troopsWanted) trains for it too.
        const wantArmy = (war && army < myCities.length * (mil.armyPerCityAtWar ?? 2) + (memory.troopsWanted ?? 0)) && (view.lastNetGold ?? 0) >= 0;
        if (!needDefence && !wantArmy && urgency === 1) continue;
        // Prefer the strongest unit for its cost; naval units only for a reason.
        const domain = def.domain ?? 'land';
        if (domain === 'sea' || domain === 'space') continue;
        value = (needDefence ? 12 : 8) * (strength / 30) * urgency * categoryWeight(ruleset, view, memory, 'military');
        // Siege engines matter more in a war (military.siegeAtWar in data; 1 when absent).
        if (war && !needDefence && def.class === 'siege') value *= mil.siegeAtWar ?? 1;
        reasonKey = needDefence ? 'ai.reason.defender' : 'ai.reason.army';
      } else {
        continue;
      }
    } else if (item.kind === 'repair') {
      // D4: a pillaged district gives nothing until mended.
      value = w.repairValue ?? 10;
      reasonKey = 'ai.reason.district';
    } else if (item.kind === 'district') {
      // D7: a district goes on its planned tile (if that tile is still free), worth its adjacency
      // there plus what it adds to its planned neighbours, plus part of the best building it opens.
      const planned = planOf().get(item.id);
      if (planned && planned.tile !== item.tile && !placementProblem(world, ruleset, city, item.id, planned.tile)) item.tile = planned.tile;
      const adj = districtAdjacency(world, ruleset, city, item.id, item.tile);
      for (const [y, n] of Object.entries(adj.total)) value += n * weight(y);
      if (planned?.tile === item.tile) value += planned.gain * (w.districtNeighbour ?? 1);
      let opens = 0;
      for (const b of Object.values(ruleset.buildings ?? {})) {
        if (b.district !== item.id && b.district !== ruleset.districts[item.id]?.replaces) continue;
        let v = 0;
        for (const [y, n] of Object.entries(b.yields ?? {})) v += n * weight(y);
        v += (b.amenities ?? 0) * 0.8 + (b.effects?.length ?? 0) * 1.2;
        opens = Math.max(opens, v);
      }
      const def = ruleset.districts[item.id];
      // December 2026: great person points (the Great Prophet who founds a religion counts double).
      for (const [kind, n] of Object.entries(def?.greatPeople ?? {})) value += n * gpWeight(kind);
      value += opens * (w.districtOpens ?? 0.6) + (def?.effects?.length ?? 0) * 1.5 + (def?.amenities ?? 0) * 0.8 + Object.values(def?.yields ?? {}).reduce((a2, n) => a2 + n, 0);
      value += housingValue(item);
      // Unique districts are a civ's strength: pushed up (economy.districtUnique).
      if (def?.requires?.faction) value *= w.districtUnique ?? 1.3;
      reasonKey = 'ai.reason.districtPlaced';
      params.gain = adj.total;
      params.why = adj.parts.map((p) => ({ from: p.from, count: p.count }));
      if (value <= 0) continue;
    } else {
      const def = buildingDef(ruleset, item.id);
      const amen = ctx.unhappy(city) ? 3 : 0.8;
      for (const [y, n] of Object.entries(def.yields ?? {})) value += n * categoryWeight(ruleset, view, memory, y);
      for (const a of adjacencyBonus(world, ruleset, { ...city, buildings: [...city.buildings, item.id] }, item.id)) value += a.amount * categoryWeight(ruleset, view, memory, a.yield);
      value += (def.amenities ?? 0) * amen + (def.effects?.length ?? 0) * 1.2 + (def.defence ? (ctx.threatAt(city.tile) ? 4 : 0.3) : 0);
      value += (def.influence ?? 0) * categoryWeight(ruleset, view, memory, 'influence');
      // December 2026: a building in a district earns that district's great person points.
      const host = def.district ? ruleset.districts?.[def.district] : null;
      for (const kind of Object.keys(host?.greatPeople ?? {})) value += (ruleset.tuning.greatPeople?.perBuilding ?? 1) * gpWeight(kind);
      value -= (def.upkeep ?? 0) * 0.6;
      value += housingValue(item);
      // K5: orbital guns when the enemy holds or threatens our home orbit.
      if (def.orbitalGuns && memory.shipsWanted) value += (weightsOf(ruleset, 'starmap').gunValue ?? 8) * (def.orbitalGuns / 15);
      if (def.project && !def.effects?.length && !def.orbitalGuns) {
        // A science victory project: worth a lot to a science-minded AI, something to anyone.
        value = 3 * categoryWeight(ruleset, view, memory, 'project');
        reasonKey = 'ai.reason.project';
      } else if (item.kind === 'wonder') {
        value = value * 0.8 + 2 * categoryWeight(ruleset, view, memory, 'wonder');
        if (view.turn < (exp.wonderFromTurn ?? 30)) value *= 0.4;
        reasonKey = 'ai.reason.wonder';
      }
      if (value <= 0) continue;
    }
    out.push({ cmd: { type: 'setProduction', faction: view.me, city: city.id, item }, score: value / Math.sqrt(turns), reasonKey, params });
  }
  return out.sort((a, b) => b.score - a.score || a.cmd.item.id.localeCompare(b.cmd.item.id));
}
