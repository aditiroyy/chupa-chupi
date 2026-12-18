// Builds the 3D look of the Warehouse and School maps from the shared map data.
import * as THREE from 'three';
import { mat } from './characters.js';
import { Collector, drawProps } from './props3d.js';
import { signMesh } from './world.js';

const FLOOR_COL = { grass: '#8cd15e', concrete: '#a9adb3', asphalt: '#5a606c', tile: '#d8d2c2', paving: '#d9cdb8', rubber: '#e6a86a', field: '#6fbf4a', wood: '#b5651d' };

export function buildThemed(w) {
  const M = w.map, D = M.decor, scene = w.scene;
  const C = new Collector();

  // ---- ground: a big base plane, then flat floor slabs (later ones draw on top of earlier ones)
  const base = M.defaultFloor === 'grass' ? '#8cd15e' : '#a9adb3';
  const grass = w.canvasTex(256, 256, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); for (let i = 0; i < 1200; i++) { g.fillStyle = M.defaultFloor === 'grass' ? (Math.random() > 0.5 ? '#7cc652' : '#9ae06a') : (Math.random() > 0.5 ? '#9a9ea6' : '#b6bac1'); g.fillRect(Math.random() * W, Math.random() * H, 3, 3); } }, [40, 40]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  D.floors.forEach((f, i) => {
    if (i === 0) return; // the first one is the default ground
    const col = f.color || FLOOR_COL[f.type] || '#999'; const y = 0.02 + i * 0.0015 + (f.indoor ? 0.01 : 0);
    C.box((f.x0 + f.x1) / 2, y, (f.z0 + f.z1) / 2, f.x1 - f.x0, 0.04, f.z1 - f.z0, col);
    if (f.lane) { C.box(f.x0 + 0.2, y + 0.03, (f.z0 + f.z1) / 2, 0.25, 0.02, f.z1 - f.z0, '#f2c200'); C.box(f.x1 - 0.2, y + 0.03, (f.z0 + f.z1) / 2, 0.25, 0.02, f.z1 - f.z0, '#f2c200'); }
  });
  // road dashes / court lines
  if (M.id === 'warehouse') for (let z = 6; z < 47; z += 4) C.box(0, 0.075, z, 0.16, 0.02, 2, '#ffffff');

  // ---- walls and other drawable obstacles
  for (const o of M.obs) {
    if (!o.vis) continue; const h = Math.min(o.y1 - o.y0, o.tag === 'wall' && o.y1 >= 9 ? 3.2 : 99); const c = o.vis.color;
    C.box((o.x0 + o.x1) / 2, o.y0 + h / 2, (o.z0 + o.z1) / 2, o.x1 - o.x0, h, o.z1 - o.z0, c);
    if (h > 2.5 && (o.x1 - o.x0 < 0.6 || o.z1 - o.z0 < 0.6)) C.box((o.x0 + o.x1) / 2, o.y0 + h + 0.07, (o.z0 + o.z1) / 2, o.x1 - o.x0 + 0.1, 0.14, o.z1 - o.z0 + 0.1, '#7a4b3a');   // wall cap
    else if (h > 2.5) C.box((o.x0 + o.x1) / 2, o.y0 + h + 0.07, (o.z0 + o.z1) / 2, o.x1 - o.x0 + 0.1, 0.14, o.z1 - o.z0 + 0.1, '#7a4b3a');
  }
  // ---- props
  drawProps(D.props, C);
  // ---- trees, bushes, flowers
  const gc = ['#3d9a46', '#4fb35a', '#2f8a3e'];
  D.trees.forEach((t, i) => { C.cyl(t.x, t.h * 0.35, t.z, 0.35, 0.55, t.h * 0.7, '#7a5230', 8); for (let k = 0; k < 4; k++) C.sph(t.x + Math.sin(i * 3 + k * 1.7) * 1.1, t.h * 0.75 + (k % 2) * 0.8, t.z + Math.cos(i * 5 + k * 2.1) * 1.1, 1.9 + (k % 3) * 0.3, gc[(i + k) % 3]); });
  D.bushes.forEach((b, i) => { for (let k = 0; k < 4; k++) C.sph(b.x + Math.sin(k * 2 + i) * 0.55, 0.8 + (k % 2) * 0.25, b.z + Math.cos(k * 2.3 + i) * 0.55, 0.78, gc[(i + k) % 3]); });
  D.flowers.forEach((f) => { C.cyl(f.x, 0.2, f.z, 0.03, 0.03, 0.4, '#2f8f43', 4); C.sph(f.x, 0.48, f.z, 0.17, ['#ff6bb5', '#ffd23f', '#ff5a5f', '#b392ff'][f.c % 4]); });
  // ---- lamps (poles drawn here; light + glow handled for night)
  w.lampHeads = w.lampHeads || [];
  D.lamps.forEach((l, i) => {
    C.cyl(l.x, 2.5, l.z, 0.08, 0.12, 5, '#333', 8);
    const hm = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 0.1 }); w.lampHeads.push(hm);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), hm); head.position.set(l.x, 5.1, l.z); scene.add(head);
    const glowTex = w.canvasTex(64, 64, (g, W, H) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,140,0.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false })); glow.scale.set(7, 7, 1); glow.position.copy(head.position); scene.add(glow); w.lampGlows.push(glow);
    if (i % 2 === 0) { const pl = new THREE.PointLight('#ffcf7a', 0, 26, 1.6); pl.position.set(l.x, 4.8, l.z); scene.add(pl); w.lampLights.push(pl); }
  });
  // ---- ceiling bulbs inside buildings (glow at night / when the power is on)
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe9b0', emissiveIntensity: 0.15 }); bulbMat.userData = { night: 1.6, day: 0.15 }; w.glowMats.push(bulbMat);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), bulbMat, 400); let nb = 0; const dm = new THREE.Object3D();
  M.rooms.forEach((r) => { const step = r.kind === 'hall' ? 10 : 5.5; for (let x = r.x0 + step / 2; x < r.x1; x += step) for (let z = r.z0 + step / 2; z < r.z1; z += step) { if (nb >= 400) break; dm.position.set(x, (r.kind === 'hall' ? 3.9 : 3.1), z); dm.updateMatrix(); bulbs.setMatrixAt(nb++, dm.matrix); } });
  bulbs.count = nb; scene.add(bulbs);
  // ---- signs
  D.signs.forEach((s) => { const m = signMesh(s.text, s.w, 0.9, s.color, s.fg || '#222', s.color === '#ffd400'); m.position.set(s.x, s.y, s.z); m.rotation.y = s.face || 0; scene.add(m); });
  // ---- finalise merged props
  C.build(scene);
  // swing / merry visuals animate a little in World.update via these handles (optional)
  w.swing = null; w.merry = null;
  // zone floor hazards (warning stripes for the strictest zones)
  M.zones.filter((z) => z.y0 < 0 && (z.risk === 'veryhigh')).forEach((z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x1 - z.x0, z.z1 - z.z0), new THREE.MeshBasicMaterial({ map: w.canvasTex(128, 128, (g, W, H) => { g.fillStyle = 'rgba(255,212,0,0.40)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(30,30,30,0.35)'; for (let x = -H; x < W; x += 32) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 14, H); g.lineTo(x + 14 + H, 0); g.lineTo(x + H, 0); g.fill(); } }, [Math.max(1, (z.x1 - z.x0) / 4), Math.max(1, (z.z1 - z.z0) / 4)]), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set((z.x0 + z.x1) / 2, 0.12, (z.z0 + z.z1) / 2); scene.add(m);
  });
}
