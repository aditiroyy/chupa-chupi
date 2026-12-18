// 100% procedural audio (WebAudio). No recordings, no microphone. Positional sounds use HRTF panning.
class AudioEngine {
  constructor() { this.vol = { music: 1, sfx: 1, voice: 1, amb: 1 }; this.mapId = 'society'; this.night = false; this.wx = null; this.lpos = { x: 0, y: 0, z: 0 }; this.caption = null; this.capT = {}; this.env = { indoor: false, kind: null }; this.ambTimer = null; this.ambOn = false; this._amb = false; this.ctx = null; this.enabled = true; this.voice = true; this.musicOn = true; this.musicMode = 'off'; this.master = null; this.noiseBuf = null; this.musicTimer = null; this.step = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(this.ctx.destination);
    this.sfxLP = this.ctx.createBiquadFilter(); this.sfxLP.type = 'lowpass'; this.sfxLP.frequency.value = 20000; this.sfxLP.connect(this.master);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.sfxLP);
    // echo for big halls (the warehouse) — made from a decaying burst of noise, no recordings
    this.reverb = this.ctx.createConvolver(); const rl = Math.floor(this.ctx.sampleRate * 1.9), ir = this.ctx.createBuffer(2, rl, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6); }
    this.reverb.buffer = ir; this.revWet = this.ctx.createGain(); this.revWet.gain.value = 0.03; this.sfxBus.connect(this.revWet); this.revWet.connect(this.reverb); this.reverb.connect(this.master);
    // ambience bus: its own volume slider + a filter that muffles it when you are indoors
    this.ambIn = this.ctx.createGain(); this.ambFilter = this.ctx.createBiquadFilter(); this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 18000; this.ambOut = this.ctx.createGain(); this.ambOut.gain.value = this.vol.amb;
    this.ambIn.connect(this.ambFilter); this.ambFilter.connect(this.ambOut); this.ambOut.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.22 * this.vol.music; this.sfxBus.gain.value = this.vol.sfx; this.musicBus.connect(this.master);
    const len = this.ctx.sampleRate * 1.5; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.buildBeds(); this.startAmbience();
  }
  setVol(kind, v) { this.vol[kind] = v; if (kind === 'music' && this.musicBus) this.musicBus.gain.value = 0.22 * v; if (kind === 'sfx' && this.sfxBus) this.sfxBus.gain.value = v; if (kind === 'amb' && this.ambOut) this.ambOut.gain.value = v; }
  setEnabled(v) { this.enabled = v; if (this.master) this.master.gain.value = v ? 0.8 : 0; if (!v) window.speechSynthesis?.cancel(); }

  listener(pos, yaw) {
    if (!this.ctx) return; this.lpos = pos; const L = this.ctx.listener;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); this.fwd = { x: fx, z: fz };
    if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  out(pos, vol = 1) {
    // returns the node to connect to: a 3D panner when a position is given
    const dest = this._amb ? this.ambIn : this.sfxBus;
    if (!pos) { const g = this.ctx.createGain(); g.gain.value = vol; g.connect(dest); return g; }
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.rolloffFactor = 1.3; p.maxDistance = 80;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1, pos.z);
    const g = this.ctx.createGain(); g.gain.value = vol; g.connect(p); p.connect(dest); return g;
  }
  tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, pos = null, delay = 0, attack = 0.01 } = {}) {
    if (!this.ctx || !this.enabled) return; const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out(pos)); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, { freq = 1200, q = 1, vol = 0.3, type = 'bandpass', pos = null, delay = 0, slide = 0 } = {}) {
    if (!this.ctx || !this.enabled) return; const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t + dur); f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.out(pos)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---- sound effects ----
  sfx(name, pos = null) {
    if (!this.ctx) return; this.maybeCaption(name, pos);
    switch (name) {
      case 'click': this.tone(660, 0.08, { type: 'triangle', vol: 0.25 }); this.tone(880, 0.1, { type: 'triangle', vol: 0.2, delay: 0.05 }); break;
      case 'pop': this.tone(420, 0.12, { type: 'sine', vol: 0.35, slide: 500 }); break;
      case 'step': this.noise(0.07, { freq: 500 + Math.random() * 300, q: 0.8, vol: 0.12, pos }); break;
      case 'stepsoft': this.noise(0.06, { freq: 400, q: 0.6, vol: 0.05, pos }); break;
      case 'tap': this.tone(900, 0.05, { type: 'square', vol: 0.12, pos }); this.tone(900, 0.05, { type: 'square', vol: 0.1, pos, delay: 0.16 }); this.tone(900, 0.05, { type: 'square', vol: 0.08, pos, delay: 0.32 }); break;
      case 'rustle': for (let i = 0; i < 5; i++) this.noise(0.14, { freq: 3500, q: 0.7, vol: 0.16, pos, delay: i * 0.09, type: 'highpass' }); break;
      case 'creak': this.tone(180, 0.7, { type: 'sawtooth', vol: 0.12, slide: 140, pos }); this.tone(200, 0.6, { type: 'square', vol: 0.05, slide: 90, pos, delay: 0.05 }); break;
      case 'whistle': this.tone(1500, 0.5, { type: 'sine', vol: 0.18, pos, slide: 500, attack: 0.1 }); this.tone(2000, 0.35, { type: 'sine', vol: 0.12, pos, delay: 0.5, slide: -600 }); break;
      case 'object': this.tone(300, 0.1, { type: 'triangle', vol: 0.3, pos, slide: -150 }); this.noise(0.12, { freq: 900, vol: 0.2, pos, delay: 0.08 }); this.tone(260, 0.08, { type: 'triangle', vol: 0.18, pos, delay: 0.22 }); break;
      case 'behindwall': this.noise(0.5, { freq: 260, q: 0.6, vol: 0.5, type: 'lowpass', pos }); break;
      case 'dog': for (let i = 0; i < 3; i++) { this.tone(380, 0.16, { type: 'sawtooth', vol: 0.18, slide: -180, pos, delay: i * 0.3 }); this.noise(0.12, { freq: 900, q: 2, vol: 0.12, pos, delay: i * 0.3 }); } break;
      case 'bell': this.tone(880, 1.2, { type: 'sine', vol: 0.3, pos }); this.tone(1320, 1.0, { type: 'sine', vol: 0.15, pos }); break;
      case 'ding': this.tone(1174, 0.5, { type: 'sine', vol: 0.3, pos }); this.tone(1568, 0.7, { type: 'sine', vol: 0.25, pos, delay: 0.12 }); break;
      case 'tag': this.tone(500, 0.1, { type: 'square', vol: 0.18, slide: 600 }); this.tone(900, 0.2, { type: 'triangle', vol: 0.3, delay: 0.1 }); this.tone(1200, 0.25, { type: 'triangle', vol: 0.25, delay: 0.2 }); this.tone(1600, 0.3, { type: 'sine', vol: 0.22, delay: 0.3 }); break;
      case 'warn': this.tone(520, 0.14, { type: 'square', vol: 0.18 }); this.tone(390, 0.22, { type: 'square', vol: 0.18, delay: 0.16 }); break;
      case 'hide': this.tone(700, 0.12, { type: 'sine', vol: 0.3, slide: -400 }); break;
      case 'unhide': this.tone(300, 0.12, { type: 'sine', vol: 0.3, slide: 400 }); break;
      case 'jump': this.tone(300, 0.15, { type: 'sine', vol: 0.15, slide: 300 }); break;
      case 'tick': this.tone(1000, 0.05, { type: 'square', vol: 0.12 }); break;
      case 'go': this.tone(523, 0.15, { type: 'triangle', vol: 0.3 }); this.tone(659, 0.15, { type: 'triangle', vol: 0.3, delay: 0.14 }); this.tone(784, 0.35, { type: 'triangle', vol: 0.3, delay: 0.28 }); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.3, delay: i * 0.14 })); break;
      case 'lose': [440, 392, 349, 294].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.28, delay: i * 0.2 })); break;
      case 'hint': this.tone(700, 0.3, { type: 'sine', vol: 0.2, slide: 300 }); this.tone(1000, 0.3, { type: 'sine', vol: 0.2, delay: 0.2, slide: -300 }); break;
      case 'door': this.tone(120, 0.5, { type: 'sawtooth', vol: 0.12, slide: 70, pos }); this.noise(0.3, { freq: 300, vol: 0.2, pos, type: 'lowpass' }); break;
      case 'chime': this.tone(784, 0.4, { type: 'sine', vol: 0.25 }); this.tone(988, 0.6, { type: 'sine', vol: 0.25, delay: 0.18 }); break;
      case 'cricket': for (let i = 0; i < 4; i++) this.tone(4200, 0.05, { type: 'square', vol: 0.03, pos, delay: i * 0.07 }); break;
      case 'scooter': this.noise(0.9, { freq: 200, q: 3, vol: 0.2, pos, slide: 400 }); break;
      case 'carlock': this.tone(1800, 0.08, { type: 'square', vol: 0.15, pos }); this.tone(1800, 0.08, { type: 'square', vol: 0.15, pos, delay: 0.14 }); break;
      case 'lift': this.tone(300, 1.4, { type: 'sine', vol: 0.1, slide: 60, pos }); this.tone(1318, 0.4, { type: 'sine', vol: 0.2, delay: 1.4, pos }); break;
      case 'rain': this.noise(1.0, { freq: 6000, vol: 0.12, type: 'highpass' }); break;
      case 'car': this.sfx('creak', pos); break;
      // ---- Warehouse / School / weather sounds (all soft and friendly) ----
      case 'beep': for (let i = 0; i < 4; i++) this.tone(1000, 0.12, { type: 'square', vol: 0.06, pos, delay: i * 0.45 }); break;
      case 'horn': this.tone(196, 0.9, { type: 'sawtooth', vol: 0.09, pos, attack: 0.08 }); this.tone(247, 0.9, { type: 'sawtooth', vol: 0.07, pos, attack: 0.08 }); this.tone(196, 0.7, { type: 'sawtooth', vol: 0.08, pos, delay: 1.1 }); this.tone(247, 0.7, { type: 'sawtooth', vol: 0.06, pos, delay: 1.1 }); break;
      case 'siren': this.tone(440, 1.4, { type: 'triangle', vol: 0.12, pos, slide: 220, attack: 0.3 }); this.tone(660, 1.4, { type: 'triangle', vol: 0.12, pos, slide: -220, attack: 0.3, delay: 1.4 }); this.tone(440, 1.2, { type: 'triangle', vol: 0.1, pos, slide: 220, attack: 0.3, delay: 2.8 }); break;
      case 'schoolbell': for (let i = 0; i < 8; i++) { this.tone(1568, 0.28, { type: 'triangle', vol: 0.17, pos, delay: i * 0.17 }); this.tone(2093, 0.2, { type: 'sine', vol: 0.07, pos, delay: i * 0.17 }); } break;
      case 'pa': this.tone(660, 0.3, { type: 'sine', vol: 0.18, pos }); this.tone(523, 0.3, { type: 'sine', vol: 0.18, pos, delay: 0.3 }); this.tone(784, 0.5, { type: 'sine', vol: 0.18, pos, delay: 0.6 }); this.noise(1.1, { freq: 1500, q: 0.5, vol: 0.03, pos }); break;
      case 'clang': this.tone(520, 0.6, { type: 'triangle', vol: 0.11, pos, slide: -60 }); this.tone(1380, 0.35, { type: 'sine', vol: 0.05, pos }); this.noise(0.08, { freq: 2500, vol: 0.1, pos }); break;
      case 'bird': { const f = 2400 + Math.random() * 1400; this.tone(f, 0.08, { type: 'sine', vol: 0.07, pos, slide: 700 }); this.tone(f + 400, 0.08, { type: 'sine', vol: 0.06, pos, slide: -500, delay: 0.1 }); if (Math.random() < 0.6) this.tone(f + 200, 0.1, { type: 'sine', vol: 0.06, pos, slide: 500, delay: 0.22 }); break; }
      case 'chalk': for (let i = 0; i < 4; i++) this.noise(0.07, { freq: 4500, q: 1, vol: 0.05, pos, delay: i * 0.1, type: 'highpass' }); break;
      case 'splash': this.noise(0.18, { freq: 1800, q: 0.6, vol: 0.13, pos, slide: -900 }); this.tone(520, 0.08, { type: 'sine', vol: 0.05, pos, slide: 250 }); break;
      case 'wind': this.noise(2.6, { freq: 500, q: 0.6, vol: 0.12, slide: 500 }); this.noise(2.2, { freq: 900, q: 0.4, vol: 0.07, delay: 1.1, slide: -500 }); break;
      case 'powerdown': this.tone(400, 0.7, { type: 'sine', vol: 0.15, slide: -300 }); break;
      case 'powerup': this.tone(200, 0.5, { type: 'sine', vol: 0.12, slide: 400 }); break;
      case 'alert': this.tone(988, 0.12, { type: 'triangle', vol: 0.24 }); this.tone(1318, 0.12, { type: 'triangle', vol: 0.24, delay: 0.13 }); this.tone(1760, 0.3, { type: 'triangle', vol: 0.26, delay: 0.26 }); this.noise(0.3, { freq: 2200, q: 0.5, vol: 0.06, slide: -1200, delay: 0.05 }); break;
      case 'gotcha': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, { type: 'triangle', vol: 0.28, delay: i * 0.07 })); this.tone(1568, 0.4, { type: 'sine', vol: 0.25, delay: 0.32 }); this.noise(0.25, { freq: 3000, q: 0.5, vol: 0.08, slide: -2000 }); break;
      case 'caughtyou': this.tone(520, 0.4, { type: 'sine', vol: 0.3, slide: -340 }); this.tone(260, 0.45, { type: 'triangle', vol: 0.22, slide: -100, delay: 0.3 }); this.tone(700, 0.1, { type: 'square', vol: 0.1, delay: 0.05 }); this.tone(1100, 0.25, { type: 'sine', vol: 0.18, delay: 0.55, slide: 500 }); break;
      case 'heart': this.tone(68, 0.13, { type: 'sine', vol: 0.26, slide: -18 }); this.tone(58, 0.15, { type: 'sine', vol: 0.2, slide: -14, delay: 0.17 }); break;
      case 'jingle': for (let i = 0; i < 3; i++) this.tone(2300 + Math.random() * 900, 0.14, { type: 'sine', vol: 0.07, pos, delay: i * 0.05 + Math.random() * 0.03 }); break;
      case 'pant': this.noise(0.28, { freq: 1100, q: 0.5, vol: 0.07, slide: 700 }); this.noise(0.3, { freq: 900, q: 0.5, vol: 0.06, slide: -500, delay: 0.35 }); break;
      case 'inhale': this.noise(0.35, { freq: 1200, q: 0.4, vol: 0.05, slide: 800 }); break;
      case 'gasp': this.noise(0.4, { freq: 1500, q: 0.4, vol: 0.12, slide: -900 }); this.tone(330, 0.2, { type: 'sine', vol: 0.08, slide: -120 }); break;
      case 'thud': this.tone(110, 0.14, { type: 'sine', vol: 0.12, pos, slide: -40 }); break;
      case 'bush': this.sfx('rustle', pos); break;
      default: break;
    }
  }
  // ---- captions: important sounds are also written on screen (can be switched off in Settings) ----
  maybeCaption(name, pos) {
    const C = { schoolbell: '🔔 The school bell is ringing', siren: '📢 Tea-break siren', horn: '🚚 A truck horn', beep: '🏗️ A forklift is beeping', pa: '📢 A loudspeaker announcement', dog: '🐕 A dog is barking', rain: '🌧️ Rain is starting', wind: '🌬️ A gust of wind', powerdown: '💡 The power went off', whistle: '🥏 A whistle', clang: '🔧 Something clanged', bell: '🔔 A bell', carlock: '🚗 A car beeped' };
    if (this._amb || !C[name] || !this.caption) return; const now = performance.now(); if (now - (this.capT[name] || 0) < 3000) return;
    if (pos) { const d = Math.hypot(pos.x - this.lpos.x, pos.z - this.lpos.z); if (d > 45) return; this.capT[name] = now; const dir = this.dirWord(pos); this.caption(`${C[name]}${dir ? ' ' + dir : ''}`); } else { this.capT[name] = now; this.caption(C[name]); }
  }
  dirWord(pos) { const dx = pos.x - this.lpos.x, dz = pos.z - this.lpos.z, d = Math.hypot(dx, dz); if (d < 4) return 'right here'; const fx = this.fwd?.x ?? 0, fz = this.fwd?.z ?? -1, rx = -fz, rz = fx; const f = (dx * fx + dz * fz) / d, r = (dx * rx + dz * rz) / d; return Math.abs(f) > Math.abs(r) ? (f > 0 ? 'in front' : 'behind you') : r > 0 ? 'on your right' : 'on your left'; }

  // ---- footsteps change with the ground under you ----
  footstep(surface, pos = null, { soft = false, wet = false, puddle = false, run = false, sprint = false } = {}) {
    if (!this.ctx) return; const v = soft ? 0.45 : sprint ? 1.7 : run ? 1.35 : 1;
    if (run || sprint) { this.tone(sprint ? 85 : 100, 0.1, { type: 'sine', vol: sprint ? 0.2 : 0.13, pos, slide: -30 }); this.noise(0.05, { freq: 3200, q: 0.7, vol: sprint ? 0.07 : 0.04, pos, type: 'highpass' }); }   // heavier thump + cloth swish when running
    if (puddle) { this.sfx('splash', pos); return; }
    const r = Math.random();
    switch (surface) {
      case 'grass': case 'field': this.noise(0.09, { freq: 1500 + r * 500, q: 0.5, vol: 0.07 * v, pos, type: 'bandpass' }); break;
      case 'tile': this.tone(1500 + r * 300, 0.03, { type: 'square', vol: 0.045 * v, pos }); this.noise(0.05, { freq: 2600, q: 1.5, vol: 0.07 * v, pos }); break;
      case 'wood': this.tone(150 + r * 30, 0.08, { type: 'triangle', vol: 0.1 * v, pos, slide: -40 }); this.noise(0.05, { freq: 700, q: 1, vol: 0.05 * v, pos }); break;
      case 'rubber': this.tone(95 + r * 20, 0.1, { type: 'sine', vol: 0.12 * v, pos, slide: -30 }); break;
      case 'concrete': this.noise(0.06, { freq: 1100 + r * 400, q: 1.2, vol: 0.1 * v, pos }); this.tone(180, 0.04, { type: 'sine', vol: 0.04 * v, pos }); break;
      case 'paving': case 'asphalt': this.noise(0.07, { freq: 800 + r * 300, q: 1, vol: 0.09 * v, pos }); break;
      default: this.noise(0.07, { freq: 500 + r * 300, q: 0.8, vol: 0.1 * v, pos });
    }
    if (wet && surface !== 'grass' && surface !== 'field') this.noise(0.05, { freq: 3000, q: 0.7, vol: 0.03 * v, pos, type: 'highpass' });
  }

  // ---- AMBIENCE: soft sound beds + random little sounds around you, different for every map ----
  loopSrc(filterType, freq, q) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = this.ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q; const g = this.ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.ambIn); s.start(0, Math.random()); return { s, f, g };
  }
  buildBeds() {
    this.bed = { wind: this.loopSrc('bandpass', 420, 0.5), rain: this.loopSrc('highpass', 3200, 0.4), traffic: this.loopSrc('lowpass', 150, 0.7), murmur: this.loopSrc('bandpass', 520, 0.8) };
    // slow breathing of the wind and the murmur so they never sound like a flat hiss
    this.lfo = this.ctx.createOscillator(); this.lfo.frequency.value = 0.12; const lg = this.ctx.createGain(); lg.gain.value = 180; this.lfo.connect(lg); lg.connect(this.bed.wind.f.frequency); this.lfo.start();
    this.hum = [55, 110.5, 165].map((f, i) => { const o = this.ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; const g = this.ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(this.ambIn); o.start(); return g; });
  }
  setMap(id) { this.mapId = id; this.refreshBeds(); }
  setWeather(wx) { this.wx = wx; this.refreshBeds(); }
  setEnv(room) {
    const indoor = !!room; if (!this.ctx) { this.env = { indoor, kind: room?.kind || null }; return; }
    if (this.env.indoor === indoor && this.env.kind === (room?.kind || null)) return; this.env = { indoor, kind: room?.kind || null }; const t = this.ctx.currentTime;
    this.ambFilter.frequency.setTargetAtTime(indoor ? 1000 : 18000, t, 0.25); this.sfxLP.frequency.setTargetAtTime(indoor ? 9000 : 20000, t, 0.25);
    const big = this.mapId === 'warehouse' && indoor, wet = big ? 0.34 : this.mapId === 'school' && indoor ? 0.16 : indoor ? 0.1 : 0.03; this.revWet.gain.setTargetAtTime(wet, t, 0.3);
  }
  refreshBeds() {
    if (!this.ctx || !this.bed) return; const t = this.ctx.currentTime, wx = this.wx || { rain: 0, wind: 0 }, id = this.mapId, on = this.ambOn;
    const set = (n, v) => n.g.gain.setTargetAtTime(on ? v : 0, t, 1.2);
    set(this.bed.wind, (id === 'warehouse' ? 0.012 : 0.03) + 0.2 * wx.wind); set(this.bed.rain, 0.17 * wx.rain);
    set(this.bed.traffic, id === 'society' ? (this.night ? 0.06 : 0.09) : id === 'school' ? 0.025 : 0.03);
    set(this.bed.murmur, id === 'school' && !this.night ? 0.016 : 0);
    this.hum.forEach((g, i) => g.gain.setTargetAtTime(on && id === 'warehouse' ? [0.022, 0.012, 0.006][i] : 0, t, 1.5));
  }
  startAmbience() {
    clearInterval(this.ambTimer); this.ambTimer = setInterval(() => this.ambTick(), 1900); this.refreshBeds();
  }
  setAmbOn(v) { this.ambOn = v; this.refreshBeds(); }
  ambTick() {
    if (!this.ctx || !this.enabled || !this.ambOn || this.ctx.state !== 'running') return; const id = this.mapId, night = this.night, r = Math.random(), L = this.lpos;
    const at = (min, max) => { const a = Math.random() * 6.283, d = min + Math.random() * (max - min); return { x: L.x + Math.cos(a) * d, y: 1.5, z: L.z + Math.sin(a) * d }; };
    const amb = (name, pos) => { this._amb = true; try { if (name === 'babble') this.babble(pos, 1.6); else this.sfx(name, pos); } finally { this._amb = false; } };
    const raining = (this.wx?.rain || 0) > 0.3;
    if (id === 'society') { if (!night && !raining) { if (r < 0.5) amb('bird', at(10, 32)); } else if (night) { if (r < 0.6) for (let k = 0; k < 3; k++) setTimeout(() => amb('cricket', at(8, 26)), k * 260); } if (r > 0.93) amb('scooter', at(28, 40)); else if (r > 0.9 && night) amb('dog', at(30, 44)); }
    else if (id === 'warehouse') { if (r < 0.2) amb('clang', at(14, 38)); else if (r < 0.3) amb('beep', at(18, 40)); else if (r < 0.38) amb('thud', at(10, 30)); else if (r < 0.43 && !night) amb('bird', at(26, 42)); }
    else if (id === 'school') { if (!night && !raining && r < 0.3) amb('bird', at(10, 34)); if (!night && r > 0.78) amb('babble', at(20, 40)); if (r > 0.6 && r < 0.68) amb('chalk', at(12, 28)); if (night && r < 0.5) for (let k = 0; k < 3; k++) setTimeout(() => amb('cricket', at(8, 26)), k * 260); }
  }
  weatherStart(kind) {
    if (!this.ctx) return; if (kind === 'rain') { this.sfx('rain'); } else if (kind === 'wind') this.sfx('wind'); else if (kind === 'power') this.sfx('powerdown'); else if (kind === 'powerup') this.sfx('powerup');
  }
  // fun babble so you can hear WHERE a grown-up is talking from (the words are in subtitles + speech)
  babble(pos, pitch = 1) {
    if (!this.ctx) return;
    const n = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.tone(180 * pitch + Math.random() * 80 * pitch, 0.11, { type: 'sawtooth', vol: 0.07, pos, delay: i * 0.12, slide: (Math.random() - 0.5) * 60 });
  }
  speak(text, npc, dist = 0) {
    if (!this.enabled || !this.voice || !window.speechSynthesis || dist > 28) return;
    try {
      const u = new SpeechSynthesisUtterance(text.replace(/[*]/g, '')); u.pitch = npc?.pitch ?? 1; u.rate = npc?.rate ?? 1; u.volume = Math.min(1, Math.max(0.15, 1 - dist / 30) * this.vol.voice);
      const v = window.speechSynthesis.getVoices(); const pick = v.find((x) => /en-IN/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)); if (pick) u.voice = pick;
      window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    } catch (e) { /* speech is optional */ }
  }

  // ---- music: small procedural loops (cheerful day, mellow night, tense final) ----
  setMusic(mode) {
    if (this.musicMode === mode) return; this.musicMode = mode; clearInterval(this.musicTimer); this.step = 0;
    if (mode === 'day' || mode === 'night') this.night = mode === 'night'; this.setAmbOn(mode === 'day' || mode === 'night' || mode === 'final' || mode === 'hide');
    if (!this.ctx || mode === 'off' || !this.musicOn) return;
    const scales = { day: [262, 330, 392, 440, 523, 440, 392, 330], night: [220, 262, 330, 262, 294, 262, 220, 196], final: [220, 233, 220, 247, 220, 233, 262, 233], hide: [196, 0, 247, 0, 220, 0, 294, 247, 0, 196, 0, 220, 0, 175, 0, 0], menu: [330, 392, 523, 392, 440, 392, 330, 294] };
    const bpm = { day: 260, night: 380, final: 190, hide: 300, menu: 300 }[mode] || 300;
    const seq = scales[mode] || scales.day;
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.musicOn) return;
      if (mode === 'hide') {                                  // HIDE TIME track: soft tip-toe plucks and a quiet clock tick
        const n = seq[this.step % seq.length]; if (n) this.musicNote(n, 'sine', 0.2); if (this.step % 2 === 0) this.musicNote(1400, 'square', 0.025); if (this.step % 8 === 0) this.musicNote(98, 'sine', 0.3); this.step++; return;
      }
      const f = seq[this.step % seq.length] * (this.step % 16 >= 8 && mode !== 'final' ? 1.5 : 1);
      this.musicNote(f, mode === 'final' ? 'sawtooth' : 'triangle', 0.22);
      if (this.step % 4 === 0) this.musicNote(seq[0] / 2, 'sine', 0.35);
      if (mode === 'final' && this.step % 2 === 0) this.musicNote(110, 'square', 0.09);
      this.step++;
    }, bpm);
  }
  musicNote(f, type, vol) {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.3);
  }
  setMusicOn(v) { this.musicOn = v; if (!v) { clearInterval(this.musicTimer); const m = this.musicMode; this.musicMode = 'off'; this._resume = m; } else if (this._resume) { this.setMusic(this._resume); } }
}
export const audio = new AudioEngine();
