// The pictures behind every wait: going in, getting out, dying, coming home. Taken in the game with dev/stills.py and kept in stills/.
// Chosen by the weather he is walking into or out of, and never the same one twice running.
'use strict';
const STILLS = (() => {
  const HAVE = { dusk: 6, night: 3, fog: 3, rain: 3, foul: 2 }, Q = { to: 'home', now: '' }, box = document.createElement('div'), img = document.createElement('img');
  box.id = 'still'; box.setAttribute('aria-hidden', 'true'); img.alt = ''; box.append(img); document.getElementById('view').after(box);
  let sky = 'dusk', next = '', ended = false;
  const pick = k => { const l = []; for (let i = 1; i <= (HAVE[k] || HAVE.dusk); i++) l.push(`${HAVE[k] ? k : 'dusk'}-${i}`); const f = l.filter(n => n !== Q.now); return f[f.length * Math.random() | 0]; }, url = n => `stills/${n}.webp`;
  const put = n => { Q.now = n; img.src = url(n); box.className = 'on'; img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; };
  const zone = () => (typeof Own !== 'undefined' && Own.sky && Own.sky.zone) || 'dusk';
  // Fetched early, while he is at home, so it is there the moment he leaves
  Q.ready = () => { next = pick(zone()); new Image().src = url(next); };
  Q.end = win => { ended = true; put(pick(win || Math.random() < .4 ? sky : 'night')); };
  // Up whenever the page says it is loading or a trip has just ended, down when there is a world to look at
  const see = () => { const c = document.body.classList; if (c.contains('loading')) { if (ended && Q.to === 'home') { ended = false; return; } if (box.className === 'on') return; ended = false; if (Q.to === 'home') put(pick('dusk')); else { sky = zone(); put(next && next.startsWith(sky) ? next : pick(sky)); next = ''; } } else if (!c.contains('ended')) box.className = ''; };
  new MutationObserver(see).observe(document.body, { attributes: true, attributeFilter: ['class'] }); see();
  return Q;
})();
