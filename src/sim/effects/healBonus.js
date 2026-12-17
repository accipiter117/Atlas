// healBonus: units heal more each turn. On a trait it reaches every unit;
// on a building, units standing in that city's land.
//   { "effect": "healBonus", "amount": 10 }
export default {
  name: 'healBonus',
  heal(e, { state, unit }) {
    // From a building, a governor or a great person: units standing in that city's land.
    if (e.source?.city !== undefined) return state.owner?.[unit.tile] === e.source.city ? e.amount : 0;
    return e.amount;
  },
};
