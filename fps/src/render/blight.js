// The blighted and the squad's sentry guns, drawn in code. The blighted are
// colonists in torn work clothes with grey-green skin and glowing spore growths
// (the light comes from the growths, so they read in the dark too): shamblers
// stagger, runners lean forward and run, bloaters are swollen and glow brighter
// before they burst. They lurch when they strike, fall when they die and fade
// away. Presentation only.

const SKINS = ['#8b9a7a', '#7d8a6c', '#9aa486', '#6f7d63'], CLOTH = ['#5a5046', '#4a5560', '#6b5a3e', '#3e4a3a'], SPORE = '#b8ff6a';

function limb(mat, w, h, d, ox, oy) {
  const pivot = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = -h / 2;
  pivot.add(m);
  pivot.position.set(ox, oy, 0);
  return pivot;
}

/** One blighted body. kind: shambler, runner or bloater; tone picks the clothes. */
function body(kind, tone) {
  const g = new THREE.Group(), fig = new THREE.Group();
  g.add(fig);
  const skin = new THREE.MeshLambertMaterial({ color: SKINS[tone % SKINS.length] });
  const dark = new THREE.MeshLambertMaterial({ color: '#1b1d18' });
  const cloth = new THREE.MeshLambertMaterial({ color: CLOTH[tone % CLOTH.length] });
  const spore = new THREE.MeshBasicMaterial({ color: SPORE });
  const fat = kind === 'bloater', thin = kind === 'runner';
  const tw = fat ? 0.7 : thin ? 0.34 : 0.42, th = fat ? 0.75 : 0.62, td = fat ? 0.6 : 0.24;
  const hip = 0.92;
  const torso = new THREE.Mesh(fat ? new THREE.SphereGeometry(0.42, 12, 10) : new THREE.BoxGeometry(tw, th, td), fat ? skin : cloth);
  torso.position.y = hip + th / 2;
  if (fat) torso.scale.set(1, 1.05, 0.9);
  fig.add(torso);
  if (!fat) {
    // Torn shirt: a strip of skin showing at the waist.
    const gap = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.9, 0.08, td * 1.02), skin);
    gap.position.y = hip + 0.06; fig.add(gap);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skin);
  head.position.set(0, hip + th + 0.17, thin ? -0.08 : -0.03);
  head.rotation.z = (tone % 3 - 1) * 0.18;
  fig.add(head);
  // A hanging jaw and dark sockets.
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.02), dark);
  mouth.position.set(0, -0.08, -0.141); head.add(mouth);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), skin);
  jaw.position.set(0, -0.17, -0.02); jaw.rotation.x = 0.25; head.add(jaw);
  for (const sx of [-0.065, 0.065]) {
    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.01), dark);
    sock.position.set(sx, 0.025, -0.141); head.add(sock);
  }
  // Hunched shoulders.
  if (!fat) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.12, 0.12, td * 0.9), cloth);
    sh.position.y = hip + th - 0.02; sh.rotation.x = 0.2; fig.add(sh);
  }
  // Eyes and spore growths glow.
  for (const sx of [-0.055, 0.055]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.01), spore);
    e.position.set(sx, 0.025, -0.147); head.add(e);
  }
  const growths = [];
  const lumps = fat ? 7 : 3;
  for (let i = 0; i < lumps; i++) {
    const a = i * 2.4 + tone, r = fat ? 0.42 : 0.16;
    const lump = new THREE.Mesh(new THREE.SphereGeometry(fat ? 0.09 : 0.05, 6, 5), spore);
    lump.position.set(Math.cos(a) * r * (fat ? 1 : tw * 2.4), hip + th * (0.3 + 0.6 * ((i * 0.37) % 1)), Math.sin(a) * (fat ? r : td / 2 + 0.01));
    fig.add(lump); growths.push(lump);
  }
  const legs = [limb(cloth, 0.15, hip, 0.16, -0.11, hip), limb(cloth, 0.15, hip, 0.16, 0.11, hip)];
  const armLen = thin ? 0.72 : 0.64;
  const arms = [limb(skin, 0.11, armLen, 0.11, -(tw / 2 + 0.07), hip + th - 0.05), limb(skin, 0.11, armLen, 0.11, tw / 2 + 0.07, hip + th - 0.05)];
  for (const l of [...legs, ...arms]) fig.add(l);
  // Hands, a shade darker.
  for (const a of arms) { const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), dark); hnd.position.y = -armLen - 0.04; a.add(hnd); }
  if (fat) g.scale.setScalar(1.15);
  const mats = [skin, cloth, spore];
  return { group: g, fig, legs, arms, head, growths, mats, spore };
}

