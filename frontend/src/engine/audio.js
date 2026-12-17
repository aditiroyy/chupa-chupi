// 100% procedural audio (WebAudio). No recordings, no microphone. Positional sounds use HRTF panning.
class AudioEngine {
  constructor() { this.vol = { music: 1, sfx: 1, voice: 1 }; this.ctx = null; this.enabled = true; this.voice = true; this.musicOn = true; this.musicMode = 'off'; this.master = null; this.noiseBuf = null; this.musicTimer = null; this.step = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.22 * this.vol.music; this.sfxBus.gain.value = this.vol.sfx; this.musicBus.connect(this.master);
    const len = this.ctx.sampleRate * 1.5; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setVol(kind, v) { this.vol[kind] = v; if (kind === 'music' && this.musicBus) this.musicBus.gain.value = 0.22 * v; if (kind === 'sfx' && this.sfxBus) this.sfxBus.gain.value = v; }
  setEnabled(v) { this.enabled = v; if (this.master) this.master.gain.value = v ? 0.8 : 0; if (!v) window.speechSynthesis?.cancel(); }

  listener(pos, yaw) {
    if (!this.ctx) return; const L = this.ctx.listener;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  out(pos, vol = 1) {
    // returns the node to connect to: a 3D panner when a position is given
    if (!pos) { const g = this.ctx.createGain(); g.gain.value = vol; g.connect(this.sfxBus); return g; }
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.rolloffFactor = 1.3; p.maxDistance = 80;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1, pos.z);
    const g = this.ctx.createGain(); g.gain.value = vol; g.connect(p); p.connect(this.sfxBus); return g;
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
    if (!this.ctx) return;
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
      case 'bush': this.sfx('rustle', pos); break;
      default: break;
    }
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
    if (!this.ctx || mode === 'off' || !this.musicOn) return;
    const scales = { day: [262, 330, 392, 440, 523, 440, 392, 330], night: [220, 262, 330, 262, 294, 262, 220, 196], final: [220, 233, 220, 247, 220, 233, 262, 233], menu: [330, 392, 523, 392, 440, 392, 330, 294] };
    const bpm = { day: 260, night: 380, final: 190, menu: 300 }[mode] || 300;
    const seq = scales[mode] || scales.day;
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.musicOn) return;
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
