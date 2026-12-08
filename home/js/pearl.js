// Pearl: an original pearl-white voxel hamster with soft grey patches, pink ears and blush, and a lilac scarf.
// Built at 1/16 block. Origin at the centre of her feet. Faces +z.
import * as THREE from 'three';
import { VoxModel, modelMesh } from './vox.js';

const P = {
  pearl: 0xf7f3ec, pearl2: 0xefe9e0, belly: 0xfffbf5, patch: 0xe4e0e8, patch2: 0xd9d4de,
  ear: 0xf4b4c6, earOut: 0xddd8e0, blush: 0xf6aabd, eye: 0x3b2f3e, glint: 0xffffff, nose: 0xef93ad,
  scarf: 0xd4c6f4, scarf2: 0xc4b3ee, paw: 0xf7c6d2,
};
const U = 1 / 16;

function hash(x, y, z) { let h = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

export function buildPearl() {
  const root = new THREE.Group();       // positioned at the feet, rotated to face
  const bodyPivot = new THREE.Group();  // bobs and squashes
  root.add(bodyPivot);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a3436 }); // pearly in any light

  // ---- body: one soft round blob, slightly pear-shaped ----
  const m = new VoxModel();
  const cx = 0, cz = 0;
  m.ellipsoid(cx, 9.5, cz, 9.5, 9.5, 9.5, (x, y, z, dx, dy, dz) => {
    // patches: soft grey on the back and the crown, like a little saddle
    const back = dz < -0.35 && dy > 0.05 && Math.abs(dx) < 0.55;
    const crown = dy > 0.55 && dz < 0.35 && Math.abs(dx) < 0.6;
    const n = hash(x >> 1, y >> 1, z >> 1);
    if ((back && n > 0.35) || (crown && n > 0.55)) return n > 0.8 ? P.patch2 : P.patch;
    if (dz > 0.3 && dy < -0.05) return P.belly;
    return n > 0.82 ? P.pearl2 : P.pearl;
  });
  // flatten the bottom a little so she sits
  for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) m.set(x, 0, z, null);
  // cheeks: chubby pouches
  m.ellipsoid(-6.5, 8, 4.5, 3.6, 3.4, 3.6, (x, y, z, dx, dy, dz) => (dz > 0.2 && dy > -0.3 ? P.pearl : P.pearl2));
  m.ellipsoid(6.5, 8, 4.5, 3.6, 3.4, 3.6, (x, y, z, dx, dy, dz) => (dz > 0.2 && dy > -0.3 ? P.pearl : P.pearl2));
  // face (front is +z)
  const eye = (ex) => {
    for (let y = 10; y <= 12; y++) for (let x = ex; x <= ex + 1; x++) m.paintFront(x, y, P.eye, true);
    m.paintFront(ex + 1, 12, P.glint, false);
  };
  eye(-5); eye(3);
  for (const bx of [-8, -7, 7, 8]) { m.paintFront(bx, 8, P.blush, false); m.paintFront(bx, 9, P.blush, false); }
  m.paintFront(-1, 9, P.nose, true); m.paintFront(0, 9, P.nose, true);
  m.paintFront(-1, 7, P.eye, false); m.paintFront(0, 7, P.eye, false);
  m.paintFront(-2, 8, P.eye, false); m.paintFront(1, 8, P.eye, false);
  // scarf: a lilac ring around the "neck" line with a knot and a tail
  for (const v of [...m.map.values()]) {
    if (v.y < 4 || v.y > 5) continue;
    const r = Math.hypot(v.x + 0.5, v.z + 0.5);
    if (r > 7.5) m.set(v.x, v.y, v.z, (v.x + v.z) % 3 === 0 ? P.scarf2 : P.scarf);
  }
  for (let a = 0; a < 64; a++) {
    const t = a / 64 * Math.PI * 2;
    const x = Math.round(Math.cos(t) * 9.6 - 0.5), z = Math.round(Math.sin(t) * 9.6 - 0.5);
    for (const y of [4, 5]) if (!m.has(x, y, z)) m.set(x, y, z, P.scarf);
  }
  m.box(6, 3, 5, 9, 6, 8, P.scarf2);          // knot
  m.box(7, 0, 6, 9, 3, 8, P.scarf);           // tail
  m.box(8, 0, 7, 10, 1, 9, P.scarf2);
  // front paws held together under the chin
  m.box(-3, 2, 8, -1, 4, 10, P.paw); m.box(1, 2, 8, 3, 4, 10, P.paw);
  // tiny tail
  m.box(-1, 4, -10, 1, 6, -9, P.pearl2);

  const body = modelMesh(m, { origin: [0, 0, 0], material: mat });
  bodyPivot.add(body);

  // ---- ears (separate so they can wiggle) ----
  const ears = [];
  for (const side of [-1, 1]) {
    const e = new VoxModel();
    e.ellipsoid(0, 2, 0, 3.2, 3, 1.6, (x, y, z, dx, dy, dz) => (dz > 0.1 && Math.abs(dx) < 0.6 && dy < 0.7 ? P.ear : P.earOut));
    const g = new THREE.Group();
    g.position.set(side * 5.2 * U, 16.5 * U, -1 * U);
    g.rotation.z = -side * 0.35;
    g.add(modelMesh(e, { origin: [0, 0, 0], material: mat }));
    bodyPivot.add(g);
    ears.push(g);
  }

  // ---- feet ----
  const feet = [];
  for (const side of [-1, 1]) {
    const f = new VoxModel();
    f.box(-2, 0, -2, 2, 2, 3, P.paw);
    f.box(-2, 0, 3, -1, 1, 4, P.pearl2); f.box(1, 0, 3, 2, 1, 4, P.pearl2);
    const g = new THREE.Group();
    g.position.set(side * 4.5 * U, 0, 1 * U);
    g.add(modelMesh(f, { origin: [0, 0, 0], material: mat }));
    root.add(g);
    feet.push(g);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  let t = 0, blinkAt = 2, blinking = 0;
  const eyeCover = makeEyelids(mat);
  bodyPivot.add(eyeCover);
  eyeCover.visible = false;

  /** speed: 0..1 walking intensity; air: true while airborne */
  function animate(dt, speed, air, sleepy) {
    t += dt;
    const w = t * (8 + speed * 8);
    const bob = air ? 0 : Math.abs(Math.sin(w)) * 0.06 * speed;
    const breathe = Math.sin(t * 2.2) * 0.012;
    bodyPivot.position.y = bob;
    const squash = air ? 0.06 : 0;
    bodyPivot.scale.set(1 + breathe - squash * 0.5, 1 - breathe + squash, 1 + breathe - squash * 0.5);
    bodyPivot.rotation.z = Math.sin(w * 0.5) * 0.06 * speed;
    bodyPivot.rotation.x = speed * 0.08 + (sleepy ? 0.12 : 0);
    feet[0].position.z = (1 + Math.sin(w) * 2.2 * speed) * U;
    feet[1].position.z = (1 - Math.sin(w) * 2.2 * speed) * U;
    feet[0].position.y = Math.max(0, Math.cos(w)) * 0.05 * speed;
    feet[1].position.y = Math.max(0, -Math.cos(w)) * 0.05 * speed;
    ears.forEach((e, i) => { e.rotation.x = Math.sin(t * 3 + i) * 0.08 + (air ? -0.4 : 0); });
    // blink (and keep eyes shut when sleepy)
    blinkAt -= dt;
    if (blinkAt < 0) { blinking = 0.14; blinkAt = 2.5 + Math.random() * 3; }
    if (blinking > 0) blinking -= dt;
    eyeCover.visible = sleepy || blinking > 0;
  }
  return { root, animate, height: 1.25 };
}

