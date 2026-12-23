// How a crew serves its piece: the same file in both battle games (a 9-pounder and its gunners in 1815, a scorpio and its
// two men in 225 BC). Each piece is three figures in a row in its unit's list: the piece, the man who loads and the man
// who lays and fires. What differs between eras (how long a shot takes, which animations are played, what flies out) comes
// in from the game, so the rules of serving a piece live only here. Original code, MIT.
window.CREWS = {
  // r: the battery, e: what it is shooting at, dt: seconds. h holds the game's own parts:
  //   crew   { cycle, short, load: [animation, seconds before the shot], lay: [the same], fire, loose }
  //   rnd    a random number between two others;  play(figure, animation) starts one and keeps him busy till it ends
  //   face   turns the piece to its target;       shoot(piece, target) sends the shot
  serve(r, e, dt, h) {
    const c = h.crew;
    for (let g = 0; g < r.men.length / 3; g++) {
      const gun = r.men[g * 3], ram = r.men[g * 3 + 1], lin = r.men[g * 3 + 2];
      if (!gun.alive || gun.silent || (!ram.alive && !lin.alive)) continue;
      gun.cyc = (gun.cyc ?? h.rnd(0, 4)) - dt;
      // one man alone serves it, but takes nearly twice as long
      const cycle = c.cycle * (ram.alive && lin.alive ? 1 : c.short);
      if (gun.cyc <= c.load[1] && !gun.rammed) { gun.rammed = true; if (ram.alive) h.play(ram, c.load[0]); }
      if (gun.cyc <= c.lay[1] && !gun.lit) { gun.lit = true; if (lin.alive) h.play(lin, c.lay[0]); else h.play(ram, 'idle'); }
      if (gun.cyc <= 0) {
        gun.cyc = cycle * h.rnd(.9, 1.1); gun.rammed = gun.lit = false; h.play(gun, c.fire); h.face(gun);
        if (c.loose) for (const m of [ram, lin]) if (m.alive) h.play(m, c.loose);
        h.shoot(gun, e);
      }
    }
  },
};
