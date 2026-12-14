// Tracers, dust puffs, sparks, explosions, grenades in flight and the rings
// of a heal or ammo drop. Presentation only: plays the match's events.

import { fxRandom } from './fxRandom.js';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.rand = fxRandom(99);
    this.tracerMat = new THREE.LineBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.85 });
    this.puffGeo = new THREE.SphereGeometry(0.12, 6, 4);
    this.grenadeGeo = new THREE.SphereGeometry(0.08, 8, 6);
    this.grenadeMat = new THREE.MeshLambertMaterial({ color: '#2c2f2a' });
    this.grenades = new Map();
    this.light = new THREE.PointLight('#ffb060', 0, 18);
    scene.add(this.light);
    this.lightMs = 0;
  }

  add(obj, life, tick) {
    // A fixed ceiling, so a long stall (a slow frame, a hidden tab) can never pile up thousands of effects.
    while (this.items.length >= 300) this.drop(this.items.shift());
    this.scene.add(obj);
    this.items.push({ obj, life, age: 0, tick });
  }

  drop(it) {
    this.scene.remove(it.obj);
    if (it.obj.geometry !== this.puffGeo) it.obj.geometry.dispose();
    it.obj.material.dispose();
  }

  tracer(x, y, z, ex, ey, ez) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(ex, ey, ez)]);
    const line = new THREE.Line(geo, this.tracerMat.clone());
    this.add(line, 70, (it) => { it.obj.material.opacity = 0.85 * (1 - it.age / it.life); });
  }

  puff(x, y, z, colour, n = 4, size = 1) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.8 }));
      m.position.set(x, y, z);
      const r = this.rand;
      const v = new THREE.Vector3(r() - 0.5, r() * 0.8, r() - 0.5).multiplyScalar(1.6 * size);
      this.add(m, 350 + r() * 250, (it, sec) => {
        it.obj.position.addScaledVector(v, sec);
        const k = it.age / it.life;
        it.obj.scale.setScalar(size * (1 + k * 2.5));
        it.obj.material.opacity = 0.8 * (1 - k);
      });
    }
  }

  explosion(x, y, z, radius) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9 }));
    ball.position.set(x, y + 0.3, z);
    this.add(ball, 420, (it) => { const k = it.age / it.life; it.obj.scale.setScalar(0.5 + k * radius * 0.45); it.obj.material.opacity = 0.9 * (1 - k); it.obj.material.color.setHSL(0.08 - k * 0.08, 1, 0.6 - k * 0.45); });
    this.puff(x, y + 0.2, z, '#6d5240', 14, 2.6);
    this.light.position.set(x, y + 1.5, z);
    this.light.intensity = 3;
    this.lightMs = 200;
  }

  ring(x, z, r, colour) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z);
    this.add(m, 600, (it) => { const k = it.age / it.life; it.obj.scale.setScalar(0.5 + k * r); it.obj.material.opacity = 0.8 * (1 - k); });
  }

  syncGrenades(list) {
    const live = new Set();
    for (const g of list) {
      live.add(g.id);
      let m = this.grenades.get(g.id);
      if (!m) { m = new THREE.Mesh(this.grenadeGeo, this.grenadeMat); this.scene.add(m); this.grenades.set(g.id, m); }
      m.position.set(g.x, g.y, g.z);
    }
    for (const [id, m] of this.grenades) if (!live.has(id)) { this.scene.remove(m); this.grenades.delete(id); }
  }

  update(dtMs) {
    const sec = dtMs / 1000;
    this.lightMs -= dtMs;
    this.light.intensity = this.lightMs > 0 ? 3 * this.lightMs / 200 : 0;
    this.items = this.items.filter((it) => {
      it.age += dtMs;
      if (it.age >= it.life) { this.drop(it); return false; }
      it.tick?.(it, sec);
      return true;
    });
  }
}
