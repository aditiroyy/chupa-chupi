// CHUPI — the rule-based AI game director & companion. No external AI service needed.
// It reads the real game state (roles, positions, NPCs, zones, events) but NEVER shows exact coordinates of Hiders.
// The decision functions are pure-ish and isolated so an LLM could be plugged in later (see ai-agent/README.md).
import * as THREE from 'three';
import { COMMENTARY, ERRANDS } from '../../../shared/dialogue.js';
import { audio } from './audio.js';
import { zoneAt } from '../../../shared/map.js';

const HINT_RADIUS = 15, HINT_COOLDOWN = 12;
const CLUE_BY_KIND = { bush: ['rustle', 'rustle', 'step'], tree: ['rustle', 'whistle'], car: ['creak', 'creak', 'tap'], scooter: ['creak', 'object'], wall: ['behindwall', 'step'], pillar: ['behindwall', 'step'], play: ['tap', 'object', 'whistle'], tank: ['object', 'tap'], boxes: ['object', 'step'], stairs: ['step', 'tap'], curtain: ['step', 'whistle'], closet: ['tap', 'behindwall'] };
const CLUE_TEXT = { rustle: 'Rustling leaves…', creak: 'A creaky car door…', step: 'Faint footsteps…', tap: 'A mysterious tapping…', whistle: 'A tiny whistle…', object: 'Something small fell down…', behindwall: 'A sound from behind a wall…' };

export class Chupi {
  constructor(game) { this.g = game; this.reset(); }
  reset() {
    this.sayCd = 0; this.evT = 15; this.chatT = 28; this.lastEvent = ''; this.flags = {}; this.clueT = new Map(); this.warnCd = 0; this.lastCatchFlag = -1;
  }
  say(text, force = false) {
    if (!force && this.sayCd > 0) return; this.sayCd = 4.5; this.g.hud.chupi(text);
  }
  onSeekStart() { this.evT = 12 + Math.random() * 6; }
  onHide() {}
  onCatch() {
    const g = this.g, n = g.finders().length - 1; const hl = g.hiders().length;
    if (n === 3) this.say('Three players have already been caught!', true);
    else if (hl === 2) { this.say(this.pick(COMMENTARY.two), true); g.hud.vignette('tense'); }
    else if (n === 1) this.say('The Finder team is growing! 👀', true);
  }
  pick(a) { return a[(Math.random() * a.length) | 0]; }

  // ================================================================ FEATURE A — sound hints
  hint(me) {
    const g = this.g;
    if (g.net) { if (g.phase !== 'seek') { g.hud.toast('CHUPI: Wait until the search begins!', 'info'); return; } if (me.hintCd > 0) { g.hud.toast(`CHUPI is resting… ${Math.ceil(me.hintCd)}s`, 'info'); audio.sfx('warn'); return; } g.net.send('hint'); return; }
    if (g.phase !== 'seek') { g.hud.toast('CHUPI: Wait until the search begins!', 'info'); return; }
    if (me.hintCd > 0) { g.hud.toast(`CHUPI is resting… ${Math.ceil(me.hintCd)}s`, 'info'); audio.sfx('warn'); return; }
    if (me.hintsLeft <= 0) { g.hud.toast('No CHUPI hints left!', 'warn'); audio.sfx('warn'); return; }
    // state analysis: which Hiders are inside the virtual radius?
    let best = null, bd = 1e9;
    for (const h of g.hiders()) {
      const dx = h.pos.x - me.pos.x, dz = h.pos.z - me.pos.z, d = Math.hypot(dx, dz), dy = h.pos.y - me.pos.y;
      const eff = Math.hypot(d, dy * 1.5);        // being on another floor makes it "further"
      if (eff < HINT_RADIUS && eff < bd) { bd = eff; best = h; }
    }
    me.hintCd = HINT_COOLDOWN;
    if (!best) { me.hintCd = 6; g.hud.chupiHint({ text: 'Nothing suspicious around here. Keep searching!', icon: '🤷' }); audio.sfx('hint'); return; }
    me.hintsLeft--;
    const spotKind = best.hidden ? best.hidden.spot.kind : 'wall';
    const clue = this.pick(CLUE_BY_KIND[spotKind] || ['step', 'tap']);
    // the sound comes from the general area, NOT the exact spot: offset 3–5 m in a random direction
    const a = Math.random() * Math.PI * 2, off = 3 + Math.random() * 2;
    const pos = { x: best.pos.x + Math.cos(a) * off, y: (best.pos.y || 0) + 1, z: best.pos.z + Math.sin(a) * off };
    for (let i = 0; i < 3; i++) setTimeout(() => audio.sfx(clue, pos), i * 650);
    // direction relative to where the Finder is looking
    const cy = g.cam.yaw, fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
    const dx = pos.x - me.pos.x, dz = pos.z - me.pos.z; const rel = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
    const deg = (rel * 180) / Math.PI; const dir = Math.abs(deg) < 45 ? 'in front of you' : Math.abs(deg) > 135 ? 'behind you' : deg > 0 ? 'on your right' : 'on your left';
    const level = best.pos.y - me.pos.y > 3 ? ' It seems to come from ABOVE!' : best.pos.y - me.pos.y < -3 ? ' It seems to come from BELOW!' : '';
    g.hud.chupiHint({ text: `${CLUE_TEXT[clue]} ${dir[0].toUpperCase() + dir.slice(1)}.${level}`, icon: '👂', rel, hear: clue });
    audio.sfx('hint');
  }

