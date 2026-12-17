// Thin wrapper around Socket.IO. The browser only sends *requests*; the server decides what happens.
import { io } from 'socket.io-client';

const EVENTS = ['lobby', 'roster', 'start', 'phase', 'snap', 'fix', 'caught', 'final', 'over', 'hide:ok', 'hide:no', 'unhide:ok', 'tag:miss', 'hint:res', 'hint:no', 'boost:ok', 'distract:ok', 'noise', 'nev', 'promoted', 'emote', 'resume'];

export class Net {
  constructor() { this.sock = null; this.h = {}; this.id = null; this.code = null; this.token = null; this.sendAt = 0; this.connected = false; }
  get url() { return import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3001`; }
  on(ev, fn) { this.h[ev] = fn; return this; }
  connect() {
    return new Promise((resolve, reject) => {
      if (this.sock?.connected) return resolve();
      this.sock?.close();
      const s = (this.sock = io(this.url, { transports: ['websocket'], reconnectionDelayMax: 2000, timeout: 5000 }));
      const fail = (e) => { s.off('connect', ok); s.close(); this.sock = null; reject(e); };
      const ok = () => { s.off('connect_error', fail); resolve(); };
      s.once('connect', ok); s.once('connect_error', fail);
      for (const ev of EVENTS) s.on(ev, (d) => this.h[ev]?.(d));
      s.on('connect', () => { this.connected = true; if (this.code && this.token) s.emit('room:rejoin', { code: this.code, token: this.token }, (r) => { if (r?.error) this.h.lost?.('rejoin'); else this.h.back?.(r); }); });
      s.on('disconnect', () => { this.connected = false; this.h.drop?.(); });
    });
  }
  ask(ev, data) { return new Promise((res) => { if (!this.sock?.connected) return res({ error: 'Not connected' }); this.sock.emit(ev, data, res); }); }
  send(ev, data) { this.sock?.connected && this.sock.emit(ev, data); }
  async create(name, profile) { const r = await this.ask('room:create', { name, profile }); if (!r.error) this.keep(r); return r; }
  async join(code, name, profile) { const r = await this.ask('room:join', { code, name, profile }); if (!r.error) this.keep(r); return r; }
  keep(r) { this.id = r.id; this.code = r.code; this.token = r.token; }
  async leave() { if (this.sock?.connected) await this.ask('room:leave', {}); this.id = this.code = this.token = null; this.sock?.close(); this.sock = null; this.connected = false; }
}
