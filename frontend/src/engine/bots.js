// Computer-controlled kids (so the game is fully playable alone). They follow the SAME rules as the player:
// they only see what they could see, hear what they could hear, and cannot walk through walls.
import * as THREE from 'three';
import { rectDist } from './physics.js';

export class Bots {
  constructor(game) { this.g = game; this.visited = new Map(); this.claimed = new Map(); this.t = 0; }
  reset() { this.visited.clear(); this.claimed.clear(); this.t = 0; }

  update(dt) {
    this.t += dt; const g = this.g;
    for (const b of g.entities) {
      if (b.human) continue; b.botMove = null; const s = b.bot;
      if (g.phase === 'over' || b.lift) continue;
      if (b.stun > 0) { if (b.hidden) g.forceOut(b); s.state = 'idle'; s.path = []; continue; }
      if (b.role === 'hider') this.hider(b, dt); else this.finder(b, dt);
    }
  }

  // ---------------------------------------------------------------- routing
  route(b, tx, tz, roofId) {
    const g = this.g, ph = g.physics, q = []; let sx = b.pos.x, sz = b.pos.z;
    const blocks = g.map.blocks;
    if (b.pos.y > 0.9) {
      // on a ramp or roof: leave through the stairs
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
  goto(b, spotOrPos) {
    const s = b.bot; const roofId = spotOrPos.level?.startsWith('roof') ? spotOrPos.level.slice(4) : null;
    s.path = this.route(b, spotOrPos.x, spotOrPos.z, roofId); s.pi = 0; s.stuck = 0; s.lastPos.copy(b.pos); s.t = 0;
  }
  follow(b, mode, mul = 1) {
    const s = b.bot; if (s.pi >= s.path.length) return true; const p = s.path[s.pi];
    const dx = p[0] - b.pos.x, dz = p[1] - b.pos.z, d = Math.hypot(dx, dz);
    if (d < (s.pi === s.path.length - 1 ? 0.7 : 0.9)) { s.pi++; return s.pi >= s.path.length; }
    b.mode = mode; b.botSpeedMul = mul; b.botMove = { x: dx / d, z: dz / d, mag: 1 };
    s.t += 0.016; if (s.t > 1.2) { s.t = 0; if (b.pos.distanceTo(s.lastPos) < 0.35) s.stuck++; else s.stuck = 0; s.lastPos.copy(b.pos); }
    return false;
  }

  // ---------------------------------------------------------------- hiders
  pickHideSpot(b, awayFrom = null) {
    const g = this.g, spots = g.map.spots.filter((s) => !g.spotOccupied(s) && s !== b.lastSpot);
    let tot = 0; const w = spots.map((s) => {
      let k = 1; const d = Math.hypot(s.x - b.pos.x, s.z - b.pos.z);
      if (s.level.startsWith('roof')) k *= 0.6; if (d > 75) k *= 0.4; if (d < 3) k *= 0.5;
      const zn = s.zone && g.map.zones.find((z) => z.id === s.zone); if (zn && (zn.risk === 'high' || zn.risk === 'veryhigh')) k *= 0.3;
      if (awayFrom) { const da = Math.hypot(s.x - awayFrom.x, s.z - awayFrom.z); k *= da > 16 ? 2 : 0.2; }
      tot += k; return k;
    });
    let r = Math.random() * tot; for (let i = 0; i < spots.length; i++) { r -= w[i]; if (r <= 0) return spots[i]; } return spots[0];
  }
  hider(b, dt) {
    const g = this.g, s = b.bot;
    if (b.hidden) {
      s.state = 'hidden'; s.wait = (s.wait || 0) + dt;
      // nervous: if a finder gets very close, maybe sneak away
      if (g.phase === 'seek' && b.hidden.t > 4) {
        const f = this.nearestFinder(b);
        if (f && f.d < 5.5 && Math.random() < dt * 0.22) { const from = f.e.pos.clone(); g.unhide(b, false); s.state = 'idle'; s.flee = from; }
        else if (b.hidden.t > 22 && Math.random() < dt * 0.04) { g.unhide(b, false); s.state = 'idle'; }
      }
      return;
    }
    if (s.state === 'idle' || s.state === 'hidden' || !s.spot) {
      s.spot = this.pickHideSpot(b, s.flee || null); s.flee = null; s.state = 'goto'; this.goto(b, s.spot);
    }
    if (s.state === 'goto') {
      const f = g.phase === 'seek' ? this.nearestFinder(b) : null; const scared = f && f.d < 9;
      const arrived = rectDist(b.pos, s.spot) < 1.5 && (s.spot.level.startsWith('roof') === b.pos.y > 3);
      if (arrived) { const opts = s.spot.options; const r = Math.random(); const o = opts.length === 3 ? (r < 0.5 ? opts[0] : r < 0.85 ? opts[1] : opts[2]) : opts[0]; g.startHide(b, s.spot, o); return; }
      const done = this.follow(b, scared ? 'sprint' : 'run', scared ? 0.8 : 1);
      if (done || s.stuck >= 3) { if (rectDist(b.pos, s.spot) < 2.6) { g.startHide(b, s.spot, s.spot.options[0]); } else { s.spot = this.pickHideSpot(b); this.goto(b, s.spot); } }
    }
  }
  nearestFinder(b) {
    let best = null, bd = 1e9; for (const f of this.g.finders()) { const d = Math.hypot(f.pos.x - b.pos.x, f.pos.z - b.pos.z); if (Math.abs(f.pos.y - b.pos.y) < 3 && d < bd) { bd = d; best = f; } }
    return best ? { e: best, d: bd } : null;
  }

  // ---------------------------------------------------------------- finders
  canSee(f, h) {
    const g = this.g; const dx = h.pos.x - f.pos.x, dz = h.pos.z - f.pos.z, d = Math.hypot(dx, dz);
    const range = (g.settings.time === 'night' ? 10 : 13) * (g.rainOn ? 0.8 : 1);
    if (d > range || Math.abs(h.pos.y - f.pos.y) > 2.5) return false;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw); if ((dx * fx + dz * fz) / (d || 1) < 0.08) return false;
    return !g.physics.sightBlocked(f.pos.x, f.pos.z, h.pos.x, h.pos.z, Math.min(f.pos.y, h.pos.y) + 1.0);
  }
  pickSearchSpot(b) {
    const g = this.g, spots = g.map.spots; let tot = 0; const now = this.t;
    const w = spots.map((s) => {
      let k = 1 / (1 + Math.hypot(s.x - b.pos.x, s.z - b.pos.z) / 22);
      const v = this.visited.get(s.id); if (v && now - v < 45) k *= 0.12;
      const c = this.claimed.get(s.id); if (c && c !== b.id) k *= 0.1;
      if (s.level.startsWith('roof')) k *= 0.8; tot += k; return k;
    });
    let r = Math.random() * tot; for (let i = 0; i < spots.length; i++) { r -= w[i]; if (r <= 0) return spots[i]; } return spots[0];
  }
  finder(b, dt) {
    const g = this.g, s = b.bot; if (b.frozen) return; if (g.phase !== 'seek') return;
    // 1. look for visible, un-hidden hiders
    s.look = (s.look || 0) - dt;
    if (s.look <= 0) {
      s.look = 0.25;
      let tgt = null, td = 1e9;
      for (const h of g.hiders()) { if (h.hidden || h.lift) continue; if (this.canSee(b, h)) { const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); if (d < td) { td = d; tgt = h; } } }
      if (tgt) { s.chase = tgt; s.state = 'chase'; s.rep = 0; }
      // peek: sense hidden hiders very close
      for (const h of g.hiders()) {
        if (!h.hidden) continue; const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); if (Math.abs(h.pos.y - b.pos.y) > 2.5) continue;
        const exposure = Math.max(0, Math.min(1, (h.hidden.t - 10) / 20)); const r = 1.5 + exposure * 3;
        if (d < r && !g.physics.sightBlocked(b.pos.x, b.pos.z, h.pos.x, h.pos.z, Math.min(b.pos.y, h.pos.y) + 0.8) && Math.random() < 0.3 + exposure * 0.3) { g.catchHider(h, b); return; }
      }
      // listen for noise
      for (const n of g.noiseEvents) {
        if (n.heardBy.has(b.id) || n.t > 5) continue; const d = n.pos.distanceTo(b.pos); if (d < n.r + 10) { n.heardBy.add(b.id); if (Math.random() < 0.6 && s.state !== 'chase') { s.state = 'investigate'; s.target = { x: n.pos.x, z: n.pos.z, level: 'ground' }; this.goto(b, s.target); s.invT = 0; } }
      }
    }
    if (s.state === 'chase') {
      const h = s.chase;
      if (!h || h.role !== 'hider' || h.hidden) { s.state = 'idle'; return; }
      const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
      if (d < 1.4 && Math.abs(h.pos.y - b.pos.y) < 2) { g.catchHider(h, b); s.state = 'idle'; return; }
      s.rep -= dt; if (s.rep <= 0 || !s.path.length) { s.rep = 0.5; const tgt = { x: h.pos.x, z: h.pos.z, level: h.pos.y > 3 ? 'roof' : 'ground' }; if (g.physics.los(b.pos.x, b.pos.z, h.pos.x, h.pos.z) && Math.abs(h.pos.y - b.pos.y) < 2) { s.path = [[h.pos.x, h.pos.z]]; s.pi = 0; } else this.goto(b, tgt.level === 'roof' ? { ...tgt, level: 'roof' + (g.map.blocks.find((k) => h.pos.x > k.x0 && h.pos.x < k.x1 && h.pos.z > k.z0 && h.pos.z < k.z1)?.id || 'A') } : tgt); }
      this.follow(b, 'sprint', 0.8); s.lost = (s.lost || 0) + dt; if (!this.canSee(b, h)) { if (s.lost > 4) { s.state = 'idle'; s.lost = 0; } } else s.lost = 0;
      return;
    }
    if (s.state === 'investigate') {
      s.invT += dt; const done = this.follow(b, 'run', 0.95);
      if (done || s.invT > 14 || s.stuck >= 3) { s.state = 'check'; s.wait = 1.0; }
      return;
    }
    if (s.state === 'idle' || !s.spot) {
      s.spot = this.pickSearchSpot(b); this.claimed.set(s.spot.id, b.id); s.state = 'goto'; this.goto(b, s.spot); return;
    }
    if (s.state === 'goto') {
      const arrived = rectDist(b.pos, s.spot) < 1.6 && (s.spot.level.startsWith('roof') === b.pos.y > 3);
      const done = arrived || this.follow(b, 'run', 0.92);
      if (done || s.stuck >= 3) { s.state = 'check'; s.wait = 1.1; b.botMove = null; }
      return;
    }
    if (s.state === 'check') {
      s.wait -= dt; b.pose = 'search';
      if (s.wait <= 0) {
        // anyone hidden at / next to this spot?
        const spot = s.spot; let found = null;
        for (const h of g.hiders()) if (h.hidden && (h.hidden.spot === spot || rectDist(h.pos, { x: b.pos.x, z: b.pos.z, hx: 0, hz: 0 }) < 2.0) && Math.abs(h.pos.y - b.pos.y) < 2.5) { found = h; break; }
        if (found) { const exposure = Math.max(0, Math.min(1, (found.hidden.t - 10) / 20)); if (Math.random() < 0.72 + exposure * 0.25) { g.catchHider(found, b); } }
        if (spot) { this.visited.set(spot.id, this.t); this.claimed.delete(spot.id); }
        s.state = 'idle'; s.spot = null;
      }
    }
  }
}
