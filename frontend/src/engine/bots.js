// Computer-controlled kids (so the game is fully playable alone).
// FAIR PLAY: bots follow the same rules as the player. They only SEE what is in front of them with a clear line of sight,
// only HEAR noise inside its radius, and never read a hidden kid's coordinates. Hiding spots, zones and routes are public map knowledge.
import * as THREE from 'three';
import { rectDist } from './physics.js';
import { LEVELS } from '../../../shared/levels.js';

// Six personalities. Each one changes how a bot hides, moves and searches.
export const PERSONAS = {
  smart:    { name: 'Smart Bot',      emoji: '🧠', speed: 1.0,  vision: 1.0,  hear: 1.0, check: 1.0,  roof: 1.0, quiet: 0,   risk: 0,   obvious: 0, detour: 0.15, distract: 0, reloc: 1.3, strategic: 1.0 },
  fast:     { name: 'Fast Bot',       emoji: '⚡', speed: 1.12, vision: 1.0,  hear: 0.9, check: 0.95, roof: 0.9, quiet: 0,   risk: 0,   obvious: 0, detour: 0,    distract: 0, reloc: 1.8, strategic: 0.5, flee: 12 },
  sneaky:   { name: 'Sneaky Bot',     emoji: '🤫', speed: 0.97, vision: 0.95, hear: 1.2, check: 1.0,  roof: 1.0, quiet: 1,   risk: 0,   obvious: 0, detour: 0.1,  distract: 0, reloc: 0.5, strategic: 0.8 },
  risky:    { name: 'Risk-Taking Bot', emoji: '🎲', speed: 1.0,  vision: 1.0,  hear: 1.0, check: 1.0,  roof: 1.6, quiet: 0,   risk: 1,   obvious: 0, detour: 0.1,  distract: 0, reloc: 0.8, strategic: 0.4 },
  beginner: { name: 'Beginner Bot',   emoji: '🐣', speed: 0.95, vision: 0.85, hear: 0.7, check: 0.8,  roof: 0.5, quiet: 0,   risk: 0,   obvious: 1, detour: 0,    distract: 0, reloc: 0.6, strategic: 0.1, slow: 1 },
  tricky:   { name: 'Tricky Bot',     emoji: '🎭', speed: 1.0,  vision: 1.0,  hear: 1.0, check: 1.0,  roof: 1.2, quiet: 0.3, risk: 0.2, obvious: 0, detour: 0.6,  distract: 2, reloc: 1.0, strategic: 0.8 },
};
export const PERSONA_KEYS = Object.keys(PERSONAS);
export const DIFFICULTY = {
  easy:   { ...LEVELS.easy,   dist: 0, reloc: 0.5 },
  normal: { ...LEVELS.normal, dist: 1, reloc: 1.0 },
  hard:   { ...LEVELS.hard,   dist: 2, reloc: 1.4 },
};
const OBVIOUS = new Set(['car', 'bush', 'tree']), UNUSUAL = new Set(['tank', 'boxes', 'curtain', 'closet', 'stairs', 'play', 'wall']);

export class Bots {
  constructor(game) { this.g = game; this.visited = new Map(); this.claimed = new Map(); this.hideClaim = new Map(); this.t = 0; }
  reset() { this.visited.clear(); this.claimed.clear(); this.hideClaim.clear(); this.t = 0; }
  P(b) { return PERSONAS[b.bot.persona] || PERSONAS.smart; }
  // level + Smart Coach nudge (the Finder gets a little stronger when the player is doing great, weaker when they struggle)
  D() {
    const g = this.g, key = g.difficulty, adj = g.coachAdj || 0; if (this._dk === key + adj) return this._d;
    const b = DIFFICULTY[key] || DIFFICULTY.normal, m = 1 + adj; this._dk = key + adj;
    this._d = { ...b, vis: b.vis * m, spd: b.speed * m, check: Math.min(1, b.check * m), hear: b.hear * m, react: Math.min(1, b.react * m) }; return this._d;
  }

