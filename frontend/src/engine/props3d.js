// Draws map "props" (crates, racks, trucks, desks, lockers...) from plain data. All the little boxes of one colour are merged
// into a single mesh, so a map with hundreds of props still renders fast on a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './characters.js';

export class Collector {
  constructor() { this.parts = new Map(); }
  _push(key, geo) { if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(geo); }
  box(cx, cy, cz, w, h, d, color, emissive = false) { const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d)); g.translate(cx, cy, cz); this._push(color + (emissive ? '|e' : ''), g); }
  cyl(cx, cy, cz, rt, rb, h, color, seg = 12, rotZ = 0, rotX = 0) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); if (rotZ) g.rotateZ(rotZ); if (rotX) g.rotateX(rotX); g.translate(cx, cy, cz); this._push(color, g); }
  sph(cx, cy, cz, r, color, sy = 1) { const g = new THREE.SphereGeometry(r, 10, 8); g.scale(1, sy, 1); g.translate(cx, cy, cz); this._push(color, g); }
  cone(cx, cy, cz, r, h, color, seg = 8) { const g = new THREE.ConeGeometry(r, h, seg); g.translate(cx, cy, cz); this._push(color, g); }
  build(scene, shadows = true) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const [color, e] = key.split('|'); const geo = mergeGeometries(list, false); list.forEach((g) => g.dispose());
      const m = e ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 }) : mat(color);
      const mesh = new THREE.Mesh(geo, m); mesh.castShadow = shadows; mesh.receiveShadow = true; group.add(mesh);
    }
    scene.add(group); return group;
  }
}

