// Keyboard + mouse + touch controls. Simple for little kids: joystick, big buttons, drag to look.
class Actions extends Set { constructor() { super(); this.optionIndex = 0; } }

export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.look = { x: 0, y: 0 }; this.acts = new Actions(); this.joy = { x: 0, z: 0, active: false }; this.runHold = false; this.cfg = { joySens: 1 }; this.enabled = false;
    window.addEventListener('keydown', (e) => this.onKey(e, true)); window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
    // drag to look (mouse and touch on the right side of the screen)
    this.drag = null; this.glide = { x: 0, y: 0 }; this.sprintLock = false; this.rot = 0; this.vel = { x: 0, y: 0 }; this.lastMove = 0; this.breathBtn = false;
    canvas.addEventListener('pointerdown', (e) => { if (!this.enabled) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];                       // every tiny mouse step, so turning is smooth even on a slow screen
      for (const c of (evs.length ? evs : [e])) { this.look.x += c.clientX - this.drag.x; this.look.y += c.clientY - this.drag.y; this.drag.x = c.clientX; this.drag.y = c.clientY; }
      const now = performance.now(), dts = Math.max(0.008, (now - this.lastMove) / 1000); this.lastMove = now;
      const dx = e.movementX ?? 0, dy = e.movementY ?? 0; this.vel.x = this.vel.x * 0.6 + (dx / dts) * 0.4; this.vel.y = this.vel.y * 0.6 + (dy / dts) * 0.4;
    });
    const end = (e) => { if (this.drag && e.pointerId === this.drag.id) { this.drag = null; const fresh = performance.now() - this.lastMove < 90; const cap = (v) => Math.max(-1400, Math.min(1400, v)); this.glide = fresh ? { x: cap(this.vel.x), y: cap(this.vel.y) * 0.4 } : { x: 0, y: 0 }; } };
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
  holdingBreath() { return this.keys.has('v') || this.breathBtn; }
  sprint() { return this.keys.has('shift') || this.runHold || (this.sprintLock && this.joy.active); }
  consumeLook() { const l = this.look; this.look = { x: 0, y: 0 }; return l; }
  consumeActions() { const a = this.acts; this.acts = new Actions(); return a; }
  reset() { this.keys.clear(); this.acts = new Actions(); this.look = { x: 0, y: 0 }; this.joy.active = false; this.runHold = false; this.drag = null; document.getElementById('act-run')?.classList.remove('on'); }

  // Floating joystick: put your thumb anywhere in the bottom-left zone and the stick appears under it.
  bindJoystick() {
    const zone = document.getElementById('joy-zone'), base = document.getElementById('joystick'), knob = base.querySelector('.knob'); let id = null, cx = 0, cy = 0;
    const home = () => { this.sprintLock = false; base.classList.remove('sprint'); base.style.left = base.style.top = ''; base.classList.remove('active'); knob.style.transform = ''; };
    const set = (e) => {
      const R = base.offsetWidth * 0.36; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1e-6; const k = Math.min(1, d / R);
      const ux = dx / d, uy = dy / d; knob.style.transform = `translate(${ux * Math.min(d, R)}px,${uy * Math.min(d, R)}px)`;
      const dead = 0.1; let m = k < dead ? 0 : (k - dead) / (1 - dead); m = Math.min(1, m * this.cfg.joySens);
      this.joy = { x: ux * m, z: -uy * m, active: m > 0 };
      // PUBG style: push the stick all the way out and it LOCKS into sprint (chevrons light up); pull back to walk
      const was = this.sprintLock; if (k >= 0.97) this.sprintLock = true; else if (k < 0.6) this.sprintLock = false;
      if (this.sprintLock !== was) { base.classList.toggle('sprint', this.sprintLock); if (this.sprintLock) navigator.vibrate?.(12); }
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
        if (a === 'more') { const box = document.getElementById('actions'); const open = box.classList.toggle('open'); b.classList.toggle('on', open); clearTimeout(this.moreT); if (open) this.moreT = setTimeout(() => { box.classList.remove('open'); b.classList.remove('on'); }, 9000); return; }
        if (a === 'rotl' || a === 'rotr') { this.rot = a === 'rotl' ? -1 : 1; b.classList.add('on'); return; }
        if (a === 'breath') { this.breathBtn = true; b.classList.add('on'); return; }
        if (a === 'runtoggle') { this.runHold = true; b.classList.add('on'); return; }          // HOLD to sprint, release to walk
        if (a === 'crouch') { this.acts.add('crouch'); b.classList.toggle('on'); return; }
        this.fire(a);
      });
      const rel = () => { if (b.dataset.act === 'rotl' || b.dataset.act === 'rotr') { this.rot = 0; b.classList.remove('on'); } if (b.dataset.act === 'breath') { this.breathBtn = false; b.classList.remove('on'); } if (b.dataset.act === 'runtoggle') { this.runHold = false; b.classList.remove('on'); } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
    });
  }
}
