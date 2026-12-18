// Environmental NPCs: watchmen, security, residents, car owners, mothers, maintenance.
// They are NOT Finders. They have their own state machines (idle / patrol / investigate / detect / scold / return),
// imperfect senses (vision cone + hearing radius) and can never catch a Hider for the Finder team.
import * as THREE from 'three';
import { npcFromKind, animate } from './characters.js';
import { NPCS, MOTHER_REPLIES, EVENTS, ERRANDS } from '../../../shared/dialogue.js';
import { zoneAt, STILT_Y, ROOF_Y } from '../../../shared/map.js';
import { audio } from './audio.js';

function makeIcon(text, color = '#ff3b30') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = color; g.stroke();
  g.fillStyle = color; g.font = '800 84px "Fredoka Variable", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(0.9, 0.9, 1); s.renderOrder = 9; return s;
}
const pick = (a) => a[(Math.random() * a.length) | 0];

export class NpcManager {
  constructor(game) { this.g = game; this.list = []; this.t = 0; }
  reset() { this.list.forEach((n) => { this.g.scene.remove(n.root); delete this[n.kind]; }); this.list = []; this.t = 0; this.byKind = null; }

  make(kind, x, z, opts = {}) {
    const def = NPCS[kind]; const av = npcFromKind(kind); const root = new THREE.Group(); root.add(av.root);
    const n = { id: kind, kind, def, avatar: av, root, pos: new THREE.Vector3(x, opts.y ?? 0, z), yaw: opts.yaw ?? 0, state: 'idle', timer: Math.random() * 2, path: [], pi: 0, susp: {}, speed: 0, pose: 'stand', target: null, fixedY: opts.y != null, home: { x, z }, vision: def.vision || 0, hearing: def.hearing || 0, cooldown: 0, route: opts.route || null, routeIdx: 0, active: opts.active !== false, speech: 0, ...opts.extra };
    n.icon = makeIcon('!'); n.icon.position.y = av.height + 0.9; n.icon.visible = false; root.add(n.icon);
    root.visible = n.active; this.g.scene.add(root); this.list.push(n); return n;
  }
  // Warehouse / School: the grown-ups come straight from the map data
  spawnGeneric() {
    const M = this.g.map;
    for (const d of M.npcs) {
      const n = this.make(d.kind, d.x, d.z, { route: d.route }); n.pspeed = d.speed || 2.1; n.nosy = false; n.homeState = 'idle'; this[d.kind] = n;
      n.routeIdx = 0; this.startPatrol(n); n.timer = Math.random() * 3;
    }
  }
  spawn() {
    if (this.g.map.id !== 'society') return this.spawnGeneric();
    const g = this.g, M = g.map; const A = M.blocks[0], B = M.blocks[1], C = M.blocks[2];
    this.raju = this.make('raju', 0, 36, { route: M.routes.raju });
    this.shyam = this.make('shyam', 8, 40, { route: M.routes.shyam, yaw: Math.PI });
    this.mohan = this.make('mohan', 4.5, -32.4, { yaw: 0, extra: { post: 'C' } }); this.mohan.state = 'work';
    this.das = this.make('das', 25, 12.5); this.das.state = 'water'; this.das.yaw = 0.6;
    this.gupta = this.make('gupta', 0, 0, { active: false });
    const mk = (kind, b) => { const bl = b.balcony; return this.make(kind, bl.x, b.z1 + 1.1, { y: bl.y + 0.0, yaw: 0, extra: { block: b.id } }); };
    this.sharma = mk('sharma', A); this.iyer = mk('iyer', B);
    [this.sharma, this.iyer].forEach((m) => { m.state = 'balcony'; m.mother = true; m.vision = 0; });
    // start patrolling
    [this.sharma, this.iyer, this.gupta].forEach((m) => { m.nosy = true; });
    this.das.homeState = 'water'; this.mohan.homeState = 'work'; this.das.nosy = true; this.mohan.nosy = true;
    this.startPatrol(this.raju); this.shyam.state = 'idle'; this.shyam.timer = 3;
  }

