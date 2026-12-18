import './style.css';
import { Game } from './engine/game.js';
import { Input } from './engine/input.js';
import { HUD } from './ui/hud.js';
import { audio } from './engine/audio.js';
import { playIntro } from './engine/cutscene.js';
import { SKINS, HAIRS, OUTFITS } from './engine/characters.js';
import { KID_NAMES } from '../../shared/dialogue.js';
import { initOnline } from './online.js';
import { initMenu, applyControlSettings, DEFAULTS } from './menu.js';

const $ = (id) => document.getElementById(id);
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

const hud = new HUD();
const game = new Game($('c'), hud);
audio.caption = (t) => hud.caption(t);
const input = new Input($('c'));
game.input = input; hud.bind(game, input);
window.__game = game; // handy for debugging in the browser console

const randName = () => `${KID_NAMES.adjectives[(Math.random() * 12) | 0]} ${KID_NAMES.animals[(Math.random() * 12) | 0]}`;
let profile = ls.get('cc_profile', null);
const hasProfile = !!profile;
profile = profile || { gender: 'boy', skin: 1, hair: 1, outfit: 4, outfit2: 0, style: 0, hairStyle: 0, hat: false, name: randName() };
let settings = { ...DEFAULTS(), ...ls.get('cc_settings', {}) };
if (settings.v !== 4) { settings.v = 4; if (matchMedia('(pointer:coarse)').matches) { settings.gfx = 'low'; settings.subs = false; } }      // one-time: lighter and quieter defaults for phones
let stats = ls.get('cc_stats', { games: 0, wins: 0, tags: 0, caught: 0, best: 0 });
let playedIntro = false, currentScreen = 'home';

// ------------------------------------------------------------------ screens
const screens = ['home', 'avatar', 'map', 'results', 'lobby'];
function show(name) {
  currentScreen = name;
  screens.forEach((s) => $('screen-' + s).classList.toggle('show', s === name));
  audio.sfx('click');
  if (name === 'home') { game.startAttract(); input.enabled = false; }
  if (name === 'avatar') { game.showPreview(profile); syncAvatarUI(); }
  if (name === 'map') { game.clearPreview(); game.mode = 'menu'; syncMapUI(); }
}
const modal = (name, on) => $('screen-' + name).classList.toggle('show', on);
document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => show(b.dataset.back)));
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => modal(b.dataset.close, false)));

// first touch unlocks audio
window.addEventListener('pointerdown', () => { audio.init(); if (!audio.musicMode || audio.musicMode === 'off') audio.setMusic(game.mode === 'match' ? audio.musicMode : 'menu'); }, { once: true });

// ------------------------------------------------------------------ settings (time of day / sound)
function applySettings() {
  game.setTime(settings.time); $('btn-time').textContent = settings.time === 'day' ? '☀️' : '🌙';
  audio.setEnabled(settings.sound); audio.voice = settings.voice; audio.setMusicOn(settings.music);
  $('btn-sound').textContent = settings.sound ? '🔊' : '🔇'; $('hud-sound').textContent = settings.sound ? '🔊' : '🔇'; ls.set('cc_settings', settings); applyControlSettings({ game, input, audio, settings });
}
$('btn-time').onclick = () => { audio.init(); settings.time = settings.time === 'day' ? 'night' : 'day'; applySettings(); audio.sfx('pop'); };
const toggleSound = () => { audio.init(); settings.sound = !settings.sound; applySettings(); };
$('btn-sound').onclick = toggleSound; $('hud-sound').onclick = toggleSound;
applySettings();

