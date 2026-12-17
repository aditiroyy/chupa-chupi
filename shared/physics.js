// Movement, collision, ground height and path-finding for the 3D society.
import { STEP, PLAYER_R, HALF } from './map.js';

export const rectDist = (p, s) => Math.hypot(Math.max(Math.abs(p.x - s.x) - s.hx, 0), Math.max(Math.abs(p.z - s.z) - s.hz, 0));

export class Physics {
  constructor(map) {
    this.map = map;
    this.buildGrid();
  }

  // ---- height of the floor under (x,z) that a body standing at feetY can step onto ----
  groundY(x, z, feetY) {
    let best = 0;
    for (const s of this.map.surf) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      const top = s.ramp ? Math.min(s.top, Math.max(0, (s.zStart - z) * s.slope)) : s.top;
      if (top <= feetY + STEP && top > best) best = top;
    }
    return best;
  }

  // Push a circle out of every obstacle it overlaps (only ones at its height).
  resolve(pos, r = PLAYER_R) {
    const feet = pos.y, head = pos.y + 1.5;
    for (let pass = 0; pass < 2; pass++) {
      for (const o of this.map.obs) {
        if (head <= o.y0 || feet >= o.y1 - STEP) continue;
        const cx = Math.max(o.x0, Math.min(pos.x, o.x1));
        const cz = Math.max(o.z0, Math.min(pos.z, o.z1));
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d);
        } else {
          // centre is inside the box: shove out through the nearest face
          const l = pos.x - o.x0, rr = o.x1 - pos.x, t = pos.z - o.z0, b = o.z1 - pos.z;
          const m = Math.min(l, rr, t, b);
          if (m === l) pos.x = o.x0 - r; else if (m === rr) pos.x = o.x1 + r; else if (m === t) pos.z = o.z0 - r; else pos.z = o.z1 + r;
        }
      }
    }
    pos.x = Math.max(-HALF + r, Math.min(HALF - r, pos.x));
    pos.z = Math.max(-HALF + r, Math.min(HALF - r, pos.z));
  }

  inside(x, z, y = 0, pad = 0) {
    for (const o of this.map.obs) {
      if (y + 1.5 <= o.y0 || y >= o.y1 - STEP) continue;
      if (x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad) return true;
    }
    return false;
  }

  // ---- navigation grid (ground level, 1 m cells) ----
  buildGrid() {
    this.N = HALF * 2; this.cell = 1;
    this.blocked = new Uint8Array(this.N * this.N);
    for (let i = 0; i < this.N; i++) for (let j = 0; j < this.N; j++) {
      const x = i - HALF + 0.5, z = j - HALF + 0.5;
      let b = 0;
      for (const o of this.map.obs) {
        if (o.y0 > 1.0) continue;
        if (x > o.x0 - 0.7 && x < o.x1 + 0.7 && z > o.z0 - 0.7 && z < o.z1 + 0.7) { b = 1; break; }
      }
      this.blocked[i * this.N + j] = b;
    }
  }
  cellOf(x, z) { return [Math.max(0, Math.min(this.N - 1, Math.floor(x + HALF))), Math.max(0, Math.min(this.N - 1, Math.floor(z + HALF)))]; }
  isBlocked(x, z) { const [i, j] = this.cellOf(x, z); return this.blocked[i * this.N + j] === 1; }
  nearestFree(x, z) {
    if (!this.isBlocked(x, z)) return [x, z];
    for (let r = 1; r < 8; r++) for (let a = 0; a < 16; a++) {
      const ax = x + Math.cos((a / 16) * Math.PI * 2) * r, az = z + Math.sin((a / 16) * Math.PI * 2) * r;
      if (Math.abs(ax) < HALF - 1 && Math.abs(az) < HALF - 1 && !this.isBlocked(ax, az)) return [ax, az];
    }
    return [x, z];
  }
  los(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5);
    for (let k = 1; k < n; k++) { const t = k / n; if (this.isBlocked(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
    return true;
  }
  // true if a solid thing (wall/building body) of any height blocks sight between two points
  sightBlocked(x0, z0, x1, z1, y = 1.2) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.6);
    for (let k = 1; k < n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      for (const o of this.map.obs) {
        if (o.tag === 'bush' || o.tag === 'rail' || o.tag === 'car' || o.tag === 'scooter' || o.tag === 'bench' || o.tag === 'lamp') continue;
        if (y < o.y0 || y > o.y1) continue;
        if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true;
      }
    }
    return false;
  }

  findPath(x0, z0, x1, z1) {
    [x1, z1] = this.nearestFree(x1, z1);
    [x0, z0] = this.nearestFree(x0, z0);
    if (this.los(x0, z0, x1, z1)) return [[x1, z1]];
    const N = this.N;
    const [si, sj] = this.cellOf(x0, z0), [ti, tj] = this.cellOf(x1, z1);
    const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
    const heap = []; // [f, idx]
    const push = (f, idx) => { heap.push([f, idx]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const h = (i, j) => Math.hypot(i - ti, j - tj);
    const s = si * N + sj; g[s] = 0; push(h(si, sj), s);
    let found = false;
    while (heap.length) {
      const [, cur] = pop();
      if (closed[cur]) continue; closed[cur] = 1;
      const ci = (cur / N) | 0, cj = cur % N;
      if (ci === ti && cj === tj) { found = true; break; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const ni_ = ni * N + nj;
        if (this.blocked[ni_] || closed[ni_]) continue;
        if (di && dj && (this.blocked[(ci + di) * N + cj] || this.blocked[ci * N + cj + dj])) continue;
        const ng = g[cur] + (di && dj ? 1.414 : 1);
        if (ng < g[ni_]) { g[ni_] = ng; from[ni_] = cur; push(ng + h(ni, nj), ni_); }
      }
    }
    if (!found) return [[x1, z1]];
    const pts = []; let c = ti * N + tj;
    while (c !== -1 && c !== s) { pts.push([((c / N) | 0) - HALF + 0.5, (c % N) - HALF + 0.5]); c = from[c]; }
    pts.reverse();
    // string-pull smoothing
    const out = []; let ax = x0, az = z0, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let m = pts.length - 1; m > k; m--) if (this.los(ax, az, pts[m][0], pts[m][1])) { far = m; break; }
      out.push(pts[far]); [ax, az] = pts[far]; k = far + 1;
    }
    out.push([x1, z1]);
    return out;
  }
}
