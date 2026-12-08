// Pearl: an original chibi hamster girl, pearl-white with round pink ears, rosy cheeks,
// a cozy lilac sweater and a frangipani clip. Stands and walks upright, arms swinging.
// Built at 1/16 block. Origin at her feet. Faces +z.
import * as THREE from 'three';
import { VoxModel, modelMesh } from './vox.js';

const P = {
  fur: 0xfbf8f3, fur2: 0xf3eee6, muzzle: 0xfffdf8, ear: 0xf7b6c8, earOut: 0xf1ebe6,
  blush: 0xf7a9bd, eye: 0x352a3a, glint: 0xffffff, nose: 0xf08fab,
  knit: 0xcdbdf2, knit2: 0xbcaaeb, collar: 0xfff6ea, paw: 0xf9cbd6, shoe: 0xf3a9bf,
  petal: 0xffffff, petal2: 0xfff6e8, petalMid: 0xffd76a,
};
const U = 1 / 16;

export function buildPearl() {
  const root = new THREE.Group();
  const body = new THREE.Group();   // bobs
  root.add(body);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2e2a2c });
  const mk = (m, origin = [0, 0, 0]) => modelMesh(m, { origin, material: mat });

  // ---- torso: sweater ----
  const t = new VoxModel();
  t.ellipsoid(0, 7.8, 0, 5.2, 4.6, 4.2, (x, y) => (y >= 10 ? P.collar : (y % 3 === 0 ? P.knit2 : P.knit)));
  t.box(-1, 7, 4, 1, 8, 5, P.knit2);           // little pocket stitch
  t.box(-1, 5, -5, 1, 7, -4, P.fur2);          // tail
  body.add(mk(t));

  // ---- head ----
  const headPivot = new THREE.Group();
  headPivot.position.y = 11 * U;
  body.add(headPivot);
  const h = new VoxModel();
  h.ellipsoid(0, 5.2, 0.2, 7.2, 6.2, 6.2, (x, y, z, dx, dy, dz) => (dz > 0.45 && dy < -0.05 && Math.abs(dx) < 0.45 ? P.muzzle : (dy > 0.6 ? P.fur2 : P.fur)));
  h.ellipsoid(-4.8, 3.6, 2.6, 3.0, 2.6, 2.8, P.fur);   // cheek pouches
  h.ellipsoid(4.8, 3.6, 2.6, 3.0, 2.6, 2.8, P.fur);
  const front = (x, y, c, out = false) => h.paintFront(x, y, c, out);
  for (const ex of [-4, 2]) {
    for (let y = 5; y <= 6; y++) for (let x = ex; x <= ex + 1; x++) front(x, y, P.eye, true);
    front(ex + 1, 6, P.glint);
  }
  for (const bx of [-6, -5, 5, 6]) front(bx, 3, P.blush);
  front(-1, 4, P.nose, true); front(0, 4, P.nose, true);
  front(-1, 2, P.eye); front(0, 2, P.eye);
  headPivot.add(mk(h));

  // eyelids for blinking / sleepy
  const lids = new VoxModel();
  for (const ex of [-4, 2]) for (let x = ex; x <= ex + 1; x++) for (let y = 5; y <= 6; y++) lids.set(x, y, 0, y === 5 ? P.eye : P.fur);
  const lidMesh = mk(lids);
  const lidZ = (h.paintFront(-4, 6, P.eye, false) ?? 5) + 1.2;
  lidMesh.position.z = lidZ * U;
  lidMesh.visible = false;
  headPivot.add(lidMesh);

  // ears
  const ears = [];
  for (const side of [-1, 1]) {
    const e = new VoxModel();
    e.ellipsoid(0, 0, 0, 2.8, 2.8, 1.4, (x, y, z, dx, dy, dz) => (dz > 0.1 && dx * dx + dy * dy < 0.4 ? P.ear : P.earOut));
    const g = new THREE.Group();
    g.position.set(side * 4.6 * U, 10.6 * U, -0.6 * U);
    g.rotation.z = -side * 0.3;
    g.add(mk(e));
    headPivot.add(g);
    ears.push(g);
  }
  // frangipani clip by the right ear
  const f = new VoxModel();
  for (const [px, py] of [[0, 2], [2, 0], [1, -2], [-1, -2], [-2, 0]]) f.box(px - 1, py - 1, 0, px + 1, py + 1, 1, (x, y) => ((x + y) % 2 ? P.petal : P.petal2));
  f.box(-1, -1, 1, 1, 1, 2, P.petalMid);
  const clip = mk(f);
  clip.position.set(6.2 * U, 8.6 * U, 1.6 * U);
  clip.rotation.y = 0.9;
  headPivot.add(clip);

  // ---- arms ----
  const arms = [];
  for (const side of [-1, 1]) {
    const a = new VoxModel();
    a.box(-1, -5, -1, 1, 0, 1, P.knit);
    a.box(-1, -6, -1, 1, -5, 1, P.paw);
    const g = new THREE.Group();
    g.position.set(side * 5.0 * U, 10 * U, 0.2 * U);
    g.rotation.z = side * 0.18;
    g.add(mk(a));
    body.add(g);
    arms.push(g);
  }
  // ---- legs ----
  const legs = [];
  for (const side of [-1, 1]) {
    const l = new VoxModel();
    l.box(-1, -4, -1, 2, -1, 2, P.fur);
    l.box(-1, -5, -1, 2, -4, 3, P.shoe);
    const g = new THREE.Group();
    g.position.set(side * 2.2 * U, 5 * U, 0);
    g.add(mk(l));
    root.add(g);
    legs.push(g);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  let time = 0, blinkAt = 2, blinking = 0;
  function animate(dt, speed, air, sleepy, wave = 0) {
    time += dt;
    const s = Math.min(1.3, speed);
    const w = time * (7 + s * 5);
    const swing = Math.sin(w) * 0.75 * s;
    legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.9; arms[1].rotation.x = swing * 0.9;
    if (wave > 0) { arms[1].rotation.x = -2.6; arms[1].rotation.z = 0.4 + Math.sin(time * 14) * 0.35; } else arms[1].rotation.z = 0.18;
    if (air) { legs[0].rotation.x = 0.5; legs[1].rotation.x = -0.3; arms[0].rotation.x = arms[1].rotation.x = -1.2; }
    const bob = air ? 0 : Math.abs(Math.cos(w)) * 0.05 * s;
    const breathe = Math.sin(time * 2.3) * 0.008;
    body.position.y = bob;
    body.scale.set(1 + breathe, 1 - breathe, 1 + breathe);
    headPivot.rotation.z = Math.sin(w * 0.5) * 0.05 * s;
    headPivot.rotation.x = (sleepy ? 0.18 : 0) + Math.sin(time * 1.3) * 0.02;
    ears.forEach((e, i) => { e.rotation.x = Math.sin(time * 3 + i * 2) * 0.07 - (air ? 0.35 : 0); });
    blinkAt -= dt;
    if (blinkAt < 0) { blinking = 0.13; blinkAt = 2.4 + Math.random() * 3; }
    if (blinking > 0) blinking -= dt;
    lidMesh.visible = sleepy || blinking > 0;
  }
  root.scale.setScalar(1.3);
  return { root, animate, height: 1.8 };
}

