// 🤖 Smart Coach — a small rule-based "AI" that runs on the device (no internet, no paid service, nothing leaves the phone).
//  1. ADAPTIVE DIFFICULTY: it remembers how you did in your last rounds and nudges the Finder's strength a little up or down.
//  2. CHALLENGES: before every round it makes a personal mini-challenge from your own history (survive X seconds, try a new kind of hiding spot, catch N kids...).
const KEY = 'cc_coach_v1';
export class Coach {
  constructor() { this.on = true; try { this.d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.d = {}; } this.d.hist ||= []; this.d.stars ||= 0; this.d.kinds ||= {}; this.d.rounds ||= 0; this.ch = null; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* storage is optional */ } }
  // positive = the player is doing great, so the game gets a bit harder; negative = they struggle, so it gets a bit easier. Never more than +-30%.
  get adj() {
    if (!this.on) return 0; const h = this.d.hist.slice(-6); if (h.length < 2) return 0;
    let w = 0, s = 0; h.forEach((r, i) => { w += i + 1; s += (i + 1) * r.p; }); return Math.max(-0.3, Math.min(0.3, (s / w - 0.5) * 0.6));
  }
  record(r) { this.d.hist.push(r); this.d.hist = this.d.hist.slice(-12); this.d.rounds++; if (r.kind) this.d.kinds[r.kind] = (this.d.kinds[r.kind] || 0) + 1; this.save(); }
  avgSurvive() { const h = this.d.hist.filter((r) => r.role === 'hider'); return h.length ? h.reduce((a, r) => a + r.secs, 0) / h.length : 0; }
  note(role) {
    const a = this.adj; if (!this.on) return null;
    if (role === 'hider') return a > 0.08 ? 'You have been hiding really well — today the Finder is a bit sharper!' : a < -0.08 ? 'Hiding is tricky lately — today the Finder is a bit slower.' : 'Fair round: the Finder is just right.';
    return a > 0.08 ? 'You are a super Finder! Fewer helpers today — you can do it!' : a < -0.08 ? 'Finding is tough lately — you get a little extra speed and reach today.' : 'Fair round: you get the normal Finder powers.';
  }
  make(role, kinds, total) {
    const n = this.d.rounds; let c;
    if (role === 'hider') {
      const pick = n % 3;
      if (pick === 1 && kinds.length) { const used = this.d.kinds; const kind = [...kinds].sort((a, b) => (used[a] || 0) - (used[b] || 0))[0]; c = { type: 'kind', kind, text: `Try a new kind of hiding spot: ${kind}` , target: 1 }; }
      else if (pick === 2) c = { type: 'breath', text: 'Hold your breath for 4 seconds while the Finder is close', target: 4 };
      else { const avg = this.avgSurvive(); const t = Math.round(Math.max(40, Math.min(total * 0.8, (avg || 55) * 1.15)) / 5) * 5; c = { type: 'survive', text: `Stay free for ${t} seconds`, target: t }; }
    } else {
      c = n % 2 ? { type: 'fast', text: 'Catch your first kid in 45 seconds', target: 45 } : { type: 'catch', text: 'Catch 2 kids in 100 seconds', target: 2, limit: 100 };
    }
    c.prog = 0; c.done = false; this.ch = c; return c;
  }
  star() { this.d.stars++; this.save(); return this.d.stars; }
}
