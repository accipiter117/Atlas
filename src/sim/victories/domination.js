// Historical theatres H2: domination by region share. On a big real map "hold every capital"
// is unrealistic, so a faction wins by holding a share of the map's named regions (Italia,
// Hispania...) for a number of turns in a row (theatre.domination, else the victory's params:
// regionShare, default 0.6; turns, default 10).
//
// A faction holds a region when its cities own more than half of that region's land.

/** Regions each faction holds now: { factionId: count }, and how many regions there are. */
export function regionsHeld(state, ruleset) {
  const map = state.map;
  if (!map?.region || !map.regionIds?.length || !state.owner) return { held: {}, total: 0 };
  const land = new Array(map.regionIds.length).fill(0);
  const owned = map.regionIds.map(() => ({}));
  for (let i = 0; i < map.region.length; i += 1) {
    const r = map.region[i];
    if (r < 0 || ruleset.terrain[map.terrainIds[map.terrain[i]]]?.water) continue;
    land[r] += 1;
    const cityId = state.owner[i];
    const f = cityId !== null && cityId !== undefined ? state.cities[cityId]?.faction : null;
    if (f) owned[r][f] = (owned[r][f] ?? 0) + 1;
  }
  const held = {};
  let total = 0;
  for (let r = 0; r < land.length; r += 1) {
    if (!land[r]) continue;
    total += 1;
    for (const [f, n] of Object.entries(owned[r])) if (n * 2 > land[r]) held[f] = (held[f] ?? 0) + 1;
  }
  return { held, total };
}

const settings = (ruleset, params) => {
  const t = Object.values(ruleset.theatres ?? {})[0]?.domination ?? {};
  return { share: t.regionShare ?? params.regionShare ?? 0.6, turns: t.turns ?? params.turns ?? 10 };
};

/** End of each round (src/sim/turn.js): how long each faction has held the share. */
export function dominationRound(state, ruleset) {
  const v = Object.values(ruleset.victories ?? {}).find((x) => x.enabled && x.module === 'domination');
  if (!v) return;
  const { share, turns } = settings(ruleset, v.params ?? {});
  const { held, total } = regionsHeld(state, ruleset);
  state.domination ??= {};
  for (const f of state.factions) {
    const enough = total > 0 && (held[f.id] ?? 0) >= Math.ceil(share * total);
    state.domination[f.id] = enough ? Math.min(turns, (state.domination[f.id] ?? 0) + 1) : 0;
  }
}

export default {
  winner(state, ruleset, params) {
    const { turns } = settings(ruleset, params);
    const best = state.factions.filter((f) => f.alive && (state.domination?.[f.id] ?? 0) >= turns).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
    return best?.id ?? null;
  },
  progress(state, ruleset, params, factionId) {
    const { share, turns } = settings(ruleset, params);
    const { held, total } = regionsHeld(state, ruleset);
    const streak = state.domination?.[factionId] ?? 0;
    return { value: held[factionId] ?? 0, target: Math.max(1, Math.ceil(share * total)), turnsLeft: streak ? Math.max(0, turns - streak) : null };
  },
};