  update(dt) {
    this.t += dt; const g = this.g;
    for (const b of g.entities) {
      if (b.human || b.net) continue; b.botMove = null; const s = b.bot; if (!s) continue;
      if (g.phase === 'over' || b.lift) continue;
      if (b.stun > 0) { if (b.hidden) g.forceOut(b); s.state = 'idle'; s.path = []; continue; }
      if (s.alert > 0) s.alert -= dt;
      b.botSpeedMulBase = this.P(b).speed * (b.role === 'finder' ? this.D().spd : 1);
      if (b.role === 'hider') this.hider(b, dt); else this.finder(b, dt);
    }
  }
  // a kid nearby was caught: everyone close reacts
  onCatch(h, f) {
    for (const b of this.g.entities) {
      if (b.human || b.net || b === h || b.role !== 'hider' || !b.bot) continue; const d = Math.hypot(b.pos.x - h.pos.x, b.pos.z - h.pos.z); if (d > 14) continue;
      const P = this.P(b); b.bot.alert = 6; b.bot.flee = { x: f.pos.x, z: f.pos.z };
      if (b.hidden && Math.random() < 0.35 * P.reloc * this.D().reloc && b.hidden.t > 3) { this.g.unhide(b, false); b.bot.state = 'idle'; b.bot.spot = null; }
    }
  }

