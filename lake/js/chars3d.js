// The people of meow home: Xayna (you), Ocean (her smart robot hamster) and Mochi (the cat).
import * as THREE from 'three';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; if (parent) parent.add(m); return m; }
const sph = (r, ws = 18, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12);

// ---------------------------------------------------------------- Xayna
export function createXayna() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const skin = toon('#e7b493'), black = toon('#17141d'), jeans = toon('#1e1c27'), hair = toon('#0f0d14'), shoe = toon('#26212c'), sole = toon('#f4efe8');
  const eyeM = new THREE.MeshBasicMaterial({ color: '#3a2216' }), hi = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blush = new THREE.MeshBasicMaterial({ color: '#f39aa6', transparent: true, opacity: 0.55 });
  // legs in black jeans, pivoting at the hip
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.085, 0.47, 0); body.add(hip);
    mesh(cap(0.07, 0.3), jeans, 0, -0.22, 0, hip);
    const sh = mesh(new THREE.BoxGeometry(0.13, 0.08, 0.2), shoe, 0, -0.43, 0.03, hip); mesh(new THREE.BoxGeometry(0.135, 0.025, 0.21), sole, 0, -0.035, 0, sh);
    return hip;
  });
  // black dress: a soft flared skirt + bodice
  const skirtPts = [new THREE.Vector2(0.15, 0.95), new THREE.Vector2(0.17, 0.78), new THREE.Vector2(0.24, 0.55), new THREE.Vector2(0.29, 0.44), new THREE.Vector2(0.27, 0.42)];
  mesh(new THREE.LatheGeometry(skirtPts, 20), black, 0, 0, 0, body).material.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(0.13, 0.155, 0.26, 16), black, 0, 0.96, 0, body);
  mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), skin, 0, 1.11, 0, body);
  // arms with little puffed sleeves
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.17, 1.03, 0); body.add(sh);
    mesh(sph(0.065), black, 0, 0, 0, sh);
    mesh(cap(0.042, 0.26), skin, s * 0.02, -0.18, 0, sh);
    sh.rotation.z = s * 0.12;
    return sh;
  });
  // head
  const head = new THREE.Group(); head.position.y = 1.36; body.add(head);
  mesh(sph(0.28, 24, 18), skin, 0, 0, 0, head);
  // eyes: dark brown with a sparkle
  const eyes = [-1, 1].map((s) => {
    const e = mesh(sph(0.045, 12, 10), eyeM, s * 0.1, -0.02, 0.245, head, false); e.scale.set(0.85, 1.2, 0.45);
    mesh(sph(0.014, 8, 6), hi, -0.014, 0.022, 0.03, e, false);
    mesh(sph(0.05, 12, 8), blush, s * 0.17, -0.09, 0.215, head, false).scale.set(1, 0.55, 0.3);
    return e;
  });
  mesh(new THREE.TorusGeometry(0.022, 0.006, 4, 10, Math.PI), eyeM, 0, -0.1, 0.268, head, false).rotation.z = Math.PI;
  // long black hair: cap, bangs, side locks and a back curtain that sways
  const capM = mesh(new THREE.SphereGeometry(0.305, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, 0, 0.02, -0.01, head); capM.scale.set(1.04, 1.02, 1.05);
  const bang = mesh(new THREE.SphereGeometry(0.3, 22, 12, Math.PI / 2 - 1.3, 2.6, 0.25, 0.8), hair, 0, 0.03, 0.02, head); bang.scale.set(1.03, 0.95, 1.06);
  for (const s of [-1, 1]) { const l = mesh(cap(0.06, 0.42), hair, s * 0.25, -0.22, 0.06, head); l.rotation.z = s * 0.08; }
  const back = new THREE.Group(); back.position.set(0, 0.02, -0.1); head.add(back);
  const curtain = mesh(cap(0.27, 0.55), hair, 0, -0.36, -0.06, back); curtain.scale.set(1.05, 1, 0.5);
  mesh(sph(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#cbb6f6' }), 0.21, 0.13, 0.17, head, false); // a tiny lilac clip
  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  let t = 0, phase = 0, blinkT = 2;
  return {
    root, height: 1.7,
    update(dt, speed, opts = {}) {
      t += dt; phase += dt * (4 + speed * 6) * (speed > 0.05 ? 1 : 0);
      const sw = Math.sin(phase) * 0.55 * Math.min(1, speed);
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      arms[0].rotation.x = -sw * 0.8; arms[1].rotation.x = sw * 0.8;
      if (opts.phone) { arms[1].rotation.x = -1.2; arms[1].rotation.z = -0.4; }
      body.position.y = Math.abs(Math.sin(phase)) * 0.04 * Math.min(1, speed) + Math.sin(t * 2) * 0.006;
      back.rotation.x = 0.08 + Math.sin(t * 1.6) * 0.04 + speed * 0.18;
      back.rotation.z = Math.sin(t * 1.1) * 0.04;
      head.rotation.z = Math.sin(t * 0.7) * 0.03;
      blinkT -= dt; const bl = blinkT < 0.12 ? 0.15 : 1.2; if (blinkT < 0) blinkT = 2 + Math.random() * 3;
      for (const e of eyes) e.scale.y = bl;
    },
  };
}

// ---------------------------------------------------------------- Ocean, the smart robot hamster
export function createOcean() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const fur = toon('#fffaf6'), cream = toon('#fbe9e0'), pink = toon('#ffb3c6'), pinkD = toon('#f28aa8');
  const eyeM = new THREE.MeshBasicMaterial({ color: '#1d1420' }), hi = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blush = new THREE.MeshBasicMaterial({ color: '#ff9db8', transparent: true, opacity: 0.6 });
  const tummy = mesh(sph(0.26, 22, 18), fur, 0, 0.25, 0, body); tummy.scale.set(1, 0.92, 1.02);
  mesh(sph(0.17, 16, 12), cream, 0, 0.2, 0.13, body).scale.set(1, 1, 0.6);
  const head = new THREE.Group(); head.position.set(0, 0.47, 0.04); body.add(head);
  mesh(sph(0.2, 22, 16), fur, 0, 0, 0, head).scale.set(1.08, 0.95, 1);
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.15, 0.13, -0.02); head.add(e);
    mesh(sph(0.075, 14, 10), fur, 0, 0, 0, e).scale.set(1, 1, 0.5);
    mesh(sph(0.05, 12, 8), pink, 0, 0, 0.02, e).scale.set(1, 1, 0.4);
    return e;
  });
  const eyes = [-1, 1].map((s) => { const e = mesh(sph(0.035, 12, 10), eyeM, s * 0.075, 0.01, 0.175, head, false); e.scale.set(0.9, 1.1, 0.5); mesh(sph(0.011, 8, 6), hi, -0.01, 0.014, 0.025, e, false); return e; });
  mesh(sph(0.018, 8, 6), pinkD, 0, -0.04, 0.198, head, false);
  for (const s of [-1, 1]) mesh(sph(0.04, 10, 8), blush, s * 0.12, -0.05, 0.16, head, false).scale.set(1, 0.6, 0.4);
  // paws + feet + tail
  const paws = [-1, 1].map((s) => mesh(sph(0.05, 10, 8), pink, s * 0.13, 0.3, 0.19, body));
  for (const s of [-1, 1]) mesh(sph(0.06, 10, 8), pink, s * 0.1, 0.03, 0.08, body).scale.set(1, 0.5, 1.3);
  mesh(sph(0.04, 8, 6), fur, 0, 0.12, -0.25, body);
  // robot bits: a pearl earpiece and a heart light that glows when she talks
  const pearl = mesh(sph(0.035, 14, 10), new THREE.MeshStandardMaterial({ color: '#eaf6ff', emissive: '#9fd8ff', emissiveIntensity: 0.8, roughness: 0.2, metalness: 0.3 }), 0.07, -0.03, 0.03, ears[1], false);
  const heartM = new THREE.MeshBasicMaterial({ color: '#c9b0ff', transparent: true, opacity: 0.35 });
  const heart = new THREE.Group(); heart.position.set(0, 0.28, 0.235); body.add(heart);
  mesh(sph(0.022, 8, 6), heartM, -0.016, 0.01, 0, heart, false); mesh(sph(0.022, 8, 6), heartM, 0.016, 0.01, 0, heart, false);
  const tip = mesh(new THREE.ConeGeometry(0.03, 0.045, 8), heartM, 0, -0.018, 0, heart, false); tip.rotation.z = Math.PI;
  heart.scale.setScalar(0.9);

  let t = 0, hop = 0, mood = 'idle', moodT = 0, talkT = 0, blinkT = 1.5;
  return {
    root, height: 0.72, pearl,
    set mood(m) { mood = m; moodT = 0; }, get mood() { return mood; },
    talk(s = 2.5) { talkT = s; },
    update(dt, speed) {
      t += dt; moodT += dt; talkT = Math.max(0, talkT - dt);
      body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.set(1, 1, 1);
      if (speed > 0.05) { hop += dt * 11; body.position.y = Math.abs(Math.sin(hop)) * 0.16; body.scale.y = 1 - Math.abs(Math.cos(hop)) * 0.06; }
      else if (mood === 'dance') { body.position.y = Math.abs(Math.sin(t * 7)) * 0.12; body.rotation.y = Math.sin(t * 3.5) * 0.7; body.rotation.z = Math.sin(t * 7) * 0.12; for (const p of paws) p.position.y = 0.36 + Math.sin(t * 7 + p.position.x * 20) * 0.06; }
      else if (mood === 'happy') { body.position.y = Math.abs(Math.sin(t * 9)) * 0.14 * Math.max(0, 1 - moodT / 1.6); if (moodT > 1.6) mood = 'idle'; }
      else if (mood === 'cold') { body.position.x = Math.sin(t * 60) * 0.008; body.scale.set(0.96, 0.95, 0.96); }
      else if (mood === 'hot') { body.scale.set(1.04, 0.94, 1.04); paws[1].position.y = 0.42 + Math.sin(t * 14) * 0.04; }
      else if (mood === 'sleep') { body.scale.set(1.08, 0.82, 1.05); }
      else { body.position.y = Math.sin(t * 2.2) * 0.008; }
      if (mood !== 'dance' && mood !== 'hot') for (const p of paws) p.position.y = 0.3;
      for (const e of ears) e.rotation.z = Math.sin(t * 3 + e.position.x * 30) * 0.08;
      blinkT -= dt; const closed = mood === 'sleep' || blinkT < 0.1; if (blinkT < 0) blinkT = 1.5 + Math.random() * 3;
      for (const e of eyes) e.scale.y = closed ? 0.15 : 1.1;
      const pulse = talkT > 0 ? 0.6 + 0.4 * Math.sin(t * 14) : 0.25 + 0.1 * Math.sin(t * 2);
      heartM.opacity = pulse; pearl.material.emissiveIntensity = 0.6 + pulse * 0.8;
      head.rotation.x = talkT > 0 ? Math.sin(t * 10) * 0.05 : 0;
    },
  };
}

