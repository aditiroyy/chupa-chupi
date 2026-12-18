// Weather for every map: rain, wind and power cuts that fade in and out GRADUALLY (never a sudden switch).
// The server owns the real weather in online games and only sends the TARGETS; every phone eases to them the same way.
// Effects on the game are small and fair: they make noises quieter and sight a little shorter for EVERYONE (grown-ups, Finders and Hiders).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Weather {
  constructor() { this.reset(); }
  reset() { this.rain = 0; this.wind = 0; this.wet = 0; this.power = true; this.tr = 0; this.tw = 0; this.timers = { rain: 0, wind: 0, power: 0 }; }
  start(kind, dur) {
    if (kind === 'rain') { this.tr = 1; this.timers.rain = dur || 50; }
    else if (kind === 'wind') { this.tw = 1; this.timers.wind = dur || 28; }
    else if (kind === 'power') { this.power = false; this.timers.power = dur || 16; }
  }
  // returns the list of things that just ENDED ('rain', 'wind', 'power') so the caller can announce them
  update(dt) {
    const ended = [];
    for (const k of ['rain', 'wind', 'power']) if (this.timers[k] > 0) { this.timers[k] -= dt; if (this.timers[k] <= 0) { this.timers[k] = 0; if (k === 'rain') this.tr = 0; else if (k === 'wind') this.tw = 0; else this.power = true; ended.push(k); } }
    this.rain = this.ease(this.rain, this.tr, dt / (this.tr > this.rain ? 14 : 20));      // drizzle builds up over ~14 s, fades over ~20 s
    this.wind = this.ease(this.wind, this.tw, dt / 6);
    this.wet = clamp(this.wet + (this.rain > 0.3 ? dt / 40 : -dt / 60), 0, 1);             // the ground gets puddly slowly and dries slowly
    return ended;
  }
  ease(v, t, k) { return v < t ? Math.min(t, v + k) : Math.max(t, v - k); }
  get raining() { return this.rain > 0.25; }
  get noiseMul() { return 1 - 0.4 * this.rain - 0.12 * this.wind; }                       // footsteps are quieter
  get sightMul() { return 1 - 0.2 * this.rain - (this.power ? 0 : 0.1); }                 // you see a bit less far
  get hearMul() { return 1 - 0.3 * this.rain - 0.1 * this.wind; }
  state() { return { rain: this.tr, wind: this.tw, power: this.power }; }                  // what the server sends
  apply(s) { if (!s) return; this.tr = s.rain ? 1 : 0; this.tw = s.wind ? 1 : 0; this.power = s.power !== false; }
  get active() { return this.tr > 0 || this.tw > 0 || !this.power || this.rain > 0.02 || this.wind > 0.02; }
}
