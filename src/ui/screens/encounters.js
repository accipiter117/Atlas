// Leaders and city-states that come to you (December 2026). A card near the top of the
// screen, one at a time, never blocking the map: a city-state introduces itself when you
// meet it, a leader greets you on first meeting, makes you an offer, a demand or a call for
// help (Accept, Refuse, Counter or Decide later), and speaks when it denounces you or goes
// to war. Everything the card offers is also in Diplomacy, so nothing is lost by closing it.

import { el } from '../hud/shared.js';
import { icon } from '../hud/icons.js';
import { leaderLine, leaderOf } from '../leaderVoice.js';
import { dealSentence } from '../diplomacy.js';
import { cbText } from '../casusBelli.js';

export function createEncounters(g) {
  const queue = [];
  let card = null;
  let showing = null;

  function host() {
    if (card?.isConnected) return card;
    card = el(g.doc, 'section', { class: 'encounter', role: 'dialog', 'aria-modal': 'false', 'aria-live': 'polite', dataset: { field: 'encounter' }, hidden: true });
    (g.doc.getElementById('game') ?? g.doc.body).append(card);
    return card;
  }

  const leaderName = (fid) => g.ruleset.text[g.ruleset.leaders?.[leaderOf(g.ruleset, g.v, fid)]?.nameKey] ?? '';
  const say = (fid, moment) => leaderLine(g.ruleset, g.text, leaderOf(g.ruleset, g.v, fid), moment, { civ: g.civName(g.human) });
  const portrait = (fid) => {
    const minor = g.v.factions.find((x) => x.id === fid)?.minor;
    const src = minor ? g.sheets?.[`minor.${minor}`]?.src : g.sheets?.[`leader.${leaderOf(g.ruleset, g.v, fid)}`]?.src;
    return src ? el(g.doc, 'img', { class: 'encounter-face', src, alt: '', width: '64', height: '64' }) : el(g.doc, 'div', { class: 'encounter-face blank' }, icon(g.doc, 'diplomacy', { size: 32 }));
  };

  function close() {
    showing = null;
    host().hidden = true;
    host().classList.remove('war');
    pump();
  }

  /** The leader's head and words. */
  function leaderHead(fid, moment) {
    return el(g.doc, 'div', { class: 'encounter-head' }, portrait(fid),
      el(g.doc, 'div', {},
        el(g.doc, 'h3', {}, g.tt('dip.leaderSays', { leader: leaderName(fid), civ: g.civName(fid) })),
        el(g.doc, 'blockquote', { class: 'dip-quote' }, say(fid, moment))));
  }

  const button = (label, action, onclick, cls = '') => el(g.doc, 'button', { type: 'button', class: `btn small${cls}`, dataset: { action }, onclick }, label);

  function render(item) {
    const box = host();
    const parts = [];
    if (item.kind === 'minor') {
      const f = g.v.factions.find((x) => x.id === item.faction);
      const def = g.ruleset.minors?.[f?.minor];
      const type = g.ruleset.minorTypes?.[def?.type];
      const at = g.ruleset.tuning?.envoys?.suzerainAt ?? 3;
      parts.push(
        el(g.doc, 'div', { class: 'encounter-head' },
          g.sheets?.[`minor.${f?.minor}`]?.src ? el(g.doc, 'img', { class: 'encounter-face', src: g.sheets[`minor.${f.minor}`].src, alt: '', width: '64', height: '64' })
            : el(g.doc, 'div', { class: 'encounter-face cs', style: `--cs:${def?.colour ?? 'var(--muted)'}` }, type?.icon ? icon(g.doc, type.icon, { size: 32 }) : null),
          el(g.doc, 'div', {},
            el(g.doc, 'h3', {}, g.tt('cs.meet.title', { name: g.civName(item.faction) })),
            el(g.doc, 'p', { class: 'small encounter-kind' }, g.tt('cs.meet.type', { type: g.ruleset.text[type?.nameKey] ?? def?.type ?? '' })))),
        def?.descriptionKey ? el(g.doc, 'p', {}, g.ruleset.text[def.descriptionKey] ?? '') : null,
        type?.descriptionKey ? el(g.doc, 'p', { class: 'small' }, g.tt('cs.meet.bonus', { text: g.ruleset.text[type.descriptionKey] ?? '' })) : null,
        el(g.doc, 'p', { class: 'small muted' }, g.tt('cs.meet.how', { at })),
        el(g.doc, 'div', { class: 'end-actions' },
          button(g.tt('cs.meet.ok'), 'encounter-ok', close, ' primary'),
          button(g.tt('cs.meet.open'), 'encounter-open', () => { close(); g.openDiplomacy(item.faction); })));
    } else if (item.kind === 'deal') {
      const deal = (g.v.diplomacy?.deals ?? []).find((x) => x.id === item.deal);
      if (!deal) { close(); return; }
      const moment = deal.kind === 'counter' ? 'counter' : deal.kind === 'demand' ? 'demand' : deal.kind === 'request' ? 'request' : 'offer';
      const cityName = (id) => g.v.cities.find((c) => c.id === id)?.name ?? id;
      const answer = (accept) => {
        const r = g.run({ type: 'answerDeal', faction: g.human, deal: deal.id, accept });
        if (r && !accept && deal.kind === 'demand') g.toast(`${g.civName(deal.from)}: ${say(deal.from, 'demandRefused')}`);
        if (r && accept && deal.kind === 'demand') g.toast(`${g.civName(deal.from)}: ${say(deal.from, 'demandMet')}`);
        close();
      };
      parts.push(
        el(g.doc, 'p', { class: 'small encounter-kind' }, g.tt(`dip.kind.${deal.kind ?? 'offer'}`)),
        leaderHead(deal.from, moment),
        el(g.doc, 'p', { class: 'encounter-deal', dataset: { field: 'encounter-deal' } }, dealSentence(g.tt, g.ruleset, g.civName, g.human, deal, cityName)),
        el(g.doc, 'div', { class: 'end-actions' },
          button(g.tt('dip.respond.accept'), 'encounter-accept', () => answer(true), ' primary'),
          button(g.tt('dip.respond.refuse'), 'encounter-refuse', () => answer(false)),
          deal.kind === 'demand' ? null : button(g.tt('dip.respond.counter'), 'encounter-counter', () => {
            // Turn it down, then open the deal in Diplomacy from your side to change and send back.
            g.run({ type: 'answerDeal', faction: g.human, deal: deal.id, accept: false });
            g.dipUi.selected = deal.from;
            g.dipUi.deal = { give: deal.get, get: deal.give };
            close();
            g.openDiplomacy(deal.from);
          }),
          button(g.tt('dip.respond.later'), 'encounter-later', close)));
    } else if (item.kind === 'war') {
      const names = { civ: (id) => g.civName(id), city: (id) => g.v.cities.find((c) => c.id === id)?.name ?? '?', religion: (id) => g.ruleset.text[g.ruleset.religions?.[id]?.nameKey] ?? id };
      box.classList.add('war');
      parts.push(
        el(g.doc, 'p', { class: 'encounter-kind war-title', dataset: { field: 'war-title' } }, g.tt('war.alert.title', { faction: g.civName(item.faction) })),
        item.major ? leaderHead(item.faction, 'war') : null,
        el(g.doc, 'p', { dataset: { field: 'war-reason' } }, item.joint ? g.tt('war.alert.joint') : g.tt('war.alert.reason', { reason: cbText(g.tt, item.cb, names) })),
        !item.cb && !item.joint ? el(g.doc, 'p', { class: 'small' }, g.tt('war.alert.unprovoked')) : null,
        el(g.doc, 'div', { class: 'end-actions' },
          button(g.tt('war.alert.toArms'), 'encounter-ok', close, ' primary danger'),
          button(g.tt('dip.talk'), 'encounter-open', () => { close(); g.openDiplomacy(item.faction); })));
    } else {
      parts.push(leaderHead(item.faction, item.moment),
        item.moment === 'meet' && item.agenda ? el(g.doc, 'p', { class: 'small muted' }, item.agenda) : null,
        el(g.doc, 'div', { class: 'end-actions' },
          button(g.tt('cs.meet.ok'), 'encounter-ok', close, ' primary'),
          button(g.tt('dip.talk'), 'encounter-open', () => { close(); g.openDiplomacy(item.faction); })));
    }
    box.replaceChildren(...parts.filter(Boolean));
    box.hidden = false;
  }

  function pump() {
    if (showing || !queue.length || g.busy) return;
    showing = queue.shift();
    render(showing);
  }

  /** Read a batch of events (your own command, or a rival's turn) for things that come to you. */
  function onEvents(events) {
    const me = g.human;
    for (const e of events) {
      const major = (fid) => { const f = g.v.factions.find((x) => x.id === fid); return f && !f.minor && fid !== 'raiders'; };
      if (e.type === 'factionMet' && e.faction === me) {
        const f = g.v.factions.find((x) => x.id === e.other);
        if (f?.minor) queue.push({ kind: 'minor', faction: e.other });
        else if (major(e.other)) {
          const ag = g.ruleset.leaders?.[leaderOf(g.ruleset, g.v, e.other)]?.agenda;
          queue.push({ kind: 'say', faction: e.other, moment: 'meet', agenda: ag ? g.tt('dip.theirAgenda', { agenda: `${g.ruleset.text[ag.nameKey] ?? ''}. ${g.ruleset.text[ag.descriptionKey] ?? ''}` }) : null });
        }
      }
      if (e.type === 'dealProposed' && e.target === me && major(e.faction)) queue.push({ kind: 'deal', deal: e.deal });
      if (e.type === 'denounced' && e.target === me && major(e.faction)) queue.push({ kind: 'say', faction: e.faction, moment: 'denounce' });
      // December 2026: war on you is an alert you cannot miss, with their reason.
      if (e.type === 'warDeclared' && e.target === me && e.faction !== 'raiders') queue.unshift({ kind: 'war', faction: e.faction, cb: e.casusBelli ? { id: e.casusBelli, params: e.cbParams } : null, joint: e.joint, major: major(e.faction) });
    }
    pump();
  }

  return { onEvents, pump, close, get showing() { return showing; } };
}
