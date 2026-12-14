// The heads-up display: score, points, health, ammo, ability, crosshair,
// capture bar, kill feed, minimap and the scoreboard. Reads the match only.

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(t, rules, map, colours) {
    this.t = t; this.rules = rules; this.map = map; this.colours = colours;
    this.feed = [];
    this.hitMs = 0; this.hurt = 0;
    this.mini = $('minimap');
    this.miniBg = this.paintMinimap();
  }

  paintMinimap() {
    const { map } = this;
    const c = document.createElement('canvas');
    c.width = this.mini.width; c.height = this.mini.height;
    const g = c.getContext('2d');
    const sx = c.width / map.w, sz = c.height / map.h;
    for (let r = 0; r < map.h; r++) {
      for (let col = 0; col < map.w; col++) {
        const h = map.heights[r * map.w + col];
        if (h <= 0) continue;
        g.fillStyle = h >= 3 ? 'rgba(235,228,214,0.85)' : 'rgba(235,228,214,0.45)';
        g.fillRect(col * sx, r * sz, Math.ceil(sx), Math.ceil(sz));
      }
    }
    return c;
  }

  addFeed(html) {
    this.feed.unshift({ html, ms: 6000 });
    this.feed.length = Math.min(this.feed.length, 5);
    this.drawFeed();
  }

  drawFeed() { $('feed').innerHTML = this.feed.map((f) => `<li>${f.html}</li>`).join(''); }

  name(s, me) {
    const who = s.id === me?.id ? this.t('you') : s.name;
    return `<span class="t${s.team}">${escapeHtml(who)}</span>`;
  }

  showHit(kill) {
    const el = $('hitmark');
    el.classList.toggle('kill', kill);
    el.classList.add('show');
    this.hitMs = kill ? 350 : 160;
  }

  hurtFlash(amount) { this.hurt = Math.min(1, this.hurt + amount / 60); }

  update(state, me, dtMs) {
    const { rules, t } = this;
    const mode = rules.modes.modes[state.modeId];
    // Score.
    const left = mode.points ? state.teams[0].tickets : state.teams[0].kills;
    const right = mode.points ? state.teams[1].tickets : state.teams[1].kills;
    const full = mode.points ? mode.tickets : mode.scoreLimit;
    const remain = Math.max(0, mode.timeLimitMs - state.timeMs);
    const clock = `${Math.floor(remain / 60000)}:${String(Math.floor(remain / 1000) % 60).padStart(2, '0')}`;
    const lw = mode.points ? left / full : left / full, rw = mode.points ? right / full : right / full;
    $('score').innerHTML = `<span>${left}</span><b class="bar t0"><i style="width:${(lw * 100).toFixed(1)}%"></i></b><span class="clock">${clock}</span><b class="bar t1"><i style="width:${(rw * 100).toFixed(1)}%"></i></b><span>${right}</span>`;
    $('points').innerHTML = state.points.map((p) => `<span class="${p.owner >= 0 ? `o${p.owner}` : ''}${p.contested ? ' contested' : ''}">${p.id}</span>`).join('');
    $('advice').textContent = t(mode.points ? 'advice.conquest' : 'advice.tdm');

    if (!me) return;
    const cls = rules.classes.classes[me.classId];
    const w = rules.classes.weapons[cls.weapon];
    $('class-name').textContent = t(cls.nameKey);
    const hp = Math.ceil(me.hp);
    const bar = $('hp-bar');
    bar.style.width = `${me.hp}%`;
    bar.classList.toggle('low', me.hp < 35);
    $('hp-num').textContent = me.alive ? hp : 0;
    $('weapon-name').textContent = me.reloadMs > 0 ? t('hud.reload') : t(w.nameKey);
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

    // Crosshair spread follows the real spread.
    const so = rules.game.soldier;
    const brace = me.stance === 'stand' ? 1 : cls.braceSpreadMul;
    const spreadDeg = (me.ads ? w.spread.ads : w.spread.hip) * so.stances[me.stance].spread * brace + w.spread.move * Math.min(1, me.moving / so.stances.stand.speed) + me.bloom;
    const ch = $('crosshair');
    ch.style.setProperty('--gap', `${Math.round(4 + spreadDeg * 9)}px`);
    ch.classList.toggle('ads', me.ads);
    ch.hidden = me.sprinting || !me.alive;

    // Capture bar.
    const cap = $('capture');
    const inside = me.alive ? state.points.find((p) => Math.hypot(p.x - me.x, p.z - me.z) <= p.r) : null;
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
    $('hurt').style.opacity = this.hurt.toFixed(2);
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
      // Enemies show up only while they are firing (they give themselves away).
      if (!ally && state.timeMs - s.lastShotMs > 900) continue;
      g.fillStyle = this.colours[s.team];
      g.beginPath(); g.arc(s.x * sx, s.z * sz, ally ? 2.5 : 3, 0, Math.PI * 2); g.fill();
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

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
