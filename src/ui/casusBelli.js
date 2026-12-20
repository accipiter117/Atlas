// Casus belli in words (December 2026): the reason a war was declared, for the war alert, the
// Diplomacy screen and the map menu.

/** "a holy war: Zoroastrianism has spread into your cities" and so on. names: { civ(id), city(id), religion(id) }. */
export function cbText(tt, cb, names) {
  if (!cb) return tt('cb.none');
  const p = cb.params ?? {};
  if (cb.id === 'protectAlly') return tt('cb.protectAlly', { other: p.other ? names.civ(p.other) : tt('cb.anAlly') });
  if (cb.id === 'brokenPromise') return tt('cb.brokenPromise', { why: tt(`cb.why.${p.why ?? 'betrayedFriend'}`) });
  if (cb.id === 'religiousWar') return tt('cb.religiousWar', { religion: names.religion(p.religion) });
  if (cb.id === 'competingControl') return p.why === 'reconquest' ? tt('cb.reconquest', { city: names.city(p.city) }) : tt('cb.borders');
  if (cb.id === 'formalWar') return tt('cb.formalWar');
  return tt('cb.none');
}

/** The short name of a casus belli ("Holy war"), or "No just cause". */
export const cbName = (tt, cb) => tt(cb ? `cb.name.${cb.id}` : 'cb.name.none');
