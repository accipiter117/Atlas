#!/usr/bin/env python3
"""The first person helmet view for the Wardrobe page:  python3 dimfall/dev/bake_inside.py OUT
Writes OUT/vendor/inhelm.js (the game's own file) and OUT/vendor/inside.js (its part of the picture shader, its sounds, and a small frame round them).
The picture behind it is inside/view.webp, a still from the game. Run again after any change to inhelm.js or the shader."""
import os, re, shutil, sys
G = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]; os.makedirs(out + "/vendor", exist_ok=True); rd = lambda n: open(f"{G}/{n}").read()
def cut(t, a, b):
    i = t.index(a); return t[i:t.index(b, i)]
S, N = rd("shaders.js"), rd("sound.js"); shutil.copy(G + "/inhelm.js", out + "/vendor/inhelm.js")
top = cut(S, "  // The inside of a shut helmet (inhelm.js)", "  vec3 c=vec3(texture2D(tA,w+ca)").replace("uFeel", "uNone")
mid = cut(S, "  if(vis){ float seal=uVz.y", "  if(uMask>0.)"); loop = cut(mid, "vec3 am=vec3(0.);", "am=mix(vec3(dot("); still = "vec3 am=vec3(0.); for(int i=0;i<10;i++){ float g=float(i)*2.4; am+=view(.5+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/10.)*.46); } am=min(am/10.*1.25,1.); "
assert mid.count(loop) == 1; mid = mid.replace(loop, still)
frag = """precision highp float; varying vec2 vUv; uniform sampler2D tA,tVz; uniform vec2 uRes,uPan,uFit; uniform float uTime,uGrain; uniform vec4 uVz,uVm; uniform float uVh; uniform sampler2D tNoise; uniform vec3 uVg,uVl,uVt;
float h(vec2 p){ p=mod(p,vec2(1013.,977.)); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bayer(vec2 p){ p=mod(p,4.); float x=p.x,y=p.y; vec2 a=mod(p,2.),b=floor(p*.5); float m=(a.x<.5?(a.y<.5?0.:3.):(a.y<.5?2.:1.)); float n=(b.x<.5?(b.y<.5?0.:3.):(b.y<.5?2.:1.)); return (m*4.+n+.5)/16.; }
vec3 view(vec2 p){ return texture2D(tA,.5+(clamp(p,0.,1.)-.5)*uFit*.9+uPan).rgb; }
void main(){ vec2 px=floor(vUv*uRes),u=(px+.5)/uRes,cc=u-.5,w=u,ca=cc*dot(cc,cc)*.004;
""" + top + """  vec3 c=vec3(view(w+ca).r,view(w).g,view(w-ca).b); c+=(h(px+floor(uTime*20.)*17.)-.5)*.035;
""" + mid + "  c=floor(max(c,0.)*34.+bayer(px))/34.; gl_FragColor=vec4(c,1.); }"
start = cut(N, "const Snd = {", "\n") + "\nSnd.start = () => { if (Snd.on) { Snd.c.resume(); return; } try { const c = Snd.c = new (window.AudioContext || window.webkitAudioContext)(); Snd.on = true; c.resume(); const out = Snd.out = c.createGain(); out.gain.value = .8; const lim = c.createDynamicsCompressor(); out.connect(lim); lim.connect(c.destination); const nb = Snd.nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; Snd.send = c.createGain(); Snd.send.gain.value = 0; Snd.send.connect(out); } catch (e) { Snd.on = false; } };\nSnd.V = 1; Snd.P = 0;\n"
snd = start + "".join(cut(N, k, "\n") + "\n" for k in ("Snd.dest = ", "Snd.hit = ", "Snd.tone = "))
js = "// Made by dimfall/dev/bake_inside.py from the game's own files. Do not edit here\n'use strict';\n" + snd + "const INSIDE_F = `" + frag + """`;
function makeInside(cv) {
  const T = THREE, gl = new T.WebGLRenderer({ canvas: cv, antialias: false }), S = {}, U = { tA: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uPan: { value: new T.Vector2() }, uFit: { value: new T.Vector2(1, 1) }, uTime: { value: 0 }, tNoise: { value: (() => { const d = new Uint8Array(64 * 64 * 4).map(() => 90 + Math.random() * 80), t = new T.DataTexture(d, 64, 64, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })() }, uGrain: { value: .8 } }; gl.autoClear = false; gl.setPixelRatio(1);
  const VZ = makeInHelm({ T, gl, U, S }), m = new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: INSIDE_F, uniforms: U, depthTest: false, depthWrite: false }), sc = new T.Scene(), cam = new T.Camera(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  const Q = { ready: false, fits: h => INHELM.on.test(h), VZ }; let w = 0, h = 0, time = 0, px = 0, py = 0, y0 = null;
  new T.TextureLoader().load('inside/view.webp', t => { t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; U.tA.value = t; Q.ready = true; });
  // o: { head, shut, yaw, pitch, d, snap }
  Q.step = (dt, o) => { if (!Q.ready) return; const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const k = Math.max(1, Math.round(Math.min(H, W * .8) * Math.min(2, devicePixelRatio || 1) / 405) / Math.min(2, devicePixelRatio || 1)), nw = Math.ceil(W / k), nh = Math.ceil(H / k); if (nw !== w || nh !== h) { w = nw; h = nh; gl.setSize(w, h, false); U.uRes.value.set(w, h); const a = w / h, b = 16 / 9; U.uFit.value.set(Math.min(1, a / b), Math.min(1, b / a)); }
    if (y0 === null || o.snap) y0 = o.yaw; const e = 1 - Math.exp(-dt * 10), sp = .05 + (1 - U.uFit.value.x) / 2; px += (sp * Math.tanh((o.yaw - y0) * .9) - px) * e; py += (.05 * Math.tanh(-o.pitch * 1.5) - py) * e; time += dt; U.uTime.value = time; S.shake = Math.max(0, (S.shake || 0) - dt * .8); const j = S.shake * .02; U.uPan.value.set(px + Math.sin(time * 61) * j, py + Math.sin(time * 47) * j);
    VZ.step(dt, { head: o.head, fits: true, shut: o.shut, snap: o.snap, d: o.d, see: true, yaw: -px * 9, pitch: py * 9, aim: 0, w, h }); gl.setRenderTarget(null); gl.render(sc, cam); };
  return Q;
}
"""
open(out + "/vendor/inside.js", "w").write(js); print("inside.js", len(js))
