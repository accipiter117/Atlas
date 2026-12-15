// Weather you can see and hear: rain streaks or blowing dust in a box that
// follows the camera, and lightning that lights the sky with thunder after it.
// Presentation only: nothing here changes the match.

import { fxRandom } from './fxRandom.js';

const BOX = [44, 22, 44];

export class Weather {
  constructor(scene) {
    this.scene = scene;
    this.rand = fxRandom(11);
    this.obj = null;
    this.cond = null;
    this.flashMs = 0;
    this.nextFlash = 0;
  }

  /** Start the weather for a condition (or clear it). lights: the world's { hemi, sun }. */
  set(cond, lights, sound, reduceMotion) {
    this.clear();
    this.cond = cond ?? null;
    this.lights = lights;
    this.sound = sound;
    this.base = lights ? { hemi: lights.hemi.intensity, sun: lights.sun.intensity } : null;
    sound?.ambient(cond?.sound ?? null);
    const p = cond?.particles;
    if (!p) return;
    const n = Math.round(p.count * (reduceMotion ? 0.4 : 1) * (this.scale ?? 1));
    this.wind = p.wind;
    const len = p.kind === 'rain' ? 0.045 : 0.07;
    // Each streak runs along the wind: its two ends are a point and the point a moment later.
    this.drops = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) this.drops[i * 3 + a] = (this.rand() - 0.5) * BOX[a];
    this.tail = [p.wind[0] * len, p.wind[1] * len, p.wind[2] * len];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const colour = p.kind === 'rain' ? '#c6d2de' : '#f3d6a4';
    this.obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: p.kind === 'rain' ? 0.38 : 0.7, depthWrite: false }));
    this.obj.frustumCulled = false;
    this.scene.add(this.obj);
    this.nextFlash = this.gap();
  }

  gap() {
    const l = this.cond?.lightning;
    return l ? l.everyMs[0] + this.rand() * (l.everyMs[1] - l.everyMs[0]) : Infinity;
  }

  update(dtMs, camera) {
    if (this.obj) {
      const sec = Math.min(0.1, dtMs / 1000);
      const d = this.drops, out = this.obj.geometry.attributes.position.array;
      const c = camera.position, w = this.wind, tl = this.tail;
      for (let i = 0; i < d.length; i += 3) {
        // Move with the wind, then wrap into the box round the camera so drops stay put in the world.
        for (let a = 0; a < 3; a++) {
          const half = BOX[a] / 2, cc = a === 0 ? c.x : a === 1 ? c.y : c.z;
          let v = d[i + a] + w[a] * sec;
          v = ((v - cc + half) % BOX[a] + BOX[a]) % BOX[a] - half + cc;
          d[i + a] = v;
        }
        const j = i * 2;
        out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2];
        out[j + 3] = d[i] - tl[0]; out[j + 4] = d[i + 1] - tl[1]; out[j + 5] = d[i + 2] - tl[2];
      }
      this.obj.geometry.attributes.position.needsUpdate = true;
    }
    // Lightning: a double flash of the sky light, thunder a moment later.
    if (this.cond?.lightning && this.lights) {
      this.nextFlash -= dtMs;
      if (this.nextFlash <= 0) {
        this.flashMs = 260;
        this.nextFlash = this.gap();
        this.sound?.thunder(0.4 + this.rand() * 1.6);
      }
      if (this.flashMs > 0) {
        this.flashMs -= dtMs;
        const on = this.flashMs > 160 || (this.flashMs > 0 && this.flashMs < 90);
        this.lights.hemi.intensity = on ? this.base.hemi + 1.6 : this.base.hemi;
        this.lights.sun.intensity = on ? this.base.sun + 0.6 : this.base.sun;
      } else {
        this.lights.hemi.intensity = this.base.hemi;
        this.lights.sun.intensity = this.base.sun;
      }
    }
  }

  clear() {
    if (this.obj) { this.scene.remove(this.obj); this.obj.geometry.dispose(); this.obj.material.dispose(); this.obj = null; }
    this.sound?.ambient(null);
  }
}
