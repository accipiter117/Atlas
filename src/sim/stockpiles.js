// Strategic resource stockpiles (December 2026 depth pass, docs/DEPTH.md section 7; Civilization
// VI: Gathering Storm).
//
// With tuning.stockpiles.on, an improved source of a strategic resource (horses, iron) no longer
// simply unlocks the units that need it: each source in your land (or received in a deal) adds
// perSource to your stockpile at the start of your turn, up to a cap that grows with your era, and
// each unit that needs the resource costs unitCost from the stockpile when it is finished (its own
// resourceCost if it names one). A unit can be started only while the stockpile holds its cost.

import { eraOf } from './progression.js';
import { resourceImproved } from './map.js';
import { receivedResources, givenResources } from './diplomacy.js';

const tun = (ruleset) => ruleset.tuning?.stockpiles ?? null;
export const stockpilesOn = (ruleset) => Boolean(tun(ruleset)?.on);

/** Sources of a strategic resource a faction holds: improved in its land, plus received, less given. */
export function sourcesOf(state, ruleset, factionId, resourceId) {
  const map = state.map;
  const want = ruleset.resources?.[resourceId];
  if (!want || !map?.improvement) return 0;
  let n = receivedResources(state, factionId).filter((r) => r === resourceId).length - givenResources(state, factionId).filter((r) => r === resourceId).length;
  for (let i = 0; i < state.owner.length; i += 1) {
    const o = state.owner[i];
    if (o === null || state.cities?.[o]?.faction !== factionId) continue;
    if (map.resource[i] < 0 || map.resourceIds[map.resource[i]] !== resourceId) continue;
    if (resourceImproved(state, ruleset, i)) n += 1;
  }
  return Math.max(0, n);
}

/** A faction's stockpile cap for any one resource. */
export function stockpileCap(state, ruleset, factionId) {
  const t = tun(ruleset);
  return (t.cap ?? 30) + (t.capPerEra ?? 10) * (ruleset.eras?.[eraOf(state, ruleset, factionId)]?.index ?? 0);
}

/** What a unit costs from the stockpile (0 if it needs no resource). */
export function unitResourceCost(ruleset, def) {
  if (!def?.requires?.resource) return 0;
  return def.resourceCost ?? tun(ruleset)?.unitCost ?? 10;
}

/** The strategic resources in these rules. */
export const strategicResources = (ruleset) => Object.values(ruleset.resources ?? {}).filter((r) => r.class === 'strategic' || r.class === 'fuel').map((r) => r.id);

/** Start of a faction's turn (working copy): each source adds to the stockpile. */
export function startStockpileTurn(state, ruleset, factionId) {
  if (!stockpilesOn(ruleset) || !state.map) return;
  const f = state.factions.find((x) => x.id === factionId);
  if (!f) return;
  state.stockpiles ??= {};
  const mine = (state.stockpiles[factionId] ??= {});
  const cap = stockpileCap(state, ruleset, factionId);
  for (const r of strategicResources(ruleset)) {
    const gain = sourcesOf(state, ruleset, factionId, r) * (tun(ruleset).perSource ?? 2);
    if (gain || mine[r]) mine[r] = Math.min(cap, (mine[r] ?? 0) + gain);
  }
}

/** Can the faction afford a unit's resource now? */
export function canAffordResource(state, ruleset, factionId, def) {
  const cost = unitResourceCost(ruleset, def);
  return !cost || (state.stockpiles?.[factionId]?.[def.requires.resource] ?? 0) >= cost;
}

/** Take a finished unit's resource from the stockpile (working copy). */
export function spendResource(state, ruleset, factionId, def) {
  const cost = unitResourceCost(ruleset, def);
  if (!cost || !state.stockpiles?.[factionId]) return;
  const r = def.requires.resource;
  state.stockpiles[factionId][r] = Math.max(0, (state.stockpiles[factionId][r] ?? 0) - cost);
}