  // ---------------------------------------------------------------- routing
  route(b, tx, tz, roofId) {
    const g = this.g, ph = g.physics, q = []; let sx = b.pos.x, sz = b.pos.z;
    const blocks = g.map.blocks;
    if (b.pos.y > 0.9 && blocks.length) {
      const bl = blocks.find((k) => b.pos.x > k.x0 - 4 && b.pos.x < k.x1 + 4 && b.pos.z > k.z0 - 8 && b.pos.z < k.z1 + 9) || blocks[0]; const L = bl.link;
      if (b.pos.y > 3.5 && roofId === bl.id) { q.push([tx, tz]); return q; }
      if (b.pos.y > 3.5) q.push([L.roofX, L.roofZ], [L.topX, L.topZ]);
      q.push([L.baseX, L.baseZ]); sx = L.baseX; sz = L.baseZ;
    }
    if (roofId) {
      const L = blocks.find((k) => k.id === roofId).link;
      ph.findPath(sx, sz, L.baseX, L.baseZ).forEach((p) => q.push(p));
      q.push([L.baseX, L.baseZ - 3], [L.topX, L.topZ], [L.roofX, L.roofZ], [tx, tz]);
    } else ph.findPath(sx, sz, tx, tz).forEach((p) => q.push(p));
    return q;
  }
  // `varied` = take a different road: go via a random open place first (so bots do not all walk the same lines)
  goto(b, dest, varied = false) {
    const s = b.bot; const roofId = dest.level?.startsWith('roof') ? dest.level.slice(4) : null; s.dest = dest; s.stuck = 0; s.lastPos.copy(b.pos); s.t = 0; s.pi = 0;
    if (varied && !roofId && b.pos.y < 0.9) {
      const via = this.g.map.spots.filter((p) => !p.level.startsWith('roof') && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) > 10 && Math.hypot(p.x - dest.x, p.z - dest.z) > 6); const v = via[(Math.random() * via.length) | 0];
      if (v) { const ph = this.g.physics; s.path = [...ph.findPath(b.pos.x, b.pos.z, v.x, v.z), ...ph.findPath(v.x, v.z, dest.x, dest.z)]; return; }
    }
    s.path = this.route(b, dest.x, dest.z, roofId);
  }
  follow(b, mode, mul = 1) {
    const s = b.bot; if (s.pi >= s.path.length) return true; const p = s.path[s.pi];
    const dx = p[0] - b.pos.x, dz = p[1] - b.pos.z, d = Math.hypot(dx, dz);
    if (d < (s.pi === s.path.length - 1 ? 0.7 : 0.9)) { s.pi++; return s.pi >= s.path.length; }
    b.mode = mode; b.botSpeedMul = mul * (b.botSpeedMulBase || 1); b.botMove = { x: dx / d, z: dz / d, mag: 1 };
    s.t += 0.016; if (s.t > 1.2) {
      s.t = 0; if (b.pos.distanceTo(s.lastPos) < 0.35) { s.stuck++; if (b.onGround && s.stuck === 1) { b.vy = 7.4; b.onGround = false; } if (s.stuck === 2 && s.dest) this.goto(b, s.dest, true); } else s.stuck = 0; s.lastPos.copy(b.pos);
    }
    return false;
  }

  // ---------------------------------------------------------------- senses (what a kid could really perceive)
  seesFinder(b, f) {
    const g = this.g, dx = f.pos.x - b.pos.x, dz = f.pos.z - b.pos.z, d = Math.hypot(dx, dz); const range = (g.settings.time === 'night' ? 12 : 17) * g.weather.sightMul;
    if (d > range || Math.abs(f.pos.y - b.pos.y) > 3) return false; return !g.physics.sightBlocked(b.pos.x, b.pos.z, f.pos.x, f.pos.z, Math.min(b.pos.y, f.pos.y) + 1.0);
  }
  // nearest Finder this bot can see or hear (+ a short memory of the last time it did)
  senseFinder(b) {
    const s = b.bot; let best = null, bd = 1e9; const hearK = this.P(b).hear * this.D().hear;
    for (const f of this.g.finders()) {
      const d = Math.hypot(f.pos.x - b.pos.x, f.pos.z - b.pos.z); if (d >= bd) continue; if (Math.abs(f.pos.y - b.pos.y) > 3) continue;
      const seen = this.seesFinder(b, f), heard = f.noiseR > 0 && d < f.noiseR * hearK;
      if (seen || heard) { bd = d; best = { e: f, d, seen }; }
    }
    if (best) s.mem = { x: best.e.pos.x, z: best.e.pos.z, t: this.t }; else if (s.mem && this.t - s.mem.t > 8) s.mem = null;
    return best;
  }
  npcNear(sp, r = 9) { for (const n of this.g.npcs.list) if (n.active && n.vision && Math.hypot(n.pos.x - sp.x, n.pos.z - sp.z) < r && Math.abs(n.pos.y - (sp.y || 0)) < 5) return true; return false; }

  // ---------------------------------------------------------------- hiders
  pickHideSpot(b, awayFrom = null) {
    const g = this.g, P = this.P(b), D = this.D(), sp = g.map.spawn; const near = (a, c) => Math.hypot(a.x - c.x, a.z - c.z);
    const spots = g.map.spots.filter((s) => !g.spotOccupied(s) && s !== b.lastSpot && !(this.hideClaim.get(s.id) && this.hideClaim.get(s.id) !== b.id));
    const fin = g.finders()[0]; let tot = 0;
    const w = spots.map((s) => {
      const d = near(s, b.pos); let k = 1; const zn = s.zone && g.map.zones.find((z) => z.id === s.zone), risky = zn && (zn.risk === 'high' || zn.risk === 'veryhigh'), roof = s.level.startsWith('roof');
      const timeLeft = g.phase === 'hide' ? g.phaseT : 99; if (d / 5.6 > timeLeft - 1) k *= 0.05;           // cannot get there in time
      k *= 1 / (1 + d / (P.slow || P.speed > 1.05 ? 60 : 45));
      if (roof) k *= P.roof * (d < 40 ? 1 : 0.6); if (d > 75) k *= 0.4; if (d < 3) k *= 0.5;
      if (risky) k *= P.risk ? 2.4 : 0.25;
      if (P.risk && UNUSUAL.has(s.kind)) k *= 1.8;
      if (P.obvious) { if (OBVIOUS.has(s.kind)) k *= 2.4; k *= 1 + 2 / (1 + near(s, sp) / 14); }
      if (P.quiet) { k *= 0.6 + Math.min(2, near(s, sp) / 22); if (zn) k *= 0.6; }
      if (this.npcNear(s) && !P.risk) k *= 0.2;
      // strategic bots: far from where the Finder is/was, and lots of escape routes nearby
      const from = awayFrom || b.bot.mem || (g.phase === 'seek' && fin ? fin.pos : null); if (from) { const da = near(s, from); k *= 1 + P.strategic * D.strat * (da > 18 ? 1.6 : da < 8 ? -0.9 : 0); if (k < 0.01) k = 0.01; }
      if (P.strategic * D.strat > 0.5) { let n2 = 0; for (const o of g.map.spots) if (o !== s && near(o, s) < 9) n2++; k *= 1 + Math.min(n2, 6) * 0.12; }
      k = Math.pow(Math.max(k, 0.001), 0.7 + D.strat * 0.5);                   // easy = more random, hard = picks the best more reliably
      tot += k; return k;
    });
    let r = Math.random() * tot; for (let i = 0; i < spots.length; i++) { r -= w[i]; if (r <= 0) return spots[i]; } return spots[0];
  }
  chooseOption(b, spot) {
    const o = spot.options, P = this.P(b), D = this.D(); if (o.length === 1) return o[0];
    const lie = o.find((x) => x.pose === 'lie'), side = o.find((x) => x.id === 'beside'), behind = o[0];
    if (P.obvious) return behind;                                              // beginners always pick the first idea
    if (P.strategic * D.strat > 0.6 && lie && Math.random() < 0.55) return lie; // smart kids lie under cars (harder to see)
    const r = Math.random(); return r < 0.45 ? behind : r < 0.8 ? side || behind : lie || behind;
  }
  hider(b, dt) {
    const g = this.g, s = b.bot, P = this.P(b), D = this.D(); const fin = (g.phase === 'seek' || g.phase === 'hide') ? this.senseFinder(b) : null;
    if (b.hidden) {
      const h = b.hidden; s.state = 'hidden'; s.dTimer = (s.dTimer || 0) - dt;
      if (g.phase === 'seek' && h.t > 3) {
        // tricky / hard kids throw a sound to pull the Finder away
        if (fin && fin.seen && fin.d < 11 && fin.d > 3.5 && (b.distLeft ?? 0) > 0 && s.dTimer <= 0 && Math.random() < dt * 0.9) {
          const f = fin.e, ux = f.pos.x - b.pos.x, uz = f.pos.z - b.pos.z, l = Math.hypot(ux, uz) || 1; const q = g.physics.nearestFree(f.pos.x + (ux / l) * 11, f.pos.z + (uz / l) * 11);   // behind the Finder
          b.distLeft--; s.dTimer = 12; g.emitNoise(new THREE.Vector3(q[0], 0, q[1]), 16, 'distract', b); return;
        }
        // is this hiding place getting unsafe? (a Finder is heading our way)
        if (fin && fin.d < (P.flee || 7) * (0.8 + D.react * 0.4) && Math.random() < dt * 0.35 * P.reloc * D.reloc) { const from = fin.e.pos.clone(); g.unhide(b, false); s.state = 'idle'; s.flee = { x: from.x, z: from.z }; s.spot = null; s.panic = 3; return; }
        if (h.t > (P.quiet ? 70 : 28) && Math.random() < dt * 0.03 * P.reloc) { g.unhide(b, false); s.state = 'idle'; s.spot = null; }
      }
      return;
    }
    if (s.state === 'idle' || s.state === 'hidden' || !s.spot) {
      if (s.spot) this.hideClaim.delete(s.spot.id);
      s.spot = this.pickHideSpot(b, s.flee || null); s.flee = null; this.hideClaim.set(s.spot.id, b.id); s.state = 'goto';
      this.goto(b, s.spot, Math.random() < P.detour && (g.phase !== 'hide' || g.phaseT > 14));
    }
    if (s.state === 'goto') {
      const scared = fin && fin.d < 11; const panic = s.panic > 0; if (s.panic > 0) s.panic -= dt;
      const arrived = rectDist(b.pos, s.spot) < 1.5 && (s.spot.level.startsWith('roof') === b.pos.y > 3);
      if (arrived) {
        if (P.slow && !s.dithered && Math.random() < 0.2) { s.dithered = true; s.pause = 1.6; }     // beginners dither at the spot sometimes
        if (s.pause > 0) { s.pause -= dt; return; } s.dithered = false;
        g.startHide(b, s.spot, this.chooseOption(b, s.spot)); this.hideClaim.delete(s.spot.id); return;
      }
      const quiet = P.quiet && g.phase === 'seek' && fin && !scared && fin.d < 25;
      const done = this.follow(b, quiet ? 'sneak' : (scared || panic || P.speed > 1.05 ? 'sprint' : 'run'), scared ? 0.85 : 1);
      if (done || s.stuck >= 4) { if (rectDist(b.pos, s.spot) < 2.6) g.startHide(b, s.spot, s.spot.options[0]); else { this.hideClaim.delete(s.spot.id); s.spot = this.pickHideSpot(b); this.hideClaim.set(s.spot.id, b.id); this.goto(b, s.spot, true); } }
    }
  }
  nearestFinder(b) { const f = this.senseFinder(b); return f ? { e: f.e, d: f.d } : null; }

  // ---------------------------------------------------------------- finders
  canSee(f, h) {
    const g = this.g; const dx = h.pos.x - f.pos.x, dz = h.pos.z - f.pos.z, d = Math.hypot(dx, dz);
    const range = (g.settings.time === 'night' ? 11 : 15) * g.weather.sightMul * this.D().vis * this.P(f).vision;
    if (d > range || Math.abs(h.pos.y - f.pos.y) > 2.5) return false;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw); if ((dx * fx + dz * fz) / (d || 1) < 0.08) return false;
    return !g.physics.sightBlocked(f.pos.x, f.pos.z, h.pos.x, h.pos.z, Math.min(f.pos.y, h.pos.y) + 1.0);
  }
  pickSearchSpot(b) {
    const g = this.g, P = this.P(b), D = this.D(), spots = g.map.spots; let tot = 0; const now = this.t;
    const w = spots.map((s) => {
      let k = 1 / (1 + Math.hypot(s.x - b.pos.x, s.z - b.pos.z) / (P.strategic > 0.7 ? 30 : 20));
      const v = this.visited.get(s.id); if (v && now - v < 60) k *= D.strat > 0.5 ? 0.08 : 0.3;     // smart finders do not re-check the same place
      const c = this.claimed.get(s.id); if (c && c !== b.id) k *= 0.1;
      if (s.level.startsWith('roof')) k *= 0.8 * P.roof; if (P.risk && (UNUSUAL.has(s.kind) || s.zone)) k *= 1.6;
      if (b.bot.mem) { const da = Math.hypot(s.x - b.bot.mem.x, s.z - b.bot.mem.z); if (da < 14) k *= 1.8; }   // where a Hider was last seen/heard
      tot += k; return k;
    });
    let r = Math.random() * tot; for (let i = 0; i < spots.length; i++) { r -= w[i]; if (r <= 0) return spots[i]; } return spots[0];
  }
  finder(b, dt) {
    const g = this.g, s = b.bot, P = this.P(b), D = this.D(); if (b.frozen) return; if (g.phase !== 'seek') return;
    const mode = P.quiet > 0.8 && s.state === 'goto' ? 'run' : 'run';
    // 1. perceive: look every few tenths of a second (slower on easy)
    s.look = (s.look || 0) - dt;
    if (s.look <= 0) {
      s.look = 0.5 - 0.3 * D.react;
      let tgt = null, td = 1e9;
      for (const h of g.hiders()) { if (h.hidden || h.lift) continue; if (this.canSee(b, h)) { const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); if (d < td) { td = d; tgt = h; } } }
      if (tgt) { s.chase = tgt; s.state = 'chase'; s.rep = 0; s.mem = { x: tgt.pos.x, z: tgt.pos.z, t: this.t }; }
      // very close to a hidden kid: might spot them (same radius a human Finder would see)
      for (const h of g.hiders()) {
        if (!h.hidden) continue; const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); if (Math.abs(h.pos.y - b.pos.y) > 2.5) continue;
        const hold = h.hidden.holding ? 0.2 : 1; const exposure = Math.max(0, Math.min(1, (h.hidden.t - 10) / 20)); const r = (1.5 + exposure * 3) * (h.hidden.holding ? 0.6 : 1);
        if (d < r && !g.physics.sightBlocked(b.pos.x, b.pos.z, h.pos.x, h.pos.z, Math.min(b.pos.y, h.pos.y) + 0.8) && Math.random() < (0.3 + exposure * 0.3) * D.check * hold) { g.catchHider(h, b); return; }
      }
      // hear footsteps of kids who are running about (sound only, no line of sight needed)
      if (s.state !== 'chase') for (const h of g.hiders()) {
        if (h.hidden || h.lift || h.noiseR <= 0) continue; const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
        if (d < h.noiseR * P.hear * D.hear && Math.abs(h.pos.y - b.pos.y) < 4 && Math.random() < 0.75) { s.state = 'investigate'; s.target = { x: h.pos.x + (Math.random() - 0.5) * 5, z: h.pos.z + (Math.random() - 0.5) * 5, level: 'ground' }; this.goto(b, s.target); s.invT = 0; break; }
      }
      // a kid who has been hiding a long time leaks little sounds (the Hide Meter!): a Finder nearby may come and look around
      if (s.state !== 'chase' && s.state !== 'investigate') for (const h of g.hiders()) {
        if (!h.hidden || h.hidden.holding || h.hidden.t < 16) continue; const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); const ex = Math.min(1, (h.hidden.t - 10) / 20);
        if (d < 22 && Math.abs(h.pos.y - b.pos.y) < 3 && Math.random() < 0.06 * ex * (D.hear + 0.3)) { s.state = 'investigate'; s.target = { x: h.pos.x + (Math.random() - 0.5) * 9, z: h.pos.z + (Math.random() - 0.5) * 9, level: h.pos.y > 3 ? 'roof' : 'ground' }; this.goto(b, s.target); s.invT = 0; break; }
      }
      // listen for other noises (mystery sounds, scolding, rustling)
      for (const n of g.noiseEvents) {
        if (n.heardBy.has(b.id) || n.t > 5) continue; const d = n.pos.distanceTo(b.pos); if (d < n.r + 10) { n.heardBy.add(b.id); if (Math.random() < 0.6 * (D.hear + 0.3) * P.hear && s.state !== 'chase') { s.state = 'investigate'; s.target = { x: n.pos.x, z: n.pos.z, level: 'ground' }; this.goto(b, s.target); s.invT = 0; } }
      }
    }
    const sp = P.speed;
    if (s.state === 'chase') {
      const h = s.chase;
      if (!h || h.role !== 'hider' || h.hidden) { s.state = 'idle'; return; }
      const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
      if (d < 1.7 && Math.abs(h.pos.y - b.pos.y) < 2) { g.catchHider(h, b); s.state = 'idle'; return; }
      s.rep -= dt; if (s.rep <= 0 || !s.path.length) { s.rep = 0.5; const tgt = { x: h.pos.x, z: h.pos.z, level: h.pos.y > 3 ? 'roof' : 'ground' }; if (g.physics.los(b.pos.x, b.pos.z, h.pos.x, h.pos.z) && Math.abs(h.pos.y - b.pos.y) < 2) { s.path = [[h.pos.x, h.pos.z]]; s.pi = 0; } else this.goto(b, tgt.level === 'roof' ? { ...tgt, level: 'roof' + (g.map.blocks.find((k) => h.pos.x > k.x0 && h.pos.x < k.x1 && h.pos.z > k.z0 && h.pos.z < k.z1)?.id || 'A') } : tgt); }
      this.follow(b, 'sprint', 1.0); s.lost = (s.lost || 0) + dt;
      if (!this.canSee(b, h)) { if (s.lost > (D.strat > 0.5 ? 2.5 : 4)) { s.state = 'investigate'; s.target = { x: s.mem?.x ?? h.pos.x, z: s.mem?.z ?? h.pos.z, level: 'ground' }; this.goto(b, s.target); s.invT = 0; s.lost = 0; } } else { s.lost = 0; s.mem = { x: h.pos.x, z: h.pos.z, t: this.t }; }   // lost sight: go to where they were last seen
      return;
    }
    if (s.state === 'investigate') {
      s.invT += dt; const done = this.follow(b, P.quiet > 0.8 ? 'walk' : 'run', 0.95);
      if (done || s.invT > 14 || s.stuck >= 3) { s.state = 'check'; s.wait = 0.8; s.spot = this.nearSpotAt(b); }
      return;
    }
    if (s.state === 'idle' || !s.spot) {
      s.spot = this.pickSearchSpot(b); this.claimed.set(s.spot.id, b.id); s.state = 'goto'; this.goto(b, s.spot, Math.random() < P.detour * 0.4); return;
    }
    if (s.state === 'goto') {
      const arrived = rectDist(b.pos, s.spot) < 1.6 && (s.spot.level.startsWith('roof') === b.pos.y > 3);
      const done = arrived || this.follow(b, mode, 1.0);
      if (done || s.stuck >= 4) { s.state = 'check'; s.wait = 0.8; b.botMove = null; }
      return;
    }
    if (s.state === 'check') {
      s.wait -= dt; b.pose = 'search';
      if (s.wait <= 0) {
        const spot = s.spot; let found = null;
        for (const h of g.hiders()) if (h.hidden && ((spot && h.hidden.spot === spot) || rectDist(h.pos, { x: b.pos.x, z: b.pos.z, hx: 0, hz: 0 }) < 2.6) && Math.abs(h.pos.y - b.pos.y) < 2.5) { found = h; break; }
        if (found) { const exposure = Math.max(0, Math.min(1, (found.hidden.t - 10) / 20)); if (Math.random() < (D.check * P.check + exposure * 0.25) * (found.hidden.holding ? 0.25 : 1)) g.catchHider(found, b); }
        if (spot) { this.visited.set(spot.id, this.t); this.claimed.delete(spot.id); }
        s.state = 'idle'; s.spot = null;
      }
    }
  }
  nearSpotAt(b) { let best = null, bd = 3.2; for (const sp of this.g.map.spots) { if (sp.level.startsWith('roof') !== b.pos.y > 3) continue; const d = rectDist(b.pos, sp); if (d < bd) { bd = d; best = sp; } } return best; }
}