// ---------------------------------------------------------------- Mochi, the white cat
export function createMochi() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = toon('#fffdfa'), pink = toon('#ffb3c6'), lil = toon('#b9a2e6');
  const eyeM = new THREE.MeshBasicMaterial({ color: '#2a1c2e' });
  const torso = mesh(cap(0.13, 0.28), fur, 0, 0.2, 0, body); torso.rotation.x = Math.PI / 2;
  const head = new THREE.Group(); head.position.set(0, 0.34, 0.22); body.add(head);
  mesh(sph(0.14, 18, 14), fur, 0, 0, 0, head).scale.set(1.1, 0.95, 1);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.055, 0.1, 6), fur, s * 0.08, 0.12, -0.01, head); e.rotation.z = -s * 0.3; mesh(new THREE.ConeGeometry(0.03, 0.06, 6), pink, 0, -0.005, 0.02, e); }
  const eyes = [-1, 1].map((s) => { const e = mesh(sph(0.022, 8, 6), eyeM, s * 0.055, 0.01, 0.125, head, false); e.scale.set(1, 0.6, 0.5); return e; });
  mesh(sph(0.014, 6, 4), pink, 0, -0.03, 0.14, head, false);
  mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 16), lil, 0, -0.08, -0.02, head).rotation.x = Math.PI / 2.2;
  const legs = [[-0.07, 0.14], [0.07, 0.14], [-0.07, -0.14], [0.07, -0.14]].map(([x, z]) => mesh(cap(0.035, 0.1), fur, x, 0.07, z, body));
  const tail = new THREE.Group(); tail.position.set(0, 0.24, -0.2); body.add(tail);
  const tm = mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 14, Math.PI * 0.9), fur, 0, 0.12, -0.02, tail); tm.rotation.y = Math.PI / 2;
  let t = 0;
  return {
    root,
    update(dt, speed, mode) {
      t += dt;
      legs.forEach((l, i) => { l.position.y = 0.07 + (speed > 0.05 ? Math.max(0, Math.sin(t * 12 + i * Math.PI / 2)) * 0.04 : 0); });
      tail.rotation.z = Math.sin(t * 2) * 0.3;
      const sleep = mode === 'sleep';
      body.scale.y = sleep ? 0.75 : 1; head.position.y = sleep ? 0.26 : 0.34;
      for (const e of eyes) e.scale.y = sleep ? 0.12 : 0.6;
    },
  };
}
