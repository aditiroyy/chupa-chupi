// CHUPA CHUPI — Map 2: "Sunrise Warehouse" (imaginary). A big hall with racks and a forklift lane, an office,
// a canteen, a machine room, a loading bay with trucks, and a container yard. Doors are wide (3 m) so everyone can pass.
import { newMap, HALF } from './mapkit.js';

export function buildWarehouse() {
  const K = newMap('warehouse', 'Sunrise Warehouse'); const M = K.M; M.defaultFloor = 'concrete'; M.theme = 'warehouse';
  const wall = (a, b, c, d, o) => K.walls(a, b, c, d, o);

  // ---------- perimeter fence/wall with the gate on the south side ----------
  const PW = { color: '#c9b79c' };
  K.box(-HALF - 1, HALF + 1, -HALF - 1, -HALF, 0, 9, 'wall', PW); K.box(-HALF - 1, HALF + 1, HALF, HALF + 1, 0, 9, 'wall', PW);
  K.box(-HALF - 1, -HALF, -HALF, HALF, 0, 9, 'wall', PW); K.box(HALF, HALF + 1, -HALF, HALF, 0, 9, 'wall', PW);
  K.box(-HALF, -4, HALF - 1, HALF, 0, 9, 'wall', PW); K.box(4, HALF, HALF - 1, HALF, 0, 9, 'wall', PW);

  // ---------- floors ----------
  K.floor(-48, 48, -48, 48, 'concrete', '#a9adb3');                         // yard
  K.floor(-3, 3, 4, 48, 'asphalt', '#555b66'); K.floor(-48, 48, 28, 33, 'asphalt', '#5d6370');
  K.floor(-38, 38, -38, 4, 'concrete', '#9a9fa8', { indoor: true });         // hall
  K.floor(-12, 12, -38, 4, 'concrete', '#b4b8bf', { indoor: true, lane: true }); // forklift lane (painted yellow edges)
  K.floor(28, 38, -38, -26, 'tile', '#d8d2c2', { indoor: true });            // office
  K.floor(-38, -29, -8, 4, 'tile', '#c9d6c6', { indoor: true });             // canteen
  K.floor(-38, -29, -38, -24, 'concrete', '#80858d', { indoor: true });      // machine room
  K.floor(-48, 48, -48, -38, 'concrete', '#8b9099');                         // loading bay

  // ---------- the hall ----------
  const HW = { color: '#d9c7a6', h: 4.2, t: 0.45 };
  wall(-38, 38, -38, 4, { ...HW, doors: [{ side: 'S', at: 0, w: 7 }, { side: 'S', at: -22, w: 3.4 }, { side: 'S', at: -33, w: 3 }, { side: 'S', at: 24, w: 3.4 }, { side: 'N', at: -18, w: 5 }, { side: 'N', at: 0, w: 5 }, { side: 'N', at: 18, w: 5 }, { side: 'W', at: -16, w: 3.4 }, { side: 'E', at: -12, w: 3.4 }] });
  K.room(-38, 38, -38, 4, 'the warehouse hall', { kind: 'hall' });

  // office (NE of hall)
  wall(28, 38, -38, -26, { color: '#f0e6cf', h: 3.2, t: 0.3, skip: ['N', 'E'], doors: [{ side: 'S', at: 31, w: 3 }] });
  K.zone('office', 'office', 'Office', 28, 38, -38, -26, 'high', 2.0, 'OFFICE — Supervisor inside!');
  K.prop('desk', 33.5, -34.5, 3.2, 1.4, 0.9, { color: '#9c6b3c', spot: true, spotOpts: { name: 'Office Desk' } });
  K.prop('desk', 33.5, -30.2, 2.6, 1.2, 0.9, { color: '#9c6b3c', spot: true, spotOpts: { name: 'Office Desk' } });
  K.prop('cabinet', 36.8, -32.2, 1.0, 2.2, 1.9, { color: '#7d8795', spot: 'cupboard', spotOpts: { name: 'Filing Cabinet' } });
  K.prop('cabinet', 29.2, -36.5, 1.0, 2.0, 1.9, { color: '#7d8795', spot: 'cupboard', spotOpts: { name: 'Filing Cabinet' } });

  // canteen (SW of hall)
  wall(-38, -29, -8, 4, { color: '#e6efdc', h: 3.2, t: 0.3, skip: ['W', 'N'], doors: [{ side: 'S', at: -33, w: 3 }] });
  K.zone('canteen', 'canteen', 'Canteen', -38, -29, -8, 4, 'medium', 1.4, 'CANTEEN — Cooks about!');
  K.prop('table', -34, -2, 3.6, 1.4, 0.9, { color: '#c28a4a', spot: true, spotOpts: { name: 'Canteen Table' } });
  K.prop('table', -34, 1.6, 3.6, 1.4, 0.9, { color: '#c28a4a', spot: true, spotOpts: { name: 'Canteen Table' } });
  K.prop('locker', -37.0, -5.2, 0.9, 3.4, 2.0, { color: '#3b7fc4', spot: 'cupboard', spotOpts: { name: 'Worker Lockers', options: [{ id: 'inside', label: 'Hide Inside Locker', emoji: '🚪', type: 'fixed', fx: -37.0, fz: -5.2, pose: 'crouch' }], fixed: true } });

  // machine room (NW of hall)
  wall(-38, -29, -38, -24, { color: '#b9bec6', h: 3.6, t: 0.35, skip: ['N', 'W'], doors: [{ side: 'S', at: -33.5, w: 3 }] });
  K.zone('machine', 'machine', 'Machine Room', -38, -29, -38, -24, 'veryhigh', 3.0, 'MACHINE ROOM — Stay away!');
  K.prop('machine', -34.8, -35.5, 3.2, 2.2, 2.6, { color: '#e8832a', spot: true, spotOpts: { name: 'Big Machine' } });
  K.prop('machine', -34.8, -29.6, 2.4, 2.2, 2.2, { color: '#4a9ad8', spot: true, spotOpts: { name: 'Big Machine' } });

  // ---------- racking in the hall (3 columns on each side, 3 sections each) ----------
  const rackCols = [-26, -18, 18, 26];
  rackCols.forEach((x) => [[-35, -26], [-22, -12], [-8, 1]].forEach(([z0, z1], k) => K.prop('shelf', x, (z0 + z1) / 2, 2.2, z1 - z0, 3.2, { color: '#2f6fc4', spot: true, spotOpts: { axis: 'z' }, boxes: true })));
  // pallets and crate stacks in the lane edges and corners
  [[-9.5, -33], [9.5, -33], [-9.5, -14], [9.5, -14], [-9.5, -3], [9.5, -3]].forEach(([x, z]) => K.prop('crate', x, z, 2.4, 2.4, 2.2, { color: '#c9964e', spot: true }));
  [[-31, -18], [-33, -10], [33, -14], [33, -8], [34, -1], [-28, 2.5], [29, 2.5]].forEach(([x, z]) => K.prop('pallet', x, z, 2.0, 2.0, 1.6, { color: '#d8ad6a', spot: true }));
  [[0, -22], [0, -26]].forEach(([x, z]) => K.prop('conveyor', x, z, 7.0, 1.6, 1.0, { color: '#4b5563', spot: true, spotOpts: { axis: 'x' } }));   // belt across the lane (gaps left on both sides)
  [[-14, -37], [14, -37]].forEach(([x, z]) => K.prop('barrel', x, z, 1.2, 1.2, 1.3, { color: '#2f9e6e', spot: true }));
  K.prop('sacks', 36, -22, 1.8, 3.0, 1.2, { color: '#e3d3a8', spot: true });
  K.prop('sacks', -36, -23, 1.8, 2.8, 1.2, { color: '#e3d3a8', spot: true });
  K.prop('generator', 36, 1.6, 2.2, 1.4, 1.6, { color: '#d8b21f', spot: true });
  K.zone('lane', 'lane', 'Forklift Lane', -3, 3, -34, 0, 'high', 2.0, 'FORKLIFT LANE — Watch out!');

  // ---------- loading bay: trucks backed along the north wall ----------
  [[-30, '#e23b3b'], [0, '#2f6fe0'], [30, '#f2b630']].forEach(([x, c], i) => K.prop('truck', x, -44.2, 9.6, 3.0, 3.1, { color: c, spot: true, rot: Math.PI / 2, axis: 'x', spotOpts: { name: 'Delivery Truck', axis: 'x' } }));
  K.zone('dock', 'dock', 'Loading Bay', -40, 40, -47, -39.5, 'high', 2.0, 'LOADING BAY — Drivers about!');
  K.prop('pallet', -15, -43, 2.0, 2.0, 1.6, { color: '#d8ad6a', spot: true }); K.prop('pallet', 15, -43, 2.0, 2.0, 1.6, { color: '#d8ad6a', spot: true });

  // ---------- container yard (west + east blocks) ----------
  const cont = (x, z, c, name = 'Shipping Container') => K.prop('container', x, z, 12, 2.6, 2.7, { color: c, spot: true, axis: 'x', spotOpts: { name, axis: 'x' } });
  cont(-35, 12, '#c0392b'); cont(-35, 18, '#2e86c1'); cont(-35, 24, '#27ae60'); cont(-20, 12, '#f39c12'); cont(-20, 18, '#8e44ad');
  cont(35, 12, '#16a085'); cont(35, 18, '#d35400'); cont(35, 24, '#2c3e50'); cont(20, 12, '#c0392b'); cont(20, 18, '#2e86c1');
  // an open container you can step INTO (3 walls, the open end faces south)
  { const cx = -20, cz = 24; K.box(cx - 6, cx + 6, cz - 1.5, cz - 1.25, 0, 2.7, 'wall', { color: '#e67e22' }); K.box(cx - 6, cx - 5.75, cz - 1.5, cz + 1.5, 0, 2.7, 'wall', { color: '#e67e22' }); K.box(cx + 5.75, cx + 6, cz - 1.5, cz + 1.5, 0, 2.7, 'wall', { color: '#e67e22' });
    M.decor.props.push({ type: 'opencontainer', x: cx, z: cz, w: 12, d: 3, h: 2.7, color: '#e67e22', rot: 0 });
    K.spot('container', cx, cz - 0.2, 5.6, 1.4, { id: 'open_container', name: 'Open Container', options: [{ id: 'inside', label: 'Hide Inside Container', emoji: '🚛', type: 'fixed', fx: cx, fz: cz - 0.4, pose: 'crouch' }], fixed: true }); }
  // parked trucks, forklifts and piles in the yard
  K.prop('truck', -24, 38, 9.6, 3.0, 3.1, { color: '#27ae60', spot: true, rot: Math.PI / 2, axis: 'x', spotOpts: { name: 'Parked Truck', axis: 'x' } });
  K.prop('truck', 15, 38, 9.6, 3.0, 3.1, { color: '#ecf0f1', spot: true, rot: Math.PI / 2, axis: 'x', spotOpts: { name: 'Parked Truck', axis: 'x' } });
  K.prop('forklift', -16, 8, 2.0, 3.2, 2.2, { color: '#f1c40f', spot: true }); K.prop('forklift', 17, 7.5, 2.0, 3.2, 2.2, { color: '#f1c40f', spot: true });
  [[34, 40], [37, 40], [35.5, 43]].forEach(([x, z]) => K.prop('barrel', x, z, 1.2, 1.2, 1.3, { color: '#c0392b', spot: true }));
  [[-42, 40], [-39, 42], [-42, 44]].forEach(([x, z]) => K.prop('barrel', x, z, 1.2, 1.2, 1.3, { color: '#2980b9', spot: true }));
  K.prop('crate', 44, 6, 3, 3, 2.4, { color: '#c9964e', spot: true }); K.prop('crate', -44, 6, 3, 3, 2.4, { color: '#c9964e', spot: true });
  K.prop('pallet', 44, 30, 2.2, 2.2, 1.6, { color: '#d8ad6a', spot: true }); K.prop('pallet', -44, 32, 2.2, 2.2, 1.6, { color: '#d8ad6a', spot: true });
  K.prop('tank', -30, 45, 3.0, 3.0, 4.0, { color: '#d0d7de', spot: true, spotOpts: { name: 'Water Tank' }, round: true });
  K.prop('generator', 30, 44, 2.6, 1.6, 1.8, { color: '#d8b21f', spot: true });
  K.prop('bin', 41, 44, 1.8, 1.4, 1.3, { color: '#2f9e6e', spot: true }); K.prop('bin', -41, 20, 1.8, 1.4, 1.3, { color: '#2f9e6e', spot: true });
  K.prop('sacks', 40, 36, 3, 1.8, 1.2, { color: '#e3d3a8', spot: true }); K.prop('sacks', -9, 14, 3, 1.8, 1.2, { color: '#e3d3a8', spot: true });
  K.prop('crate', 9, 14, 2.4, 2.4, 2.0, { color: '#c9964e', spot: true });

  // guard cabin by the gate
  wall(-12, -6, 40, 46, { color: '#ff8a5c', h: 2.8, t: 0.3, doors: [{ side: 'E', at: 43, w: 2.2 }] });
  K.zone('guardcab', 'cabin', 'Guard Cabin', -13, -5, 39, 47, 'high', 2.2, 'GUARD CABIN — Not allowed!');
  K.prop('desk', -9.6, 43, 1.6, 0.9, 0.9, { color: '#7d5a38' });
  K.spot('cabin', -9, 40, 3, 0.2, { id: 'cabin_wall', name: 'Cabin Wall' });

  // lamps
  [[-20, 36], [20, 30], [-30, 6], [30, 6], [0, 10], [-40, -40], [40, -40]].forEach(([x, z]) => { M.decor.lamps.push({ x, z }); K.rect(x, z, 0.35, 0.35, 0, 5, 'lamp'); });

  // ---------- signs ----------
  K.sign(0, 5.2, 46.2, '☀ SUNRISE WAREHOUSE', 8, '#ffe08a', '#7a3b00', Math.PI); K.sign(0, 4.6, 3.8, 'WAREHOUSE — HARD HATS!', 6, '#ffd400', '#b00', Math.PI);

  // ---------- grown-ups, patrols, noise points ----------
  K.npc('bahadur', -2, 40, { route: [[-2, 42], [-14, 34], [-30, 36], [-4, 26], [18, 30], [30, 38], [8, 20], [2, 36]] });
  K.npc('kishan', 0, -10, { route: [[0, -34], [0, -16], [0, -2], [-6, -14], [6, -5], [0, -30]], speed: 2.4 });
  K.npc('mehta', 31, -28, { route: [[31, -28], [21, -10], [0, -6], [-22, -4], [6, -24], [30, -20]], speed: 1.9 });
  M.patrol = [[-10, 22], [16, 22], [-30, 30], [30, 30], [0, -20], [-22, -4], [22, -4], [0, -41]];
  M.noisePts = [[-33, 7], [33, 7], [0, 28], [-22, -30], [22, -34], [0, 14], [-40, 28], [44, 22]];
  K.M.eventsAllowed = ['patrol', 'distraction', 'forklift', 'delivery', 'shift', 'rain', 'wind', 'power'];
  return K.finish({ x: 0, z: 22 });
}
