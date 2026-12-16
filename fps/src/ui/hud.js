// The heads-up display: score, points, health, ammo, ability, crosshair,
// capture bar, kill feed, minimap and the scoreboard. Reads the match only.

import { weaponOf } from '../sim/match.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(t, rules, map, colours) {
    this.t = t; this.rules = rules; this.map = map; this.colours = colours;
    this.feed = [];
    this.hitMs = 0; this.hurt = 0;
    this.mini = $('minimap');
    this.miniBg = this.paintMinimap();
    this.splatUrl = paintSplatter();
  }

  paintMinimap() {
    const { map } = this;
    const c = document.createElement('canvas');
    c.width = this.mini.width; c.height = this.mini.height;
    const g = c.getContext('2d');
    const sx = c.width / map.w, sz = c.height / map.h;
    // Low ground (craters, trenches, the ravine) darker; high ground lighter.
    const W = map.w + 1;
    for (let r = 0; r < map.h; r++) {
      for (let col = 0; col < map.w; col++) {
        const gnd = (map.ground[r * W + col] + map.ground[r * W + col + 1] + map.ground[(r + 1) * W + col] + map.ground[(r + 1) * W + col + 1]) / 4;
        if (Math.abs(gnd) < 0.3) continue;
        g.fillStyle = gnd < 0 ? `rgba(0,0,0,${Math.min(0.5, -gnd * 0.1).toFixed(2)})` : `rgba(255,240,220,${Math.min(0.25, gnd * 0.06).toFixed(2)})`;
        g.fillRect(col * sx, r * sz, Math.ceil(sx), Math.ceil(sz));
      }
    }
    for (let r = 0; r < map.h; r++) {
      for (let col = 0; col < map.w; col++) {
        const k = r * map.w + col;
        if (map.deckN[k]) { g.fillStyle = 'rgba(235,228,214,0.22)'; g.fillRect(col * sx, r * sz, Math.ceil(sx), Math.ceil(sz)); }
        const h = map.heights[k];
        if (h <= 0) continue;
        g.fillStyle = h >= 3 ? 'rgba(235,228,214,0.85)' : 'rgba(235,228,214,0.45)';
        g.fillRect(col * sx, r * sz, Math.ceil(sx), Math.ceil(sz));
      }
    }
    // Walls with doors and windows as lines.
    g.strokeStyle = 'rgba(235,228,214,0.8)'; g.lineWidth = 1.2;
    g.beginPath();
    for (let r = 0; r < map.h; r++) for (let col = 0; col <= map.w; col++) if (map.wallW[r * W + col]) { g.moveTo(col * sx, r * sz); g.lineTo(col * sx, (r + 1) * sz); }
    for (let r = 0; r <= map.h; r++) for (let col = 0; col < map.w; col++) if (map.wallN[r * map.w + col]) { g.moveTo(col * sx, r * sz); g.lineTo((col + 1) * sx, r * sz); }
    g.stroke();
    return c;
  }

  addFeed(html) {
    this.feed.unshift({ html, ms: 6000 });
    this.feed.length = Math.min(this.feed.length, 5);
    this.drawFeed();
  }

  drawFeed() { $('feed').innerHTML = this.feed.map((f) => `<li>${f.html}</li>`).join(''); }

  name(s, me) {
    // The blighted have no names: they go by their kind.
    const who = s.id === me?.id ? this.t('you') : s.name || this.t(this.rules.classes.classes[s.classId]?.nameKey ?? 'you');
    return `<span class="t${s.team}">${escapeHtml(who)}</span>`;
  }

  showHit(kill) {
    const el = $('hitmark');
    el.classList.toggle('kill', kill);
    el.classList.add('show');
    this.hitMs = kill ? 350 : 160;
  }

  hurtFlash(amount) { this.hurt = Math.min(1, this.hurt + amount / 45); }

  /**
   * A splash of blood at the edge of the screen on the side the damage came
   * from. angle: radians clockwise from straight ahead. kind 'hit' or 'near'
   * (a bullet that just missed: a faint grey streak instead).
   */
  marker(angle, kind, amount = 20) {
    const el = document.createElement('div');
    el.className = `dmg ${kind}`;
    el.style.transform = `rotate(${angle.toFixed(3)}rad)`;
    el.style.setProperty('--size', kind === 'hit' ? Math.min(1.2, 0.6 + amount / 80).toFixed(2) : '0.7');
    const splat = document.createElement('i');
    if (kind === 'hit') splat.style.backgroundImage = `url(${this.splatUrl})`;
    el.appendChild(splat);
    $('damage').appendChild(el);
    const life = kind === 'hit' ? 1500 : 600;
    el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: life, easing: 'ease-out' });
    setTimeout(() => el.remove(), life);
    while ($('damage').children.length > 8) $('damage').firstChild.remove();
  }

  update(state, me, dtMs) {
    const { rules, t } = this;
    const mode = rules.modes.modes[state.modeId];
    if (state.round) { this.roundHud(state, me, mode); return this.updateMe(state, me, dtMs); }
    if (mode.practice) {
      const secs = Math.floor(state.timeMs / 1000);
      $('score').innerHTML = `<span>${me?.kills ?? 0}</span><span class="clock">${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</span>`;
      $('points').innerHTML = '';
      $('advice').textContent = this.rangeNote ?? t('range.advice');
      return this.updateMe(state, me, dtMs);
    }
    if (state.front) { this.frontHud(state, me, mode); return this.updateMe(state, me, dtMs); }
    // Score.
    const left = mode.points ? state.teams[0].tickets : state.teams[0].kills;
    const right = mode.points ? state.teams[1].tickets : state.teams[1].kills;
    const full = mode.points ? mode.tickets : mode.scoreLimit;
    const remain = Math.max(0, mode.timeLimitMs - state.timeMs);
    const clock = `${Math.floor(remain / 60000)}:${String(Math.floor(remain / 1000) % 60).padStart(2, '0')}`;
    const lw = mode.points ? left / full : left / full, rw = mode.points ? right / full : right / full;
    $('score').innerHTML = `<span>${left}</span><b class="bar t0"><i style="width:${(lw * 100).toFixed(1)}%"></i></b><span class="clock">${clock}</span><b class="bar t1"><i style="width:${(rw * 100).toFixed(1)}%"></i></b><span>${right}</span>`;
    $('points').innerHTML = state.points.map((p) => `<span class="${p.owner >= 0 ? `o${p.owner}` : ''}${p.contested ? ' contested' : ''}">${p.id}</span>`).join('');
    $('advice').textContent = t(mode.blight ? (state.blight.phase === 'build' ? 'advice.blightBreak' : 'advice.blight') : mode.points ? 'advice.conquest' : 'advice.tdm');
    return this.updateMe(state, me, dtMs);
  }

  /** Breakthrough: the attackers' lives, the clock, which sector is being fought over and its points. */
  frontHud(state, me, mode) {
    const f = state.front, att = f.attackers;
    const left = state.teams[att].tickets, full = f.startTickets ?? mode.attackerTickets;
    const remain = Math.max(0, (f.timeLimitMs ?? mode.timeLimitMs) - state.timeMs);
    const clock = `${Math.floor(remain / 60000)}:${String(Math.floor(remain / 1000) % 60).padStart(2, '0')}`;
    const sector = this.t('hud.sector', { n: Math.min(f.sector + 1, f.sectors.length), of: f.sectors.length });
    $('score').innerHTML = `<span>${left}</span><b class="bar t${att}"><i style="width:${(Math.min(1, left / full) * 100).toFixed(1)}%"></i></b><span class="clock">${clock}</span><span class="sector">${sector}</span>`;
    $('points').innerHTML = state.points.map((p) => `<span class="${p.owner >= 0 ? `o${p.owner}` : ''}${p.contested ? ' contested' : ''}${p.locked ? ' locked' : ''}">${p.id}</span>`).join('');
    $('advice').textContent = this.t(me && me.team === att ? 'advice.breakthrough.attack' : 'advice.breakthrough.defend');
  }

  /** Search and Destroy: rounds won, the round clock (or the charge's fuse), the sites and what to do. */
  roundHud(state, me, mode) {
    const { t } = this;
    const r = state.round;
    const [left, right] = state.roundWins;
    const fuse = r.bomb && !r.bomb.defused;
    const remain = fuse ? r.bomb.leftMs : r.phase === 'live' ? Math.max(0, mode.roundMs - r.timeMs) : r.overMs;
    const clock = `${Math.floor(remain / 60000)}:${String(Math.floor(remain / 1000) % 60).padStart(2, '0')}`;
    const lw = left / mode.roundsToWin, rw = right / mode.roundsToWin;
    $('score').innerHTML = `<span>${left}</span><b class="bar t0"><i style="width:${(lw * 100).toFixed(1)}%"></i></b><span class="clock${fuse ? ' fuse' : ''}">${clock}</span><b class="bar t1"><i style="width:${(rw * 100).toFixed(1)}%"></i></b><span>${right}</span>`;
    $('points').innerHTML = r.sites.map((p) => `<span class="${r.bomb?.site === p.id && fuse ? 'contested' : ''}">${p.id}</span>`).join('');
    const att = me && me.team === r.attackers;
    if (mode.vip) { $('advice').textContent = r.phase !== 'live' ? t('round.next') : t(att ? 'vip.escort' : 'vip.hunt', { site: r.sites[0].id }); return; }
    $('advice').textContent = r.phase !== 'live' ? t('round.next') : fuse ? t(att ? 'round.guard' : 'round.defuseNow', { site: r.bomb.site }) : t(att ? 'round.attack' : 'round.defend', { a: r.sites[0].id, b: r.sites[1].id });
  }

  /** A big message across the middle of the screen for a few seconds. */
  banner(text, ms) {
    const el = $('banner');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  updateMe(state, me, dtMs) {
    const { rules, t } = this;
    if (!me) return;
    const cls = rules.classes.classes[me.classId];
    const w = weaponOf(rules, me);
    $('class-name').textContent = t(cls.nameKey);
    const hp = Math.ceil(me.hp);
    const bar = $('hp-bar');
    bar.style.width = `${me.hp}%`;
    bar.classList.toggle('low', me.hp < 35);
    $('hp-num').textContent = me.alive ? hp : 0;
    $('weapon-name').textContent = me.reloadMs > 0 ? t('hud.reload') : `${me.slot + 1}  ${t(w.nameKey)}`;
    $('mag').textContent = me.mag;
    $('reserve').textContent = `/ ${me.reserve}`;
    const abEl = $('ability');
    if (cls.ability) {
      const ab = rules.classes.abilities[cls.ability];
      const ready = me.charges > 0;
      const wait = ready ? '' : ` ${Math.ceil((ab.cooldownMs - me.abilityMs) / 1000)}s`;
      abEl.innerHTML = `<span class="key">Q</span> ${t(ab.nameKey)} ${ab.charges > 1 ? `x${me.charges}` : ''}${wait}`;
      abEl.classList.toggle('ready', ready);
    } else {
      abEl.textContent = t('hud.noAbility');
      abEl.classList.remove('ready');
    }
    const gid = me.loadout?.gadget;
    const gEl = $('gadget');
    gEl.hidden = !gid;
    if (gid) {
      const gd = rules.loadouts.gadgets[gid];
      const ready = me.gadgetCharges > 0;
      const wait = ready ? '' : ` ${Math.ceil((gd.cooldownMs * (me.mods?.cooldownMul ?? 1) - me.gadgetMs) / 1000)}s`;
      gEl.innerHTML = `<span class="key">G</span> ${t(gd.nameKey)} ${gd.charges > 1 ? `x${me.gadgetCharges}` : ''}${wait}`;
      gEl.classList.toggle('ready', ready);
    }

    // Crosshair spread follows the real spread.
    const so = rules.game.soldier;
    const brace = me.stance === 'stand' ? 1 : cls.braceSpreadMul * (w.braceMul ?? 1);
    const spreadDeg = (me.ads ? w.spread.hip + (w.spread.ads - w.spread.hip) * (me.aimK ?? 1) : w.spread.hip) * so.stances[me.stance].spread * brace + w.spread.move * Math.min(1, me.moving / so.stances.stand.speed) + me.bloom;
    const ch = $('crosshair');
    ch.style.setProperty('--gap', `${Math.round(4 + spreadDeg * 9)}px`);
    ch.classList.toggle('ads', me.ads);
    ch.hidden = me.sprinting || !me.alive;

    // Capture bar.
    const cap = $('capture');
    const inside = me.alive && !state.round ? state.points.find((p) => !p.locked && Math.hypot(p.x - me.x, p.z - me.z) <= p.r) : null;
    if (inside) {
      cap.hidden = false;
      const mine = me.team === 0 ? -inside.progress : inside.progress;
      $('capture-label').textContent = inside.contested ? t('hud.contested', { id: inside.id }) : inside.owner === me.team ? inside.id : mine >= 0 ? t('hud.capturing', { id: inside.id }) : t('hud.losing', { id: inside.id });
      $('capture-bar').style.width = `${Math.max(0, (mine + 1) / 2) * 100}%`;
    } else cap.hidden = true;

    // Hit marker, hurt flash, feed ageing.
    this.hitMs -= dtMs;
    if (this.hitMs <= 0) $('hitmark').classList.remove('show');
    this.hurt = Math.max(0, this.hurt - dtMs / 900);
    const critical = me.alive && me.hp < 35;
    $('hurt').style.opacity = Math.max(this.hurt, critical ? 0.55 + 0.15 * Math.sin(performance.now() / 160) : 0).toFixed(2);
    document.body.classList.toggle('critical', critical);
    let changed = false;
    for (const f of this.feed) { f.ms -= dtMs; if (f.ms <= 0) changed = true; }
    if (changed) { this.feed = this.feed.filter((f) => f.ms > 0); this.drawFeed(); }

    this.drawMinimap(state, me);
  }

  drawMinimap(state, me) {
    const g = this.mini.getContext('2d');
    const { map } = this;
    const sx = this.mini.width / map.width, sz = this.mini.height / map.depth;
    g.clearRect(0, 0, this.mini.width, this.mini.height);
    g.drawImage(this.miniBg, 0, 0);
    for (const p of state.points) {
      g.strokeStyle = p.owner >= 0 ? this.colours[p.owner] : '#bbb';
      g.lineWidth = 2;
      g.beginPath(); g.arc(p.x * sx, p.z * sz, p.r * sx, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.id, p.x * sx, p.z * sz);
    }
    for (const s of state.soldiers) {
      if (!s.alive || s.id === me.id) continue;
      const ally = s.team === me.team;
      // Enemies show up only while they fire unsuppressed, or when your team has spotted them.
      if (!ally && !s.vip && state.timeMs - s.loudShotMs > 900 && !(s.spottedUntil?.[me.team] > state.timeMs)) continue;
      if (s.downed && !ally) continue;
      g.fillStyle = this.colours[s.team];
      g.beginPath(); g.arc(s.x * sx, s.z * sz, ally ? 2.5 : 3, 0, Math.PI * 2); g.fill();
      if (s.vip) { g.strokeStyle = '#ffd24a'; g.lineWidth = 2; g.beginPath(); g.arc(s.x * sx, s.z * sz, 6, 0, Math.PI * 2); g.stroke(); }
    }
    for (const b of state.beacons ?? []) {
      if (b.team !== me.team) continue;
      g.fillStyle = this.colours[b.team]; g.strokeStyle = '#fff'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(b.x * sx, b.z * sz - 5); g.lineTo(b.x * sx + 4, b.z * sz + 3); g.lineTo(b.x * sx - 4, b.z * sz + 3); g.closePath(); g.fill(); g.stroke();
    }
    if (me.alive) {
      g.save();
      g.translate(me.x * sx, me.z * sz);
      g.rotate(-me.yaw);
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 4); g.lineTo(-4, 4); g.closePath(); g.fill();
      g.restore();
    }
  }

  /** Medics' markers over wounded allies: a cross and the distance, kept to the screen edge when off screen. */
  reviveMarks(list) {
    const box = $('revive-marks');
    const have = new Map([...box.children].map((el) => [Number(el.dataset.id), el]));
    for (const m of list) {
      let el = have.get(m.id);
      if (!el) { el = document.createElement('div'); el.className = 'rmark'; el.dataset.id = m.id; el.innerHTML = '<i></i><span></span>'; box.appendChild(el); }
      have.delete(m.id);
      el.style.left = `${(m.x * 100).toFixed(2)}%`;
      el.style.top = `${(m.y * 100).toFixed(2)}%`;
      el.classList.toggle('urgent', m.urgent);
      el.classList.toggle('off', m.off);
      el.lastChild.textContent = this.t('revive.marker', { m: m.m });
    }
    for (const el of have.values()) el.remove();
  }

  board(state, me, title, showActions) {
    const { rules, t } = this;
    $('board-title').textContent = title;
    $('board-tables').innerHTML = [0, 1].map((team) => {
      const side = rules.factions.sides[state.teams[team].side];
      const rows = state.soldiers.filter((s) => s.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
        .map((s) => `<tr class="${s.id === me?.id ? 'me' : ''}${s.alive ? '' : ' dead'}"><td>${escapeHtml(s.id === me?.id ? t('you') : s.name)} <small>${t(rules.classes.classes[s.classId].nameKey)}</small></td><td>${s.kills}</td><td>${s.deaths}</td><td>${s.caps}</td></tr>`).join('');
      return `<table><caption style="color:${this.colours[team]}">${t(side.nameKey)}</caption><thead><tr><th>${t('score.name')}</th><th>${t('score.kills')}</th><th>${t('score.deaths')}</th><th>${t('score.caps')}</th></tr></thead><tbody>${rows}</tbody></table>`;
    }).join('');
    $('end-actions').hidden = !showActions;
  }
}