  // Online: the SERVER picks the Hider and the (fuzzy) sound position; we only play and show it.
  netHint(me, r) {
    const g = this.g; me.hintsLeft = r.left;
    if (r.none) { me.hintCd = 6; g.hud.chupiHint({ text: 'Nothing suspicious around here. Keep searching!', icon: '🤷' }); audio.sfx('hint'); return; }
    me.hintCd = HINT_COOLDOWN; const pos = { x: r.x, y: r.y, z: r.z };
    for (let i = 0; i < 3; i++) setTimeout(() => audio.sfx(r.clue, pos), i * 650);
    const cy = g.cam.yaw, fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy), dx = pos.x - me.pos.x, dz = pos.z - me.pos.z; const rel = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz), deg = (rel * 180) / Math.PI;
    const dir = Math.abs(deg) < 45 ? 'in front of you' : Math.abs(deg) > 135 ? 'behind you' : deg > 0 ? 'on your right' : 'on your left'; const level = r.dy > 3 ? ' It seems to come from ABOVE!' : r.dy < -3 ? ' It seems to come from BELOW!' : '';
    g.hud.chupiHint({ text: `${r.text} ${dir[0].toUpperCase() + dir.slice(1)}.${level}`, icon: '👂', rel, hear: r.clue }); audio.sfx('hint');
  }

  // ================================================================ FEATURE C — hiding suggestions
  tip(me) {
    const g = this.g;
    if (me.tipsLeft <= 0) { g.hud.toast('No CHUPI tips left!', 'warn'); audio.sfx('warn'); return; }
    const finders = g.finders(); let bestS = null, bs = -1e9;
    for (const s of g.map.spots) {
      if (g.spotOccupied(s)) continue; const roof = s.level.startsWith('roof'); const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z); if (d > 55) continue;
      let sc = 0; let fd = 40; for (const f of finders) fd = Math.min(fd, Math.hypot(s.x - f.pos.x, s.z - f.pos.z)); sc += Math.min(fd, 40);
      let near = 0; for (const o of g.map.spots) if (o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 9) near++; sc += near * 1.5;          // many neighbouring spots = many escape routes
      sc -= d * 0.45; const zn = s.zone && g.map.zones.find((z) => z.id === s.zone); if (zn) sc -= zn.risk === 'medium' ? 3 : 20;
      for (const n of g.npcs.list) if (n.active && n.vision && Math.hypot(n.pos.x - s.x, n.pos.z - s.z) < 9) sc -= 9;
      if (roof) sc += 2; sc += Math.random() * 4;
      if (sc > bs) { bs = sc; bestS = s; }
    }
    if (!bestS) return; me.tipsLeft--; g.tipSpot = bestS; g.tipT = g.time + 10;
    const p = { x: bestS.x, z: bestS.z, y: bestS.level.startsWith('roof') ? 7 : 0 };
    const area = g.areaName(p), zn = bestS.zone && g.map.zones.find((z) => z.id === bestS.zone);
    const risk = zn && zn.type === 'terrace' ? ' (A watchman may check up there!)' : '';
    g.hud.chupiHint({ text: `There's a quiet ${bestS.name.toLowerCase()} near ${area}. It could be a good hiding spot!${risk}`, icon: '💡' }); audio.sfx('hint');
  }

  // ================================================================ FEATURE B/D/E — director, events, commentary
  update(dt) {
    const g = this.g, me = g.me; if (!me) return;
    this.sayCd -= dt; this.warnCd -= dt; if (me.hintCd > 0) me.hintCd -= dt;
    if (g.liftTimer > 0) { g.liftTimer -= dt; if (g.liftTimer <= 0) { const B = g.map.lifts[1]; B.status = 'ok'; g.world.updateLiftVisual(B); const m = g.npcs.mohan; m.state = 'walk'; g.npcs.plan(m, 4.5, -32.4); m.onArrive = (k) => { k.state = 'work'; k.home = { x: 4.5, z: -32.4 }; }; g.hud.toast('🛗 Block B lift works again!', 'good'); } }
    if (g.phase !== 'seek') return;
    // scheduled society events
    this.evT -= dt; if (this.evT <= 0) { this.evT = 20 + Math.random() * 16; this.nextEvent(); }
    // rule: nobody caught for a while -> a little surprise
    const since = g.seekElapsed - g.lastCatchAt;
    if (since > 55 && this.lastCatchFlag !== g.lastCatchAt) { this.lastCatchFlag = g.lastCatchAt; g.npcs.trigger('distraction'); this.say(this.pick(COMMENTARY.noCatch), true); }
    // rule: a big Finder team -> fair help for Hiders
    if (g.finders().length >= 4 && g.hiders().length >= 1 && !this.flags.tail) {
      this.flags.tail = true; g.hiders().forEach((h) => { h.hasTailwind = true; }); g.hud.toast('🌬️ CHUPI gives Hiders a Sneaky Breeze: a little extra speed!', 'good'); this.say('The Finder team is big! Hiders get a Sneaky Breeze!', true);
    }
    // rule: hiding too long -> subtle clues (fair for Finders)
    for (const h of g.hiders()) {
      if (!h.hidden || h.hidden.t < 14) continue; const last = this.clueT.get(h.id) || 0;
      if (g.time - last > 9) {
        this.clueT.set(h.id, g.time); const kind = h.hidden.spot.kind; const clue = this.pick(CLUE_BY_KIND[kind] || ['step']); const off = 2.5 + Math.random() * 2, a = Math.random() * 6.28;
        const p = { x: h.pos.x + Math.cos(a) * off, y: h.pos.y + 1, z: h.pos.z + Math.sin(a) * off }; audio.sfx(clue, p); g.emitNoise(new THREE.Vector3(h.pos.x, h.pos.y, h.pos.z), 9, 'clue', h);
        if (h.human) g.hud.toast('🤫 You made a tiny sound… maybe move to a new spot?', 'warn');
      }
    }
    // chatter
    this.chatT -= dt; if (this.chatT <= 0) { this.chatT = 24 + Math.random() * 14; this.chatter(); }
    // NPC-aware warning for a Hider (never gives away other players)
    if (me.role === 'hider' && this.warnCd <= 0) {
      for (const n of g.npcs.list) {
        if (!n.active || !n.vision || n.mother) continue; const d = Math.hypot(n.pos.x - me.pos.x, n.pos.z - me.pos.z);
        const moving = n.state === 'walk' || n.state === 'patrol' || n.state === 'investigate';
        if (moving && d < 13 && d > 4 && Math.abs(n.pos.y - me.pos.y) < 8) {
          this.warnCd = 14; const onRoof = me.pos.y > 3, up = n.path.length && n.pos.y < 3 && onRoof;
          this.say(up ? 'Someone is coming upstairs. You might want to move!' : `${n.def.role === 'Watchman' ? 'The watchman' : n.def.name} is coming this way!`, true); break;
        }
      }
    }
  }
  nextEvent() {
    const g = this.g, M = g.map; const W = M.id === 'society' ? { mother: 3, carowner: 2.2, patrol: 2, terrace: 1.6, dog: 1.6, complaint: 1, rain: 0.9, wind: 0.8, power: 0.5, lift: 1, distraction: 1.5 } : { patrol: 2.2, distraction: 2, rain: 1, wind: 1, power: 0.6 };
    if (M.id !== 'society') for (const k of M.eventsAllowed) if (ERRANDS[k]) W[k] = 1.8;
    if (g.settings.time === 'night' && M.id === 'society') W.evening = 1.4; const WX = g.weather; if (WX.tr) delete W.rain; if (WX.tw) delete W.wind; if (!WX.power) delete W.power; if (W.power && g.settings.time !== 'night') W.power *= 0.5;
    if (g.rainTimer > 0) delete W.rain; if (g.liftTimer > 0) delete W.lift; if (g.npcs.gupta?.active) delete W.carowner; delete W[this.lastEvent];
    const keys = Object.keys(W); let tot = keys.reduce((a, k) => a + W[k], 0), r = Math.random() * tot, pick = keys[0]; for (const k of keys) { r -= W[k]; if (r <= 0) { pick = k; break; } }
    this.lastEvent = pick; if (!g.npcs.trigger(pick)) this.evT = 3;
  }
  chatter() {
    const g = this.g; const fs = g.finders(); const f = fs[(Math.random() * fs.length) | 0]; if (!f) return;
    const r = Math.random();
    if (r < 0.4) this.say(`The Finder is searching ${g.areaName(f.pos)}!`, true); else if (r < 0.7) this.say(this.pick(COMMENTARY.quiet), true); else this.say(`${g.hiders().length} Hider${g.hiders().length > 1 ? 's' : ''} still hiding!`, true);
  }
}
