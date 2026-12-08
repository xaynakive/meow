// Apartment furniture: kitchen, coding setup, wall tablet, record player, neon, cat furniture.
// Same rules as models.js: 1/16-block voxels, faces +z, place() rotates in quarter turns.
import * as THREE from 'three';
import { VoxModel } from './vox.js';
import { C, finish, part, lam, U } from './models.js';

const K = { counter: 0xf6f1ec, counterD: 0xe6ddd4, handle: 0xd9b48a, fridge: 0xbfe6d6, fridgeD: 0xa6d9c4, steel: 0xd8dbe2, steelD: 0xb7bac6, black: 0x3a3442, screen: 0x2b2840 };

const tex = (canvas, nearest = true) => {
  const t = new THREE.CanvasTexture(canvas);
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; }
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ---------------------------------------------------------------- kitchen
/** a run of base cabinets with a marble top; len in sub-voxels */
export function counter(len = 64) {
  const m = new VoxModel();
  m.box(0, 0, 1, len, 1, 14, K.counterD);
  m.box(0, 1, 0, len, 13, 15, (x, y, z) => {
    if (z === 14 && (x % 16 === 0 || x % 16 === 15)) return K.counterD;
    if (z === 14 && y === 12) return K.counterD;
    return K.counter;
  });
  for (let x = 6; x < len; x += 16) m.box(x, 10, 15, x + 4, 11, 16, K.handle);
  m.box(0, 13, 0, len, 15, 16, (x, y, z) => ((x * 3 + z * 5) % 23 === 0 ? 0xe4dfe8 : 0xfbfaff));
  return finish(m, [len, 15, 16], [[0, 0, 0, len, 15, 16]]);
}

export function stove() {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 14, 15, (x, y, z) => (z === 14 && y > 3 && y < 10 && x > 2 && x < 13 ? (y === 9 ? K.steelD : 0x5b5266) : K.steel));
  m.box(3, 11, 15, 13, 12, 16, K.steelD);
  m.box(0, 14, 0, 16, 15, 16, K.black);
  for (const [cx, cz] of [[4, 4], [12, 4], [4, 11], [12, 11]]) m.cylinder(cx, cz, 2.6, 15, 16, (x, y, z) => (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > 1.6 ? 0x6b6178 : 0x4a4256));
  // a pink kettle on the back burner
  m.ellipsoid(12, 18, 4.5, 3.2, 2.8, 3.2, C.pink);
  m.box(11, 20, 4, 13, 21, 5, C.pinkD);
  m.box(15, 17, 4, 17, 18, 5, C.pink);
  // tiny pan with an egg on the front burner
  m.cylinder(4, 11, 3, 16, 17, K.black); m.box(3, 17, 10, 6, 18, 13, 0xffffff); m.set(4, 18, 11, 0xffd76a);
  return finish(m, [16, 22, 16], [[0, 0, 0, 16, 15, 16]]);
}

export function sink() {
  const m = new VoxModel();
  m.box(0, 0, 0, 24, 13, 15, (x, y, z) => (z === 14 && (x === 12) ? K.counterD : K.counter));
  m.box(4, 10, 15, 8, 11, 16, K.handle); m.box(16, 10, 15, 20, 11, 16, K.handle);
  m.box(0, 13, 0, 24, 15, 16, (x, y, z) => (x > 4 && x < 19 && z > 3 && z < 13 && y === 14 ? undefined : 0xfbfaff));
  m.box(5, 12, 4, 19, 13, 13, K.steelD);
  m.box(11, 15, 1, 13, 21, 3, K.steel); m.box(11, 20, 3, 13, 21, 7, K.steel);
  m.box(1, 15, 2, 4, 19, 5, C.mint);               // dish soap
  m.box(19, 15, 2, 23, 16, 7, C.pinkL);            // sponge
  return finish(m, [24, 21, 16], [[0, 0, 0, 24, 15, 16]]);
}

export function fridge() {
  const m = new VoxModel();
  m.box(0, 0, 0, 18, 44, 16, (x, y, z) => {
    if (z === 15 && y === 30) return K.fridgeD;
    if (x === 0 || x === 17 || y === 0 || y === 43) return K.fridgeD;
    return K.fridge;
  });
  for (let y = 0; y < 44; y++) for (let x = 0; x < 18; x++) {
    const dx = (x + 0.5 - 9) / 9, dy = (y + 0.5 - 40) / 6;
    if (y > 38 && dx * dx + dy * dy > 1) m.set(x, y, 0, null);
  }
  m.box(14, 18, 16, 16, 28, 17, K.steel); m.box(14, 32, 16, 16, 38, 17, K.steel);
  // magnets + a photo
  m.box(3, 20, 16, 8, 26, 17, 0xffffff); m.box(4, 21, 17, 7, 25, 17 + 1, C.pinkL);
  m.box(9, 34, 16, 11, 36, 17, C.honey); m.box(4, 36, 16, 6, 38, 17, C.lilac);
  return finish(m, [18, 44, 17], [[0, 0, 0, 18, 44, 16]]);
}

