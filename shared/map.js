// CHUPA CHUPI — Map 1: "Sunshine Society" (a fully imaginary, virtual place).
// Pure data + generation. No Three.js here so the future multiplayer server can import it too.

export const STEP = 0.85;       // max step-up / wall-block threshold
export const PLAYER_R = 0.45;
export const HALF = 48;         // world is 96 x 96
export const ROOF_Y = 6.4;
export const STILT_Y = 2.4;

import { buildWarehouse } from './map_warehouse.js';
import { buildSchool } from './map_school.js';
import { newMap } from './mapkit.js';
export { surfaceAt, indoorAt } from './mapkit.js';

export const MAPS = [
  { id: 'society', name: 'Sunshine Society', blurb: 'Hide behind cars, climb to the terrace!', emoji: '🏢🌳🛝' },
  { id: 'warehouse', name: 'Sunrise Warehouse', blurb: 'Racks, trucks and a container yard!', emoji: '📦🚚🏭' },
  { id: 'school', name: 'Rainbow Public School', blurb: 'Classrooms, lockers and a playground!', emoji: '🏫📚⚽' },
];
export function buildMap(id = 'society') { return id === 'warehouse' ? buildWarehouse() : id === 'school' ? buildSchool() : buildSociety(); }

function buildSociety() {
  const obs = [];    // {x0,x1,z0,z1,y0,y1,tag}
  const surf = [];   // flat {x0,x1,z0,z1,top} | ramp {..., axis,a,b,ya,yb}
  const spots = [];  // hiding spots
  const zones = [];  // restricted areas
  const lifts = [];
  const decor = { cars: [], scooters: [], bushes: [], trees: [], lamps: [], buildings: [], tanks: [], playground: [], signs: [], balconies: [], flowers: [] };

  const box = (x0, x1, z0, z1, y0, y1, tag = '') => { const o = { x0, x1, z0, z1, y0, y1, tag }; obs.push(o); return o; };
  const rect = (cx, cz, w, d, y0, y1, tag) => box(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, y0, y1, tag);
  const TALL = 2.4;

  // ---------- perimeter wall with a gate on the south side ----------
  box(-HALF - 1, HALF + 1, -HALF - 1, -HALF, 0, 9, 'wall');
  box(-HALF - 1, HALF + 1, HALF, HALF + 1, 0, 9, 'wall');
  box(-HALF - 1, -HALF, -HALF, HALF, 0, 9, 'wall');
  box(HALF, HALF + 1, -HALF, HALF, 0, 9, 'wall');
  box(-HALF, -4, HALF - 1, HALF, 0, 9, 'wall');   // south wall left of gate
  box(4, HALF, HALF - 1, HALF, 0, 9, 'wall');     // south wall right of gate

  // ---------- apartment blocks ----------
  const blocks = [
    { id: 'A', name: 'Block A', cx: -28, cz: -22, w: 18, d: 11, color: '#ffd27a', ramp: 'E', lift: 'out' },
    { id: 'B', name: 'Block B', cx: 28, cz: -22, w: 18, d: 11, color: '#ff9f8f', ramp: 'W', lift: 'ok' },
    { id: 'C', name: 'Block C', cx: 0, cz: -40, w: 18, d: 11, color: '#8fd0ff', ramp: 'E', lift: 'maint' },
  ];
  const links = []; // ground<->roof connections for AI walkers

  blocks.forEach((b, i) => {
    const { cx, cz, w, d } = b;
    b.x0 = cx - w / 2; b.x1 = cx + w / 2; b.z0 = cz - d / 2; b.z1 = cz + d / 2;
    decor.buildings.push(b);
    // upper floors (floating over the stilt parking)
    box(b.x0, b.x1, b.z0, b.z1, STILT_Y, ROOF_Y, 'body' + b.id);
    // lobby + lift core on the east half of the ground floor
    box(cx, b.x1, b.z0, b.z1, 0, STILT_Y, 'lobby' + b.id);
    // pillars of the stilt parking
    const pillars = [[b.x0 + 0.6, b.z1 - 0.6], [b.x0 + 0.6, b.z0 + 0.6], [cx - 0.9, b.z1 - 0.6], [cx - 0.9, b.z0 + 0.6], [cx - w / 4, b.z1 - 0.6]];
    pillars.forEach(([px, pz], k) => {
      rect(px, pz, 0.9, 0.9, 0, TALL + 4, 'pillar');
      if (k === 0 || k === 2 || k === 4) spots.push({ id: `pillar_${b.id}${k}`, kind: 'pillar', name: 'Pillar', x: px, z: pz, hx: 0.45, hz: 0.45, level: 'ground', options: [{ id: 'behind', label: 'Hide Behind Pillar', emoji: '🏛️', type: 'far', pose: 'crouch' }] });
    });
    // roof
    surf.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: ROOF_Y });
    // parapet around the roof (gap near the stair landing)
    const pt = 0.35, ph = ROOF_Y + 2.4;
    box(b.x0, b.x1, b.z0, b.z0 + pt, ROOF_Y, ph, 'parapet');
    box(b.x0, b.x1, b.z1 - pt, b.z1, ROOF_Y, ph, 'parapet');
    const rampE = b.ramp === 'E';
    // west edge / east edge: the ramp side has a gap
    const gapZ = b.z0 + 3.2; // opening where the staircase arrives
    box(b.x0, b.x0 + pt, rampE ? b.z0 : gapZ, b.z1, ROOF_Y, ph, 'parapet');
    box(b.x1 - pt, b.x1, rampE ? gapZ : b.z0, b.z1, ROOF_Y, ph, 'parapet');
    // rooftop gear
    box(cx - 5, cx - 3, cz + 0.5, cz + 2.5, ROOF_Y, ROOF_Y + 3.5, 'tank'); // water tank
    box(cx - 2.2, cx - 0.2, cz + 1.2, cz + 3.2, ROOF_Y, ROOF_Y + 3.5, 'tank');
    decor.tanks.push({ x: cx - 4, z: cz + 1.5, y: ROOF_Y, r: 1.15 }, { x: cx - 1.2, z: cz + 2.2, y: ROOF_Y, r: 1.0 });
    const sr = { x: cx + 3.5, z: cz + 1.8, w: 3.2, d: 3.0 };       // stair-room
    rect(sr.x, sr.z, sr.w, sr.d, ROOF_Y, ROOF_Y + 3.6, 'stairroom');
    b.stairRoom = sr;
    rect(cx + 6.5, cz - 2.5, 2, 1.2, ROOF_Y, ROOF_Y + 3, 'roofboxes');
    b.roofBoxes = { x: cx + 6.5, z: cz - 2.5, w: 2, d: 1.2 };
    const roofZone = { id: 'terrace' + b.id, type: 'terrace', name: `${b.name} Terrace`, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: 3, y1: 20, risk: 'medium', mult: 1.5, warn: 'TERRACE — Restricted!' };
    zones.push(roofZone);
    spots.push(
      { id: `tank_${b.id}`, kind: 'tank', name: 'Water Tank', x: cx - 4, z: cz + 1.5, hx: 1.1, hz: 1.1, y: ROOF_Y, level: 'roof' + b.id, zone: roofZone.id, options: [{ id: 'behind', label: 'Hide Near Water Tank', emoji: '🛢️', type: 'far', pose: 'crouch' }] },
      { id: `stairroom_${b.id}`, kind: 'wall', name: 'Stair Room', x: sr.x, z: sr.z, hx: sr.w / 2, hz: sr.d / 2, y: ROOF_Y, level: 'roof' + b.id, zone: roofZone.id, options: [{ id: 'behind', label: 'Hide Behind Rooftop Room', emoji: '🧱', type: 'far', pose: 'crouch' }] },
      { id: `roofboxes_${b.id}`, kind: 'boxes', name: 'Boxes', x: cx + 6.5, z: cz - 2.5, hx: 1, hz: 0.6, y: ROOF_Y, level: 'roof' + b.id, zone: roofZone.id, options: [{ id: 'behind', label: 'Hide Behind Boxes', emoji: '📦', type: 'far', pose: 'crouch' }] },
    );

    // ---------- staircase ramp (outside the block) ----------
    const rw = 2.6, z0 = b.z1 + 4, slope = 0.45;
    const rx0 = rampE ? b.x1 : b.x0 - rw, rx1 = rampE ? b.x1 + rw : b.x0;
    const zEnd = b.z0 - 0.5;
    b.ramp = { x0: rx0, x1: rx1, z0: zEnd, z1: z0, ya: ROOF_Y, yb: 0, slope, rampSide: b.ramp };
    surf.push({ x0: rx0, x1: rx1, z0: zEnd, z1: z0, ramp: true, axis: 'z', zStart: z0, slope, top: ROOF_Y });
    // railings along the outer edge, sloped approximation
    const railX0 = rampE ? rx1 - 0.15 : rx0, railX1 = rampE ? rx1 : rx0 + 0.15;
    for (let zz = z0; zz > zEnd + 0.01; zz -= 1.5) {
      const za = zz, zb = Math.max(zEnd, zz - 1.5);
      const yLow = Math.min(ROOF_Y, (z0 - za) * slope), yHigh = Math.min(ROOF_Y, (z0 - zb) * slope);
      box(railX0, railX1, zb, za, Math.max(0, yLow - 0.3), yHigh + TALL, 'rail');
    }
    const rcx = (rx0 + rx1) / 2;
    b.link = { baseX: rcx, baseZ: z0 + 1, topX: rcx, topZ: b.z0 + 0.8, roofX: rampE ? b.x1 - 1.6 : b.x0 + 1.6, roofZ: b.z0 + 2.2, roof: b.id };
    links.push(b.link);
    // under-stairs hiding place
    const usz = z0 - 6.2;
    spots.push({ id: `understairs_${b.id}`, kind: 'stairs', name: 'Stairs', x: rcx, z: usz, hx: 1.1, hz: 1.2, level: 'ground', fixed: true, zone: `park${b.id}`, options: [{ id: 'under', label: 'Hide Under Stairs', emoji: '🪜', type: 'fixed', fx: rcx, fz: usz, pose: 'crouch' }] });
    // stair sign
    decor.signs.push({ x: rcx, z: z0 + 0.4, y: 2.2, text: 'TO TERRACE ⚠', w: 2.4, color: '#ff5b5b', face: 0 });

    // ---------- lift ----------
    const lx = cx + w / 4;
    const lift = { id: 'lift' + b.id, block: b.id, x: lx, z: b.z1 + 1.4, doorZ: b.z1, status: b.lift, name: `${b.name} Lift` };
    lifts.push(lift);
    b.liftObj = lift;
    const liftZone = { id: 'lift' + b.id, type: 'lift', name: `${b.name} Lift Area`, x0: lx - 2.4, x1: lx + 2.4, z0: b.z1, z1: b.z1 + 3.6, y0: -1, y1: 3, risk: 'veryhigh', mult: 3, warn: 'LIFT AREA — Stay away!' };
    zones.push(liftZone);
    // parking zone under the stilt
    zones.push({ id: `park${b.id}`, type: 'parking', name: `${b.name} Parking`, x0: b.x0, x1: cx, z0: b.z0, z1: b.z1, y0: -1, y1: 3, risk: 'medium', mult: 1.4, warn: 'PARKING — Watch out!' });
    // balconies (mothers call from here) — one per block, plus decor
    const bal = { x: cx - w / 4, z: b.z1 + 0.2, y: STILT_Y + 0.35 };
    b.balcony = bal;
    decor.balconies.push({ ...bal, w: 3.2, d: 1.8, block: b.id });
    for (let k = 0; k < 3; k++) decor.balconies.push({ x: b.x0 + 3 + k * 5.2, z: b.z1 + 0.2, y: STILT_Y + 3.0, w: 2.6, d: 1.2, block: b.id, upper: true });

    // maintenance corridor behind Block C
    if (b.id === 'C') {
      zones.push({ id: 'maint', type: 'maintenance', name: 'Service Corridor', x0: b.x0 - 5, x1: b.x0 - 0.6, z0: b.z0, z1: b.z1 + 2, y0: -1, y1: 3, risk: 'high', mult: 2.2, warn: 'SERVICE AREA — Not for play!' });
    }
  });

  // ---------- parked cars (open lot + under the stilts) ----------
  const carColors = ['#e23b3b', '#2f6fe0', '#f2f2f2', '#2fb36b', '#f2b630', '#8b5bd6', '#ff7bb0', '#444a55'];
  let ci = 0;
  const addCar = (x, z, axis, zone, owner = null) => {
    const hx = axis === 'z' ? 0.95 : 2.1, hz = axis === 'z' ? 2.1 : 0.95;
    const id = `car${decor.cars.length}`;
    const color = carColors[ci++ % carColors.length];
    decor.cars.push({ id, x, z, axis, color });
    box(x - hx, x + hx, z - hz, z + hz, 0, TALL, 'car');
    spots.push({ id, kind: 'car', name: 'Parked Car', x, z, hx, hz, axis, level: 'ground', zone, owner, options: [
      { id: 'behind', label: 'Hide Behind Car', emoji: '🚗', type: 'far', pose: 'crouch', sfx: 'car' },
      { id: 'beside', label: 'Hide Beside Car', emoji: '↔️', type: 'side', pose: 'crouch', sfx: 'car' },
      { id: 'under', label: 'Hide Under Car', emoji: '⬇️', type: 'center', pose: 'lie', sfx: 'car' },
    ] });
  };
  blocks.forEach((b) => { addCar(b.cx - 6.4, b.cz - 0.5, 'z', `park${b.id}`); addCar(b.cx - 3.0, b.cz + 0.5, 'z', `park${b.id}`); });
  [[-18, -3], [-12.5, -3], [-18, 1.2], [12.5, 1.2], [18, 1.2]].forEach(([x, z]) => addCar(x, z, 'x', 'openpark'));
  zones.push({ id: 'openpark', type: 'parking', name: 'Car Parking', x0: -21, x1: -9, z0: -5, z1: 3.5, y0: -1, y1: 3, risk: 'medium', mult: 1.3, warn: 'PARKING — Owners nearby!' });
  zones.push({ id: 'openpark2', type: 'parking', name: 'Car Parking', x0: 8, x1: 21, z0: -5, z1: 3.5, y0: -1, y1: 3, risk: 'medium', mult: 1.3, warn: 'PARKING — Owners nearby!' });

  // scooters
  [[9.5, -3], [11.5, -3.4], [14, -3], [16, -3.3]].forEach(([x, z], k) => {
    decor.scooters.push({ x, z, color: ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0'][k] });
    box(x - 0.4, x + 0.4, z - 0.9, z + 0.9, 0, TALL, 'scooter');
    spots.push({ id: `scooter${k}`, kind: 'scooter', name: 'Scooter', x, z, hx: 0.4, hz: 0.9, level: 'ground', zone: 'openpark2', options: [{ id: 'behind', label: 'Hide Behind Scooter', emoji: '🛵', type: 'far', pose: 'crouch', sfx: 'car' }] });
  });

  // ---------- security cabin + gate ----------
  rect(9.5, 42.5, 4.4, 3.6, 0, 6, 'cabin');
  decor.cabin = { x: 9.5, z: 42.5, w: 4.4, d: 3.6 };
  zones.push({ id: 'cabin', type: 'cabin', name: 'Security Cabin', x0: 6.5, x1: 12.5, z0: 39.5, z1: 45.5, y0: -1, y1: 5, risk: 'high', mult: 2.2, warn: 'SECURITY CABIN — Not allowed!' });
  rect(-4.3, 46.8, 1.2, 1.2, 0, 6, 'gatepost'); rect(4.3, 46.8, 1.2, 1.2, 0, 6, 'gatepost');

  // ---------- clubhouse (walk-in room, open top) ----------
  const ch = { cx: -9, cz: 13, w: 9, d: 6 };
  decor.clubhouse = ch;
  const chx0 = ch.cx - ch.w / 2, chx1 = ch.cx + ch.w / 2, chz0 = ch.cz - ch.d / 2, chz1 = ch.cz + ch.d / 2, wt = 0.35, wh = 3.2;
  box(chx0, chx1, chz0, chz0 + wt, 0, wh + 3, 'clubwall');                   // north
  box(chx0, chx0 + wt, chz0, chz1, 0, wh + 3, 'clubwall');                   // west
  box(chx1 - wt, chx1, chz0, chz1, 0, wh + 3, 'clubwall');                   // east
  box(chx0, ch.cx - 1.1, chz1 - wt, chz1, 0, wh + 3, 'clubwall');            // south-left of door
  box(ch.cx + 1.1, chx1, chz1 - wt, chz1, 0, wh + 3, 'clubwall');            // south-right of door
  spots.push(
    { id: 'curtain', kind: 'curtain', name: 'Curtain', x: ch.cx + 1.5, z: chz0 + 0.7, hx: 1.4, hz: 0.3, level: 'ground', fixed: true, options: [{ id: 'curtain', label: 'Hide Behind Curtain', emoji: '🪟', type: 'fixed', fx: ch.cx + 1.5, fz: chz0 + 0.95, pose: 'crouch' }] },
    { id: 'closet', kind: 'closet', name: 'Closet', x: chx0 + 1.0, z: ch.cz, hx: 0.6, hz: 1.2, level: 'ground', fixed: true, options: [{ id: 'closet', label: 'Hide Inside Closet', emoji: '🚪', type: 'fixed', fx: chx0 + 1.0, fz: ch.cz, pose: 'crouch' }] },
  );
  decor.curtain = { x: ch.cx + 1.5, z: chz0 + 0.5 };
  decor.closet = { x: chx0 + 0.9, z: ch.cz, w: 1.2, d: 2.4 };
  box(chx0 + 0.3, chx0 + 1.5, ch.cz - 1.2, ch.cz + 1.2, 0, 2.6, 'closet'); // solid closet body (hide spot teleports inside)
  // the closet body obstacle is thin; hiding there uses the fixed point inside it

  // ---------- playground ----------
  const pg = { cx: -28, cz: 20 };
  decor.playground = [
    { type: 'slide', x: pg.cx - 4, z: pg.cz - 2 }, { type: 'swing', x: pg.cx + 4, z: pg.cz - 3 },
    { type: 'seesaw', x: pg.cx - 2, z: pg.cz + 4 }, { type: 'merry', x: pg.cx + 3, z: pg.cz + 3 },
  ];
  rect(pg.cx - 4, pg.cz - 2, 1.8, 4.6, 0, TALL, 'slide');
  rect(pg.cx + 4, pg.cz - 3, 4.4, 0.6, 0, TALL, 'swing');
  rect(pg.cx - 2, pg.cz + 4, 4, 0.6, 0, TALL, 'seesaw');
  spots.push(
    { id: 'slide', kind: 'play', name: 'Slide', x: pg.cx - 4, z: pg.cz - 2, hx: 0.9, hz: 2.3, level: 'ground', zone: null, options: [{ id: 'behind', label: 'Hide Behind Slide', emoji: '🛝', type: 'far', pose: 'crouch' }] },
    { id: 'swing', kind: 'play', name: 'Swings', x: pg.cx + 4, z: pg.cz - 3, hx: 2.2, hz: 0.3, level: 'ground', options: [{ id: 'behind', label: 'Hide Behind Swings', emoji: '🎠', type: 'far', pose: 'crouch' }] },
    { id: 'seesaw', kind: 'play', name: 'See-saw', x: pg.cx - 2, z: pg.cz + 4, hx: 2, hz: 0.3, level: 'ground', options: [{ id: 'behind', label: 'Hide Behind See-saw', emoji: '🎪', type: 'far', pose: 'crouch' }] },
  );

  // ---------- garden: bushes, trees, bench ----------
  const bushPts = [[20, 10], [23, 8.5], [26.5, 9], [30, 8], [34, 9.5], [37, 11], [21, 22], [24.5, 24], [30, 25.5], [35, 23], [38, 18], [19, 16], [-38, 8], [-34, 6], [-40, 28], [-18, 30], [-14, 36], [14, 32], [20, 34]];
  bushPts.forEach(([x, z], k) => {
    decor.bushes.push({ x, z, r: 1.25 });
    rect(x, z, 2.1, 2.1, 0, TALL, 'bush');
    spots.push({ id: `bush${k}`, kind: 'bush', name: 'Bush', x, z, hx: 1.05, hz: 1.05, level: 'ground', fixed: true, options: [{ id: 'inside', label: 'Hide Inside Bushes', emoji: '🌿', type: 'fixed', fx: x, fz: z, pose: 'crouch', sfx: 'bush' }] });
  });
  const treePts = [[24, 16], [33, 16.5], [29, 28], [38, 30], [-20, 24], [-38, 16], [-36, 32], [-6, 28], [8, 24], [-44, -4], [44, -4], [-12, -14], [12, -14], [40, 40], [-40, 40]];
  treePts.forEach(([x, z], k) => {
    decor.trees.push({ x, z, h: 5 + (k % 3), r: 0.55 });
    rect(x, z, 1.1, 1.1, 0, 7, 'tree');
    spots.push({ id: `tree${k}`, kind: 'tree', name: 'Big Tree', x, z, hx: 0.55, hz: 0.55, round: true, level: 'ground', options: [{ id: 'behind', label: 'Hide Behind Tree', emoji: '🌳', type: 'far', pose: 'crouch', sfx: 'bush' }] });
  });
  decor.bench = [{ x: 28, z: 20, rot: 0 }, { x: -22, z: 28, rot: 0 }];
  decor.bench.forEach((bn) => rect(bn.x, bn.z, 2.2, 0.8, 0, 1, 'bench'));
  spots.push({ id: 'garden_wall', kind: 'wall', name: 'Garden Wall', x: 40, z: 5.5, hx: 3, hz: 0.3, level: 'ground', options: [{ id: 'behind', label: 'Hide Behind Wall', emoji: '🧱', type: 'far', pose: 'crouch' }] });
  rect(40, 5.5, 6, 0.6, 0, TALL, 'gardenwall');
  spots.push({ id: 'cabin_wall', kind: 'wall', name: 'Cabin Wall', x: 9.5, z: 42.5, hx: 2.2, hz: 1.8, level: 'ground', zone: 'cabin_edge', options: [{ id: 'behind', label: 'Hide Behind Wall', emoji: '🧱', type: 'far', pose: 'crouch' }] });
  // lift area helper hiding places (pillar/wall near lifts — never inside a lift)
  spots.push({ id: 'corner_C', kind: 'wall', name: 'Corridor Corner', x: 14, z: -33, hx: 0.4, hz: 0.4, level: 'ground', options: [{ id: 'behind', label: 'Hide In Corridor Corner', emoji: '🧱', type: 'far', pose: 'crouch' }] });
  rect(14, -33, 0.8, 0.8, 0, TALL, 'pillar');

  // lamp posts
  [[-8, 30], [8, 30], [-8, 8], [8, 8], [-14, -12], [14, -12], [0, -28], [-30, 8], [30, 8], [0, 40]].forEach(([x, z]) => { decor.lamps.push({ x, z }); rect(x, z, 0.35, 0.35, 0, 5, 'lamp'); });

  // flower pots, dustbin etc. as light decoration
  for (let i = 0; i < 18; i++) decor.flowers.push({ x: -40 + (i * 4.4) % 80, z: 34 + ((i * 7) % 9), c: i });

  // finalise zones (cabin edge helper)
  zones.push({ id: 'cabin_edge', type: 'cabin', name: 'Cabin Side', x0: 5, x1: 14, z0: 38, z1: 47, y0: -1, y1: 5, risk: 'high', mult: 2.0, warn: 'GATE AREA — Guards here!' });

  // ---------- MORE hiding places (v3): bins, planters, bike stands, meter boxes, a tool shed, brick piles, hedges, auto-rickshaws ----------
  {
    const X = newMap('x', 'x'); const C = (x, z, w, d, m = 1.4) => Math.abs(x) - w / 2 > 4.2 && Math.abs(x) + w / 2 < 46 && Math.abs(z) + d / 2 < 46 &&
      ![...obs, ...X.M.obs].some((o) => o.y0 < 3 && x + w / 2 + m > o.x0 && x - w / 2 - m < o.x1 && z + d / 2 + m > o.z0 && z - d / 2 - m < o.z1) && !decor.buildings.some?.((b) => false);
    const add = (type, x, z, w, d, h, color, kind) => { if (C(x, z, w, d)) X.prop(type, x, z, w, d, h, { color, spot: kind || type }); };
    [[-34, -6], [34, -6], [-14, -30], [14, -30], [-8, 10], [8, 34], [-36, 30], [36, 30], [-20, 40], [22, 38], [-42, 8], [42, 12]].forEach(([x, z]) => add('bin', x, z, 1.1, 1.1, 1.2, '#2f9e6e'));
    [[-10, -9], [10, -9], [-18, 16], [18, 14], [-12, 36], [26, 38], [-40, 14], [40, 20], [-6, 22], [6, 18]].forEach(([x, z]) => add('planter', x, z, 1.4, 1.4, 1.1, '#c4553d'));
    [[-24, -8.5], [24, -8.5], [-38, -2], [38, -2], [-20, 34], [20, 30], [-44, 20]].forEach(([x, z]) => add('bike', x, z, 3.6, 1.0, 1.1, '#2c3e50'));
    [[-40, -30], [40, -30], [-40, 30], [41, 3]].forEach(([x, z]) => add('generator', x, z, 1.8, 1.1, 1.3, '#5c6b73'));
    [[-43, -18], [43, -18], [-43, -30], [43, -40], [-6, -47], [24, -47]].forEach(([x, z]) => add('cabinet', x, z, 1.6, 0.6, 1.5, '#9aa5b1', 'meter'));
    [[-42, 40], [42, 40], [44, -10]].forEach(([x, z]) => add('shed', x, z, 3.2, 2.6, 2.4, '#b07a4a'));
    [[-44, -4], [44, -4], [30, -36], [-30, -36], [-16, 44]].forEach(([x, z]) => add('bricks', x, z, 2.4, 1.2, 1.0, '#c0562f'));
    [[-32, 34], [-24, 38], [34, 34], [26, 34], [-30, 12], [30, 12], [-14, 26], [14, 38]].forEach(([x, z]) => add('hedge', x, z, 5, 1.1, 1.3, '#2f8a3e'));
    [[-40, 22], [40, 24], [-14, 22], [-26, -1], [26, 1]].forEach(([x, z]) => add('rickshaw', x, z, 2.8, 1.5, 1.7, '#f2c200'));
    [[-20, 26], [20, 26], [-6, 20], [6, 22]].forEach(([x, z]) => add('bench', x, z, 2.4, 0.9, 0.8, '#a67c52'));
    obs.push(...X.M.obs); decor.props = X.M.decor.props;
    X.M.spots.forEach((s) => { s.zone = (zones.find((zn) => s.x >= zn.x0 && s.x <= zn.x1 && s.z >= zn.z0 && s.z <= zn.z1 && zn.y0 < 1) || {}).id || null; spots.push(s); });
  }

  // ---------- generic helpers (also used by clients) ----------
  const out = { id: 'society', name: 'Sunshine Society', theme: 'society', obs, surf, spots, zones, lifts, links, blocks, decor, HALF, defaultFloor: 'grass', rooms: [], puddles: [], windows: [], npcs: [], patrol: [], noisePts: [] };
  // what is under your feet (footstep sounds)
  out.floors = [{ x0: -3, x1: 3, z0: -34, z1: 48, type: 'asphalt' }, { x0: -24, x1: 24, z0: -8.5, z1: -6.5, type: 'asphalt' }, { x0: -24, x1: 24, z0: 4.5, z1: 6.5, type: 'asphalt' }, { x0: -12, x1: 12, z0: -9, z1: 5, type: 'asphalt' },
    { x0: -24, x1: -3, z0: 17, z1: 31, type: 'rubber' }, { x0: 20, x1: 40, z0: 6, z1: 31, type: 'paving' }, { x0: -24, x1: 24, z0: -34, z1: -32, type: 'paving' }, { x0: -22, x1: -8, z0: -5.2, z1: 3.5, type: 'concrete' }, { x0: 7, x1: 22, z0: -5.2, z1: 3.5, type: 'concrete' },
    ...blocks.map((b) => ({ x0: b.x0, x1: b.cx, z0: b.z0, z1: b.z1 + 1.2, type: 'concrete' })), { x0: ch.cx - ch.w / 2, x1: ch.cx + ch.w / 2, z0: ch.cz - ch.d / 2, z1: ch.cz + ch.d / 2, type: 'wood', indoor: true }];
  out.rooms = [{ x0: ch.cx - ch.w / 2, x1: ch.cx + ch.w / 2, z0: ch.cz - ch.d / 2, z1: ch.cz + ch.d / 2, name: 'the clubhouse', kind: 'club' }];
  out.npcKinds = ['raju', 'shyam', 'mohan', 'das', 'gupta', 'sharma', 'iyer']; out.eventsAllowed = ['mother', 'carowner', 'patrol', 'terrace', 'dog', 'complaint', 'rain', 'wind', 'power', 'lift', 'distraction', 'evening'];
  out.noisePts = [[-30, 6], [30, 4], [0, 28], [-20, -30], [22, -34], [0, 14]];
  out.spotById = Object.fromEntries(spots.map((s) => [s.id, s]));

  // NPC schedule data (routes). Points are ground waypoints [x,z]; 'roof' targets use a block id.
  out.routes = {
    raju: [[9, 38], [0, 30], [0, 8], [-10, 1], [-14, -9], [0, -12], [12, -9], [18, -9], [0, 14], [0, 30]],
    raju_terrace: [{ roofCheck: 'A' }, { roofCheck: 'B' }],
    shyam: [[6.5, 40], [2, 42], [-2, 38], [6.5, 40]],
  };
  out.spawn = { x: 0, z: 22 };
  return out;
}

export function zoneAt(map, x, z, y) {
  for (const zn of map.zones) {
    if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1 && y >= (zn.y0 ?? -1) && y <= (zn.y1 ?? 99)) {
      // prefer the riskiest overlapping zone
      let best = zn;
      for (const z2 of map.zones) if (z2 !== zn && x >= z2.x0 && x <= z2.x1 && z >= z2.z0 && z <= z2.z1 && y >= (z2.y0 ?? -1) && y <= (z2.y1 ?? 99) && z2.mult > best.mult) best = z2;
      return best;
    }
  }
  return null;
}
