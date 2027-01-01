// Once every place has put itself on the list: the rest of the game asks one thing about all of them
'use strict';
window.BOGTOWN_ = (() => { const L = [BOGTOWN, BOGSHIP], Q = { up: 0 }; const each = f => L.forEach(f);
  Q.make = () => each(q => q.make()); Q.raise = B => { each(q => q.raise(B)); Q.up = 1; Q.tris = L.reduce((a, q) => a + q.tris, 0); }; Q.light = uni => { BOGTOWN.light(uni); BOGSHIP.lightDecks(uni); };
  Q.show = (x, z, flip) => each(q => q.show(x, z, flip)); Q.tick = (dt, t) => each(q => q.tick(dt, t)); Q.covers = (x, z, r) => L.some(q => q.covers(x, z, r)); Q.hit = (...a) => L.some(q => q.hit(...a));
  Q.top = (x, z, from) => { const a = BOGTOWN.top(x, z, from); return a !== null ? a : BOGSHIP.top(x, z, from); };
  // The town's boxes move with his feet. The ship's never do: on board, heights are real ones (BOGV.aboard)
  Q.boxes = (solids, occ) => { BOGTOWN.boxes(solids, occ); BOGSHIP.boxes(solids, occ); }; Q.sink = (...a) => BOGTOWN.sink(...a); return Q; })();
