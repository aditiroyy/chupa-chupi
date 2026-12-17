// Keyboard + mouse + touch controls. Simple for little kids: joystick, big buttons, drag to look.
class Actions extends Set { constructor() { super(); this.optionIndex = 0; } }

export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.look = { x: 0, y: 0 }; this.acts = new Actions(); this.joy = { x: 0, z: 0, active: false }; this.runHold = false; this.cfg = { joySens: 1 }; this.enabled = false;
    window.addEventListener('keydown', (e) => this.onKey(e, true)); window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
    // drag to look (mouse and touch on the right side of the screen)
    this.drag = null;
    canvas.addEventListener('pointerdown', (e) => { if (!this.enabled) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!this.drag || e.pointerId !== this.drag.id) return; this.look.x += e.clientX - this.drag.x; this.look.y += e.clientY - this.drag.y; this.drag.x = e.clientX; this.drag.y = e.clientY; });
    const end = (e) => { if (this.drag && e.pointerId === this.drag.id) this.drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    this.bindJoystick(); this.bindButtons();
  }
  onKey(e, down) {
    if (!this.enabled && down) return; const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (down) { if (this.keys.has(k)) return; this.keys.add(k);
      const map = { ' ': 'jump', e: 'interact', enter: 'interact', c: 'crouch', f: 'tag', h: 'hint', t: 'tip', g: 'distract', b: 'boost', x: 'exit' };
      if (map[k]) this.acts.add(map[k]);
      if (k === 'q') this.acts.add(this.hintOrTip || 'hint');
      if (['1', '2', '3'].includes(k)) { this.acts.add('option'); this.acts.optionIndex = Number(k) - 1; }
    } else this.keys.delete(k);
  }
  fire(a, idx) { if (!this.enabled) return; this.acts.add(a); if (a === 'option') this.acts.optionIndex = idx; }
  move() {
    let x = 0, z = 0; const K = this.keys;
    if (K.has('w') || K.has('arrowup')) z += 1; if (K.has('s') || K.has('arrowdown')) z -= 1; if (K.has('d') || K.has('arrowright')) x += 1; if (K.has('a') || K.has('arrowleft')) x -= 1;
    if (x || z) { const l = Math.hypot(x, z); return { x: x / l, z: z / l }; }
    return this.joy.active ? { x: this.joy.x, z: this.joy.z } : { x: 0, z: 0 };
  }
  sprint() { return this.keys.has('shift') || this.runHold; }
  consumeLook() { const l = this.look; this.look = { x: 0, y: 0 }; return l; }
  consumeActions() { const a = this.acts; this.acts = new Actions(); return a; }
  reset() { this.keys.clear(); this.acts = new Actions(); this.look = { x: 0, y: 0 }; this.joy.active = false; this.runHold = false; this.drag = null; document.getElementById('act-run')?.classList.remove('on'); }

  // Floating joystick: put your thumb anywhere in the bottom-left zone and the stick appears under it.
  bindJoystick() {
    const zone = document.getElementById('joy-zone'), base = document.getElementById('joystick'), knob = base.querySelector('.knob'); let id = null, cx = 0, cy = 0;
    const home = () => { base.style.left = base.style.top = ''; base.classList.remove('active'); knob.style.transform = ''; };
    const set = (e) => {
      const R = base.offsetWidth * 0.36; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1e-6; const k = Math.min(1, d / R);
      const ux = dx / d, uy = dy / d; knob.style.transform = `translate(${ux * Math.min(d, R)}px,${uy * Math.min(d, R)}px)`;
      const dead = 0.1; let m = k < dead ? 0 : (k - dead) / (1 - dead); m = Math.min(1, m * this.cfg.joySens);
      this.joy = { x: ux * m, z: -uy * m, active: m > 0 };
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return; e.preventDefault(); id = e.pointerId; zone.setPointerCapture(id); const r = zone.getBoundingClientRect(), s = base.offsetWidth;
      cx = Math.max(r.left + s / 2, Math.min(r.right - s / 2, e.clientX)); cy = Math.max(r.top + s / 2, Math.min(r.bottom - s / 2, e.clientY));
      base.style.left = cx - s / 2 - r.left + 'px'; base.style.top = cy - s / 2 - r.top + 'px'; base.classList.add('active'); set(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; home(); this.joy = { x: 0, z: 0, active: false }; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    this.joyHome = home;
  }
  bindButtons() {
    document.querySelectorAll('#actions .act').forEach((b) => {
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); b.setPointerCapture(e.pointerId); const a = b.dataset.act;
        if (a === 'runtoggle') { this.runHold = true; b.classList.add('on'); return; }          // HOLD to sprint, release to walk
        if (a === 'crouch') { this.acts.add('crouch'); b.classList.toggle('on'); return; }
        this.fire(a);
      });
      const rel = () => { if (b.dataset.act === 'runtoggle') { this.runHold = false; b.classList.remove('on'); } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
    });
  }
}
