// Killzone Extrasolar War K10: the war news. What happened in the war since your last turn, as
// your side's high command would hear it: bases taken and lost, worlds won, landings, battles in
// orbit, enemy fleets sighted near your worlds, sieges of your bases, strikes, the war council,
// partisans and raids, and how both sides' war support moved. Each line names its world so the
// screen can take you there.
//
// Read-only: it turns events into lines ({ icon, text, world, tile, tone }); it changes nothing.

const MAX = 10;

/**
 * The news lines for a batch of events (a round of other seats' turns).
 * g gives the view (v), sideOf, civName, worldName, cityNameOf, ruleset and tt.
 */
export function warNews(g, events) {
  if (!g.v.war) return [];
  const tt = g.tt;
  const mySide = g.v.war.side;
  const enemy = (f) => f && f !== 'raiders' && g.sideOf(f) === 1 - mySide;
  const ours = (f) => f && g.sideOf(f) === mySide;
  // Worlds your side cares about: where it holds a base or has a fleet (enemy movements there are news).
  const watched = new Set((g.v.space?.worlds ?? []).filter((w) => (w.baseList ?? []).some((b) => ours(b.faction))).map((w) => w.id));
  for (const f of g.v.space?.fleets ?? []) if (ours(f.faction) && !f.transit) watched.add(f.at);
  const sideName = (side) => g.ruleset.text[`side.${side}.name`] ?? '';
  const out = [];
  // weight orders lines of the same tone: bases lost or taken first, then sieges and landings.
  const add = (icon, text, world = null, tile = null, tone = 'neutral', weight = 2) => out.push({ icon, text, world, tile, tone, weight });
  const support = { 0: { n: 0, why: new Set() }, 1: { n: 0, why: new Set() } };
  const sighted = new Set();
  for (const e of events) {
    const where = e.world ? g.worldName(e.world) : '';
    switch (e.type) {
      case 'cityCaptured':
        if (ours(e.faction)) add('city', tt('news.baseTaken', { faction: g.civName(e.faction), city: e.name, world: where }), e.world, e.tile, 'good', 0);
        else if (ours(e.from)) add('city', tt('news.baseLost', { faction: g.civName(e.faction), city: e.name, world: where }), e.world, e.tile, 'bad', 0);
        break;
      case 'worldCaptured':
        add('victory', tt('news.worldHeld', { side: sideName(e.side), world: g.worldName(e.world) }), e.world, null, e.side === mySide ? 'good' : 'bad');
        break;
      case 'armyLanded':
        if (ours(e.faction) && e.faction !== g.human) add('fleet', tt('news.allyLanded', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'good');
        else if (enemy(e.faction) && watched.has(e.world)) add('fleet', tt('news.enemyLanded', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'bad', 1);
        break;
      case 'spaceBattle': {
        const mine = ours(e.attacker) || watched.has(e.world);
        if (!mine) break;
        const won = e.winner === 'attacker' ? ours(e.attacker) : !ours(e.attacker);
        add('fleet', tt(won ? 'news.spaceWon' : 'news.spaceLost', { world: where }), e.world, null, won ? 'good' : 'bad');
        break;
      }
      case 'fleetArrived':
        if (enemy(e.faction) && watched.has(e.world) && !sighted.has(e.world)) {
          sighted.add(e.world);
          add('fleet', tt('news.fleetSighted', { faction: g.civName(e.faction), world: where }), e.world, null, 'bad');
        }
        break;
      case 'baseBesieged':
        if (ours(e.faction)) add('city', tt('news.besieged', { city: g.cityNameOf(e.city), world: where, hp: e.hp }), e.world, null, 'bad', 1);
        else if (enemy(e.faction)) add('city', tt('news.besieging', { city: g.cityNameOf(e.city), world: where, hp: e.hp }), e.world, null, 'good');
        break;
      case 'orbitalStrike':
        if (enemy(e.faction) && watched.has(e.world)) add('strength', tt('news.struck', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'bad');
        else if (ours(e.faction) && e.faction !== g.human && e.city) add('strength', tt('news.allyStruck', { faction: g.civName(e.faction), city: g.cityNameOf(e.city), world: where }), e.world, e.tile, 'good');
        break;
      case 'warheadLaunched':
        // K11: everyone hears of a warhead.
        add('strength', tt('news.warhead', { faction: g.civName(e.faction), world: where }), e.world, e.tile, ours(e.faction) ? 'neutral' : 'bad', 1);
        break;
      case 'landingBattle':
        if (enemy(e.faction) && watched.has(e.world)) add('fleet', tt(e.won ? 'news.enemyLanded' : 'news.landingBeaten', { faction: g.civName(e.faction), world: where }), e.world, e.tile, e.won ? 'bad' : 'good');
        break;
      case 'councilDecided':
        if (e.side === mySide) add('diplomacy', tt('news.council', { world: g.worldName(e.world) }), e.world, null, 'neutral');
        break;
      case 'partisansRise':
        if (ours(e.faction)) add('strength', tt('news.partisans', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'good');
        break;
      case 'sabotage':
        if (ours(e.victim)) add('spy', tt('news.sabotaged', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'bad');
        else if (ours(e.faction) && e.faction !== g.human) add('spy', tt('news.allySabotage', { faction: g.civName(e.faction), world: where }), e.world, e.tile, 'good');
        break;
      case 'warSupport':
        support[e.side].n += e.delta;
        if (e.why) support[e.side].why.add(e.why);
        break;
      default:
    }
  }
  // War support last: one line a side, with the reasons.
  const reason = (w) => g.ruleset.text[`news.why.${w}`] ?? g.tt(`news.why.${w}`);
  for (const side of [mySide, 1 - mySide]) {
    const s = support[side];
    if (!s.n) continue;
    add('war', tt(s.n > 0 ? 'news.supportUp' : 'news.supportDown', { side: sideName(side), n: Math.abs(s.n), why: [...s.why].map(reason).join(', ') }), null, null,
      (s.n > 0) === (side === mySide) ? 'good' : 'bad');
  }
  // The most important first: losses and threats, then gains, then the rest.
  const rank = { bad: 0, good: 1, neutral: 2 };
  return out.map((x, i) => ({ ...x, i })).sort((a, b) => rank[a.tone] - rank[b.tone] || a.weight - b.weight || a.i - b.i).slice(0, MAX).map(({ i, weight, ...x }) => x);
}
