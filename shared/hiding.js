// Hide-position maths, used by BOTH the client (to animate) and the server (to judge).
import { ROOF_Y } from './map.js';
const WALLS = new Set(['wall', 'clubwall']);
// true if a real wall stands between the spot and the point (so "behind it" would be the next room / outside)
function wallBetween(physics, spot, p) {
  for (let k = 1; k <= 10; k++) { const x = spot.x + (p.x - spot.x) * (k / 10), z = spot.z + (p.z - spot.z) * (k / 10); for (const o of physics.map.obs) if (WALLS.has(o.tag) && !(spot.x > o.x0 - 0.05 && spot.x < o.x1 + 0.05 && spot.z > o.z0 - 0.05 && spot.z < o.z1 + 0.05) && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.y0 < 1) return true; }
  return false;
}
export function hidePos(spot, opt, from, physics) {
  let x = spot.x, z = spot.z;
  if (opt.type === 'fixed') { x = opt.fx; z = opt.fz; }
  else if (opt.type === 'center') { /* spot centre */ }
  else if (opt.type === 'side') {
    if (spot.axis === 'x') z = spot.z + (from.z >= spot.z ? 1 : -1) * (spot.hz + 0.85); else x = spot.x + (from.x >= spot.x ? 1 : -1) * (spot.hx + 0.85);
  } else {
    let dx = spot.x - from.x, dz = spot.z - from.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const t = spot.round ? spot.hx : Math.min(Math.abs(dx) > 1e-4 ? spot.hx / Math.abs(dx) : 1e9, Math.abs(dz) > 1e-4 ? spot.hz / Math.abs(dz) : 1e9);
    x = spot.x + dx * (t + 0.85); z = spot.z + dz * (t + 0.85);
  }
  const p = { x, y: 0, z };
  if (opt.type === 'far' || opt.type === 'side') {
    physics.resolve(p);
    if (wallBetween(physics, spot, p) || physics.inside(p.x, p.z, 0, 0.05)) {                 // never end up in the next room or outside the wall
      const d = [[spot.hx + 0.85, 0], [-(spot.hx + 0.85), 0], [0, spot.hz + 0.85], [0, -(spot.hz + 0.85)]].map(([ox, oz]) => { const q = { x: spot.x + ox, y: 0, z: spot.z + oz }; physics.resolve(q); return q; })
        .filter((q) => !wallBetween(physics, spot, q) && !physics.inside(q.x, q.z, 0, 0.05)).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
      if (d.length) { p.x = d[0].x; p.z = d[0].z; } else { p.x = spot.x; p.z = spot.z; }
    }
  }
  p.y = spot.level.startsWith('roof') ? ROOF_Y : physics.groundY(p.x, p.z, 0.2);
  return p;
}
export const exposureOf = (t) => Math.max(0, Math.min(1, (t - 10) / 20));
export const SPEEDS = { sneak: 2.5, walk: 4.6, run: 6.1, sprint: 8.3 };
