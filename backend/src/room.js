// One Room = one match. The server is the referee: it owns roles, timer, hiding, catching and who can see whom.
// Clients only ever send *requests*; they never decide what happened.
import { rectDist } from '../../shared/physics.js';
import { hidePos, exposureOf, SPEEDS } from '../../shared/hiding.js';
import { KID_NAMES, EXTRA_CLUES } from '../../shared/dialogue.js';

import { MAP, PHYS, getWorld, MAP_IDS } from './world.js';
import { Sim } from './npcsim.js';
import { Weather } from '../../shared/weather.js';
export { MAP, PHYS };
const LIFT_STATUS = ['out', 'ok', 'maint'];
const FAST = !!process.env.CC_FAST;                                            // CC_FAST=1 shortens every phase (used by the self-test)
const COUNTDOWN = FAST ? 0.4 : 4.2, HIDE_DEFAULT = 30, SEEK_DEFAULT = 180, FINAL_CAP = 45, TICK = 1 / 15;
// Options the HOST can change in the waiting room. Every value is checked here, so a cheating client cannot send anything else.
export const OPTIONS = {
  maxPlayers: [2, 3, 4, 5, 6, 7, 8, 9, 10], seek: { short: 100, normal: 180, long: 300 }, hide: { short: 20, normal: 30, long: 45 },
  events: [true, false], map: MAP_IDS, difficulty: { easy: { hints: 2, ev: 1.5 }, normal: { hints: 3, ev: 1 }, hard: { hints: 4, ev: 0.75 } },
};
export const defaultSettings = () => ({ maxPlayers: 10, seek: 'normal', hide: 'normal', events: true, difficulty: 'normal', map: 'society' });
const HINT_RADIUS = 15, HINT_CD = 12, MAX_PLAYERS = 10, MIN_PLAYERS = 2, GRACE_MS = 25000;
export const EMOTES = ['👋', '😂', '🤫', '👍', '🎉', '😮'];
const CLUE_BY_KIND = { ...EXTRA_CLUES, bush: ['rustle', 'rustle', 'step'], tree: ['rustle', 'whistle'], car: ['creak', 'creak', 'tap'], scooter: ['creak', 'object'], wall: ['behindwall', 'step'], pillar: ['behindwall', 'step'], play: ['tap', 'object', 'whistle'], tank: ['object', 'tap'], boxes: ['object', 'step'], stairs: ['step', 'tap'], curtain: ['step', 'whistle'], closet: ['tap', 'behindwall'] };
const CLUE_TEXT = { rustle: 'Rustling leaves…', creak: 'A creaky car door…', step: 'Faint footsteps…', tap: 'A mysterious tapping…', whistle: 'A tiny whistle…', object: 'Something small fell down…', behindwall: 'A sound from behind a wall…' };
const pick = (a) => a[(Math.random() * a.length) | 0];
const clampInt = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d);

// Names must come from the friendly list (children never type their own names).
export function safeName(n) {
  const [a, b, ...rest] = String(n || '').split(' ');
  if (!rest.length && KID_NAMES.adjectives.includes(a) && KID_NAMES.animals.includes(b)) return `${a} ${b}`;
  return `${pick(KID_NAMES.adjectives)} ${pick(KID_NAMES.animals)}`;
}
export function safeProfile(p = {}) {
  const gender = p.gender === 'girl' ? 'girl' : 'boy';
  return { gender, skin: clampInt(p.skin, 0, 7), hair: clampInt(p.hair, 0, 9), outfit: clampInt(p.outfit, 0, 11), outfit2: clampInt(p.outfit2, 0, 11), style: clampInt(p.style, 0, 1), hairStyle: clampInt(p.hairStyle, 0, gender === 'girl' ? 2 : 1), hat: gender === 'boy' && !!p.hat };
}
const finite = (...v) => v.every((x) => typeof x === 'number' && Number.isFinite(x));

export class Room {
  constructor(code, io, onEmpty) {
    this.code = code; this.io = io; this.onEmpty = onEmpty; this.players = new Map(); this.nextId = 1; this.hostId = null;
    this.phase = 'lobby'; this.time = 'day'; this.settings = defaultSettings(); this.phaseT = 0; this.t = 0; this.seekElapsed = 0; this.final = false; this.reports = [];
    this.timer = setInterval(() => this.tick(), TICK * 1000);
  }
  destroy() { clearInterval(this.timer); }

