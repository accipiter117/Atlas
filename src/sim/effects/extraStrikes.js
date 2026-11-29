// extraStrikes (K4): each cruiser may strike (or drop supplies) more times a turn.
//   { "effect": "extraStrikes", "amount": 1 }
export default {
  name: 'extraStrikes',
  strikes(e) { return e.amount; },
};
