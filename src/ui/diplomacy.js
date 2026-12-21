// The diplomacy overlay (D), from the wireframe in section 10.3: the leaders
// you have met with their status and opinion of you; for the one selected,
// every reason behind that opinion, their agenda, and buttons to make peace,
// make a deal, denounce or declare war. The deal panel shows the likely
// answer before you send, using the same evaluateDeal the AI answers with
// (from what you can see, so "likely"). Offers made to you wait at the top.

import { t, formatText } from '../data/text.js';
import { cbText, cbName } from './casusBelli.js';
import { icon } from './hud/icons.js';
import { statusOf, wouldAccept, dealProblem, atWar, pairKey, giftInfluence, giftProblem, envoyProblem, areFriends, allianceLevel, counterOffer, resourceImproved } from '../sim/index.js';
import { leaderLine, leaderOf, greetingFor } from './leaderVoice.js';

function el(doc, tag, props = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (typeof v === 'boolean') node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

/** Improved luxury and strategic resources a faction is known to have (from the tiles you have seen). */
export function knownResources(world, ruleset, factionId) {
  const map = world.map;
  const out = new Set();
  for (let i = 0; i < (map.owner ?? []).length; i += 1) {
    const o = map.owner[i];
    if (!o || world.cities[o]?.faction !== factionId || map.resource[i] < 0) continue;
    const id = map.resourceIds[map.resource[i]];
    const res = ruleset.resources[id];
    if (res && res.class !== 'bonus' && resourceImproved(world, ruleset, i)) out.add(id);
  }
  return [...out].sort();
}

/** One sentence for a deal item. */
function itemText(tt, ruleset, name, x, cityName = (id) => id) {
  if (x.type === 'gold') return tt('dip.item.gold', { n: x.amount });
  if (x.type === 'goldPerTurn') return tt('dip.item.goldPerTurn', { n: x.amount, turns: ruleset.tuning?.diplomacy?.dealValues?.goldPerTurnTurns ?? 30 });
  if (x.type === 'resource') return ruleset.text[ruleset.resources[x.resource]?.nameKey] ?? x.resource;
  if (x.type === 'jointWar') return tt('dip.item.jointWar', { faction: name(x.target) });
  if (x.type === 'city') return tt('dip.item.city', { city: cityName(x.city) });
  if (x.type === 'alliance' && x.alliance) return tt('dip.item.allianceType', { type: ruleset.text[ruleset.allianceTypes?.[x.alliance]?.nameKey] ?? x.alliance });
  return tt(`dip.item.${x.type}`);
}

export function dealSentence(tt, ruleset, name, me, deal, cityName = (id) => id) {
  const theyGive = deal.from === me ? deal.get : deal.give;
  const youGive = deal.from === me ? deal.give : deal.get;
  const list = (xs) => (xs.length ? xs.map((x) => itemText(tt, ruleset, name, x, cityName)).join(', ') : tt('dip.nothing'));
  return tt('dip.dealLine', { give: list(youGive), get: list(theyGive) });
}

/**
 * state: { selected, deal: { give, get } | null } kept by the caller.
 * act: { propose(target, give, get), answer(dealId, accept), denounce(target), declareWar(target), select(id), editDeal(deal), close() }
 */
export function renderDiplomacy(doc, host, { world, view, ruleset, text, name, leaderName, portrait = () => null, ui, act }) {
  const tt = (k, a) => t(text, k, a);
  const say = (key) => ruleset.text[key] ?? text[key] ?? '';
  const me = view.me;
  const metAll = view.factions.filter((f) => f.id !== me && f.alive && view.opinions?.[f.id]);
  // H3: minor powers have their own list and panel.
  const met = metAll.filter((f) => !f.minor);
  const minors = metAll.filter((f) => f.minor && view.minors?.[f.id]);
  // December 2026: casus belli, warmongering and fear.
  const cbNames = { civ: (id) => name(id), city: (id) => world.cities?.[id]?.name ?? '?', religion: (id) => say(ruleset.religions?.[id]?.nameKey) || id };
  const bestCb = (id) => (view.casusBelli?.[id] ?? [])[0] ?? null;
  const cbLine = (id) => (bestCb(id) ? tt('dip.cbYours', { reason: cbText(tt, bestCb(id), cbNames) }) : tt('dip.cbNone'));
  const warLabel = (id) => (bestCb(id) ? tt('dip.declareWarCb', { reason: cbName(tt, bestCb(id)) }) : tt('dip.declareWarUnprovoked'));
  const warStanding = (id) => {
    const fear = view.fear?.[id];
    const level = (n) => (n >= 60 ? 'terrified' : n >= 30 ? 'afraid' : n >= 10 ? 'wary' : null);
    const monger = Math.floor(view.diplomacy?.warmonger?.[id] ?? 0);
    const mine = Math.floor(view.diplomacy?.warmonger?.[me] ?? 0);
    const war = atWar(world, me, id);
    return el(doc, 'div', { class: 'dip-war-standing small', dataset: { field: 'war-standing' } },
      !war ? el(doc, 'p', { class: bestCb(id) ? '' : 'muted', dataset: { field: 'casus-belli' } }, cbLine(id)) : null,
      fear && level(fear.ofYou) ? el(doc, 'p', { class: 'good', dataset: { field: 'fear-of-you' } }, tt(`dip.fearOfYou.${level(fear.ofYou)}`, { faction: name(id) })) : null,
      fear && level(fear.ofThem) ? el(doc, 'p', { class: 'bad', dataset: { field: 'fear-of-them' } }, tt(`dip.fearOfThem.${level(fear.ofThem)}`, { faction: name(id) })) : null,
      monger >= 5 ? el(doc, 'p', { class: 'bad' }, tt('dip.warmonger', { faction: name(id), n: monger })) : null,
      mine >= 5 ? el(doc, 'p', { class: 'muted' }, tt('dip.warmongerYou', { n: mine })) : null);
  };
  const statusText = (id) => {
    const s = statusOf(world, me, id);
    const d = view.diplomacy ?? {};
    const k = pairKey(me, id);
    if (s === 'war') return tt('dip.status.war', { n: Math.max(0, view.turn - (d.warSince?.[k] ?? view.turn)) });
    const treaty = d.treaties?.[k];
    if (treaty?.team) return tt('dip.status.team');
    // A treaty with no end date (a historical alliance, H2) just names itself.
    const friends = areFriends(world, me, id) ? d.friendships?.[k] : null;
    const friendText = friends ? tt('dip.status.friends', { n: Math.max(0, (friends.until ?? view.turn) - view.turn) }) : null;
    if (treaty) {
      const base = treaty.until === null ? tt(`dip.item.${treaty.kind}`) : tt(`dip.status.${treaty.kind}`, { n: Math.max(0, treaty.until - view.turn) });
      return friendText ? `${friendText} · ${base}` : base;
    }
    if (friendText) return friendText;
    const lock = (d.peaceUntil?.[k] ?? 0) - view.turn;
    return lock > 0 ? tt('dip.status.peaceTreaty', { n: lock }) : tt('dip.status.peace');
  };
  const signed = (n) => (n > 0 ? `+${n}` : String(n));
  const cityName = (id) => world.cities?.[id]?.name ?? view.cities.find((c) => c.id === id)?.name ?? id;
  const line = (fid, moment) => leaderLine(ruleset, text, leaderOf(ruleset, view, fid), moment, { civ: name(me) });

  // Offers made to you.
  const incoming = (view.diplomacy?.deals ?? []).filter((x) => x.to === me);
  const offers = incoming.length ? el(doc, 'section', { class: 'dip-offers', dataset: { field: 'offers' } },
    el(doc, 'h3', {}, tt('dip.offers')),
    ...incoming.map((deal) => el(doc, 'div', { class: `dip-offer kind-${deal.kind ?? 'offer'}`, dataset: { deal: deal.id } },
      el(doc, 'p', { class: 'dip-kind small' }, tt(`dip.kind.${deal.kind ?? 'offer'}`)),
      el(doc, 'blockquote', { class: 'dip-quote' }, line(deal.from, deal.kind === 'counter' ? 'counter' : deal.kind === 'demand' ? 'demand' : deal.kind === 'request' ? 'request' : 'offer')),
      el(doc, 'p', {}, el(doc, 'strong', {}, name(deal.from)), ' ', dealSentence(tt, ruleset, name, me, deal, cityName)),
      el(doc, 'div', { class: 'end-actions' },
        el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { accept: deal.id }, onclick: () => act.answer(deal.id, true) }, tt('dip.accept')),
        el(doc, 'button', { type: 'button', class: 'btn small', dataset: { decline: deal.id }, onclick: () => act.answer(deal.id, false) }, tt('dip.decline')))))) : null;

  /** A leader's portrait in a brass frame, or nothing while the skin has none. */
  const face = (id, cls) => { const src = portrait(id); return src ? el(doc, 'img', { class: cls, src, alt: '', width: '128', height: '128' }) : null; };

  // The leaders list.
  const list = el(doc, 'ul', { class: 'dip-leaders' }, ...met.map((f) => {
    const op = view.opinions[f.id].theirs.total;
    return el(doc, 'li', {}, el(doc, 'button', { type: 'button', class: `dip-leader${ui.selected === f.id ? ' selected' : ''}`, dataset: { leader: f.id }, onclick: () => act.select(f.id) },
      face(f.id, 'dip-face small-face'),
      el(doc, 'strong', {}, name(f.id)),
      el(doc, 'span', { class: 'small' }, statusText(f.id)),
      el(doc, 'span', { class: `dip-op ${op > 0 ? 'good' : op < 0 ? 'bad' : ''}` }, signed(op))));
  }));
  if (!met.length) list.append(el(doc, 'li', { class: 'muted' }, tt('dip.noneMet')));

  // H3: the minor powers you have met: type and patron at a glance.
  const minorType = (f) => ruleset.minorTypes?.[ruleset.minors?.[f.minor]?.type];
  const patronText = (m) => (m.patron === me ? tt('dip.minor.patronYou') : m.patron ? tt('dip.minor.patron', { faction: name(m.patron) }) : tt('dip.minor.noPatron'));
  const minorList = minors.length ? el(doc, 'ul', { class: 'dip-leaders', dataset: { field: 'minors' } }, ...minors.map((f) => {
    const m = view.minors[f.id];
    return el(doc, 'li', {}, el(doc, 'button', { type: 'button', class: `dip-leader dip-minor${ui.selected === f.id ? ' selected' : ''}${m.patron === me ? ' mine' : ''}`, dataset: { leader: f.id, minor: f.minor }, onclick: () => act.select(f.id) },
      el(doc, 'span', { class: 'minor-swatch', style: `background:${ruleset.minors?.[f.minor]?.colour ?? 'var(--muted)'}` }, minorType(f)?.icon ? icon(doc, minorType(f).icon, { size: 16 }) : null),
      el(doc, 'strong', {}, name(f.id)),
      el(doc, 'span', { class: 'small' }, say(minorType(f)?.nameKey), m.quests?.[me]?.id ? el(doc, 'span', { class: 'quest-mark', title: say(ruleset.quests?.[m.quests[me].id]?.textKey) }, ' ★') : null),
      el(doc, 'span', { class: 'small' }, atWar(world, me, f.id) ? tt('dip.status.war', { n: Math.max(0, view.turn - (view.diplomacy?.warSince?.[pairKey(me, f.id)] ?? view.turn)) }) : patronText(m))));
  })) : null;

  // The selected leader.
  let detail = null;
  const sel = met.find((f) => f.id === ui.selected);
  const selMinor = minors.find((f) => f.id === ui.selected);
  if (selMinor) {
    const m = view.minors[selMinor.id];
    const def = ruleset.minors?.[selMinor.minor];
    const type = minorType(selMinor);
    const war = atWar(world, me, selMinor.id);
    const t = ruleset.tuning?.minors ?? {};
    const mine = m.influence[me] ?? 0;
    const ranked = Object.entries(m.influence).sort((a, b) => b[1] - a[1]);
    // Envoys (docs/DEPTH.md 5): gifts buy whole envoys.
    const env = ruleset.tuning?.envoys ?? null;
    const steps = env ? [1, 2, 3].map((k) => k * (env.goldPerEnvoy ?? 150)) : [...new Set([t.minGift ?? 10, 50, 100, 200])].filter((g) => g >= (t.minGift ?? 10));
    const gold = view.stocks?.gold ?? 0;
    // How much influence it takes: the threshold, or the patron's influence plus the margin.
    const need = m.patron === me ? 0 : Math.max(t.patronAt ?? 30, m.patron ? (m.influence[m.patron] ?? 0) + (t.outbidBy ?? 10) : 0) - mine;
    detail = el(doc, 'section', { class: 'dip-detail dip-minor-detail', dataset: { field: 'minor' } },
      face(selMinor.id, 'dip-face'),
      el(doc, 'h3', {}, name(selMinor.id)),
      el(doc, 'p', { class: 'small muted' }, say(def?.descriptionKey)),
      el(doc, 'p', { class: 'minor-type-line' }, type?.icon ? icon(doc, type.icon, { size: 32 }) : null, el(doc, 'span', {}, el(doc, 'strong', {}, tt('dip.minor.type', { type: say(type?.nameKey) })), ' ', say(type?.descriptionKey))),
      el(doc, 'p', { class: 'dip-status', dataset: { field: 'minor-patron' } }, war ? statusText(selMinor.id) : patronText(m)),
      env ? el(doc, 'p', { dataset: { field: 'minor-influence' } }, tt('dip.minor.yourEnvoys', { n: mine, tokens: view.envoys?.tokens ?? 0 }), ' ',
        el(doc, 'span', { class: 'small muted' }, tt('dip.minor.envoyTiers', { tiers: (env.tiers ?? []).map((x) => `${x.at}: +${x.amount} ${tt(`yield.${type?.envoyYield}`)}${x.scope === 'capital' ? ` ${tt('dip.minor.inCapital')}` : ''}`).join(', '), at: env.suzerainAt ?? 3 })))
        : el(doc, 'p', { dataset: { field: 'minor-influence' } }, tt('dip.minor.yourInfluence', { n: Math.floor(mine) }), ' ',
          need > 0 && !war ? el(doc, 'span', { class: 'small muted' }, tt('dip.minor.need', { n: Math.ceil(need), gold: Math.ceil(need / (t.influencePerGold ?? 0.5)) })) : null),
      ranked.length ? el(doc, 'ul', { class: 'dip-reasons' }, ...ranked.slice(0, 4).map(([f, v]) => el(doc, 'li', { class: f === me ? 'good' : '' }, el(doc, 'span', { class: 'dip-amount' }, String(Math.floor(v))), ' ', f === me ? tt('dip.minor.you') : name(f)))) : null,
      // December 2026: this city-state's request of you (its quest).
      env ? (() => {
        const qa = m.quests?.[me];
        const q = qa?.id ? ruleset.quests?.[qa.id] : null;
        return el(doc, 'p', { class: `dip-quest${q ? '' : ' muted small'}`, dataset: { field: 'minor-quest' } }, q
          ? tt('dip.minor.quest', { quest: formatText(say(q.textKey), { tech: say(ruleset.techs?.[qa.tech]?.nameKey), minor: name(selMinor.id) }), n: ruleset.tuning?.envoys?.quest?.envoys ?? 1 })
          : tt('dip.minor.questNone'));
      })() : null,
      el(doc, 'p', { class: 'small' }, env ? tt('dip.minor.howEnvoys', { at: env.suzerainAt ?? 3 }) : tt('dip.minor.how', { route: t.routeInfluence ?? 3, kill: t.defenceInfluence ?? 8, decay: t.decay ?? 1 })),
      el(doc, 'div', { class: 'end-actions', dataset: { field: 'gifts' } },
        env && !war ? el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { action: 'send-envoy' }, disabled: Boolean(envoyProblem(world, ruleset, me, selMinor.id)), onclick: () => act.envoy(selMinor.id) }, tt('dip.minor.sendEnvoy')) : null,
        ...(war ? [] : steps.map((g) => el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { gift: String(g) }, disabled: Boolean(giftProblem(world, ruleset, me, selMinor.id, g)) || g > gold, onclick: () => act.gift(selMinor.id, g) },
          tt(env ? 'dip.minor.giftEnvoys' : 'dip.minor.gift', { gold: g, n: giftInfluence(ruleset, g) })))),
        war ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'propose-peace' }, onclick: () => act.propose(selMinor.id, [{ type: 'peace' }], []) }, tt('dip.proposePeace')) : null,
        !war ? el(doc, 'button', { type: 'button', class: 'btn small danger', dataset: { action: 'dip-declare-war' }, title: cbLine(selMinor.id), onclick: () => act.declareWar(selMinor.id) }, warLabel(selMinor.id)) : null));
  }
  // December 2026: diplomatic access: your delegation and embassy, what you know, and gossip.
  const accessInfo = (id) => {
    if (!ruleset.tuning?.access) return null;
    const A = ruleset.tuning.access;
    const intel = view.intel?.[id] ?? { level: 0 };
    const mine = view.diplomacy?.access?.[`${me}>${id}`] ?? {};
    const war = atWar(world, me, id);
    const gold = view.stocks?.gold ?? 0;
    const facts = [];
    if (intel.capital) facts.push(tt('access.capital', { city: intel.capital, n: intel.cities }));
    if (intel.government) facts.push(tt('access.government', { name: say(ruleset.governments?.[intel.government]?.nameKey) || intel.government }));
    if (intel.researching !== undefined) facts.push(tt('access.research', { tech: intel.researching ? say(ruleset.techs?.[intel.researching]?.nameKey) || intel.researching : tt('access.nothing'), n: intel.techs }));
    if (intel.population !== undefined) facts.push(tt('access.population', { n: intel.population }));
    if (intel.wars) facts.push(intel.wars.length ? tt('access.wars', { list: intel.wars.map((w) => name(w)).join(', ') }) : tt('access.noWars'));
    const news = (view.diplomacy?.gossip ?? []).filter((x) => x.faction === id).slice(0, 5).map((x) => el(doc, 'li', { class: 'small' }, gossipText(x)));
    return el(doc, 'section', { class: 'dip-access small', dataset: { field: 'access' } },
      el(doc, 'p', {}, el(doc, 'strong', {}, tt(`access.level.${intel.level}`)), ' ', tt(`access.levelText.${intel.level}`)),
      facts.length ? el(doc, 'ul', { class: 'dip-facts' }, ...facts.map((f) => el(doc, 'li', {}, f))) : null,
      news.length ? el(doc, 'p', { class: 'muted' }, tt('access.gossip')) : null,
      news.length ? el(doc, 'ul', { class: 'dip-gossip' }, ...news) : null,
      !war ? el(doc, 'div', { class: 'end-actions' },
        mine.delegation === undefined ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'send-delegation' }, disabled: gold < (A.delegationGold ?? 25), onclick: () => act.delegation(id) }, tt('access.sendDelegation', { gold: A.delegationGold ?? 25 })) : null,
        mine.delegation !== undefined && mine.embassy === undefined ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'open-embassy' }, disabled: gold < (A.embassyGold ?? 50) || (A.embassyTech && !(view.research?.known ?? []).includes(A.embassyTech)), title: A.embassyTech ? tt('access.embassyNeeds', { tech: say(ruleset.techs?.[A.embassyTech]?.nameKey) || A.embassyTech }) : '', onclick: () => act.embassy(id) }, tt('access.openEmbassy', { gold: A.embassyGold ?? 50 })) : null) : null);
  };
  const gossipText = (x) => {
    const p = x.params ?? {};
    const cityName = (cid) => world.cities?.[cid]?.name ?? p.name ?? '';
    const args = {
      faction: name(x.faction), turn: x.turn, city: cityName(p.city), target: p.target ? name(p.target) : '', other: p.other ? name(p.other) : '',
      wonder: say(ruleset.wonders?.[p.wonder ?? p.building]?.nameKey) || p.wonder || p.building || '',
      person: say(ruleset.greatPeople?.[p.person]?.nameKey) || p.person || '',
      religion: say(ruleset.religions?.[p.religion]?.nameKey) || p.name || p.religion || '',
      government: say(ruleset.governments?.[p.government]?.nameKey) || p.government || '',
      district: say(ruleset.districts?.[p.district]?.nameKey) || p.district || '',
      item: say((ruleset.techs?.[p.item] ?? ruleset.civics?.[p.item])?.nameKey) || p.item || '',
    };
    return tt(`gossip.${x.type}`, args);
  };
  /** An alliance's kind and level, and when it reaches the next. */
  const allianceInfo = (id) => {
    const tr = view.diplomacy?.treaties?.[pairKey(me, id)];
    if (tr?.kind !== 'alliance' || tr.team || !ruleset.allianceTypes) return null;
    const type = ruleset.allianceTypes[tr.type ?? 'military'];
    const level = allianceLevel(world, ruleset, me, id);
    const max = type?.levels?.length ?? 1;
    const every = ruleset.tuning?.diplomacy?.allianceLevelTurns ?? 15;
    const next = level < max ? (tr.since ?? view.turn) + level * every - view.turn : null;
    return el(doc, 'p', { class: 'dip-alliance small', dataset: { field: 'alliance' } }, type?.icon ? icon(doc, type.icon, { size: 16 }) : null, ' ',
      tt('dip.allianceLevel', { type: say(type?.nameKey), level, max }), ' ', el(doc, 'span', { class: 'muted' }, say(type?.descriptionKey)),
      next !== null ? el(doc, 'span', { class: 'muted' }, ` ${tt('dip.allianceNext', { level: level + 1, n: Math.max(1, next) })}`) : null);
  };
  if (sel) {
    const theirs = view.opinions[sel.id].theirs;
    const war = atWar(world, me, sel.id);
    const agendaReason = theirs.reasons.find((r) => r.id === 'agendaLike' || r.id === 'agendaHate');
    const civ = ruleset.factions?.[sel.civ];
    const agenda = ruleset.leaders?.[civ?.leaders?.[0]]?.agenda;
    const reasons = theirs.reasons.map((r) => el(doc, 'li', { class: r.amount > 0 ? 'good' : 'bad', dataset: { reason: r.id } },
      el(doc, 'span', { class: 'dip-amount' }, signed(r.amount)), ' ', formatText(say(r.reasonKey), { agenda: say(r.params?.agendaKey) })));
    const deal = ui.deal;
    let dealPanel = null;
    if (deal) {
      const full = { from: me, to: sel.id, give: deal.give, get: deal.get };
      const problem = deal.give.length || deal.get.length ? dealProblem(world, ruleset, full) : 'emptyDeal';
      const likely = !problem && wouldAccept(world, ruleset, sel.id, full, { opinion: theirs.total });
      const has = (side, type, extra = {}) => deal[side].some((x) => x.type === type && Object.entries(extra).every(([k, v]) => x[k] === v));
      const toggle = (side, item) => {
        const exists = deal[side].findIndex((x) => x.type === item.type && (x.resource ?? null) === (item.resource ?? null) && (x.target ?? null) === (item.target ?? null) && (x.city ?? null) === (item.city ?? null));
        const nextSide = exists >= 0 ? deal[side].filter((_, i) => i !== exists) : [...deal[side], item];
        act.editDeal({ ...deal, [side]: nextSide });
      };
      const amount = (side, type) => {
        const cur = deal[side].find((x) => x.type === type);
        return el(doc, 'label', { class: 'dip-amount-field' }, tt(`dip.item.${type}Label`),
          el(doc, 'input', { type: 'number', min: '0', step: type === 'gold' ? '10' : '1', value: String(cur?.amount ?? 0), name: `${side}-${type}`, onchange: (e) => {
            const n = Math.max(0, Math.round(Number(e.target.value) || 0));
            const rest = deal[side].filter((x) => x.type !== type);
            act.editDeal({ ...deal, [side]: n ? [...rest, { type, amount: n }] : rest });
          } }));
      };
      const tick = (side, item, label) => el(doc, 'label', { class: 'tick small' },
        el(doc, 'input', { type: 'checkbox', checked: has(side, item.type, item.resource ? { resource: item.resource } : item.target ? { target: item.target } : item.city ? { city: item.city } : {}), dataset: { item: `${side}:${item.type}:${item.resource ?? item.target ?? item.city ?? ''}` }, onchange: () => toggle(side, item) }), el(doc, 'span', {}, label));
      const mineRes = knownResources(world, ruleset, me);
      const theirRes = knownResources(world, ruleset, sel.id);
      const friendsNow = areFriends(world, me, sel.id);
      const mutual = war ? [{ type: 'peace' }] : [...(friendsNow ? [] : ['friendship']), 'openBorders', 'defensivePact'].map((type) => ({ type }));
      // An alliance with the kind chosen from a list (December 2026).
      const allianceItem = deal.give.find((x) => x.type === 'alliance');
      const allianceTypes = Object.values(ruleset.allianceTypes ?? {});
      const allianceRow = war ? null : el(doc, 'div', { class: 'dip-alliance-row' },
        tick('give', { type: 'alliance', ...(allianceTypes[0] ? { alliance: allianceItem?.alliance ?? allianceTypes[0].id } : {}) }, tt('dip.item.alliance')),
        allianceTypes.length ? el(doc, 'select', { name: 'allianceType', 'aria-label': tt('dip.chooseAlliance'), onchange: (e) => {
          const rest = deal.give.filter((x) => x.type !== 'alliance');
          act.editDeal({ ...deal, give: [...rest, { type: 'alliance', alliance: e.target.value }] });
        } }, ...allianceTypes.map((a) => { const o = el(doc, 'option', { value: a.id }, say(a.nameKey)); if ((allianceItem?.alliance ?? allianceTypes[0].id) === a.id) o.selected = true; return o; })) : null);
      const myTowns = world ? Object.values(world.cities ?? {}).filter((c) => c.faction === me && !c.capital) : [];
      const theirTowns = Object.values(world.cities ?? {}).filter((c) => c.faction === sel.id && !c.capital);
      const ask = () => {
        const c = counterOffer(world, ruleset, sel.id, full, { opinion: theirs.total });
        ui.note = c ? 'dip.counterFound' : 'dip.counterNone';
        act.editDeal(c ? { give: c.give, get: c.get } : deal);
      };
      const thirds = met.filter((f) => f.id !== sel.id && view.opinions[f.id]);
      dealPanel = el(doc, 'section', { class: 'dip-deal', dataset: { field: 'deal' } },
        el(doc, 'h3', {}, tt('dip.makeDeal')),
        el(doc, 'div', { class: 'dip-sides' },
          el(doc, 'div', {}, el(doc, 'h4', {}, tt('dip.youGive')), amount('give', 'gold'), amount('give', 'goldPerTurn'), ...mineRes.map((r) => tick('give', { type: 'resource', resource: r }, say(ruleset.resources[r].nameKey))),
            tick('give', { type: 'shareMaps' }, tt('dip.item.shareMaps')), ...myTowns.map((c) => tick('give', { type: 'city', city: c.id }, tt('dip.item.city', { city: c.name })))),
          el(doc, 'div', {}, el(doc, 'h4', {}, tt('dip.theyGive')), amount('get', 'gold'), amount('get', 'goldPerTurn'), ...theirRes.map((r) => tick('get', { type: 'resource', resource: r }, say(ruleset.resources[r].nameKey))),
            tick('get', { type: 'shareMaps' }, tt('dip.item.shareMaps')), ...theirTowns.map((c) => tick('get', { type: 'city', city: c.id }, tt('dip.item.city', { city: c.name })))),
          el(doc, 'div', {}, el(doc, 'h4', {}, tt('dip.both')), ...mutual.map((x) => tick('give', x, tt(`dip.item.${x.type}`))), allianceRow,
            ...(war ? [] : thirds.map((f) => tick('give', { type: 'jointWar', target: f.id }, tt('dip.item.jointWar', { faction: name(f.id) })))))),
        el(doc, 'p', { class: `dip-preview ${problem ? 'muted' : likely ? 'good' : 'bad'}`, dataset: { field: 'likely' } },
          problem ? tt(`dip.problem.${problem}`, {}) : tt(likely ? 'dip.likelyYes' : 'dip.likelyNo')),
        ui.note ? el(doc, 'p', { class: 'small', dataset: { field: 'counter-note' } }, tt(ui.note)) : null,
        el(doc, 'p', { class: 'small muted' }, tt('dip.instant')),
        el(doc, 'div', { class: 'end-actions' },
          el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { action: 'send-deal' }, disabled: Boolean(problem), onclick: () => act.propose(sel.id, deal.give, deal.get) }, tt('dip.send')),
          !problem && !likely ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'ask-counter' }, onclick: ask }, tt('dip.counterAsk')) : null,
          el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'cancel-deal' }, onclick: () => act.editDeal(null) }, tt('dip.cancel'))));
    }
    const pendingMine = (view.diplomacy?.deals ?? []).find((x) => x.from === me && x.to === sel.id);
    detail = el(doc, 'section', { class: 'dip-detail', dataset: { field: 'leader' } },
      face(sel.id, 'dip-face'),
      el(doc, 'h3', {}, tt('dip.leaderTitle', { faction: name(sel.id), leader: leaderName(sel.id) })),
      el(doc, 'blockquote', { class: 'dip-quote', dataset: { field: 'leader-says' } }, ui.reply?.faction === sel.id ? ui.reply.text : line(sel.id, war ? 'greetBad' : greetingFor(theirs.total))),
      el(doc, 'p', { class: 'dip-status' }, statusText(sel.id)),
      allianceInfo(sel.id),
      warStanding(sel.id),
      accessInfo(sel.id),
      el(doc, 'p', {}, tt('dip.opinion', { n: signed(theirs.total) })),
      // The opinion meter (graphics overhaul G8): hostile on the left, friendly on the right.
      (() => {
        const share = Math.max(-1, Math.min(1, theirs.total / 50));
        const meter = el(doc, 'div', { class: 'opinion-meter', role: 'meter', 'aria-valuemin': '-50', 'aria-valuemax': '50', 'aria-valuenow': String(theirs.total), 'aria-label': tt('dip.opinion', { n: signed(theirs.total) }), dataset: { field: 'opinion-meter' } },
          el(doc, 'span', { class: `fill ${share >= 0 ? 'good' : 'bad'}` }));
        meter.firstChild.style.cssText = share >= 0 ? `left:50%;width:${(share * 50).toFixed(1)}%` : `right:50%;width:${(-share * 50).toFixed(1)}%`;
        return meter;
      })(),
      el(doc, 'ul', { class: 'dip-reasons', dataset: { field: 'reasons' } }, ...(reasons.length ? reasons : [el(doc, 'li', { class: 'muted' }, tt('dip.noReasons'))])),
      agenda ? el(doc, 'p', { class: 'small' }, tt('dip.agenda', { name: say(agenda.nameKey), text: say(agenda.descriptionKey) }), ' ',
        el(doc, 'strong', {}, tt(agendaReason?.id === 'agendaLike' ? 'dip.agendaYes' : agendaReason?.id === 'agendaHate' ? 'dip.agendaNo' : 'dip.agendaNeither'))) : null,
      pendingMine ? el(doc, 'p', { class: 'small muted' }, tt('dip.waiting')) : null,
      el(doc, 'div', { class: 'end-actions' },
        war ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'propose-peace' }, onclick: () => act.editDeal({ give: [{ type: 'peace' }], get: [] }) }, tt('dip.proposePeace')) : null,
        !war && !areFriends(world, me, sel.id) ? el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { action: 'declare-friendship' }, onclick: () => act.propose(sel.id, [{ type: 'friendship' }], []) }, tt('dip.declareFriendship')) : null,
        !war && statusOf(world, me, sel.id) !== 'alliance' ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'propose-alliance' }, disabled: !areFriends(world, me, sel.id), title: areFriends(world, me, sel.id) ? '' : tt('dip.friendNeeded'),
          onclick: () => act.editDeal({ give: [{ type: 'alliance', alliance: Object.keys(ruleset.allianceTypes ?? {})[0] }], get: [] }) }, tt('dip.proposeAlliance')) : null,
        el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'make-deal' }, onclick: () => act.editDeal({ give: [], get: [] }) }, tt('dip.makeDeal')),
        !war ? el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'denounce' }, onclick: () => act.denounce(sel.id) }, tt('dip.denounce')) : null,
        !war ? el(doc, 'button', { type: 'button', class: 'btn small danger', dataset: { action: 'dip-declare-war' }, title: cbLine(sel.id), onclick: () => act.declareWar(sel.id) }, warLabel(sel.id)) : null),
      dealPanel);
  }

  host.replaceChildren(
    el(doc, 'div', { class: 'tree-head' }, el(doc, 'h2', {}, tt('dip.title')),
      el(doc, 'p', { class: 'tree-now small' }, tt('dip.weariness', { n: view.diplomacy?.weariness?.[me] ?? 0 })),
      el(doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'close-diplomacy' }, onclick: act.close }, tt('tree.close'))),
    el(doc, 'div', { class: 'dip-body' },
      el(doc, 'aside', { class: 'dip-left' }, el(doc, 'h3', {}, tt('dip.leaders')), list, minorList ? el(doc, 'h3', {}, tt('dip.minors')) : null,
        minorList && view.envoys ? el(doc, 'p', { class: 'small dip-envoys', dataset: { field: 'envoy-points' } }, tt('dip.envoyPoints', { points: Math.floor(view.envoys.points ?? 0), cost: view.envoys.cost ?? 0, rate: view.envoys.rate ?? 0, tokens: view.envoys.tokens ?? 0 })) : null,
        minorList),
      el(doc, 'div', { class: 'dip-right' }, offers, detail ?? (metAll.length ? el(doc, 'p', { class: 'muted' }, tt('dip.pick')) : null))));
}

