// Unit test for the server NPCs (no network): npm run test:npc
import { Room } from './room.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const log = []; const mk = (n) => ({ emit: (ev, d) => log.push([n, ev, d]) });
const room = new Room('TEST', null, () => {}); const a = room.addPlayer(mk('A'), 'Happy Panda', {}).p, b = room.addPlayer(mk('B'), 'Zippy Tiger', {}).p; b.ready = true;
room.start(a); const fin = [a, b].find((p) => p.role === 'finder'), hid = [a, b].find((p) => p.role === 'hider');
room.phase = 'seek'; room.phaseT = 100; const sim = room.sim; const evs = (t) => log.filter(([, e, d]) => e === 'nev' && d.t === t);
ok(sim.snapshot().length === 7 && sim.snapshot().filter((n) => n.a).length === 6, '7 grown-ups exist, 6 active (car owner not yet)');
// put the hider right in front of the watchman and let time pass
sim.raju.state = 'idle'; sim.raju.timer = 99; sim.raju.pos = { x: 0, y: 0, z: 30 }; sim.raju.yaw = 0; hid.pos = { x: 0, y: 0, z: 34 }; hid.mode = 'run'; hid.speed = 5; fin.frozen = true;
for (let i = 0; i < 150; i++) { hid.pos = hid.pos.z > 31 && sim.raju.state !== 'scold' ? hid.pos : hid.pos; sim.update(1 / 15); }
ok(evs('spotted').length >= 1 && log.some(([n, e, d]) => n === (hid === a ? 'A' : 'B') && e === 'nev' && d.t === 'spotted'), 'watchman spots a noisy Hider and only THAT player is told');
ok(evs('say').length >= 1, 'watchman scolds out loud (everyone hears it)');
ok(Date.now() < hid.stunUntil + 3000 && hid.stats.scolded >= 1, 'scolded Hider is stunned and counted, not caught');
ok(hid.role === 'hider' && !hid.caught, 'NPC never catches anyone for the Finder team');
// scolding forces a hidden Hider out
const sp = Object.values(room.sim ? {} : {}); hid.hidden = { spot: { kind: 'bush' }, opt: { pose: 'crouch' }, entry: { x: 0, y: 0, z: 34 }, to: { x: 0, y: 0, z: 34 }, t: 20 }; log.length = 0; sim.scoldEffect(sim.raju, hid);
ok(!hid.hidden && log.some(([, e]) => e === 'unhide:ok'), 'a scolded hidden Hider is forced out of hiding');
// events
for (const t of ['patrol', 'terrace', 'evening', 'carowner', 'mother', 'dog', 'complaint', 'rain', 'lift', 'distraction']) { room.sim.gupta.active = false; ok(sim.trigger(t) !== undefined, `event "${t}" runs`); }
ok(room.weather.tr === 1 && room.lifts[1].status === 'stopped', 'rain and lift-maintenance change shared room state');
ok(sim.trigger('wind') && room.weather.tw === 1 && evs('weather').length >= 1, 'wind starts and the server tells everyone the weather');
for (let i = 0; i < 15 * 5; i++) room.weather.update(1 / 15); ok(room.weather.rain > 0.2 && room.weather.rain < 1, 'rain builds up gradually, not instantly');
ok(room.weather.noiseMul < 0.95 && room.weather.sightMul < 1, 'rain makes footsteps quieter and sight a little shorter');
for (let i = 0; i < 1500; i++) { sim.update(1 / 15); room.phaseT = 100; } ok(true, '100 s of NPC simulation ran without errors');
sim.motherKid = hid; sim.motherAt = Date.now(); sim.motherReply(hid, 0); ok(hid.slowUntil > Date.now(), 'telling Mummy "coming" slows the Hider briefly');
// ---- fair Finder rotation and leaving mid-match
{ const R = new Room('ROT', null, () => {}); const ps = ['Happy Panda', 'Zippy Tiger', 'Giggly Bunny'].map((n) => R.addPlayer(mk(n), n, {}).p); ps.forEach((q) => { q.ready = true; });
  const seen = []; for (let i = 0; i < 3; i++) { R.start(ps[0]); seen.push(ps.find((q) => q.role === 'finder').id); R.phase = 'lobby'; ps.forEach((q) => { q.ready = true; }); }
  ok(new Set(seen).size === 3, `3 rounds, 3 players: everybody is Finder once (${seen.join(',')})`);
  R.start(ps[0]); R.phase = 'seek'; const f = ps.find((q) => q.role === 'finder'); log.length = 0; R.removePlayer(f);
  const nf = [...R.players.values()].filter((q) => q.role === 'finder'); ok(nf.length === 1 && log.some(([, e]) => e === 'promoted'), 'Finder leaves mid-match: a Hider becomes the new Finder');
  const rest = [...R.players.values()]; log.length = 0; R.removePlayer(rest[0]); ok(R.phase === 'over' && log.some(([, e, d]) => e === 'over' && d.reason === 'alone'), 'only one player left: match ends politely'); }