function makeEyelids(mat) {
  const m = new VoxModel();
  // lids sit just in front of the eyes (eye surface ≈ z 8..9 at y 10..12)
  for (const ex of [-5, 3]) for (let x = ex; x <= ex + 1; x++) for (let y = 10; y <= 12; y++) m.set(x, y, 0, y === 10 ? 0x3b2f3e : 0xf7f3ec);
  const mesh = modelMesh(m, { origin: [0, 0, 0], material: mat });
  mesh.position.z = 9.2 / 16;
  const g = new THREE.Group(); g.add(mesh);
  return g;
}

/** Draws a little pixel portrait of Pearl onto a canvas (used for the photo frame and the OS). */
export function drawPearlPortrait(canvas, bg = '#cfeadf') {
  const s = 28;
  canvas.width = s; canvas.height = s - 4;
  const c = canvas.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, s, s);
  const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x + 0.5 - 14) / 10, dy = (y + 0.5 - 15) / 9;
    if (dx * dx + dy * dy < 1) px(x, y, dy < -0.35 && Math.abs(dx) < 0.55 ? '#d3cfd8' : '#f7f3ec');
  }
  for (const [x, y] of [[6, 5], [7, 4], [8, 5], [19, 5], [20, 4], [21, 5]]) px(x, y, '#f4b4c6');
  for (const [x, y] of [[9, 13], [9, 14], [18, 13], [18, 14]]) px(x, y, '#3b2f3e');
  px(9, 13, '#ffffff'); px(18, 13, '#ffffff');
  for (const [x, y] of [[6, 16], [7, 16], [20, 16], [21, 16]]) px(x, y, '#f6aabd');
  px(13, 15, '#ef93ad'); px(14, 15, '#ef93ad');
  for (let x = 6; x < 22; x++) { px(x, 20, '#c6b3ec'); px(x, 21, x % 3 ? '#c6b3ec' : '#b39fe0'); }
  return canvas;
}
