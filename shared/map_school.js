// CHUPA CHUPI — Map 3: "Rainbow Public School" (imaginary). Classrooms, a library, a science lab, a canteen, a staff room,
// the principal's office, a long corridor with lockers, plus an assembly ground, playground, sports field and garden.
import { newMap, HALF } from './mapkit.js';

export function buildSchool() {
  const K = newMap('school', 'Rainbow Public School'); const M = K.M; M.defaultFloor = 'grass'; M.theme = 'school';
  const wall = (a, b, c, d, o) => K.walls(a, b, c, d, o);

  // perimeter wall + gate (south)
  const PW = { color: '#f2dcc0' };
  K.box(-HALF - 1, HALF + 1, -HALF - 1, -HALF, 0, 9, 'wall', PW); K.box(-HALF - 1, HALF + 1, HALF, HALF + 1, 0, 9, 'wall', PW);
  K.box(-HALF - 1, -HALF, -HALF, HALF, 0, 9, 'wall', PW); K.box(HALF, HALF + 1, -HALF, HALF, 0, 9, 'wall', PW);
  K.box(-HALF, -4, HALF - 1, HALF, 0, 9, 'wall', PW); K.box(4, HALF, HALF - 1, HALF, 0, 9, 'wall', PW);

  // floors
  K.floor(-48, 48, -48, 48, 'grass', '#8cd15e');
  K.floor(-3, 3, -10, 48, 'paving', '#d9cdb8'); K.floor(-12, 12, -10, 12, 'paving', '#e0d5c0'); K.floor(-48, 48, -48, -42, 'concrete', '#a9adb3');
  K.floor(-40, -12, 12, 42, 'rubber', '#e6a86a'); K.floor(14, 44, 10, 44, 'field', '#6fbf4a');
  K.floor(-38, 38, -42, -10, 'tile', '#d8d2c2', { indoor: true });

  // ---------- the main building ----------
  const BW = { color: '#ffe3b0', h: 3.6, t: 0.4 };
  wall(-38, 38, -42, -10, { ...BW, doors: [{ side: 'S', at: 0, w: 6 }] });
  K.room(-38, 38, -42, -10, 'the school building', { kind: 'school' });
  const C0 = -28, C1 = -24;                                   // corridor z-range (4 m wide)
  const door = (at) => ({ at, w: 3 });
  // north row: classrooms 1-3, lab, library, staff room (z -42..-28)
  const north = [[-38, -26, 'Class 1', '#c9e4ff'], [-26, -14, 'Class 2', '#ffd9e8'], [-14, -2, 'Class 3', '#d8f5c8'], [-2, 10, 'Science Lab', '#e5d6ff'], [10, 24, 'Library', '#ffe9b0'], [24, 38, 'Staff Room', '#f3e0c8']];
  // south row: classes 4-5, art room, hall, canteen, principal, computer lab (z -24..-10)
  const south = [[-38, -26, 'Class 4', '#c9e4ff'], [-26, -14, 'Class 5', '#ffd9e8'], [-14, -6, 'Art Room', '#fff0b5'], [-6, 6, 'Entrance Hall', '#f5efe0'], [6, 18, 'Canteen', '#d8f5c8'], [18, 28, "Principal's Office", '#f3d9d9'], [28, 38, 'Computer Lab', '#d6ecff']];
  north.forEach(([a, b, nm, c]) => { K.floor(a, b, -42, C0, 'tile', c, { indoor: true }); wall(a, b, -42, C0, { color: '#ffeccb', h: 3.4, t: 0.3, skip: ['N', 'W', 'E'], doors: [{ side: 'S', ...door((a + b) / 2) }] }); K.room(a, b, -42, C0, nm, { kind: 'class' }); });
  // vertical partitions in the north row
  [-26, -14, -2, 10, 24].forEach((x) => K.box(x - 0.15, x + 0.15, -42, C0, 0, 3.4, 'wall', { color: '#ffeccb' }));
  south.forEach(([a, b, nm, c]) => { K.floor(a, b, C1, -10, 'tile', c, { indoor: true }); if (nm !== 'Entrance Hall') wall(a, b, C1, -10, { color: '#ffeccb', h: 3.4, t: 0.3, skip: ['S', 'W', 'E'], doors: [{ side: 'N', ...door((a + b) / 2) }] }); K.room(a, b, C1, -10, nm, { kind: 'class' }); });
  [-26, -14, -6, 6, 18, 28].forEach((x) => K.box(x - 0.15, x + 0.15, C1, -10, 0, 3.4, 'wall', { color: '#ffeccb' }));
  // north walls of the south row are the corridor's south wall; the entrance hall stays open to the corridor.

  // ---------- zones ----------
  K.zone('staff', 'staff', 'Staff Room', 24, 38, -42, C0, 'high', 2.2, 'STAFF ROOM — Teachers inside!');
  K.zone('principal', 'principal', "Principal's Office", 18, 28, C1, -10, 'veryhigh', 3.0, "PRINCIPAL'S OFFICE — Stay away!");
  K.zone('corridor', 'corridor', 'Corridor', -38, 38, C0, C1, 'medium', 1.5, 'CORRIDOR — No running!');
  K.zone('canteen', 'canteen', 'Canteen', 6, 18, C1, -10, 'medium', 1.4, 'CANTEEN — Cooks about!');
  K.zone('lab', 'lab', 'Science Lab', -2, 10, -42, C0, 'high', 2.0, 'SCIENCE LAB — Careful!');
  K.zone('gatehouse', 'cabin', 'Gate House', -12, -5, 38, 46, 'high', 2.2, 'GATE HOUSE — Not allowed!');

  // ---------- rooms: furniture + hiding places ----------
  // classrooms: rows of student desks (each is a spot), teacher desk, cupboard, blackboard on the wall
  const classroom = (a, b, z0, z1, northRow) => {
    const cx = (a + b) / 2, rows = [z0 + 3.6, z0 + 6.8]; const dz = northRow ? [z0 + 2.6, z0 + 5.8, z0 + 9.0] : [z0 + 4.0, z0 + 7.2];
    const xs = b - a > 10 ? [cx - 3.6, cx + 3.6] : [cx];
    xs.forEach((x) => dz.forEach((z) => { if (z > z1 - 2.2) return; K.prop('desk', x, z, 2.6, 1.0, 0.85, { color: '#c28a4a', spot: true, spotOpts: { name: 'Class Desk' } }); }));
    K.prop('desk', cx, northRow ? z0 + 1.0 : z1 - 1.0, 2.2, 0.9, 0.95, { color: '#8a5a2b', spot: true, spotOpts: { name: "Teacher's Desk" } });
    M.decor.props.push({ type: 'board', x: cx, z: northRow ? z0 + 0.25 : z1 - 0.25, w: 4.4, d: 0.1, h: 1.4, y: 1.1, color: '#2f4f3f', rot: 0 });
  };
  north.slice(0, 3).forEach(([a, b]) => classroom(a, b, -42, C0, true)); south.slice(0, 2).forEach(([a, b]) => classroom(a, b, C1, -10, false));
  K.prop('cupboard', -37.1, -39, 0.9, 2.4, 2.1, { color: '#8a5a2b', spot: 'cupboard', spotOpts: { name: 'Class Cupboard' } });
  K.prop('cupboard', -13.1, -39, 0.9, 2.4, 2.1, { color: '#8a5a2b', spot: 'cupboard', spotOpts: { name: 'Class Cupboard' } });
  K.prop('cupboard', -37.1, -14, 0.9, 2.4, 2.1, { color: '#8a5a2b', spot: 'cupboard', spotOpts: { name: 'Class Cupboard' } });
  // art room
  K.prop('table', -10, -17, 4.0, 1.6, 0.9, { color: '#e9b44c', spot: true, spotOpts: { name: 'Art Table' } });
  K.prop('cupboard', -13.1, -12, 0.8, 2.2, 2.0, { color: '#d9822b', spot: 'cupboard', spotOpts: { name: 'Paint Cupboard' } });
  // science lab
  [[1, -39], [1, -34.5], [6.5, -39], [6.5, -34.5]].forEach(([x, z]) => K.prop('table', x, z, 3.2, 1.4, 0.95, { color: '#4b5563', spot: true, spotOpts: { name: 'Lab Table' } }));
  K.prop('cupboard', 9.0, -37, 0.9, 3.0, 2.2, { color: '#7d8795', spot: 'cupboard', spotOpts: { name: 'Chemical Cupboard' } });
  // library
  [[10.7, -37, 0.9, 5], [10.7, -31.5, 0.9, 3], [23.3, -37, 0.9, 5], [23.3, -31.5, 0.9, 3], [14.3, -41.2, 4.0, 0.9], [19.7, -41.2, 4.0, 0.9]].forEach(([x, z, w, d]) => K.prop('bookshelf', x, z, w, d, 2.4, { color: '#7a4b2a', spot: true, spotOpts: { name: 'Bookshelf' } }));
  K.prop('table', 17, -34.5, 3.4, 1.2, 0.9, { color: '#c28a4a', spot: true, spotOpts: { name: 'Reading Table' } });
  // staff room
  K.prop('table', 31, -36, 4.0, 1.8, 0.9, { color: '#8a5a2b', spot: true, spotOpts: { name: 'Staff Table' } });
  K.prop('cupboard', 37.1, -33, 0.9, 3.0, 2.1, { color: '#7d8795', spot: 'cupboard', spotOpts: { name: 'Staff Cupboard' } });
  K.prop('bench', 27, -32, 2.2, 0.9, 0.7, { color: '#a67c52', spot: true });
  // canteen
  [[8.7, -20], [15.3, -20], [8.7, -14.5], [15.3, -14.5]].forEach(([x, z]) => K.prop('table', x, z, 3.0, 1.3, 0.9, { color: '#e9b44c', spot: true, spotOpts: { name: 'Canteen Table' } }));
  K.prop('counter', 12, -11.2, 7.0, 1.0, 1.1, { color: '#b5651d', spot: 'table', spotOpts: { name: 'Canteen Counter' } });
  // principal's office
  K.prop('desk', 23, -19, 3.4, 1.4, 1.0, { color: '#5b3a1e', spot: true, spotOpts: { name: "Principal's Desk" } });
  K.prop('cupboard', 27.1, -14, 0.8, 2.6, 2.2, { color: '#5b3a1e', spot: 'cupboard', spotOpts: { name: 'Trophy Cupboard' } });
  // computer lab
  [[30, -20], [30, -15.5], [36, -20], [36, -15.5]].forEach(([x, z]) => K.prop('desk', x, z, 2.6, 1.1, 0.9, { color: '#5b6b7d', spot: true, spotOpts: { name: 'Computer Desk' } }));
  // lockers along the corridor's north wall (clear of the doors)
  [-36, -26, -14, -2, 10.5, 24].forEach((lx, i) => {
    K.prop('locker', lx, C0 + 0.4, 3.0, 0.7, 2.0, { color: ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22'][i], spot: 'cupboard', spotOpts: { name: 'Lockers', options: [{ id: 'inside', label: 'Hide Inside Locker', emoji: '🚪', type: 'fixed', fx: lx, fz: C0 + 0.4, pose: 'crouch' }], fixed: true } });
  });
  // entrance hall: pillars + plants
  K.prop('planter', -4.2, -12, 1.2, 1.2, 1.1, { color: '#c4553d', spot: true }); K.prop('planter', 4.2, -12, 1.2, 1.2, 1.1, { color: '#c4553d', spot: true });

  // ---------- outside ----------
  // assembly ground: flagpole + stage
  K.prop('pillar', 0, 2, 0.6, 0.6, 7, { color: '#cfd4da', spot: true, spotOpts: { name: 'Flagpole' } }); M.decor.props.push({ type: 'flag', x: 0, z: 2, w: 1, d: 1, h: 1, y: 6, color: '#ff9933', rot: 0 });
  K.prop('bench', -8, 6, 2.6, 0.9, 0.7, { color: '#a67c52', spot: true }); K.prop('bench', 8, 6, 2.6, 0.9, 0.7, { color: '#a67c52', spot: true });
  K.prop('board', -9, -7.6, 4.0, 0.7, 1.2, { color: '#f4d35e', spot: 'board', spotOpts: { name: 'Notice Board' } });
  // playground (west)
  const pg = { cx: -27, cz: 27 };
  K.prop('play', pg.cx - 6, pg.cz - 3, 1.8, 4.6, 2.4, { color: '#ffd23f', spot: true, tag: 'slide', spotOpts: { name: 'Slide' }, type2: 'slide' }); M.decor.props[M.decor.props.length - 1].type = 'slide';
  K.prop('play', pg.cx + 3, pg.cz - 4, 4.6, 0.6, 2.4, { color: '#3a86ff', spot: true, tag: 'swing', spotOpts: { name: 'Swings' } }); M.decor.props[M.decor.props.length - 1].type = 'swing';
  K.prop('play', pg.cx - 3, pg.cz + 5, 4.2, 0.6, 1.2, { color: '#2ec4b6', spot: true, tag: 'seesaw', spotOpts: { name: 'See-saw' } }); M.decor.props[M.decor.props.length - 1].type = 'seesaw';
  K.prop('play', pg.cx + 6, pg.cz + 3, 2.4, 2.4, 1.1, { color: '#ff9f1c', spot: true, tag: 'merry', spotOpts: { name: 'Merry-go-round' } }); M.decor.props[M.decor.props.length - 1].type = 'merry';
  // sports field (east): goalposts, benches, equipment shed
  K.prop('goal', 29, 11.5, 7.0, 0.8, 2.4, { color: '#ffffff', spot: true }); K.prop('goal', 29, 42.5, 7.0, 0.8, 2.4, { color: '#ffffff', spot: true });
  K.prop('bench', 18, 26, 0.9, 3.4, 0.7, { color: '#a67c52', spot: true }); K.prop('bench', 42, 26, 0.9, 3.4, 0.7, { color: '#a67c52', spot: true });
  K.prop('cupboard', 42, 14, 2.4, 2.4, 2.4, { color: '#c4553d', spot: 'cabin', spotOpts: { name: 'Equipment Shed' } });
  K.prop('crate', 38, 13, 2.2, 1.6, 1.4, { color: '#c9964e', spot: true });
  // bike stands near the gate, dustbins, water coolers
  K.prop('bike', 12, 40, 4.4, 1.0, 1.1, { color: '#2c3e50', spot: true, spotOpts: { name: 'Bicycles' } }); K.prop('bike', 12, 36.5, 4.4, 1.0, 1.1, { color: '#2c3e50', spot: true, spotOpts: { name: 'Bicycles' } });
  [[-10, 18], [10, 18], [-14, -7.5], [34, -7.5], [-44, 4]].forEach(([x, z]) => K.prop('bin', x, z, 1.1, 1.1, 1.2, { color: '#2f9e6e', spot: true }));
  K.prop('tank', 44, -37, 3.0, 3.0, 4.0, { color: '#d0d7de', spot: true, spotOpts: { name: 'Water Tank' }, round: true });
  K.prop('tank', -44, -37, 3.0, 3.0, 4.0, { color: '#d0d7de', spot: true, spotOpts: { name: 'Water Tank' }, round: true });
  K.prop('crate', -30, -45, 3, 1.6, 1.8, { color: '#c9964e', spot: true }); K.prop('crate', 30, -45, 3, 1.6, 1.8, { color: '#c9964e', spot: true });
  K.prop('bench', 0, -45, 3.4, 0.9, 0.7, { color: '#a67c52', spot: true });
  // gate house
  wall(-12, -5, 38, 46, { color: '#ff8a5c', h: 2.8, t: 0.3, doors: [{ side: 'E', at: 42, w: 2.2 }] });
  K.prop('desk', -8.4, 43, 1.6, 0.9, 0.9, { color: '#7d5a38' });
  K.spot('cabin', -8.5, 38, 3, 0.2, { id: 'gate_wall', name: 'Gate House Wall' });
  // trees + bushes (garden) -- as spots too
  const trees = [[-44, 14], [-44, 36], [-12, 30], [12, 30], [-22, 8], [-8, -3], [8, -3], [44, 4], [-44, -8], [44, -8], [20, 8], [40, 8], [-9, 24], [9, 24], [-44, 44], [44, 44]];
  trees.forEach(([x, z], i) => { M.decor.trees.push({ x, z, h: 5 + (i % 3), r: 0.55 }); K.rect(x, z, 1.1, 1.1, 0, 7, 'tree'); K.spot('tree', x, z, 0.55, 0.55, { id: `tree${i}` }); });
  const bushes = [[-16, 4], [-14, 6], [16, 4], [14, 6], [-36, 8], [-34, 6], [36, 6], [-18, 40], [-20, 44], [24, 6], ];
  bushes.forEach(([x, z], i) => { M.decor.bushes.push({ x, z, r: 1.25 }); K.rect(x, z, 2.1, 2.1, 0, 2.4, 'bush'); K.spot('bush', x, z, 1.05, 1.05, { id: `bush${i}`, fixed: true, options: [{ id: 'inside', label: 'Hide Inside Bushes', emoji: '🌿', type: 'fixed', fx: x, fz: z, pose: 'crouch', sfx: 'bush' }] }); });
  for (let i = 0; i < 16; i++) M.decor.flowers.push({ x: -40 + (i * 5.3) % 80, z: 8 + ((i * 7) % 3), c: i });
  [[-30, 8], [30, 6], [0, 36], [-30, 44], [30, 44], [-40, -40], [40, -40]].forEach(([x, z]) => { M.decor.lamps.push({ x, z }); K.rect(x, z, 0.35, 0.35, 0, 5, 'lamp'); });
  K.sign(0, 5.6, 46.2, '🌈 RAINBOW PUBLIC SCHOOL', 8, '#ffffff', '#d9480f', Math.PI);
  K.sign(0, 4.0, -9.7, 'WELCOME — WALK, DON\'T RUN!', 6, '#2f6fc4', '#ffffff', 0);

  // ---------- grown-ups ----------
  K.npc('ramu', 0, 8, { route: [[0, 10], [-12, 3], [-30, 16], [-8, 34], [14, 30], [30, 20], [0, -6], [0, 24]] });
  K.npc('deshpande', -20, -26, { route: [[-32, -25.5], [-8, -25.5], [14, -25.5], [32, -25.5], [0, -25.5], [-20, -25.5]], speed: 1.9 });
  K.npc('verma', 23, -13, { route: [[23, -23], [0, -25.5], [0, -8], [-2, 8], [0, -8], [23, -23]], speed: 1.8 });
  M.patrol = [[-16, 22], [16, 22], [-28, 30], [30, 30], [0, -6], [-20, -25.5], [20, -25.5], [0, -44]];
  M.noisePts = [[-31, 10], [33, 7], [0, 28], [-30, -25.5], [22, -26], [0, 14], [-40, 28], [40, 24]];
  M.eventsAllowed = ['patrol', 'distraction', 'bell', 'announce', 'roll', 'rain', 'wind', 'power'];
  return K.finish({ x: 0, z: 22 });
}
