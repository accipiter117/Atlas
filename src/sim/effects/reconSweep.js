// reconSweep (K4): once a turn, reveal a circle of a world for a turn (the reconSweep order).
//   { "effect": "reconSweep", "radius": 5 }
export default {
  name: 'reconSweep',
  sweepRadius(e) { return e.radius; },
};
