// Server-side grown-ups (watchmen, mothers, car owner, maintenance...) and the CHUPI "game director".
// A port of the solo-mode logic: every player in the room now sees the SAME NPCs doing the same things.
// NPCs are never Finders: they scold, force a Hider out of hiding, stun them briefly and make noise.
import { NPCS, MOTHER_REPLIES, COMMENTARY, ERRANDS, EVENTS, EXTRA_CLUES } from '../../shared/dialogue.js';
import { zoneAt } from '../../shared/map.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const NOISE = { sneak: 3, walk: 6.5, run: 11, sprint: 16 };
const ROLE_WORD = { Watchman: 'WATCHMAN', 'Security Guard': 'GUARD', 'Car Owner': 'CAR OWNER', Maintenance: 'MAINTENANCE' };
const HINT_CLUES = { ...EXTRA_CLUES, bush: ['rustle', 'rustle', 'step'], tree: ['rustle', 'whistle'], car: ['creak', 'creak', 'tap'], scooter: ['creak', 'object'], wall: ['behindwall', 'step'], pillar: ['behindwall', 'step'], play: ['tap', 'object', 'whistle'], tank: ['object', 'tap'], boxes: ['object', 'step'], stairs: ['step', 'tap'], curtain: ['step', 'whistle'], closet: ['tap', 'behindwall'] };

export class Sim {
  constructor(room) { this.room = room; this.list = []; this.t = 0; this.evT = 15; this.chatT = 28; this.warnCd = 0; this.sayCd = 0; this.liftT = 0; this.lastEvent = ''; this.flags = {}; this.clueT = new Map(); this.catchFlag = -1; this.lastCatchSeen = 0; this.map = room.map; this.phys = room.phys; this.spawn(); }

  // ------------------------------------------------------------ helpers
  get kids() { return [...this.room.players.values()].filter((p) => p.connected && (p.role === 'hider' || p.role === 'finder')); }
  out(ev) { this.room.emitAll('nev', ev); }
  to(p, ev) { this.room.emitTo(p, 'nev', ev); }
  sfx(name, pos) { this.out({ t: 'sfx', name, x: pos.x, y: (pos.y || 0) + 1, z: pos.z }); }
  chupi(text) { this.out({ t: 'chupi', text }); }
  banner(type, sub = '') { this.out({ t: 'banner', type, sub }); }
  noise(x, z, r, kind) { for (const f of this.room.players.values()) if (f.role === 'finder') this.room.emitTo(f, 'noise', { x, y: 0, z, r, kind }); }
  noiseR(k) { if (k.hidden || k.speed < 0.3 || k.lift) return 0; return (NOISE[k.mode] || 6) * this.room.weather.noiseMul; }

