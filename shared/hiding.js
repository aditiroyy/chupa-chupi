// Hide-position maths, used by BOTH the client (to animate) and the server (to judge).
import { ROOF_Y } from './map.js';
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
  if (opt.type === 'far' || opt.type === 'side') physics.resolve(p);
  p.y = spot.level.startsWith('roof') ? ROOF_Y : physics.groundY(p.x, p.z, 0.2);
  return p;
}
export const exposureOf = (t) => Math.max(0, Math.min(1, (t - 10) / 20));
export const SPEEDS = { sneak: 2.3, walk: 4.2, run: 5.6, sprint: 7.6 };