/** A blood splatter, painted once: a pooled blob with drops and streaks spraying outwards. */
function paintSplatter() {
  const c = document.createElement('canvas');
  c.width = 400; c.height = 180;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = 'rgba(143, 9, 4, 0.92)';
  g.beginPath();
  g.moveTo(28, 84); g.bezierCurveTo(38, 62, 62, 66, 74, 48); g.bezierCurveTo(84, 30, 108, 24, 120, 42); g.bezierCurveTo(132, 60, 158, 58, 172, 84); g.closePath();
  g.fill();
  g.fillStyle = 'rgba(176, 20, 11, 0.9)';
  g.beginPath(); g.moveTo(70, 70); g.bezierCurveTo(80, 56, 92, 60, 100, 50); g.bezierCurveTo(108, 60, 122, 58, 130, 70); g.closePath(); g.fill();
  g.fillStyle = 'rgba(143, 9, 4, 0.92)';
  for (const [x, y, r] of [[60, 34, 6], [95, 14, 5], [131, 27, 7], [152, 44, 4], [44, 54, 3], [112, 6, 3], [76, 19, 2.5], [168, 62, 3], [24, 66, 2.5], [142, 12, 2], [52, 18, 2]]) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (const [x, y, ry, a] of [[86, 30, 7, -0.35], [118, 22, 8, 0.45], [150, 30, 6, 0.8], [40, 40, 6, -0.8]]) {
    g.beginPath(); g.ellipse(x, y, 2, ry, a, 0, Math.PI * 2); g.fill();
  }
  return c.toDataURL();
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
