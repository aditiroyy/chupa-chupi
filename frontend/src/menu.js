// Settings card + in-game pause menu (resume / settings / leave room / join another room / main menu / exit).
const $ = (id) => document.getElementById(id);

export const DEFAULTS = () => ({ time: 'day', sound: true, music: true, voice: true, online: false,
  lookSens: matchMedia('(pointer:coarse)').matches ? 1.25 : 1, invertY: false, joySens: 1, joySize: 1, btnSize: 1, lefty: false,
  difficulty: 'normal', coach: true, role: 'mixed', gfx: matchMedia('(pointer:coarse)').matches ? 'low' : 'high', volMusic: 1, volSfx: 1, volVoice: 1, volAmb: 1, subs: !matchMedia('(pointer:coarse)').matches, map: 'society' });

// Push the saved settings into the game, controls, audio and CSS.
export function applyControlSettings({ game, input, audio, settings: s }) {
  game.camCfg.sens = s.lookSens; game.camCfg.inv = !!s.invertY; input.cfg.joySens = s.joySens;
  const r = document.documentElement.style; r.setProperty('--joy-size', s.joySize); r.setProperty('--btn-scale', s.btnSize); document.body.classList.toggle('lefty', !!s.lefty);
  audio.setVol('music', s.volMusic); audio.setVol('sfx', s.volSfx); audio.setVol('voice', s.volVoice); audio.setVol('amb', s.volAmb ?? 1); game.hud.subsOn = s.subs !== false;
  if (game.gfx !== s.gfx) game.setGraphics(s.gfx);
}

export function initMenu(ctx) {
  const { game, input, audio, settings, applySettings, modal, show, ls, toast } = ctx; let from = null, online = null;
  const slider = (k, label, min, max, step) => `<label class="srow"><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${settings[k]}"><output>${Math.round(settings[k] * 100) / 100}</output></label>`;
  const sw = (k, label) => `<div class="srow"><span>${label}</span><button class="switch ${settings[k] ? 'on' : ''}" data-sw="${k}"></button></div>`;
  function renderSettings() {
    $('settings-body').innerHTML = `<h3>🎮 Controls</h3>${slider('lookSens', '👀 Camera speed', 0.4, 2.5, 0.05)}${sw('invertY', '↕️ Invert look up/down')}${slider('joySens', '🕹️ Joystick sensitivity', 0.6, 1.6, 0.05)}${slider('joySize', '🕹️ Joystick size', 0.7, 1.5, 0.05)}${slider('btnSize', '🔘 Button size', 0.8, 1.4, 0.05)}${sw('lefty', '🤚 Left-handed layout')}
      <h3>🔊 Sound</h3>${sw('sound', '🔊 Sound on (mute all)')}${slider('volMusic', '🎵 Music', 0, 1, 0.05)}${slider('volSfx', '🥁 Sound effects', 0, 1, 0.05)}${slider('volVoice', '🗣️ Grown-up voices', 0, 1, 0.05)}${slider('volAmb', '🌿 Ambience (birds, wind, rain)', 0, 1, 0.05)}${sw('subs', '💬 Show captions for sounds')}
      <h3>🖼️ Graphics</h3><div class="seg">${['low', 'medium', 'high'].map((g) => `<button data-gfx="${g}" class="${settings.gfx === g ? 'on' : ''}">${g[0].toUpperCase() + g.slice(1)}</button>`).join('')}</div><small>Low is best for older phones and keeps them cool.</small>
      <button class="btn sm" id="set-reset">↩️ Reset to normal</button>`;
    const body = $('settings-body');
    body.querySelectorAll('input[type=range]').forEach((r) => (r.oninput = () => { settings[r.dataset.k] = +r.value; r.nextElementSibling.textContent = Math.round(+r.value * 100) / 100; applySettings(); }));
    body.querySelectorAll('[data-sw]').forEach((b) => (b.onclick = () => { settings[b.dataset.sw] = !settings[b.dataset.sw]; audio.init(); applySettings(); renderSettings(); }));
    body.querySelectorAll('[data-gfx]').forEach((b) => (b.onclick = () => { settings.gfx = b.dataset.gfx; applySettings(); renderSettings(); }));
    $('set-reset').onclick = () => { Object.assign(settings, DEFAULTS(), { time: settings.time, online: settings.online }); applySettings(); renderSettings(); };
  }
  function openSettings(back) { from = back || null; renderSettings(); modal('settings', true); }
  $('settings-done').onclick = () => { modal('settings', false); if (from === 'pause') openPause(); };
  $('btn-settings').onclick = () => { audio.init(); openSettings(); };

  // ---------------------------------------------------------------- pause menu
  const inMatch = () => game.mode === 'match' && game.phase !== 'over';
  function openPause() {
    if (!inMatch()) return; const onl = !!game.net;
    $('pause-body').innerHTML = `<button class="btn sm go" data-p="resume">▶ Resume game</button><button class="btn sm yellow" data-p="settings">⚙️ Settings &amp; sound &amp; controls</button>
      <button class="btn sm blue" data-p="leave">${onl ? '🚪 Leave this room' : '🚪 Quit this match'}</button><button class="btn sm purple" data-p="join">🔑 Join another room</button><button class="btn sm" data-p="home">🏠 Main menu</button><button class="btn sm pink" data-p="exit">❌ Exit game</button>
      ${onl ? '<small>Online games keep running while this menu is open.</small>' : '<small>The game is paused.</small>'}`;
    $('pause-body').querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => act(b.dataset.p)));
    if (!onl) game.paused = true; input.enabled = false; input.reset(); input.joyHome?.(); modal('pause', true);
  }
  function closePause() { modal('pause', false); game.paused = false; if (inMatch()) input.enabled = true; }
  function confirm(title, text, yes, then) { $('confirm-title').textContent = title; $('confirm-text').textContent = text; $('confirm-yes').textContent = yes; modal('confirm', true); $('confirm-yes').onclick = () => { modal('confirm', false); then(); }; $('confirm-no').onclick = () => modal('confirm', false); }
  async function leaveToHome() { modal('pause', false); game.paused = false; if (online?.inRoom()) await online.leave(false); game.startAttract(); input.enabled = false; $('screen-results').classList.remove('show'); show('home'); }
  function act(a) {
    audio.sfx('click');
    if (a === 'resume') closePause();
    else if (a === 'settings') { modal('pause', false); openSettings('pause'); }
    else if (a === 'leave') confirm('Leave this match?', game.net ? 'You will be removed from the room. If you are the Finder, another player becomes the Finder.' : 'Your match will stop and you will go to the main menu.', 'Yes, leave', leaveToHome);
    else if (a === 'join') confirm('Join another room?', 'You will leave this match first, then you can type a room code.', 'Yes, continue', async () => { await leaveToHome(); online?.openJoin(); });
    else if (a === 'home') confirm('Go to the main menu?', 'This match will end for you.', 'Yes, go', leaveToHome);
    else if (a === 'exit') confirm('Exit Chupa Chupi?', 'You will leave this match. (A browser tab can only be closed by you.)', 'Yes, exit', async () => { await leaveToHome(); window.close(); toast('👋 Bye bye! You can close this tab now.'); });
  }
  $('hud-menu').onclick = () => (($('screen-pause').classList.contains('show')) ? closePause() : openPause());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && inMatch()) { $('screen-pause').classList.contains('show') ? closePause() : openPause(); } });
  return { setOnline(o) { online = o; }, openPause };
}
