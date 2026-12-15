// Touch controls for phones and tablets: a move stick on the left, drag anywhere
// on the right to look, and buttons for fire, aim, jump, crouch, reload, swap,
// ability, gadget, use and zoom. They feed the same Input object the keyboard does,
// so the rules see the same commands. Shown only on touch screens.

const BUTTONS = [
  ['fire', 'touch.fire'], ['ads', 'touch.aim'], ['jump', 'touch.jump'], ['crouch', 'touch.crouch'],
  ['reload', 'touch.reload'], ['swap', 'touch.swap'], ['ability', 'touch.ability'], ['gadget', 'touch.gadget'], ['use', 'touch.use'], ['zoom', 'touch.zoom'], ['breath', 'touch.breath'], ['shop', 'touch.shop'],
];

export class TouchControls {
  constructor(root, input, t) {
    this.input = input;
    this.root = root;
    this.stick = { id: null, x0: 0, y0: 0 };
    this.look = { id: null, x: 0, y: 0 };
    root.innerHTML = `<div class="tc-stick" id="tc-stick"><i></i></div><div class="tc-look" id="tc-look"></div><div class="tc-buttons">${BUTTONS.map(([id, key]) => `<button class="tc-btn tc-${id}" data-b="${id}">${t(key)}</button>`).join('')}</div>`;
    const stick = root.querySelector('#tc-stick'), knob = stick.querySelector('i');
    const opt = { passive: false };
    stick.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const p = e.changedTouches[0];
      this.stick = { id: p.identifier, x0: p.clientX, y0: p.clientY };
    }, opt);
    stick.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const p of e.changedTouches) {
        if (p.identifier !== this.stick.id) continue;
        const dx = p.clientX - this.stick.x0, dy = p.clientY - this.stick.y0, r = 50;
        const len = Math.hypot(dx, dy), k = len > r ? r / len : 1;
        knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        input.touchMove = { mx: dx * k / r, mz: -dy * k / r };
        // Push the stick right to the top to sprint.
        input.touchSprint = -dy > r * 0.95;
      }
    }, opt);
    const endStick = (e) => {
      for (const p of e.changedTouches) if (p.identifier === this.stick.id) { this.stick.id = null; knob.style.transform = ''; input.touchMove = null; input.touchSprint = false; }
    };
    stick.addEventListener('touchend', endStick);
    stick.addEventListener('touchcancel', endStick);
    const look = root.querySelector('#tc-look');
    look.addEventListener('touchstart', (e) => { e.preventDefault(); const p = e.changedTouches[0]; this.look = { id: p.identifier, x: p.clientX, y: p.clientY }; }, opt);
    look.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const p of e.changedTouches) {
        if (p.identifier !== this.look.id) continue;
        const k = 0.006 * input.sens / input.zoom;
        input.yaw -= (p.clientX - this.look.x) * k;
        input.pitch = Math.max(-1.45, Math.min(1.45, input.pitch - (p.clientY - this.look.y) * k));
        this.look.x = p.clientX; this.look.y = p.clientY;
      }
    }, opt);
    look.addEventListener('touchend', () => { this.look.id = null; });
    for (const b of root.querySelectorAll('.tc-btn')) {
      const id = b.dataset.b;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.press(id, true); b.classList.add('on'); }, opt);
      const up = (e) => { e.preventDefault(); this.press(id, false); b.classList.remove('on'); };
      b.addEventListener('touchend', up, opt);
      b.addEventListener('touchcancel', up, opt);
    }
  }

  press(id, down) {
    const i = this.input;
    if (id === 'fire') i.fire = down;
    if (id === 'use') { if (down) i.keys.add('KeyF'); else i.keys.delete('KeyF'); }
    if (!down) return;
    if (id === 'ads') i.adsToggle = !i.adsToggle;
    if (id === 'jump') { if (i.stance !== 'stand') i.stance = 'stand'; else i.jump = true; }
    if (id === 'crouch') i.stance = i.stance === 'crouch' ? 'stand' : 'crouch';
    if (id === 'reload') i.reload = true;
    if (id === 'swap') i.slot = 1 - i.slot;
    if (id === 'ability') i.ability = true;
    if (id === 'gadget') i.gadget = true;
    if (id === 'zoom') i.zoomPress = true;
    if (id === 'breath') i.touchBreath = !i.touchBreath;
    if (id === 'shop') i.shopPress = true;
  }

  show(on) { this.root.hidden = !on; }
}

/** Is this a touch screen (no fine pointer such as a mouse or touchpad)? */
export function isTouchScreen() {
  return matchMedia('(pointer: coarse)').matches && 'ontouchstart' in globalThis;
}
