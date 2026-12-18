// Cute low-poly characters: boys look like boys, girls look like girls, grown-ups look like grown-ups.
import * as THREE from 'three';

export const SKINS = ['#ffdbb8', '#f1b98a', '#d89868', '#a8683f', '#7a4a2a'];
export const HAIRS = ['#1d1410', '#3b2414', '#6b3a1a', '#c9812a', '#e8c14a', '#b8325a'];
export const OUTFITS = ['#ff5a5f', '#ff9f1c', '#ffd23f', '#2ec4b6', '#3a86ff', '#8338ec', '#ff6bb5', '#52b788'];

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }));
  return matCache.get(key);
}
const geo = {
  sph: new THREE.SphereGeometry(1, 20, 14),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 16),
};
function M(g, color, sx = 1, sy = 1, sz = 1, opts) {
  const m = new THREE.Mesh(geo[g], typeof color === 'string' ? mat(color, opts) : color);
  m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}

/**
 * Build a person. spec: {kid, gender, skin, hair, top, bottom, style, hairStyle, hat, moustache, scale, dress, stick, whistle, helmet, saree}
 */
export function buildPerson(spec) {
  const root = new THREE.Group();
  const s = spec.scale ?? 1;
  const body = new THREE.Group(); root.add(body);
  const kid = spec.kid !== false;
  const legH = kid ? 0.42 : 0.55, torsoH = kid ? 0.5 : 0.62, headR = kid ? 0.31 : 0.24;
  const hipY = legH;

  // legs
  const legs = [];
  const bottomColor = spec.bottom || '#33415c';
  const skirted = spec.style === 'frock' || spec.saree;
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.12, hipY, 0); body.add(piv);
    const legColor = (spec.style === 'tee' || spec.style === 'frock') && kid ? spec.skin : bottomColor;
    const showSkin = spec.style === 'frock' || (spec.style === 'tee' && kid);
    const leg = M('cyl', showSkin ? spec.skin : bottomColor, 0.075, legH / 2, 0.075); leg.position.y = -legH / 2 + 0.0; piv.add(leg);
    if (spec.style === 'tee' && kid) { const sh = M('cyl', bottomColor, 0.1, 0.13, 0.1); sh.position.y = -0.1; piv.add(sh); }
    const shoe = M('sph', spec.shoe || '#ffffff', 0.1, 0.06, 0.14); shoe.position.set(0, -legH + 0.02, 0.04); piv.add(shoe);
    legs.push(piv);
  }
  // torso
  const torso = new THREE.Group(); torso.position.y = hipY; body.add(torso);
  const tb = M('cyl', spec.top || '#ff5a5f', kid ? 0.2 : 0.23, torsoH / 2, kid ? 0.15 : 0.17); tb.position.y = torsoH / 2; torso.add(tb);
  if (spec.style === 'frock' || spec.saree) {
    const sk = M('cone', spec.saree ? spec.bottom || spec.top : spec.top, spec.saree ? 0.34 : 0.36, spec.saree ? 0.92 : 0.5, spec.saree ? 0.28 : 0.36);
    sk.position.y = spec.saree ? 0.0 : 0.0; sk.position.y = spec.saree ? -0.12 : 0.02; torso.add(sk);
    if (spec.saree) { const pallu = M('box', spec.bottom || spec.top, 0.3, 0.55, 0.05); pallu.position.set(-0.06, torsoH * 0.55, 0.18); pallu.rotation.z = 0.5; torso.add(pallu); }
  }
  if (spec.style === 'kurta') {
    const ku = M('cyl', spec.top, 0.23, 0.3, 0.17); ku.position.y = 0.0; torso.add(ku);
  }
  if (spec.style === 'kurti') { const ku = M('cyl', spec.top, 0.22, 0.25, 0.16); ku.position.y = 0.05; torso.add(ku); const dup = M('box', spec.bottom || '#ffffff', 0.46, 0.06, 0.2); dup.position.y = torsoH * 0.78; torso.add(dup); }
  if (spec.vest) { const v = M('cyl', spec.vest, 0.215, torsoH / 2 + 0.01, 0.16); v.position.y = torsoH / 2; torso.add(v); }
  if (spec.belt) { const bl = M('cyl', '#222', 0.215, 0.04, 0.16); bl.position.y = 0.04; torso.add(bl); }

  // arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * (kid ? 0.25 : 0.3), torsoH * 0.9, 0); torso.add(piv);
    const sleeve = M('cyl', spec.sleeve || spec.top || '#ff5a5f', 0.065, 0.11, 0.065); sleeve.position.y = -0.1; piv.add(sleeve);
    const arm = M('cyl', spec.skin, 0.055, 0.14, 0.055); arm.position.y = -0.28; piv.add(arm);
    const hand = M('sph', spec.skin, 0.075, 0.075, 0.075); hand.position.y = -0.42; piv.add(hand);
    arms.push(piv);
  }
  // head
  const head = new THREE.Group(); head.position.y = torsoH + headR * 0.82; torso.add(head);
  const skull = M('sph', spec.skin, headR, headR * 1.05, headR); head.add(skull);
  const eyeY = 0.02 * headR, ez = headR * 0.9;
  for (const sx of [-1, 1]) {
    const e = M('sph', '#1a1a1a', headR * 0.11, headR * 0.15, headR * 0.08); e.position.set(sx * headR * 0.36, eyeY, ez); head.add(e);
    const hl = M('sph', '#ffffff', headR * 0.04, headR * 0.04, headR * 0.03); hl.position.set(sx * headR * 0.36 + headR * 0.03, eyeY + headR * 0.05, ez + headR * 0.07); head.add(hl);
    const ch = M('sph', '#ff8fa3', headR * 0.13, headR * 0.08, headR * 0.05); ch.position.set(sx * headR * 0.58, eyeY - headR * 0.22, ez - headR * 0.12); head.add(ch);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.2, headR * 0.035, 6, 14, Math.PI), mat('#9b2c2c'));
  smile.position.set(0, -headR * 0.28, ez - headR * 0.04); smile.rotation.z = Math.PI; head.add(smile);
  const nose = M('sph', spec.skin, headR * 0.07, headR * 0.07, headR * 0.07); nose.position.set(0, -headR * 0.08, ez + headR * 0.07); head.add(nose);
  if (spec.moustache) { const mo = M('box', '#1a1410', headR * 0.6, headR * 0.1, headR * 0.1); mo.position.set(0, -headR * 0.16, ez + headR * 0.04); head.add(mo); }

  // hair — different for boys and girls
  const hc = spec.hair || '#1d1410', hs = spec.hairStyle;
  if (!spec.bald) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.08, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(hc)); cap.castShadow = true; cap.position.y = headR * 0.1; cap.rotation.x = -0.28; head.add(cap);
    const back = M('sph', hc, headR * 1.04, headR * (kid ? 0.95 : 0.8), headR * 0.95); back.position.set(0, headR * 0.02, -headR * 0.18); head.add(back);
    const fringe = M('box', hc, headR * 1.5, headR * 0.25, headR * 0.3); fringe.position.set(0, headR * 0.62, headR * 0.78); fringe.rotation.x = 0.3; head.add(fringe);
    if (hs === 'spiky') for (let i = 0; i < 5; i++) { const sp = M('cone', hc, headR * 0.22, headR * 0.55, headR * 0.22); sp.position.set((i - 2) * headR * 0.38, headR * 1.05, 0.02); sp.rotation.z = (i - 2) * -0.22; head.add(sp); }
    if (hs === 'ponytail') { const bun = M('sph', hc, headR * 0.3, headR * 0.3, headR * 0.3); bun.position.set(0, headR * 0.55, -headR * 0.95); head.add(bun); for (let i = 0; i < 4; i++) { const t = M('sph', hc, headR * (0.24 - i * 0.02), headR * 0.3, headR * (0.24 - i * 0.02)); t.position.set(0, headR * (0.35 - i * 0.42), -headR * (1.1 + i * 0.05)); head.add(t); } }
    if (hs === 'pigtails') for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const t = M('sph', hc, headR * (0.3 - i * 0.05), headR * 0.32, headR * (0.3 - i * 0.05)); t.position.set(sx * headR * (1.05 + i * 0.08), headR * (0.15 - i * 0.42), -headR * 0.15); head.add(t); }
    if (hs === 'longgirl') { const lh = M('box', hc, headR * 1.75, headR * 2.0, headR * 0.45); lh.position.set(0, -headR * 0.55, -headR * 0.75); head.add(lh); }
    if (spec.bow) { for (const sx of [-1, 1]) { const w = M('cone', spec.bow, headR * 0.25, headR * 0.35, headR * 0.12); w.rotation.z = sx * Math.PI / 2; w.position.set(sx * headR * 0.28, headR * 0.98, headR * 0.1); head.add(w); } const kn = M('sph', spec.bow, headR * 0.12, headR * 0.12, headR * 0.12); kn.position.set(0, headR * 0.98, headR * 0.1); head.add(kn); }
  }
  if (spec.hat === 'cap') { const c = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(spec.hatColor || '#2f5fd0')); c.position.y = headR * 0.18; c.castShadow = true; head.add(c); const br = M('box', spec.hatColor || '#2f5fd0', headR * 1.0, headR * 0.1, headR * 0.7); br.position.set(0, headR * 0.28, headR * 1.05); head.add(br); }
  if (spec.hat === 'guard') { const c = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#2c3a55')); c.position.y = headR * 0.22; head.add(c); const br = M('box', '#1c2438', headR * 1.3, headR * 0.1, headR * 0.8); br.position.set(0, headR * 0.3, headR * 1.0); head.add(br); const bd = M('box', '#f2c94c', headR * 0.3, headR * 0.2, headR * 0.1); bd.position.set(0, headR * 0.7, headR * 1.1); head.add(bd); }
  if (spec.hat === 'helmet') { const c = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), mat('#ffd400')); c.position.y = headR * 0.2; head.add(c); const br = M('box', '#e6b800', headR * 1.5, headR * 0.08, headR * 0.5); br.position.set(0, headR * 0.28, headR * 0.7); head.add(br); }
  if (spec.bindi) { const bd = M('sph', '#d11a2a', headR * 0.06, headR * 0.06, headR * 0.03); bd.position.set(0, headR * 0.3, ez + headR * 0.02); head.add(bd); }
  if (spec.specs) { for (const sx of [-1, 1]) { const g = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.2, headR * 0.03, 6, 14), mat('#222')); g.position.set(sx * headR * 0.36, eyeY, ez + headR * 0.04); head.add(g); } }

  // accessories
  const props = {};
  if (spec.stick) { const st = M('cyl', '#7a5230', 0.03, 0.5, 0.03); st.position.set(0, -0.35, 0.05); st.rotation.x = 0.4; arms[1].add(st); props.stick = st; }
  if (spec.whistle) { const wh = M('sph', '#c0c0c0', 0.04, 0.04, 0.04); wh.position.set(0, torsoH * 0.7, 0.18); torso.add(wh); }
  if (spec.can) { const cn = M('cyl', '#3a86ff', 0.09, 0.1, 0.09); cn.position.set(0, -0.45, 0.1); arms[1].add(cn); }
  if (spec.wrench) { const wr = M('box', '#9aa5b1', 0.04, 0.3, 0.04); wr.position.set(0, -0.5, 0.1); arms[1].add(wr); }

  root.scale.setScalar(s);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  const baseHeadY = head.position.y;
  const api = { root, body, legs, arms, torso, head, phase: Math.random() * 6, hipY, height: (hipY + torsoH + headR * 2) * s, spec, s, baseHeadY, props };
  return api;
}

