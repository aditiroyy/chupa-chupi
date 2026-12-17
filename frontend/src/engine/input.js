// Keyboard + mouse + touch controls. Simple for little kids: joystick, big buttons, drag to look.
class Actions extends Set { constructor() { super(); this.optionIndex = 0; } }

export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.look = { x: 0, y: 0 }; this.acts = new Actions(); this.joy = { x: 0, z: 0, active: false }; this.runToggle = false; this.enabled = false;
    window.addEventListener('keydown', (e) => this.onKey(e, true)); window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
    // drag to look (mouse and touch on the right side of the screen)
    this.drag = null;
    canvas.addEventListener('pointerdown', (e) => { if (!this.enabled) return; if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.38) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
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
  sprint() { return this.keys.has('shift') || this.runToggle; }
  consumeLook() { const l = this.look; this.look = { x: 0, y: 0 }; return l; }
  consumeActions() { const a = this.acts; this.acts = new Actions(); return a; }
  reset() { this.keys.clear(); this.acts = new Actions(); this.look = { x: 0, y: 0 }; this.joy.active = false; this.runToggle = false; document.getElementById('act-run')?.classList.remove('on'); }

  bindJoystick() {
    const zone = document.getElementById('joystick'); const knob = zone.querySelector('.knob'); const R = 55; let id = null, cx = 0, cy = 0;
    const set = (e) => { let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; this.joy = { x: dx / R, z: -dy / R, active: true }; };
    zone.addEventListener('pointerdown', (e) => { id = e.pointerId; zone.setPointerCapture(id); const r = zone.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; set(e); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; this.joy = { x: 0, z: 0, active: false }; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  }
  bindButtons() {
    document.querySelectorAll('#actions .act').forEach((b) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); const a = b.dataset.act;
        if (a === 'runtoggle') { this.runToggle = !this.runToggle; b.classList.toggle('on', this.runToggle); return; }
        if (a === 'crouch') { this.acts.add('crouch'); b.classList.toggle('on'); return; }
        this.fire(a);
      });
    });
  }
}
