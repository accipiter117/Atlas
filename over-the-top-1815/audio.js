// Battle sound and music, made live with Web Audio, with a few recorded voices from voices/.
// Effects are placed by where they happen: loud near the middle of the view, fading to nothing well off screen, panned left or
// right. Whatever the selected unit is doing can always be heard. Horns, guns and cheering carry faintly across the whole field.
window.SND = (() => {
  let ac = null, master, sfx, music, noise, verbIn, on = true, mus = .5, eff = .8, getView = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function init(viewFn) {
    getView = viewFn;
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 1; master.connect(ac.destination);
    // a short room tail so the field sounds open rather than dry
    const conv = ac.createConvolver(), len = ac.sampleRate * 1.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    conv.buffer = ir; const wet = ac.createGain(); wet.gain.value = .22; conv.connect(wet); wet.connect(master); verbIn = conv;
    sfx = ac.createGain(); sfx.gain.value = eff; // loud moments (a volley, a big melee) are held back rather than crackling
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 7; lim.attack.value = .004; lim.release.value = .18;
    sfx.connect(lim); lim.connect(master); lim.connect(verbIn);
    music = ac.createGain(); music.gain.value = mus * .5; music.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    ambience(); startMusic(); loadSamples();
  }
  // where a sound sits: gain falls off away from the middle of the screen, pan follows x. own: beside the selected unit
  function place(x, y, far) {
    if (!getView) return { g: 1, p: 0 };
    const v = getView(x, y);
    const dx = (v.x - v.W / 2) / (v.W / 2), dy = (v.y - v.H / 2) / (v.H / 2), d = Math.hypot(dx, dy);
    const g = Math.max(far ? .07 : 0, v.own ? .65 : 0, Math.min(1, 1.25 - d * .62)) * (.55 + .45 * Math.min(1, v.z / 2));
    return { g, p: Math.max(-.85, Math.min(.85, dx * .7)) };
  }
  function out(x, y, gainMul = 1, far = false) {
    const { g, p } = (x === null || x === undefined) ? { g: 1, p: 0 } : place(x, y, far);
    const gn = ac.createGain(); gn.gain.value = g * gainMul; const pn = ac.createStereoPanner(); pn.pan.value = p;
    gn.connect(pn); pn.connect(sfx); return gn;
  }
  function burst(dest, t, dur, f, q, vol, type = 'bandpass') {
    const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = rnd(.8, 1.2);
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, rnd(0, 1.5)); s.stop(t + dur + .05);
  }
  function tone(dest, t, f0, f1, dur, vol, type = 'sine') {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05);
  }
  let shotsRecent = [], volleyN = 0;
  const ok = () => ac && on && ac.state === 'running';
  // ---------------- voices: synthesised cries and shouts, plus a few recorded lines ----------------
  // A man's voice: a buzzing source at a pitch that glides, shaped by three vowel filters (formants).
  const VOWELS = { a: [730, 1090, 2440], o: [570, 840, 2410], e: [530, 1840, 2480], u: [440, 1020, 2240], r: [490, 1350, 1690] };
  function voice(dest, t, { f0 = 140, f1 = 110, dur = .45, vowel = 'a', vowel2 = null, vol = .5, rough = .25 } = {}) {
    const src = ac.createOscillator(); src.type = 'sawtooth';
    src.frequency.setValueAtTime(f0, t); src.frequency.linearRampToValueAtTime(f0 * 1.08, t + dur * .2); src.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const jit = ac.createOscillator(); jit.frequency.value = rnd(18, 30); const jg = ac.createGain(); jg.gain.value = f0 * rough * .12; jit.connect(jg); jg.connect(src.frequency);
    const breath = ac.createBufferSource(); breath.buffer = noise; const bg = ac.createGain(); bg.gain.value = .25 + rough * .4;
    const mix = ac.createGain(); mix.gain.value = 1; src.connect(mix); breath.connect(bg); bg.connect(mix);
    const env = ac.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(vol, t + .04); env.gain.setValueAtTime(vol * .8, t + dur * .6); env.gain.linearRampToValueAtTime(0, t + dur);
    const fs = VOWELS[vowel], fe = VOWELS[vowel2 || vowel];
    fs.forEach((f, i) => { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = [6, 8, 10][i];
      bp.frequency.setValueAtTime(f, t); bp.frequency.linearRampToValueAtTime(fe[i], t + dur);
      const g = ac.createGain(); g.gain.value = [1, .55, .25][i]; mix.connect(bp); bp.connect(g); g.connect(env); });
    env.connect(dest);
    src.start(t); jit.start(t); breath.start(t, Math.random()); for (const n of [src, jit, breath]) n.stop(t + dur + .05);
  }
  // recorded voices (the spoken lines are CC BY 4.0; all are credited in the game's Controls panel and the README)
  const SAMPLES = { yes: ['yes-sir-1', 'yes-sir-2', 'yes-sir-3', 'yes-sir-4'], oui: ['oui-1', 'oui-2', 'oui-3', 'oui-4'], fallback: ['fall-back'], grunt: ['grunt-1', 'grunt-2', 'grunt-3', 'grunt-4'], march: ['march'], river: ['river'], musket: ['musket'] };
  const BUF = {}, lastTake = {};
  function loadSamples() {
    for (const list of Object.values(SAMPLES)) for (const n of list)
      fetch('voices/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(d => { BUF[n] = d; if (n === 'river') startWater(); }).catch(() => {});
  }
  function sample(kind, x, y, vol = 1, rate = 1) {
    const all = SAMPLES[kind].filter(n => BUF[n]); if (!all.length) return false;
    const list = all.length > 1 ? all.filter(n => n !== lastTake[kind]) : all, take = list[Math.random() * list.length | 0]; lastTake[kind] = take;   // never the same take twice running
    const s = ac.createBufferSource(); s.buffer = BUF[take]; s.playbackRate.value = rate;
    s.connect(out(x, y, vol)); s.start(); return true;
  }
  let lastCry = 0, lastLine = 0;
  // ---------------- music: an original fife-and-drum march in G, 2/4 ----------------
  function fife(dest, t, f, d, vol) {
    const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
    const vib = ac.createOscillator(); vib.frequency.value = 5.5; const vg = ac.createGain(); vg.gain.value = f * .006; vib.connect(vg); vg.connect(o.frequency);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol * .85, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d);
    const g2 = ac.createGain(); g2.gain.value = .18; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(dest);
    // a breath of air at the start of each note
    const s = ac.createBufferSource(); s.buffer = noise; const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f * 2; bf.Q.value = 2;
    const sg = ac.createGain(); sg.gain.setValueAtTime(vol * .35, t); sg.gain.exponentialRampToValueAtTime(.0005, t + .08); s.connect(bf); bf.connect(sg); sg.connect(dest);
    for (const n of [o, o2, vib]) { n.start(t); n.stop(t + d + .05); } s.start(t, Math.random()); s.stop(t + .1);
  }
  const N = { D5: 587.3, E5: 659.3, 'F#5': 740, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, D6: 1174.7, E6: 1318.5, R: 0 };
  const TUNE = [
    [['D5', .5], ['G5', .75], ['A5', .25], ['B5', .5]], [['G5', .5], ['A5', .25], ['B5', .25], ['C6', .5], ['D6', .5]],
    [['B5', .5], ['G5', .5], ['A5', .5], ['F#5', .5]], [['G5', 1.5], ['D5', .5]],
    [['D5', .5], ['G5', .75], ['A5', .25], ['B5', .5]], [['C6', .5], ['B5', .5], ['A5', .5], ['G5', .5]],
    [['F#5', .5], ['A5', .5], ['D6', .5], ['C6', .5]], [['B5', 1], ['A5', 1]],
    [['D6', .75], ['C6', .25], ['B5', .5], ['D6', .5]], [['C6', .75], ['B5', .25], ['A5', .5], ['C6', .5]],
    [['B5', .5], ['G5', .5], ['A5', .5], ['B5', .5]], [['A5', 1], ['D5', 1]],
    [['D6', .75], ['C6', .25], ['B5', .5], ['D6', .5]], [['E6', .5], ['D6', .5], ['C6', .5], ['B5', .5]],
    [['A5', .5], ['B5', .25], ['A5', .25], ['G5', .5], ['F#5', .5]], [['G5', 1.5], ['R', .5]],
  ];
  function snare(dest, t, v) { const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + .09); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + .1);
    tone(dest, t, 220, 160, .05, v * .4, 'triangle'); }
  function bass(dest, t, v) { tone(dest, t, 90, 48, .3, v); }
  let barIdx = 0, nextBar = 0, beat = 60 / 108;
  function startMusic() {
    nextBar = ac.currentTime + .4;
    setInterval(() => {
      if (!ac || ac.state !== 'running') return;
      while (nextBar < ac.currentTime + .6) {
        const bar = TUNE[barIdx % TUNE.length], t0 = nextBar, end = barIdx % 4 === 3;
        let t = t0; const fifeOn = (Math.floor(barIdx / 16) % 2 === 0) || barIdx % 16 >= 8; // the drums sometimes carry a phrase alone
        if (fifeOn) for (const [n, d] of bar) { if (N[n]) fife(music, t, N[n], d * beat * .96, .085); t += d * beat; }
        const pat = end ? [1, .5, .5, .5, .6, .6, .7, 1] : [1, 0, .5, .6, .9, 0, .5, 0];
        pat.forEach((v, i) => { if (v) snare(music, t0 + i * beat / 4, v * .16); });
        bass(music, t0, .32); bass(music, t0 + beat, .26);
        nextBar += 2 * beat; barIdx++;
      }
    }, 120);
  }
  // running water: a recording cut into a seamless 20 second loop. The loop points sit inside the file, clear of the padding MP3 adds
  let waterG = null, waterP = null, grunts = [];
  function startWater() {
    const src = ac.createBufferSource(); src.buffer = BUF.river; src.loop = true; src.loopStart = .2; src.loopEnd = 20.2;
    // a gentle low-pass takes the edge off the hiss and swirl of the low-bitrate file
    const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200; soft.Q.value = .5;
    waterG = ac.createGain(); waterG.gain.value = 0; waterP = ac.createStereoPanner(); src.connect(soft); soft.connect(waterG); waterG.connect(waterP); waterP.connect(sfx); src.start(0, .2);
  }
  // marching: where each footfall lands in march.mp3 (seconds), so a unit's own pace sets the beat rather than the recording's
  const FOOTFALLS = [0.28, 0.76, 1.2, 1.64, 2.12, 2.6, 3.03, 3.5, 3.95, 4.44, 4.87, 5.33, 5.78, 6.25, 6.7, 7.14, 7.63, 8.09, 8.53, 9.0, 9.47, 9.95, 10.38];
  let steps = [], lastStep = -1;
  // a quiet bed of wind and far-off guns
  function ambience() {
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = ac.createGain(); g.gain.value = .05; const lfo = ac.createOscillator(); lfo.frequency.value = .08; const lg = ac.createGain(); lg.gain.value = .03;
    lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(sfx); s.start(); lfo.start();
    setInterval(() => { if (!ok()) return; if (Math.random() < .35) { const o = out(null, null, .12), t = ac.currentTime; burst(o, t, 2.2, 90, .5, 1, 'lowpass'); } }, 4000);
  }
  return {
    init, get heard() { return { grunts: grunts.length, takes: Object.keys(BUF).filter(n => n.startsWith('grunt')).length, water: waterG ? waterG.gain.value : 0, steps: steps.length, shots: volleyN }; },
    gainAt: (x, y) => place(x, y).g,
    // one footfall of a marching unit. size 0 to 1 is how many men, loose for men out of step. Slowed a little, so it is deeper too
    march(x, y, size, loose) {
      if (!ok() || !BUF.march) return; const now = ac.currentTime, { g } = place(x, y); if (g < .04) return;
      steps = steps.filter(t => now - t < .3); if (steps.length > 5) return; steps.push(now);
      let k = Math.random() * FOOTFALLS.length | 0; if (k === lastStep) k = (k + 1) % FOOTFALLS.length; lastStep = k;
      const s = ac.createBufferSource(), e = ac.createGain(), t = now + (loose ? rnd(0, .08) : 0), v = (loose ? .3 : .5) * (.45 + .55 * size) * rnd(.8, 1.1); s.buffer = BUF.march; s.playbackRate.value = rnd(.84, .96);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + .05); e.gain.setValueAtTime(v, t + .26); e.gain.linearRampToValueAtTime(0, t + .46);
      s.connect(e); e.connect(out(x, y, 1)); s.start(t, Math.max(0, FOOTFALLS[k] - .15), .45);
    },
    // the nearest running water, a few times a second. level: 0 to 1, already faded by how far the listener is from
    // the bank (the game works that out in world distance), times 1 for a river or less for a brook
    water(x, y, level) {
      if (!ac || !waterG) return; const p = level ? place(x, y).p : 0;
      waterG.gain.setTargetAtTime(level * .32, ac.currentTime, .35); waterP.pan.setTargetAtTime(p, ac.currentTime, .35);
    },
    get ready() { return !!ac; },
    setOn(v) { on = v; if (ac) master.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); },
    get on() { return on; },
    setMusic(v) { mus = v; if (music) music.gain.setTargetAtTime(v * .5, ac.currentTime, .1); },
    setFx(v) { eff = v; if (sfx) sfx.gain.setTargetAtTime(v, ac.currentTime, .1); },
    // one musket, from a recording. A volley is many of these laid over each other as each man fires, and no two are alike: pitch,
    // loudness, tone and length all vary, and only one in four keeps its long echo. Rifles crack higher; distance dulls the sound
    shot(x, y, rifle) {
      if (!ok()) return; const now = ac.currentTime, { g } = place(x, y); if (g < .02) return;
      shotsRecent = shotsRecent.filter(t => now - t < .12); if (shotsRecent.length > 7) return; shotsRecent.push(now); volleyN++;
      const t = now + rnd(0, .06);
      if (!BUF.musket) { const o = out(x, y, .5); burst(o, t, rnd(.12, .22), rnd(1400, 2600), .9, .9); burst(o, t, .28, 260, .7, .7, 'lowpass'); return; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(), crowd = shotsRecent.length > 2, long = !crowd || Math.random() < .25;
      const rate = (rifle ? 1.24 : .98) * rnd(.86, 1.15), v = rnd(.55, 1) * (crowd ? .34 : .5), d = long ? 1.6 : rnd(.28, .6); s.buffer = BUF.musket; s.playbackRate.value = rate;
      f.type = 'lowpass'; f.frequency.value = rnd(.6, 1) * (1500 + 12000 * g * g);
      e.gain.setValueAtTime(v, t); e.gain.setValueAtTime(v, t + d * .3); e.gain.exponentialRampToValueAtTime(.0008, t + d);
      s.connect(f); f.connect(e); e.connect(out(x, y, 1)); s.start(t); s.stop(t + d + .02);
    },
    // a cannon: a deep boom with a rolling tail
    cannon(x, y) {
      if (!ok()) return; const o = out(x, y, 1, true), t = ac.currentTime;
      burst(o, t, 1.6, 180, .5, 1.3, 'lowpass'); burst(o, t, .25, 1800, .6, .55); tone(o, t, 95, 38, .55, 1.1);
    },
    // a roundshot striking the ground
    thud(x, y) { if (!ok()) return; const o = out(x, y, .55), t = ac.currentTime; burst(o, t, .3, 220, .8, .9, 'lowpass'); tone(o, t, 70, 40, .2, .5); },
    // steel on steel and shouting in a melee
    clash(x, y) {
      if (!ok()) return; const o = out(x, y, .35), t = ac.currentTime + rnd(0, .05);
      tone(o, t, rnd(1800, 2600), rnd(1500, 2200), .12, .25, 'square'); burst(o, t, .08, rnd(3000, 5000), 3, .5);
    },
    hoof(x, y) { if (!ok()) return; const o = out(x, y, .4), t = ac.currentTime; burst(o, t, .07, rnd(140, 220), 1.5, 1, 'lowpass'); },
    // the British cavalry trumpet or infantry bugle: a quick rising call
    bugle(x, y) {
      if (!ok()) return; const o = out(x, y, .5, true), t0 = ac.currentTime + .05;
      const notes = [392, 523, 659, 784, 784, 659, 784];
      const dur = [.14, .14, .14, .28, .12, .12, .45];
      let t = t0; notes.forEach((f, i) => { const os = ac.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const g = ac.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .02); g.gain.setValueAtTime(.18, t + dur[i] * .8); g.gain.linearRampToValueAtTime(0, t + dur[i]);
        os.connect(lp); lp.connect(g); g.connect(o); os.start(t); os.stop(t + dur[i] + .02); t += dur[i]; });
    },
    // the French pas de charge: a drum roll and beat
    drumCharge(x, y) {
      if (!ok()) return; const o = out(x, y, .6, true), t0 = ac.currentTime;
      for (let i = 0; i < 16; i++) burst(o, t0 + i * .07, .06, 2400, .7, i % 4 === 0 ? .9 : .45, 'highpass');
      for (let i = 0; i < 4; i++) tone(o, t0 + i * .28, 110, 60, .2, .6);
    },
    // a crowd's roar when an enemy regiment breaks
    cheer(x, y) {
      if (!ok()) return; const o = out(x, y, .5, true), t = ac.currentTime;
      for (let k = 0; k < 3; k++) { const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = [500, 900, 1400][k]; f.Q.value = 4;
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .3); g.gain.linearRampToValueAtTime(.25, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.9);
        s.connect(f); f.connect(g); g.connect(o); s.start(t, rnd(0, 1)); s.stop(t + 2); }
    },
    drumRoll(x, y) { if (!ok()) return; const o = out(x, y, .5, true), t0 = ac.currentTime; for (let i = 0; i < 12; i++) burst(o, t0 + i * .045, .05, 2600, .7, .3 + i / 30, 'highpass'); burst(o, t0 + .56, .12, 2600, .7, .9, 'highpass'); },
    // a man hit: a short cry of pain, cut off
    cry(x, y) {
      if (!ok()) return; const now = ac.currentTime; if (now - lastCry < .12) return; lastCry = now;
      const o = out(x, y, .55), f = rnd(150, 260);
      voice(o, now + rnd(0, .05), { f0: f, f1: f * rnd(.55, .75), dur: rnd(.22, .5), vowel: Math.random() < .5 ? 'a' : 'u', vowel2: 'r', vol: .5, rough: .5 });
    },
    // men running: ragged yells, now and then an officer's "fall back"
    flee(x, y, british) {
      if (!ok()) return; const now = ac.currentTime;
      if (british && now - lastLine > 7 && Math.random() < .35 && sample('fallback', x, y, .9, rnd(.95, 1.05))) { lastLine = now; return; }
      const o = out(x, y, .45), f = rnd(170, 300);
      voice(o, now, { f0: f, f1: f * rnd(1.05, 1.25), dur: rnd(.4, .8), vowel: 'a', vowel2: Math.random() < .5 ? 'o' : 'e', vol: .42, rough: .35 });
    },
    // a charge going in: a ragged roar of many voices (the British "huzzah", the French yell)
    charge(x, y, n = 6) {
      if (!ok()) return; const o = out(x, y, .5), t0 = ac.currentTime + .05;
      for (let i = 0; i < n; i++) { const t = t0 + rnd(0, .35), f = rnd(120, 200);
        voice(o, t, { f0: f * .9, f1: f * 1.15, dur: .25, vowel: 'u', vol: .3, rough: .3 });
        voice(o, t + .22, { f0: f * 1.2, f1: f * .85, dur: rnd(.45, .7), vowel: 'a', vowel2: 'r', vol: .34, rough: .3 }); }
    },
    // shouting and grunting in a melee
    melee(x, y) {
      if (!ok()) return; const now = ac.currentTime, { g } = place(x, y); if (g < .03) return;   // too far off to hear: leave the voices for a nearer fight
      grunts = grunts.filter(t => now - t < .5); if (grunts.length > 3) return; grunts.push(now);
      if (sample('grunt', x, y, rnd(.3, .48), rnd(.88, 1.1))) return;
      const o = out(x, y, .35), f = rnd(110, 200);   // until the recordings have loaded
      voice(o, ac.currentTime, { f0: f, f1: f * rnd(.7, 1.2), dur: rnd(.15, .35), vowel: ['a', 'e', 'u'][Math.random() * 3 | 0], vol: .4, rough: .6 }); },
    // the dead: one of them falls apart, a clatter of hollow wooden clacks tumbling down in pitch like a
    // xylophone falling downstairs, ending on a dull clonk
    bones(x, y) {
      if (!ok()) return; const o = out(x, y, .5), t0 = ac.currentTime, n = 4 + (Math.random() * 4 | 0); let t = t0, f = rnd(820, 1050);
      for (let i = 0; i < n; i++) { burst(o, t, .03, rnd(1500, 3200), 9, .55); tone(o, t, f, f * .82, .06, .2, 'triangle'); t += rnd(.03, .08); f *= rnd(.8, .92); }
      tone(o, t + .02, rnd(200, 260), 150, .14, .3, 'triangle'); burst(o, t + .02, .08, 420, 2, .4);
    },
    // a whole regiment of the dead collapsing at once: a long heap of clatter and a sad trombone "womp"
    bonePile(x, y, men = 20) {
      if (!ok()) return; const o = out(x, y, .7), t0 = ac.currentTime, n = Math.min(28, 10 + men * .6 | 0);
      for (let i = 0; i < n; i++) { const t = t0 + rnd(0, .9) * Math.sqrt(i / n), f = rnd(500, 1300); burst(o, t, .035, rnd(1300, 3400), 9, .45); tone(o, t, f, f * .8, .05, .14, 'triangle'); }
      const w = t0 + .75; tone(o, w, 330, 300, .22, .22, 'sawtooth'); tone(o, w + .24, 290, 250, .22, .2, 'sawtooth'); tone(o, w + .5, 250, 160, .6, .22, 'sawtooth');
      burst(o, w + .5, .5, 300, 1.5, .25, 'lowpass');
    },
    // the dead getting up: a low groan of several voices
    moan(x, y) {
      if (!ok()) return; const o = out(x, y, .5), t0 = ac.currentTime;
      for (let i = 0; i < 3; i++) { const f = rnd(70, 105); voice(o, t0 + i * rnd(.15, .35), { f0: f, f1: f * rnd(.7, .85), dur: rnd(1.1, 1.7), vowel: 'o', vowel2: 'u', vol: .3, rough: .8 }); }
    },
    // an officer answers an order
    ack(british, x, y) { if (!ok()) return; const now = ac.currentTime; if (now - lastLine < 1.2) return; lastLine = now; sample(british ? 'yes' : 'oui', x, y, .8); },
    stinger(won) {
      if (!ac || !on) return; const t0 = ac.currentTime + .1, o = ac.createGain(); o.gain.value = .5; o.connect(music);
      const seq = won ? [[392, .25], [523, .25], [659, .25], [784, .75], [659, .25], [784, 1.2]] : [[392, .6], [349, .6], [311, .6], [294, 1.6]];
      let t = t0; for (const [f, d] of seq) { fife(o, t, f, d * .95, .22); t += d; }
    },
  };
})();
