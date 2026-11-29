// fleetRange (K4): a fleet that starts its turn at a world may move extra lanes that turn
// (the Helghast Navy from Ardent Platform).
//   { "effect": "fleetRange", "world": "ardent", "amount": 1 }
export default {
  name: 'fleetRange',
  fleetMoves(e, { fleet }) { return fleet?.at === e.world ? e.amount : 0; },
};
