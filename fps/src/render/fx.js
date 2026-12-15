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
    this.decals = [];
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalMats = [0, 1, 2].map((i) => new THREE.MeshLambertMaterial({ map: splatterTexture(i), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.light = new THREE.PointLight('#ffb060', 0, 18);
    scene.add(this.light);
    this.lightMs = 0;
    this.blast = { intensity: 3, distance: 18, ms: 200 };
    // Gunfire lights: a small pool, added only in poor light (by day they would cost every
    // surface a little to draw and show nothing). Each shot borrows the oldest.
    this.gunLights = [0, 1, 2].map(() => ({ l: new THREE.PointLight('#ffc477', 0, 10, 1.4), ms: 0, peak: 0 }));
    this.gunLightsOn = false;
    this.nextGunLight = 0;
    this.flashMat = new THREE.SpriteMaterial({ map: flashTexture(), color: '#ffd9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }

  add(obj, life, tick, keep = false) {
    // A fixed ceiling, so a long stall (a slow frame, a hidden tab) can never pile up thousands of effects.
    // Smoke is kept (it matters to play), so only short effects are dropped.
    while (this.items.length >= 300) {
      const i = this.items.findIndex((it) => !it.keep);
      if (i < 0) break;
      this.drop(this.items.splice(i, 1)[0]);
    }
    this.scene.add(obj);
    this.items.push({ obj, life, age: 0, tick, keep });
  }

  drop(it) {
    this.scene.remove(it.obj);
    if (it.obj.geometry && it.obj.geometry !== this.puffGeo && !it.obj.isSprite) it.obj.geometry.dispose();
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

  /** Light conditions for this match: gunfire lights on or off; blasts brighter and longer in the dark. */
  setConditions(cond) {
    const on = !!cond?.gunLights;
    if (on !== this.gunLightsOn) {
      for (const g of this.gunLights) { if (on) this.scene.add(g.l); else this.scene.remove(g.l); g.l.intensity = 0; g.ms = 0; }
      this.gunLightsOn = on;
    }
    this.blast = cond?.dark ? { intensity: 5.5, distance: 30, ms: 450 } : on ? { intensity: 4.5, distance: 24, ms: 300 } : { intensity: 3, distance: 18, ms: 200 };
    this.light.distance = this.blast.distance;
  }

  /** A muzzle flash at a gun's mouth (size 1 for a plain rifle). Lights the surroundings in poor light. */
  muzzle(x, y, z, size, sprite = true) {
    if (size < 0.2) return;
    if (sprite) {
      const sp = new THREE.Sprite(this.flashMat);
      sp.position.set(x, y, z);
      const s0 = 0.35 + 0.35 * Math.min(1.5, size);
      sp.scale.setScalar(s0);
      sp.material.rotation = Math.random() * Math.PI;
      this.add(sp, 55, (it) => { it.obj.scale.setScalar(s0 * (1 - it.age / it.life * 0.5)); });
    }
    if (!this.gunLightsOn) return;
    const g = this.gunLights[this.nextGunLight];
    this.nextGunLight = (this.nextGunLight + 1) % this.gunLights.length;
    g.l.position.set(x, y + 0.1, z);
    g.l.distance = 6 + 6 * Math.min(1.5, size);
    g.peak = 2.2 * Math.min(1.5, size);
    g.ms = 70;
  }

  explosion(x, y, z, radius) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9 }));
    ball.position.set(x, y + 0.3, z);
    this.add(ball, 420, (it) => { const k = it.age / it.life; it.obj.scale.setScalar(0.5 + k * radius * 0.45); it.obj.material.opacity = 0.9 * (1 - k); it.obj.material.color.setHSL(0.08 - k * 0.08, 1, 0.6 - k * 0.45); });
    this.puff(x, y + 0.2, z, '#6d5240', 14, 2.6);
    this.light.position.set(x, y + 1.5, z);
    this.light.intensity = this.blast.intensity;
    this.lightMs = this.blast.ms;
  }

  ring(x, z, r, colour) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z);
    this.add(m, 600, (it) => { const k = it.age / it.life; it.obj.scale.setScalar(0.5 + k * r); it.obj.material.opacity = 0.8 * (1 - k); });
  }

  /** A smoke cloud: soft grey puffs that swell, hang for the cloud's life, then thin out. */
  smoke(x, z, r, lastMs = 12000) {
    this.smokeTex ??= (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.6)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: '#c9c6bf', transparent: true, depthWrite: false, opacity: 0 }));
      const a = this.rand() * Math.PI * 2, d = this.rand() * r * 0.7;
      s.position.set(x + Math.cos(a) * d, 0.6 + this.rand() * 2.2, z + Math.sin(a) * d);
      const size = r * (0.9 + this.rand() * 0.6);
      this.add(s, lastMs + this.rand() * 1500, (it) => {
        const k = it.age / it.life;
        it.obj.material.opacity = Math.min(1, k * 8) * (k > 0.8 ? (1 - k) / 0.2 : 1) * 0.92;
        it.obj.scale.setScalar(size * Math.min(1, 0.3 + k * 6));
      }, true);
    }
  }

  /** A blood stain on the ground or a wall, facing along the surface normal (nx, ny, nz). Fades after a while. */
  blood(x, y, z, nx, ny, nz, size) {
    const mat = this.decalMats[Math.floor(this.rand() * this.decalMats.length)].clone();
    const m = new THREE.Mesh(this.decalGeo, mat);
    m.position.set(x + nx * 0.015, y + ny * 0.015, z + nz * 0.015);
    m.lookAt(m.position.x + nx, m.position.y + ny, m.position.z + nz);
    m.rotateZ(this.rand() * Math.PI * 2);
    m.scale.setScalar(size);
    m.renderOrder = 1;
    this.scene.add(m);
    this.decals.push({ m, age: 0 });
    while (this.decals.length > 90) { const d = this.decals.shift(); this.scene.remove(d.m); d.m.material.dispose(); }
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
    this.light.intensity = this.lightMs > 0 ? this.blast.intensity * this.lightMs / this.blast.ms : 0;
    for (const g of this.gunLights) {
      g.ms -= dtMs;
      g.l.intensity = g.ms > 0 ? g.peak * g.ms / 70 : 0;
    }
    this.decals = this.decals.filter((d) => {
      d.age += dtMs;
      if (d.age > 20000) d.m.material.opacity = Math.max(0, 1 - (d.age - 20000) / 6000);
      if (d.age < 26000) return true;
      this.scene.remove(d.m); d.m.material.dispose();
      return false;
    });
    this.items = this.items.filter((it) => {
      it.age += dtMs;
      if (it.age >= it.life) { this.drop(it); return false; }
      it.tick?.(it, sec);
      return true;
    });
  }
}

/** Painted blood splatters (three shapes): a dark pool with drops thrown to one side. */
function splatterTexture(seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = fxRandom(500 + seed * 17);
  const blob = (x, y, rad, a) => { g.fillStyle = `rgba(${90 + r() * 40},${4 + r() * 8},${2 + r() * 4},${a})`; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
  for (let i = 0; i < 9; i++) blob(64 + (r() - 0.5) * 26, 64 + (r() - 0.5) * 26, 10 + r() * 14, 0.85);
  const dir = r() * Math.PI * 2;
  for (let i = 0; i < 22; i++) {
    const d = 26 + r() * 34, a = dir + (r() - 0.5) * 1.6;
    blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + r() * 4.5, 0.85);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** A four-pointed star with a hot centre, for muzzle flashes. */
function flashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,240,1)'); grad.addColorStop(0.3, 'rgba(255,200,110,0.85)'); grad.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = grad;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? 9 : 31;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
}