export function cafeTable() {
  const m = new VoxModel();
  m.cylinder(8, 8, 8, 13, 14, (x, y, z) => (Math.hypot(x + 0.5 - 8, z + 0.5 - 8) > 7 ? C.woodD : C.woodL));
  m.box(7, 1, 7, 9, 13, 9, K.black); m.cylinder(8, 8, 4, 0, 1, K.black);
  m.box(4, 14, 5, 7, 17, 8, (x, y) => (y === 16 ? C.honeyD : 0xffffff)); // latte
  m.box(9, 14, 8, 13, 15, 12, C.pinkL); m.box(10, 15, 9, 12, 16, 11, C.honey); // croissant on a plate
  return finish(m, [16, 17, 16], [[2, 0, 2, 14, 14, 14]]);
}

export function stool() {
  const m = new VoxModel();
  m.cylinder(5, 5, 5, 10, 12, C.pink); m.box(4, 0, 4, 6, 10, 6, K.black); m.cylinder(5, 5, 3, 0, 1, K.black);
  return finish(m, [10, 12, 10], [[1, 0, 1, 9, 12, 9]]);
}

// ---------------------------------------------------------------- living
export function recordPlayer(vinylCanvas) {
  const m = new VoxModel();
  m.box(0, 0, 0, 28, 13, 13, (x, y, z) => (z === 12 && (x === 9 || x === 18) ? C.woodD : C.woodL));
  for (let x = 1; x < 27; x += 3) m.box(x, 2, 13, x + 2, 11, 14, (bx, by) => (by % 3 ? [C.pink, C.blue, C.lilac, C.honey, C.mint][x % 5] : 0xffffff)); // records in the crate
  m.box(3, 13, 1, 25, 16, 12, C.woodD);
  m.box(22, 16, 3, 24, 18, 5, K.steel); m.box(18, 18, 4, 24, 19, 5, K.steel);
  const obj = finish(m, [28, 19, 14], [[0, 0, 0, 28, 13, 14]]);
  const vt = tex(vinylCanvas, false);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.5 * U, 24), new THREE.MeshLambertMaterial({ map: vt }));
  disc.rotation.x = -Math.PI / 2;
  const spin = new THREE.Group();
  spin.position.set(-3 * U, 16.05 * U, -0.5 * U);
  spin.add(disc);
  obj.group.add(spin);
  obj.parts.disc = spin; obj.parts.vinylTex = vt; obj.parts.discMat = disc.material;
  return obj;
}

export function catTree() {
  const m = new VoxModel();
  m.box(0, 0, 0, 22, 2, 18, C.lilacD);
  m.box(4, 2, 6, 8, 40, 10, (x, y) => (y % 3 ? 0xe8d6b8 : 0xd9c29e)); // sisal post
  m.box(14, 2, 7, 18, 24, 11, (x, y) => (y % 3 ? 0xe8d6b8 : 0xd9c29e));
  m.box(10, 22, 2, 22, 24, 16, C.lilac); // middle shelf
  m.box(0, 40, 0, 14, 42, 16, C.lilac);  // top perch with a rim
  m.box(0, 42, 0, 14, 44, 2, C.lilacD); m.box(0, 42, 14, 14, 44, 16, C.lilacD);
  m.box(1, 10, 1, 12, 20, 15, (x, y, z) => (x > 2 && x < 10 && y > 11 && y < 18 && z > 2 ? undefined : C.pinkL)); // cubby
  m.box(18, 28, 9, 19, 34, 10, C.pinkD); m.ellipsoid(18.5, 27, 9.5, 1.6, 1.6, 1.6, 0xffffff); // dangly toy
  return finish(m, [22, 44, 18], [[0, 0, 0, 22, 44, 18]]);
}

export function catBed() {
  const m = new VoxModel();
  m.ellipsoid(10, 2.5, 8, 10, 4, 8, (x, y, z, dx, dy, dz) => (dx * dx + dz * dz < 0.5 && y >= 2 ? (y === 2 ? 0xffffff : undefined) : C.pink));
  m.box(4, 1, 3, 16, 2, 13, C.pinkL);
  return finish(m, [20, 6, 16], []);
}

