// Everything that is shared or bolted on, and the putting together.
'use strict';
// The older drawings of attachments were made in bright tool colours. Same cuts, darker metal
const ORDALIAS = { blue: 'oggun', black: 'ogdrk', metal: 'ograw', steel: 'ogblk', park: 'ogiss', rubber: 'ogrub', polymer: 'ogply', alloy: 'ogcer2', carbon: 'ogcer', brass: 'ogbrs', copper: 'ogcop', hivis: 'ogbrs', dock: 'ogyrd', deep: 'ogyrd', printp: 'ogpol', printd: 'ogply', fabric: 'ogrub', linen: 'ogply', leather: 'ogrub', stip: 'oggrp', tin: 'ogcer2', buspaint: 'ogyrd', redeye: 'og_red', amber: 'og_amb', tritium: 'og_grn', ice: 'og_ice', ember: 'og_h2', emberh: 'og_h1', iceh: 'og_ice_' };
// What is fitted to the gun being put together, for the ones whose bodies have to make room for it
let ORDB = { plain: 1 };
{ const make0 = gunModel; gunModel = (k, M0, B, live, lamp) => { const b = B || buildOf(k) || {}; ORDB = { ...b, plain: (b.muzzle || 'std') === 'std' && (b.barrel || 'std') === 'std' }; return make0(k, n => M0(ORDALIAS[n] || n), B, live, lamp); }; }
