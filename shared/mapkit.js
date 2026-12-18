// Small toolkit used to build maps from data. Pure JS (no Three.js) so the server can use it too.
// Every obstacle is a box. A "prop" is an obstacle + how to draw it. A "spot" is a place a Hider can use.
export const STEP = 0.85, PLAYER_R = 0.45, HALF = 48, ROOF_Y = 6.4, STILT_Y = 2.4;

// Default hide options per kind of thing. Each spot keeps its own copy so a map can change one.
const O = (id, label, emoji, type, pose = 'crouch', extra = {}) => ({ id, label, emoji, type, pose, ...extra });
export const KIND = {
  crate:     { name: 'Crates',       emoji: '📦', opts: () => [O('behind', 'Hide Behind Crates', '📦', 'far')] },
  pallet:    { name: 'Pallets',      emoji: '📦', opts: () => [O('behind', 'Hide Behind Pallets', '📦', 'far')] },
  shelf:     { name: 'Rack',         emoji: '🗄️', opts: () => [O('behind', 'Hide Behind Rack', '🗄️', 'far'), O('side', 'Hide Beside Rack', '↔️', 'side')] },
  barrel:    { name: 'Barrels',      emoji: '🛢️', opts: () => [O('behind', 'Hide Behind Barrels', '🛢️', 'far')] },
  sacks:     { name: 'Sacks',        emoji: '🧺', opts: () => [O('behind', 'Hide Behind Sacks', '🧺', 'far')] },
  container: { name: 'Container',    emoji: '🚛', opts: () => [O('behind', 'Hide Behind Container', '🚛', 'far'), O('side', 'Hide Beside Container', '↔️', 'side')] },
  truck:     { name: 'Truck',        emoji: '🚚', opts: () => [O('behind', 'Hide Behind Truck', '🚚', 'far'), O('side', 'Hide Beside Truck', '↔️', 'side'), O('under', 'Hide Under Truck', '⬇️', 'center', 'lie')] },
  forklift:  { name: 'Forklift',     emoji: '🏗️', opts: () => [O('behind', 'Hide Behind Forklift', '🏗️', 'far')] },
  machine:   { name: 'Machine',      emoji: '⚙️', opts: () => [O('behind', 'Hide Behind Machine', '⚙️', 'far')] },
  conveyor:  { name: 'Conveyor',     emoji: '📦', opts: () => [O('under', 'Hide Under Conveyor', '⬇️', 'center', 'lie'), O('behind', 'Hide Behind Conveyor', '📦', 'far')] },
  desk:      { name: 'Desk',         emoji: '🪑', opts: () => [O('behind', 'Hide Behind Desk', '🪑', 'far'), O('under', 'Hide Under Desk', '⬇️', 'center', 'lie')] },
  table:     { name: 'Table',        emoji: '🍽️', opts: () => [O('behind', 'Hide Behind Table', '🍽️', 'far'), O('under', 'Hide Under Table', '⬇️', 'center', 'lie')] },
  cupboard:  { name: 'Cupboard',     emoji: '🚪', opts: () => [O('behind', 'Hide Behind Cupboard', '🚪', 'far')] },
  bookshelf: { name: 'Bookshelf',    emoji: '📚', opts: () => [O('behind', 'Hide Behind Bookshelf', '📚', 'far'), O('side', 'Hide Beside Bookshelf', '↔️', 'side')] },
  bench:     { name: 'Bench',        emoji: '🪑', opts: () => [O('behind', 'Hide Behind Bench', '🪑', 'far')] },
  bike:      { name: 'Bicycles',     emoji: '🚲', opts: () => [O('behind', 'Hide Behind Bicycles', '🚲', 'far')] },
  bin:       { name: 'Dustbin',      emoji: '🗑️', opts: () => [O('behind', 'Hide Behind Dustbin', '🗑️', 'far')] },
  planter:   { name: 'Planter',      emoji: '🪴', opts: () => [O('behind', 'Hide Behind Planter', '🪴', 'far')] },
  wall:      { name: 'Wall',         emoji: '🧱', opts: () => [O('behind', 'Hide Behind Wall', '🧱', 'far')] },
  pillar:    { name: 'Pillar',       emoji: '🏛️', opts: () => [O('behind', 'Hide Behind Pillar', '🏛️', 'far')] },
  tree:      { name: 'Big Tree',     emoji: '🌳', opts: () => [O('behind', 'Hide Behind Tree', '🌳', 'far', 'crouch', { sfx: 'bush' })], round: true },
  bush:      { name: 'Bush',         emoji: '🌿', opts: () => [], fixedBody: true },
  play:      { name: 'Play Gear',    emoji: '🛝', opts: () => [O('behind', 'Hide Behind It', '🛝', 'far')] },
  goal:      { name: 'Goal Post',    emoji: '🥅', opts: () => [O('behind', 'Hide Behind Goal Net', '🥅', 'far')] },
  board:     { name: 'Board',        emoji: '🧱', opts: () => [O('behind', 'Hide Behind Board', '🧱', 'far')] },
  generator: { name: 'Generator',    emoji: '🔌', opts: () => [O('behind', 'Hide Behind Generator', '🔌', 'far')] },
  tank:      { name: 'Water Tank',   emoji: '🛢️', opts: () => [O('behind', 'Hide Near Water Tank', '🛢️', 'far')] },
  rickshaw:  { name: 'Auto-rickshaw', emoji: '🛺', opts: () => [O('behind', 'Hide Behind Rickshaw', '🛺', 'far'), O('side', 'Hide Beside Rickshaw', '↔️', 'side')] },
  hedge:     { name: 'Hedge',        emoji: '🌿', opts: () => [O('behind', 'Hide Behind Hedge', '🌿', 'far', 'crouch', { sfx: 'bush' })] },
  bricks:    { name: 'Brick Pile',   emoji: '🧱', opts: () => [O('behind', 'Hide Behind Bricks', '🧱', 'far')] },
  shed:      { name: 'Tool Shed',    emoji: '🛖', opts: () => [O('behind', 'Hide Behind Shed', '🛖', 'far'), O('side', 'Hide Beside Shed', '↔️', 'side')] },
  meter:     { name: 'Meter Box',    emoji: '⚡', opts: () => [O('behind', 'Hide Behind Meter Box', '⚡', 'far')] },
  cabin:     { name: 'Cabin Wall',   emoji: '🧱', opts: () => [O('behind', 'Hide Behind Wall', '🧱', 'far')] },
};

