// Builds the 3D "Sunshine Society" from the shared map data. Supports day / night looks.
import * as THREE from 'three';
import { ROOF_Y, STILT_Y, HALF } from '../../../shared/map.js';
import { mat } from './characters.js';
import { buildThemed } from './world_themed.js';
import { Collector, drawProps } from './props3d.js';

const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

export function signMesh(text, w = 3, h = 0.8, bg = '#ffcf33', fg = '#222', stripes = false) {
  const tex = canvasTex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (stripes) { g.fillStyle = '#222'; for (let x = -H; x < W; x += 46) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 24, H); g.lineTo(x + 24 + H * 0.0, 0); g.lineTo(x + 0, 0); g.fill(); } g.fillStyle = bg; g.fillRect(8, 8, W - 16, H - 16); }
    g.fillStyle = fg; g.font = `700 ${Math.floor(H * 0.5)}px "Fredoka Variable", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 3);
  });
  const grp = new THREE.Group(); const mt = new THREE.MeshBasicMaterial({ map: tex }); const geo = new THREE.PlaneGeometry(w, h);
  const front = new THREE.Mesh(geo, mt); const back = new THREE.Mesh(geo, mt); back.rotation.y = Math.PI; back.position.z = -0.01; front.position.z = 0.01; grp.add(front, back); // readable from both sides
  return grp;
}

export class World {
  constructor(map) {
    this.map = map;
    this.scene = new THREE.Scene();
    this.mode = 'day';
    this.glowMats = [];       // lit windows etc, intensity set by mode
    this.lampLights = [];
    this.lampGlows = [];
    this.clouds = [];
    this.liftIndicators = {};
    this.zoneDecals = [];
    this.tick = 0;
    this.powerCut = false;
    this.rainI = 0; this.windI = 0;
    this.buildLights();
    this.buildSky();
    if (map.theme && map.theme !== 'society') buildThemed(this);                      // Warehouse / School
    else { this.buildGround(); this.buildBlocks(); this.buildProps(); if (map.decor.props?.length) { const C = new Collector(); drawProps(map.decor.props, C); C.build(this.scene); } }
    this.buildRain();
    this.setMode('day');
  }

  canvasTex(...a) { return canvasTex(...a); }
  // ------------------------------------------------------------------ lights & sky
  buildLights() {
    this.hemi = new THREE.HemisphereLight('#ffffff', '#9ad06b', 0.9); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3d6', 1.6); this.sun.position.set(30, 50, 20);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera; c.left = -55; c.right = 55; c.top = 55; c.bottom = -55; c.near = 1; c.far = 160; this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.followShadow = false;
  }
  buildSky() {
    // sun & moon discs, stars, clouds
    this.sunDisc = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 12), new THREE.MeshBasicMaterial({ color: '#fff2a8', fog: false })); this.sunDisc.position.set(90, 90, 40); this.scene.add(this.sunDisc);
    this.moonDisc = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 12), new THREE.MeshBasicMaterial({ color: '#f4f1d0', fog: false })); this.moonDisc.position.set(-80, 85, -50); this.scene.add(this.moonDisc);
    const sp = []; for (let i = 0; i < 380; i++) { const a = rnd() * Math.PI * 2, e = 0.15 + rnd() * 1.2, r = 220; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false })); this.scene.add(this.stars);
    const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(); const n = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(4 + rnd() * 3, 10, 8), cm); s.position.set(k * 5 - n * 2.5, rnd() * 2, rnd() * 3); s.scale.y = 0.6; g.add(s); }
      g.position.set(-150 + rnd() * 300, 55 + rnd() * 25, -150 + rnd() * 300); this.scene.add(g); this.clouds.push(g);
    }
  }

  setMode(mode) {
    this.mode = mode; const night = mode === 'night';
    const sky = night ? '#0c1438' : '#8fd6ff';
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(night ? '#121a46' : '#d6f1ff', night ? 28 : 70, night ? 105 : 170);
    this.hemi.color.set(night ? '#7e8cf0' : '#ffffff'); this.hemi.groundColor.set(night ? '#1c2447' : '#9ad06b'); this.hemi.intensity = night ? 0.62 : 0.95;
    this.sun.color.set(night ? '#a9bcff' : '#fff3d6'); this.sun.intensity = night ? 0.7 : 1.7; this.sun.position.set(night ? -30 : 30, 50, night ? -20 : 20);
    this.sunDisc.visible = !night; this.moonDisc.visible = night; this.stars.visible = night;
    this.clouds.forEach((c) => c.traverse((o) => { if (o.material) o.material.color.set(night ? '#2a3260' : '#ffffff'); }));
    this._lastR = -1; this.applyLights(); if (this.rain) this.applyWeatherLook();
  }
  applyLights() {
    const night = this.mode === 'night' && true;
    const on = night && !this.powerCut;
    this.glowMats.forEach((m) => { m.emissiveIntensity = on ? m.userData.night : (night ? 0.08 : m.userData.day ?? 0); });
    this.lampLights.forEach((l) => { l.intensity = on ? 2.4 : 0; });
    this.lampGlows.forEach((g) => { g.visible = on; });
    this.lampHeads?.forEach((m) => { m.emissiveIntensity = on ? 1.5 : 0.1; });
  }
  setPowerCut(v) { this.powerCut = v; this.applyLights(); }

  // ------------------------------------------------------------------ ground
  buildGround() {
    const grass = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#8cd15e'; g.fillRect(0, 0, W, H); for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() > 0.5 ? '#7cc652' : '#9ae06a'; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); } }, [40, 40]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    // paths & roads
    const road = mat('#6d7480'), paving = mat('#d9cdb8'), line = mat('#ffffff');
    const slab = (x0, x1, z0, z1, m, y = 0.03) => { const s = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.06, z1 - z0), m); s.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); s.receiveShadow = true; this.scene.add(s); return s; };
    slab(-3, 3, -34, HALF, road);                              // main road
    slab(-24, 24, -8.5, -6.5, road); slab(-24, 24, 4.5, 6.5, road);
    slab(-24, -6, -11, -5, paving, 0.04); slab(8, 24, -11, -5, paving, 0.04);
    for (let z = -30; z < HALF; z += 4) slab(-0.08, 0.08, z, z + 2, line, 0.07);
    slab(-12, 12, -9, 5, road, 0.035);                          // courtyard
    slab(-24, -3, 17, 31, mat('#e6a86a'), 0.035);               // playground rubber floor
    slab(20, 40, 6, 31, paving, 0.025);                         // garden path base
    slab(-24, 24, -34, -32, paving, 0.03);
    // parking lot patches under blocks
    this.map.blocks.forEach((b) => { slab(b.x0, b.cx, b.z0, b.z1 + 1.2, mat('#8b909a'), 0.04); for (let k = 0; k < 4; k++) slab(b.x0 + 1.1 + k * 3.4, b.x0 + 1.25 + k * 3.4, b.z0 + 1, b.z1 - 1, line, 0.05); });
    // open lots
    slab(-22, -8, -5.2, 3.5, mat('#8b909a'), 0.04); slab(7, 22, -5.2, 3.5, mat('#8b909a'), 0.04);
    // perimeter wall
    const wallM = mat('#f2dcc0'), capM = mat('#c4553d');
    const wall = (x0, x1, z0, z1) => { const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2.6, z1 - z0), wallM); w.position.set((x0 + x1) / 2, 1.3, (z0 + z1) / 2); w.castShadow = w.receiveShadow = true; this.scene.add(w); const c = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.2, 0.25, z1 - z0 + 0.2), capM); c.position.set((x0 + x1) / 2, 2.7, (z0 + z1) / 2); this.scene.add(c); };
    wall(-HALF - 1, HALF + 1, -HALF - 1, -HALF); wall(-HALF - 1, -HALF, -HALF, HALF); wall(HALF, HALF + 1, -HALF, HALF);
    wall(-HALF, -4, HALF - 1, HALF); wall(4, HALF, HALF - 1, HALF);
    // gate
    const gm = mat('#ff6b4a'); [-4.3, 4.3].forEach((x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 1.2), gm); p.position.set(x, 2.1, 46.8); p.castShadow = true; this.scene.add(p); });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(10, 0.9, 1.2), gm); arch.position.set(0, 4.3, 46.8); this.scene.add(arch);
    const gs = signMesh('☀ SUNSHINE SOCIETY ☀', 8.4, 1.2, '#fff2c2', '#d9480f'); gs.position.set(0, 5.3, 46.2); gs.rotation.y = Math.PI; this.scene.add(gs);
    const gs2 = gs.clone(); gs2.position.z = 47.4; gs2.rotation.y = 0; this.scene.add(gs2);
    // boom barrier
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), mat('#ffffff')); bar.position.set(-2.4, 1.1, 44.5); bar.rotation.z = 0.9; bar.position.x = -3.2; bar.position.y = 1.7; this.scene.add(bar);
  }

  // ------------------------------------------------------------------ apartment blocks
  facade(color, tilesX, tilesY, emissive) {
    return canvasTex(256, 256, (g, W, H) => {
      if (emissive) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
      else { g.fillStyle = color; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, H - 14, W, 14); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, 0, W, 6); }
      const seed = (emissive ? 7 : 3);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const x = 20 + i * 120, y = 24 + j * 120;
        if (emissive) { if (((i * 3 + j * 5 + seed) % 3) !== 0 || true) { g.fillStyle = (i + j) % 2 === 0 ? '#ffd27a' : '#ffe9b0'; g.fillRect(x, y, 84, 78); g.fillStyle = '#000'; g.fillRect(x + 40, y, 4, 78); } }
        else { g.fillStyle = '#fff'; g.fillRect(x - 5, y - 5, 94, 88); g.fillStyle = '#6fb6e8'; g.fillRect(x, y, 84, 78); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 6, y + 6, 22, 66); g.fillStyle = '#fff'; g.fillRect(x + 40, y, 4, 78); g.fillRect(x, y + 36, 84, 4); }
      }
    }, [tilesX, tilesY]);
  }
  buildBlocks() {
    const roofM = mat('#b9b2a5'), trim = mat('#ffffff');
    this.map.blocks.forEach((b) => {
      const g = new THREE.Group();
      const H = ROOF_Y - STILT_Y;
      const faceMats = (tw) => {
        const base = this.facade(b.color, tw, 2, false), em = this.facade(b.color, tw, 2, true);
        const m = new THREE.MeshStandardMaterial({ map: base, emissiveMap: em, emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0, roughness: 0.8 });
        m.userData = { night: 1.15, day: 0 }; this.glowMats.push(m); return m;
      };
      const mats = [faceMats(b.d / 4.5), faceMats(b.d / 4.5), mat(b.color), roofM, faceMats(b.w / 4.5), faceMats(b.w / 4.5)];
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, H, b.d), mats); body.position.set(b.cx, STILT_Y + H / 2, b.cz); body.castShadow = body.receiveShadow = true; g.add(body);
      // floor bands
      [0.33, 0.66].forEach((f) => { const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.18, b.d + 0.3), trim); band.position.set(b.cx, STILT_Y + H * f, b.cz); g.add(band); });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.3, b.d + 0.3), trim); slab.position.set(b.cx, STILT_Y, b.cz); g.add(slab);
      // lobby
      const lobby = new THREE.Mesh(new THREE.BoxGeometry(b.w / 2, STILT_Y, b.d), mat('#f4ead3')); lobby.position.set(b.cx + b.w / 4, STILT_Y / 2, b.cz); lobby.castShadow = true; g.add(lobby);
      // pillars
      this.map.obs.filter((o) => o.tag === 'pillar' && o.x0 >= b.x0 - 1 && o.x1 <= b.x1 + 1 && o.z0 >= b.z0 - 1 && o.z1 <= b.z1 + 1).forEach((o) => { const p = new THREE.Mesh(new THREE.BoxGeometry(o.x1 - o.x0, STILT_Y, o.z1 - o.z0), mat('#e9dfc9')); p.position.set((o.x0 + o.x1) / 2, STILT_Y / 2, (o.z0 + o.z1) / 2); p.castShadow = true; g.add(p); const stripe = new THREE.Mesh(new THREE.BoxGeometry(o.x1 - o.x0 + 0.02, 0.5, o.z1 - o.z0 + 0.02), mat('#ffcf33')); stripe.position.set(p.position.x, 0.3, p.position.z); g.add(stripe); });
      // roof parapet look
      const pm = mat(b.color);
      const par = (x0, x1, z0, z1) => { const p = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.2, z1 - z0), pm); p.position.set((x0 + x1) / 2, ROOF_Y + 0.6, (z0 + z1) / 2); p.castShadow = true; g.add(p); };
      const gz = b.z0 + 3.2, rE = b.ramp.rampSide === 'E'; par(b.x0, b.x1, b.z0, b.z0 + 0.35); par(b.x0, b.x1, b.z1 - 0.35, b.z1); par(b.x0, b.x0 + 0.35, rE ? b.z0 : gz, b.z1); par(b.x1 - 0.35, b.x1, rE ? gz : b.z0, b.z1);
      // water tanks (very Indian rooftop!)
      this.map.decor.tanks.filter((t) => t.x > b.x0 && t.x < b.x1 && t.z > b.z0 && t.z < b.z1).forEach((t) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, 1.9, 18), mat('#1f2430')); tank.position.set(t.x, ROOF_Y + 0.95 + 0.4, t.z); tank.castShadow = true; g.add(tank);
        const st = new THREE.Mesh(new THREE.BoxGeometry(t.r * 1.6, 0.4, t.r * 1.6), mat('#8a8a8a')); st.position.set(t.x, ROOF_Y + 0.2, t.z); g.add(st);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.45, t.r * 0.6, 0.35, 14), mat('#3b4252')); lid.position.set(t.x, ROOF_Y + 2.45, t.z); g.add(lid);
      });
      const sr = b.stairRoom; const room = new THREE.Mesh(new THREE.BoxGeometry(sr.w, 3.2, sr.d), mat('#ffe3b0')); room.position.set(sr.x, ROOF_Y + 1.6, sr.z); room.castShadow = true; g.add(room);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.1), mat('#7a4a2a')); door.position.set(sr.x, ROOF_Y + 1.05, sr.z + sr.d / 2 + 0.05); g.add(door);
      const rb = b.roofBoxes; const crate = new THREE.Mesh(new THREE.BoxGeometry(rb.w, 1.8, rb.d), mat('#c99a5b')); crate.position.set(rb.x, ROOF_Y + 0.9, rb.z); crate.castShadow = true; g.add(crate);
      const warnRoof = signMesh('TERRACE — NO PLAY ⚠', 3.4, 0.7, '#ffd400', '#b00', true); warnRoof.position.set(b.link.roofX, ROOF_Y + 1.6, b.link.roofZ + 1); g.add(warnRoof);
      // balconies
      this.map.decor.balconies.filter((bl) => bl.block === b.id).forEach((bl) => {
        const slabB = new THREE.Mesh(new THREE.BoxGeometry(bl.w, 0.2, bl.d), trim); slabB.position.set(bl.x, bl.y - 0.1, bl.z + bl.d / 2 - 0.2); g.add(slabB);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bl.w, 0.9, 0.08), mat('#4a5568')); rail.position.set(bl.x, bl.y + 0.45, bl.z + bl.d - 0.25); g.add(rail);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.3, 8), mat('#c4553d')); pot.position.set(bl.x - bl.w / 2 + 0.4, bl.y + 0.15, bl.z + bl.d - 0.5); g.add(pot);
        const plant = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat('#3fa34d')); plant.position.set(pot.position.x, bl.y + 0.5, pot.position.z); g.add(plant);
      });
      // AC units
      for (let k = 0; k < 4; k++) { const ac = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.45), mat('#eef0f2')); ac.position.set(b.x0 + 2 + k * 4.4, STILT_Y + 4.5 + (k % 2) * 0.1, b.z1 + 0.22); g.add(ac); }
      // lift door + sign
      const L = b.liftObj; const dm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.1, 0.12), mat('#9aa5b1', { metalness: 0.5, roughness: 0.4 })); dm.position.set(L.x, 1.05, b.z1 + 0.07); g.add(dm);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.3, 0.1), mat('#444')); frame.position.set(L.x, 1.15, b.z1 + 0.03); g.add(frame);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: '#2ecc71', emissive: '#2ecc71', emissiveIntensity: 1.5 })); lamp.position.set(L.x, 2.45, b.z1 + 0.2); g.add(lamp);
      this.liftIndicators[L.id] = lamp;
      const label = signMesh('LIFT', 1.6, 0.45, '#2d3b55', '#fff'); label.position.set(L.x, 2.9, b.z1 + 0.14); g.add(label); L.signMesh = label;
      // block name
      const nm = signMesh(b.name.toUpperCase(), 3.6, 0.9, '#ffffff', '#d9480f'); nm.position.set(b.cx - b.w / 4, STILT_Y + 4.1, b.z1 + 0.12); g.add(nm);
      // staircase to the terrace
      const r = b.ramp; const rampE = r.rampSide === 'E'; const steps = 18; const rw = r.x1 - r.x0;
      const len = ROOF_Y / r.slope; const stepLen = len / steps;
      for (let k = 0; k < steps; k++) {
        const zc = r.z1 - stepLen * (k + 0.5); const h = ROOF_Y * ((k + 1) / steps);
        const st = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, stepLen + 0.02), mat(k % 2 ? '#d7c9ae' : '#cdbd9f')); st.position.set((r.x0 + r.x1) / 2, h - 0.08, zc); st.receiveShadow = true; g.add(st);
        if (k % 3 === 0) { const sup = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.3), mat('#e9dfc9')); sup.position.set(rampE ? r.x1 - 0.2 : r.x0 + 0.2, h / 2, zc); g.add(sup); }
      }
      const rx = rampE ? r.x1 - 0.08 : r.x0 + 0.08;
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, Math.hypot(len, ROOF_Y)), mat('#ff6b4a')); rail2.position.set(rx, ROOF_Y / 2 + 1.05, r.z1 - len / 2); rail2.rotation.x = Math.atan2(ROOF_Y, len); g.add(rail2);
      // landing
      const landing = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.18, r.z1 - len - r.z0 + 0.0 < 0 ? 0.6 : 0.6), mat('#cdbd9f')); landing.position.set((r.x0 + r.x1) / 2, ROOF_Y - 0.09, r.z0 + 0.3); g.add(landing);
      // barrier at the foot of the stairs: restricted sign
      const sg = signMesh('RESTRICTED: TERRACE', 2.6, 0.6, '#ffd400', '#b00', true); sg.position.set((r.x0 + r.x1) / 2, 1.8, r.z1 + 0.3); g.add(sg);
      this.scene.add(g);
    });
  }

  // ------------------------------------------------------------------ props
  buildProps() {
    const D = this.map.decor, add = (o) => { this.scene.add(o); return o; };
    // cars
    D.cars.forEach((c) => {
      const g = new THREE.Group(); const long = 4.2, wid = 1.9;
      const body = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.7, long), mat(c.color, { roughness: 0.4, metalness: 0.2 })); body.position.y = 0.7; g.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.9, 0.62, long * 0.5), mat(c.color, { roughness: 0.4 })); cab.position.set(0, 1.28, -0.2); g.add(cab);
      const win = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.92, 0.45, long * 0.42), mat('#9fd8f5', { roughness: 0.1 })); win.position.set(0, 1.3, -0.2); g.add(win);
      [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]].forEach(([sx, sz]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 14), mat('#1b1b1b')); w.rotation.z = Math.PI / 2; w.position.set(sx * (wid / 2), 0.36, sz); g.add(w); });
      [-0.6, 0.6].forEach((x) => { const hl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff7c2', emissive: '#fff7c2', emissiveIntensity: 0.3 })); hl.position.set(x, 0.8, long / 2); g.add(hl); });
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.position.set(c.x, 0, c.z); g.rotation.y = c.axis === 'x' ? Math.PI / 2 : 0; add(g); c.mesh = g;
    });
    // scooters
    D.scooters.forEach((s) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 1.3), mat(s.color)); b.position.y = 0.55; g.add(b);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.6), mat('#222')); seat.position.set(0, 0.85, -0.2); g.add(seat);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.07), mat('#555')); hb.position.set(0, 1.15, 0.55); g.add(hb);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.6, 0.07), mat('#555')); post.position.set(0, 0.85, 0.55); g.add(post);
      [-0.55, 0.6].forEach((z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12), mat('#111')); w.rotation.z = Math.PI / 2; w.position.set(0, 0.25, z); g.add(w); });
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.position.set(s.x, 0, s.z); add(g);
    });
    // bushes
    const bushCols = ['#3fa34d', '#4cb85a', '#2f8f43'];
    D.bushes.forEach((b, i) => {
      const g = new THREE.Group();
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.75 + rnd() * 0.3, 10, 8), mat(bushCols[(i + k) % 3])); s.position.set((rnd() - 0.5) * 1.3, 0.8 + rnd() * 0.4, (rnd() - 0.5) * 1.3); s.castShadow = true; g.add(s); }
      if (i % 2 === 0) for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(['#ff6bb5', '#ffd23f', '#ff5a5f'][k % 3])); f.position.set((rnd() - 0.5) * 1.8, 0.9 + rnd() * 0.8, (rnd() - 0.5) * 1.8); g.add(f); }
      g.position.set(b.x, 0, b.z); add(g); b.mesh = g;
    });
    // trees
    D.trees.forEach((t, i) => {
      const g = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, t.h * 0.7, 8), mat('#7a5230')); tr.position.y = t.h * 0.35; tr.castShadow = true; g.add(tr);
      const gc = ['#3d9a46', '#4fb35a', '#2f8a3e'];
      for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.9 + rnd() * 0.8, 10, 8), mat(gc[(i + k) % 3])); c.position.set((rnd() - 0.5) * 2.2, t.h * 0.75 + rnd() * 1.4, (rnd() - 0.5) * 2.2); c.castShadow = true; g.add(c); }
      g.position.set(t.x, 0, t.z); add(g);
    });
    // lamps
    this.lampHeads = [];
    D.lamps.forEach((l, i) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5, 8), mat('#333')); pole.position.set(l.x, 2.5, l.z); add(pole);
      const hm = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 0.1 }); this.lampHeads.push(hm);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), hm); head.position.set(l.x, 5.1, l.z); add(head);
      const glowTex = canvasTex(64, 64, (g, W, H) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,140,0.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false })); glow.scale.set(7, 7, 1); glow.position.copy(head.position); add(glow); this.lampGlows.push(glow);
      if (i % 2 === 0 || i === 3) { const pl = new THREE.PointLight('#ffcf7a', 0, 26, 1.6); pl.position.set(l.x, 4.8, l.z); add(pl); this.lampLights.push(pl); }
    });
    // security cabin
    const c = this.map.decor.cabin; const cg = new THREE.Group();
    const cb = new THREE.Mesh(new THREE.BoxGeometry(c.w, 2.8, c.d), mat('#ff8a5c')); cb.position.y = 1.4; cg.add(cb);
    const cr = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.8, 0.25, c.d + 0.8), mat('#c4553d')); cr.position.y = 2.9; cg.add(cr);
    const cw = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#ffd27a', emissiveIntensity: 0 }); cw.userData = { night: 1.2 }; this.glowMats.push(cw);
    const cwin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.1), cw); cwin.position.set(0, 1.7, -c.d / 2 - 0.03); cg.add(cwin);
    const cwin2 = cwin.clone(); cwin2.position.z = c.d / 2 + 0.03; cg.add(cwin2);
    const cs = signMesh('SECURITY', 2.6, 0.6, '#244b8c', '#fff'); cs.position.set(0, 3.5, c.d / 2 + 0.5); cs.rotation.y = 0; cg.add(cs);
    cg.position.set(c.x, 0, c.z); cg.traverse((o) => { if (o.isMesh) o.castShadow = true; }); add(cg);
    // clubhouse
    const ch = D.clubhouse; const cgp = new THREE.Group();
    const wm = mat('#ffd6a5'); const wh = 3.2, wt = 0.35;
    const w = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, wh, z1 - z0), wm); m.position.set((x0 + x1) / 2, wh / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; cgp.add(m); };
    const x0 = ch.cx - ch.w / 2, x1 = ch.cx + ch.w / 2, z0 = ch.cz - ch.d / 2, z1 = ch.cz + ch.d / 2;
    w(x0, x1, z0, z0 + wt); w(x0, x0 + wt, z0, z1); w(x1 - wt, x1, z0, z1); w(x0, ch.cx - 1.1, z1 - wt, z1); w(ch.cx + 1.1, x1, z1 - wt, z1);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(ch.w, 0.08, ch.d), mat('#b5651d')); floor.position.set(ch.cx, 0.05, ch.cz); cgp.add(floor);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(4, 0.03, 2.4), mat('#e63946')); rug.position.set(ch.cx, 0.1, ch.cz + 0.3); cgp.add(rug);
    const cur = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 0.1), mat('#ff6bb5')); cur.position.set(D.curtain.x, 1.5, D.curtain.z - 0.1); cgp.add(cur);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(D.closet.w, 2.6, D.closet.d), mat('#9c6b3c')); cl.position.set(D.closet.x, 1.3, D.closet.z); cgp.add(cl);
    const clubSign = signMesh('CLUB HOUSE', 3.2, 0.7, '#7b2cbf', '#fff'); clubSign.position.set(ch.cx, 3.7, z1 + 0.2); cgp.add(clubSign);
    const lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe9b0', emissiveIntensity: 0 }); lamp.userData = { night: 1.5 }; this.glowMats.push(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lamp); bulb.position.set(ch.cx, 2.9, ch.cz); cgp.add(bulb);
    add(cgp);
    // playground
    D.playground.forEach((p) => {
      const g = new THREE.Group();
      if (p.type === 'slide') {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 3.4), mat('#ffd23f')); ramp.position.set(0, 1.0, 0.8); ramp.rotation.x = 0.55; g.add(ramp);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 1.5), mat('#ff5a5f')); tower.position.set(0, 1.1, -1.5); g.add(tower);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.8, 4), mat('#3a86ff')); roof.position.set(0, 2.5, -1.5); roof.rotation.y = Math.PI / 4; g.add(roof);
      } else if (p.type === 'swing') {
        [-2, 2].forEach((x) => { const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), mat('#3a86ff')); l1.position.set(x, 1.7, 0); l1.rotation.z = x > 0 ? 0.12 : -0.12; g.add(l1); });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), mat('#3a86ff')); beam.position.set(0, 3.3, 0); g.add(beam);
        [-0.8, 0.8].forEach((x) => { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.3), mat('#ff5a5f')); seat.position.set(x, 1.0, 0.0); g.add(seat); [-0.25, 0.25].forEach((dx) => { const ch2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.3, 0.03), mat('#888')); ch2.position.set(x + dx, 2.15, 0); g.add(ch2); }); });
        this.swing = g;
      } else if (p.type === 'seesaw') {
        const pl = new THREE.Mesh(new THREE.BoxGeometry(4, 0.14, 0.4), mat('#2ec4b6')); pl.position.y = 0.8; pl.rotation.z = 0.15; g.add(pl);
        const fu = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 4), mat('#8338ec')); fu.position.y = 0.4; g.add(fu);
      } else {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.14, 16), mat('#ff9f1c')); d.position.y = 0.3; g.add(d);
        for (let k = 0; k < 4; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), mat('#d62828')); bar.position.set(Math.cos(k * Math.PI / 2) * 0.8, 0.8, Math.sin(k * Math.PI / 2) * 0.8); g.add(bar); }
        this.merry = d;
      }
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.position.set(p.x, 0, p.z); add(g);
    });
    const pgSign = signMesh('KIDS PLAY AREA', 3.6, 0.8, '#06d6a0', '#fff'); pgSign.position.set(-26, 2.4, 31.3); add(pgSign);
    // garden benches, flowers
    D.bench.forEach((b) => { const s = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.7), mat('#8b5a2b')); s.position.set(b.x, 0.55, b.z); add(s); [-0.9, 0.9].forEach((dx) => { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.6), mat('#444')); lg.position.set(b.x + dx, 0.28, b.z); add(lg); }); });
    D.flowers.forEach((f) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), mat('#2f8f43')); st.position.set(f.x, 0.2, f.z); add(st); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 6), mat(['#ff6bb5', '#ffd23f', '#ff5a5f', '#b392ff'][f.c % 4])); fl.position.set(f.x, 0.48, f.z); add(fl); });
    // garden wall & cabin wall visuals
    const gw = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.6), mat('#e8b4a0')); gw.position.set(40, 0.8, 5.5); gw.castShadow = true; add(gw);
    const sgn = signMesh('GARDEN 🌼', 2.4, 0.6, '#52b788', '#fff'); sgn.position.set(30, 2.0, 5.8); add(sgn);
    // restricted-zone floor hazards (ground-level, high/very high risk)
    this.map.zones.filter((z) => z.y0 < 0 && (z.risk === 'high' || z.risk === 'veryhigh')).forEach((z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x1 - z.x0, z.z1 - z.z0), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(255,212,0,0.40)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(30,30,30,0.35)'; for (let x = -H; x < W; x += 32) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 14, H); g.lineTo(x + 14 + H, 0); g.lineTo(x + H, 0); g.fill(); } }, [Math.max(1, (z.x1 - z.x0) / 4), Math.max(1, (z.z1 - z.z0) / 4)]), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set((z.x0 + z.x1) / 2, 0.09, (z.z0 + z.z1) / 2); this.scene.add(m);
      const sg = signMesh(z.warn.split('—')[0].trim() + ' ⚠', 3.2, 0.7, '#ffd400', '#b00', true); sg.position.set((z.x0 + z.x1) / 2, 2.2, z.z1 + 0.1); this.scene.add(sg);
    });
    // lift barriers & cones
    this.map.blocks.forEach((b) => {
      const L = b.liftObj;
      if (L.status !== 'ok') {
        const tape = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.08), mat('#ffd400')); tape.position.set(L.x, 1.0, b.z1 + 1.3); this.scene.add(tape);
        const tape2 = tape.clone(); tape2.position.y = 0.7; this.scene.add(tape2);
        [-1.6, 1.6].forEach((dx) => { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 10), mat('#ff6b00')); cone.position.set(L.x + dx, 0.4, b.z1 + 1.3); cone.castShadow = true; this.scene.add(cone); });
      }
      this.updateLiftVisual(L);
    });
    // maintenance worker's toolbox + wet floor sign
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.4), mat('#d62828')); tb.position.set(0, 0.2, -33.4); this.scene.add(tb);
  }

  updateLiftVisual(L) {
    const lamp = this.liftIndicators[L.id]; if (!lamp) return;
    const c = L.status === 'ok' ? '#2ecc71' : L.status === 'stopped' ? '#f1c40f' : '#e74c3c';
    lamp.material.color.set(c); lamp.material.emissive.set(c);
    const txt = { ok: 'LIFT ✔', stopped: 'LIFT STOPPED', out: 'OUT OF SERVICE', maint: 'UNDER MAINTENANCE' }[L.status];
    if (L.signMesh) { const parent = L.signMesh.parent; const pos = L.signMesh.position.clone(); parent.remove(L.signMesh); L.signMesh = signMesh(txt, 2.6, 0.5, L.status === 'ok' ? '#2d6a4f' : '#c1121f', '#fff'); L.signMesh.position.copy(pos); parent.add(L.signMesh); }
  }

  // ------------------------------------------------------------------ weather (rain, wind, puddles, power cuts) — all fade in GRADUALLY
  buildRain() {
    const n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 70; p[i * 3 + 1] = Math.random() * 30; p[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.rain = new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfe8ff', size: 0.14, transparent: true, opacity: 0.75 })); this.rain.visible = false; this.rain.frustumCulled = false; this.scene.add(this.rain);
    // drifting leaves for the wind
    const ln = 70, lp = new Float32Array(ln * 3); for (let i = 0; i < ln; i++) { lp[i * 3] = (Math.random() - 0.5) * 60; lp[i * 3 + 1] = 0.5 + Math.random() * 5; lp[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    this.leaves = new THREE.Points(lg, new THREE.PointsMaterial({ color: '#8bc34a', size: 0.32, transparent: true, opacity: 0.9 })); this.leaves.visible = false; this.leaves.frustumCulled = false; this.scene.add(this.leaves);
    // puddles: flat shiny discs on open ground that fade in as the ground gets wet
    this.puddles = []; const M = this.map; let seed = 99; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const pm = new THREE.MeshStandardMaterial({ color: '#7fa3c7', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0, depthWrite: false });
    const geo = new THREE.CircleGeometry(1, 20); geo.rotateX(-Math.PI / 2);
    for (let tries = 0; tries < 400 && this.puddles.length < 28; tries++) {
      const x = (r() - 0.5) * 84, z = (r() - 0.5) * 84, rad = 0.8 + r() * 1.1; if ((M.rooms || []).some((q) => x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1)) continue;
      if (M.obs.some((o) => o.y0 < 1.5 && x > o.x0 - rad - 0.4 && x < o.x1 + rad + 0.4 && z > o.z0 - rad - 0.4 && z < o.z1 + rad + 0.4)) continue;
      if (M.blocks.some((b) => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 4)) continue;
      const m = new THREE.Mesh(geo, pm); m.scale.set(rad, 1, rad * (0.7 + r() * 0.4)); m.position.set(x, 0.09, z); m.renderOrder = 2; this.scene.add(m); this.puddles.push({ x, z, r: rad });
    }
    this.puddleMat = pm;
  }
  // w = the shared Weather object (rain / wind / wet / power). Called every frame, it only reads values.
  setWeather(wx) {
    const r = wx.rain, wnd = wx.wind; this.rainI = r; this.windI = wnd;
    this.rain.visible = r > 0.02; this.rain.material.opacity = 0.75 * Math.min(1, r * 1.3); this.rain.geometry.setDrawRange(0, Math.floor(1400 * Math.min(1, r)));
    this.leaves.visible = wnd > 0.05; this.leaves.material.opacity = Math.min(0.9, wnd);
    this.puddleMat.opacity = 0.6 * Math.max(0, wx.wet - 0.1) / 0.9;
    if (Math.abs(r - (this._lastR ?? -1)) > 0.02 || Math.abs(wnd - (this._lastW ?? -1)) > 0.05) { this._lastR = r; this._lastW = wnd; this.applyWeatherLook(); }
    if (this.powerCut === wx.power) this.setPowerCut(!wx.power);
  }
  applyWeatherLook() {
    const night = this.mode === 'night', r = this.rainI || 0;
    const f = this.scene.fog; f.near = (night ? 28 : 70) * (1 - 0.45 * r); f.far = (night ? 105 : 170) * (1 - 0.35 * r);
    this.sun.intensity = (night ? 0.7 : 1.7) * (1 - 0.45 * r); this.hemi.intensity = (night ? 0.62 : 0.95) * (1 - 0.15 * r);
    const grey = new THREE.Color(night ? '#0c1438' : '#8fd6ff').lerp(new THREE.Color(night ? '#10162e' : '#98a6b3'), r); this.scene.background = grey; f.color.set(new THREE.Color(night ? '#121a46' : '#d6f1ff').lerp(new THREE.Color(night ? '#161b34' : '#aeb9c4'), r));
  }

  update(dt, camPos) {
    this.tick += dt;
    this.clouds.forEach((c, i) => { c.position.x += dt * (0.8 + (i % 3) * 0.3) * (1 + 2.5 * (this.windI || 0)); if (c.position.x > 170) c.position.x = -170; });
    if (this.merry) this.merry.rotation.y += dt * 0.6;
    if (this.swing) this.swing.rotation.x = Math.sin(this.tick * 1.6) * 0.04;
    if (this.rain.visible && camPos) {
      this.rain.position.set(camPos.x, 0, camPos.z); const a = this.rain.geometry.attributes.position, sx = (this.windI || 0) * 7;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 26; let x = a.getX(i) + dt * sx; if (x > 35) x -= 70; if (y < 0) y = 30; a.setY(i, y); a.setX(i, x); }
      a.needsUpdate = true;
    }
    if (this.leaves.visible && camPos) {
      this.leaves.position.set(camPos.x, 0, camPos.z); const a = this.leaves.geometry.attributes.position, sp = 4 + 10 * (this.windI || 0);
      for (let i = 0; i < a.count; i++) { let x = a.getX(i) + dt * sp; if (x > 30) x -= 60; a.setX(i, x); a.setY(i, 0.6 + ((a.getY(i) - 0.6 + dt * (0.4 + Math.sin(this.tick * 2 + i))) % 5.5 + 5.5) % 5.5); a.setZ(i, a.getZ(i) + Math.sin(this.tick + i) * dt * 1.2); }
      a.needsUpdate = true;
    }
  }
}