// ---------------------------------------------------------------- studio / coding setup
export function codingDesk() {
  const m = new VoxModel();
  const X = 52, Z = 18;
  m.box(0, 12, 0, X, 14, Z, C.woodL);
  m.box(1, 0, 1, 3, 12, 3, K.black); m.box(1, 0, Z - 3, 3, 12, Z - 1, K.black);
  m.box(X - 3, 0, 1, X - 1, 12, 3, K.black); m.box(X - 3, 0, Z - 3, X - 1, 12, Z - 1, K.black);
  m.box(2, 14, 2, 48, 15, 16, C.lilac);       // desk mat
  m.box(40, 14, 3, 44, 19, 7, C.white); m.box(40, 19, 3, 44, 20, 7, C.honeyD); // coffee mug
  m.box(4, 14, 3, 8, 16, 7, K.black); m.box(5, 16, 4, 7, 20, 6, C.green); m.box(4, 20, 3, 8, 22, 7, C.greenD); // tiny plant
  return finish(m, [X, 22, Z], [[0, 0, 0, X, 14, Z]]);
}

export function monitor(codeCanvas) {
  const m = new VoxModel();
  m.box(14, 0, 3, 22, 1, 9, K.black);
  m.box(17, 1, 5, 19, 7, 7, K.black);
  m.box(0, 7, 4, 36, 21, 6, K.black);   // ultrawide bezel
  const obj = finish(m, [36, 21, 9], []);
  const t = tex(codeCanvas, true);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(34 * U, 12.4 * U), new THREE.MeshBasicMaterial({ map: t }));
  scr.position.set(0, 14 * U, (6 - 4.5) * U + 0.004);
  obj.group.add(scr);
  obj.parts.screenTex = t;
  return obj;
}

export function keyboard() {
  const m = new VoxModel();
  m.box(0, 0, 0, 18, 1, 6, C.white);
  for (let x = 1; x < 17; x++) for (let z = 1; z < 5; z++) m.set(x, 1, z, (x + z * 3) % 7 === 0 ? C.pink : (z === 4 && x > 5 && x < 12 ? C.lilac : 0xf4f0f8));
  m.box(20, 0, 1, 23, 1, 5, C.white); // mouse
  return finish(m, [23, 2, 6], []);
}

export function deskLamp() {
  const m = new VoxModel();
  m.cylinder(4, 4, 3, 0, 1, C.honeyD);
  m.box(3, 1, 3, 5, 10, 5, C.honeyD); m.box(3, 10, 3, 5, 12, 10, C.honeyD);
  const obj = finish(m, [8, 14, 12], []);
  const head = new VoxModel(); head.box(-3, -2, 0, 3, 1, 5, C.honey);
  obj.parts.shade = part(obj, head, [4, 12, 8], [0, 0, 2], { material: lam({ emissive: 0x000000 }) });
  return obj;
}

export function officeChair() {
  const m = new VoxModel();
  for (const [x, z] of [[1, 6], [12, 6], [6, 1], [6, 12]]) m.box(x, 0, z, x + 2, 1, z + 2, K.black);
  m.box(6, 1, 6, 8, 8, 8, K.black);
  m.box(1, 8, 1, 13, 10, 13, C.pink);
  m.box(1, 10, 0, 13, 22, 2, (x, y) => (y > 19 ? C.pinkD : C.pink));
  return finish(m, [14, 22, 14], [[1, 0, 1, 13, 10, 13]]);
}

// ---------------------------------------------------------------- wall things
/** an iPad-style wall tablet running the Home app (canvas) */
export function homeTablet(canvas) {
  const m = new VoxModel();
  m.box(0, 0, 0, 18, 13, 1, K.black);
  const obj = finish(m, [18, 13, 1], []);
  const t = tex(canvas, false);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(16.6 * U, 11.6 * U), new THREE.MeshBasicMaterial({ map: t }));
  scr.position.set(0, 6.5 * U, 0.5 * U + 0.004);
  obj.group.add(scr);
  obj.parts.screenTex = t;
  return obj;
}

export function neonSign(canvas) {
  const t = tex(canvas, false);
  const g = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.7), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  plane.position.y = 0.35;
  g.add(plane);
  return { group: g, size: [1, 1, 1], boxes: [], parts: { mat: plane.material, tex: t } };
}

/** a polaroid with a real photo on it (the OS theme photos) */
export function polaroid(texture) {
  const m = new VoxModel();
  m.box(0, 0, 0, 12, 14, 1, 0xffffff);
  const obj = finish(m, [12, 14, 1], []);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(10 * U, 10 * U), new THREE.MeshLambertMaterial({ map: texture }));
  plane.position.set(0, 8.5 * U, 0.5 * U + 0.003);
  obj.group.add(plane);
  obj.parts.photo = plane.material;
  return obj;
}

export function windowBench() {
  const m = new VoxModel();
  m.box(0, 0, 0, 40, 6, 12, C.woodL);
  m.box(0, 6, 0, 40, 8, 12, (x) => (x % 10 === 9 ? C.blueD : C.blue));
  m.box(3, 8, 1, 11, 14, 4, C.pinkL); m.box(30, 8, 1, 37, 13, 4, C.lilac);
  return finish(m, [40, 14, 12], [[0, 0, 0, 40, 8, 12]]);
}
