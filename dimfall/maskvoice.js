// His voice from inside the helmet and mask. in -> effect -> out, on any AudioContext.
// how: 0 (barely) to 1 (thick). Everything is ordinary Web Audio, so the game can switch it as the mask goes on and off.
function maskVoice(ac, how) {
  const mk = (type, f, q, g) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; };
  const mix = (a, b) => a + (b - a) * how, input = ac.createGain(), out = ac.createGain();
  // the mask takes the chest and the air off the voice, and leaves the hollow of the cup
  const chain = [mk('highpass', mix(110, 210), .8), mk('peaking', mix(360, 430), 1.3, mix(3, 7)), mk('peaking', mix(1000, 1150), 2.2, mix(3, 8)), mk('peaking', 2100, 1.4, mix(-3, -8)), mk('lowpass', mix(4200, 2100), .8), mk('lowpass', mix(5200, 2600), .7)];
  chain.reduce((a, b) => (a.connect(b), b), input);
  const last = chain[chain.length - 1], shape = ac.createWaveShaper(), c = new Float32Array(1024), k = mix(1.2, 3);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  shape.curve = c; shape.oversample = '2x'; last.connect(shape);
  // the voice bouncing round inside a small hard space: a few very short echoes, too close together to hear as echoes
  const room = ac.createGain(); room.gain.value = mix(.25, .55);
  for (const [ms, g] of [[2.9, .8], [4.7, -.6], [7.9, .5], [12.3, -.35]]) { const d = ac.createDelay(.05), v = ac.createGain(); d.delayTime.value = ms / 1000; v.gain.value = g; shape.connect(d); d.connect(v); v.connect(room); }
  const dull = mk('lowpass', 1700, .6), press = ac.createDynamicsCompressor(); press.threshold.value = -26; press.ratio.value = 4; press.attack.value = .004; press.release.value = .12;
  room.connect(dull); shape.connect(press); dull.connect(press); press.connect(out);
  return { input, out };
}