  // ------------------------------------------------------------------ ONLINE: the server runs the grown-ups, we only draw them
  spawnVisual() {
    this.reset(); const M = this.g.map;
    for (const k of M.npcKinds) { const n = this.make(k, 0, 0, { active: false }); n.net = { tx: 0, ty: 0, tz: 0, tyaw: 0, first: true, speed: 0, pose: 'stand', ic: 0 }; }
    this.byKind = Object.fromEntries(this.list.map((n) => [n.kind, n]));
  }
  onSnap(arr) {
    for (const s of arr) { const n = this.byKind?.[s.k]; if (!n) continue; const t = n.net; n.active = !!s.a; t.tx = s.x; t.ty = s.y; t.tz = s.z; t.tyaw = s.r; t.speed = s.s; t.pose = s.po; t.ic = s.ic; if (t.first) { n.pos.set(s.x, s.y, s.z); n.yaw = s.r; t.first = false; } }
  }
  updateOnline(dt) {
    this.t += dt; const k = Math.min(1, dt * 10);
    for (const n of this.list) {
      const t = n.net; n.root.visible = n.active; if (!n.active) continue;
      n.pos.x += (t.tx - n.pos.x) * k; n.pos.y += (t.ty - n.pos.y) * k; n.pos.z += (t.tz - n.pos.z) * k; let d = t.tyaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 10);
      n.root.position.copy(n.pos); n.root.rotation.y = n.yaw; animate(n.avatar, dt, { speed: t.speed, pose: t.pose, t: this.t });
      n.icon.visible = !!t.ic; if (t.ic) n.icon.position.y = n.avatar.height + 0.9 + Math.sin(this.t * 10) * 0.08;
    }
  }
  // speech bubble / voice for a line the server decided
  netSay(kind, text, pos) {
    const g = this.g, me = g.me, def = NPCS[kind]; if (!def) return; const d = me ? Math.hypot(me.pos.x - pos.x, me.pos.z - pos.z) : 99;
    if (d < 32) { audio.babble(pos, def.pitch ? def.pitch + 0.3 : 1); audio.speak(text, def, d); g.hud.subtitle(def.name, text, def.color); }
  }

  // ------------------------------------------------------------------ helpers
  plan(n, x, z, roofId = null) { n.path = this.g.bots.route(n, x, z, roofId); n.pi = 0; n.stuck = 0; n.lastPos = n.pos.clone(); n.sT = 0; }
  walk(n, dt, speed) {
    if (n.pi >= n.path.length) return true; const p = n.path[n.pi]; const dx = p[0] - n.pos.x, dz = p[1] - n.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.7) { n.pi++; return n.pi >= n.path.length; }
    const ox = n.pos.x, oz = n.pos.z; n.pos.x += (dx / d) * speed * dt; n.pos.z += (dz / d) * speed * dt; this.g.physics.resolve(n.pos, 0.5);
    n.speed = Math.hypot(n.pos.x - ox, n.pos.z - oz) / dt; let da = Math.atan2(dx, dz) - n.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); n.yaw += da * Math.min(1, dt * 8);
    n.sT += dt; if (n.sT > 1.5) { n.sT = 0; if (n.pos.distanceTo(n.lastPos) < 0.3) n.pi++; n.lastPos.copy(n.pos); }
    return false;
  }
  face(n, x, z, dt) { let da = Math.atan2(x - n.pos.x, z - n.pos.z) - n.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); n.yaw += da * Math.min(1, dt * 9); }
  startPatrol(n) {
    n.state = 'patrol'; n.target = null; if (!n.route || !n.route.length) { n.state = 'idle'; return; }
    const r = n.route[n.routeIdx % n.route.length]; n.routeIdx++; this.plan(n, r[0], r[1]);
  }
  say(n, line, kind = 'speak') {
    const g = this.g, me = g.me; const d = me ? Math.hypot(me.pos.x - n.pos.x, me.pos.z - n.pos.z) : 99;
    n.speech = 2.5; if (d < 32) { audio.babble({ x: n.pos.x, y: n.pos.y + 1.6, z: n.pos.z }, n.def.pitch ? n.def.pitch + 0.3 : 1); audio.speak(line, n.def, d); g.hud.subtitle(n.def.name, line, n.def.color); }
  }

  // ------------------------------------------------------------------ detection of kids
  senseKids(n, dt) {
    const g = this.g; if (!n.vision || n.cooldown > 0) return;
    const night = g.settings.time === 'night', W = g.weather;
    for (const k of g.entities) {
      if (k.lift) continue; const dx = k.pos.x - n.pos.x, dz = k.pos.z - n.pos.z, d = Math.hypot(dx, dz); const dy = Math.abs(k.pos.y - n.pos.y);
      let gain = 0; if (dy < 2.8 && d < 26) {
        const zn = zoneAt(g.map, k.pos.x, k.pos.z, k.pos.y); const mult = zn ? zn.mult : 1;
        const visR = n.vision * (k.hidden ? 0.3 : 1) * (k.mode === 'sneak' ? 0.75 : 1) * (night ? 0.8 : 1) * W.sightMul;
        const fx = Math.sin(n.yaw), fz = Math.cos(n.yaw); const dot = (dx * fx + dz * fz) / (d || 1);
        if (d < visR && dot > 0.34 && !g.physics.sightBlocked(n.pos.x, n.pos.z, k.pos.x, k.pos.z, Math.min(n.pos.y, k.pos.y) + (k.hidden ? 0.7 : 1.2))) gain += (1.2 - d / visR) * 1.5 * mult;
        const hear = Math.min(k.noiseR * (zn ? 1.15 : 1), n.hearing * W.hearMul);
        if (k.noiseR > 0 && d < hear) { gain += 0.3 * mult; if (n.state === 'patrol' || n.state === 'idle' || n.state === 'work' || n.state === 'water') { if (n.state !== 'investigate' && Math.random() < dt * 1.4 && !n.nosy) { n.state = 'investigate'; n.invPos = { x: k.pos.x + (Math.random() - 0.5) * 4, z: k.pos.z + (Math.random() - 0.5) * 4 }; n.timer = 4; if (n.kind === 'raju' || n.kind === 'shyam') { this.plan(n, n.invPos.x, n.invPos.z, k.pos.y > 3 ? null : null); if (Math.random() < 0.5) this.say(n, pick(n.def.investigate)); } } }
        }
      }
      const prev = n.susp[k.id] || 0; const cur = Math.max(0, Math.min(1.3, prev + (gain > 0 ? gain * dt : -0.35 * dt))); n.susp[k.id] = cur;
      if (cur >= 1 && k.npcImmune <= 0 && k.stun <= 0 && (n.state === 'patrol' || n.state === 'idle' || n.state === 'investigate' || n.state === 'return' || n.state === 'work' || n.state === 'water' || n.state === 'carwait')) { this.spot(n, k); return; }
    }
  }
  spot(n, k) {
    const g = this.g; k.npcImmune = Math.max(k.npcImmune, 6); n.state = 'detect'; n.target = k; n.timer = 0.75; n.susp[k.id] = 0; n.icon.visible = true; n.speed = 0;
    if (k.human) { audio.sfx('warn'); const who = n.def.role === 'Watchman' ? 'WATCHMAN' : n.def.role === 'Security Guard' ? 'GUARD' : n.def.role === 'Car Owner' ? 'CAR OWNER' : n.def.role === 'Maintenance' ? 'MAINTENANCE' : n.def.role.toUpperCase(); g.hud.toast(`💂 ${who} SPOTTED YOU!`, 'danger'); g.hud.shake(); }
  }
  scoldLine(n, k) {
    const zn = zoneAt(this.g.map, k.pos.x, k.pos.z, k.pos.y); const d = n.def;
    if (zn?.type === 'terrace' && d.terrace) return pick(d.terrace);
    if (zn?.type === 'lift' && d.lift) return pick(d.lift);
    if (zn?.type === 'parking' && d.basement && Math.random() < 0.5) return pick(d.basement);
    if (zn && !['terrace', 'lift', 'parking'].includes(zn.type) && d[zn.type] && Math.random() < 0.6) return pick(d[zn.type]);
    return pick(d.spot || d.call);
  }
  scoldEffect(n, k) {
    const g = this.g; if (k.hidden) g.forceOut(k);
    k.stun = n.def.stun || (n.kind === 'shyam' ? 1.1 : 1.6); k.npcImmune = 9; k.stats.scolded++; k.moveIntent = null;
    g.emitNoise(k.pos, 15, 'scold', n);
    if (k.human) g.hud.toast('😅 Oops! Leave this area or find another hiding spot!', 'warn');
    else k.bot.state = 'idle';
    n.cooldown = 2.5;
  }

  // ------------------------------------------------------------------ per-frame
  update(dt) {
    this.t += dt; const g = this.g;
    for (const n of this.list) {
      if (!n.active) { n.root.visible = false; continue; }
      n.root.visible = true; if (n.cooldown > 0) n.cooldown -= dt; if (n.speech > 0) n.speech -= dt; n.timer -= dt;
      n.pose = 'stand'; n.speed = 0;
      this.fsm(n, dt);
      if (!n.fixedY) { const gy = g.physics.groundY(n.pos.x, n.pos.z, n.pos.y); n.pos.y += (gy - n.pos.y) * Math.min(1, dt * 12); }
      n.root.position.copy(n.pos); n.root.rotation.y = n.yaw;
      if (n.speech > 0 && n.pose === 'stand') n.pose = 'scold';
      animate(n.avatar, dt, { speed: n.speed, pose: n.pose, t: this.t });
      if (n.state !== 'detect' && n.state !== 'scold') n.icon.visible = false; else n.icon.position.y = n.avatar.height + 0.9 + Math.sin(this.t * 10) * 0.08;
      if (n.vision && !n.mother) this.senseKids(n, dt);
      if (n.kind === 'das') this.dasExtras(n, dt); if (n.kind === 'mohan') this.mohanWarn(n, dt);
    }
    this.motherSearch(dt);
  }

  fsm(n, dt) {
    const g = this.g;
    switch (n.state) {
      case 'balcony': n.pose = Math.random() < 0.002 ? 'wave' : 'stand'; n.yaw = 0; break;
      case 'water': n.pose = 'water'; break;
      case 'work': n.pose = n.timer < 0 ? 'stand' : 'water'; if (n.timer < -2) { n.timer = 2 + Math.random() * 3; if (n.kind === 'mohan') audio.sfx('tap', { x: n.pos.x, y: 1, z: n.pos.z }); } break;
      case 'idle':
        if (n.timer <= 0) { if (n.route) this.startPatrol(n); else n.timer = 3; } break;
      case 'patrol': if (this.walk(n, dt, n.pspeed || (n.kind === 'shyam' ? 1.7 : 2.1))) { n.state = 'idle'; n.timer = 1.5 + Math.random() * 2.5; if (n.kind === 'raju' && Math.random() < 0.3) audio.sfx('whistle', { x: n.pos.x, y: 2, z: n.pos.z }); } break;
      case 'walk': if (this.walk(n, dt, n.walkSpeed || 2.3)) { n.state = 'idle'; n.timer = 0.5; const cb = n.onArrive; n.onArrive = null; cb && cb(n); } break;
      case 'investigate':
        if (n.path.length && n.pi < n.path.length) { if (this.walk(n, dt, 2.6)) { n.timer = 2.2; } } else { n.pose = 'search'; if (n.timer <= 0) { n.state = 'return'; this.plan(n, n.home.x, n.home.z); n.state = n.route ? 'patrol' : 'return'; if (n.state === 'patrol') { n.routeIdx = Math.max(0, n.routeIdx - 1); this.startPatrol(n); } } }
        break;
      case 'detect': { const k = n.target; this.face(n, k.pos.x, k.pos.z, dt); n.pose = 'scold'; if (n.timer <= 0) { n.state = 'scold'; n.timer = 6; n.icon.visible = true; } break; }
      case 'scold': {
        const k = n.target; if (!k) { n.state = 'return'; break; }
        const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z); this.face(n, k.pos.x, k.pos.z, dt);
        if (!n.scolded) {
          if (d > 2.4 && n.timer > 0) { n.path = [[k.pos.x, k.pos.z]]; n.pi = 0; n.sT = 0; n.lastPos = n.pos.clone(); this.walk(n, dt, n.kind === 'raju' ? 3.6 : 3.2); }
          else { n.scolded = true; n.pose = 'scold'; this.say(n, this.scoldLine(n, k)); this.scoldEffect(n, k); n.timer = 2.2; }
        } else { n.pose = 'scold'; if (n.timer <= 0) { n.scolded = false; n.target = null; n.icon.visible = false; n.state = 'return'; } }
        break;
      }
      case 'return':
        if (!n.retPlanned) { n.retPlanned = true; this.plan(n, n.home.x, n.home.z, n.pos.y > 3 ? null : null); if (n.route) { n.state = 'patrol'; n.retPlanned = false; n.routeIdx = Math.max(0, n.routeIdx - 1); this.startPatrol(n); break; } }
        if (this.walk(n, dt, 2.0)) { n.retPlanned = false; n.state = n.homeState || 'idle'; n.timer = 2; }
        break;
      case 'carwait': this.carLogic(n, dt); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ special behaviours
  dasExtras(n, dt) {
    const g = this.g; n.dTimer = (n.dTimer || 0) - dt; if (n.dTimer > 0 || n.state === 'detect' || n.state === 'scold') return;
    for (const k of g.entities) {
      const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z); if (d > 12 || k.lift) continue;
      if (k.hidden && d < 4.5 && Math.random() < 0.5) { n.dTimer = 22; this.face(n, k.pos.x, k.pos.z, 1); this.say(n, 'Arre, who is hiding in my bushes?'); g.emitNoise(k.pos, 17, 'reveal', n); return; }
      if (!k.hidden && k.noiseR > 8 && d < 11) { n.dTimer = 14; this.say(n, pick(n.def.complain)); return; }
    }
  }
  mohanWarn(n, dt) {
    const g = this.g; if (n.state !== 'work' || n.cooldown > 0) return;
    for (const k of g.entities) {
      const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z); if (d < 5.2 && k.npcImmune <= 0 && !k.lift && k.pos.y < 2) {
        this.face(n, k.pos.x, k.pos.z, dt * 3); n.cooldown = 7; k.npcImmune = 6; n.pose = 'scold';
        this.say(n, pick(n.def.spot)); if (k.hidden) g.forceOut(k); k.stun = 0.7; k.stats.scolded++;
        if (k.human) { g.hud.toast('🛠️ MAINTENANCE: Stay away from the lift!', 'warn'); audio.sfx('warn'); } else k.bot.state = 'idle';
        return;
      }
    }
  }

  // ------------------------------------------------------------------ events (the director calls these)
  // A grown-up of the Warehouse / School walks somewhere, makes a sound, looks around, then goes back to the round.
  errand(type) {
    const g = this.g, E = EVENTS[type], R = ERRANDS[type], M = g.map; const who = R.npc === 'all' ? this.list : this.list.filter((n) => n.kind === R.npc);
    const free = who.filter((n) => n.state !== 'scold' && n.state !== 'detect'); if (!free.length) return false;
    free.forEach((n, i) => {
      let d = R.dest; if (d === 'patrol') d = pick(M.patrol); else if (d === 'noise') d = pick(M.noisePts);
      if (R.npc === 'all') d = [d[0] + (i - 1) * 2.5, d[1] + (i % 2) * 2.5];
      n.state = 'walk'; n.walkSpeed = R.speed; this.plan(n, d[0], d[1]);
      n.onArrive = (m) => { m.state = 'investigate'; m.timer = R.linger; m.path = []; m.pi = 0; m.pose = 'search'; if (m.def[R.say]) this.say(m, pick(m.def[R.say])); };
    });
    const n0 = free[0]; g.hud.eventBanner(E, R.chupi); audio.sfx(R.sfx, { x: n0.pos.x, y: 2, z: n0.pos.z }); g.chupi.say(R.chupi); return true;
  }
  trigger(type) {
    const g = this.g, E = EVENTS[type]; const hud = g.hud;
    if (type === 'rain' || type === 'wind' || type === 'power') return g.weatherEvent(type);
    if (g.map.id !== 'society') {
      if (ERRANDS[type] && ERRANDS[type].map === g.map.id) return this.errand(type);
      if (type === 'patrol') { const n = pick(this.list.filter((x) => x.state !== 'scold' && x.state !== 'detect')); if (!n) return false; const s = pick(g.map.patrol); n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, s[0], s[1]); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 4; m.path = []; m.pi = 0; this.say(m, pick(m.def.investigate)); }; hud.eventBanner(E); g.chupi.say(`${n.def.name} is checking around!`); audio.sfx('whistle', { x: n.pos.x, y: 2, z: n.pos.z }); return true; }
      if (type === 'distraction') { const p = pick(g.map.noisePts); const sound = pick(['object', 'tap', 'creak', 'rustle', 'clang']); audio.sfx(sound, { x: p[0], y: 1, z: p[1] }); g.emitNoise(new THREE.Vector3(p[0], 0, p[1]), 16, 'distract', null); hud.eventBanner(E, 'Something made a sound...'); return true; }
      return false;
    }
    switch (type) {
      case 'patrol': {
        const spots = [[-14, -2], [14, -2], [-24, -14], [24, -14]]; const s = pick(spots); const n = this.raju; if (n.state === 'scold' || n.state === 'detect') return false;
        n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, s[0], s[1]); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 4; m.path = []; m.pi = 0; this.say(m, pick(m.def.basement || m.def.investigate)); };
        hud.eventBanner(E); audio.sfx('whistle', { x: n.pos.x, y: 2, z: n.pos.z }); g.chupi.say('The watchman is checking the parking area!'); return true;
      }
      case 'terrace': {
        const n = this.raju; if (n.state === 'scold' || n.state === 'detect') return false; const b = pick(g.map.blocks); const L = b.link;
        n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, b.stairRoom.x, b.stairRoom.z - 2.5, b.id);
        n.onArrive = (m) => { m.state = 'investigate'; m.timer = 5; m.path = []; m.pi = 0; this.say(m, pick(m.def.terrace)); const bb = b; setTimeout(() => { if (m.state === 'investigate') { m.state = 'return'; } }, 5200); };
        hud.eventBanner(E); g.chupi.say(`The watchman is checking the ${b.name} terrace!`); return true;
      }
      case 'evening': {
        [this.raju, this.shyam].forEach((n, i) => { if (n.state === 'scold' || n.state === 'detect') return; n.state = 'walk'; n.walkSpeed = 2.6; this.plan(n, -4 + i * 8, 6 - i * 4); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 6; m.path = []; m.pi = 0; this.say(m, pick(m.def.idle)); }; });
        hud.eventBanner(E); audio.sfx('whistle'); return true;
      }
      case 'carowner': return this.carOwnerEvent();
      case 'mother': return this.motherCall();
      case 'dog': {
        const pts = [[26, 22], [-16, 0], [16, -2], [-30, 30]]; const p = pick(pts); audio.sfx('dog', { x: p[0], y: 1, z: p[1] }); hud.eventBanner(E);
        g.emitNoise(new THREE.Vector3(p[0], 0, p[1]), 14, 'dog', null);
        g.entities.forEach((k) => { if (Math.hypot(k.pos.x - p[0], k.pos.z - p[1]) < 9 && !k.hidden && k.human) hud.toast('🐕 A dog barked at you! Shhh!', 'warn'); }); return true;
      }
      case 'complaint': { const n = this.das; this.say(n, pick(n.def.complain)); hud.eventBanner(E); audio.sfx('cricket'); return true; }
      case 'rain': {
        g.world.setRain(true); hud.eventBanner(E, 'Footsteps are harder to hear!'); audio.sfx('rain'); g.rainTimer = 40; g.chupi.say('Rain mode! Footsteps are harder to hear!'); return true;
      }
      case 'lift': {
        const B = g.map.lifts[1]; if (B.status !== 'ok') return false; B.status = 'stopped'; g.world.updateLiftVisual(B); hud.eventBanner(E, 'Block B lift stopped. Use the stairs!');
        const m = this.mohan; m.state = 'walk'; m.walkSpeed = 3.0; this.plan(m, B.x, g.map.blocks[1].z1 + 3.2); m.onArrive = (k) => { k.state = 'work'; k.timer = 1; k.home = { x: k.pos.x, z: k.pos.z }; this.say(k, 'The lift is not working! Don\'t go near it!'); };
        g.liftTimer = 28; return true;
      }
      case 'distraction': {
        const pts = [[-30, 6], [30, 4], [0, 28], [-20, -30], [22, -34], [0, 14]]; const p = pick(pts); const sound = pick(['object', 'tap', 'whistle', 'creak', 'rustle']);
        audio.sfx(sound, { x: p[0], y: 1, z: p[1] }); g.emitNoise(new THREE.Vector3(p[0], 0, p[1]), 16, 'distract', null); hud.eventBanner(E, 'Something made a sound...'); return true;
      }
      default: return false;
    }
  }

  carOwnerEvent() {
    const g = this.g, n = this.gupta; if (n.active) return false;
    const cars = g.map.spots.filter((s) => s.kind === 'car'); const hiddenAt = g.entities.filter((k) => k.hidden && k.hidden.spot.kind === 'car').map((k) => k.hidden.spot);
    const car = hiddenAt.length && Math.random() < 0.55 ? pick(hiddenAt) : pick(cars);
    const b = g.map.blocks.reduce((a, c) => (Math.hypot(c.cx - car.x, c.cz - car.z) < Math.hypot(a.cx - car.x, a.cz - car.z) ? c : a));
    n.active = true; n.root.visible = true; n.pos.set(b.liftObj.x, 0, b.z1 + 1.5); n.state = 'walk'; n.walkSpeed = 2.4; n.carSpot = car; n.checked = false; n.homeDoor = { x: b.liftObj.x, z: b.z1 + 1.8 };
    const sx = car.axis === 'x' ? car.x : car.x + (n.pos.x > car.x ? 1 : -1) * (car.hx + 1.0), sz = car.axis === 'x' ? car.z + (n.pos.z > car.z ? 1 : -1) * (car.hz + 1.0) : car.z;
    this.plan(n, sx, sz); n.onArrive = (m) => { m.state = 'carwait'; m.timer = 3.5; m.pose = 'phone'; audio.sfx('carlock', { x: m.pos.x, y: 1, z: m.pos.z }); m.checked = false; };
    n.susp = {}; this.g.hud.eventBanner(EVENTS.carowner); audio.sfx('door', { x: n.pos.x, y: 1, z: n.pos.z }); this.g.chupi.say('A car owner is coming to his car!'); return true;
  }
  carLogic(n, dt) {
    const g = this.g; n.pose = 'phone'; n.speed = 0; this.face(n, n.carSpot.x, n.carSpot.z, dt);
    if (!n.checked && n.timer < 2.2) {
      n.checked = true;
      const victim = g.entities.find((k) => k.hidden && k.hidden.spot === n.carSpot);
      if (victim && Math.random() < 0.8) { this.spot(n, victim); n.state = 'detect'; n.timer = 0.6; return; }
      else if (victim) { this.say(n, 'Hmm... did something move?'); }
    }
    if (n.timer <= 0) { n.state = 'walk'; n.walkSpeed = 2.6; this.plan(n, n.homeDoor.x, n.homeDoor.z); n.onArrive = (m) => { m.active = false; m.root.visible = false; m.state = 'idle'; audio.sfx('door', { x: m.pos.x, y: 1, z: m.pos.z }); }; }
  }

  motherCall() {
    const g = this.g; const m = Math.random() < 0.5 ? this.sharma : this.iyer; const kids = g.entities.filter((k) => !k.lift); const kid = Math.random() < 0.45 ? g.me : pick(kids);
    const line = pick(m.def.call); const text = `${kid.name.toUpperCase()}! ${line}`;
    m.pose = 'scold'; m.speech = 3; this.say(m, text);
    g.emitNoise(new THREE.Vector3(m.pos.x, 0, m.pos.z), 22, 'mother', m);
    if (kid === g.me) { g.hud.eventBanner(EVENTS.mother, 'Mummy is calling you!'); g.hud.motherDialog(m.def.name, text, MOTHER_REPLIES, (r) => this.motherReply(kid, r)); }
    else { g.hud.toast(`📣 ${m.def.name}: "${kid.name}, come home!"`, 'info'); }
    g.chupi.say('A mother is calling for her child!');
    // sometimes she comes downstairs to look for the child
    if (Math.random() < 0.4 && !m.searching) {
      const b = g.map.blocks.find((x) => x.id === m.block); m.searching = { kid, t: 16, wasAt: m.pos.clone() };
      m.fixedY = false; m.pos.set(b.liftObj.x, 0, b.z1 + 1.6); m.state = 'walk'; m.walkSpeed = 2.4; m.vision = 7; m.hearing = 8; m.mother = false;
      this.plan(m, (kid.pos.x + b.liftObj.x) / 2, Math.min(b.z1 + 12, (kid.pos.z + b.z1) / 2 + 3)); m.onArrive = (mm) => { mm.state = 'idle'; mm.timer = 4; };
    }
    return true;
  }
  motherSearch(dt) {
    if (!this.sharma) return;
    for (const m of [this.sharma, this.iyer]) {
      if (!m.searching) continue; m.searching.t -= dt; const kid = m.searching.kid;
      if (m.state === 'idle' && m.searching.t > 3) { const g = this.g; this.plan(m, kid.pos.x + (Math.random() - 0.5) * 8, kid.pos.z + 4); m.state = 'walk'; m.onArrive = (mm) => { mm.state = 'idle'; mm.timer = 2; }; }
      if (m.searching.t <= 0) {
        const b = this.g.map.blocks.find((x) => x.id === m.block); m.state = 'walk'; this.plan(m, b.liftObj.x, b.z1 + 1.6); m.searching = null;
        m.onArrive = (mm) => { mm.pos.set(b.balcony.x, b.balcony.y, b.z1 + 1.1); mm.fixedY = true; mm.state = 'balcony'; mm.vision = 0; mm.mother = true; };
      }
    }
  }
  motherReply(kid, r) {
    const g = this.g; g.hud.toast(r.result, 'info');
    if (r.label.startsWith('Coming')) { kid.slow = 2; } else if (r.label.startsWith('I am')) { if (kid.hidden) kid.hidden.t = Math.max(0, kid.hidden.t - 8); }
    audio.sfx('chime');
  }
}
