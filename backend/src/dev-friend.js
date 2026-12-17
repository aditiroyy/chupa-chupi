// A scripted "friend" for testing online play without a second device.
//   node src/dev-friend.js ABCD      (ABCD = the room code shown in your lobby)
// It joins, presses READY, then plays: as a Hider it hides at the nearest bush; as a Finder it chases visible Hiders.
import { io } from 'socket.io-client';
import { MAP, PHYS } from './room.js';
import { rectDist } from '../../shared/physics.js';
const code = (process.argv[2] || '').toUpperCase(); const url = process.env.SERVER || 'http://localhost:3001';
if (!code) { console.log('usage: node src/dev-friend.js ROOMCODE'); process.exit(1); }
const s = io(url, { transports: ['websocket'] }); let id = null, me = { x: 0, y: 0, z: 0 }, fs = 0, phase = 'lobby', role = 'hider', snap = null, hiddenNow = false, target = null, mode = 'run';
const profile = { gender: 'boy', skin: 3, hair: 2, outfit: 6, outfit2: 1, style: 1, hairStyle: 1, hat: true };
s.on('connect', () => s.emit('room:join', { code, name: 'Speedy Parrot', profile }, (r) => { if (r.error) { console.log('join failed:', r.error); process.exit(1); } id = r.id; console.log('joined room', r.code); s.emit('lobby:ready', { on: true }); }));
s.on('start', (m) => { const sp = m.spawn.find((q) => q.id === id); me = { x: sp.x, y: 0, z: sp.z }; role = m.players.find((p) => p.id === id).role; hiddenNow = false; target = null; fs = 0; console.log('match started, I am a', role); });
s.on('fix', (d) => { me = { x: d.x, y: d.y, z: d.z }; fs = d.fs; });
s.on('caught', (d) => { if (d.h === id) { role = 'finder'; hiddenNow = false; console.log('I was caught!'); } });
s.on('hide:ok', (d) => { hiddenNow = true; me = { ...d.to }; console.log('hidden in', d.spot); });
s.on('unhide:ok', (d) => { hiddenNow = false; me = { x: d.x, y: d.y, z: d.z }; fs = d.fs; });
s.on('over', (m) => { console.log('match over:', m.reason, m.hidersWin ? 'hiders win' : 'finders win'); phase = 'over'; setTimeout(() => s.emit('again', {}), 800); });
s.on('lobby', () => { if (phase === 'over') { phase = 'lobby'; s.emit('lobby:ready', { on: true }); } });
s.on('snap', (d) => { snap = d; phase = d.ph; });
function stepToward(tx, tz) {
  const path = PHYS.findPath(me.x, me.z, tx, tz); const [px, pz] = path && path.length ? path[0] : [tx, tz]; const dx = px - me.x, dz = pz - me.z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, 5.2 * 0.1);
  me = { x: me.x + (dx / d) * st, y: 0, z: me.z + (dz / d) * st }; s.emit('in', { ...me, yaw: Math.atan2(dx, dz), mode, crouch: false, fs });
}
setInterval(() => {
  if (phase !== 'hide' && phase !== 'seek') return;
  if (role === 'hider' && !hiddenNow) {
    if (!target) target = MAP.spots.filter((p) => p.kind === 'bush').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[(Math.random() * 3) | 0];
    if (rectDist(me, target) < 2) { s.emit('hide', { spot: target.id, opt: target.options[0].id }); return; }
    stepToward(target.x, target.z);
  } else if (role === 'finder' && phase === 'seek' && snap) {
    const vis = snap.p.filter((p) => p.k === 'hider' && p.i !== id).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
    if (vis) stepToward(vis.x, vis.z); else if (Math.random() < 0.02) s.emit('hint', {});
  }
}, 100);
