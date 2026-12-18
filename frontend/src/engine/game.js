// CHUPA CHUPI — game core: scene, player, roles, hiding, catching, team expansion, timer.
import * as THREE from 'three';
import { Weather } from '../../../shared/weather.js';
import { LEVELS } from '../../../shared/levels.js';
import { Coach } from './coach.js';
import { EVENTS } from '../../../shared/dialogue.js';
import { buildMap, surfaceAt, indoorAt, zoneAt, STEP, PLAYER_R, ROOF_Y, HALF } from '../../../shared/map.js';
import { BOT_NAMES, COMMENTARY } from '../../../shared/dialogue.js';
import { World } from './world.js';
import { Physics, rectDist } from './physics.js';
import { PERSONAS, PERSONA_KEYS, DIFFICULTY } from './bots.js';
import { hidePos as hidePosShared } from '../../../shared/hiding.js';
import { kidFromProfile, animate, makeLabel, makeFinderMark, makeRing, SKINS, HAIRS, OUTFITS } from './characters.js';
import { audio } from './audio.js';
import { Bots } from './bots.js';
import { NpcManager } from './npcs.js';
import { Chupi } from './chupi.js';

const HIDE_TIME = 20, SEEK_TIME = 120;     // quick rounds keep it exciting
const SPEEDS = { sneak: 2.5, walk: 4.6, run: 6.1, sprint: 8.3 };
const NOISE = { sneak: 3, walk: 6.5, run: 11, sprint: 16 };
const LANDMARKS_BY_MAP = {
  warehouse: [{ n: 'Main Gate', x: 0, z: 40 }, { n: 'Loading Bay', x: 0, z: -42 }, { n: 'Container Yard', x: -28, z: 18 }, { n: 'Container Yard', x: 28, z: 18 }, { n: 'Machine Room', x: -34, z: -31 }, { n: 'Office', x: 33, z: -32 }, { n: 'Canteen', x: -34, z: -2 }, { n: 'Rack Aisle', x: -22, z: -20 }, { n: 'Rack Aisle', x: 22, z: -20 }, { n: 'Conveyor Belt', x: 0, z: -24 }, { n: 'Guard Cabin', x: -9, z: 42 }, { n: 'Truck Yard', x: 15, z: 38 }, { n: 'Forklift Lane', x: 0, z: -6 }],
  school: [{ n: 'School Gate', x: 0, z: 44 }, { n: 'Assembly Ground', x: 0, z: 4 }, { n: 'Playground', x: -27, z: 27 }, { n: 'Sports Field', x: 29, z: 27 }, { n: 'Corridor', x: 0, z: -26 }, { n: 'Library', x: 17, z: -35 }, { n: 'Science Lab', x: 4, z: -35 }, { n: 'Canteen', x: 12, z: -17 }, { n: "Principal's Office", x: 23, z: -17 }, { n: 'Staff Room', x: 31, z: -35 }, { n: 'Computer Lab', x: 33, z: -17 }, { n: 'Entrance Hall', x: 0, z: -16 }, { n: 'Class 1', x: -32, z: -35 }, { n: 'Class 2', x: -20, z: -35 }, { n: 'Class 3', x: -8, z: -35 }, { n: 'Class 4', x: -32, z: -17 }, { n: 'Class 5', x: -20, z: -17 }, { n: 'Art Room', x: -10, z: -17 }, { n: 'Bicycle Stand', x: 12, z: 38 }],
};
const LANDMARKS = [
  { n: 'Playground', x: -28, z: 20 }, { n: 'Garden', x: 28, z: 18 }, { n: 'Clubhouse', x: -9, z: 13 }, { n: 'Security Gate', x: 0, z: 42 }, { n: 'Parking', x: -15, z: -2 }, { n: 'Parking', x: 15, z: 0 },
  { n: 'Block A', x: -28, z: -22 }, { n: 'Block B', x: 28, z: -22 }, { n: 'Block C', x: 0, z: -40 }, { n: 'Main Road', x: 0, z: 25 },
];


