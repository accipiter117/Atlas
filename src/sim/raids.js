// K4 special orders: the ISA Fleet's recon sweep and the Shadow Marshals' sabotage raids.
//
// reconSweep { faction, tile, world? }: a faction with a reconSweep effect (radius > 0) reveals a
//   circle of that radius on the active world once per turn. The circle stays seen until the end
//   of the faction's next turn (state.sweeps, kept for this turn and the last).
// sabotage { faction, unit, tile }: a unit tagged 'saboteur' wrecks an enemy work on the next hex,
//   or damages an enemy base there by tuning combat.raidDamage. Either way it ends the unit's move.

import { atWar } from './diplomacy.js';
import { activeWorld } from './worlds.js';
import { neighbourCache } from './map.js';
import { currentFactionId } from './queries.js';
import { cityMaxHp } from './combat.js';
import { removeWork, workAt } from './war.js';
import { sumHook } from './effects/index.js';
import { updateVisibility } from './visibility.js';

const err = (code, message) => ({ code, message });

/** How far this faction's recon sweep reaches (0 if it has none). */
export function sweepRadius(state, ruleset, factionId) {
  return sumHook('sweepRadius', state, ruleset, factionId, {});
}

/** Has this faction already swept this turn? */
export function sweptThisTurn(state, factionId) {
  return (state.sweeps ?? []).some((s) => s.faction === factionId && s.turn === state.turn);
}

export const reconSweep = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return err('notYourTurn', 'It is not your turn');
    if (sweepRadius(state, ruleset, cmd.faction) <= 0) return err('noSweep', 'You have no recon sweep');
    if (sweptThisTurn(state, cmd.faction)) return err('sweptAlready', 'You have swept once this turn');
    const t = cmd.tile;
    if (!Number.isInteger(t) || t < 0 || t >= state.map.terrain.length) return err('badTile', 'Choose a hex on this world');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const radius = sweepRadius(state, ruleset, cmd.faction);
    state.sweeps = (state.sweeps ?? []).filter((s) => s.turn >= state.turn - 1);
    state.sweeps.push({ faction: cmd.faction, world: activeWorld(state), tile: cmd.tile, radius, turn: state.turn });
    updateVisibility(state, ruleset, cmd.faction);
    events.push({ type: 'reconSweep', faction: cmd.faction, world: activeWorld(state), tile: cmd.tile, radius });
  },
};

/** The enemy target of a raid on this hex: a work or a base, or null. */
export function raidTarget(state, ruleset, factionId, tile) {
  const city = Object.values(state.cities ?? {}).find((c) => c.tile === tile);
  if (city && city.faction !== factionId && atWar(state, factionId, city.faction)) return { kind: 'base', city };
  const w = workAt(state, ruleset, tile);
  if (w?.faction && atWar(state, factionId, w.faction)) return { kind: 'work', work: w };
  return null;
}

export const sabotage = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return err('notYourTurn', 'It is not your turn');
    const unit = state.units?.[cmd.unit];
    if (!unit || unit.faction !== cmd.faction) return err('notYourUnit', 'That is not your unit');
    if (!(ruleset.units[unit.type]?.tags ?? []).includes('saboteur')) return err('notSaboteur', 'Only special forces can sabotage');
    if (!(unit.moves > 0)) return err('noMoves', 'That unit has no moves left');
    if (!neighbourCache(state.map)[unit.tile].includes(cmd.tile)) return err('notAdjacent', 'Sabotage a hex next to the unit');
    if (!raidTarget(state, ruleset, cmd.faction, cmd.tile)) return err('noTarget', 'No enemy work or base there');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const target = raidTarget(state, ruleset, cmd.faction, cmd.tile);
    unit.moves = 0;
    if (target.kind === 'work') {
      removeWork(state, cmd.tile);
      events.push({ type: 'sabotage', faction: cmd.faction, unit: unit.id, tile: cmd.tile, work: target.work.id, victim: target.work.faction, world: activeWorld(state) });
      return;
    }
    const city = target.city;
    const dmg = ruleset.tuning?.combat?.raidDamage ?? 30;
    city.hp = Math.max(0, (city.hp ?? cityMaxHp(ruleset, city)) - dmg);
    city.lastAttacked = state.turn;
    events.push({ type: 'sabotage', faction: cmd.faction, unit: unit.id, tile: cmd.tile, city: city.id, cityDamage: dmg, victim: city.faction, world: activeWorld(state) });
  },
};
