// influencePerTurn (docs/DEPTH.md 5): more influence towards envoys each turn (an Ambassador).
//   { "effect": "influencePerTurn", "amount": 1 }
export default {
  name: 'influencePerTurn',
  influence: (e) => e.amount,
};
