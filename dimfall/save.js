// Saving a trip halfway through: everything that can change, written out plain, and put back the same way.
'use strict';
const SAVE_KEY = 'carrick' + (window.BUILD_TAG || '') + '-save', SLOTS = 3;
const Pack = v => { if (v === null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v; if (!v || typeof v === 'function') return undefined; if (v.isVector3) return { $v: [v.x, v.y, v.z].map(n => +n.toFixed(4)) }; if (Array.isArray(v)) return v.map(q => Pack(q) ?? null); if (v.constructor !== Object) return undefined; const o = {}; for (const k in v) { const q = Pack(v[k]); if (q !== undefined) o[k] = q; } return o; };
const Unpack = v => { if (!v || typeof v !== 'object') return v; if (v.$v) return V3(...v.$v); if (Array.isArray(v)) return v.map(Unpack); const o = {}; for (const k in v) o[k] = Unpack(v[k]); return o; };
const Saves = {
  read: i => { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY + i) || 'null'); return d && d.v === 1 ? d : null; } catch (e) { return null; } },
  write: (i, d) => { try { localStorage.setItem(SAVE_KEY + i, JSON.stringify(d)); return !!Saves.read(i); } catch (e) { return false; } },
  newest: () => { let b = null; for (let i = 0; i < SLOTS; i++) { const d = Saves.read(i); if (d && (!b || d.when > b.when)) b = d; } return b; },
  label: d => `${d.place}, ${new Date(d.when).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` };
const MAN = 'heat angry cocked warned far wasD hp chatT mode aware wp wait goal t cool shots looted dead found sees lost side quietT fast fix last hold st lineT hadGun humT item plan duck S gunKind gunParts gunGone help spoil post wing legs woke idle gunLine tallied march cuts down_ counted tin throws haul'.split(' ');
const NOT_ME = ['steel', 'mod', 'modH', 'lockAt', 'act', 'pick', 'boom', 'alarm', 'grip', 'muzzle', 'mode', 'laid', 'dress', 'smith', 'flashC', 'wind', 'charged', 'scoped', 'bob', 'dash', 'onTop', 'rec', 'doing', 'doK', 'doBack', 'air', 'dip', 'kneel', 'bend', 'nod', 'nodK', 'glance', 'turn', 'tired', 'bed', 'ride', 'outBy', 'sit', 'climb', 'clK', 'clF', 'clTilt', 'clB', 'recS', 'kill', 'killY', 'bash', 'putOn', 'clToe', 'mapK', 'tp', 'roll', 'slide', 'slideK', 'slideR', 'doR', 'doS', 'elPole', 'prG', 'clPole'];
