// CHUPA CHUPI multiplayer server (Socket.IO). Run: npm start  (default port 3001)
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { Room } from './room.js';

const PORT = Number(process.env.PORT || 3001);
const ORIGIN = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true;   // dev: any origin; production: set CORS_ORIGIN
const http = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('Chupa Chupi server is running.\n'); });
const io = new Server(http, { cors: { origin: ORIGIN }, maxHttpBufferSize: 4e4, pingInterval: 5000, pingTimeout: 8000 });
const rooms = new Map();
const ALPHA = 'BCDFGHJKLMNPQRSTVWXZ';                                              // no vowels: codes can never spell a word
const newCode = () => { for (;;) { const c = Array.from({ length: 4 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join(''); if (!rooms.has(c)) return c; } };

io.on('connection', (sock) => {
  let room = null, me = null, fails = 0, blockedUntil = 0, msgs = 0;
  const rate = setInterval(() => { msgs = 0; }, 1000);                                // flood protection: 60 messages / second
  sock.use((_, next) => { if (++msgs > 60) return; next(); });
  const attach = (r, p) => { room = r; me = p; sock.join(r.code); };
  const on = (ev, fn) => sock.on(ev, (a, ack) => { try { fn(a || {}, typeof ack === 'function' ? ack : () => {}); } catch (e) { console.error(ev, e.message); } });

  on('room:create', (a, ack) => {
    if (room) return ack({ error: 'Already in a room' });
    const code = newCode(); const r = new Room(code, io, (c) => rooms.delete(c)); rooms.set(code, r);
    const res = r.addPlayer(sock, a.name, a.profile); if (res.error) return ack(res); attach(r, res.p); ack({ code, id: res.p.id, token: res.p.token });
  });
  on('room:join', (a, ack) => {
    if (room) return ack({ error: 'Already in a room' });
    if (Date.now() < blockedUntil) return ack({ error: 'Too many tries. Wait a few seconds!' });
    const r = rooms.get(String(a.code || '').toUpperCase().slice(0, 4));
    if (!r) { if (++fails >= 5) { blockedUntil = Date.now() + 15000; fails = 0; } return ack({ error: 'No room with that code' }); }
    const res = r.addPlayer(sock, a.name, a.profile); if (res.error) return ack(res); attach(r, res.p); ack({ code: r.code, id: res.p.id, token: res.p.token });
  });
  on('room:rejoin', (a, ack) => {
    const r = rooms.get(String(a.code || '').toUpperCase()); const p = r?.findByToken(String(a.token || ''));
    if (!p) return ack({ error: 'Cannot rejoin' }); attach(r, p); r.reconnect(p, sock);
    ack({ code: r.code, id: p.id, phase: r.phase, lobby: { code: r.code, time: r.time, hostId: r.hostId, players: r.roster() } });
    if (r.phase !== 'lobby') sock.emit('resume', { phase: r.phase, time: r.time, finderId: r.finderId, players: r.roster(), phaseT: r.phaseT, final: r.final });
  });
  on('room:leave', (a, ack) => { if (room) { const r = room, p = me; sock.leave(r.code); room = me = null; r.removePlayer(p); } ack({}); });
  on('lobby:ready', (a) => room?.setReady(me, a.on));
  on('lobby:settings', (a) => room?.setSettings(me, a));
  on('lobby:time', (a) => room?.setTime(me, a.time));
  on('lobby:start', (a, ack) => ack(room ? room.start(me) : { error: 'No room' }));
  on('again', () => room?.backToLobby(me));
  on('in', (a) => room?.move(me, a));
  on('hide', (a) => room?.hide(me, String(a.spot), String(a.opt)));
  on('unhide', () => room?.unhide(me));
  on('tag', () => room?.tag(me));
  on('hint', () => room?.hint(me));
  on('boost', () => room?.boost(me));
  on('distract', () => room?.distract(me));
  on('token', (m) => room?.useToken(me, m?.ev));
  on('lift', (a) => room?.lift(me, String(a.block), a.dir));
  on('mreply', (a) => room?.sim?.motherReply(me, a.i));
  on('emote', (a) => room?.emote(me, a.id));
  on('block', (a) => room?.block(me, a.id | 0));
  on('report', (a) => room?.report(me, a.id | 0));
  sock.on('disconnect', () => { clearInterval(rate); if (room && me) room.disconnect(me); });
});
http.listen(PORT, '0.0.0.0', () => console.log(`Chupa Chupi server listening on :${PORT}`));
