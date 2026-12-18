// All in-game on-screen UI (kept separate from game logic).
import { audio } from '../engine/audio.js';
import { HALF, ROOF_Y } from '../../../shared/map.js';
import { EVENTS } from '../../../shared/dialogue.js';

const $ = (id) => document.getElementById(id);
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class HUD {
  constructor() {
    this.el = { hud: $('hud'), toasts: $('toasts'), banner: $('banner'), prompt: $('prompt') };
    this.timers = {}; this.promptKey = ''; this.floor = 'g'; this.floorManual = false; this.lastLevel = 'g';
    $('teams-toggle').onclick = () => $('teams').classList.toggle('collapsed');
    if (matchMedia('(pointer:coarse)').matches) $('teams').classList.add('collapsed');         // phones: start with the team list folded away
    document.querySelectorAll('.floors button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); this.floor = b.dataset.floor; this.floorManual = true; document.querySelectorAll('.floors button').forEach((x) => x.classList.toggle('on', x === b)); }));
    $('minimap-wrap').onclick = () => $('minimap-wrap').classList.toggle('big');
    this.mm = $('minimap').getContext('2d'); this.mmStatic = {};
  }
  bind(game, input) { this.game = game; this.input = input; }
  showGame(v) { this.el.hud.classList.toggle('hidden', !v); document.body.classList.toggle('playing', v); if (!v) { this.clearAll(); } }
  clearAll() { ['banner', 'countdown', 'counting', 'chupi', 'subtitle', 'mother', 'coach', 'prompt', 'hidden-ind', 'hintarc'].forEach((i) => $(i)?.classList.add('hidden')); this.el.toasts.innerHTML = ''; $('vignette').className = 'vignette'; $('fade').style.opacity = 0; }
  later(key, fn, ms) { clearTimeout(this.timers[key]); this.timers[key] = setTimeout(fn, ms); }

  setRoleBadge(role) { const b = $('role-badge'); b.textContent = role === 'finder' ? 'FINDER TEAM' : 'HIDER'; b.className = 'role-badge ' + role; this.el.hud.dataset.role = role; }
  banner(title, sub, color = '#ff7a00', ms = 2200) {
    $('banner-t').textContent = title; const s = $('banner-s'); s.textContent = sub || ''; s.style.background = color; s.style.display = sub ? 'inline-block' : 'none';
    const b = this.el.banner; b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; this.later('banner', () => b.classList.add('hidden'), ms);
  }
  eventBanner(E, sub = '') { this.banner(`${E.emoji} ${E.title}`, sub, '#8a3ffc', 2600); audio.sfx('chime'); }
  countdown(n) { const c = $('countdown'); if (n == null) return c.classList.add('hidden'); c.textContent = n; c.classList.remove('hidden'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; }
  counting(n) { const c = $('counting'); if (n == null) return c.classList.add('hidden'); c.classList.remove('hidden'); $('counting-n').textContent = Math.max(1, Math.min(30, n)); }
  vignette(m) { $('vignette').className = 'vignette' + (m ? ' ' + m : ''); }
  shake() { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 420); }
  toast(text, kind = 'info') {
    if (kind === 'info' && matchMedia('(pointer:coarse)').matches) return;      // phones: only the important messages
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; this.el.toasts.appendChild(t);
    const max = matchMedia('(pointer:coarse)').matches ? 2 : 4; while (this.el.toasts.children.length > max) this.el.toasts.firstChild.remove();      // phones: at most 2 messages at once
    setTimeout(() => t.classList.add('out'), 3000); setTimeout(() => t.remove(), 3500);
  }
  // caption for an important SOUND (rain, bell, siren...) — can be turned off in Settings
  setToken(n) { $('act-more')?.classList.toggle('badge', n > 0); $('act-token').classList.toggle('hidden', !(n > 0)); if (!(n > 0)) $('token-menu').classList.add('hidden'); }
  caption(text) { if (this.subsOn === false) return; $('sub-name').textContent = '🔊 Sound'; $('sub-name').style.color = '#bde7ff'; $('sub-text').textContent = text; $('subtitle').classList.remove('hidden'); this.later('sub', () => $('subtitle').classList.add('hidden'), 3000); }
  subtitle(name, text, color = '#fff') {
    $('sub-name').textContent = name; $('sub-name').style.color = color === '#3b4a6b' ? '#9ec1ff' : '#ffd27a'; $('sub-text').textContent = text; $('subtitle').classList.remove('hidden'); this.later('sub', () => $('subtitle').classList.add('hidden'), 3800);
  }
  chupi(text) { const c = $('chupi'); c.className = 'chupi'; $('chupi-text').textContent = text; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; this.later('chupi', () => c.classList.add('hidden'), 5200); }
  chupiHint({ text, icon, rel, hear }) {
    const c = $('chupi'); c.className = 'chupi hint'; $('chupi-text').textContent = text; this.later('chupi', () => c.classList.add('hidden'), 7000);
    if (rel != null) { const a = $('hintarc'); a.classList.remove('hidden'); a.style.transform = `rotate(${rel}rad)`; this.later('arc', () => a.classList.add('hidden'), 3600); }
  }
  motherDialog(name, text, replies, cb) {
    $('mother-name').textContent = name; $('mother-text').textContent = text; const box = $('mother-btns'); box.innerHTML = '';
    const close = () => $('mother').classList.add('hidden');
    replies.forEach((r) => { const b = document.createElement('button'); b.textContent = r.label; b.onclick = () => { close(); cb(r); }; box.appendChild(b); });
    $('mother').classList.remove('hidden'); this.later('mother', close, 9000);
  }
  coach(role) {
    const el = $('coach'); const steps = role === 'finder'
      ? [['👀 Everyone is hiding… get ready to search!', 7000], ['🖐️ Walk close to a kid or a hiding spot and press TAG!', 9000], ['👂 Stuck? Press HINT to hear where someone is!', 8000]]
      : [['🙈 Run to a bubble and press HIDE!', 9000], ['🤫 Stay quiet! The Finder is counting…', 6000], ['👮 Careful: watchmen & grown-ups may spot you!', 7000]];
    let i = 0; const next = () => { if (i >= steps.length) return el.classList.add('hidden'); el.textContent = steps[i][0]; el.classList.remove('hidden'); this.later('coach', () => { i++; next(); }, steps[i][1]); }; if (localStorage.getItem('cc_coach_done') === '2') return el.classList.add('hidden'); next();
    localStorage.setItem('cc_coach_done', String(Number(localStorage.getItem('cc_coach_done') || 0) + 1));
  }

  setTeams(finders, hiders, total) {
    const fill = (ul, arr) => { ul.innerHTML = arr.map((p) => `<li class="${p.me ? 'me' : ''}">${p.me ? '⭐ ' : ''}${p.name}</li>`).join(''); };
    fill($('list-finders'), finders); fill($('list-hiders'), hiders); $('n-finders').textContent = finders.length; $('n-hiders').textContent = hiders.length; $('pl-count').textContent = `${total}/${total}`;
  }
  setPlayersCount() {}
  setTimer(label, secs, phase, total) {
    $('timer-label').textContent = label; $('timer-num').textContent = fmt(secs); $('timer-bar').style.width = total ? `${Math.max(0, Math.min(100, (secs / total) * 100))}%` : '0%';
    $('timer').classList.toggle('low', secs < 10 && (phase === 'seek' || phase === 'hide')); $('timer').classList.toggle('warn', secs >= 10 && secs < 30 && phase === 'seek');
  }
  setChallenge(c) {
    const el = $('challenge'); if (!el) return; if (!c) return el.classList.add('hidden'); el.classList.remove('hidden');
    const ck = c.text + (c.done ? 'D' : '') + (c.failed ? 'F' : ''); if (ck !== this._chKey) { this._chKey = ck; el.classList.add('peek'); clearTimeout(this._chT); this._chT = setTimeout(() => el.classList.remove('peek'), 7000); }      // on phones the chip shows for a few seconds, then tucks away
    $('ch-text').textContent = c.text; $('ch-star').textContent = `⭐ ${c.stars ?? 0}`; const pr = c.done ? 1 : Math.max(0, Math.min(1, (c.prog || 0) / (c.target || 1)));
    $('ch-bar').style.width = `${pr * 100}%`; el.classList.toggle('done', !!c.done); el.classList.toggle('failed', !!c.failed && !c.done);
  }
  setPtr(p) {
    const el = $('finder-ptr'); if (!el) return; if (!p) { if (this._pk !== 'off') { this._pk = 'off'; el.classList.add('hidden'); } return; }
    const key = `${Math.round(p.x * 2)}|${Math.round(p.y * 2)}|${Math.round(p.rot * 25)}|${p.text}`; if (key === this._pk) return; this._pk = key; el.classList.remove('hidden');
    el.style.left = `${p.x}%`; el.style.top = `${p.y}%`; el.firstElementChild.style.transform = `rotate(${p.rot}rad)`; el.lastElementChild.textContent = p.text;
  }
  setRisk(zn) {
    const r = $('risk'); const key = zn ? zn.id : ''; if (key === this.riskKey) return; this.riskKey = key;
    if (!zn) return r.classList.add('hidden'); r.classList.remove('hidden'); r.className = 'risk ' + zn.risk; const lbl = { medium: 'MEDIUM', high: 'HIGH', veryhigh: 'VERY HIGH' }[zn.risk];
    r.textContent = `⚠️ ${zn.warn.split('—')[0].trim()} · RISK: ${lbl}`; if (this.game?.phase !== 'idle') audio.sfx('warn');
  }
  setHidden(info) {
    const el = $('hidden-ind'), bb = $('act-breath'), aw = $('air-wrap'); if (!info) { bb?.classList.add('hidden'); return el.classList.add('hidden'); } el.classList.remove('hidden'); $('hide-meter').style.width = `${info.meter * 100}%`;
    const br = info.breath; bb?.classList.toggle('hidden', !br); aw?.classList.toggle('hidden', !br); if (br) { $('air-meter').style.width = `${br.air * 100}%`; }
    if (br?.danger) { $('hide-note').textContent = br.holding ? '🫁 Holding your breath… stay still!' : '👣 Finder is close! HOLD your breath (V)'; return; }
    $('hide-note').textContent = info.meter > 0.7 ? 'Careful! You are leaking clues — move soon!' : info.meter > 0.25 ? 'Hmm… little sounds. Maybe switch spots?' : 'Stay quiet…';
  }
  setAbilities(a) {
    $('hint-n').textContent = a.hints ?? 0; $('tip-n').textContent = a.tips ?? 0; $('dist-n').textContent = a.dist ?? 0; $('act-boost').classList.toggle('hidden', !a.boost);
    const cd = $('hint-cd'); if (a.hintCd > 0) { cd.textContent = Math.ceil(a.hintCd); cd.classList.add('cd'); } else cd.classList.remove('cd');
    $('act-sneak').classList.toggle('on', !!a.crouch);
  }
  setPrompt(it, me) {
    const box = this.el.prompt; let key = 'none', btns = [];
    if (me?.hidden) { key = 'out'; btns = [{ label: 'Come out', emoji: '🏃', k: 'E', cls: 'out', fn: () => this.input.fire('interact') }]; }
    else if (it?.kind === 'hide') { key = 'hide' + it.spot.id; const opts = matchMedia('(pointer:coarse)').matches ? it.options.slice(0, 1) : it.options; btns = opts.map((o, i) => ({ label: o.label, emoji: o.emoji, k: it.options.length > 1 ? String(i + 1) : 'E', fn: () => (it.options.length > 1 ? this.input.fire('option', i) : this.input.fire('interact')) })); }
    else if (it?.kind === 'search') { key = 'search' + it.spot.id; btns = [{ label: `Look in the ${it.spot.name.toLowerCase()}`, emoji: '🔎', k: 'E', fn: () => this.input.fire('tag') }]; }
    else if (it?.kind === 'lift') { const ok = it.lift.status === 'ok'; key = 'lift' + it.lift.id + it.lift.status + it.dir; btns = [{ label: ok ? (it.dir === 'up' ? 'Take lift to terrace' : 'Take lift down') : { stopped: 'Lift stopped', maint: 'Under maintenance', out: 'Out of service' }[it.lift.status], emoji: '🛗', k: 'E', cls: ok ? '' : 'dis', fn: () => this.input.fire('interact') }]; }
    if (key === this.promptKey) return; this.promptKey = key;
    box.innerHTML = ''; if (!btns.length) return box.classList.add('hidden'); box.classList.remove('hidden');
    btns.forEach((b) => { const el = document.createElement('button'); el.className = b.cls || ''; el.innerHTML = `<span>${b.emoji}</span> ${b.label} <span class="k">${b.k}</span>`; el.onpointerdown = (e) => { e.preventDefault(); b.fn(); }; box.appendChild(el); });
  }
  promptRefresh() {}

  // ------------------------------------------------------------------ minimap
  minimap(game) {
    const me = game.me; if (!me) return; const ctx = this.mm, W = 360, S = W / (HALF * 2); const X = (x) => (x + HALF) * S, Z = (z) => (z + HALF) * S;
    const roof = me.pos.y > 3; const lvl = roof ? 't' : 'g'; if (lvl !== this.lastLevel) { this.lastLevel = lvl; if (!this.floorManual || true) { this.floor = lvl; this.floorManual = false; document.querySelectorAll('.floors button').forEach((x) => x.classList.toggle('on', x.dataset.floor === lvl)); } }
    const M = game.map, night = game.settings.time === 'night', f = this.floor;
    { const fl = document.querySelector('.floors'); if (fl) fl.style.display = M.blocks.length ? '' : 'none'; }
    ctx.clearRect(0, 0, W, W); ctx.fillStyle = night ? '#1f3a2b' : '#8cd15e'; ctx.fillRect(0, 0, W, W);
    const soc = M.id === 'society';
    if (soc) {
    // roads & paths
    ctx.fillStyle = night ? '#454a58' : '#7b8190'; ctx.fillRect(X(-3), Z(-34), 6 * S, 82 * S); ctx.fillRect(X(-24), Z(-8.5), 48 * S, 2 * S); ctx.fillRect(X(-24), Z(4.5), 48 * S, 2 * S);
    ctx.fillStyle = night ? '#3a3f4c' : '#a1a7b3'; ctx.fillRect(X(-22), Z(-5.2), 14 * S, 8.7 * S); ctx.fillRect(X(7), Z(-5.2), 15 * S, 8.7 * S);
    ctx.fillStyle = night ? '#6b4a2e' : '#e6a86a'; ctx.fillRect(X(-24), Z(17), 21 * S, 14 * S);
    ctx.fillStyle = night ? '#6a7f55' : '#d9cdb8'; ctx.fillRect(X(20), Z(6), 20 * S, 25 * S);
    } else {
    // other maps: draw the floors, walls and big props straight from the map data
    const FC = { grass: '#8cd15e', concrete: '#b4b8bf', asphalt: '#6b7080', tile: '#e8e2d2', paving: '#d9cdb8', rubber: '#e6a86a', field: '#6fbf4a', wood: '#c58a55' };
    M.decor.floors.forEach((fl, i) => { if (i === 0 && M.defaultFloor === 'grass') return; ctx.fillStyle = fl.color || FC[fl.type] || '#aaa'; ctx.globalAlpha = night ? 0.7 : 1; ctx.fillRect(X(fl.x0), Z(fl.z0), (fl.x1 - fl.x0) * S, (fl.z1 - fl.z0) * S); ctx.globalAlpha = 1; });
    }
    // zones
    ctx.save(); M.zones.forEach((z) => { const isRoof = z.y0 >= 0; if ((f === 't') !== isRoof) return; ctx.fillStyle = z.risk === 'medium' ? 'rgba(255,212,0,.35)' : 'rgba(255,60,60,.38)'; ctx.fillRect(X(z.x0), Z(z.z0), (z.x1 - z.x0) * S, (z.z1 - z.z0) * S); }); ctx.restore();
    if (soc) {
    // clubhouse, cabin
    const ch = M.decor.clubhouse; ctx.fillStyle = '#ffd6a5'; ctx.fillRect(X(ch.cx - ch.w / 2), Z(ch.cz - ch.d / 2), ch.w * S, ch.d * S); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2; ctx.strokeRect(X(ch.cx - ch.w / 2), Z(ch.cz - ch.d / 2), ch.w * S, ch.d * S);
    const cb = M.decor.cabin; ctx.fillStyle = '#ff8a5c'; ctx.fillRect(X(cb.x - cb.w / 2), Z(cb.z - cb.d / 2), cb.w * S, cb.d * S);
    // blocks
    M.blocks.forEach((b) => { ctx.fillStyle = f === 't' ? '#d9d2c3' : b.color; ctx.fillRect(X(b.x0), Z(b.z0), b.w * S, b.d * S); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(X(b.x0), Z(b.z0), b.w * S, b.d * S);
      ctx.fillStyle = '#2b1a4a'; ctx.font = '700 22px Fredoka Variable, system-ui'; ctx.textAlign = 'center'; ctx.fillText(b.id, X(b.cx), Z(b.cz) + 8);
      // stairs
      const r = b.ramp; ctx.fillStyle = '#c8b38a'; ctx.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * S, (r.z1 - r.z0) * S); ctx.fillStyle = '#6b5030'; ctx.font = '14px system-ui'; ctx.fillText('🪜', X((r.x0 + r.x1) / 2), Z((r.z0 + r.z1) / 2));
      // lift
      const L = b.liftObj; ctx.font = '16px system-ui'; ctx.fillText(L.status === 'ok' ? '🛗' : '🚫', X(L.x), Z(b.z1 + 1.5));
      if (f === 't') { ctx.font = '15px system-ui'; ctx.fillText('🛢️', X(b.cx - 4), Z(b.cz + 1.5)); ctx.fillText('🛗', X(b.stairRoom.x), Z(b.stairRoom.z)); }
    });
    // landmarks
    ctx.font = '20px system-ui'; ctx.textAlign = 'center'; if (f === 'g') { ctx.fillText('🛝', X(-28), Z(21)); ctx.fillText('🌼', X(30), Z(18)); ctx.fillText('🏠', X(-9), Z(13)); ctx.fillText('🛡️', X(9.5), Z(42.5)); ctx.fillText('🚪', X(0), Z(47)); ctx.fillText('🅿️', X(-15), Z(-1)); ctx.fillText('🅿️', X(15), Z(-1)); }
    ctx.fillStyle = 'rgba(30,120,40,.9)'; if (f === 'g') M.decor.trees.forEach((t) => { ctx.beginPath(); ctx.arc(X(t.x), Z(t.z), 4, 0, 7); ctx.fill(); });
    } else {
    M.obs.forEach((o) => { if (!o.vis) return; ctx.fillStyle = '#6d5a4a'; ctx.fillRect(X(o.x0), Z(o.z0), Math.max(2, (o.x1 - o.x0) * S), Math.max(2, (o.z1 - o.z0) * S)); });
    M.decor.props.forEach((p) => { ctx.fillStyle = p.color || '#b08a5a'; ctx.globalAlpha = 0.85; ctx.fillRect(X(p.x - p.w / 2), Z(p.z - p.d / 2), Math.max(2, p.w * S), Math.max(2, p.d * S)); ctx.globalAlpha = 1; });
    ctx.fillStyle = 'rgba(30,120,40,.9)'; M.decor.trees.forEach((t) => { ctx.beginPath(); ctx.arc(X(t.x), Z(t.z), 4, 0, 7); ctx.fill(); }); ctx.fillStyle = 'rgba(60,160,60,.9)'; M.decor.bushes.forEach((t) => { ctx.beginPath(); ctx.arc(X(t.x), Z(t.z), 3, 0, 7); ctx.fill(); });
    ctx.font = '700 15px Fredoka Variable, system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#2b1a4a'; M.rooms.forEach((r) => { if ((r.x1 - r.x0) * (r.z1 - r.z0) > 60) ctx.fillText(r.name.replace('the ', ''), X((r.x0 + r.x1) / 2), Z((r.z0 + r.z1) / 2) + 5); });
    ctx.font = '22px system-ui'; ctx.fillText('🚪', X(M.spawn.x), Z(M.spawn.z + 24));
    }
    // recommended spot (CHUPI tip)
    if (game.tipSpot && game.time < game.tipT && me.role === 'hider') { const s = game.tipSpot; ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(X(s.x), Z(s.z), 8 + Math.sin(game.time * 6) * 3, 0, 7); ctx.stroke(); }
    // teammates (only the Finder team can see its own team; hiders are never shown)
    if (me.role === 'finder') game.finders().forEach((e) => { if (e === me) return; if ((e.pos.y > 3) !== (f === 't')) return; ctx.fillStyle = '#ff8a1f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(e.pos.x), Z(e.pos.z), 6, 0, 7); ctx.fill(); ctx.stroke(); });
    // me
    if ((me.pos.y > 3) === (f === 't')) { ctx.save(); ctx.translate(X(me.pos.x), Z(me.pos.z)); ctx.rotate(-game.cam.yaw + Math.PI); ctx.fillStyle = '#ffe033'; ctx.strokeStyle = '#2b1a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    if (night) { ctx.fillStyle = 'rgba(10,10,50,.25)'; ctx.fillRect(0, 0, W, W); }
  }

  // ------------------------------------------------------------------ results
  showResults(s) {
    const win = s.iWon && s.reason !== 'alone', scr = $('screen-results'); this.showGame(false); scr.classList.add('show');
    const h = $('res-title'); h.textContent = win ? 'YOU WIN! 🏆' : s.hidersWin ? 'HIDERS WIN!' : 'FINDERS WIN!'; h.className = win ? '' : 'lose';
    if (s.reason === 'alone') { h.textContent = 'MATCH ENDED'; h.className = 'lose'; }
    $('res-sub').textContent = s.reason === 'alone' ? 'Everyone else left the room. Thanks for playing! 👋' : s.hidersWin ? `🟢 ${s.winnerNames.join(', ')} stayed hidden until time ran out!` : `🔶 The Finder team caught everyone in ${s.total}s!`;
    const box = (a, b) => `<div class="rbox"><small>${a}</small><b>${b}</b></div>`;
    $('res-grid').innerHTML = box('⏱️ Total match time', `${s.total} sec`) + box('🎯 Players caught', `${s.caught}`) + box('🏅 Longest surviving Hider', s.longest ? `${s.longest.name}` : '—') + box('🔎 Most successful Finder', s.bestFinder ? `${s.bestFinder.name} (${s.bestFinder.stats.caught})` : '—') + box('🙂 You survived', `${s.players.find((p) => p.name === s.me.name)?.survived ?? 0} sec`) + box('✋ You tagged', `${s.me.stats.caught}`);
    $('res-players').innerHTML = s.players.map((p) => `<span class="rp ${p.role === 'finder' ? 'f' : ''}">${p.profile.gender === 'girl' ? '👧' : '👦'} ${p.name} ${p.caught ? '🔶' : '🟢'}</span>`).join('');
    $('res-fun').innerHTML = s.fun.map((f) => `<li>${f}</li>`).join('');
    const c = $('confetti'); c.innerHTML = ''; if (win) for (let i = 0; i < 60; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = ['#ff4d4d', '#ffa11a', '#ffe033', '#3ee08f', '#36b4ff', '#b06bff'][i % 6]; p.style.animationDuration = 2 + Math.random() * 2.5 + 's'; p.style.animationDelay = Math.random() * 1.5 + 's'; c.appendChild(p); }
  }
}
