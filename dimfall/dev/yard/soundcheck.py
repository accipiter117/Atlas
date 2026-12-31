#!/usr/bin/env python3
"""Measure what the machines sound like, since it cannot be listened to here:  python3 dimfall/dev/yard/soundcheck.py YARD_DIR
Every motor through standing, pulling away, flat out, boost and creep, then every single sound. Matthew's rule: deep, never a high whine."""
import base64, subprocess, sys, time
import numpy as np
from playwright.sync_api import sync_playwright
JS = """async ([id, len]) => { const sr = 32000, c = new OfflineAudioContext(1, sr * len, sr), n = MOTORNOISE.make(c, c.destination);
  if (MOTORNOISE.M[id]) { n.pick(id, 0); for (let t = .02; t < len; t += .05) { const go = t > 1.5, v = t < 1.5 ? 0 : t < 8 ? Math.min(1, (t - 1.5) / 2.5) : t < 10 ? 1.2 : .4; n.set({ on: 1, go: go && t < 10, v, work: go && t < 4 ? .8 : .3, boost: t > 8 && t < 10 ? 1 : 0, creep: t > 10, inside: 1, shut: 0, air: /hover|speeder/.test(id) ? 1 : 0, load: .3 }, t); } }
  else { n.pick(id === 'pops' ? 'speeder' : 'tank', 0); n.set({ on: 0 }, 0); n.ev(id, .3, 1); }
  const b = await c.startRendering(), u = new Uint8Array(b.getChannelData(0).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }"""
def look(a, sr=32000):
    w = np.hanning(8192); S = np.zeros(4097); n = 0
    if len(a) < 8192: a = np.pad(a, (0, 8192 - len(a)))
    for i in range(0, len(a) - 8191, 4096): S += np.abs(np.fft.rfft(a[i:i + 8192] * w)) ** 2; n += 1
    f = np.fft.rfftfreq(8192, 1 / sr); T = S.sum() + 1e-12; share = lambda lo, hi: 100 * S[(f >= lo) & (f < hi)].sum() / T
    m = f > 500; pk = f[m][S[m].argmax()]; near = S[(f > pk * .8) & (f < pk * 1.25)]; tone = 10 * np.log10(S[m].max() / (np.median(near) + 1e-15))
    loud = np.sqrt((a ** 2).mean()); return f"{20*np.log10(loud+1e-9):6.1f} dB  peak {np.abs(a).max():.2f}  middle {int((f*S).sum()/T):4d} Hz  <120 {share(0,120):3.0f}%  120-500 {share(120,500):3.0f}%  500-1.5k {share(500,1500):4.1f}%  >1.5k {share(1500,16000):4.2f}%  whine {tone if share(500,16000) > .5 else 0:4.1f}"
def main(d):
    s = subprocess.Popen(["python3", "-m", "http.server", "8147", "--directory", d], stdout=-3, stderr=-3); time.sleep(1)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_page(); g.on("pageerror", lambda e: print("ERR", e)); g.goto("http://localhost:8147/"); g.wait_for_function("window.YARD", timeout=60000); g.evaluate("YARD.go()")
            get = lambda k, l: np.frombuffer(base64.b64decode(g.evaluate(JS, [k, l])), dtype=np.float32)
            for k in ("wheel", "line4", "line2", "hover", "speeder", "tank", "hauler", "boat"):
                a = get(k, 12); np.save(f"/tmp/snd_{k}.npy", a)
                for n, x, y in (("standing", .5, 1.5), ("pulling", 1.6, 4), ("flat out", 5, 8), ("boost", 8.3, 10), ("creep", 10.7, 12)): print(f"{k:8s}{n:9s}", look(a[int(x * 32000):int(y * 32000)]))
            B = [60, 90, 130, 190, 280, 400, 600, 900, 1300, 2000, 3000, 5000]; V = {}
            for k in ("wheel", "line4", "line2", "hover", "speeder", "tank", "hauler", "boat"):
                a = np.load(f"/tmp/snd_{k}.npy")[5 * 32000:8 * 32000]; F = np.abs(np.fft.rfft(a)) ** 2; f = np.fft.rfftfreq(len(a), 1 / 32000); V[k] = np.array([10 * np.log10(F[(f >= x) & (f < y)].sum() + 1e-9) for x, y in zip(B, B[1:])]); V[k] -= V[k].max(); print("shape", k.ljust(8), " ".join(f"{v:4.0f}" for v in V[k]))
            print("how far apart, two by two (dB):", " ".join(f"{a}/{b} {np.abs(np.maximum(V[a],-30) - np.maximum(V[b],-30)).mean():.0f}" for i, a in enumerate(V) for b in list(V)[i + 1:]))
            for k in g.evaluate("Object.keys(MOTORNOISE.make(new OfflineAudioContext(1, 1000, 32000), new OfflineAudioContext(1, 1, 32000).destination).E)") if False else "start stop boost rest pops tap flip pull creep wake shut open crash bump land body hop splash step lift stamp flaps unflap winch mend climb chime gate gateup cover sweep shell sink".split():
                a = get(k, 2.6); np.save(f"/tmp/one_{k}.npy", a); on = np.nonzero(np.abs(a) > .004)[0]; a = a[on[0]:on[-1]] if len(on) else a; print(f"{k:17s}", look(a), f" {len(a)/32000:.2f} s")
            b.close()
    finally: s.kill()
main(sys.argv[1])