export function kidFromProfile(p) {
  const girl = p.gender === 'girl';
  return buildPerson({
    kid: true, gender: p.gender, skin: SKINS[p.skin % SKINS.length], hair: HAIRS[p.hair % HAIRS.length], top: OUTFITS[p.outfit % OUTFITS.length],
    bottom: p.outfit2 != null ? OUTFITS[p.outfit2 % OUTFITS.length] : (girl ? '#ffffff' : '#2b3a67'),
    style: girl ? (p.style === 1 ? 'kurti' : 'frock') : (p.style === 1 ? 'kurta' : 'tee'),
    hairStyle: girl ? (p.hairStyle === 1 ? 'pigtails' : p.hairStyle === 2 ? 'longgirl' : 'ponytail') : (p.hairStyle === 1 ? 'spiky' : 'short'),
    bow: girl ? '#ff3d81' : null, hat: !girl && p.hat ? 'cap' : null, hatColor: OUTFITS[(p.outfit + 4) % OUTFITS.length],
    bindi: false, scale: 1,
  });
}

export function npcFromKind(kind) {
  switch (kind) {
    case 'raju': return buildPerson({ kid: false, skin: '#c98d5e', top: '#6e7f99', bottom: '#2c3a55', style: 'tee', hat: 'guard', moustache: true, stick: true, whistle: true, belt: true, scale: 1.18, shoe: '#222' });
    case 'shyam': return buildPerson({ kid: false, skin: '#b87a4b', top: '#7d9b6a', bottom: '#3d4f33', style: 'tee', hat: 'guard', moustache: true, whistle: true, belt: true, scale: 1.15, shoe: '#222' });
    case 'mohan': return buildPerson({ kid: false, skin: '#a86f42', top: '#ff8c1a', bottom: '#ff8c1a', style: 'tee', hat: 'helmet', wrench: true, scale: 1.16, shoe: '#4a3a2a' });
    case 'gupta': return buildPerson({ kid: false, skin: '#c28a5c', top: '#e8e2d0', bottom: '#4a4a55', style: 'tee', moustache: true, hair: '#444', specs: true, scale: 1.2, shoe: '#222' });
    case 'das': return buildPerson({ kid: false, gender: 'girl', skin: '#d19a6c', top: '#d4457f', bottom: '#d4457f', saree: true, hairStyle: 'ponytail', hair: '#222', bindi: true, can: true, scale: 1.15 });
    case 'sharma': return buildPerson({ kid: false, gender: 'girl', skin: '#d6a074', top: '#e0683a', bottom: '#e0683a', saree: true, hairStyle: 'ponytail', hair: '#1c1410', bindi: true, scale: 1.15 });
    case 'iyer': return buildPerson({ kid: false, gender: 'girl', skin: '#b9814f', top: '#2f8f83', bottom: '#2f8f83', saree: true, hairStyle: 'ponytail', hair: '#1c1410', bindi: true, specs: true, scale: 1.15 });
    case 'bahadur': return buildPerson({ kid: false, skin: '#c28a5c', top: '#6e7f99', bottom: '#2c3a55', style: 'tee', hat: 'guard', moustache: true, stick: true, whistle: true, belt: true, scale: 1.18, shoe: '#222' });
    case 'kishan': return buildPerson({ kid: false, skin: '#b07548', top: '#f2c200', bottom: '#3a4a6a', style: 'tee', hat: 'helmet', scale: 1.16, shoe: '#3a2a1a' });
    case 'mehta': return buildPerson({ kid: false, skin: '#c9966a', top: '#f1f1f1', bottom: '#3a3a4a', style: 'tee', hair: '#333', specs: true, moustache: true, scale: 1.18, shoe: '#222' });
    case 'ramu': return buildPerson({ kid: false, skin: '#a86f42', top: '#d9c7a0', bottom: '#8a7a55', style: 'tee', hat: 'guard', moustache: true, scale: 1.14, shoe: '#3a2a1a' });
    case 'deshpande': return buildPerson({ kid: false, gender: 'girl', skin: '#d6a074', top: '#2f8f83', bottom: '#2f8f83', saree: true, hairStyle: 'ponytail', hair: '#1c1410', bindi: true, specs: true, scale: 1.15 });
    case 'verma': return buildPerson({ kid: false, skin: '#c9966a', top: '#ffffff', bottom: '#2a3a5c', style: 'tee', hair: '#555', specs: true, moustache: true, scale: 1.22, shoe: '#111' });
    default: return buildPerson({ kid: false, skin: '#caa078', top: '#888', scale: 1.15 });
  }
}

