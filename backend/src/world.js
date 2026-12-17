// The shared map and physics, loaded once (used by the rooms and the NPC simulation).
import { buildMap } from '../../shared/map.js';
import { Physics } from '../../shared/physics.js';
export const MAP = buildMap();
export const PHYS = new Physics(MAP);
