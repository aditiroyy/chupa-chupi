// Plays a whole 2-player match against the real server, including cheating attempts. Run: npm test
await import('./server.js');
import { io } from 'socket.io-client';
import { MAP, PHYS } from './room.js';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const prof = { gender: 'boy', skin: 1, hair: 1, outfit: 1, outfit2: 2, style: 0, hairStyle: 0, hat: false };
function client(name) {
  const s = io('http://localhost:3999', { transports: ['websocket'] }); const c = { s, ev: {}, snap: null, fs: 0, pos: null, name };
  for (const e of ['lobby', 'start', 'phase', 'caught', 'over', 'fix', 'hide:ok', 'hide:no', 'unhide:ok', 'tag:miss', 'hint:res', 'hint:no', 'final', 'emote', 'noise']) s.on(e, (d) => { (c.ev[e] ||= []).push(d); if (e === 'fix') { c.pos = { x: d.x, y: d.y, z: d.z }; c.fs = d.fs; } });
  s.on('snap', (d) => { c.snap = d; });
  c.call = (ev, a) => new Promise((r) => s.emit(ev, a, r));
  c.send = (x, y, z, mode = 'run') => { c.pos = { x, y, z }; s.emit('in', { x, y, z, yaw: 0, mode, crouch: false, fs: c.fs }); };
  c.walkTo = async (tx, tz) => {                                                  // legal walking along an A* path at run speed
    const path = PHYS.findPath(c.pos.x, c.pos.z, tx, tz) || [[tx, tz]];
    for (const [px, pz] of path) { for (let g = 0; g < 400; g++) { const dx = px - c.pos.x, dz = pz - c.pos.z, d = Math.hypot(dx, dz); if (d < 0.15) break; const st = Math.min(d, 5 * 0.066); c.send(c.pos.x + (dx / d) * st, 0, c.pos.z + (dz / d) * st); await sleep(66); } }
  };
  return c;
}
const A = client('A'), B = client('B'); await sleep(300);
console.log('Lobby');
const made = await A.call('room:create', { name: 'Happy Panda', profile: prof }); ok(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(made.code), `room code ${made.code} has no vowels`);
const bad = await B.call('room:join', { code: 'ZZZZ', name: 'x', profile: prof }); ok(!!bad.error, 'wrong code is refused');
const joined = await B.call('room:join', { code: made.code.toLowerCase(), name: '<script>alert(1)</script>', profile: { ...prof, skin: 999, hat: true, gender: 'girl' } }); ok(!joined.error, 'second player joins (lowercase code works)');
await sleep(150); const lob = B.ev.lobby.at(-1); ok(!/[<>]/.test(lob.players[1].name) && /^\w+ \w+$/.test(lob.players[1].name), `unsafe name replaced by "${lob.players[1].name}"`); ok(lob.players[1].profile.skin <= 7 && lob.players[1].profile.hat === false, 'profile values clamped');
B.s.emit('lobby:settings', { seek: 'long', maxPlayers: 3 }); await sleep(120); ok(B.ev.lobby.at(-1).settings.seek === 'normal', 'a guest cannot change room options');
A.s.emit('lobby:settings', { seek: 'long', hide: 'short', difficulty: 'hard', events: false, maxPlayers: 3 }); await sleep(150); let L = B.ev.lobby.at(-1).settings; ok(L.seek === 'long' && L.hide === 'short' && L.difficulty === 'hard' && L.events === false && L.maxPlayers === 3, 'host changes options and the guest sees them');
A.s.emit('lobby:settings', { seek: 'forever', hide: 99999, difficulty: {}, events: 'yes', maxPlayers: 1 }); await sleep(150); L = B.ev.lobby.at(-1).settings; ok(L.seek === 'long' && L.hide === 'short' && L.maxPlayers === 3 && L.events === false, 'nonsense option values are ignored');
A.s.emit('lobby:settings', { events: true, difficulty: 'easy', maxPlayers: 10, hide: 'normal', seek: 'short' }); await sleep(120);
let st = await B.call('lobby:start', {}); ok(!!st.error, 'non-host cannot start');
st = await A.call('lobby:start', {}); ok(/READY/.test(st.error || ''), 'host must wait for ready');
B.s.emit('lobby:ready', { on: true }); await sleep(100); st = await A.call('lobby:start', {}); ok(!st.error, 'host starts the match'); await sleep(200);
const startA = A.ev.start[0]; const finderId = startA.finderId; const F = made.id === finderId ? A : B, H = F === A ? B : A; ok(startA.players.filter((p) => p.role === 'finder').length === 1, 'exactly one Finder chosen');
const sp = startA.spawn; for (const c of [A, B]) { const me = sp.find((q) => q.id === (c === A ? made.id : joined.id)); c.pos = { x: me.x, y: 0, z: me.z }; }
await sleep(600); ok(H.snap?.ph === 'hide', 'server moved to HIDE phase on its own');
console.log('Anti-cheat');
const before = { ...H.pos }; H.send(before.x + 30, 0, before.z); await sleep(300); ok(H.ev.fix?.length > 0, 'teleport 30 m is rejected and corrected');
const e2 = H.ev.fix.length; F.send(F.pos.x + 1, 0, F.pos.z); await sleep(300); ok(F.ev.fix?.length > 0, 'Finder cannot move while counting');
H.s.emit('hide', { spot: 'tank_A', opt: 'behind' }); await sleep(200); ok(H.ev['hide:no']?.length === 1, 'hiding far from a spot is refused');
console.log('Hiding');
const spot = MAP.spots.filter((s) => s.id.startsWith('bush')).sort((a, b) => Math.hypot(a.x - H.pos.x, a.z - H.pos.z) - Math.hypot(b.x - H.pos.x, b.z - H.pos.z))[0];
H.fs = H.ev.fix.at(-1).fs; H.pos = { ...H.ev.fix.at(-1) }; await H.walkTo(spot.x + spot.hx + 1.2, spot.z); H.s.emit('hide', { spot: spot.id, opt: 'inside' }); await sleep(250);
ok(H.ev['hide:ok']?.length === 1, `Hider hides in ${spot.id}`); const me = H.snap.p.find((p) => p.h);
ok(!!me, 'Hider sees own hidden state'); ok(!F.snap.p.some((p) => p.h), 'Finder is NOT told where the Hider is hiding');
console.log('Seeking');
await sleep(3300); ok(F.snap.ph === 'seek', 'seek phase started'); F.s.emit('tag', {}); await sleep(200); ok(!F.ev.caught && F.ev['tag:miss']?.length === 1, 'tagging far from anyone only "peeks"');
F.s.emit('hint', {}); await sleep(200); ok(F.ev['hint:res']?.[0]?.none === true, 'hint far away finds nothing and costs nothing');
F.fs = F.ev.fix.at(-1)?.fs ?? 0; F.pos = { ...(F.ev.fix.at(-1) || F.pos) };
await F.walkTo(spot.x + spot.hx + 6, spot.z); await sleep(6200); F.s.emit('hint', {}); await sleep(250); const hr = F.ev['hint:res'].at(-1); ok(!hr.none && Math.hypot(hr.x - spot.x, hr.z - spot.z) > 1.5, `hint arrives ("${hr.text}") but not at the exact spot`);
await F.walkTo(spot.x + spot.hx + 0.45, spot.z); await sleep(100);
for (let i = 0; i < 6; i++) { const dx = spot.x - F.pos.x, dz = spot.z - F.pos.z, d = Math.hypot(dx, dz); if (d < 1.6) break; F.send(F.pos.x + (dx / d) * 0.2, 0, F.pos.z + (dz / d) * 0.2); await sleep(66); } F.s.emit('tag', {}); await sleep(400); ok(F.ev.caught?.length === 1 || A.ev.caught?.length === 1, 'Finder near the hiding spot catches the Hider');
await sleep(500); const over = F.ev.over?.[0]; ok(!!over && over.reason === 'allcaught' && !over.hidersWin, 'match ends: everyone caught, Finders win'); ok(over?.players.every((p) => p.role === 'finder'), 'team expansion: caught Hider became a Finder');
console.log('Safety');
A.s.emit('emote', { id: '👍' }); A.s.emit('emote', { id: 'hello world' }); await sleep(200); ok(B.ev.emote?.length === 1 && B.ev.emote[0].id === '👍', 'only preset emotes are delivered');
B.s.emit('block', { id: made.id }); await sleep(100); await sleep(1600); A.s.emit('emote', { id: '🎉' }); await sleep(200); ok(B.ev.emote.length === 1, 'blocked player’s emotes are not delivered');
console.log('Reconnect');
const tok = joined.token; B.s.disconnect(); await sleep(300); const B2 = client('B2'); await sleep(200); const rj = await B2.call('room:rejoin', { code: made.code, token: tok }); ok(rj.id === joined.id, 'a dropped player can rejoin with their token');
const bogus = await client('x').call('room:rejoin', { code: made.code, token: 'nope' }); ok(!!bogus.error, 'rejoin with wrong token fails');
console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