const rnd = (() => { let s = 4242; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const PAL = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#e67e22', '#ecf0f1'];

// Each painter draws in a local frame: X = the long side, Z = the short side. P(lx,ly,lz,sx,sy,sz,color) places a box.
const painters = {
  crate(P, p, c) { const h = p.h, layers = Math.max(1, Math.round(h / 1.1)), lh = h / layers; for (let i = 0; i < layers; i++) { const k = i % 2 ? 0.92 : 1, w = p.long * (i ? 0.94 : 1), d = p.short * (i ? 0.94 : 1); P(0, lh * (i + 0.5), 0, w, lh - 0.03, d, shade(c, k)); P(0, lh * (i + 0.5), 0, w + 0.03, 0.12, d + 0.03, shade(c, 0.7)); P(0, lh * (i + 0.5), 0, 0.12, lh, d + 0.03, shade(c, 0.7)); } },
  pallet(P, p, c) { P(0, 0.08, 0, p.long, 0.16, p.short, '#b98d52'); const n = 2; for (let i = 0; i < n; i++) P((i - 0.5) * p.long * 0.5, 0.16 + (p.h - 0.16) / 2, 0, p.long * 0.46, p.h - 0.16, p.short * 0.9, PAL[(i + Math.floor(rnd() * 5)) % PAL.length]); },
  shelf(P, p) { const L = p.long, S = p.short, H = p.h; [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => P(a * (L / 2 - 0.06), H / 2, b * (S / 2 - 0.06), 0.12, H, 0.12, '#2f6fc4'));
    for (let l = 0; l < 3; l++) { const y = 0.35 + l * (H - 0.5) / 2.2; P(0, y, 0, L, 0.1, S, '#f39c12'); const n = Math.max(2, Math.floor(L / 1.3)); for (let i = 0; i < n; i++) if (rnd() > 0.2) P((i + 0.5) * (L / n) - L / 2, y + 0.42, 0, L / n - 0.15, 0.7, S - 0.3, PAL[Math.floor(rnd() * PAL.length)]); } },
  barrel(P, p, c, C, x, z) { const r = Math.min(p.w, p.d) / 2; C.cyl(x, p.h / 2, z, r, r, p.h, c, 14); C.cyl(x, p.h * 0.25, z, r * 1.04, r * 1.04, 0.07, shade(c, 0.6), 14); C.cyl(x, p.h * 0.75, z, r * 1.04, r * 1.04, 0.07, shade(c, 0.6), 14); C.cyl(x, p.h + 0.02, z, r * 0.9, r * 0.9, 0.04, shade(c, 1.2), 14); },
  sacks(P, p, c) { const n = 3; for (let i = 0; i < n; i++) P((i - 1) * p.long * 0.32, 0.3, 0, p.long * 0.3, 0.6, p.short * 0.92, shade(c, 0.95 + i * 0.03)); for (let i = 0; i < 2; i++) P((i - 0.5) * p.long * 0.32, 0.88, 0, p.long * 0.3, 0.56, p.short * 0.8, shade(c, 0.9 + i * 0.05)); },
  container(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); for (let i = -5; i <= 5; i++) P(i * p.long / 11, p.h / 2, p.short / 2 + 0.03, 0.1, p.h - 0.1, 0.06, shade(c, 0.75)), P(i * p.long / 11, p.h / 2, -p.short / 2 - 0.03, 0.1, p.h - 0.1, 0.06, shade(c, 0.75)); P(p.long / 2 + 0.03, p.h / 2, 0, 0.06, p.h - 0.2, p.short - 0.2, shade(c, 0.85)); P(p.long / 2 + 0.08, p.h / 2, 0, 0.05, p.h - 0.4, 0.08, '#444'); },
  opencontainer(P, p, c) { P(0, 0.05, 0, p.long, 0.1, p.short, shade(c, 0.6)); for (let i = -5; i <= 5; i++) P(i * p.long / 11, p.h / 2, -p.short / 2 + 0.2, 0.1, p.h - 0.1, 0.06, shade(c, 0.75)); },
  truck(P, p, c) { const L = p.long, S = p.short; P(-L * 0.12, 1.55, 0, L * 0.7, 2.3, S * 0.97, '#f5f5f5'); P(L * 0.38, 1.1, 0, L * 0.24, 1.6, S * 0.95, c); P(L * 0.44, 1.65, 0, L * 0.14, 0.7, S * 0.9, '#9fd8f5'); P(L * 0.38, 2.25, 0, L * 0.22, 0.12, S * 0.95, shade(c, 0.8)); P(0, 0.45, 0, L * 0.98, 0.3, S * 0.9, '#333');
    [-0.3, 0.2, 0.38].forEach((fx) => [-1, 1].forEach((sd) => P(fx * L, 0.45, sd * S * 0.48, 0.95, 0.9, 0.3, '#151515'))); P(-L / 2 - 0.03, 1.5, 0, 0.06, 2.0, S * 0.9, '#d0d0d0'); P(L / 2, 0.55, 0, 0.12, 0.3, S, '#999'); },
  forklift(P, p, c) { const L = p.long, S = p.short; P(-L * 0.1, 0.8, 0, L * 0.6, 0.9, S * 0.85, c); P(-L * 0.25, 1.45, 0, 0.12, 0.8, S * 0.8, '#222'); [-1, 1].forEach((sd) => { P(L * 0.34, 1.2, sd * S * 0.25, 0.14, 2.0, 0.12, '#444'); P(L * 0.42, 0.18, sd * S * 0.2, L * 0.28, 0.1, 0.14, '#555'); P(-L * 0.28, 2.2, sd * S * 0.4, 0.1, 0.1, 0.1, '#222'); P(-L * 0.06, 2.35, sd * S * 0.4, 0.1, 0.1, 0.1, '#222'); }); P(-L * 0.17, 2.35, 0, L * 0.4, 0.08, S * 0.86, '#333'); P(-L * 0.15, 1.2, 0, L * 0.25, 0.1, S * 0.5, '#222'); [-1, 1].forEach((sd) => [0.25, -0.3].forEach((fx) => P(fx * L, 0.35, sd * S * 0.46, 0.7, 0.7, 0.25, '#151515'))); },
  conveyor(P, p) { P(0, 0.9, 0, p.long, 0.14, p.short * 0.9, '#2d3340'); P(0, 0.98, 0, p.long, 0.04, p.short * 0.7, '#555d6e'); for (let i = 0; i < 4; i++) [-1, 1].forEach((sd) => P((i - 1.5) * p.long * 0.28, 0.45, sd * p.short * 0.38, 0.12, 0.9, 0.12, '#7d8795')); for (let i = 0; i < 3; i++) P((i - 1) * p.long * 0.3, 1.25, 0, 0.7, 0.45, 0.7, PAL[(i * 2) % PAL.length]); },
  machine(P, p, c) { P(0, p.h * 0.35, 0, p.long, p.h * 0.7, p.short, c); P(-p.long * 0.15, p.h * 0.85, 0, p.long * 0.45, p.h * 0.3, p.short * 0.6, shade(c, 0.8)); P(p.long * 0.5 + 0.03, p.h * 0.5, 0, 0.06, 0.5, 0.6, '#222'); P(p.long * 0.5 + 0.07, p.h * 0.55, -0.15, 0.05, 0.12, 0.12, '#2ecc71', true); P(p.long * 0.5 + 0.07, p.h * 0.55, 0.15, 0.05, 0.12, 0.12, '#e74c3c', true); },
  generator(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); for (let i = -2; i <= 2; i++) P(i * p.long * 0.17, p.h * 0.5, p.short / 2 + 0.02, 0.06, p.h * 0.6, 0.04, '#333'); P(p.long * 0.3, p.h + 0.3, 0, 0.18, 0.6, 0.18, '#444'); },
  desk(P, p, c) { const t = 0.08; P(0, p.h - t / 2, 0, p.long, t, p.short, c); [-1, 1].forEach((a) => [-1, 1].forEach((b) => P(a * (p.long / 2 - 0.08), (p.h - t) / 2, b * (p.short / 2 - 0.08), 0.08, p.h - t, 0.08, shade(c, 0.7)))); P(p.long * 0.25, p.h * 0.55, 0, p.long * 0.35, p.h * 0.4, p.short * 0.85, shade(c, 0.85)); },
  table(P, p, c) { const t = 0.08; P(0, p.h - t / 2, 0, p.long, t, p.short, c); [-1, 1].forEach((a) => [-1, 1].forEach((b) => P(a * (p.long / 2 - 0.1), (p.h - t) / 2, b * (p.short / 2 - 0.1), 0.1, p.h - t, 0.1, shade(c, 0.7)))); },
  counter(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); P(0, p.h + 0.03, 0, p.long + 0.1, 0.06, p.short + 0.15, shade(c, 1.25)); },
  cabinet(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); for (let i = 1; i < 4; i++) P(0, i * p.h / 4, 0, p.long + 0.02, 0.03, p.short + 0.02, shade(c, 0.6)); },
  cupboard(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); P(0, p.h / 2, 0, p.long + 0.02, p.h - 0.1, 0.03, shade(c, 0.7)); P(0, p.h / 2, 0, 0.03, p.h - 0.1, p.short + 0.02, shade(c, 0.7)); },
  locker(P, p, c) { const n = Math.max(2, Math.round(Math.max(p.w, p.d) / 0.75)); const along = p.w >= p.d; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n - 0.5; P(f * p.long, p.h / 2, 0, p.long / n - 0.04, p.h, p.short, shade(c, i % 2 ? 0.9 : 1)); P(f * p.long, p.h * 0.75, p.short / 2 + 0.02, p.long / n * 0.5, 0.05, 0.02, '#222'); P(f * p.long + 0.14, p.h * 0.5, p.short / 2 + 0.02, 0.05, 0.14, 0.03, '#ddd'); } },
  bookshelf(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); for (let r = 0; r < 4; r++) { const y = 0.35 + r * (p.h - 0.5) / 3.4; const n = Math.floor(p.long / 0.28); for (let i = 0; i < n; i++) P((i + 0.5) * (p.long / n) - p.long / 2, y + 0.25, p.short / 2 + 0.01, p.long / n - 0.03, 0.42 + rnd() * 0.12, 0.1, PAL[Math.floor(rnd() * PAL.length)]); } },
  bench(P, p, c) { P(0, 0.45, 0, p.long, 0.08, p.short, c); P(0, 0.75, -p.short / 2 + 0.05, p.long, 0.4, 0.06, c); [-1, 1].forEach((a) => P(a * (p.long / 2 - 0.12), 0.22, 0, 0.1, 0.44, p.short * 0.9, '#555')); },
  bike(P, p) { const n = Math.max(2, Math.round(p.long / 1.1)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * (p.long / n) - p.long / 2; P(x, 0.4, 0, 0.06, 0.07, 0.9, '#c0392b'); P(x, 0.8, -0.15, 0.06, 0.06, 0.5, '#222'); P(x, 0.3, 0.42, 0.05, 0.6, 0.6, '#222'); P(x, 0.3, -0.42, 0.05, 0.6, 0.6, '#222'); } P(0, 0.05, 0, p.long, 0.06, 0.1, '#555'); },
  bin(P, p, c, C, x, z) { const r = Math.min(p.w, p.d) / 2; C.cyl(x, p.h / 2, z, r, r * 0.85, p.h, c, 12); C.cyl(x, p.h + 0.04, z, r * 1.05, r * 1.05, 0.1, shade(c, 0.7), 12); },
  planter(P, p, c, C, x, z) { P(0, 0.35, 0, p.long, 0.7, p.short, c); C.sph(x, 0.9, z, Math.min(p.w, p.d) * 0.5, '#3fa34d', 0.9); },
  tank(P, p, c, C, x, z) { const r = Math.min(p.w, p.d) / 2; C.cyl(x, 0.4, z, r * 0.9, r * 0.9, 0.8, '#8a8a8a', 10); C.cyl(x, 0.8 + (p.h - 0.8) / 2, z, r, r, p.h - 0.8, c, 16); C.cyl(x, p.h + 0.15, z, r * 0.45, r * 0.6, 0.3, '#3b4252', 12); },
  pillar(P, p, c, C, x, z) { C.cyl(x, p.h / 2, z, 0.25, 0.3, p.h, c, 10); },
  board(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); P(0, p.h / 2, 0, p.long + 0.1, p.h + 0.1, p.short * 0.5, '#8a5a2b'); },
  goal(P, p) { const L = p.long, H = p.h; [-1, 1].forEach((a) => P(a * L / 2, H / 2, 0, 0.12, H, 0.12, '#fff')); P(0, H, 0, L, 0.12, 0.12, '#fff'); P(0, H / 2, -0.35, L, H, 0.03, '#e8e8e8'); },
  slide(P, p) { P(0, 1.0, 0.8, 1.3, 0.12, 3.4, '#ffd23f'); P(0, 1.1, -1.5, 1.5, 2.0, 1.5, '#ff5a5f'); },
  swing(P, p) { [-1, 1].forEach((a) => P(a * p.long / 2, 1.7, 0, 0.12, 3.4, 0.12, '#3a86ff')); P(0, 3.3, 0, p.long, 0.16, 0.16, '#3a86ff'); [-0.8, 0.8].forEach((x) => P(x, 1.0, 0, 0.6, 0.08, 0.3, '#ff5a5f')); },
  seesaw(P, p) { P(0, 0.8, 0, p.long, 0.14, 0.4, '#2ec4b6'); P(0, 0.4, 0, 0.4, 0.8, 0.4, '#8338ec'); },
  merry(P, p, c, C, x, z) { C.cyl(x, 0.3, z, 1.2, 1.2, 0.14, '#ff9f1c', 16); for (let k = 0; k < 4; k++) C.cyl(x + Math.cos(k * Math.PI / 2) * 0.8, 0.8, z + Math.sin(k * Math.PI / 2) * 0.8, 0.03, 0.03, 0.9, '#d62828', 5); },
  flag(P, p) { P(0.5, 0, 0, 1.0, 0.7, 0.04, '#ff9933'); P(0.5, -0.23, 0, 1.0, 0.23, 0.045, '#ffffff'); P(0.5, -0.46, 0, 1.0, 0.23, 0.045, '#138808'); },
  dumpster(P, p, c) { P(0, p.h / 2, 0, p.long, p.h, p.short, c); P(0, p.h + 0.04, 0, p.long + 0.08, 0.08, p.short + 0.08, shade(c, 0.7)); },
};
painters.rickshaw = (P, p, c) => { const L = p.long, S = p.short; P(0, 0.55, 0, L * 0.85, 0.7, S * 0.85, c); P(-L * 0.1, 1.5, 0, L * 0.6, 0.1, S * 0.9, '#2a2a2a'); [-1, 1].forEach((a) => P(-L * 0.38, 1.0, a * S * 0.4, 0.07, 1.0, 0.07, '#2a2a2a')); P(L * 0.42, 0.9, 0, 0.1, 0.7, S * 0.7, '#9fd8f5'); P(L * 0.45, 0.2, 0, 0.35, 0.4, 0.2, '#111'); [-1, 1].forEach((a) => P(-L * 0.3, 0.22, a * S * 0.48, 0.45, 0.45, 0.2, '#151515')); };
painters.hedge = (P, p, c, C, x, z) => { const n = Math.max(3, Math.round(p.long / 0.9)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n - 0.5; P(f * p.long, p.h * 0.45, 0, p.long / n + 0.05, p.h * 0.9, p.short, shade(c, 0.9 + (i % 3) * 0.08)); } };
painters.bricks = (P, p, c) => { for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) if (l < 3 || i < 2) P((i - 1.5) * p.long * 0.25, 0.12 + l * 0.25, 0, p.long * 0.24, 0.23, p.short * 0.95, shade(c, 0.85 + ((i + l) % 3) * 0.08)); };
painters.shed = (P, p, c) => { P(0, p.h * 0.45, 0, p.long, p.h * 0.9, p.short, c); P(0, p.h * 0.93, 0, p.long + 0.3, 0.12, p.short + 0.3, '#6b4a2f'); P(p.long * 0.5 + 0.02, p.h * 0.4, 0, 0.05, p.h * 0.7, p.short * 0.35, shade(c, 0.6)); };
painters.meter = (P, p, c) => { P(0, p.h / 2, 0, p.long, p.h, p.short, c); P(-p.long * 0.2, p.h * 0.65, p.short / 2 + 0.02, p.long * 0.3, 0.3, 0.03, '#222'); P(p.long * 0.2, p.h * 0.65, p.short / 2 + 0.02, p.long * 0.3, 0.3, 0.03, '#2ecc71', true); };
painters.pallets = painters.pallet;

export function drawProps(props, C) {
  for (const p of props) {
    const fn = painters[p.type]; if (!fn) continue;
    const along = p.w >= p.d, long = along ? p.w : p.d, short = along ? p.d : p.w; const c = p.color || '#c9964e'; const q = { ...p, long, short };
    const base = p.y || 0;
    // P(): place a box given LOCAL coordinates (lx along the long side, lz across it)
    const P = (lx, ly, lz, sx, sy, sz, col, em) => { if (along) C.box(p.x + lx, base + ly, p.z + lz, sx, sy, sz, col, em); else C.box(p.x + lz, base + ly, p.z + lx, sz, sy, sx, col, em); };
    fn(P, q, c, C, p.x, p.z);
  }
}
