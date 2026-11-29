// workSpeed (K4): engineers finish war works faster on some worlds (the Home Guard on Vekta and
// Halcyon), as a percentage off the turns.
//   { "effect": "workSpeed", "percent": 50, "worlds": ["vekta", "halcyon"] }
export default {
  name: 'workSpeed',
  workPercent(e, { world }) { return !e.worlds || e.worlds.includes(world) ? e.percent : 0; },
};