  make(kind, x, z, o = {}) {
    const def = NPCS[kind];
    const n = { id: kind, kind, def, pos: { x, y: o.y ?? 0, z }, yaw: o.yaw ?? 0, state: 'idle', timer: Math.random() * 2, path: [], pi: 0, susp: {}, speed: 0, pose: 'stand', target: null, fixedY: o.y != null, home: { x, z }, vision: def.vision || 0, hearing: def.hearing || 0, cooldown: 0, route: o.route || null, routeIdx: 0, active: o.active !== false, speech: 0, lastPos: { x, z }, sT: 0, ...o.extra };
    this.list.push(n); return n;
  }
  spawnGeneric() {
    for (const d of this.map.npcs) { const n = this.make(d.kind, d.x, d.z, { route: d.route }); n.pspeed = d.speed || 2.1; n.homeState = 'idle'; this[d.kind] = n; n.routeIdx = 0; this.startPatrol(n); n.timer = Math.random() * 3; }
  }
  spawn() {
    if (this.map.id !== 'society') return this.spawnGeneric();
    const M = this.map, A = M.blocks[0], B = M.blocks[1];
    this.raju = this.make('raju', 0, 36, { route: M.routes.raju }); this.shyam = this.make('shyam', 8, 40, { route: M.routes.shyam, yaw: Math.PI });
    this.mohan = this.make('mohan', 4.5, -32.4, { extra: { post: 'C' } }); this.mohan.state = 'work';
    this.das = this.make('das', 25, 12.5); this.das.state = 'water'; this.das.yaw = 0.6; this.gupta = this.make('gupta', 0, 0, { active: false });
    const mk = (kind, b) => this.make(kind, b.balcony.x, b.z1 + 1.1, { y: b.balcony.y, extra: { block: b.id } });
    this.sharma = mk('sharma', A); this.iyer = mk('iyer', B);
    [this.sharma, this.iyer].forEach((m) => { m.state = 'balcony'; m.mother = true; m.vision = 0; });
    [this.sharma, this.iyer, this.gupta, this.das, this.mohan].forEach((m) => { m.nosy = true; });
    this.das.homeState = 'water'; this.mohan.homeState = 'work'; this.startPatrol(this.raju); this.shyam.state = 'idle'; this.shyam.timer = 3;
  }
  // routing (same rules as the solo bots: use the stairs to reach roofs)
  route(n, tx, tz, roofId) {
    const q = []; let sx = n.pos.x, sz = n.pos.z; const blocks = this.map.blocks;
    if (n.pos.y > 0.9) {
      const bl = blocks.find((k) => n.pos.x > k.x0 - 4 && n.pos.x < k.x1 + 4 && n.pos.z > k.z0 - 8 && n.pos.z < k.z1 + 9) || blocks[0]; const L = bl.link;
      if (n.pos.y > 3.5 && roofId === bl.id) { q.push([tx, tz]); return q; }
      if (n.pos.y > 3.5) q.push([L.roofX, L.roofZ], [L.topX, L.topZ]);
      q.push([L.baseX, L.baseZ]); sx = L.baseX; sz = L.baseZ;
    }
    if (roofId) { const L = blocks.find((k) => k.id === roofId).link; this.phys.findPath(sx, sz, L.baseX, L.baseZ).forEach((p) => q.push(p)); q.push([L.baseX, L.baseZ - 3], [L.topX, L.topZ], [L.roofX, L.roofZ], [tx, tz]); }
    else this.phys.findPath(sx, sz, tx, tz).forEach((p) => q.push(p));
    return q;
  }
  plan(n, x, z, roofId = null) { n.path = this.route(n, x, z, roofId); n.pi = 0; n.stuck = 0; n.lastPos = { x: n.pos.x, z: n.pos.z }; n.sT = 0; }
  walk(n, dt, speed) {
    if (n.pi >= n.path.length) return true; const p = n.path[n.pi]; const dx = p[0] - n.pos.x, dz = p[1] - n.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.7) { n.pi++; return n.pi >= n.path.length; }
    const ox = n.pos.x, oz = n.pos.z; n.pos.x += (dx / d) * speed * dt; n.pos.z += (dz / d) * speed * dt; this.phys.resolve(n.pos, 0.5);
    n.speed = Math.hypot(n.pos.x - ox, n.pos.z - oz) / dt; let da = Math.atan2(dx, dz) - n.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); n.yaw += da * Math.min(1, dt * 8);
    n.sT += dt; if (n.sT > 1.5) { n.sT = 0; if (Math.hypot(n.pos.x - n.lastPos.x, n.pos.z - n.lastPos.z) < 0.3) n.pi++; n.lastPos = { x: n.pos.x, z: n.pos.z }; }
    return false;
  }
  face(n, x, z, dt) { let da = Math.atan2(x - n.pos.x, z - n.pos.z) - n.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); n.yaw += da * Math.min(1, dt * 9); }
  startPatrol(n) { n.state = 'patrol'; n.target = null; if (!n.route || !n.route.length) { n.state = 'idle'; return; } const r = n.route[n.routeIdx % n.route.length]; n.routeIdx++; this.plan(n, r[0], r[1]); }
  say(n, line) { n.speech = 2.5; this.out({ t: 'say', kind: n.kind, text: line, x: n.pos.x, y: n.pos.y + 1.6, z: n.pos.z }); }

  // ------------------------------------------------------------ senses
  senseKids(n, dt) {
    if (!n.vision || n.cooldown > 0) return; const R = this.room, night = R.time === 'night', W = R.weather, now = Date.now();
    for (const k of this.kids) {
      if (k.lift) continue; const dx = k.pos.x - n.pos.x, dz = k.pos.z - n.pos.z, d = Math.hypot(dx, dz), dy = Math.abs(k.pos.y - n.pos.y); let gain = 0; const nr = this.noiseR(k);
      if (dy < 2.8 && d < 26) {
        const zn = zoneAt(this.map, k.pos.x, k.pos.z, k.pos.y); const mult = zn ? zn.mult : 1;
        const visR = n.vision * (k.hidden ? 0.3 : 1) * (k.mode === 'sneak' ? 0.75 : 1) * (night ? 0.8 : 1) * W.sightMul;
        const fx = Math.sin(n.yaw), fz = Math.cos(n.yaw), dot = (dx * fx + dz * fz) / (d || 1);
        if (d < visR && dot > 0.34 && !this.phys.sightBlocked(n.pos.x, n.pos.z, k.pos.x, k.pos.z, Math.min(n.pos.y, k.pos.y) + (k.hidden ? 0.7 : 1.2))) gain += (1.2 - d / visR) * 1.5 * mult;
        const hear = Math.min(nr * (zn ? 1.15 : 1), n.hearing * W.hearMul);
        if (nr > 0 && d < hear) { gain += 0.3 * mult; if (['patrol', 'idle', 'work', 'water'].includes(n.state) && Math.random() < dt * 1.4 && !n.nosy) { n.state = 'investigate'; n.invPos = { x: k.pos.x + (Math.random() - 0.5) * 4, z: k.pos.z + (Math.random() - 0.5) * 4 }; n.timer = 4; if (n.kind === 'raju' || n.kind === 'shyam') { this.plan(n, n.invPos.x, n.invPos.z); if (Math.random() < 0.5) this.say(n, pick(n.def.investigate)); } } }
      }
      const cur = Math.max(0, Math.min(1.3, (n.susp[k.id] || 0) + (gain > 0 ? gain * dt : -0.35 * dt))); n.susp[k.id] = cur;
      if (cur >= 1 && (k.npcImmune || 0) <= 0 && now >= k.stunUntil && ['patrol', 'idle', 'investigate', 'return', 'work', 'water', 'carwait'].includes(n.state)) { this.spot(n, k); return; }
    }
  }
  spot(n, k) {
    k.npcImmune = Math.max(k.npcImmune || 0, 6); n.state = 'detect'; n.target = k; n.timer = 0.75; n.susp[k.id] = 0; n.speed = 0;
    this.to(k, { t: 'spotted', who: ROLE_WORD[n.def.role] || n.def.role.toUpperCase() });
  }
  scoldLine(n, k) {
    const zn = zoneAt(this.map, k.pos.x, k.pos.z, k.pos.y), d = n.def;
    if (zn?.type === 'terrace' && d.terrace) return pick(d.terrace); if (zn?.type === 'lift' && d.lift) return pick(d.lift); if (zn?.type === 'parking' && d.basement && Math.random() < 0.5) return pick(d.basement);
    if (zn && !['terrace', 'lift', 'parking'].includes(zn.type) && d[zn.type] && Math.random() < 0.6) return pick(d[zn.type]);
    return pick(d.spot || d.call);
  }
  scoldEffect(n, k) {
    if (k.hidden) this.room.unhide(k);
    const s = n.def.stun || (n.kind === 'shyam' ? 1.1 : 1.6); k.stunUntil = Date.now() + s * 1000; k.npcImmune = 9; k.stats.scolded = (k.stats.scolded || 0) + 1; k.speed = 0;
    this.noise(k.pos.x, k.pos.z, 15, 'scold'); this.to(k, { t: 'scolded', stun: s }); n.cooldown = 2.5;
  }

  // ------------------------------------------------------------ per tick
  update(dt) {
    this.t += dt; for (const k of this.kids) { if (k.npcImmune > 0) k.npcImmune -= dt; }
    for (const n of this.list) {
      if (!n.active) continue; if (n.cooldown > 0) n.cooldown -= dt; if (n.speech > 0) n.speech -= dt; n.timer -= dt; n.pose = 'stand'; n.speed = 0;
      this.fsm(n, dt);
      if (!n.fixedY) { const gy = this.phys.groundY(n.pos.x, n.pos.z, n.pos.y); n.pos.y += (gy - n.pos.y) * Math.min(1, dt * 12); }
      if (n.speech > 0 && n.pose === 'stand') n.pose = 'scold';
      if (n.vision && !n.mother) this.senseKids(n, dt);
      if (n.kind === 'das') this.dasExtras(n, dt); if (n.kind === 'mohan') this.mohanWarn(n, dt);
    }
    this.motherSearch(dt); this.director(dt);
  }
  fsm(n, dt) {
    switch (n.state) {
      case 'balcony': n.pose = Math.random() < 0.01 ? 'wave' : 'stand'; n.yaw = 0; break;
      case 'water': n.pose = 'water'; break;
      case 'work': n.pose = n.timer < 0 ? 'stand' : 'water'; if (n.timer < -2) { n.timer = 2 + Math.random() * 3; if (n.kind === 'mohan') this.sfx('tap', n.pos); } break;
      case 'idle': if (n.timer <= 0) { if (n.route) this.startPatrol(n); else n.timer = 3; } break;
      case 'patrol': if (this.walk(n, dt, n.pspeed || (n.kind === 'shyam' ? 1.7 : 2.1))) { n.state = 'idle'; n.timer = 1.5 + Math.random() * 2.5; if (n.kind === 'raju' && Math.random() < 0.3) this.sfx('whistle', { ...n.pos, y: 1 }); } break;
      case 'walk': if (this.walk(n, dt, n.walkSpeed || 2.3)) { n.state = 'idle'; n.timer = 0.5; const cb = n.onArrive; n.onArrive = null; cb && cb(n); } break;
      case 'investigate':
        if (n.path.length && n.pi < n.path.length) { if (this.walk(n, dt, 2.6)) n.timer = 2.2; }
        else { n.pose = 'search'; if (n.timer <= 0) { this.plan(n, n.home.x, n.home.z); n.state = n.route ? 'patrol' : 'return'; if (n.state === 'patrol') { n.routeIdx = Math.max(0, n.routeIdx - 1); this.startPatrol(n); } } }
        break;
      case 'detect': { const k = n.target; this.face(n, k.pos.x, k.pos.z, dt); n.pose = 'scold'; if (n.timer <= 0) { n.state = 'scold'; n.timer = 6; } break; }
      case 'scold': {
        const k = n.target; if (!k || !k.connected) { n.state = 'return'; n.scolded = false; break; }
        const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z); this.face(n, k.pos.x, k.pos.z, dt);
        if (!n.scolded) { if (d > 2.4 && n.timer > 0) { n.path = [[k.pos.x, k.pos.z]]; n.pi = 0; n.sT = 0; n.lastPos = { x: n.pos.x, z: n.pos.z }; this.walk(n, dt, n.kind === 'raju' ? 3.6 : 3.2); } else { n.scolded = true; n.pose = 'scold'; this.say(n, this.scoldLine(n, k)); this.scoldEffect(n, k); n.timer = 2.2; } }
        else { n.pose = 'scold'; if (n.timer <= 0) { n.scolded = false; n.target = null; n.state = 'return'; } }
        break;
      }
      case 'return':
        if (!n.retPlanned) { n.retPlanned = true; this.plan(n, n.home.x, n.home.z); if (n.route) { n.state = 'patrol'; n.retPlanned = false; n.routeIdx = Math.max(0, n.routeIdx - 1); this.startPatrol(n); break; } }
        if (this.walk(n, dt, 2.0)) { n.retPlanned = false; n.state = n.homeState || 'idle'; n.timer = 2; }
        break;
      case 'carwait': this.carLogic(n, dt); break;
      default: break;
    }
  }
  dasExtras(n, dt) {
    n.dTimer = (n.dTimer || 0) - dt; if (n.dTimer > 0 || n.state === 'detect' || n.state === 'scold') return;
    for (const k of this.kids) {
      const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z); if (d > 12 || k.lift) continue;
      if (k.hidden && d < 4.5 && Math.random() < 0.5) { n.dTimer = 22; this.say(n, 'Arre, who is hiding in my bushes?'); this.noise(k.pos.x, k.pos.z, 17, 'reveal'); return; }
      if (!k.hidden && this.noiseR(k) > 8 && d < 11) { n.dTimer = 14; this.say(n, pick(n.def.complain)); return; }
    }
  }
  mohanWarn(n, dt) {
    if (n.state !== 'work' || n.cooldown > 0) return;
    for (const k of this.kids) {
      const d = Math.hypot(k.pos.x - n.pos.x, k.pos.z - n.pos.z);
      if (d < 5.2 && (k.npcImmune || 0) <= 0 && !k.lift && k.pos.y < 2) { n.cooldown = 7; k.npcImmune = 6; n.pose = 'scold'; this.say(n, pick(n.def.spot)); if (k.hidden) this.room.unhide(k); k.stunUntil = Date.now() + 700; k.stats.scolded = (k.stats.scolded || 0) + 1; this.to(k, { t: 'toast', text: '🛠️ MAINTENANCE: Stay away from the lift!', kind: 'warn', stun: 0.7 }); return; }
    }
  }

  // ------------------------------------------------------------ events
  // A grown-up of the Warehouse / School walks somewhere, makes a sound, looks around, then returns to the round.
  errand(type) {
    const R = ERRANDS[type], M = this.map; const who = R.npc === 'all' ? this.list : this.list.filter((n) => n.kind === R.npc);
    const free = who.filter((n) => n.state !== 'scold' && n.state !== 'detect'); if (!free.length) return false;
    free.forEach((n, i) => {
      let d = R.dest; if (d === 'patrol') d = pick(M.patrol); else if (d === 'noise') d = pick(M.noisePts);
      if (R.npc === 'all') d = [d[0] + (i - 1) * 2.5, d[1] + (i % 2) * 2.5];
      n.state = 'walk'; n.walkSpeed = R.speed; this.plan(n, d[0], d[1]);
      n.onArrive = (m) => { m.state = 'investigate'; m.timer = R.linger; m.path = []; m.pi = 0; m.pose = 'search'; if (m.def[R.say]) this.say(m, pick(m.def[R.say])); };
    });
    const n0 = free[0]; this.banner(type, R.chupi); this.sfx(R.sfx, { ...n0.pos, y: 1 }); this.chupi(R.chupi); return true;
  }
  weatherEvent(kind, dur) {
    const W = this.room.weather; W.start(kind, dur); this.out({ t: 'weather', ...W.state() });
    const sub = { rain: 'Footsteps are harder to hear!', wind: 'A windy gust covers small sounds!', power: 'The lights flicker off for a moment!' }[kind];
    this.banner(kind, sub); this.chupi(kind === 'rain' ? 'Rain mode! Footsteps are harder to hear!' : kind === 'wind' ? 'A big gust of wind! Sneaky sounds are covered.' : 'Power cut! It is dark for a few seconds.'); return true;
  }
  trigger(type) {
    if (type === 'rain' || type === 'wind' || type === 'power') { const W = this.room.weather; if (type === 'power' ? !W.power : (type === 'rain' ? W.tr : W.tw)) return false; return this.weatherEvent(type); }
    if (this.map.id !== 'society') {
      if (ERRANDS[type] && ERRANDS[type].map === this.map.id) return this.errand(type);
      if (type === 'patrol') { const n = pick(this.list.filter((x) => x.state !== 'scold' && x.state !== 'detect')); if (!n) return false; const s = pick(this.map.patrol); n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, s[0], s[1]); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 4; m.path = []; m.pi = 0; this.say(m, pick(m.def.investigate)); }; this.banner(type); this.chupi(`${n.def.name} is checking around!`); this.sfx('whistle', { ...n.pos, y: 1 }); return true; }
      if (type === 'distraction') { const p = pick(this.map.noisePts); this.out({ t: 'sfx', name: pick(['object', 'tap', 'creak', 'rustle', 'clang']), x: p[0], y: 1, z: p[1] }); this.noise(p[0], p[1], 16, 'distract'); this.banner(type, 'Something made a sound...'); return true; }
      return false;
    }
    return this.trigger2(type);
  }
  trigger2(type) {
    const R = this.room;
    switch (type) {
      case 'patrol': { const s = pick([[-14, -2], [14, -2], [-24, -14], [24, -14]]), n = this.raju; if (n.state === 'scold' || n.state === 'detect') return false; n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, s[0], s[1]); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 4; m.path = []; m.pi = 0; this.say(m, pick(m.def.basement || m.def.investigate)); }; this.banner(type); this.sfx('whistle', n.pos); this.chupi('The watchman is checking the parking area!'); return true; }
      case 'terrace': { const n = this.raju; if (n.state === 'scold' || n.state === 'detect') return false; const b = pick(this.map.blocks); n.state = 'walk'; n.walkSpeed = 3.0; this.plan(n, b.stairRoom.x, b.stairRoom.z - 2.5, b.id); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 5; m.path = []; m.pi = 0; this.say(m, pick(m.def.terrace)); m.leaveAt = this.t + 5.2; }; this.banner(type); this.chupi(`The watchman is checking the ${b.name} terrace!`); return true; }
      case 'evening': { [this.raju, this.shyam].forEach((n, i) => { if (n.state === 'scold' || n.state === 'detect') return; n.state = 'walk'; n.walkSpeed = 2.6; this.plan(n, -4 + i * 8, 6 - i * 4); n.onArrive = (m) => { m.state = 'investigate'; m.timer = 6; m.path = []; m.pi = 0; this.say(m, pick(m.def.idle)); }; }); this.banner(type); this.out({ t: 'sfx', name: 'whistle', x: 0, y: 1, z: 0 }); return true; }
      case 'carowner': return this.carOwnerEvent();
      case 'mother': return this.motherCall();
      case 'dog': { const p = pick([[26, 22], [-16, 0], [16, -2], [-30, 30]]); this.out({ t: 'sfx', name: 'dog', x: p[0], y: 1, z: p[1] }); this.banner(type); this.noise(p[0], p[1], 14, 'dog'); for (const k of this.kids) if (Math.hypot(k.pos.x - p[0], k.pos.z - p[1]) < 9 && !k.hidden) this.to(k, { t: 'toast', text: '🐕 A dog barked at you! Shhh!', kind: 'warn' }); return true; }
      case 'complaint': { this.say(this.das, pick(this.das.def.complain)); this.banner(type); this.out({ t: 'sfx', name: 'cricket', x: this.das.pos.x, y: 1, z: this.das.pos.z }); return true; }
      case 'rain': R.rain = true; this.rainT = 40; this.out({ t: 'rain', on: true }); this.banner(type, 'Footsteps are harder to hear!'); this.chupi('Rain mode! Footsteps are harder to hear!'); return true;
      case 'lift': { const L = R.lifts[1]; if (L.status !== 'ok') return false; L.status = 'stopped'; this.out({ t: 'lift', id: L.id, status: 'stopped' }); this.banner(type, 'Block B lift stopped. Use the stairs!'); const m = this.mohan, B = this.map.lifts[1]; m.state = 'walk'; m.walkSpeed = 3.0; this.plan(m, B.x, this.map.blocks[1].z1 + 3.2); m.onArrive = (k) => { k.state = 'work'; k.timer = 1; k.home = { x: k.pos.x, z: k.pos.z }; this.say(k, "The lift is not working! Don't go near it!"); }; this.liftT = 28; return true; }
      case 'distraction': { const p = pick([[-30, 6], [30, 4], [0, 28], [-20, -30], [22, -34], [0, 14]]); this.out({ t: 'sfx', name: pick(['object', 'tap', 'whistle', 'creak', 'rustle']), x: p[0], y: 1, z: p[1] }); this.noise(p[0], p[1], 16, 'distract'); this.banner(type, 'Something made a sound...'); return true; }
      default: return false;
    }
  }
  carOwnerEvent() {
    const n = this.gupta; if (n.active) return false; const cars = this.map.spots.filter((s) => s.kind === 'car'); const hiddenAt = this.kids.filter((k) => k.hidden && k.hidden.spot.kind === 'car').map((k) => k.hidden.spot);
    const car = hiddenAt.length && Math.random() < 0.55 ? pick(hiddenAt) : pick(cars); const b = this.map.blocks.reduce((a, c) => (Math.hypot(c.cx - car.x, c.cz - car.z) < Math.hypot(a.cx - car.x, a.cz - car.z) ? c : a));
    n.active = true; n.pos = { x: b.liftObj.x, y: 0, z: b.z1 + 1.5 }; n.state = 'walk'; n.walkSpeed = 2.4; n.carSpot = car; n.checked = false; n.homeDoor = { x: b.liftObj.x, z: b.z1 + 1.8 };
    const sx = car.axis === 'x' ? car.x : car.x + (n.pos.x > car.x ? 1 : -1) * (car.hx + 1.0), sz = car.axis === 'x' ? car.z + (n.pos.z > car.z ? 1 : -1) * (car.hz + 1.0) : car.z;
    this.plan(n, sx, sz); n.onArrive = (m) => { m.state = 'carwait'; m.timer = 3.5; this.sfx('carlock', m.pos); m.checked = false; }; n.susp = {};
    this.banner('carowner'); this.sfx('door', n.pos); this.chupi('A car owner is coming to his car!'); return true;
  }
  carLogic(n, dt) {
    n.pose = 'phone'; n.speed = 0; this.face(n, n.carSpot.x, n.carSpot.z, dt);
    if (!n.checked && n.timer < 2.2) { n.checked = true; const victim = this.kids.find((k) => k.hidden && k.hidden.spot === n.carSpot); if (victim && Math.random() < 0.8) { this.spot(n, victim); n.state = 'detect'; n.timer = 0.6; return; } else if (victim) this.say(n, 'Hmm... did something move?'); }
    if (n.timer <= 0) { n.state = 'walk'; n.walkSpeed = 2.6; this.plan(n, n.homeDoor.x, n.homeDoor.z); n.onArrive = (m) => { m.active = false; m.state = 'idle'; this.sfx('door', m.pos); }; }
  }
  motherCall() {
    const m = Math.random() < 0.5 ? this.sharma : this.iyer, kids = this.kids.filter((k) => !k.lift); if (!kids.length) return false; const kid = pick(kids);
    const text = `${kid.name.toUpperCase()}! ${pick(m.def.call)}`; m.pose = 'scold'; m.speech = 3; this.say(m, text); this.noise(m.pos.x, m.pos.z, 22, 'mother');
    for (const p of this.room.players.values()) { if (p === kid) this.to(p, { t: 'mother', name: m.def.name, text }); else this.to(p, { t: 'toast', text: `📣 ${m.def.name}: "${kid.name}, come home!"`, kind: 'info' }); }
    this.motherKid = kid; this.motherAt = Date.now(); this.banner('mother'); this.chupi('A mother is calling for her child!');
    if (Math.random() < 0.4 && !m.searching) { const b = this.map.blocks.find((x) => x.id === m.block); m.searching = { kid, t: 16 }; m.fixedY = false; m.pos = { x: b.liftObj.x, y: 0, z: b.z1 + 1.6 }; m.state = 'walk'; m.walkSpeed = 2.4; m.vision = 7; m.hearing = 8; m.mother = false; this.plan(m, (kid.pos.x + b.liftObj.x) / 2, Math.min(b.z1 + 12, (kid.pos.z + b.z1) / 2 + 3)); m.onArrive = (mm) => { mm.state = 'idle'; mm.timer = 4; }; }
    return true;
  }
  motherReply(p, i) {
    if (this.motherKid !== p || Date.now() - this.motherAt > 30000) return; this.motherKid = null; const r = MOTHER_REPLIES[i | 0]; if (!r) return;
    this.to(p, { t: 'toast', text: r.result, kind: 'info', sfx: 'chime' });
    if (r.label.startsWith('Coming')) { p.slowUntil = Date.now() + 2000; this.to(p, { t: 'slow', s: 2 }); } else if (r.label.startsWith('I am') && p.hidden) p.hidden.t = Math.max(0, p.hidden.t - 8);
  }
  motherSearch(dt) {
    if (!this.sharma) return;
    for (const m of [this.sharma, this.iyer]) {
      if (!m.searching) continue; m.searching.t -= dt; const kid = m.searching.kid;
      if (m.state === 'idle' && m.searching.t > 3) { this.plan(m, kid.pos.x + (Math.random() - 0.5) * 8, kid.pos.z + 4); m.state = 'walk'; m.onArrive = (mm) => { mm.state = 'idle'; mm.timer = 2; }; }
      if (m.searching.t <= 0) { const b = this.map.blocks.find((x) => x.id === m.block); m.state = 'walk'; this.plan(m, b.liftObj.x, b.z1 + 1.6); m.searching = null; m.onArrive = (mm) => { mm.pos = { x: b.balcony.x, y: b.balcony.y, z: b.z1 + 1.1 }; mm.fixedY = true; mm.state = 'balcony'; mm.vision = 0; mm.mother = true; }; }
    }
  }

  // ------------------------------------------------------------ CHUPI director (rule based, no AI service)
  director(dt) {
    const R = this.room; this.sayCd -= dt; this.warnCd -= dt;
    for (const n of this.list) if (n.leaveAt && this.t > n.leaveAt) { n.leaveAt = 0; if (n.state === 'investigate') n.state = 'return'; }
    const ended = R.weather.update(dt); if (ended.length) { this.out({ t: 'weather', ...R.weather.state() }); this.out({ t: 'toast', text: ended.includes('rain') ? '🌤️ The rain stopped.' : ended.includes('wind') ? '🍃 The wind calmed down.' : '💡 The lights are back!', kind: 'info' }); }
    if (this.liftT > 0) { this.liftT -= dt; if (this.liftT <= 0) { const L = R.lifts[1]; L.status = 'ok'; this.out({ t: 'lift', id: L.id, status: 'ok' }); const m = this.mohan; m.state = 'walk'; this.plan(m, 4.5, -32.4); m.onArrive = (k) => { k.state = 'work'; k.home = { x: 4.5, z: -32.4 }; }; this.out({ t: 'toast', text: '🛗 Block B lift works again!', kind: 'good' }); } }
    if (R.phase !== 'seek') return;
    const S = R.settings; if (S?.events !== false) { this.evT -= dt; if (this.evT <= 0) { this.evT = (13 + Math.random() * 11) * ({ easy: 1.5, normal: 1, hard: 0.75 }[S?.difficulty] || 1); this.nextEvent(); } }
    if (R.settings?.events !== false && R.seekElapsed - R.lastCatchAt > 55 && this.catchFlag !== R.lastCatchAt) { this.catchFlag = R.lastCatchAt; this.trigger('distraction'); this.chupi(pick(COMMENTARY.noCatch)); }
    const fc = this.kids.filter((k) => k.role === 'finder').length, hc = this.kids.filter((k) => k.role === 'hider').length;
    if (fc >= 4 && hc >= 1 && !this.flags.tail) { this.flags.tail = true; R.tailwind = true; this.out({ t: 'toast', text: '🌬️ CHUPI gives Hiders a Sneaky Breeze: a little extra speed!', kind: 'good', tail: true }); this.chupi('The Finder team is big! Hiders get a Sneaky Breeze!'); }
    for (const h of this.kids) {
      if (!h.hidden || h.hidden.t < 14) continue; const last = this.clueT.get(h.id) || 0; if (this.t - last <= 9) continue; this.clueT.set(h.id, this.t);
      const clue = pick(HINT_CLUES[h.hidden.spot.kind] || ['step']), a = Math.random() * 6.28, off = 2.5 + Math.random() * 2; this.out({ t: 'sfx', name: clue, x: h.pos.x + Math.cos(a) * off, y: h.pos.y + 1, z: h.pos.z + Math.sin(a) * off });
      this.noise(h.pos.x, h.pos.z, 9, 'clue'); this.to(h, { t: 'toast', text: '🤫 You made a tiny sound… maybe move to a new spot?', kind: 'warn' });
    }
    this.chatT -= dt; if (this.chatT <= 0) { this.chatT = 24 + Math.random() * 14; const fs = this.kids.filter((k) => k.role === 'finder'), r = Math.random(); if (fs.length) this.chupi(r < 0.7 ? pick(COMMENTARY.quiet) : `${hc} Hider${hc > 1 ? 's' : ''} still hiding!`); }
    if (this.warnCd <= 0) for (const h of this.kids) { if (h.role !== 'hider') continue; for (const n of this.list) { if (!n.active || !n.vision || n.mother) continue; const d = Math.hypot(n.pos.x - h.pos.x, n.pos.z - h.pos.z); if (['walk', 'patrol', 'investigate'].includes(n.state) && d < 13 && d > 4 && Math.abs(n.pos.y - h.pos.y) < 8) { this.warnCd = 14; this.to(h, { t: 'chupi', text: `${n.def.role === 'Watchman' ? 'The watchman' : n.def.name} is coming this way!` }); break; } } }
  }
  nextEvent() {
    const M = this.map; const W = M.id === 'society' ? { mother: 3, carowner: 2.2, patrol: 2, terrace: 1.6, dog: 1.6, complaint: 1, rain: 0.9, wind: 0.8, power: 0.5, lift: 1, distraction: 1.5 } : { patrol: 2.2, distraction: 2, rain: 1, wind: 1, power: 0.6 };
    if (M.id !== 'society') for (const k of M.eventsAllowed) if (ERRANDS[k]) W[k] = 1.8;
    if (this.room.time === 'night') { if (W.evening === undefined && M.id === 'society') W.evening = 1.4; } else delete W.evening; const WX = this.room.weather; if (WX.tr) delete W.rain; if (WX.tw) delete W.wind; if (!WX.power) delete W.power; if (W.power && this.room.time !== 'night') W.power *= 0.5;
    if (this.liftT > 0) delete W.lift; if (this.gupta?.active) delete W.carowner; delete W[this.lastEvent];
    const keys = Object.keys(W); let r = Math.random() * keys.reduce((a, k) => a + W[k], 0), pk = keys[0]; for (const k of keys) { r -= W[k]; if (r <= 0) { pk = k; break; } }
    this.lastEvent = pk; if (!this.trigger(pk)) this.evT = 3;
  }

  snapshot() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return this.list.map((n) => ({ k: n.kind, a: n.active ? 1 : 0, x: r2(n.pos.x), y: r2(n.pos.y), z: r2(n.pos.z), r: r2(n.yaw), s: r2(n.speed), po: n.pose, ic: n.state === 'detect' || n.state === 'scold' ? 1 : 0 }));
  }
}
