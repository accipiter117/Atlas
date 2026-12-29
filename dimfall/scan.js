// The sleeve scanner. One slap, one frozen picture of everyone hostile in reach, walls or no walls, gone in three seconds.
'use strict';
const SCAN = { reach: 48, last: 3, rest: 9 };
const GHOST_V = `${GLSL_LAND} varying vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; w.y+=lift(w.xyz); vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
const GHOST_F = `precision highp float; varying vec3 vN,vP; uniform float uNear; void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP); float r=1.-abs(dot(n,v)); gl_FragColor=vec4(.25+.75*r*r,uNear,fract(vP.y*9.),1.); }`;
const HEAT_F = `precision highp float; varying vec3 vN,vP; uniform sampler2D tDepth; uniform vec2 uRes; void main(){ float z=texture2D(tDepth,gl_FragCoord.xy/uRes).r; if(gl_FragCoord.z>z+.00025) discard; vec3 n=normalize(vN),v=normalize(cameraPosition-vP); gl_FragColor=vec4(.25+.75*abs(dot(n,v)),1.,0.,1.); }`;
function makeScan(X) {
  const { S, T } = X, Q = { t: 0, wait: 0, scene: new T.Scene(), root: new T.Group(), pulse: 0, seen: 0 }; Q.scene.autoUpdate = false; Q.scene.add(Q.root); const inv = new T.Matrix4();
  const freeze = (f, dx, dz, near) => { const m = new T.ShaderMaterial({ vertexShader: GHOST_V, fragmentShader: GHOST_F, side: T.DoubleSide, uniforms: { ...LANDU, uNear: { value: near } } }); f.root.updateMatrixWorld(true); const walk = o => { if (o !== f.root && !o.visible) return; if (o.isMesh) { const g = new T.Mesh(o.skinned ? o.geometry.clone() : o.geometry, m); g.own = o.skinned; g.matrixAutoUpdate = false; g.frustumCulled = false; g.matrix.copy(o.matrixWorld); g.matrix.elements[12] += dx; g.matrix.elements[14] += dz; g.matrixWorld.copy(g.matrix); Q.root.add(g); } for (const c of o.children) walk(c); }; walk(f.root); };
  // A traced man: the same outline, but it moves when he does
  const TR = new T.Group(); Q.scene.add(TR); Q.tags = [];
  const outline = f => { const m = new T.ShaderMaterial({ vertexShader: GHOST_V, fragmentShader: GHOST_F, side: T.DoubleSide, uniforms: { ...LANDU, uNear: { value: .8 } } }), l = []; f.root.traverse(o => { if (o.isMesh) { const g = new T.Mesh(o.geometry, m); g.matrixAutoUpdate = false; g.frustumCulled = false; g.src = o; TR.add(g); l.push(g); } }); return l; };
  const untag = t => { for (const g of t.l) TR.remove(g); Q.tags.splice(Q.tags.indexOf(t), 1); };
  Q.tag = f => { const old = Q.tags.find(t => t.f === f); if (old) { old.t = 45; return; } if (Q.tags.length > 2) untag(Q.tags[0]); Q.tags.push({ f, t: 45, l: outline(f) }); };
  const follow = dt => { for (const t of Q.tags.slice()) { t.t -= dt; if (t.t <= 0 || t.f.dead || t.f.plan.gone || !S.pos) { untag(t); continue; } t.f.root.updateMatrixWorld(true); if (t.f.stale) drape(t.f); const on = t.t > 3 || t.t % .5 > .2; for (const g of t.l) { let v = on; for (let o = g.src; o && o !== t.f.root; o = o.parent) if (!o.visible) v = false; g.visible = v; g.matrix.copy(g.src.matrixWorld); g.matrixWorld.copy(g.matrix); } } };
  Q.clear = () => { for (const c of [...Q.root.children]) { Q.root.remove(c); if (c.own) c.geometry.dispose(); } Q.t = 0; Q.pulse = 0; };
  Q.fire = () => { Q.clear(); Q.t = SCAN.last; Q.wait = SCAN.rest; Q.pulse = .01; Q.seen = 0; const at = []; for (const [f, dx, dz] of X.hostiles()) { const p = f.S.pos, d = Math.hypot(p.x + dx - S.pos.x, p.y - S.pos.y, p.z + dz - S.pos.z); if (d > SCAN.reach) continue; freeze(f, dx, dz, 1 - d / SCAN.reach); Q.seen++; at.push([p.x + dx, p.y, p.z + dz]); } if (X.saw) X.saw(at); Snd.foley('scan'); if (Q.seen) Snd.foley('echo'); };
  Q.shift = (dx, dz) => { for (const t of Q.tags.slice()) untag(t); for (const g of Q.root.children) { g.matrix.elements[12] -= dx; g.matrix.elements[14] -= dz; g.matrixWorld.copy(g.matrix); } };
  Q.update = dt => { if (Q.tags.length) follow(dt); if (Q.wait > 0 && (Q.wait -= dt) <= 0) Snd.foley('ready'); if (Q.pulse > 0 && (Q.pulse += dt * 85) > SCAN.reach * 1.2) Q.pulse = 0; if (Q.t > 0 && (Q.t -= dt) <= 0) Q.clear(); };
  Q.glow = () => Math.max(Q.tags.length ? .7 : 0, Q.t / SCAN.last);
  Q.forget = () => { for (const t of Q.tags.slice()) untag(t); };
  return Q;
}
