#!/usr/bin/env python3
"""The siege walker's noises, made by its own page (giantyard.js) as they sound from ninety metres away, saved for the game:
   python3 dimfall/dev/giant/bake_sound.py SITE_DIR      (SITE_DIR holds index.html, giant.js, giantyard.js, three.min.js)
They go to dimfall/audio/siege/. The one called bed goes round and round: it has a quarter of a second spare at each end, see SIEGE in siege.js."""
import base64, os, struct, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio", "siege"); os.makedirs(OUT, exist_ok=True)
JS = """async()=>{GY.hold=1;const N=GY.N,L=GY.LOUD,SR=44100,out={},G={step:3,lift:1.5,clang:1.1,hiss:.8,groan:.8,chain:.9,klaxon:2.6,charge:3.4,fire:6.5,scrape:1.6},LEN={step:3.2,lift:2.2,clang:2.2,hiss:2,groan:3.2,chain:1.6,klaxon:2.6,charge:6,fire:9,scrape:2.6};
const pack=(d,a,n,k)=>{let m=0;for(let i=a;i<a+n;i++)m=Math.max(m,Math.abs(d[i]||0));const q=new Int16Array(n);for(let i=0;i<n;i++){const f=k==='bed'?1:Math.min(1,(n-i)/6000);q[i]=(d[a+i]||0)/m*.94*f*32767}let s='';const b=new Uint8Array(q.buffer);for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const loud=(d,a,n)=>{let l=0,m=0,t=-99;const K=1-Math.exp(-6.2832*150/SR),W=SR/5|0;let e=0,c=0,pk=0;for(let i=a;i<a+n;i++)pk=Math.max(pk,Math.abs(d[i]||0));for(let i=a;i<a+n;i++){const v=(d[i]||0)/pk*.94;l+=(v-l)*K;const y=v-l;m+=(y-m)*K;const h=y-m;e+=h*h;if(++c===W){t=Math.max(t,10*Math.log10(e/W+1e-9));e=c=0}}return +t.toFixed(1)};
for(const k in G){const c=new OfflineAudioContext(2,SR*(LEN[k]+.6),SR);N.make(c,1);const p=GY.cam.position.clone();p.z-=90;N.play(k,p,G[k]);const d=(await c.startRendering()).getChannelData(0);let a=0;while(a<d.length&&Math.abs(d[a])<.004)a++;a=k==='charge'?0:Math.max(0,a-200);const n=Math.min(d.length-a,SR*LEN[k]|0);out[k]=[pack(d,a,n,k),loud(d,a,n)]}
{const c=new OfflineAudioContext(1,SR*25,SR);N.make(c,1);N.eng.g.gain.value=.09;N.wrk.g.gain.value=.075;const d=(await c.startRendering()).getChannelData(0),a=SR*12-SR/4|0,n=SR*12.5|0;out.bed=[pack(d,a,n,'bed'),loud(d,a,n)]}return out}"""
s = subprocess.Popen([sys.executable, "-m", "http.server", "8156", "--directory", sys.argv[1]], stdout=-3, stderr=-3); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); g = b.new_page(viewport={"width": 200, "height": 150}); g.route("**/fonts.g*/**", lambda r: r.abort()); g.goto("http://localhost:8156/"); g.wait_for_function("window.GY", timeout=60000); R = g.evaluate(JS); b.close()
finally: s.kill()
tot = 0
for k, (d, l) in R.items():
    d = base64.b64decode(d); f = tempfile.mktemp(".wav"); open(f, "wb").write(b"RIFF" + struct.pack("<I", 36 + len(d)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 44100, 88200, 2, 16) + b"data" + struct.pack("<I", len(d)) + d)
    o = os.path.join(OUT, k + ".mp3"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f, "-ac", "1", "-b:a", "80k", o], check=True); os.remove(f); n = os.path.getsize(o); tot += n; print(f"{k:8} loudest part {l} dB, {n // 1024} KB")
print(tot // 1024, "KB")
