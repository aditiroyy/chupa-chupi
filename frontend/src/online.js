// Online play: rooms with invite codes, lobby, and wiring between the server and the game.
// Child-safety: no free text anywhere (names come from a list, chat is 6 preset emotes), private rooms (code only),
// a parent must switch online play on once, and every player can be blocked or reported.
import * as THREE from 'three';
import { Net } from './net.js';
import { audio } from './engine/audio.js';
import { EVENTS, MOTHER_REPLIES } from '../../shared/dialogue.js';

const $ = (id) => document.getElementById(id);
const EMOTES = ['👋', '😂', '🤫', '👍', '🎉', '😮'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initOnline(ctx) {
  const { game, hud, input, ls, modal, show, getProfile, settings, applySettings, toast } = ctx;
  let net = null, lobby = null, inMatch = false;

  // ---------------------------------------------------------------- parent gate (once)
  function requireParent(then) {
    if (settings.online) return then();
    const a = 3 + ((Math.random() * 6) | 0), b = 4 + ((Math.random() * 5) | 0);
    $('parent-body').innerHTML = `<div class="gate"><p>🌐 Playing with friends online uses invite codes.<br>Ask a grown-up to solve:<br><b style="font-size:28px">${a} + ${b} = ?</b></p><input id="gate-in" inputmode="numeric" maxlength="2"> <button class="btn sm go" id="gate-ok">Allow</button></div>`;
    modal('parent', true);
    $('gate-ok').onclick = () => { if (Number($('gate-in').value) === a + b) { settings.online = true; applySettings(); modal('parent', false); then(); } else { audio.sfx('warn'); $('gate-in').value = ''; } };
  }

  // ---------------------------------------------------------------- connection
  async function ensureNet() {
    if (!net) { net = new Net(); wire(net); }
    try { await net.connect(); return true; } catch { toast("📡 Can't reach the game server. Ask a grown-up to start it (npm start in the backend folder)."); net = null; return false; }
  }
  function needProfile() { if (ls.get('cc_profile', null)) return false; toast('✨ First, make your character!'); show('avatar'); return true; }

  $('btn-create').onclick = () => { audio.init(); audio.sfx('click'); if (needProfile()) return; requireParent(async () => {
    if (!(await ensureNet())) return; const p = getProfile(); const r = await net.create(p.name, p);
    if (r.error) return toast('😕 ' + r.error); lobbyShow();
  }); };
  $('btn-join').onclick = () => { audio.init(); audio.sfx('click'); if (needProfile()) return; requireParent(() => { $('join-err').textContent = ''; $('join-code').value = ''; modal('join', true); setTimeout(() => $('join-code').focus(), 50); }); };
  $('join-code').oninput = (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };
  $('join-go').onclick = async () => {
    const code = $('join-code').value; if (code.length !== 4) { $('join-err').textContent = 'The code has 4 letters.'; return; }
    $('join-err').textContent = 'Connecting…'; if (!(await ensureNet())) { $('join-err').textContent = ''; modal('join', false); return; }
    const p = getProfile(); const r = await net.join(code, p.name, p);
    if (r.error) { $('join-err').textContent = '😕 ' + r.error; audio.sfx('warn'); return; }
    modal('join', false); lobbyShow();
  };
  const openJoin = () => { audio.init(); if (!ls.get('cc_profile', null)) { toast('✨ First, make your character!'); show('avatar'); return; } requireParent(() => { $('join-err').textContent = ''; $('join-code').value = ''; modal('join', true); setTimeout(() => $('join-code').focus(), 50); }); };
  $('join-code').onkeydown = (e) => { if (e.key === 'Enter') $('join-go').click(); };

  function lobbyShow() { show('lobby'); renderLobby(); }
  async function leaveRoom(goHome = true) {
    inMatch = false; if (net) await net.leave(); net = null; lobby = null; game.leaveOnline(); modal('players', false); $('screen-results').classList.remove('show');
    if (goHome) show('home');
  }
  $('lobby-leave').onclick = () => leaveRoom();

  // ---------------------------------------------------------------- lobby UI
  function avatarEmoji(p) { return p.profile.gender === 'girl' ? '👧' : '👦'; }
  function renderLobby() {
    if (!lobby) return; const me = net?.id, amHost = lobby.hostId === me;
    $('lobby-code').textContent = lobby.code;
    $('lobby-players').innerHTML = lobby.players.map((p) => `<div class="lp ${p.id === me ? 'me' : ''}"><span class="lp-av">${avatarEmoji(p)}</span><b>${esc(p.name)}${p.id === me ? ' (you)' : ''}</b><span class="lp-badges">${p.host ? '👑' : p.ready ? '✅' : '⏳'}${p.connected ? '' : ' 📶'}</span></div>`).join('')
      + Array.from({ length: Math.max(0, 5 - lobby.players.length) }, () => '<div class="lp empty"><span class="lp-av">➕</span><b>Waiting for a friend…</b></div>').join('');
    document.querySelectorAll('#lobby-time .tcard').forEach((t) => { t.classList.toggle('on', t.dataset.time === lobby.time); t.disabled = !amHost; });
    const others = lobby.players.filter((p) => p.id !== lobby.hostId), allReady = others.every((p) => p.ready), enough = lobby.players.length >= lobby.min;
    const main = $('lobby-main'), note = $('lobby-note');
    if (amHost) { main.textContent = '🏃 START GAME'; main.disabled = !(enough && allReady); note.textContent = !enough ? 'Share the room code with a friend. You need at least 2 players.' : !allReady ? 'Waiting for everyone to press READY…' : 'Everybody is ready!'; }
    else { const mine = lobby.players.find((p) => p.id === me); main.textContent = mine?.ready ? '✅ READY! (tap to undo)' : "👍 I'M READY"; main.disabled = false; note.textContent = 'The host will start the game.'; }
    $('lobby-count').textContent = `${lobby.players.length} / ${lobby.settings?.maxPlayers || 10} players`; renderOpts();
  }
  // Host-only room options (everyone else sees them, greyed out). The server checks every value again.
  const OPT = [
    ['maxPlayers', '👥 Max players', [[2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']]],
    ['seek', '⏱️ Round time', [['short', 'Short · 1:40'], ['normal', 'Normal · 3:00'], ['long', 'Long · 5:00']]],
    ['hide', '🏃 Hiding head start', [['short', '20 s'], ['normal', '30 s'], ['long', '45 s']]],
    ['difficulty', '🎚️ Difficulty', [['easy', 'Easy · slow Finder'], ['normal', 'Intermediate · fair'], ['hard', 'Difficult · sharp Finder']]],
    ['events', '🌧️ Random events', [[true, 'On'], [false, 'Off']]],
  ];
  function renderOpts() {
    const amHost = lobby.hostId === net?.id, s = lobby.settings || {};
    $('lobby-opts').innerHTML = `<div class="opt-head">⚙️ Game options ${amHost ? '' : '<small>(only the host can change these)</small>'}</div>` + `<div class="opt-row"><span>🗺️ Map</span><div class="seg">${[['society', '🏢 Society'], ['warehouse', '📦 Warehouse'], ['school', '🏫 School']].map(([v, t]) => `<button data-opt="map" data-val="${v}" class="${(s.map || 'society') === v ? 'on' : ''}" ${!amHost ? 'disabled' : ''}>${t}</button>`).join('')}</div></div>`
      + OPT.map(([k, label, vals]) => `<div class="opt-row"><span>${label}</span><div class="seg">${vals.map(([v, t]) => `<button data-opt="${k}" data-val="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}" ${!amHost || (k === 'maxPlayers' && v < lobby.players.length) ? 'disabled' : ''}>${t}</button>`).join('')}</div></div>`).join('');
    $('lobby-opts').querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => { const k = b.dataset.opt, raw = b.dataset.val, v = raw === 'true' ? true : raw === 'false' ? false : /^\d+$/.test(raw) ? +raw : raw; net.send('lobby:settings', { [k]: v }); audio.sfx('pop'); }));
  }
  $('lobby-main').onclick = async () => {
    if (!lobby || !net) return; audio.sfx('pop');
    if (lobby.hostId === net.id) { const r = await net.ask('lobby:start', {}); if (r.error) toast('😕 ' + r.error); }
    else net.send('lobby:ready', { on: !lobby.players.find((p) => p.id === net.id)?.ready });
  };
  document.querySelectorAll('#lobby-time .tcard').forEach((t) => (t.onclick = () => { if (lobby && lobby.hostId === net?.id) { net.send('lobby:time', { time: t.dataset.time }); audio.sfx('pop'); } }));
  $('lobby-copy').onclick = async () => { try { await navigator.clipboard.writeText(lobby.code); toast('📋 Code copied! Send it to your friend.'); } catch { toast('📋 Tell your friend the code: ' + lobby.code); } };
  $('lobby-players-btn').onclick = () => openPlayers();

  // ---------------------------------------------------------------- players: block & report
  function openPlayers() {
    if (!lobby || !net) return;
    $('players-body').innerHTML = lobby.players.filter((p) => p.id !== net.id).map((p) => `<div class="lp"><span class="lp-av">${avatarEmoji(p)}</span><b>${esc(p.name)}</b><span class="lp-badges"><button class="mini2" data-block="${p.id}" title="Block">🚫 Block</button><button class="mini2" data-report="${p.id}" title="Report">🚩 Report</button></span></div>`).join('') || '<p>No one else is here.</p>';
    $('players-body').querySelectorAll('[data-block]').forEach((b) => (b.onclick = () => { net.send('block', { id: +b.dataset.block }); b.textContent = '✅ Blocked'; b.disabled = true; toast("🚫 Blocked. You won't see their emotes."); }));
    $('players-body').querySelectorAll('[data-report]').forEach((b) => (b.onclick = () => { net.send('report', { id: +b.dataset.report }); b.textContent = '✅ Reported'; b.disabled = true; toast('🚩 Thank you! A grown-up can review reports.'); }));
    modal('players', true);
  }
  $('hud-players').onclick = openPlayers;
  $('emote-tray').innerHTML = EMOTES.map((e) => `<button data-e="${e}">${e}</button>`).join('');
  $('emote-tray').querySelectorAll('button').forEach((b) => (b.onclick = () => { net?.send('emote', { id: b.dataset.e }); $('emote-tray').classList.add('hidden'); }));
  $('hud-emote').onclick = () => $('emote-tray').classList.toggle('hidden');

  // ---------------------------------------------------------------- results buttons
  $('btn-again').onclick = () => {
    if (!net) return; // solo handled in main.js
    $('screen-results').classList.remove('show'); inMatch = false; game.startAttract(); game.leaveOnline(); input.enabled = false; net.send('again'); show('lobby'); renderLobby();
    $('lobby-note').textContent = 'Waiting for everyone to come back to the room…'; $('lobby-main').disabled = true;
  };
  const soloAgain = $('btn-again').onclick;
  ctx.setSoloAgain((fn) => { $('btn-again').onclick = () => (net && lobby ? soloAgain() : fn()); });
  const soloHome = ctx.homeFn; $('btn-home').onclick = () => (net ? leaveRoom() : soloHome());

  // ---------------------------------------------------------------- server events -> game
  function wire(n) {
    n.on('lobby', (d) => { lobby = d; if (!inMatch) { if (!$('screen-lobby').classList.contains('show') && net?.code) lobbyShow(); else renderLobby(); } });
    n.on('roster', (d) => {
      if (!lobby) return; lobby.players = d.players; if (!inMatch) return renderLobby();
      const ids = new Set(d.players.map((p) => p.id)); const gone = game.entities.filter((e) => e.netId && !ids.has(e.netId));
      gone.forEach((e) => { game.scene.remove(e.root); game.hud.toast(`👋 ${e.name} left the game`, 'info'); }); if (gone.length) { game.entities = game.entities.filter((e) => !gone.includes(e)); game.refreshTeams(); }
    });
    n.on('start', (m) => {
      inMatch = true; ['lobby', 'results', 'home', 'avatar', 'map'].forEach((s) => $('screen-' + s).classList.remove('show')); modal('players', false); modal('join', false);
      input.reset(); input.enabled = false; game.startOnlineMatch(m, net, getProfile()); input.enabled = true;
    });
    n.on('phase', (d) => { if (!game.net) return; game.phaseT = d.phaseT; if (d.phase === 'hide') { hud.countdown(null); game.beginHide(); } else if (d.phase === 'seek') game.beginSeek(); });
    n.on('snap', (d) => game.onSnap(d));
    n.on('fix', (d) => game.onFix(d));
    n.on('hide:ok', (d) => game.onHideOk(d));
    n.on('hide:no', (d) => { hud.toast(d?.why === 'taken' ? '🙈 Someone is already hiding there!' : 'Get a little closer to the hiding spot!', 'warn'); audio.sfx('warn'); });
    n.on('unhide:ok', (d) => game.onUnhideOk(d));
    n.on('tag:miss', (d) => { if (d.spot) { hud.toast(`🔎 Nobody in the ${d.spot.toLowerCase()}...`, 'info'); audio.sfx('pop'); } else hud.toast('Get closer to someone or a hiding spot!', 'info'); });
    n.on('caught', (d) => game.onCaught(d));
    n.on('final', (d) => { if (!game.net) return; game.phaseT = d.phaseT; game.triggerFinal(); });
    n.on('over', (m) => game.onOver(m));
    n.on('promoted', (d) => { if (!game.net) return; const e = game.netEntity(d.id); if (!e) return; if (e.hidden?.entry) game.unhide(e, false); e.hidden = null; e.role = 'finder'; e.team = 'finder'; game.refreshTeams();
      if (e === game.me) { hud.banner('YOU ARE THE NEW FINDER! 🔎', 'The Finder left, so it is your turn to search!', '#ff7a00', 3400); hud.setRoleBadge('finder'); hud.coach('finder'); e.hintsLeft = 3; e.stun = 3; } else hud.toast(`🔎 ${e.name} is the new Finder!`, 'info'); });
    n.on('hint:res', (r) => game.chupi.netHint(game.me, r));
    n.on('hint:no', (d) => { hud.toast(d.why === 'cd' ? `CHUPI is resting… ${d.cd}s` : 'No CHUPI hints left!', d.why === 'cd' ? 'info' : 'warn'); audio.sfx('warn'); });
    n.on('distract:ok', (d) => { game.me.distLeft = d.left; audio.sfx('object', { x: d.x, y: 1, z: d.z }); hud.toast('🔔 Plink! A sound far away... sneaky!', 'good'); });
    n.on('token', (d) => { game.evToken = d.have; hud.setToken(d.have); });
    n.on('noise', (d) => game.emitNoise(new THREE.Vector3(d.x, 0, d.z), d.r, d.kind, null));
    n.on('nev', (e) => {
      if (!game.net) return; const me = game.me;
      switch (e.t) {
        case 'say': game.npcs.netSay(e.kind, e.text, { x: e.x, y: e.y, z: e.z }); break;
        case 'sfx': audio.sfx(e.name, { x: e.x, y: e.y, z: e.z }); break;
        case 'banner': hud.eventBanner(EVENTS[e.type], e.sub || ''); break;
        case 'chupi': game.chupi.say(e.text, true); break;
        case 'spotted': audio.sfx('warn'); hud.toast(`💂 ${e.who} SPOTTED YOU!`, 'danger'); hud.shake(); break;
        case 'scolded': me.stun = e.stun; me.stats.scolded++; me.moveIntent = null; hud.toast('😅 Oops! Leave this area or find another hiding spot!', 'warn'); break;
        case 'toast': hud.toast(e.text, e.kind); if (e.sfx) audio.sfx(e.sfx); if (e.stun) me.stun = e.stun; if (e.tail) game.hiders().forEach((h) => { h.hasTailwind = true; }); break;
        case 'slow': me.slow = e.s; break;
        case 'weather': { const before = game.weather.state(); game.weather.apply(e); if (e.rain && !before.rain) audio.weatherStart('rain'); if (e.wind && !before.wind) audio.weatherStart('wind'); if (!e.power && before.power) audio.weatherStart('power'); break; }
        case 'lift': { const L = game.map.lifts.find((l) => l.id === e.id); if (L) { L.status = e.status; game.world.updateLiftVisual(L); } break; }
        case 'mother': hud.eventBanner(EVENTS.mother, 'Mummy is calling you!'); hud.motherDialog(e.name, e.text, MOTHER_REPLIES, (r) => net.send('mreply', { i: MOTHER_REPLIES.indexOf(r) })); break;
        default: break;
      }
    });
    n.on('emote', (d) => { game.showEmote(game.netEntity(d.from), d.id); audio.sfx('pop'); });
    n.on('drop', () => { if (inMatch) hud.toast('📶 Connection lost… trying to reconnect', 'warn'); });
    n.on('back', () => { if (inMatch) hud.toast('✅ Back in the game!', 'good'); });
    n.on('lost', () => { hud.toast('😕 Could not rejoin the room.', 'warn'); setTimeout(() => leaveRoom(), 1200); });
  }
  return { inRoom: () => !!net, leave: leaveRoom, openJoin };
}