  // ------------------------------------------------------------ people
  addPlayer(sock, name, profile) {
    if (this.players.size >= Math.min(MAX_PLAYERS, this.settings.maxPlayers)) return { error: 'Room is full' };
    if (this.phase !== 'lobby') return { error: 'A game is already running. Try again soon!' };
    const id = this.nextId++; const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const used = new Set([...this.players.values()].map((p) => p.name)); let nm = safeName(name), n = 2; while (used.has(nm)) nm = `${safeName(name).split(' ').slice(0, 2).join(' ')} ${n++}`;
    const p = { id, token, sock, finderCount: 0, name: nm, profile: safeProfile(profile), ready: false, connected: true, blocked: new Set(), emoteAt: 0, reported: 0 };
    this.players.set(id, p); if (!this.hostId) this.hostId = id; this.resetPlayer(p); this.broadcastLobby();
    return { p };
  }
  resetPlayer(p) {
    Object.assign(p, { role: 'hider', pos: { x: 0, y: 0, z: 0 }, yaw: 0, mode: 'walk', crouch: false, hidden: null, caught: false, caughtAt: 0, frozen: false, stunUntil: 0, tagUntil: 0, liftUntil: 0, lift: null, boostUntil: 0, boostReady: false, npcImmune: 0, slowUntil: 0, hintsLeft: 3, hintCd: 0, distLeft: 2, lastMove: 0, speed: 0, fixSeq: 0, lastFixAt: 0, stats: { caught: 0, dist: 0, bestHide: 0, scolded: 0 }, survived: 0, lastTagAt: 0 });
  }
  findByToken(token) { for (const p of this.players.values()) if (p.token === token) return p; return null; }
  removePlayer(p) {
    this.players.delete(p.id);
    if (!this.players.size) { this.destroy(); this.onEmpty(this.code); return; }
    if (this.hostId === p.id) this.hostId = [...this.players.keys()][0];
    if (this.phase === 'lobby') { this.broadcastLobby(); return; }
    if (this.phase === 'over') { this.broadcastRoster(); return; }
    if (this.players.size < 2) { this.end('alone'); return; }                      // nobody left to play with
    const all = [...this.players.values()]; const fs = all.filter((q) => q.role === 'finder'), hs = all.filter((q) => q.role === 'hider');
    if (!fs.length && hs.length) {                                                 // the Finder left: a random Hider takes over, fairly
      const n = pick(hs); n.role = 'finder'; n.hidden = null; n.frozen = this.phase === 'hide'; n.stunUntil = Date.now() + 3000; n.hintsLeft = this.hintStart; this.finderId = n.id; this.emitAll('promoted', { id: n.id });
    }
    this.broadcastRoster(); this.checkEnd();
  }
  disconnect(p) {
    p.connected = false; p.sock = null;
    if (this.phase === 'lobby') { this.removePlayer(p); return; }
    p.graceTimer = setTimeout(() => { if (!p.connected) this.removePlayer(p); }, GRACE_MS);
    this.broadcastRoster();
  }
  reconnect(p, sock) { clearTimeout(p.graceTimer); p.connected = true; p.sock = sock; this.broadcastRoster(); }
  emitTo(p, ev, data) { p.sock?.emit(ev, data); }
  emitAll(ev, data) { for (const p of this.players.values()) this.emitTo(p, ev, data); }
  roster() { return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, profile: p.profile, role: p.role, caught: p.caught, ready: p.ready, host: p.id === this.hostId, connected: p.connected })); }
  broadcastLobby() { this.emitAll('lobby', { code: this.code, time: this.time, settings: this.settings, hostId: this.hostId, players: this.roster(), min: MIN_PLAYERS }); }
  broadcastRoster() { this.emitAll('roster', { players: this.roster() }); }

  // ------------------------------------------------------------ lobby actions
  setReady(p, on) { if (this.phase !== 'lobby') return; p.ready = !!on; this.broadcastLobby(); }
  setSettings(p, a) {
    if (p.id !== this.hostId || this.phase !== 'lobby' || !a || typeof a !== 'object') return; const s = this.settings, O = OPTIONS;
    if (O.maxPlayers.includes(a.maxPlayers) && a.maxPlayers >= this.players.size) s.maxPlayers = a.maxPlayers;     // cannot go below the people already here
    if (O.seek[a.seek]) s.seek = a.seek; if (O.hide[a.hide]) s.hide = a.hide; if (typeof a.events === 'boolean') s.events = a.events; if (O.map.includes(a.map)) s.map = a.map; if (O.difficulty[a.difficulty]) s.difficulty = a.difficulty;
    this.broadcastLobby();
  }
  // The previous round's winner may start ONE small event per round (rain, wind, a distraction or a grown-up round). Fair rules: seek phase only, not in the last 20 s.
  useToken(p, ev) {
    if (this.phase !== 'seek' || !(p.evToken > 0) || this.tokenUsed) return; if (this.settings.events === false) { this.emitTo(p, 'nev', { t: 'toast', text: 'The host turned events off.', kind: 'warn' }); return; }
    if (!['rain', 'wind', 'distraction', 'patrol'].includes(ev) || this.phaseT < 20 || this.seekElapsed < 4) { this.emitTo(p, 'nev', { t: 'toast', text: 'Not right now — try again in a moment!', kind: 'warn' }); return; }
    if (!this.sim.trigger(ev)) { this.emitTo(p, 'nev', { t: 'toast', text: 'That event is already happening!', kind: 'warn' }); return; }
    p.evToken = 0; this.tokenUsed = true; this.emitTo(p, 'token', { have: 0 });
    this.emitAll('nev', { t: 'toast', text: `🎟️ ${p.name} used the Event Token: ${({ rain: 'Rain 🌧️', wind: 'Wind 🌬️', distraction: 'Distraction 📣', patrol: 'Grown-up round 🚶' })[ev]}!`, kind: 'info' });
  }
  get map() { return getWorld(this.settings.map).map; }
  get phys() { return getWorld(this.settings.map).phys; }
  get hideTime() { return FAST ? 3 : OPTIONS.hide[this.settings.hide]; }
  get seekTime() { return FAST ? 25 : OPTIONS.seek[this.settings.seek]; }
  get hintStart() { return OPTIONS.difficulty[this.settings.difficulty].hints; }
  setTime(p, t) { if (p.id !== this.hostId || this.phase !== 'lobby') return; this.time = t === 'night' ? 'night' : 'day'; this.broadcastLobby(); }
  start(p) {
    if (p.id !== this.hostId || this.phase !== 'lobby') return { error: 'Only the host can start' };
    const ps = [...this.players.values()]; if (ps.length < MIN_PLAYERS) return { error: `Need at least ${MIN_PLAYERS} players` };
    if (ps.some((q) => q.id !== this.hostId && !q.ready)) return { error: 'Waiting for everyone to press READY' };
    ps.forEach((q) => { this.resetPlayer(q); q.ready = false; });
    const least = Math.min(...ps.map((q) => q.finderCount)); const finder = pick(ps.filter((q) => q.finderCount === least)); finder.finderCount++; const sp = this.map.spawn;   // fair rotation: whoever has been Finder least goes first
    this.finderId = finder.id;
    ps.forEach((q, i) => { q.role = q.id === finder.id ? 'finder' : 'hider'; const a = (i / ps.length) * Math.PI * 2; q.pos = { x: sp.x + Math.cos(a) * 3.2, y: 0, z: sp.z + Math.sin(a) * 3.2 }; q.yaw = a + Math.PI; if (q.role === 'finder') q.hintsLeft = this.hintStart; });
    this.tokenUsed = false; ps.forEach((q) => { q.evToken = (this.nextTokens || []).includes(q.id) ? 1 : 0; this.emitTo(q, 'token', { have: q.evToken }); }); this.nextTokens = [];
    this.lifts = this.map.lifts.map((L, i) => ({ id: L.id, status: LIFT_STATUS[i] })); this.final = false; this.weather = new Weather(); this.tailwind = false; this.sim = new Sim(this); this.seekElapsed = 0; this.order = []; this.maxTeam = 1; this.phase = 'countdown'; this.phaseT = COUNTDOWN; this.t = 0;
    this.emitAll('start', { mapId: this.settings.map, time: this.time, finderId: finder.id, players: this.roster(), spawn: ps.map((q) => ({ id: q.id, x: q.pos.x, z: q.pos.z, yaw: q.yaw })) });
    return {};
  }

  // ------------------------------------------------------------ main tick
  tick() {
    if (this.phase === 'lobby') return;
    const dt = TICK; this.t += dt; const now = Date.now();
    if (this.phase === 'over') { if (now > this.overAt + 90000) this.toLobby(); return; }
    this.phaseT -= dt;
    if (this.phase === 'countdown' && this.phaseT <= 0) { this.phase = 'hide'; this.phaseT = this.hideTime; for (const p of this.players.values()) if (p.role === 'finder') p.frozen = true; this.emitAll('phase', { phase: 'hide', phaseT: this.hideTime }); }
    else if (this.phase === 'hide' && this.phaseT <= 0) { this.phase = 'seek'; this.phaseT = this.seekTime; this.lastCatchAt = 0; for (const p of this.players.values()) p.frozen = false; this.emitAll('phase', { phase: 'seek', phaseT: this.seekTime }); }
    else if (this.phase === 'seek') { this.seekElapsed += dt; if (this.phaseT <= 0) this.end('time'); }
    if (this.phase === 'hide' || this.phase === 'seek') this.tickPlayers(dt, now);
    this.sendSnapshots();
  }
  tickPlayers(dt, now) {
    for (const p of this.players.values()) {
      if (p.hintCd > 0) p.hintCd -= dt;
      if (p.hidden) { p.hidden.t += dt; p.stats.bestHide = Math.max(p.stats.bestHide, p.hidden.t); }
      if (p.lift && now >= p.lift.at && !p.lift.done) { p.lift.done = true; p.pos = { ...p.lift.to }; p.fixSeq++; this.emitTo(p, 'fix', { ...p.pos, yaw: Math.PI, fs: p.fixSeq }); }
      if (p.lift && now >= p.liftUntil) p.lift = null;
    }
    this.sim?.update(dt);
    if (this.phase !== 'seek') return;
    // proximity auto-tag: a Finder who bumps into a visible Hider catches them (easy for small kids)
    for (const f of this.players.values()) {
      if (f.role !== 'finder' || f.frozen || now < f.stunUntil || !f.connected) continue;
      for (const h of this.players.values()) {
        if (h.role !== 'hider' || h.hidden || h.lift || !h.connected) continue;
        if (Math.abs(h.pos.y - f.pos.y) < 2 && Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z) < 1.3) { this.catchHider(h, f); break; }
      }
    }
  }

  // ------------------------------------------------------------ snapshots: each client sees only what it should
  canSee(viewer, p) {
    if (viewer === p) return true;
    if (!p.hidden) return true;
    if (viewer.role !== 'finder') return false;                                   // hiders never see other hiders' hiding places
    const d = Math.hypot(p.pos.x - viewer.pos.x, p.pos.z - viewer.pos.z); const r = (p.hidden.opt.pose === 'lie' ? 1.9 : 2.8) + exposureOf(p.hidden.t) * 2.2;
    return d < r && Math.abs(p.pos.y - viewer.pos.y) < 3;
  }
  poseOf(p, now) {
    if (p.hidden) return p.hidden.opt.pose;
    if (now < p.tagUntil) return 'cheer'; if (now < p.stunUntil) return 'scold'; if (p.frozen && p.role === 'finder') return 'count';
    if (p.mode === 'sneak' && p.speed > 0.3) return 'tiptoe'; if ((p.crouch || p.mode === 'sneak') && p.speed < 0.2) return 'crouch'; return 'stand';
  }
  sendSnapshots() {
    const now = Date.now(); const r2 = (v) => Math.round(v * 100) / 100; const npcs = this.sim ? this.sim.snapshot() : [];
    for (const v of this.players.values()) {
      if (!v.connected) continue;
      const list = [];
      for (const p of this.players.values()) {
        if (!this.canSee(v, p)) continue;
        const e = { i: p.id, x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), r: r2(p.yaw), s: r2(p.speed), po: this.poseOf(p, now), m: p.mode, k: p.role };
        if (p.hidden) e.h = { pose: p.hidden.opt.pose, t: r2(p.hidden.t) };
        list.push(e);
      }
      this.emitTo(v, 'snap', { t: r2(this.t), ph: this.phase, pt: r2(this.phaseT), p: list, n: npcs });
    }
  }

  // ------------------------------------------------------------ requests from clients
  move(p, m) {
    const now = Date.now();
    if (!finite(m?.x, m?.y, m?.z, m?.yaw)) return;
    if ((this.phase !== 'hide' && this.phase !== 'seek') || p.hidden || p.lift || p.frozen || now < p.stunUntil) { this.maybeFix(p, now, m); return; }
    if ((m.fs | 0) < p.fixSeq) return;                                           // stale input from before a correction
    const dt = Math.max(0.03, Math.min(0.6, (now - (p.lastMove || now - 66)) / 1000)); p.lastMove = now;
    const mode = SPEEDS[m.mode] ? m.mode : 'walk';
    let max = SPEEDS.sprint; if (now < p.boostUntil) max *= 1.55; if (now < p.slowUntil) max *= 0.6; if (this.tailwind) max *= 1.12;
    const dx = m.x - p.pos.x, dz = m.z - p.pos.z, d = Math.hypot(dx, dz);
    const bad = d > max * dt * 1.35 + 0.7 || Math.abs(m.x) > 47.5 || Math.abs(m.z) > 47.5 || this.phys.inside(m.x, m.z, Math.min(m.y, 8), 0.0);
    if (bad) { this.fix(p, now); return; }
    // vertical: you can only be at ground height plus a short jump
    const gy = this.phys.groundY(m.x, m.z, p.pos.y); const y = Math.max(0, Math.min(m.y, gy + 1.7));
    p.speed = d / dt; p.stats.dist += d; p.pos = { x: m.x, y, z: m.z }; p.yaw = m.yaw; p.mode = mode; p.crouch = !!m.crouch;
  }
  fix(p, now) { if (now - p.lastFixAt < 120) return; p.lastFixAt = now; p.fixSeq++; this.emitTo(p, 'fix', { ...p.pos, yaw: p.yaw, fs: p.fixSeq }); }
  maybeFix(p, now, m) { /* a client that moves when it must not is put back (small jitters are ignored) */ if ((p.hidden || p.frozen || p.lift || now < p.stunUntil) && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) > 0.6) this.fix(p, now); }

  hide(p, spotId, optId) {
    const now = Date.now();
    if ((this.phase !== 'hide' && this.phase !== 'seek') || p.role !== 'hider' || p.hidden || p.lift || now < p.stunUntil) return this.emitTo(p, 'hide:no', {});
    const spot = this.map.spotById[spotId]; const opt = spot?.options.find((o) => o.id === optId);
    if (!spot || !opt) return this.emitTo(p, 'hide:no', {});
    const onRoof = p.pos.y > 3; if (spot.level.startsWith('roof') !== onRoof || rectDist(p.pos, spot) > 2.3) return this.emitTo(p, 'hide:no', { why: 'far' });
    for (const q of this.players.values()) if (q.hidden && q.hidden.spot === spot) return this.emitTo(p, 'hide:no', { why: 'taken' });
    const to = hidePos(spot, opt, p.pos, this.phys); p.hidden = { spot, opt, entry: { ...p.pos }, to, t: 0 };
    const from = { ...p.pos }; p.pos = { ...to }; p.speed = 0;
    this.emitTo(p, 'hide:ok', { spot: spot.id, opt: opt.id, from, to });
  }
  unhide(p) {
    if (!p.hidden) return; const h = p.hidden; p.hidden = null; const ex = { ...h.entry };
    if (this.phys.inside(ex.x, ex.z, ex.y, 0.2)) { const [fx, fz] = this.phys.nearestFree(h.to.x, h.to.z); ex.x = fx; ex.z = fz; }
    p.pos = { x: ex.x, y: Math.max(ex.y, this.phys.groundY(ex.x, ex.z, h.entry.y)), z: ex.z }; p.fixSeq++;
    this.emitTo(p, 'unhide:ok', { ...p.pos, fs: p.fixSeq });
  }
  tagTarget(f) {
    let best = null, bd = 1e9;
    for (const h of this.players.values()) {
      if (h.role !== 'hider' || h.lift || !h.connected || Math.abs(h.pos.y - f.pos.y) > 2.5) continue;
      const d = Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z);
      const reach = h.hidden ? (h.hidden.opt.pose === 'lie' ? 1.5 : 1.8) + exposureOf(h.hidden.t) * 0.8 : 2.4;
      if (d < reach && d < bd) { bd = d; best = h; }
    }
    return best;
  }
  tag(f) {
    const now = Date.now();
    if (this.phase !== 'seek' || f.role !== 'finder' || f.frozen || now < f.stunUntil || now - f.lastTagAt < 350) return; f.lastTagAt = now; f.tagUntil = now + 550;
    const h = this.tagTarget(f); if (h) { this.catchHider(h, f); return; }
    let s = null, bd = 2.2; for (const sp of this.map.spots) { if (sp.level.startsWith('roof') !== f.pos.y > 3) continue; const d = rectDist(f.pos, sp); if (d < bd) { bd = d; s = sp; } }
    this.emitTo(f, 'tag:miss', { spot: s ? s.name : null });
  }
  catchHider(h, f) {
    if (h.role !== 'hider') return; const now = Date.now();
    h.hidden = null; h.role = 'finder'; h.caught = true; h.caughtAt = this.seekElapsed; h.survived = this.seekElapsed; h.hintsLeft = 2; h.hintCd = 0; h.stunUntil = now + 800; h.speed = 0; f.stats.caught++; f.tagUntil = now + 900; this.lastCatchAt = this.seekElapsed;
    const hp = h.pos; h.fixSeq++; this.order.push({ h: h.name, by: f.name, t: Math.round(this.seekElapsed) });
    const fc = [...this.players.values()].filter((p) => p.role === 'finder').length; this.maxTeam = Math.max(this.maxTeam, fc);
    this.emitAll('caught', { h: h.id, by: f.id, x: hp.x, y: hp.y, z: hp.z });
    this.emitTo(h, 'fix', { ...hp, yaw: h.yaw, fs: h.fixSeq });
    this.broadcastRoster(); this.checkEnd();
    if (this.phase === 'seek') {
      const hs = [...this.players.values()].filter((p) => p.role === 'hider');
      if (hs.length === 1 && !this.final) this.triggerFinal(hs[0]);
    }
  }
  triggerFinal(last) {
    this.final = true; this.phaseT = Math.min(this.phaseT, FINAL_CAP); last.boostReady = true;
    for (const p of this.players.values()) if (p.role === 'finder') p.hintsLeft += 2;
    this.emitAll('final', { id: last.id, phaseT: this.phaseT });
  }
  boost(p) { if (!p.boostReady) return; p.boostReady = false; p.boostUntil = Date.now() + 7000; this.emitTo(p, 'boost:ok', {}); }
  distract(p) {
    if (p.role !== 'hider' || p.distLeft <= 0 || this.phase !== 'seek' && this.phase !== 'hide') return; p.distLeft--;
    const a = p.yaw; let x = p.pos.x + Math.sin(a) * 9, z = p.pos.z + Math.cos(a) * 9; const q = this.phys.nearestFree(x, z); x = q[0]; z = q[1];
    this.emitTo(p, 'distract:ok', { x, z, left: p.distLeft });
    for (const f of this.players.values()) if (f.role === 'finder') this.emitTo(f, 'noise', { x, y: 1, z, r: 16, kind: 'distract' });
  }
  lift(p, blockId, dir) {
    const now = Date.now(); if (!['up', 'down'].includes(dir) || p.hidden || p.lift || (this.phase !== 'hide' && this.phase !== 'seek')) return;
    const b = this.map.blocks.find((bl) => bl.id === blockId); if (!b) return; const L = b.liftObj; const st = this.lifts.find((l) => l.id === L.id)?.status;
    const roof = p.pos.y > 3;
    if (dir === 'up' && !roof && Math.hypot(p.pos.x - L.x, p.pos.z - (b.z1 + 1.6)) < 2.1) { /* ok */ }
    else if (dir === 'down' && roof) { const sr = b.stairRoom; if (!(p.pos.x > b.x0 && p.pos.x < b.x1 && Math.hypot(p.pos.x - sr.x, p.pos.z - (sr.z + sr.d / 2 + 1.1)) < 2.1)) return; }
    else return;
    if (st !== 'ok') return;
    const to = dir === 'up' ? (() => { const sr = b.stairRoom; return { x: sr.x, y: 6.4, z: sr.z + sr.d / 2 + 1.1 }; })() : { x: L.x, y: 0, z: b.z1 + 1.9 };
    p.lift = { at: now + 1200, to, done: false }; p.liftUntil = now + 1900; p.speed = 0;
  }
  hint(f) {
    if (this.phase !== 'seek' || f.role !== 'finder' || f.frozen) return;
    if (f.hintCd > 0 || f.hintsLeft <= 0) return this.emitTo(f, 'hint:no', { why: f.hintCd > 0 ? 'cd' : 'none', cd: Math.ceil(f.hintCd) });
    let best = null, bd = 1e9;
    for (const h of this.players.values()) { if (h.role !== 'hider') continue; const d = Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z), dy = h.pos.y - f.pos.y; const eff = Math.hypot(d, dy * 1.5); if (eff < HINT_RADIUS && eff < bd) { bd = eff; best = h; } }
    f.hintCd = HINT_CD;
    if (!best) { f.hintCd = 6; return this.emitTo(f, 'hint:res', { none: true, left: f.hintsLeft }); }
    f.hintsLeft--;
    const kind = best.hidden ? best.hidden.spot.kind : 'wall'; const clue = pick(CLUE_BY_KIND[kind] || ['step', 'tap']);
    const a = Math.random() * Math.PI * 2, off = 3 + Math.random() * 2;                // never the exact spot
    this.emitTo(f, 'hint:res', { clue, text: CLUE_TEXT[clue], x: best.pos.x + Math.cos(a) * off, y: best.pos.y + 1, z: best.pos.z + Math.sin(a) * off, dy: best.pos.y - f.pos.y, left: f.hintsLeft });
  }
  emote(p, id) {
    const now = Date.now(); if (!EMOTES.includes(id) || now - p.emoteAt < 1500) return; p.emoteAt = now;
    for (const q of this.players.values()) if (!q.blocked.has(p.id)) this.emitTo(q, 'emote', { from: p.id, id });
  }
  block(p, targetId) { if (this.players.has(targetId) && targetId !== p.id) p.blocked.add(targetId); }
  report(p, targetId) {
    const t = this.players.get(targetId); if (!t || t === p) return; t.reported++;
    this.reports.push({ at: new Date().toISOString(), room: this.code, by: p.name, target: t.name }); console.log('[report]', this.code, p.name, '->', t.name);
  }

  // ------------------------------------------------------------ end of match
  checkEnd() {
    if (this.phase !== 'seek' && this.phase !== 'hide') return;
    const hs = [...this.players.values()].filter((p) => p.role === 'hider'); const all = [...this.players.values()];
    if (hs.length === 0) this.end('allcaught');
    else if (all.filter((p) => p.role === 'finder').length === 0) this.end('time');   // every Finder left: the Hiders win
  }
  end(reason) {
    if (this.phase === 'over') return; this.phase = 'over'; this.overAt = Date.now();
    const hs = [...this.players.values()].filter((p) => p.role === 'hider'); const hidersWin = reason === 'time' && hs.length > 0; const total = Math.round(this.seekElapsed);
    hs.forEach((h) => { h.survived = this.seekElapsed; });
    const players = [...this.players.values()].map((p) => ({ id: p.id, name: p.name, profile: p.profile, role: p.role, caught: p.caught, survived: Math.round(p.survived || (p.id === this.finderId ? 0 : this.seekElapsed)), tags: p.stats.caught, dist: Math.round(p.stats.dist), bestHide: Math.round(p.stats.bestHide), original: p.id === this.finderId }));
    // EVENT TOKEN for the next round: the surviving Hiders if the Hiders won, otherwise the Finder who caught the most
    const fin = [...this.players.values()].filter((p) => p.stats.caught > 0).sort((a, b) => b.stats.caught - a.stats.caught)[0];
    this.nextTokens = hidersWin ? hs.map((h) => h.id) : fin ? [fin.id] : [];
    this.emitAll('over', { reason, hidersWin, total, players, order: this.order, maxTeam: this.maxTeam, finderId: this.finderId });
  }
  toLobby() { this.phase = 'lobby'; this.sim = null; for (const p of [...this.players.values()]) { if (!p.connected) { this.removePlayer(p); continue; } this.resetPlayer(p); p.ready = false; } if (this.players.size) this.broadcastLobby(); }
  backToLobby(p) { if (this.phase === 'over') { p.wantsLobby = true; if ([...this.players.values()].every((q) => q.wantsLobby || !q.connected)) { for (const q of this.players.values()) q.wantsLobby = false; this.toLobby(); } } }
}
