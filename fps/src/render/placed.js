// Things soldiers leave on the field: mines, ammo crates, rally beacons and
// sandbag walls built by engineers. Drawn from the match state each frame
// (and from build events for sandbags). Presentation only.

import { texture } from './textures.js';

export class Placed {
  constructor(scene, colours) {
    this.scene = scene;
    this.colours = colours;
    this.items = new Map();
    this.builds = new Map();
    this.mats = {
      mine: new THREE.MeshLambertMaterial({ color: '#3a3f36' }),
      crate: new THREE.MeshLambertMaterial({ map: texture('crate', { tone: '#6d7059' }) }),
      pole: new THREE.MeshLambertMaterial({ color: '#2e3135' }),
      bag: new THREE.MeshLambertMaterial({ map: texture('sandbag') }),
      lights: colours.map((c) => new THREE.MeshBasicMaterial({ color: c })),
      red: new THREE.MeshBasicMaterial({ color: '#ff3b2a' }),
    };
    this.geo = {
      mine: new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12),
      box: new THREE.BoxGeometry(0.8, 0.5, 0.55),
      pole: new THREE.CylinderGeometry(0.035, 0.05, 1.6, 6),
      light: new THREE.SphereGeometry(0.09, 10, 8),
      bag: new THREE.SphereGeometry(1, 8, 5),
    };
  }

  reset() {
    for (const o of this.items.values()) this.scene.remove(o.obj);
    for (const o of this.builds.values()) this.scene.remove(o);
    this.items.clear(); this.builds.clear();
  }

  /** Sandbags built (on) or cleared (off) on a tile. */
  build(e, map) {
    if (!e.on) { const m = this.builds.get(e.id); if (m) this.scene.remove(m); this.builds.delete(e.id); return; }
    const t = map.tile, g = new THREE.Group();
    const x = (e.c + 0.5) * t, z = (e.r + 0.5) * t;
    const alongX = Math.abs(Math.sin(e.yaw ?? 0)) < 0.7;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 5; i++) {
        const u = ((i + (row % 2 ? 0 : 0.5)) / 4.5 - 0.5) * t;
        if (Math.abs(u) > t / 2) continue;
        const m = new THREE.Mesh(this.geo.bag, this.mats.bag);
        m.position.set(x + (alongX ? u : 0), 0.12 + row * 0.24, z + (alongX ? 0 : u));
        m.scale.set(alongX ? 0.26 : 0.4, 0.14, alongX ? 0.4 : 0.26);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
    }
    this.scene.add(g);
    this.builds.set(e.id, g);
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
      it.obj.position.set(m.x, 0.04, m.z);
      it.obj.getObjectByName('light').visible = m.armMs <= 0 && (blink || m.fuseMs >= 0);
    }
    for (const c of state.crates) {
      const it = make(c.id, 'crate', () => { const b = new THREE.Mesh(this.geo.box, this.mats.crate); b.castShadow = true; return b; });
      it.obj.position.set(c.x, 0.25, c.z);
    }
    for (const b of state.beacons) {
      const it = make(b.id, 'beacon', () => {
        const g = new THREE.Group();
        const p = new THREE.Mesh(this.geo.pole, this.mats.pole); p.position.y = 0.8; g.add(p);
        const l = new THREE.Mesh(this.geo.light, this.mats.lights[b.team]); l.position.y = 1.65; l.name = 'light'; g.add(l);
        return g;
      });
      it.obj.position.set(b.x, 0, b.z);
      it.obj.getObjectByName('light').visible = blink || b.team !== myTeam;
    }
    for (const [id, it] of this.items) if (!live.has(id)) { this.scene.remove(it.obj); this.items.delete(id); }
  }
}
