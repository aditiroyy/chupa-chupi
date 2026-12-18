// The shared maps and physics, built once per map and shared by every room (used by the rooms and the NPC simulation).
import { buildMap, MAPS } from '../../shared/map.js';
import { Physics } from '../../shared/physics.js';
const cache = {};
export const MAP_IDS = MAPS.map((m) => m.id);
export function getWorld(id) {
  if (!MAP_IDS.includes(id)) id = 'society';
  if (!cache[id]) { const map = buildMap(id); cache[id] = { map, phys: new Physics(map) }; }
  return cache[id];
}
export const MAP = getWorld('society').map;      // default map (kept for old tests)
export const PHYS = getWorld('society').phys;