// ---- the Warehouse and the School: each room runs its own map and its own grown-ups
for (const [mid, kinds] of [['warehouse', ['bahadur', 'kishan', 'mehta']], ['school', ['ramu', 'deshpande', 'verma']]]) {
  const R = new Room('M' + mid, null, () => {}); const p1 = R.addPlayer(mk('A'), 'Happy Panda', {}).p, p2 = R.addPlayer(mk('B'), 'Zippy Tiger', {}).p; p2.ready = true;
  R.setSettings(p1, { map: mid }); ok(R.settings.map === mid, `host can pick the ${mid} map`); R.setSettings(p2, { map: 'school' }); R.start(p1);
  ok(R.settings.map === mid && R.map.id === mid, `only the host can change the map (${mid})`);
  const S = R.sim; ok(S.list.map((n) => n.kind).join() === kinds.join(), `${mid}: the right grown-ups appear (${kinds.join(', ')})`);
  R.phase = 'seek'; R.phaseT = 100; let bad = 0; for (const t of ['patrol', 'distraction', 'rain', 'wind', 'power', ...R.map.eventsAllowed.filter((k) => !['patrol', 'distraction', 'rain', 'wind', 'power'].includes(k))]) { try { S.trigger(t); } catch (e) { bad++; console.log(e); } }
  for (let i = 0; i < 15 * 90; i++) { try { S.update(1 / 15); } catch (e) { bad++; if (bad < 3) console.log(e); break; } R.phaseT = 100; }
  ok(bad === 0, `${mid}: every event and 90 s of simulation run without errors`);
  const spot = R.map.spots[5], h = [p1, p2].find((q) => q.role === 'hider'); h.stunUntil = 0; h.frozen = false; h.hidden = null; h.npcImmune = 0; h.pos = { x: spot.x + spot.hx + 1.2, y: 0, z: spot.z }; log.length = 0; R.hide(h, spot.id, spot.options[0].id);
  ok(!!h.hidden, `${mid}: a Hider can hide in a spot of this map`);
}
// ---- Event token: only the previous winner, once per round, in the seek phase
{ const R = new Room('TOK', null, () => {}); const p1 = R.addPlayer(mk('A'), 'Happy Panda', {}).p, p2 = R.addPlayer(mk('B'), 'Zippy Tiger', {}).p; p2.ready = true; R.start(p1);
  const h = [p1, p2].find((q) => q.role === 'hider'), f = [p1, p2].find((q) => q.role === 'finder'); ok(!h.evToken && !f.evToken, 'first round: nobody has an Event Token yet');
  R.phase = 'seek'; R.phaseT = 100; R.seekElapsed = 30; R.useToken(h, 'rain'); ok(R.weather.tr === 0, 'no token = nothing happens');
  R.phase = 'seek'; R.end('time'); ok(R.nextTokens.includes(h.id) && !R.nextTokens.includes(f.id), 'Hiders won: the surviving Hider earns a token for the next round');
  R.phase = 'lobby'; p1.ready = p2.ready = true; R.start(p1); const h2 = [p1, p2].find((q) => q.id === h.id);
  R.phase = 'seek'; R.phaseT = 100; R.seekElapsed = 30; R.useToken(h2, 'rain'); ok(R.weather.tr === 1 && R.tokenUsed && h2.evToken === 0, 'token starts the event and is used up');
  R.useToken(h2, 'wind'); ok(R.weather.tw === 0, 'a used token cannot be used twice'); }
console.log(fails ? `\n${fails} FAILED` : '\nALL NPC CHECKS PASSED'); process.exit(fails ? 1 : 0);
