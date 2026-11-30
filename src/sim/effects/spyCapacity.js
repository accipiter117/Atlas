// spyCapacity (districts D4): more spies may be kept at once (the Diplomatic Quarter's Consulate).
//   { "effect": "spyCapacity", "amount": 1 }
export default {
  name: 'spyCapacity',
  spyCapacity(e) { return e.amount ?? 1; },
};
