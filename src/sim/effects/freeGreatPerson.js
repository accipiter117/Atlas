// freeGreatPerson (December 2026): when the wonder is built, the next great person of a kind joins
// at once (Stonehenge's Great Prophet). If none of that kind is open to the builder, faith instead.
//   { "effect": "freeGreatPerson", "kind": "prophet", "faith": 150 }
import { nextGreat, mayRecruit, recruit } from '../greatPeople.js';

export default {
  name: 'freeGreatPerson',
  onBuilt(e, { state, ruleset, city, built }) {
    if (e.source?.kind !== 'building' || e.source.id !== built) return [];
    const events = [];
    const person = nextGreat(state, ruleset, e.kind);
    if (person && mayRecruit(state, ruleset, city.faction, e.kind)) recruit(state, ruleset, city.faction, person, events);
    else if (e.faith) { const f = state.factions.find((x) => x.id === city.faction); f.stocks.faith = (f.stocks.faith ?? 0) + e.faith; }
    return events;
  },
};
