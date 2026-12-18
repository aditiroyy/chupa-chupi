// Short in-engine intro movie. At night the kids SNEAK out of their homes; by day they run out to play.
import * as THREE from 'three';
import { kidFromProfile, animate } from './characters.js';
import { audio } from './audio.js';

const CAPTIONS = {
  night: [[0, '🌙 It is late at night…'], [2.6, 'Mummy and Papa are fast asleep 😴'], [5.2, 'Shhh! Tiptoe… 🤫'], [8.6, 'The whole society is quiet…'], [12.2, "Let's play CHUPA CHUPI! 🎉"]],
  day: [[0, '☀️ School is over!'], [2.4, 'Everyone runs out to play! 🏃'], [5.6, 'The playground is calling…'], [8.2, "Chalo, let's play CHUPA CHUPI! 🎉"]],
};

export function playIntro(game, { time, profile }, done) {
  const g = game, night = time === 'night';
  if (g.map.id !== 'society') { g.clearPreview(); g.clearEntities(); g.npcs.reset(); g.setTime(time); done(); return; }   // the sneak-out movie is a Society story
  g.clearPreview(); g.clearEntities(); g.npcs.reset(); g.setTime(time); g.mode = 'cutscene';
  const cut = document.getElementById('cut'), cap = document.getElementById('cut-caption'), skip = document.getElementById('cut-skip');
  cut.classList.remove('hidden'); g.hud.showGame(false);
  const A = g.map.blocks[0]; const door = { x: A.liftObj.x + 2.3, z: A.z1 + 1.4 };
  const profiles = [profile, g.randomProfile('girl'), g.randomProfile('boy'), g.randomProfile()];
  const actors = profiles.map((p, i) => {
    const a = kidFromProfile(p); a.root.visible = false; g.scene.add(a.root);
    const path = g.physics.findPath(door.x + (i % 2) * 0.8, door.z, -26 + i * 1.6, 17.5); path.unshift([door.x + (i % 2) * 0.8, door.z]);
    return { a, path, pi: 1, start: 0.8 + i * 1.1, pos: new THREE.Vector3(path[0][0], 0, path[0][1]), yaw: Math.PI, state: 'wait', freeze: 0 };
  });
  const dogAt = night ? 8.0 : -1; let dogDone = false, doorDone = false, t = 0, ended = false, ci = -1;
  const caps = CAPTIONS[time]; const speed = night ? 2.7 : 4.2;
  audio.setMusic(night ? 'night' : 'day');
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();

  const end = () => {
    if (ended) return; ended = true; actors.forEach((x) => g.scene.remove(x.a.root)); cut.classList.add('hidden'); skip.onclick = null; g.cutscene = null; done();
  };
  skip.onclick = end;
  g.cutscene = {
    skip: end,
    update(dt) {
      t += dt;
      // captions
      for (let i = caps.length - 1; i >= 0; i--) if (t >= caps[i][0]) { if (ci !== i) { ci = i; cap.textContent = caps[i][1]; cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = ''; if (night && i === 2) audio.sfx('cricket'); } break; }
      if (!doorDone && t > 0.5) { doorDone = true; audio.sfx('door', { x: door.x, y: 1, z: door.z }); }
      if (night && Math.floor(t * 1.5) !== Math.floor((t - dt) * 1.5)) audio.sfx('cricket', { x: -10 + Math.random() * 20, y: 1, z: 10 });
      if (!dogDone && dogAt > 0 && t > dogAt) { dogDone = true; audio.sfx('dog', { x: 20, y: 1, z: 10 }); actors.forEach((x) => { x.freeze = 1.4; }); cap.textContent = 'Woof! 🐕 Shhh, freeze!'; ci = 99; }
      // actors
      let cx = 0, cz = 0, n = 0;
      for (const x of actors) {
        if (t < x.start) continue; x.a.root.visible = true;
        let moving = false;
        if (x.freeze > 0) x.freeze -= dt;
        else if (x.pi < x.path.length) {
          const p = x.path[x.pi]; const dx = p[0] - x.pos.x, dz = p[1] - x.pos.z, d = Math.hypot(dx, dz);
          if (d < 0.5) x.pi++; else { x.pos.x += (dx / d) * speed * dt; x.pos.z += (dz / d) * speed * dt; let da = Math.atan2(dx, dz) - x.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); x.yaw += da * Math.min(1, dt * 8); moving = true; }
        }
        x.pos.y = g.physics.groundY(x.pos.x, x.pos.z, 0);
        x.a.root.position.copy(x.pos); x.a.root.rotation.y = x.yaw;
        const arrived = x.pi >= x.path.length;
        animate(x.a, dt, { speed: moving ? speed : 0, pose: x.freeze > 0 ? 'crouch' : arrived ? 'cheer' : night ? 'tiptoe' : 'stand', t, sneak: night && moving });
        cx += x.pos.x; cz += x.pos.z; n++;
      }
      // camera: establishing shot -> follow -> playground
      if (n) { cx /= n; cz /= n; }
      const doorT = night ? 3.4 : 2.2, followT = night ? 11 : 7.6;
      if (t < doorT) { const k = t / doorT; camPos.set(door.x + 6 - k * 2, 2.4 + k * 0.4, door.z + 8 - k * 2.5); camLook.set(door.x - 1, 2.0, door.z - 1); }
      else if (t < followT) { camPos.set(cx + 7, 2.6, cz - 6); camLook.set(cx, 1.2, cz + 2); if (t < doorT + 0.6) { /* blend */ } }
      else { const k = Math.min(1, (t - followT) / 6); camPos.set(-17 + k * 3, 2.2 + k * 0.6, 8); camLook.set(-27, 1.3, 19); }
      g.camera.position.lerp(camPos, Math.min(1, dt * (t < 0.1 ? 100 : 3))); tmp.copy(camLook); g.cutLook = g.cutLook || tmp.clone(); g.cutLook.lerp(tmp, Math.min(1, dt * (t < 0.1 ? 100 : 4))); g.camera.lookAt(g.cutLook);
      if (t > (night ? 15.5 : 11.5)) end();
    },
  };
  g.cutLook = null;
}
