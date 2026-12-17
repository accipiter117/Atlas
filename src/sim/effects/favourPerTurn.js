// favourPerTurn (docs/DEPTH.md 7): more diplomatic favour each turn (a Peacekeeper).
//   { "effect": "favourPerTurn", "amount": 2 }
export default {
  name: 'favourPerTurn',
  favour: (e) => e.amount,
};