/** A little pixel portrait of Pearl (used when no profile picture is set). */
export function drawPearlPortrait(canvas, bg = '#cfeadf') {
  const s = 28;
  canvas.width = s; canvas.height = s - 4;
  const c = canvas.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, s, s);
  const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x + 0.5 - 14) / 10, dy = (y + 0.5 - 13) / 8.5;
    if (dx * dx + dy * dy < 1) px(x, y, '#fbf8f3');
    const bx = (x + 0.5 - 14) / 8, by = (y + 0.5 - 25) / 4.5;
    if (bx * bx + by * by < 1) px(x, y, y % 2 ? '#cdbdf2' : '#bcaaeb');
  }
  for (const [x, y] of [[5, 4], [6, 3], [7, 4], [6, 5], [20, 4], [21, 3], [22, 4], [21, 5]]) px(x, y, '#f7b6c8');
  for (const [x, y] of [[9, 11], [9, 12], [18, 11], [18, 12]]) px(x, y, '#352a3a');
  px(9, 11, '#ffffff'); px(18, 11, '#ffffff');
  for (const [x, y] of [[6, 14], [7, 14], [20, 14], [21, 14]]) px(x, y, '#f7a9bd');
  px(13, 13, '#f08fab'); px(14, 13, '#f08fab');
  for (const [x, y] of [[22, 7], [23, 6], [24, 7], [23, 8]]) px(x, y, '#ffffff');
  px(23, 7, '#ffd76a');
  return canvas;
}