/** A sentry gun: a tripod with a boxy gun that turns on its own. */
function sentry() {
  const g = new THREE.Group();
  const metal = new THREE.MeshLambertMaterial({ color: '#4c5157' }), dark = new THREE.MeshLambertMaterial({ color: '#25282c' });
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6), metal);
    const a = i * Math.PI * 2 / 3;
    leg.position.set(Math.cos(a) * 0.22, 0.48, Math.sin(a) * 0.22);
    leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    g.add(leg);
  }
  const head = new THREE.Group();
  head.position.y = 1.0;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.42), dark);
  head.add(box);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), metal);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.42);
  head.add(barrel);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: '#4fd0ff' }));
  lamp.position.set(0, 0.12, -0.1); head.add(lamp);
  g.add(head);
  return { group: g, head };
}

export class BlightView {
  constructor(scene) {
    this.scene = scene;
    this.views = new Map();
    this.sentries = new Map();
    this.hot = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  }

  update(state, rules, alpha, nowMs) {
    const live = new Set();
    for (const s of state.soldiers) {
      const cls = rules.classes.classes[s.classId];
      if (!cls?.zombie) continue;
      const deadFor = s.alive ? 0 : state.timeMs - s.deathMs;
      if (!s.alive && (deadFor > 4000 || s.burst)) continue;
      live.add(s.id);
      let v = this.views.get(s.id);
      if (!v || v.kind !== s.classId || v.life !== s.deaths) {
        if (v) this.scene.remove(v.group);
        v = { ...body(s.classId, s.id), kind: s.classId, life: s.deaths };
        this.scene.add(v.group);
        this.views.set(s.id, v);
      }
      const x = s.px + (s.x - s.px) * alpha, z = s.pz + (s.z - s.pz) * alpha, y = s.py + (s.y - s.py) * alpha;
      v.group.position.set(x, y, z);
      v.group.rotation.y = s.yaw;
      const t = nowMs / 1000 + s.id;
      const pace = s.classId === 'runner' ? 11 : s.classId === 'bloater' ? 4 : 5.5;
      const swing = Math.min(1, s.moving / 2) * (s.classId === 'runner' ? 0.9 : 0.5);
      v.legs[0].rotation.x = Math.sin(t * pace) * swing; v.legs[1].rotation.x = -Math.sin(t * pace) * swing;
      // Arms reach forward; a strike swings them down.
      const strike = state.timeMs - (s.lastShotMs ?? -1e9) < 300 ? Math.sin((state.timeMs - s.lastShotMs) / 300 * Math.PI) : 0;
      for (const [i, a] of v.arms.entries()) a.rotation.x = -1.3 + Math.sin(t * pace + i * 2) * 0.15 + strike * 1.1;
      v.fig.rotation.x = s.classId === 'runner' ? -0.35 : -0.12 + Math.sin(t * 2) * 0.05;
      v.fig.rotation.z = s.classId === 'shambler' ? Math.sin(t * pace * 0.5) * 0.12 : 0;
      // Bloaters pulse brighter as they get closer to bursting (lower health).
      const hurt = s.alive && s.maxHp ? 1 - s.hp / s.maxHp : 0;
      v.spore.color.setRGB(0.72 + hurt * 0.28, 1, 0.42 + Math.sin(t * 6) * 0.1 * (s.classId === 'bloater' ? 1 + hurt * 2 : 0.3));
      // Dead: fall backwards, then sink and go.
      if (!s.alive) {
        const f = Math.min(1, deadFor / 500);
        v.fig.rotation.x = f * 1.45;
        v.group.position.y = y - Math.max(0, deadFor - 2500) / 1500 * 0.5;
      }
    }
    for (const [id, v] of this.views) if (!live.has(id)) { this.scene.remove(v.group); this.views.delete(id); }
    // Sentry guns.
    const sl = new Set();
    for (const g of state.sentries ?? []) {
      sl.add(g.id);
      let v = this.sentries.get(g.id);
      if (!v) { v = sentry(); v.group.position.set(g.x, g.y, g.z); this.scene.add(v.group); this.sentries.set(g.id, v); }
      v.head.rotation.y += (Math.atan2(Math.sin(g.yaw - v.head.rotation.y), Math.cos(g.yaw - v.head.rotation.y))) * 0.3;
    }
    for (const [id, v] of this.sentries) if (!sl.has(id)) { this.scene.remove(v.group); this.sentries.delete(id); }
  }

  /** Bodies white hot for a thermal sight (or back); returns the groups to draw in the heat pass. */
  thermal(on) {
    const out = [];
    for (const v of this.views.values()) {
      v.group.traverse((o) => {
        if (!o.isMesh) return;
        if (on) { o.userData.mat ??= o.material; o.material = this.hot; } else if (o.userData.mat) o.material = o.userData.mat;
      });
      out.push(v.group);
    }
    return out;
  }
}
