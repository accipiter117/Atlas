// Things soldiers leave on the field: mines, ammo crates and rally beacons,
// drawn from the match state each frame. (Sandbag walls are map tiles, drawn
// by the world with the rest of the breakable cover.) Presentation only.

import { texture } from './textures.js';

export class Placed {
  constructor(scene, colours) {
    this.scene = scene;
    this.colours = colours;
    this.items = new Map();
    this.mats = {
      mine: new THREE.MeshLambertMaterial({ color: '#3a3f36' }),
      crate: new THREE.MeshLambertMaterial({ map: texture('crate', { tone: '#6d7059' }) }),
      pole: new THREE.MeshLambertMaterial({ color: '#2e3135' }),
      lights: colours.map((c) => new THREE.MeshBasicMaterial({ color: c })),
      red: new THREE.MeshBasicMaterial({ color: '#ff3b2a' }),
    };
    this.geo = {
      mine: new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12),
      box: new THREE.BoxGeometry(0.8, 0.5, 0.55),
      pole: new THREE.CylinderGeometry(0.035, 0.05, 1.6, 6),
      light: new THREE.SphereGeometry(0.09, 10, 8),
      stick: new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6),
    };
    // A fixed pool of lights for burning flares, in the scene for the whole of a dark match
    // (dimmed when unused) so lighting never has to be rebuilt mid-match; left out by day.
    this.flareLights = [0, 1, 2, 3].map(() => new THREE.PointLight('#ff7550', 0, 24, 1.6));
    this.lightsOn = false;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,240,220,1)'); grad.addColorStop(0.25, 'rgba(255,110,70,0.8)'); grad.addColorStop(1, 'rgba(255,60,30,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    this.mats.flare = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.mats.stick = new THREE.MeshBasicMaterial({ color: '#ff5a3a' });
  }

  /** Put the flare lights in the scene for dark matches only (they cost every surface a little to draw). */
  useLights(on) {
    if (on === this.lightsOn) return;
    for (const l of this.flareLights) { if (on) this.scene.add(l); else this.scene.remove(l); l.intensity = 0; }
    this.lightsOn = on;
  }

  reset() {
    for (const o of this.items.values()) this.scene.remove(o.obj);
    this.items.clear();
  }

  sync(state, myTeam, now) {
    const live = new Set();
    const blink = Math.floor(now / 500) % 2 === 0;
    const make = (id, kind, build) => {
      live.add(id);
      let it = this.items.get(id);
      if (!it) { it = { kind, obj: build() }; this.scene.add(it.obj); this.items.set(id, it); }
      return it;
    };
    for (const m of state.mines) {
      const it = make(m.id, 'mine', () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(this.geo.mine, this.mats.mine));
        const l = new THREE.Mesh(this.geo.light, m.team === myTeam ? this.mats.lights[m.team] : this.mats.red);
        l.scale.setScalar(0.35); l.position.y = 0.06; l.name = 'light';
        g.add(l);
        return g;
      });
      it.obj.position.set(m.x, (m.y ?? 0) + 0.04, m.z);
      it.obj.getObjectByName('light').visible = m.armMs <= 0 && (blink || m.fuseMs >= 0);
    }
    for (const c of state.crates) {
      const it = make(c.id, 'crate', () => { const b = new THREE.Mesh(this.geo.box, this.mats.crate); b.castShadow = true; return b; });
      it.obj.position.set(c.x, (c.y ?? 0) + 0.25, c.z);
    }
    for (const b of state.beacons) {
      const it = make(b.id, 'beacon', () => {
        const g = new THREE.Group();
        const p = new THREE.Mesh(this.geo.pole, this.mats.pole); p.position.y = 0.8; g.add(p);
        const l = new THREE.Mesh(this.geo.light, this.mats.lights[b.team]); l.position.y = 1.65; l.name = 'light'; g.add(l);
        return g;
      });
      it.obj.position.set(b.x, b.y ?? 0, b.z);
      it.obj.getObjectByName('light').visible = blink || b.team !== myTeam;
    }
    // A planted charge: a squat case with a blinking red light, faster as the fuse runs down.
    const bomb = state.round?.bomb;
    if (bomb && !bomb.defused) {
      const it = make('bomb', 'bomb', () => {
        const g = new THREE.Group();
        const box = new THREE.Mesh(this.geo.box, this.mats.mine); box.scale.set(0.7, 0.6, 0.7); box.position.y = 0.15; box.castShadow = true; g.add(box);
        const l = new THREE.Mesh(this.geo.light, this.mats.red); l.position.y = 0.33; l.name = 'light'; g.add(l);
        return g;
      });
      it.obj.position.set(bomb.x, bomb.y, bomb.z);
      const rate = bomb.leftMs < 10000 ? 120 : 500;
      it.obj.getObjectByName('light').visible = Math.floor(now / rate) % 2 === 0;
    }
    // Burning flares: a red-white glare, a flickering light.
    (state.flares ?? []).forEach((f, i) => {
      const it = make(f.id, 'flare', () => {
        const g = new THREE.Group();
        const st = new THREE.Mesh(this.geo.stick, this.mats.stick); st.rotation.z = 1.2; st.position.y = 0.05; g.add(st);
        const sp = new THREE.Sprite(this.mats.flare); sp.scale.setScalar(1.6); sp.position.y = 0.25; sp.name = 'glare'; g.add(sp);
        return g;
      });
      it.obj.position.set(f.x, f.y, f.z);
      const flick = 0.85 + Math.sin(now / 37 + f.id) * 0.08 + Math.sin(now / 91) * 0.07;
      it.obj.getObjectByName('glare').scale.setScalar(1.3 + flick * 0.6);
      const l = this.flareLights[i];
      if (l) { l.position.set(f.x, f.y + 1.2, f.z); l.intensity = 2.4 * flick * Math.min(1, f.leftMs / 2500); }
    });
    for (let i = (state.flares ?? []).length; i < this.flareLights.length; i++) this.flareLights[i].intensity = 0;
    for (const [id, it] of this.items) if (!live.has(id)) { this.scene.remove(it.obj); this.items.delete(id); }
  }
}