// --- animation -------------------------------------------------------------------------
export function animate(a, dt, { speed = 0, pose = 'stand', t = 0, sneak = false } = {}) {
  const k = Math.min(1, dt * 12);
  const lerp = (o, key, v) => { o[key] += (v - o[key]) * k; };
  const walkAmp = Math.min(1, speed / 5);
  a.phase += dt * (3 + speed * 1.7);
  const sw = Math.sin(a.phase) * 0.9 * walkAmp;
  let bodyY = Math.abs(Math.sin(a.phase)) * 0.07 * walkAmp;
  let bodyRotX = 0, bodyScaleY = 1, bodyOffY = 0, armL = -sw, armR = sw, armZL = 0, armZR = 0, headTilt = 0;
  if (pose === 'crouch') { bodyScaleY = 0.62; bodyOffY = 0; armL = armR = 0.3; }
  else if (pose === 'lie') { bodyRotX = -Math.PI / 2; bodyOffY = 0.22; armL = armR = 0; }
  else if (pose === 'tiptoe' || sneak) { bodyScaleY = 0.92; armL = -sw * 0.4; armR = sw * 0.4; bodyY *= 0.3; }
  else if (pose === 'wave') { armR = -2.6 + Math.sin(t * 8) * 0.4; armZR = 0.2; }
  else if (pose === 'scold') { armR = -1.6 + Math.sin(t * 14) * 0.3; armL = 0.2; headTilt = Math.sin(t * 6) * 0.15; }
  else if (pose === 'cheer') { armL = armR = -2.8 + Math.sin(t * 10) * 0.3; bodyY = Math.abs(Math.sin(t * 8)) * 0.18; }
  else if (pose === 'search') { headTilt = Math.sin(t * 3) * 0.5; armL = -0.6; armR = -0.6; }
  else if (pose === 'count') { armL = armR = -2.2; bodyRotX = 0.15; }
  else if (pose === 'water') { armR = -0.9; }
  else if (pose === 'phone') { armR = -1.8; }
  lerp(a.body.position, 'y', bodyY + bodyOffY);
  lerp(a.body.rotation, 'x', bodyRotX);
  lerp(a.body.scale, 'y', bodyScaleY);
  lerp(a.legs[0].rotation, 'x', pose === 'crouch' || pose === 'lie' ? -0.9 : sw * (sneak ? 0.5 : 1));
  lerp(a.legs[1].rotation, 'x', pose === 'crouch' || pose === 'lie' ? 0.9 : -sw * (sneak ? 0.5 : 1));
  lerp(a.arms[0].rotation, 'x', armL); lerp(a.arms[1].rotation, 'x', armR);
  lerp(a.arms[0].rotation, 'z', armZL); lerp(a.arms[1].rotation, 'z', armZR);
  lerp(a.head.rotation, 'y', headTilt);
}

// --- floating name tags / rings --------------------------------------------------------
export function makeLabel(text, color = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 34px "Fredoka Variable", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(30,20,60,0.85)'; g.strokeText(text, 128, 34); g.fillStyle = color; g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(2.0, 0.5, 1); sp.renderOrder = 10; return sp;
}
export function makeRing(color) {
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  r.rotation.x = Math.PI / 2; r.position.y = 0.05; return r;
}

// A spinning, bobbing orange arrow that floats over the Finder's head, so everybody can tell who is "it" from far away.
export function makeFinderMark() {
  const g = new THREE.Group();
  const mat = (c) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.96, depthTest: false }); return m; };
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4), mat('#ff8a1f')); cone.rotation.x = Math.PI; cone.renderOrder = 8; g.add(cone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 16), mat('#ffe066')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.45; ring.renderOrder = 8; g.add(ring);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat('#fff3b0')); ball.position.y = 0.45; ball.renderOrder = 8; g.add(ball);
  const tag = makeLabel('🔎 FINDER', '#ffd23f'); tag.scale.set(2.6, 0.65, 1); tag.position.y = 1.0; g.add(tag);
  g.scale.setScalar(1.25); return g;
}