export class Game {
  constructor(canvas, hud) {
    this.canvas = canvas; this.hud = hud;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !matchMedia('(pointer:coarse)').matches, powerPreference: 'high-performance' });
    const mobile = matchMedia('(pointer:coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.weather = new Weather(); this.evToken = 0;
    this.map = buildMap(); this.physics = new Physics(this.map);
    this.world = new World(this.map); this.scene = this.world.scene;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    this.entities = []; this.me = null; this.mode = 'menu'; this.phase = 'idle';
    this.cam = { yaw: Math.PI, pitch: 0.38, dist: 7.5 }; this.lookPend = { x: 0, y: 0 }; this.camCfg = { sens: 1, inv: false }; this.baseFov = 60; this.fovK = 0; this.paused = false; this.gfx = 'high'; this.camLook = new THREE.Vector3();
    this.particles = []; this.noiseEvents = []; this.clock = new THREE.Clock(); this.time = 0;
    this.input = null; this.coarse = matchMedia('(pointer:coarse)').matches; this.settings = { time: 'day' }; this.coach = new Coach(); this.coachAdj = 0; this._warned = {};
    this.attract = { a: 0 }; this.previewActor = null; this.cutscene = null;
    this.spotMarkers = this.buildSpotMarkers();
    this.tipSpot = null; this.tipT = 0;
    this.chupi = new Chupi(this); this.npcs = new NpcManager(this); this.bots = new Bots(this);
    this.fade = 0; this.onEnd = null; this.hudTimer = 0; this.stepT = 0;
    this.resize(); window.addEventListener('resize', () => this.resize());
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    this.baseFov = w / h < 0.8 ? 72 : 60; this.camera.fov = this.baseFov + this.fovK; this.camera.updateProjectionMatrix();
  }
  // Switch to another map (Society / Warehouse / School). Rebuilds the 3D world, physics, hiding-spot markers and grown-ups.
  setMap(id = 'society') {
    if (this.map && this.map.id === id) return;
    this.clearPreview(); this.clearEntities(); this.npcs.reset(); this.tipSpot = null;
    const old = this.world; this.map = buildMap(id); this.physics = new Physics(this.map);
    this.world = new World(this.map); this.scene = this.world.scene; this.world.setMode(this.settings.time || 'day');
    old.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.spotMarkers = this.buildSpotMarkers(); audio.setMap(id);
  }
  setTime(mode) { this.settings.time = mode; this.world.setMode(mode); document.body.dataset.time = mode; }

  // ================================================================ spot markers (help young kids find hiding places)
  buildSpotMarkers() {
    const emo = { crate: '📦', pallet: '📦', shelf: '🗄️', barrel: '🛢️', sacks: '🌾', container: '🚛', truck: '🚚', forklift: '🏗️', machine: '⚙️', conveyor: '➡️', desk: '🪑', table: '🍽️', cupboard: '🗄️', bookshelf: '📚', bench: '🪑', bike: '🚲', bin: '🗑️', planter: '🪴', goal: '⚽', board: '📋', generator: '🔌', cabin: '🏠', dustbin: '🗑️', shed: '🛖', rickshaw: '🛺', hedge: '🌿', bricks: '🧱', meter: '⚡', car: '🚗', scooter: '🛵', bush: '🌿', tree: '🌳', pillar: '🏛️', stairs: '🪜', wall: '🧱', play: '🛝', tank: '🛢️', boxes: '📦', curtain: '🪟', closet: '🚪' };
    const cache = {}; const group = new THREE.Group(); this.scene.add(group); const out = [];
    this.map.spots.forEach((s) => {
      const key = s.kind + (s.emoji || ''); if (!cache[key]) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(64, 62, 52, 0, 7); g.fill(); g.strokeStyle = '#ff9f1c'; g.lineWidth = 8; g.stroke();
        g.font = '64px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.emoji || emo[s.kind] || '🙈', 64, 68);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache[key] = t;
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cache[key], transparent: true, depthTest: false })); sp.scale.set(1.1, 1.1, 1); sp.renderOrder = 8; sp.visible = false;
      const baseY = (s.y || 0) + Math.max(2.2, (s.kind === 'car' ? 2.2 : s.kind === 'tree' ? 2.8 : 2.2));
      sp.position.set(s.x, baseY, s.z); group.add(sp); out.push({ sp, spot: s, baseY });
    });
    return out;
  }

  // ================================================================ entities
  randomProfile(gender) {
    const g = gender || (Math.random() < 0.5 ? 'boy' : 'girl');
    return { gender: g, skin: (Math.random() * SKINS.length) | 0, hair: (Math.random() * HAIRS.length) | 0, outfit: (Math.random() * OUTFITS.length) | 0, outfit2: (Math.random() * OUTFITS.length) | 0, style: (Math.random() * 2) | 0, hairStyle: (Math.random() * (g === 'girl' ? 3 : 2)) | 0, hat: Math.random() < 0.3 };
  }
  makeEntity(id, name, profile, human) {
    const avatar = kidFromProfile(profile);
    const e = {
      id, name, profile, human, role: 'hider', pos: new THREE.Vector3(), yaw: 0, vy: 0, onGround: true, speed: 0, hidden: null, stun: 0, npcImmune: 0,
      avatar, pose: 'stand', mode: 'walk', crouch: false, caught: false, caughtAt: 0, stats: { caught: 0, scolded: 0, dist: 0, switches: 0, hiddenTime: 0, bestHide: 0 }, noiseR: 0, tagAnim: 0, lift: null, fadeT: 0, hideT: 0, survived: 0,
      alive: true, boost: 0, slow: 0, label: makeLabel(name), ring: makeRing('#3ddc84'), team: 'hider',
    };
    e.root = new THREE.Group(); e.root.add(avatar.root); avatar.root.rotation.y = 0;
    e.label.position.y = avatar.height + 0.55; e.root.add(e.label); e.root.add(e.ring);
    this.scene.add(e.root); return e;
  }
  clearEntities() { this.entities.forEach((e) => this.scene.remove(e.root)); this.entities = []; this.me = null; }
  hiders() { return this.entities.filter((e) => e.role === 'hider'); }
  finders() { return this.entities.filter((e) => e.role === 'finder'); }

  // ================================================================ modes
  startAttract() {
    this.mode = 'menu'; this.clearPreview(); this.clearEntities(); this.npcs.reset(); this.setPhase('idle'); this.hud.showGame(false);
    this.resetWeather(); audio.setMusic('menu');
  }
  clearPreview() { if (this.previewActor) { this.scene.remove(this.previewActor.root); this.previewActor = null; } }
  showPreview(profile) {
    this.mode = 'avatar'; this.clearPreview();
    const a = kidFromProfile(profile); a.root.position.set(0, 0, 14); this.scene.add(a.root); this.previewActor = a; this.previewSpin = 0; this.previewJump = 0;
  }
  poke() { this.previewJump = 0.6; }

  startMatch({ profile, name, time, bots = 5, forceRole = null, difficulty = 'normal', role = 'mixed', map = 'society', coach = true }) {
    this.coach.on = coach !== false;
    this.setMap(map);
    this.difficulty = DIFFICULTY[difficulty] ? difficulty : 'normal'; if (role === 'hider' || role === 'finder') forceRole = role;
    this.net = null; delete document.body.dataset.online; this.settings.events = true;
    this.clearPreview(); this.clearEntities(); this.setTime(time); this.mode = 'match'; this.noiseEvents = []; this.tipSpot = null;
    this.matchStats = { startedAt: performance.now(), caughtOrder: [], winner: null, maxTeam: 1 };
    const used = new Set(); const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    this.me = this.makeEntity('me', name, profile, true); this.entities.push(this.me);
    const wantBoyGirl = ['boy', 'girl'];
    const personas = [...PERSONA_KEYS].sort(() => Math.random() - 0.5);      // every match: a different mix of personalities
    for (let i = 0; i < bots; i++) {
      let nm = names[i], idx = BOT_NAMES.indexOf(nm); const gender = wantBoyGirl[idx % 2]; const pk = personas[i % personas.length];
      const b = this.makeEntity('bot' + i, `${nm} ${PERSONAS[pk].emoji}`, this.randomProfile(gender), false); this.entities.push(b);
      b.bot = { state: 'idle', path: [], pi: 0, t: 0, spot: null, stuck: 0, lastPos: new THREE.Vector3(), seen: 0, persona: pk, alert: 0 };
      b.distLeft = Math.min(2, Math.max(PERSONAS[pk].distract, this.difficulty === 'hard' ? 1 : 0)) * (this.difficulty === 'easy' ? 0 : 1);
    }
    // roles: first match you are a Hider (guaranteed), later matches are random
    const first = this.firstMatch !== false; this.firstMatch = false;
    // Mixed mode: fair rotation. Whoever has been the Finder least (human or bot slot) goes next.
    const cnt = this.finderCounts && this.finderCounts.length === this.entities.length ? this.finderCounts : (this.finderCounts = this.entities.map(() => 0));
    const least = Math.min(...cnt), pool = cnt.map((c, i) => (c === least ? i : -1)).filter((i) => i >= 0);
    let finderIdx = forceRole === 'finder' ? 0 : forceRole === 'hider' ? 1 + ((Math.random() * bots) | 0) : (first ? 1 + ((Math.random() * bots) | 0) : pool[(Math.random() * pool.length) | 0]);
    cnt[finderIdx]++;
    this.entities.forEach((e, i) => { e.role = i === finderIdx ? 'finder' : 'hider'; e.team = e.role; });
    this.originalFinder = this.entities[finderIdx];
    this.coachAdj = this.coach.adj; this.humanFinder = this.entities[finderIdx] === this.me; this._warned = {}; this.lastHideKind = null;
    // spawn in a happy circle at the courtyard
    const sp = this.map.spawn;
    this.entities.forEach((e, i) => { const a = (i / this.entities.length) * Math.PI * 2; e.pos.set(sp.x + Math.cos(a) * 3.2, 0, sp.z + Math.sin(a) * 3.2); e.yaw = a + Math.PI; e.avatar.root.rotation.y = 0; this.syncEntity(e, 0); });
    this.cam.yaw = Math.PI; this.cam.pitch = 0.36; this.cam.dist = 7.5;
    this.npcs.reset(); this.npcs.spawn(); this.chupi.reset(); this.bots.reset();
    this.resetWeather(); let tk = 0; try { tk = localStorage.getItem('cc_token') === '1' ? 1 : 0; localStorage.setItem('cc_token', '0'); } catch (e) { /* private mode */ } this.evToken = tk; this.hud.setToken(tk);
    this.map.lifts.forEach((L, i) => { L.status = ['out', 'ok', 'maint'][i]; this.world.updateLiftVisual(L); });
    this.finalTriggered = false; this.finalBoostLeft = 0;
    this.me.hintsLeft = (LEVELS[this.difficulty] || LEVELS.normal).hints; this.me.tipsLeft = 2; this.me.distLeft = 2; this.me.hintCd = 0; this.me.boostReady = false;
    this.startCoach();
    this.hud.showGame(true); this.hud.setRoleBadge(this.me.role); this.refreshTeams();
    this.setPhase('countdown'); this.phaseT = 4.2; this.lastCount = 99;
    this.hud.banner(this.me.role === 'finder' ? 'YOU ARE THE FINDER!' : 'YOU ARE A HIDER!', this.me.role === 'finder' ? 'Count to 30 while everyone hides, then find them all!' : `${this.originalFinder.name} is the Finder. Run and hide!`, this.me.role === 'finder' ? '#ff7a00' : '#16c172', 3600);
    audio.setMusic(time === 'night' ? 'night' : 'day'); audio.sfx('go');
    this.hud.coach(this.me.role === 'finder' ? 'finder' : 'hider');
    this.syncCameraNow();
  }
  setPhase(p) { this.phase = p; }

  // ================================================================ ONLINE MATCH (the server is the referee)
  startOnlineMatch(msg, net, profile) {
    this.net = net; this.myNetId = net.id; document.body.dataset.online = '1'; this.setMap(msg.mapId || 'society');
    this.clearPreview(); this.clearEntities(); this.setTime(msg.time); this.mode = 'match'; this.noiseEvents = []; this.tipSpot = null; this.finalTriggered = false; this.finalMode = false;
    this.matchStats = { startedAt: performance.now(), caughtOrder: [], winner: null, maxTeam: 1 };
    for (const p of msg.players) {
      const e = this.makeEntity('p' + p.id, p.name, p.profile, p.id === net.id); e.netId = p.id; e.role = p.role; e.team = p.role;
      if (p.id === net.id) this.me = e; else e.net = { tx: 0, ty: 0, tz: 0, tyaw: 0, speed: 0, pose: 'stand', mode: 'walk', inSnap: true, first: true };
      const sp = msg.spawn.find((s) => s.id === p.id); if (sp) { e.pos.set(sp.x, 0, sp.z); e.yaw = sp.yaw; } if (e.net) { e.net.tx = e.pos.x; e.net.tz = e.pos.z; e.net.tyaw = e.yaw; }
      this.entities.push(e); this.syncEntity(e, 0);
    }
    this.originalFinder = this.entities.find((e) => e.netId === msg.finderId);
    this.cam.yaw = Math.PI; this.cam.pitch = 0.36; this.cam.dist = 7.5; this.camDist = undefined;
    this.npcs.spawnVisual(); this.chupi.reset(); this.bots.reset(); this.resetWeather();
    this.map.lifts.forEach((L, i) => { L.status = ['out', 'ok', 'maint'][i]; this.world.updateLiftVisual(L); });
    this.hud.setToken(this.evToken); this.finalBoostLeft = 0; this.me.hintsLeft = 3; this.me.tipsLeft = 2; this.me.distLeft = 2; this.me.hintCd = 0; this.me.boostReady = false; this.netSendT = 0; this.waitingHide = false;
    this.hud.showGame(true); this.hud.setRoleBadge(this.me.role); this.refreshTeams();
    this.setPhase('countdown'); this.phaseT = 4.2; this.lastCount = 99;
    this.hud.banner(this.me.role === 'finder' ? 'YOU ARE THE FINDER!' : 'YOU ARE A HIDER!', this.me.role === 'finder' ? 'Count to 30 while everyone hides, then find them all!' : `${this.originalFinder.name} is the Finder. Run and hide!`, this.me.role === 'finder' ? '#ff7a00' : '#16c172', 3600);
    audio.setMusic(msg.time === 'night' ? 'night' : 'day'); audio.sfx('go'); this.hud.coach(this.me.role === 'finder' ? 'finder' : 'hider'); this.syncCameraNow();
  }
  netEntity(id) { return this.entities.find((e) => e.netId === id); }
  // Positions of everyone else come from the server (smoothed), never from this device.
  onSnap(d) {
    if (this.mode !== 'match' || !this.net) return;
    if (Math.abs(this.phaseT - d.pt) > 0.6) this.phaseT = d.pt; else this.phaseT += (d.pt - this.phaseT) * 0.3;
    if (d.n) this.npcs.onSnap(d.n);
    for (const e of this.entities) if (e.net) e.net.inSnap = false;
    for (const s of d.p) {
      const e = this.netEntity(s.i); if (!e || e === this.me) continue; const n = e.net;
      n.inSnap = true; n.tx = s.x; n.ty = s.y; n.tz = s.z; n.tyaw = s.r; n.speed = s.s; n.pose = s.po; n.mode = s.m;
      if (n.first) { e.pos.set(s.x, s.y, s.z); e.yaw = s.r; n.first = false; }
      if (s.h) { if (!e.hidden) e.hidden = { t: s.h.t, opt: { pose: s.h.pose }, spot: { kind: 'x' }, net: true }; e.hidden.t = s.h.t; e.hidden.opt.pose = s.h.pose; } else if (e.hidden?.net) e.hidden = null;
    }
  }
  stepNetEntity(e, dt) {
    const n = e.net, k = Math.min(1, dt * 12);
    if (n.inSnap) { e.pos.x += (n.tx - e.pos.x) * k; e.pos.y += (n.ty - e.pos.y) * k; e.pos.z += (n.tz - e.pos.z) * k; let d = n.tyaw - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 14); }
    e.speed = n.inSnap ? n.speed : 0; e.mode = n.mode; e.pose = e.hidden ? e.hidden.opt.pose : n.pose; e.noiseR = 0;
    if (e.mode !== 'sneak' && n.inSnap && e.speed > 3 && this.me && this.me.pos.distanceTo(e.pos) < 14 && (e.stepT = (e.stepT || 0) - dt) <= 0) { e.stepT = 0.5; if (e.mode === 'run' || e.mode === 'sprint' || e.role === 'finder') this.footstep(e); }
    this.syncEntity(e, dt);
  }
  sendInput(dt) {
    const me = this.me; this.netSendT -= dt; if (this.netSendT > 0 || me.hidden || me.lift || me.frozen || me.stun > 0 || !this.net.connected) return; this.netSendT = 1 / 15;
    this.net.send('in', { x: me.pos.x, y: me.pos.y, z: me.pos.z, yaw: me.yaw, mode: me.mode, crouch: me.crouch, fs: this.fixSeq || 0 });
  }
  onFix(d) { const me = this.me; if (!me || me.hidden) return; me.pos.set(d.x, d.y, d.z); if (d.yaw !== undefined) me.yaw = d.yaw; me.vy = 0; this.fixSeq = d.fs; this.syncCameraNow(); }
  onHideOk(d) {
    const me = this.me, spot = this.map.spotById[d.spot], opt = spot?.options.find((o) => o.id === d.opt); if (!spot || !opt || me.hidden) return;
    this.startHide(me, spot, opt, d);
  }
  onUnhideOk(d) { const me = this.me; if (!me.hidden) return; this.unhide(me, true); me.pos.set(d.x, d.y, d.z); this.fixSeq = d.fs; this.syncCameraNow(); }
  onCaught(d) {
    const h = this.netEntity(d.h), f = this.netEntity(d.by); if (!h || !f) return;
    h.pos.set(d.x, d.y, d.z); this.catchHider(h, f);
  }
  onOver(m) {
    this.seekElapsed = m.total; this.matchStats.maxTeam = m.maxTeam; this.matchStats.caughtOrder = m.order.map((o) => ({ h: o.h, by: o.by, t: o.t }));
    for (const p of m.players) { const e = this.netEntity(p.id); if (!e) continue; e.role = p.role; e.caught = p.caught; e.survived = p.survived; e.stats = { caught: p.tags, dist: p.dist, bestHide: p.bestHide, scolded: 0, switches: 0, hiddenTime: 0 }; }
    this.refreshTeams(); this.endMatch(m.reason);
  }
  showEmote(e, emoji) {
    if (!e) return; if (e.emoteSprite) { e.root.remove(e.emoteSprite); }
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#ff9f1c'; g.lineWidth = 7; g.stroke(); g.font = '72px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 72);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(1.2, 1.2, 1); sp.renderOrder = 9; sp.position.y = e.avatar.height + 1.25; e.root.add(sp); e.emoteSprite = sp;
    clearTimeout(e.emoteT); e.emoteT = setTimeout(() => { e.root.remove(sp); if (e.emoteSprite === sp) e.emoteSprite = null; t.dispose(); }, 2600);
  }
  leaveOnline() { this.net = null; delete document.body.dataset.online; this.fixSeq = 0; }

  // ================================================================ main loop
  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta()); this.time += dt;
    if (this.coarse && this.mode !== 'match' && (this._skip = !this._skip)) return;      // phones: menus and attract mode run at 30 fps so scrolling stays smooth
    this.tickWeather(dt); this.world.update(dt, this.camera.position);
    if (this.mode === 'menu') this.updateAttract(dt);
    else if (this.mode === 'avatar') this.updateAvatar(dt);
    else if (this.mode === 'cutscene') this.cutscene?.update(dt);
    else if (this.mode === 'match') { if (!this.paused) this.updateMatch(dt); else this.updateCamera(0); }
    this.updateParticles(dt);
    this.adaptQuality(dt);
    audio.listener(this.camera.position, this.cam.yaw);
    this.renderer.render(this.scene, this.camera);
  }
  // Graphics preset chosen in Settings (Low / Medium / High). The automatic quality guard below can still lower it further.
  setGraphics(level) {
    this.gfx = level; this.qLevel = 0; const dpr = window.devicePixelRatio || 1, mobile = matchMedia('(pointer:coarse)').matches;
    this.renderer.setPixelRatio(level === 'low' ? 1 : level === 'medium' ? Math.min(dpr, mobile ? 1.1 : 1.25) : Math.min(dpr, mobile ? 1.35 : 1.75));
    const sun = this.world.sun, size = level === 'high' ? 2048 : 1024; sun.castShadow = level !== 'low';
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); this.resize();
  }
  // Automatically lowers detail on slow phones/tablets so little kids never get a laggy game.
  adaptQuality(dt) {
    this.qAcc = (this.qAcc || 0) + 1; this.qT = (this.qT || 0) + dt; if (this.qT < (this.coarse ? 2 : 3)) return;
    const fps = this.qAcc / this.qT; this.qAcc = 0; this.qT = 0; this.qLevel = this.qLevel || 0;
    if (this.mode !== 'match') { this.qAcc = 0; this.qT = 0; return; }
    if (fps < (this.coarse ? 42 : 24) && this.qLevel < (this.coarse ? 4 : 3)) {
      this.qLevel++;
      if (this.qLevel === 1) this.renderer.setPixelRatio(1);
      if (this.qLevel === 2) { this.world.sun.shadow.mapSize.set(512, 512); this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null; }
      if (this.qLevel === 4 && this.coarse) this.renderer.setPixelRatio(0.8);
      if (this.qLevel === 3) { this.world.sun.castShadow = false; this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
      this.resize();
    }
  }
  updateAttract(dt) {
    this.attract.a += dt * 0.08; const a = this.attract.a, r = 56;
    this.camera.position.set(Math.sin(a) * r, 24 + Math.sin(a * 2) * 3, Math.cos(a) * r + 6); this.camera.lookAt(0, 3, -4);
  }
  updateAvatar(dt) {
    const a = this.previewActor; if (!a) return;
    this.previewSpin += dt * 0.7; a.root.rotation.y = this.previewSpin;
    this.previewJump = Math.max(0, this.previewJump - dt); const j = this.previewJump > 0 ? Math.abs(Math.sin((0.6 - this.previewJump) / 0.6 * Math.PI)) * 0.7 : 0;
    a.root.position.y = j; animate(a, dt, { pose: this.previewJump > 0 ? 'cheer' : 'wave', t: this.time });
    const asp = this.camera.aspect, D = 3.7, halfH = D * Math.tan((this.camera.fov * Math.PI) / 360), halfW = halfH * asp;
    const land = asp >= 1.25; const tx = land ? halfW * 0.4 : 0, ty = land ? 0.62 : 0.62 - halfH * 0.5;
    this.camera.position.set(0, 1.1, 14 + D); this.camera.lookAt(tx, ty, 14);
  }

  // ================================================================ match update
  updateMatch(dt) {
    const me = this.me;
    // phases & timer
    this.phaseT -= dt; const online = !!this.net;      // online: the server starts/ends every phase; we only count down for display
    if (this.phase === 'countdown') {
      const n = Math.ceil(this.phaseT); if (n !== this.lastCount && n > 0) { this.lastCount = n; audio.sfx('tick'); this.hud.countdown(n); }
      if (this.phaseT <= 0 && !online) { this.hud.countdown(null); this.beginHide(); }
    } else if (this.phase === 'hide') {
      if (me.role === 'finder') { this.hud.counting(30 - Math.floor(this.phaseT)); }
      if (this.phaseT <= 0 && !online) this.beginSeek();
    } else if (this.phase === 'seek') {
      this.seekElapsed += dt;
      if (this.phaseT <= 0 && !online) this.endMatch('time');
    }
    const live = this.phase === 'hide' || this.phase === 'seek';
    // input -> me
    this.handleInput(dt, live);
    if (live && me.role === 'hider') this.tickDanger(dt);
    if (live && this.coarse && me.role === 'finder' && this.phase === 'seek' && !me.frozen && me.stun <= 0) { this._autoT = (this._autoT || 0) - dt; if (this._autoT <= 0) { this._autoT = 0.3; if (this.findTagTarget(me)) this.finderAction(me); } }      // phones: no TAG button, you just run into them
    if (live && !this.net) this.tickChallenge(dt);
    this.timerWatch(dt); this.updateFinderPointer();
    // bots & npcs & ai director
    if (live && !this.net) { this.bots.update(dt); this.npcs.update(dt); this.chupi.update(dt); this.updateCatching(dt); }
    else if (this.net) { this.npcs.updateOnline(dt); this.chupi.sayCd -= dt; if (me.hintCd > 0) me.hintCd -= dt; if (live) this.sendInput(dt); }
    // per-entity physics / animation
    for (const e of this.entities) { if (e.net) this.stepNetEntity(e, dt); else this.stepEntity(e, dt, live); }
    this.updateNoiseEvents(dt);
    this.updateVisibility();
    this.updateCamera(dt);
    this.updateMarkers();
    this.hudTimer -= dt; if (this.hudTimer <= 0) { this.hudTimer = this.coarse ? 0.16 : 0.1; this.pushHud(); }
  }

  beginHide() {
    this.setPhase('hide'); this.phaseT = HIDE_TIME; this.hideTotal = HIDE_TIME; audio.setMusic('hide');
    this.hud.banner(this.me.role === 'finder' ? 'COUNTING...' : 'HIDE NOW!', this.me.role === 'finder' ? 'Eyes closed! Everyone is hiding.' : 'Find a hiding place before time runs out!', '#00b4d8', 2200);
    this.chupi.say(this.pick(COMMENTARY.start));
    this.entities.forEach((e) => { if (e.role === 'finder') e.frozen = true; });
    this.seekElapsed = 0; this.lastCatchAt = 0;
  }
  beginSeek() {
    this.setPhase('seek'); this.phaseT = SEEK_TIME; this.seekTotal = SEEK_TIME; this.seekElapsed = 0; this.lastCatchAt = 0; this._warned = {}; audio.setMusic(this.settings.time === 'night' ? 'night' : 'day');
    this.entities.forEach((e) => { e.frozen = false; });
    this.hud.counting(null);
    this.hud.banner(this.me.role === 'finder' ? 'READY OR NOT, HERE YOU COME!' : 'THE FINDER IS COMING!', this.me.role === 'finder' ? 'Find everyone! Use CHUPI hints!' : 'Stay hidden. Be quiet!', '#ff7a00', 2600);
    audio.sfx('whistle'); this.chupi.say(this.pick(COMMENTARY.seekStart)); this.chupi.onSeekStart();
    this.hiders().forEach((h) => { if (!h.hidden && h.human) this.hud.toast('⚠️ You are not hidden! Find cover!', 'warn'); });
  }

  pick(a) { return a[(Math.random() * a.length) | 0]; }

  // ---------------------------------------------------------------- input
  handleInput(dt, live) {
    const me = this.me, inp = this.input; if (!inp) return;
    // camera look
    const look = inp.consumeLook(), cc = this.camCfg; if (inp.rot) look.x += inp.rot * Math.min(dt, 0.05) * 2.2 / 0.0052 / Math.max(0.2, cc.sens); const P = this.lookPend; P.x += look.x * 0.0052 * cc.sens; P.y += look.y * 0.0042 * cc.sens * (cc.inv ? -1 : 1);
    if (inp.drag) { inp.glide.x = inp.glide.y = 0; } else if (inp.glide.x || inp.glide.y) { const g2 = inp.glide, dd = Math.min(dt, 0.05); P.x += g2.x * dd * 0.0052 * cc.sens; P.y += g2.y * dd * 0.0042 * cc.sens * (cc.inv ? -1 : 1); const f = Math.exp(-dd * 4.2); g2.x *= f; g2.y *= f; if (Math.hypot(g2.x, g2.y) < 10) g2.x = g2.y = 0; }   // after you let go the view keeps gliding a little, then settles
    const kk = 1 - Math.exp(-Math.min(dt, 0.05) * 17), ax = P.x * kk, ay = P.y * kk; P.x -= ax; P.y -= ay;      // rotation is eased out, never lost or snapped
    this.cam.yaw -= ax; this.cam.pitch = Math.max(0.02, Math.min(1.2, this.cam.pitch + ay));
    if (!live || me.frozen || me.stun > 0 || me.lift) { me.moveIntent = null; inp.consumeActions(); return; }
    const acts = inp.consumeActions();
    if (acts.has('crouch')) me.crouch = !me.crouch;
    if (me.hidden) {
      me.moveIntent = null;
      if (acts.has('interact') || acts.has('exit')) { if (this.net) this.net.send('unhide'); else this.unhide(me, true); }
      if (acts.has('tip')) this.chupi.tip(me);
      return;
    }
    const mv = inp.move(); const mag = Math.hypot(mv.x, mv.z);
    let mode = 'walk';
    if (mag > 0.05) { mode = me.crouch || mag < 0.35 ? 'sneak' : (inp.sprint() ? 'sprint' : (mag > 0.7 ? 'run' : 'walk')); }
    if (me.boost > 0) mode = mag > 0.05 ? 'sprint' : mode;
    me.mode = mode;
    if (mag > 0.05) {
      const s = Math.sin(this.cam.yaw), c = Math.cos(this.cam.yaw); const fx = -s, fz = -c, rx = c, rz = -s;
      const dx = fx * mv.z + rx * mv.x, dz = fz * mv.z + rz * mv.x; const l = Math.hypot(dx, dz) || 1;
      me.moveIntent = { x: dx / l, z: dz / l, mag: Math.min(1, mag) };
    } else me.moveIntent = null;
    if (acts.has('jump') && me.onGround) { me.vy = 7.4; me.onGround = false; audio.sfx('jump'); }
    if (acts.has('interact')) this.interact(me);
    if (acts.has('option')) this.chooseOption(me, acts.optionIndex);
    if (acts.has('tag')) this.finderAction(me);
    if (acts.has('hint') && me.role === 'finder') this.chupi.hint(me);
    if (acts.has('tip') && me.role === 'hider') this.chupi.tip(me);
    if (acts.has('distract') && me.role === 'hider') this.distract(me);
    if (acts.has('boost') && me.boostReady) { if (this.net) { this.net.send('boost'); me.boostReady = false; } me.boost = 7; this.hud.toast('⚡ ESCAPE BOOST! Run run run!', 'good'); audio.sfx('go'); }
  }

  // ---------------------------------------------------------------- stepping & physics for every entity
  stepEntity(e, dt, live) {
    if (e.stun > 0) e.stun -= dt; if (e.npcImmune > 0) e.npcImmune -= dt; if (e.boost > 0) e.boost -= dt; if (e.slow > 0) e.slow -= dt; if (e.tagAnim > 0) e.tagAnim -= dt;
    // hide transition
    if (e.hidden) {
      const h = e.hidden; h.t += dt; if (h.moveT < 1) { h.moveT = Math.min(1, h.moveT + dt / 0.35); const k = h.moveT * h.moveT * (3 - 2 * h.moveT); e.pos.lerpVectors(h.from, h.to, k); }
      e.stats.hiddenTime += dt; e.stats.bestHide = Math.max(e.stats.bestHide, h.t);
      e.speed = 0; e.pose = h.opt.pose; e.noiseR = 0;
    } else if (e.lift) {
      e.lift.t += dt; this.updateLift(e);
    } else {
      const frozen = e.frozen || e.stun > 0 || !live;
      let mi = null; if (frozen) { e.vx = e.vz = 0; }
      if (!frozen) mi = e.human ? e.moveIntent : e.botMove;
      if (!mi && e.human && !frozen && (e.vx || e.vz)) mi = { x: 0, z: 0, mag: 0, decel: true };
      let speed = 0;
      if (mi) {
        let sp = SPEEDS[e.mode] || SPEEDS.walk; if (e.human && e.role === 'finder' && !this.net) sp *= this.humanFinderMul('speed'); if (e.boost > 0) sp *= 1.55; if (e.slow > 0) sp *= 0.55; if (!e.human) sp *= e.botSpeedMul || 1;
        if (e.hasTailwind) sp *= 1.12;
        let vx = mi.x * sp * (mi.mag ?? 1), vz = mi.z * sp * (mi.mag ?? 1);
        if (e.human) { const rate = mi.decel ? 20 : 15, k = 1 - Math.exp(-dt * rate); e.vx = (e.vx || 0) + (vx - (e.vx || 0)) * k; e.vz = (e.vz || 0) + (vz - (e.vz || 0)) * k; if (Math.hypot(e.vx, e.vz) < 0.08 && mi.decel) e.vx = e.vz = 0; vx = e.vx; vz = e.vz; }   // natural start/stop
        const nx = e.pos.x + vx * dt, nz = e.pos.z + vz * dt;
        const ox = e.pos.x, oz = e.pos.z; e.pos.x = nx; e.pos.z = nz; this.physics.resolve(e.pos);
        speed = Math.hypot(e.pos.x - ox, e.pos.z - oz) / dt; e.stats.dist += speed * dt; if (e.human && speed < Math.hypot(vx, vz) * 0.5) { e.vx *= 0.5; e.vz *= 0.5; }   // sliding along walls, not pushing into them
        const ty = mi.decel ? e.yaw : Math.atan2(mi.x, mi.z); let d = ty - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 14);
        e.noiseR = speed > 0.6 ? (NOISE[e.mode] || 6) * this.weather.noiseMul : 0;
        // footsteps: others hear them spatially
        e.stepT = (e.stepT || 0) - dt * Math.min(1.6, speed / 3.6); if (e.stepT <= 0) { e.stepT = 0.5; if (e.human) this.footstep(e, true); else if (this.me && this.me.pos.distanceTo(e.pos) < 14 && (e.mode === 'run' || e.mode === 'sprint' || e.role === 'finder')) this.footstep(e); }
      } else e.noiseR = 0;
      e.speed = speed;
      // vertical
      const gy = this.physics.groundY(e.pos.x, e.pos.z, e.pos.y);
      if (e.onGround) { if (gy > e.pos.y) e.pos.y += Math.min(gy - e.pos.y, dt * 14); else e.pos.y = gy; if (gy < e.pos.y - 0.25) { e.onGround = false; e.vy = 0; } }
      else { e.vy -= 22 * dt; e.pos.y += e.vy * dt; if (e.pos.y <= gy && e.vy <= 0) { e.pos.y = gy; e.vy = 0; e.onGround = true; } }
      e.pose = e.tagAnim > 0 ? 'cheer' : e.stun > 0 ? 'scold' : (e.frozen && e.role === 'finder' ? 'count' : (e.crouch || e.mode === 'sneak') && speed < 0.2 && e.human ? 'crouch' : 'stand');
      if (e.mode === 'sneak' && speed > 0.3) e.pose = 'tiptoe';
      if (e.bot && e.bot.state === 'check' && e.role === 'finder') e.pose = 'search';
    }
    this.syncEntity(e, dt);
  }
  syncEntity(e, dt) {
    e.root.position.copy(e.pos); e.root.rotation.y = e.yaw;
    const crouchLike = e.pose === 'crouch' && !e.hidden;
    animate(e.avatar, dt || 0.016, { speed: e.speed, pose: e.pose, t: this.time, sneak: e.mode === 'sneak' });
    e.ring.material.color.set(e.role === 'finder' ? '#ff8a1f' : '#3ddc84'); e.ring.visible = !e.hidden;
    // label colour tracks team
    if (e.role === 'finder' && !e.finderMark) { e.finderMark = makeFinderMark(); e.root.add(e.finderMark); }
    if (e.role !== 'finder' && e.finderMark) { e.root.remove(e.finderMark); e.finderMark = null; }
    if (e.finderMark) { const k = this.time; e.finderMark.rotation.y = k * 2.6; e.finderMark.position.y = e.avatar.height + 1.1 + Math.sin(k * 4) * 0.13; }
    if (e.labelRole !== e.role) { e.labelRole = e.role; e.root.remove(e.label); e.label = makeLabel(e.role === 'finder' ? '🔶 ' + e.name : e.name, e.role === 'finder' ? '#ffb347' : '#ffffff'); e.label.position.y = e.avatar.height + 0.55; e.root.add(e.label); }
  }

  updateVisibility() {
    const me = this.me; if (!me) return;
    for (const e of this.entities) {
      if (e === me) { e.root.visible = true; e.label.visible = false; if (e.finderMark) e.finderMark.visible = false; continue; }
      const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z);
      let vis = true; if (e.net && !e.net.inSnap) { e.root.visible = false; e.label.visible = false; continue; }
      if (e.hidden) {
        const exposure = Math.max(0, Math.min(1, (e.hidden.t - 10) / 20));
        const r = (e.hidden.opt.pose === 'lie' ? 1.9 : 2.8) + exposure * 2.2;
        vis = me.role === 'finder' ? d < r : false;
      }
      e.root.visible = vis;
      e.label.visible = vis && (e.role === 'finder' ? true : (me.role === 'finder' && d < 16)) && !e.hidden;
      if (e.finderMark) e.finderMark.visible = vis && !e.hidden;
    }
  }

  // ---------------------------------------------------------------- hiding
  nearestSpot(e, maxD = 1.9) {
    let best = null, bd = 1e9; const roof = e.pos.y > 3;
    for (const s of this.map.spots) {
      const onRoof = s.level.startsWith('roof'); if (onRoof !== roof) continue;
      if (this.spotOccupied(s) && !e.human) continue;
      const d = rectDist(e.pos, s); if (d < maxD && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  spotOccupied(s) { return this.entities.some((e) => e.hidden && e.hidden.spot === s); }
  hidePos(spot, opt, from) { const p = hidePosShared(spot, opt, from, this.physics); return new THREE.Vector3(p.x, p.y, p.z); }
  startHide(e, spot, opt, srv) {
    if (e.hidden) return;
    const to = srv ? new THREE.Vector3(srv.to.x, srv.to.y, srv.to.z) : this.hidePos(spot, opt, e.pos);
    e.hidden = { spot, opt, from: e.pos.clone(), to, entry: e.pos.clone(), t: 0, moveT: 0 };
    e.lastSpot = spot; e.stats.switches++;
    const dx = spot.x - e.pos.x, dz = spot.z - e.pos.z; if (opt.type !== 'fixed') e.yaw = Math.atan2(dx, dz);
    if (e.human) { this.lastHideKind = spot.kind; this.challengeEvent('hide', spot); }
    if (e.human) { audio.sfx('hide'); if (opt.sfx) audio.sfx(opt.sfx, { x: to.x, y: 1, z: to.z }); this.hud.setPrompt(null); this.hud.toast(`🤫 ${opt.label.replace('Hide ', 'Hiding ')}`, 'info'); }
    if (spot.zone) { const zn = this.map.zones.find((z) => z.id === spot.zone); if (zn && zn.risk !== 'medium' && e.human) this.hud.toast('⚠️ Risky spot! Grown-ups may notice.', 'warn'); }
    this.chupi.onHide(e);
  }
  unhide(e, play) {
    if (!e.hidden) return; const h = e.hidden; e.hidden = null;
    // step out to the side we came from if free
    const ex = h.entry.clone(); if (this.physics.inside(ex.x, ex.z, ex.y, 0.2)) { const [fx, fz] = this.physics.nearestFree(h.to.x, h.to.z); ex.x = fx; ex.z = fz; }
    e.pos.copy(h.to.distanceTo(ex) > 0.1 ? ex : h.to); e.pos.y = Math.max(e.pos.y, this.physics.groundY(e.pos.x, e.pos.z, h.entry.y)); e.pose = 'stand'; e.onGround = true;
    if (play && e.human) { audio.sfx('unhide'); this.hud.setHidden(null); }
  }
  forceOut(e) { if (e.hidden) { this.unhide(e, true); } }

  // ---------------------------------------------------------------- interaction (hide / lifts)
  currentInteractions(e) {
    if (e.hidden || e.lift) return null;
    // lifts first (they are small targets and must never be masked by a hiding spot)
    const roof = e.pos.y > 3;
    for (const b of this.map.blocks) {
      const L = b.liftObj;
      if (!roof) { if (Math.hypot(e.pos.x - L.x, e.pos.z - (b.z1 + 1.6)) < 1.7) return { kind: 'lift', lift: L, block: b, dir: 'up' }; }
      else { const sr = b.stairRoom; if (e.pos.x > b.x0 && e.pos.x < b.x1 && Math.hypot(e.pos.x - sr.x, e.pos.z - (sr.z + sr.d / 2 + 1.1)) < 1.7) return { kind: 'lift', lift: L, block: b, dir: 'down' }; }
    }
    if (e.role === 'hider') { const s = this.nearestSpot(e); if (s) return { kind: 'hide', spot: s, options: s.options }; }
    else { const s = this.nearestSpot(e, 2.2); if (s) return { kind: 'search', spot: s }; }
    return null;
  }
  interact(e) {
    const it = this.currentInteractions(e); if (!it) return;
    if (it.kind === 'hide') { if (it.options.length === 1) this.requestHide(e, it.spot, it.options[0]); else this.hud.promptRefresh(); }
    else if (it.kind === 'search') this.finderAction(e);
    else if (it.kind === 'lift') this.useLift(e, it);
  }
  chooseOption(e, i) {
    const it = this.currentInteractions(e); if (!it || it.kind !== 'hide') return; const o = it.options[i]; if (o) this.requestHide(e, it.spot, o);
  }
  requestHide(e, spot, opt) { if (this.net) { if (!e.hidden) this.net.send('hide', { spot: spot.id, opt: opt.id }); } else this.startHide(e, spot, opt); }
  useLift(e, it) {
    const L = it.lift;
    if (L.status !== 'ok') { this.hud.toast(`🛗 ${L.status === 'maint' ? 'Lift under maintenance' : L.status === 'out' ? 'Lift out of service' : 'Lift stopped'} — use the stairs!`, 'warn'); audio.sfx('warn'); return; }
    e.lift = { t: 0, dir: it.dir, block: it.block, done: false }; if (e.human) audio.sfx('lift'); if (this.net) this.net.send('lift', { block: it.block.id, dir: it.dir });
  }
  updateLift(e) {
    const l = e.lift, b = l.block;
    if (!l.done && l.t > 1.2) {
      l.done = true;
      if (l.dir === 'up') { const sr = b.stairRoom; e.pos.set(sr.x, ROOF_Y, sr.z + sr.d / 2 + 1.1); } else { e.pos.set(b.liftObj.x, 0, b.z1 + 1.9); }
      e.yaw = Math.PI; e.onGround = true;
    }
    if (e.human) this.fade = l.t < 0.6 ? l.t / 0.6 : l.t > 1.2 ? Math.max(0, 1 - (l.t - 1.2) / 0.6) : 1;
    if (l.t > 1.9) { e.lift = null; this.fade = 0; }
  }

  // ---------------------------------------------------------------- catching (Finder team)
  finderAction(me) {
    if (me.role !== 'finder' || this.phase !== 'seek') { if (me.role === 'finder' && this.phase === 'hide') this.hud.toast('Keep counting! 🙈', 'info'); return; }
    me.tagAnim = 0.55;
    if (this.net) { this.net.send('tag'); return; }
    const target = this.findTagTarget(me);
    if (target) { this.catchHider(target, me); return; }
    // peek into the nearest hiding spot
    const s = this.nearestSpot(me, 2.2);
    if (s) { this.hud.toast(`🔎 Nobody in the ${s.name.toLowerCase()}...`, 'info'); audio.sfx('pop'); this.burst(new THREE.Vector3(s.x, 1, s.z), '#ffffff', 6); }
    else this.hud.toast('Get closer to someone or a hiding spot!', 'info');
  }
  findTagTarget(f) {
    let best = null, bd = 1e9;
    for (const h of this.hiders()) {
      if (Math.abs(h.pos.y - f.pos.y) > 2.5 || h.lift) continue;
      const d = Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z);
      const exposure = h.hidden ? Math.max(0, Math.min(1, (h.hidden.t - 10) / 20)) : 0;
      const reach = (h.hidden ? (h.hidden.opt.pose === 'lie' ? 1.5 : 1.8) + exposure * 0.8 : 2.4) * (f.human && !this.net ? this.humanFinderMul('reach') : 1);
      if (d < reach && d < bd) { bd = d; best = h; }
    }
    return best;
  }
  updateCatching(dt) {
    if (this.phase !== 'seek') return;
    // proximity auto-tag for visible hiders (makes it easy for little kids who are Finders)
    for (const f of this.finders()) {
      if (f.frozen || f.stun > 0) continue;
      if (f.human) {
        for (const h of this.hiders()) { if (!h.hidden && !h.lift && Math.abs(h.pos.y - f.pos.y) < 2 && Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z) < 1.3) { this.catchHider(h, f); break; } }
      }
    }
  }
  catchHider(h, f) {
    if (h.role !== 'hider') return;
    if (h.hidden?.entry) this.unhide(h, false); h.hidden = null; h.role = 'finder'; h.team = 'finder'; h.caught = true; h.caughtAt = this.seekElapsed; h.survived = this.seekElapsed; f.stats.caught++; f.tagAnim = 0.9; h.stun = 0.8; h.hidden = null; h.pose = 'stand';
    this.lastCatchAt = this.seekElapsed; this.matchStats.caughtOrder.push({ h: h.name, by: f.name, t: this.seekElapsed }); this.matchStats.maxTeam = Math.max(this.matchStats.maxTeam, this.finders().length);
    this.burst(h.pos.clone().add(new THREE.Vector3(0, 1, 0)), '#ffd23f', 22);
    audio.sfx('tag', { x: h.pos.x, y: 1, z: h.pos.z });
    audio.sfx(h.human ? 'caughtyou' : f.human ? 'gotcha' : 'alert'); if (h.human || f.human) navigator.vibrate?.([40, 30, 60]);
    if (f.human) this.challengeEvent('catch', f);                 // everybody hears a different alert depending on who was caught
    this.hud.toast(`🎉 ${h.name} has been caught by ${f.name}!`, 'catch');
    this.refreshTeams();
    if (h.human) { this.hud.banner('YOU ARE CAUGHT! 😆', 'You joined the Finder team! Help find the rest!', '#ff7a00', 3200); this.hud.setRoleBadge('finder'); this.hud.coach('finder'); h.hintsLeft = 2; h.hintCd = 0; }
    else if (this.me.role === 'hider') this.hud.banner('TAGGED!', `${h.name} joined the Finder team`, '#ff7a00', 1400);
    else this.hud.banner('TAGGED! 🎯', `${h.name} joins your team!`, '#16c172', 1400);
    this.chupi.onCatch(h, f); this.bots.onCatch?.(h, f);
    if (this.net) return;                                   // online: the server decides when the match ends
    const left = this.hiders().length;
    if (left === 0) this.endMatch('allcaught');
    else if (left === 1 && !this.finalTriggered) this.triggerFinal();
  }
  triggerFinal() {
    this.finalTriggered = true; const last = this.hiders()[0];
    this.hud.banner('⭐ FINAL SURVIVOR ⭐', last === this.me ? 'You are the last Hider! Survive until time runs out!' : `${last.name} is the last Hider!`, '#8338ec', 3600);
    this.phaseT = Math.min(this.phaseT, 45); this.seekTotal = Math.max(this.seekElapsed + this.phaseT, 1); this.finalMode = true;
    audio.setMusic('final'); audio.sfx('bell'); this.hud.vignette('final');
    last.boostReady = true; if (last.human) { this.hud.toast('⚡ You can use ESCAPE BOOST once!', 'good'); }
    else last.boost = 4;
    this.finders().forEach((f) => { f.hintsLeft = (f.hintsLeft || 0) + 2; });
    this.chupi.say(this.pick(COMMENTARY.final), true);
  }
  endMatch(reason) {
    if (this.phase === 'over') return; this.setPhase('over');
    const survivors = this.hiders(); const me = this.me;
    survivors.forEach((h) => { h.survived = this.seekElapsed; });
    const hidersWin = reason === 'time' && survivors.length > 0;
    this.matchStats.winner = hidersWin ? 'hiders' : 'finders';
    audio.setMusic('off'); this.hud.vignette(null); this.hud.counting(null); this.hud.setChallenge(null); this.hud.setPtr(null); this.recordCoach();
    const iWon = hidersWin ? me.role === 'hider' : me.role === 'finder';
    // EVENT TOKEN for the next match: surviving Hiders if the Hiders won, otherwise the Finder who caught the most (same rule as online)
    if (!this.net) { const top = Math.max(...this.entities.map((e) => e.stats.caught || 0)); const earned = hidersWin ? me.role === 'hider' && !me.caught : (me.stats.caught || 0) > 0 && (me.stats.caught || 0) >= top; try { localStorage.setItem('cc_token', earned ? '1' : '0'); } catch (e) { /* private mode */ } }
    this.evToken = 0; this.hud.setToken(0);
    audio.sfx(iWon ? 'win' : 'lose');
    this.mode = 'match';
    setTimeout(() => this.showResults(reason, hidersWin, iWon), 1800);
    this.hud.banner(hidersWin ? 'TIME IS UP!' : 'EVERYONE CAUGHT!', hidersWin ? 'The Hiders win!' : 'The Finder team wins!', hidersWin ? '#16c172' : '#ff7a00', 1800);
    this.entities.forEach((e) => { e.frozen = true; e.pose = 'cheer'; });
  }
  showResults(reason, hidersWin, iWon) {
    const ents = this.entities; const hiderCandidates = ents.filter((e) => e.survived > 0 || !e.caught);
    const total = this.seekElapsed;
    const lastSurvivor = [...ents].filter((e) => e !== this.originalFinder).sort((a, b) => (b.caught ? b.survived : total + 1) - (a.caught ? a.survived : total + 1))[0];
    const bestFinder = [...ents].sort((a, b) => b.stats.caught - a.stats.caught)[0];
    const stats = {
      iWon, hidersWin, reason, total: Math.round(total), me: this.me,
      winnerNames: hidersWin ? this.hiders().map((h) => h.name) : this.finders().map((f) => f.name),
      caught: this.matchStats.caughtOrder.length, longest: lastSurvivor, bestFinder: bestFinder.stats.caught > 0 ? bestFinder : null,
      fun: this.funFacts(), order: this.matchStats.caughtOrder, players: ents.map((e) => ({ name: e.name, profile: e.profile, role: e.role, caught: e.caught, survived: Math.round(e.caught ? e.survived : total), tags: e.stats.caught })),
    };
    this.hud.showResults(stats);
  }
  funFacts() {
    const me = this.me, e = [...this.entities]; const far = e.sort((a, b) => b.stats.dist - a.stats.dist)[0]; const sc = e.sort((a, b) => b.stats.scolded - a.stats.scolded)[0];
    const facts = [`🏃 ${far.name} ran ${Math.round(far.stats.dist)} metres!`, `🤫 Longest hide: ${Math.max(...this.entities.map((x) => Math.round(x.stats.bestHide)))} seconds`, `👥 Biggest Finder team: ${this.matchStats.maxTeam}`];
    if (sc.stats.scolded > 0) facts.push(`🗣️ ${sc.name} got scolded ${sc.stats.scolded} time${sc.stats.scolded > 1 ? 's' : ''} by grown-ups!`);
    return facts;
  }

  // ---------------------------------------------------------------- abilities
  distract(me) {
    if (this.net) { if (me.distLeft <= 0) this.hud.toast('No more 🔔 left!', 'warn'); else this.net.send('distract'); return; }
    if (me.distLeft <= 0) { this.hud.toast('No more 🔔 left!', 'warn'); return; }
    me.distLeft--; const a = me.yaw; const p = { x: me.pos.x + Math.sin(a) * 9, y: 1, z: me.pos.z + Math.cos(a) * 9 };
    const q = this.physics.nearestFree(p.x, p.z); p.x = q[0]; p.z = q[1];
    audio.sfx('object', p); this.emitNoise(new THREE.Vector3(p.x, 0, p.z), 16, 'distract', me); this.hud.toast('🔔 Plink! A sound far away... sneaky!', 'good');
  }
  emitNoise(pos, r, kind, source) {
    this.noiseEvents.push({ pos: pos.clone(), r, t: 0, kind, source, heardBy: new Set() });
    if (this.me?.role === 'finder' && pos.distanceTo(this.me.pos) < r + 12) {
      const label = this.areaName(pos);
      if (kind !== 'distract') this.hud.toast(`👂 You hear a noise near ${label}!`, 'info');
      else this.hud.toast(`👂 A mysterious sound near ${label}!`, 'info');
      audio.sfx('object', { x: pos.x, y: 1, z: pos.z });
    }
  }
  updateNoiseEvents(dt) { this.noiseEvents.forEach((n) => { n.t += dt; }); this.noiseEvents = this.noiseEvents.filter((n) => n.t < 12); }
  areaName(p) {
    if (p.y > 3) { const b = this.map.blocks.find((bl) => p.x > bl.x0 && p.x < bl.x1 && p.z > bl.z0 && p.z < bl.z1); return b ? `the ${b.name} terrace` : 'the terrace'; }
    const LM = LANDMARKS_BY_MAP[this.map.id] || LANDMARKS; let best = null, bd = 1e9; for (const l of LM) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < bd) { bd = d; best = l; } }
    return bd < 16 ? `the ${best.n}` : this.map.id === 'society' ? 'the courtyard' : this.map.id === 'school' ? 'the school grounds' : 'the warehouse yard';
  }

  // ---------------------------------------------------------------- camera
  syncCameraNow() { this.updateCamera(1); }
  updateCamera(dt) {
    const me = this.me; if (!me) return;
    if (this.finalMode) { /* slight zoom tension */ }
    const tx = me.pos.x, ty = me.pos.y + (me.hidden ? 0.9 : 1.55), tz = me.pos.z;
    this.camLook.x += (tx - this.camLook.x) * Math.min(1, dt * 12); this.camLook.y += (ty - this.camLook.y) * Math.min(1, dt * 10); this.camLook.z += (tz - this.camLook.z) * Math.min(1, dt * 12);
    if (dt >= 1) this.camLook.set(tx, ty, tz);
    const pitch = this.cam.pitch, dist0 = this.cam.dist * (me.crouch ? 0.9 : 1);
    const dirx = Math.sin(this.cam.yaw) * Math.cos(pitch), diry = Math.sin(pitch), dirz = Math.cos(this.cam.yaw) * Math.cos(pitch);
    let dist = dist0;
    for (; dist > 1.4; dist -= 0.4) {
      const cx = this.camLook.x + dirx * dist, cy = this.camLook.y + diry * dist + 0.2, cz = this.camLook.z + dirz * dist;
      if (cy < 0.5) { continue; }
      let hit = false; for (const o of this.map.obs) { if (o.tag === 'rail' || o.tag === 'tree' || o.tag === 'bush' || o.tag === 'lamp') continue; if (cy > o.y0 - 0.2 && cy < o.y1 && cx > o.x0 - 0.3 && cx < o.x1 + 0.3 && cz > o.z0 - 0.3 && cz < o.z1 + 0.3) { hit = true; break; } }
      if (!hit) break;
    }
    this.camDist = this.camDist === undefined ? dist : this.camDist + (dist - this.camDist) * Math.min(1, dt * (dist < this.camDist ? 20 : 4));
    const d = this.camDist;
    this.camera.position.set(this.camLook.x + dirx * d, Math.max(0.6, this.camLook.y + diry * d + 0.2), this.camLook.z + dirz * d);
    this.camera.lookAt(this.camLook.x, this.camLook.y + 0.1, this.camLook.z);
    const fk = Math.max(0, Math.min(1, (me.speed - 5) / 3)) * 5; this.fovK += (fk - this.fovK) * Math.min(1, Math.max(dt, 0.016) * 4);   // gentle zoom-out while sprinting
    if (Math.abs(this.camera.fov - (this.baseFov + this.fovK)) > 0.05) { this.camera.fov = this.baseFov + this.fovK; this.camera.updateProjectionMatrix(); }
  }

  // ---------------------------------------------------------------- hud
  updateMarkers() {
    const me = this.me, show = this.mode === 'match' && me && me.role === 'hider' && !me.hidden && (this.phase === 'hide' || this.phase === 'seek');
    const roof = me ? me.pos.y > 3 : false;
    for (const m of this.spotMarkers) {
      let v = false;
      if (show) {
        const onRoof = m.spot.level.startsWith('roof');
        if (onRoof === roof) { const d = Math.hypot(m.spot.x - me.pos.x, m.spot.z - me.pos.z); v = d < 13 && !this.spotOccupied(m.spot); }
      }
      const tip = this.tipSpot === m.spot && this.time < this.tipT;
      m.sp.visible = v || (tip && show);
      if (m.sp.visible) { const s = tip ? 1.8 + Math.sin(this.time * 8) * 0.25 : 1.05 + Math.sin(this.time * 4 + m.baseY) * 0.12; m.sp.scale.set(s, s, 1); m.sp.position.y = m.baseY + Math.sin(this.time * 3 + m.spot.x) * 0.12; m.sp.material.opacity = tip ? 1 : 0.88; }
    }
  }
  refreshTeams() {
    this.hud.setTeams(this.finders().map((e) => ({ name: e.name, me: e === this.me, profile: e.profile })), this.hiders().map((e) => ({ name: e.name, me: e === this.me, profile: e.profile })), this.entities.length);
  }
  pushHud() {
    const me = this.me; if (!me) return;
    const zn = zoneAt(this.map, me.pos.x, me.pos.z, me.pos.y);
    this.hud.setRisk(me.hidden && false ? null : zn);
    const it = me.role === 'hider' || me.role === 'finder' ? this.currentInteractions(me) : null;
    this.hud.setPrompt(it, me);
    if (me.hidden) { const t = me.hidden.t; this.hud.setHidden({ t, meter: Math.max(0, Math.min(1, (t - 10) / 20)), label: me.hidden.opt.label, breath: me.breathInfo }); } else this.hud.setHidden(null);
    const label = this.phase === 'hide' ? 'HIDE TIME' : this.phase === 'seek' ? (this.finalMode ? 'FINAL!' : 'SEEK TIME') : '';
    this.hud.setTimer(label, Math.max(0, this.phaseT), this.phase, this.phase === 'hide' ? this.hideTotal : this.seekTotal);
    this.hud.setAbilities({ role: me.role, hints: me.hintsLeft, hintCd: Math.max(0, me.hintCd), tips: me.tipsLeft, dist: me.distLeft, boost: me.boostReady, phase: this.phase, mode: me.mode, crouch: me.crouch, frozen: me.frozen });
    if (!this.coarse || (this._mmN = ((this._mmN || 0) + 1) % 2) === 0) this.hud.minimap?.(this);
    this.hud.setPlayersCount(this.entities.length);
  }

  // ---------------------------------------------------------------- particles
  burst(pos, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 + Math.random() * 0.08), new THREE.MeshBasicMaterial({ color: i % 3 ? color : '#ffffff' }));
      m.position.copy(pos); this.scene.add(m);
      this.particles.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6), life: 0.9 + Math.random() * 0.4 });
    }
  }
  updateParticles(dt) {
    for (const p of this.particles) { p.life -= dt; p.v.y -= 12 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 8; p.m.scale.setScalar(Math.max(0.01, p.life)); }
    this.particles = this.particles.filter((p) => { if (p.life <= 0) { this.scene.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); return false; } return true; });
  }
  get rainOn() { return this.weather.raining; }
  // footstep sound that matches the ground (grass, tile, wood, concrete...) and puddles
  // A Hider's heartbeat speeds up as the Finder gets close; hiding kids can HOLD THEIR BREATH (V / button) to stay extra hidden for a few seconds.
  tickDanger(dt) {
    const me = this.me; let near = 99; for (const f of this.finders()) { if (f === me || Math.abs(f.pos.y - me.pos.y) > 3) continue; near = Math.min(near, Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z)); }
    if (!this.finalMode) { const want = this.phase === 'seek' && near < 10 ? 'tense' : null; if (want !== this._vig) { this._vig = want; this.hud.vignette(want); } }
    if (this.phase === 'seek' && near < 14) { this.heartT = (this.heartT ?? 0) - dt; if (this.heartT <= 0) { this.heartT = 0.32 + 0.75 * (near / 14); audio.sfx('heart'); } }
    const h = me.hidden;
    if (!h || this.net) { me.breathInfo = null; return; }
    if (h.air === undefined) { h.air = 1; h.lock = 0; h.holding = false; }
    const want = this.input.holdingBreath() && h.lock <= 0 && h.air > 0;
    if (want) { h.air = Math.max(0, h.air - dt / 3.2); if (!h.holding) audio.sfx('inhale'); h.holding = true; if (h.air === 0) { h.holding = false; h.lock = 2; audio.sfx('gasp'); this.hud.toast('😮‍💨 Phew! Out of breath — wait a moment', 'info'); } }
    else { if (h.holding) h.holding = false; h.lock = Math.max(0, h.lock - dt); h.air = Math.min(1, h.air + dt / 6); }
    me.breathInfo = { air: h.air, holding: h.holding, danger: this.phase === 'seek' && near < 10 };
  }
  // ---------------------------------------------------------------- levels + Smart Coach (rule-based AI, runs on this device)
  humanFinderMul(what) {
    const L = LEVELS[this.difficulty] || LEVELS.normal, base = what === 'speed' ? L.speed : L.reach, a = this.coach.adj;
    return Math.max(0.75, Math.min(1.35, base * (1 - a * 0.5)));
  }
  startCoach() {
    const c = this.coach, me = this.me; if (this.net) return; const L = LEVELS[this.difficulty] || LEVELS.normal;
    const kinds = [...new Set(this.map.spots.map((s) => s.kind))].filter((k) => k !== 'center').slice(0, 14);
    const role = this.humanFinder ? 'finder' : 'hider'; const ch = c.make(role, kinds, this.seekTotal || 180);
    this.hud.setChallenge({ ...ch, stars: c.d.stars });
    const note = c.note(role); this.hud.toast(`${L.emoji} ${L.name} level${note ? ' · 🤖 ' + note : ''}`, 'good');
  }
  challengeEvent(type, x) {
    const c = this.coach.ch; if (!c || c.done || c.failed) return;
    if (type === 'hide' && c.type === 'kind' && x.kind === c.kind) this.challengeDone();
    if (type === 'catch' && this.humanFinder) {
      const me = this.me;
      if (c.type === 'fast') { if (this.seekElapsed <= c.target) this.challengeDone(); else c.failed = true; }
      if (c.type === 'catch') { c.prog = me.stats.caught; if (c.prog >= c.target && this.seekElapsed <= c.limit) this.challengeDone(); }
    }
  }
  challengeDone() {
    const c = this.coach.ch; if (!c || c.done) return; c.done = true; const n = this.coach.star();
    this.hud.banner('CHALLENGE DONE! ⭐', c.text, '#ffb703', 2200); audio.sfx('chime'); audio.sfx('win'); this.hud.setChallenge({ ...c, stars: n });
  }
  tickChallenge(dt) {
    const c = this.coach.ch, me = this.me; if (!c || c.done || c.failed) return; this._chT = (this._chT || 0) - dt;
    if (this.phase === 'seek') {
      if (c.type === 'survive' && me.role === 'hider') { c.prog = this.seekElapsed; if (c.prog >= c.target) return this.challengeDone(); }
      if (c.type === 'survive' && me.role !== 'hider') c.failed = true;
      if (c.type === 'breath' && me.breathInfo?.holding && me.breathInfo.danger) { c.prog += dt; if (c.prog >= c.target) return this.challengeDone(); }
      if (c.type === 'fast' && this.seekElapsed > c.target) c.failed = true;
      if (c.type === 'catch' && this.seekElapsed > c.limit) c.failed = true;
    }
    if (this._chT <= 0) { this._chT = 0.3; this.hud.setChallenge({ ...c, stars: this.coach.d.stars }); }
  }
  recordCoach() {
    if (this.net || !this.me) return; const me = this.me, T = Math.max(1, this.seekTotal || 180); let role, p, secs;
    if (this.humanFinder) { role = 'finder'; p = Math.min(1, (me.stats.caught || 0) / Math.max(1, this.entities.length - 1)); secs = this.seekElapsed; }
    else { role = 'hider'; secs = me.caught ? me.survived : this.seekElapsed; p = Math.min(1, secs / T); }
    this.coach.record({ role, p, secs: Math.round(secs), level: this.difficulty, kind: role === 'hider' ? this.lastHideKind : null });
  }
  // timer helper: spoken/visible time warnings, ticking in the last 10 s
  timerWatch() {
    if (this.phase !== 'seek') return; const left = this.phaseT;
    for (const m of [60, 30, 10]) if (left <= m && left > m - 3 && !this._warned[m]) { this._warned[m] = 1; const n = this.hiders().length; this.hud.toast(`⏰ ${m} seconds left!`, 'warn'); this.chupi.say(this.me.role === 'finder' ? `${m} seconds left! ${n} kid${n === 1 ? '' : 's'} still hiding. Hurry!` : `${m} seconds left! ${n === 1 ? 'You are the last one!' : n + ' kids are still free.'} Hold on!`); audio.sfx('warn'); }
    const s = Math.ceil(left); if (s <= 10 && s > 0 && s !== this._lastSec) { this._lastSec = s; audio.sfx('tick'); }
  }
  // an arrow on the screen edge pointing to the Finder (with distance) when they are out of view
  updateFinderPointer() {
    const me = this.me; if (!me || (this.phase !== 'seek' && this.phase !== 'hide') || me.role === 'finder') return this.hud.setPtr(null);
    let best = null, bd = 1e9; for (const f of this.finders()) { const d = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z); if (d < bd) { bd = d; best = f; } }
    if (!best) return this.hud.setPtr(null);
    const v = new THREE.Vector3(best.pos.x, best.pos.y + (best.avatar.height || 1.3) + 0.6, best.pos.z).project(this.camera);
    if (v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.85 && bd < 45) return this.hud.setPtr(null);
    let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -y; } const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x = (x / m) * 0.86; y = (y / m) * (y < 0 ? 0.62 : 0.8);
    this.hud.setPtr({ x: (x * 0.5 + 0.5) * 100, y: (1 - (y * 0.5 + 0.5)) * 100, rot: Math.atan2(x, y), text: `${best.name.replace(/^🔶 /, '')} · ${Math.round(bd)} m` });
  }
  footstep(e, own = false) {
    const p = e.pos, sf = surfaceAt(this.map, p.x, p.z), wet = this.weather.wet > 0.25; const pud = this.weather.wet > 0.35 && this.world.puddles?.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.3);
    audio.footstep(sf, own ? null : { x: p.x, y: 0.3, z: p.z }, { soft: e.mode === 'sneak', wet, puddle: pud, run: e.mode === 'run', sprint: e.mode === 'sprint' });
    if (own && e.mode === 'sprint') { e.sprintT = (e.sprintT || 0) + 0.5; if (e.sprintT > 6) { e.sprintT = 0; audio.sfx('pant'); } } else if (own) e.sprintT = Math.max(0, (e.sprintT || 0) - 0.25);
    if (e.role === 'finder' && !own) audio.sfx('jingle', { x: p.x, y: 1, z: p.z });      // the Finder wears jingle bells: you can hear them coming
  }
  resetWeather() { this.weather.reset(); this.world.setWeather(this.weather); this.world.setPowerCut(false); audio.setWeather(this.weather); }
  // SOLO: start a weather event (online, the server does this and tells everyone)
  weatherEvent(kind) {
    const W = this.weather; if ((kind === 'rain' && W.tr) || (kind === 'wind' && W.tw) || (kind === 'power' && !W.power)) return false;
    W.start(kind); const sub = { rain: 'Footsteps are harder to hear!', wind: 'A windy gust covers small sounds!', power: 'The lights flicker off for a moment!' }[kind];
    this.hud.eventBanner(EVENTS[kind], sub); this.chupi.say(kind === 'rain' ? 'Rain mode! Footsteps are harder to hear!' : kind === 'wind' ? 'A big gust of wind! Sneaky sounds are covered.' : 'Power cut! It is dark for a few seconds.'); audio.weatherStart(kind); return true;
  }
  tickWeather(dt) {
    const ended = this.weather.update(dt);
    if (ended.length && !this.net) this.hud.toast(ended.includes('rain') ? '🌤️ The rain stopped.' : ended.includes('wind') ? '🍃 The wind calmed down.' : '💡 The lights are back!', 'info');
    this.world.setWeather(this.weather); audio.setWeather(this.weather);
    if (this.me && this.mode === 'match' && (this.envT = (this.envT || 0) - dt) <= 0) { this.envT = 0.25; audio.setEnv(indoorAt(this.map, this.me.pos.x, this.me.pos.z)); }
  }
  // EVENT TOKEN (the previous round's winner): one small fair event per round
  useToken(ev) {
    if (!(this.evToken > 0) || this.phase !== 'seek') { this.hud.toast('The token works during the search time!', 'warn'); return; }
    if (this.net) { this.net.send('token', { ev }); return; }
    if (this.settings.events === false || this.phaseT < 20) { this.hud.toast('Not right now — try again in a moment!', 'warn'); return; }
    const ok = ev === 'rain' || ev === 'wind' ? this.weatherEvent(ev) : this.npcs.trigger(ev); if (!ok) { this.hud.toast('That event is already happening!', 'warn'); return; }
    this.evToken = 0; this.hud.setToken(0); this.hud.toast(`🎟️ You used the Event Token: ${({ rain: 'Rain 🌧️', wind: 'Wind 🌬️', distraction: 'Distraction 📣', patrol: 'Grown-up round 🚶' })[ev]}!`, 'info');
  }
}
