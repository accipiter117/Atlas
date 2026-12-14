// Your own gun, drawn in front of the camera from simple blocks. Each weapon's
// look comes from its "model" entry in classes.json. Presentation only.

function box(g, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

export function buildGun(model, gloveColour) {
  const g = new THREE.Group();
  const body = new THREE.MeshLambertMaterial({ color: model.body });
  const trim = new THREE.MeshLambertMaterial({ color: model.trim });
  const glove = new THREE.MeshLambertMaterial({ color: gloveColour });
  const L = model.length;
  box(g, 0.07, 0.09, L, body, 0, 0, -L / 2);                       // receiver
  box(g, 0.075, 0.03, L * 0.5, trim, 0, 0.055, -L * 0.45);          // top rail
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, model.barrel, 8), body);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.015, -L - model.barrel / 2);
  g.add(barrel);
  box(g, 0.06, 0.1, 0.2, body, 0, -0.03, 0.12);                     // stock
  box(g, 0.05, 0.11, 0.06, body, 0, -0.09, -0.1);                   // grip
  if (model.mag === 'curved') { const m = box(g, 0.045, 0.16, 0.07, trim, 0, -0.12, -0.3); m.rotation.x = 0.25; }
  if (model.mag === 'straight') box(g, 0.04, 0.17, 0.05, trim, 0, -0.13, -0.22);
  if (model.mag === 'box') box(g, 0.05, 0.09, 0.1, trim, 0, -0.08, -0.32);
  if (model.mag === 'drum') { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 14), trim); d.rotation.z = Math.PI / 2; d.position.set(0, -0.1, -0.32); g.add(d); }
  if (model.mag === 'tube') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L * 0.7, 8), trim); t.rotation.x = Math.PI / 2; t.position.set(0, -0.045, -L * 0.62); g.add(t); box(g, 0.08, 0.06, 0.16, trim, 0, -0.04, -L * 0.62); }
  if (model.scope) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 10), new THREE.MeshLambertMaterial({ color: '#1b1c1e' }));
    s.rotation.x = Math.PI / 2; s.position.set(0, 0.1, -L * 0.45); g.add(s);
  }
  box(g, 0.08, 0.08, 0.14, glove, 0.0, -0.1, -0.06);               // trigger hand
  box(g, 0.08, 0.07, 0.12, glove, -0.01, -0.05, -L * 0.72);        // front hand
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  flash.position.set(0, 0.015, -L - model.barrel - 0.08);
  flash.visible = false;
  g.add(flash);
  const scale = 0.55;
  g.scale.setScalar(scale);
  g.userData = { flash, sightY: (model.scope ? 0.1 : 0.06) * scale };
  return g;
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight('#ffe8cc', '#4a3a2c', 1.0));
    const d = new THREE.DirectionalLight('#ffffff', 0.5); d.position.set(-1, 2, 1); this.scene.add(d);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    this.gun = null; this.key = '';
    this.kick = 0; this.adsT = 0; this.bob = 0; this.flashMs = 0; this.swayX = 0; this.swayY = 0;
  }

  setWeapon(key, model, glove) {
    if (key === this.key) return;
    if (this.gun) this.holder.remove(this.gun);
    this.gun = buildGun(model, glove);
    this.holder.add(this.gun);
    this.key = key;
  }

  fired(kick) { this.kick = Math.min(1.5, this.kick + kick * 0.35); this.flashMs = 45; }
  look(dx, dy) { this.swayX = Math.max(-0.03, Math.min(0.03, this.swayX - dx * 0.0004)); this.swayY = Math.max(-0.03, Math.min(0.03, this.swayY + dy * 0.0004)); }

  update(s, dtMs, reduceMotion) {
    if (!this.gun) return;
    const sec = dtMs / 1000;
    this.adsT += ((s.ads ? 1 : 0) - this.adsT) * Math.min(1, sec * 14);
    this.kick = Math.max(0, this.kick - sec * 6);
    const moving = Math.min(1, s.moving / 4);
    if (!reduceMotion) this.bob += sec * (s.sprinting ? 13 : 8) * moving;
    const bobAmt = (s.sprinting ? 0.03 : 0.012) * moving * (1 - this.adsT * 0.8);
    this.swayX *= 1 - Math.min(1, sec * 8); this.swayY *= 1 - Math.min(1, sec * 8);
    const sight = this.gun.userData.sightY;
    const hip = { x: 0.15, y: -0.15, z: -0.3 }, ads = { x: 0, y: -sight - 0.008, z: -0.2 };
    const k = this.adsT;
    let x = hip.x + (ads.x - hip.x) * k + Math.sin(this.bob) * bobAmt + this.swayX;
    let y = hip.y + (ads.y - hip.y) * k + Math.abs(Math.cos(this.bob)) * bobAmt + this.swayY;
    let z = hip.z + (ads.z - hip.z) * k + this.kick * 0.05;
    let rx = this.kick * 0.08, ry = 0, rz = 0;
    if (s.reloadMs > 0) { y -= 0.12; rx -= 0.5; rz = 0.4; }
    if (s.sprinting) { x -= 0.05; y -= 0.05; ry = 0.6; rz = 0.2; }
    this.holder.position.set(x, y, z);
    this.holder.rotation.set(rx, ry, rz);
    this.flashMs -= dtMs;
    this.gun.userData.flash.visible = this.flashMs > 0;
    if (this.flashMs > 0) this.gun.userData.flash.rotation.z = this.flashMs;
  }

  render(renderer, aspect, hidden) {
    if (hidden || !this.gun) return;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