// ------------------------------------------------------------------ home
function refreshChip() { $('chip-name').textContent = profile.name; $('chip-avatar').textContent = profile.gender === 'girl' ? '👧' : '👦'; }
refreshChip();
$('btn-play').onclick = () => { audio.init(); show(ls.get('cc_profile', null) ? 'map' : 'avatar'); };
let homeToastT; function toastHome(msg) { let t = $('home-toast'); if (!t) { t = document.createElement('div'); t.id = 'home-toast'; t.className = 'coach'; t.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);z-index:50;animation:none'; document.body.appendChild(t); } t.textContent = msg; t.classList.remove('hidden'); clearTimeout(homeToastT); homeToastT = setTimeout(() => t.classList.add('hidden'), 4200); }
$('btn-profile').onclick = () => { openProfile(); };

// ------------------------------------------------------------------ avatar creator
const dots = (id, arr, key) => { const box = $(id); box.innerHTML = ''; arr.forEach((c, i) => { const d = document.createElement('button'); d.className = 'dot' + (profile[key] === i ? ' on' : ''); d.style.background = c; d.onclick = () => { profile[key] = i; if (key === 'outfit') profile.outfit2 = (i + 3) % OUTFITS.length; audio.sfx('pop'); refreshAvatar(); }; box.appendChild(d); }); };
const togs = (id, opts, key) => { const box = $(id); box.innerHTML = ''; opts.forEach((o, i) => { const d = document.createElement('button'); d.className = 'tog' + ((key === 'hat' ? (profile.hat ? 1 : 0) : profile[key]) === i ? ' on' : ''); d.textContent = o; d.onclick = () => { if (key === 'hat') profile.hat = !!i; else profile[key] = i; audio.sfx('pop'); refreshAvatar(); }; box.appendChild(d); }); };
function syncAvatarUI() {
  document.querySelectorAll('.gcard').forEach((g) => g.classList.toggle('on', g.dataset.gender === profile.gender));
  const girl = profile.gender === 'girl';
  dots('dots-skin', SKINS, 'skin'); dots('dots-hair', HAIRS, 'hair'); dots('dots-outfit', OUTFITS, 'outfit');
  togs('tog-style', girl ? ['👗 Frock', '👘 Kurti'] : ['👕 T-shirt', '🥻 Kurta'], 'style');
  togs('tog-hair', girl ? ['🎀 Ponytail', '🎀 Pigtails', '💇‍♀️ Long'] : ['✂️ Short', '⚡ Spiky'], 'hairStyle');
  togs('tog-hat', ['No cap', '🧢 Cap'], 'hat'); $('pick-hat').style.display = girl ? 'none' : '';
  $('kid-name').textContent = profile.name;
}
function refreshAvatar() { game.showPreview(profile); syncAvatarUI(); }
document.querySelectorAll('.gcard').forEach((g) => (g.onclick = () => { if (profile.gender !== g.dataset.gender) { profile.gender = g.dataset.gender; profile.style = 0; profile.hairStyle = 0; profile.hat = false; profile.outfit2 = profile.gender === 'girl' ? 0 : 3; profile.name = randName(); } audio.sfx('pop'); refreshAvatar(); }));
$('btn-shuffle-name').onclick = () => { profile.name = randName(); audio.sfx('pop'); $('kid-name').textContent = profile.name; game.poke(); };
$('btn-shuffle-all').onclick = () => { const r = game.randomProfile(profile.gender); Object.assign(profile, r, { name: randName() }); audio.sfx('go'); refreshAvatar(); game.poke(); };
$('btn-poke').onclick = () => { audio.sfx('pop'); game.poke(); };
$('btn-avatar-save').onclick = () => { ls.set('cc_profile', profile); refreshChip(); audio.sfx('go'); show('map'); };

// ------------------------------------------------------------------ map & time of day
function syncOpts() { const cc = document.getElementById('chk-coach'); if (cc) cc.checked = settings.coach !== false;  document.querySelectorAll('#seg-diff button').forEach((b) => b.classList.toggle('on', b.dataset.diff === settings.difficulty)); document.querySelectorAll('#seg-role button').forEach((b) => b.classList.toggle('on', b.dataset.role === settings.role)); }
document.querySelectorAll('#seg-diff button').forEach((b) => (b.onclick = () => { settings.difficulty = b.dataset.diff; applySettings(); syncOpts(); audio.sfx('pop'); }));
document.getElementById('chk-coach')?.addEventListener('change', (e) => { settings.coach = e.target.checked; applySettings(); audio.sfx('pop'); });
document.querySelectorAll('#seg-role button').forEach((b) => (b.onclick = () => { settings.role = b.dataset.role; applySettings(); syncOpts(); audio.sfx('pop'); }));
function syncMapUI() { syncOpts(); document.querySelectorAll('.mcard').forEach((c) => c.classList.toggle('on', c.dataset.map === (settings.map || 'society'))); document.querySelectorAll('.tcard').forEach((t) => t.classList.toggle('on', t.dataset.time === settings.time)); }
document.querySelectorAll('.tcard').forEach((t) => (t.onclick = () => { settings.time = t.dataset.time; applySettings(); syncMapUI(); audio.sfx('pop'); }));
document.querySelectorAll('.mcard').forEach((m) => (m.onclick = () => { settings.map = m.dataset.map; applySettings(); syncMapUI(); audio.sfx('pop'); }));
$('btn-start').onclick = () => startGame(!playedIntro);
$('act-token').onclick = () => { audio.sfx('pop'); $('token-menu').classList.toggle('hidden'); };
$('token-menu').querySelectorAll('button').forEach((b) => (b.onclick = () => { $('token-menu').classList.add('hidden'); if (b.dataset.ev) game.useToken(b.dataset.ev); }));

function startGame(withIntro) {
  audio.init(); ls.set('cc_profile', profile);
  screens.forEach((s) => $('screen-' + s).classList.remove('show')); $('screen-results').classList.remove('show');
  input.reset(); input.enabled = false;
  const begin = () => { game.startMatch({ profile, name: profile.name, time: settings.time, difficulty: settings.difficulty, coach: settings.coach !== false, role: settings.role, map: settings.map || 'society' }); input.enabled = true; };
  if (withIntro && (settings.map || 'society') === 'society') { playedIntro = true; playIntro(game, { time: settings.time, profile }, begin); } else begin();
}
$('btn-again').onclick = () => { $('screen-results').classList.remove('show'); startGame(false); };
const goHome = () => { $('screen-results').classList.remove('show'); show('home'); };
$('btn-home').onclick = goHome;

// record stats at the end of every match
const origResults = hud.showResults.bind(hud);
hud.showResults = (s) => { stats.games++; if (s.iWon) stats.wins++; stats.tags += s.me.stats.caught; stats.best = Math.max(stats.best, Math.round(s.me.stats.bestHide)); ls.set('cc_stats', stats); input.enabled = false; origResults(s); };

// ------------------------------------------------------------------ how to play
const HOW = [
  ['🙈', 'Hide!', 'When the game starts you have 30 seconds. Run and tap the bubbles to hide behind cars, in bushes or under stairs!'],
  ['🔎', 'The Finder seeks', 'One player is the Finder. They count, then try to find everyone. Get close and TAG!'],
  ['👥', 'Caught? Join the team!', 'When you get caught you become a Finder too and help find the others. The last Hider wins!'],
  ['👮', 'Watch out for grown-ups!', 'Watchmen, mothers and car owners walk around. If they spot you they will scold you and you must move!'],
  ['🦜', 'Meet CHUPI', 'CHUPI is your helper. Finders press HINT 👂 to hear sounds. Hiders press TIP 💡 for a good hiding place!'],
  ['🎮', 'Controls', 'Walk: joystick or W A S D. Look: drag. Hide: E. Jump: Space. Run: Shift. Sneak: C.'],
];
let howI = 0;
function renderHow() { const [e, t, d] = HOW[howI]; $('how-slide').innerHTML = `<div class="big">${e}</div><b>${t}</b><div>${d}</div>`; $('how-dots').innerHTML = HOW.map((_, i) => `<i class="${i === howI ? 'on' : ''}"></i>`).join(''); $('how-next').textContent = howI === HOW.length - 1 ? "Let's go! 🎉" : 'Next ➡'; }
$('btn-how').onclick = () => { howI = 0; renderHow(); modal('how', true); audio.init(); audio.sfx('click'); };
$('how-next').onclick = () => { if (howI < HOW.length - 1) { howI++; renderHow(); audio.sfx('pop'); } else modal('how', false); };
$('how-prev').onclick = () => { howI = Math.max(0, howI - 1); renderHow(); };

// ------------------------------------------------------------------ profile & parental controls
function openProfile() {
  $('profile-body').innerHTML = `<div style="font-size:60px">${profile.gender === 'girl' ? '👧' : '👦'}</div><b style="font-size:26px;color:var(--purple)">${profile.name}</b>
    <div class="stat"><span>🎮 Games played</span><b>${stats.games}</b></div><div class="stat"><span>🏆 Wins</span><b>${stats.wins}</b></div>
    <div class="stat"><span>🖐️ Kids tagged</span><b>${stats.tags}</b></div><div class="stat"><span>🤫 Longest hide</span><b>${stats.best}s</b></div>
    <button class="btn sm yellow" id="prof-edit">✏️ Change my look</button>`;
  modal('profile', true); $('prof-edit').onclick = () => { modal('profile', false); show('avatar'); };
}
$('btn-parent').onclick = () => {
  const a = 3 + ((Math.random() * 6) | 0), b = 4 + ((Math.random() * 5) | 0);
  $('parent-body').innerHTML = `<div class="gate"><p>Ask a grown-up to solve:<br><b style="font-size:28px">${a} + ${b} = ?</b></p><input id="gate-in" inputmode="numeric" maxlength="2"> <button class="btn sm go" id="gate-ok">Open</button></div>`;
  modal('parent', true);
  $('gate-ok').onclick = () => { if (Number($('gate-in').value) === a + b) renderParent(); else { audio.sfx('warn'); $('gate-in').value = ''; } };
};
function renderParent() {
  const row = (k, label) => `<div class="set-row"><span>${label}</span><button class="switch ${settings[k] ? 'on' : ''}" data-k="${k}"></button></div>`;
  $('parent-body').innerHTML = `${row('sound', '🔊 Sound effects')}${row('music', '🎵 Music')}${row('voice', '🗣️ Read-aloud voices')}${row('online', '🌐 Online play with friends (invite codes)')}
    <p class="note">🛡️ <b>Safe by design:</b> no open chat, no voice chat, no microphone, no ads, no purchases. Names are picked from a friendly list (no typing). The map is a made-up place — it is never linked to a real location. Online rooms are private (invite code only). There is no typing between players: just 6 pre-set emotes, with Block &amp; Report buttons. The server keeps no accounts and stores nothing about your child; it only holds a room in memory while it is being played. Your child's look and scores stay on this device.</p>
    <button class="btn sm" id="clear-data">🗑️ Erase saved data</button>`;
  $('parent-body').querySelectorAll('.switch').forEach((s) => (s.onclick = () => { settings[s.dataset.k] = !settings[s.dataset.k]; applySettings(); renderParent(); }));
  $('clear-data').onclick = () => { localStorage.clear(); location.reload(); };
}

// start on the home screen with the 3D society behind it
show('home'); game.startAttract(); $('screen-home').classList.add('show');
if (!hasProfile) $('chip-name').textContent = 'New player';

// ------------------------------------------------------------------ online play (rooms with friends)
const soloAgain = () => { $('screen-results').classList.remove('show'); startGame(false); };
const online = initOnline({ game, hud, input, ls, modal, show, settings, applySettings, toast: toastHome, getProfile: () => profile, homeFn: goHome, setSoloAgain: (wrap) => wrap(soloAgain) });

// ------------------------------------------------------------------ settings & pause menu
const menu = initMenu({ game, input, audio, settings, applySettings, modal, show, ls, toast: toastHome });
menu.setOnline(online);


// ---- zoom guard: iPhones/iPads can still pinch- or double-tap-zoom even with user-scalable=no. Block it, and offer a one-tap reset if it happens.
['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !e.target.closest?.('.joy-zone, #actions, canvas')) e.preventDefault(); }, { passive: false });
{
  const vv = window.visualViewport, btn = document.getElementById('zoomfix'), meta = document.querySelector('meta[name=viewport]'); const orig = meta?.content;
  const reset = () => { if (!meta) return; meta.content = 'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover'; setTimeout(() => { meta.content = orig; scrollTo(0, 0); check(); }, 80); };
  const check = () => { const z = vv && vv.scale > 1.03; btn.classList.toggle('hidden', !z); };
  if (vv) { vv.addEventListener('resize', () => { check(); if (vv.scale > 1.03 && document.body.classList.contains('playing')) reset(); }); vv.addEventListener('scroll', check); }
  btn.addEventListener('click', reset); btn.addEventListener('pointerdown', (e) => { e.preventDefault(); reset(); });
}