export function newMap(id, name) {
  const M = {
    id, name, HALF, obs: [], surf: [], spots: [], zones: [], lifts: [], links: [], blocks: [], routes: {}, npcs: [], patrol: [], noisePts: [],
    floors: [], rooms: [], puddles: [], windows: [],
    decor: { props: [], walls: [], floors: [], signs: [], lamps: [], trees: [], bushes: [], cars: [], scooters: [], tanks: [], buildings: [], balconies: [], flowers: [], playground: [] },
  };
  const K = {
    M,
    box(x0, x1, z0, z1, y0, y1, tag = '', vis = null) { const o = { x0, x1, z0, z1, y0, y1, tag }; if (vis) o.vis = vis; M.obs.push(o); return o; },
    rect(cx, cz, w, d, y0, y1, tag, vis) { return K.box(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, y0, y1, tag, vis); },
    floor(x0, x1, z0, z1, type, color, o = {}) { M.decor.floors.push({ x0, x1, z0, z1, type, color, ...o }); M.floors.push({ x0, x1, z0, z1, type, indoor: !!o.indoor }); },
    room(x0, x1, z0, z1, name, o = {}) { M.rooms.push({ x0, x1, z0, z1, name, ...o }); },
    // Solid wall pieces, drawn in `color`. `doors`: [{side:'N'|'S'|'E'|'W', at, w}] cut gaps in the wall.
    walls(x0, x1, z0, z1, { t = 0.4, h = 3.4, color = '#e8d9c0', doors = [], skip = [] } = {}) {
      const seg = (a, b, fixed, along, side) => {
        const cuts = doors.filter((d) => d.side === side).map((d) => [d.at - d.w / 2, d.at + d.w / 2]).sort((p, q) => p[0] - q[0]); let cur = a;
        const put = (s, e) => { if (e - s < 0.05) return; if (along === 'x') K.box(s, e, fixed - t / 2, fixed + t / 2, 0, h, 'wall', { color }); else K.box(fixed - t / 2, fixed + t / 2, s, e, 0, h, 'wall', { color }); };
        for (const [c0, c1] of cuts) { put(cur, c0); cur = c1; } put(cur, b);
      };
      if (!skip.includes('N')) seg(x0, x1, z0, 'x', 'N'); if (!skip.includes('S')) seg(x0, x1, z1, 'x', 'S');
      if (!skip.includes('W')) seg(z0, z1, x0, 'z', 'W'); if (!skip.includes('E')) seg(z0, z1, x1, 'z', 'E');
    },
    zone(id, type, name, x0, x1, z0, z1, risk, mult, warn, o = {}) { M.zones.push({ id, type, name, x0, x1, z0, z1, y0: -1, y1: 4, risk, mult, warn, ...o }); },
    // A drawable obstacle. dims are in metres. `rot` is 0 or PI/2 only (obstacle stays an axis-aligned box).
    prop(type, cx, cz, w, d, h, { color = null, spot = null, rot = 0, sink = 0, y = 0, tag = null, ...rest } = {}) {
      const o = K.rect(cx, cz, w, d, y, y + h, tag || type); M.decor.props.push({ type, x: cx, z: cz, w, d, h, color, rot, y, ...rest });
      if (spot) K.spot(spot === true ? type : spot, cx, cz, w / 2, d / 2, rest.spotOpts || {});
      return o;
    },
    spot(kind, x, z, hx, hz, o = {}) {
      const k = KIND[kind] || KIND.wall; const id = o.id || `${kind}_${M.spots.filter((s) => s.kind === kind).length}`;
      const s = { id, kind, name: o.name || k.name, emoji: o.emoji || k.emoji, x, z, hx, hz, level: 'ground', zone: o.zone ?? zoneOf(M, x, z), options: o.options || k.opts(), ...(k.round ? { round: true } : {}), ...(o.axis ? { axis: o.axis } : {}), ...(o.fixed ? { fixed: true } : {}) };
      M.spots.push(s); return s;
    },
    sign(x, y, z, text, w = 3, c = '#ffd400', fg = '#b00', face = 0) { M.decor.signs.push({ x, y, z, text, w, color: c, fg, face }); },
    npc(kind, x, z, o = {}) { M.npcs.push({ kind, x, z, ...o }); },
    finish(spawn) {
      M.spawn = spawn; M.spotById = Object.fromEntries(M.spots.map((s) => [s.id, s]));
      M.npcKinds = M.npcs.map((n) => n.kind); return M;
    },
  };
  return K;
}
function zoneOf(M, x, z) { for (const zn of M.zones) if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1 && zn.y0 < 1) return zn.id; return null; }

// What is under a player's feet / is this inside a building? (used for footstep sounds and ambience)
export function surfaceAt(map, x, z) {
  for (let i = map.floors.length - 1; i >= 0; i--) { const f = map.floors[i]; if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) return f.type; }
  return map.defaultFloor || 'grass';
}
export function indoorAt(map, x, z) {
  for (const r of map.rooms) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
  return null;
}
