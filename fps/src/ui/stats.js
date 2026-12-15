// Match statistics for the death recap and the end-of-match screen, gathered
// from the rules' events (shots, hits, kills, spawns). Presentation only: the
// rules never read any of this.

import { weaponIdOf } from '../sim/match.js';
import { escapeHtml } from './hud.js';

export class MatchStats {
  constructor() { this.reset(); }

  reset() {
    this.by = new Map();
    this.taken = [];
    this.lastHit = new Map();
    this.lastDeath = null;
  }

  of(id) {
    let s = this.by.get(id);
    if (!s) { s = { shots: 0, hits: 0, damage: 0, heads: 0, longest: 0 }; this.by.set(id, s); }
    return s;
  }

  /** Read one tick's events. */
  record(state, rules, me) {
    for (const e of state.events) {
      if (e.type === 'shot' && e.pellet === 0) this.of(e.id).shots++;
      if (e.type === 'spawn' && e.id === me.id) this.taken = [];
      if (e.type === 'hit' && e.by >= 0) {
        const st = this.of(e.by);
        // A shotgun's pellets landing together count as one hit.
        if (this.lastHit.get(e.by) !== state.tick) { st.hits++; this.lastHit.set(e.by, state.tick); }
        st.damage += e.amount;
        if (e.head) st.heads++;
        if (e.id === me.id) this.taken.push({ by: e.by, amount: e.amount, head: e.head });
      }
      if (e.type === 'down' || (e.type === 'kill' && !e.wasDown)) {
        const victim = state.soldiers.find((s) => s.id === e.id);
        const killer = state.soldiers.find((s) => s.id === e.by);
        if (!victim || !killer || killer.team === victim.team) continue;
        const d = Math.hypot(killer.x - victim.x, killer.z - victim.z);
        const st = this.of(killer.id);
        st.longest = Math.max(st.longest, d);
        if (victim.id === me.id) {
          const wid = weaponIdOf(rules, killer);
          this.lastDeath = { killer: killer.id, weapon: wid, attach: Object.values(killer.loadout?.attach?.[wid] ?? {}), dist: d, head: !!e.head };
        }
      }
    }
  }

  /** How you died and who hurt you this life. */
  recapHtml(state, rules, t, name, me) {
    const d = this.lastDeath && this.lastDeath.killer === me.killedBy ? this.lastDeath : null;
    const lines = [];
    if (d) {
      const killer = state.soldiers.find((s) => s.id === d.killer);
      const w = rules.classes.weapons[d.weapon];
      const kit = d.attach.length ? ` (${d.attach.map((a) => escapeHtml(t(`attach.${a}`))).join(', ')})` : '';
      lines.push(`<p class="recap-how">${t('recap.how', { name: name(killer, me), weapon: escapeHtml(t(w.nameKey)) + kit, m: Math.round(d.dist) })}${d.head ? ` <strong>${escapeHtml(t('recap.head'))}</strong>` : ''}</p>`);
    }
    const per = new Map();
    for (const h of this.taken) {
      const p = per.get(h.by) ?? { amount: 0, hits: 0 };
      p.amount += h.amount; p.hits++;
      per.set(h.by, p);
    }
    if (per.size) {
      const rows = [...per.entries()].sort((a, b) => b[1].amount - a[1].amount).map(([id, p]) => {
        const who = state.soldiers.find((s) => s.id === id);
        return `<li>${who ? name(who, me) : escapeHtml(t('recap.fall'))}: <strong>${Math.round(p.amount)}</strong> ${escapeHtml(t('recap.damage', { n: p.hits }))}</li>`;
      });
      lines.push(`<ul class="recap-list">${rows.join('')}</ul>`);
    }
    return lines.join('');
  }

  /** Your numbers and the match awards. */
  summaryHtml(state, rules, t, name, me) {
    const out = [];
    if (me) {
      const st = this.of(me.id);
      const acc = st.shots ? Math.min(100, Math.round(st.hits / st.shots * 100)) : 0;
      const cells = [[t('score.kills'), me.kills], [t('score.deaths'), me.deaths], [t('end.accuracy'), `${acc}%`], [t('end.headshots'), st.heads], [t('end.revives'), me.revives], [t('score.caps'), me.caps], [t('end.longest'), `${Math.round(st.longest)} m`]];
      out.push(`<div class="end-you">${cells.map(([k, v]) => `<div><span>${escapeHtml(k)}</span><strong>${escapeHtml(String(v))}</strong></div>`).join('')}</div>`);
    }
    const best = (score, min = 1) => {
      let top = null, v = min - 1e-9;
      for (const s of state.soldiers) { const x = score(s); if (x > v) { v = x; top = s; } }
      return top ? { s: top, v } : null;
    };
    const awards = [
      ['award.topGun', best((s) => s.kills), (v) => t('award.kills', { n: v })],
      ['award.medic', best((s) => s.revives), (v) => t('award.revives', { n: v })],
      ['award.objective', best((s) => s.caps), (v) => t('award.caps', { n: v })],
      ['award.sharpshooter', best((s) => this.of(s.id).longest, 15), (v) => t('award.metres', { n: Math.round(v) })],
      ['award.survivor', best((s) => (s.kills >= 3 ? s.kills / (s.deaths + 1) : 0), 0.01), (v) => t('award.ratio', { n: v.toFixed(1) })],
    ].filter(([, b]) => b);
    if (awards.length) out.push(`<div class="awards">${awards.map(([key, b, fmt]) => `<div class="award${b.s.id === me?.id ? ' mine' : ''}"><span>${escapeHtml(t(key))}</span><strong>${name(b.s, me)}</strong><small>${escapeHtml(fmt(b.v))}</small></div>`).join('')}</div>`);
    return out.join('');
  }
}
