// Furniture and props, built from tiny voxels (16 per block) so they match the pixel textures.
// Every builder returns { group, size:[x,y,z] (sub-voxels), boxes:[[x0,y0,z0,x1,y1,z1]...] (local colliders), parts }.
// Models face +z; place() rotates them in quarter turns.
import * as THREE from 'three';
import { VoxModel, modelMesh } from './vox.js';

export const C = {
  wood: 0xdcb68c, woodD: 0xc49a70, woodL: 0xead0ad, white: 0xfbf8f4, cream: 0xf6ecd9, creamD: 0xe9dcc4,
  mint: 0xa6dcc6, mintL: 0xc2e8d8, mintD: 0x8ccdb4, pink: 0xf6b3c6, pinkD: 0xea93ad, pinkL: 0xfbd3de,
  lilac: 0xc9b8ea, lilacD: 0xae9bd8, blue: 0xa8d8ea, blueD: 0x8cc6dc, honey: 0xf6d28e, honeyD: 0xe9b96c,
  grey: 0xd9d6de, greyD: 0xb9b5c2, dark: 0x4a3f4f, green: 0x92cf8a, greenD: 0x76b971, terracotta: 0xf0b2a0,
  gold: 0xf3cf7a, glass: 0xd6eef7, peach: 0xf9c9a8,
};

const U = 1 / 16;
const lam = (opts = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });

function finish(model, size, boxes, { material, parts = {}, castShadow = true } = {}) {
  const group = new THREE.Group();
  const mesh = modelMesh(model, { origin: [size[0] / 2, 0, size[2] / 2], material: material ?? lam(), castShadow });
  group.add(mesh);
  group.userData.main = mesh;
  return { group, size, boxes, parts, mesh };
}
/** Adds a sub-model as its own animatable part.
 * `at` is where the pivot sits, in the parent's voxel coords (from its min corner);
 * `origin` is the pivot point inside the sub-model's own voxel coords. */
function part(parent, model, at, origin = [0, 0, 0], { material } = {}) {
  const mat = material ?? lam();
  const mesh = modelMesh(model, { origin, material: mat });
  const g = new THREE.Group();
  const [sx, , sz] = parent.size;
  g.position.set((at[0] - sx / 2) * U, at[1] * U, (at[2] - sz / 2) * U);
  g.add(mesh);
  parent.group.add(g);
  return { pivot: g, mesh, material: mat };
}

export function place(obj, x, y, z, quarter = 0) {
  obj.group.position.set(x, y, z);
  obj.group.rotation.y = quarter * Math.PI / 2;
  const [sx, , sz] = obj.size;
  const th = quarter * Math.PI / 2, c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
  obj.world = obj.boxes.map(([x0, y0, z0, x1, y1, z1]) => {
    const pts = [[x0, z0], [x1, z1]].map(([px, pz]) => {
      const lx = (px - sx / 2) * U, lz = (pz - sz / 2) * U;
      return [lx * c + lz * s, -lx * s + lz * c];
    });
    return {
      min: [x + Math.min(pts[0][0], pts[1][0]), y + y0 * U, z + Math.min(pts[0][1], pts[1][1])],
      max: [x + Math.max(pts[0][0], pts[1][0]), y + y1 * U, z + Math.max(pts[0][1], pts[1][1])],
    };
  });
  return obj;
}

const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

// ---------------------------------------------------------------- living room
export function sofa() {
  const m = new VoxModel();
  for (const [x, z] of [[2, 2], [43, 2], [2, 13], [43, 13]]) m.box(x, 0, z, x + 3, 3, z + 3, C.woodD);
  m.box(0, 3, 0, 48, 9, 18, 0xc0a9ee);
  m.box(0, 9, 0, 48, 21, 6, 0xc0a9ee);
  m.box(1, 21, 0, 47, 22, 6, 0xc0a9ee);
  m.box(0, 9, 0, 6, 15, 18, 0xa58ad8); m.box(42, 9, 0, 48, 15, 18, 0xa58ad8);
  m.box(6, 9, 6, 42, 12, 18, (x) => (x === 23 || x === 24 ? 0xa58ad8 : 0xd9cbf4));
  m.box(6, 12, 6, 23, 20, 9, 0xd9cbf4); m.box(25, 12, 6, 42, 20, 9, 0xd9cbf4);
  m.box(8, 12, 9, 16, 19, 11, C.pink); m.box(9, 13, 11, 15, 18, 12, C.pinkL);
  m.box(33, 12, 9, 40, 18, 11, 0xffffff);
  for (let x = 0; x < 48; x += 4) m.set(x, 4, 18, 0xa58ad8);
  return finish(m, [48, 22, 18], [[0, 0, 0, 48, 12, 18], [0, 0, 0, 48, 22, 7]]);
}

export function teaTable() {
  const m = new VoxModel();
  const X = 30, Z = 22;
  for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) {
    const dx = (x + 0.5 - X / 2) / (X / 2), dz = (z + 0.5 - Z / 2) / (Z / 2);
    if (dx * dx + dz * dz > 1) continue;
    m.set(x, 10, z, C.blue); m.set(x, 9, z, dx * dx + dz * dz > 0.8 ? C.blueD : C.blue);
  }
  for (const [x, z] of [[8, 6], [20, 6], [8, 14], [20, 14]]) m.box(x, 0, z, x + 2, 9, z + 2, C.blueD);
  // teacup + saucer
  m.box(7, 11, 8, 12, 12, 13, C.white);
  m.box(8, 12, 9, 11, 15, 12, (x, y) => (y === 13 ? C.pink : C.white));
  m.set(11, 13, 10, C.white);
  // teapot
  m.ellipsoid(19, 14, 11, 4, 3.4, 3.4, (x, y) => (y > 15 ? C.pinkL : C.cream));
  m.box(18, 17, 10, 20, 18, 12, C.pink);
  m.box(23, 13, 10, 25, 14, 11, C.cream); m.box(24, 14, 10, 26, 15, 11, C.cream);
  // plate of cookies
  m.box(12, 11, 3, 18, 12, 8, C.white);
  m.box(13, 12, 4, 15, 13, 6, C.honeyD); m.box(15, 12, 5, 17, 13, 7, C.honey);
  return finish(m, [X, 18, Z], [[4, 0, 2, 26, 11, 20]]);
}

export function rug(w = 96, d = 70, rings = [C.cream, C.mintL, C.pinkL, C.cream, C.lilac]) {
  const m = new VoxModel();
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
    const dx = (x + 0.5 - w / 2) / (w / 2), dz = (z + 0.5 - d / 2) / (d / 2);
    const r = Math.sqrt(dx * dx + dz * dz);
    if (r > 1) continue;
    const i = Math.min(rings.length - 1, Math.floor((1 - r) * rings.length * 1.3));
    m.set(x, 0, z, (x + z) % 9 === 0 && i === 1 ? C.white : rings[i]);
  }
  return finish(m, [w, 1, d], [], { castShadow: false });
}

export function heartRug() {
  const m = new VoxModel();
  const s = 56;
  for (let x = 0; x < s; x++) for (let z = 0; z < s; z++) {
    const X = (x + 0.5 - s / 2) / (s / 2.6), Z = -(z + 0.5 - s / 2) / (s / 2.6) + 0.25;
    const v = Math.pow(X * X + Z * Z - 1, 3) - X * X * Z * Z * Z;
    if (v > 0) continue;
    m.set(x, 0, z, v > -0.04 ? C.pink : (x * 3 + z) % 11 === 0 ? C.white : C.pinkL);
  }
  return finish(m, [s, 1, s], [], { castShadow: false });
}

export function bookshelf() {
  const m = new VoxModel();
  const X = 40, Y = 44, Z = 12;
  m.box(0, 0, 0, X, Y, 1, C.creamD);
  m.box(0, 0, 0, 2, Y, Z, C.white); m.box(X - 2, 0, 0, X, Y, Z, C.white);
  for (const y of [0, 14, 28, 42]) m.box(0, y, 0, X, y + 2, Z, C.white);
  const books = [C.pink, C.blue, C.lilac, C.honey, C.mint, C.peach, C.pinkD, C.blueD, C.white, C.lilacD];
  const r = rnd(7);
  for (const y0 of [2, 16, 30]) {
    let x = 2;
    while (x < X - 4) {
      if (r() < 0.12) { x += 3; continue; }
      const w = 2 + Math.floor(r() * 3), h = 7 + Math.floor(r() * 5);
      const c = books[Math.floor(r() * books.length)];
      m.box(x, y0, 2, Math.min(X - 2, x + w), y0 + h, Z - 1, (bx, by) => (by === y0 + h - 2 ? C.white : c));
      x += w;
    }
  }
  // tiny plant + photo on top
  m.box(6, 44, 3, 11, 48, 8, C.terracotta);
  m.ellipsoid(8.5, 51, 5.5, 4, 3.5, 4, (x, y, z) => ((x + y + z) % 3 ? C.green : C.greenD));
  m.box(26, 44, 4, 34, 52, 5, C.pinkD); m.box(27, 45, 5, 33, 51, 6, C.lilac);
  return finish(m, [X, 56, Z], [[0, 0, 0, X, Y, Z]]);
}

export function floorLamp() {
  const m = new VoxModel();
  m.cylinder(8, 8, 4.5, 0, 2, C.honeyD);
  m.box(7, 2, 7, 9, 34, 9, C.honeyD);
  const shade = new VoxModel();
  for (let y = 0; y < 12; y++) {
    const r = 8 - y * 0.25;
    shade.cylinder(8, 8, r, y, y + 1, (x, yy, z) => {
      const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
      return d > r - 1.2 || yy === 11 ? (yy % 4 === 0 ? C.honey : C.cream) : undefined;
    });
  }
  const obj = finish(m, [16, 46, 16], [[4, 0, 4, 12, 46, 12]]);
  const shadeMat = lam({ emissive: 0x000000 });
  obj.parts.shade = part(obj, shade, [8, 34, 8], [8, 0, 8], { material: shadeMat });
  return obj;
}

export function airCon() {
  const m = new VoxModel();
  const X = 40, Y = 13, Z = 11;
  m.box(0, 0, 0, X, Y, Z, (x, y, z) => {
    if (y <= 3 && z === Z - 1 && x > 2 && x < X - 3) return y % 2 ? C.greyD : C.grey;
    if (y === Y - 1 && (x + z) % 2 === 0) return C.cream;
    return C.white;
  });
  m.box(3, 9, Z, 8, 11, Z + 1, C.pinkL);
  const obj = finish(m, [X, Y, Z], []);
  const led = new VoxModel(); led.box(0, 0, 0, 2, 1, 1, C.blue);
  const ledMat = lam({ emissive: 0x000000 });
  obj.parts.led = part(obj, led, [33, 7, Z], [0, 0, 0], { material: ledMat });
  const flap = new VoxModel(); flap.box(0, -1, 0, X - 6, 0, 3, C.grey);
  obj.parts.flap = part(obj, flap, [3, 0, Z - 3]);
  return obj;
}

export function radiator() {
  const m = new VoxModel();
  const X = 36, Y = 15, Z = 6;
  for (let x = 1; x < X - 1; x += 3) m.box(x, 2, 1, x + 2, Y - (x % 2), Z - 1, (bx, by) => (by > Y - 3 ? C.pinkL : C.white));
  m.box(0, 4, 2, X, 6, 4, C.pink); m.box(0, 11, 2, X, 12, 4, C.pink);
  m.box(2, 0, 2, 4, 2, 4, C.greyD); m.box(X - 4, 0, 2, X - 2, 2, 4, C.greyD);
  m.box(X - 2, 6, 1, X, 9, 5, C.honeyD);
  const mat = lam({ emissive: 0x000000 });
  return finish(m, [X, Y, Z], [[0, 0, 0, X, Y, Z]], { material: mat });
}

export function wallPanel() {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 12, 1, (x, y) => (x === 0 || y === 0 || x === 13 || y === 11 ? C.creamD : C.white));
  m.box(4, 1, 1, 10, 2, 2, C.pinkD);
  return finish(m, [14, 12, 1], []);
}

export function foodStation() {
  const m = new VoxModel();
  // bowl
  m.ellipsoid(10, 2.5, 12, 7, 3.2, 7, (x, y, z, dx, dy, dz) => {
    const inner = (dx * dx + dz * dz) < 0.55 && y >= 2;
    if (inner) return undefined;
    return y === 4 ? C.pinkL : (x + z) % 5 === 0 ? C.white : C.pink;
  });
  m.box(5, 0, 7, 15, 1, 17, C.pinkD);
  // feeder tower
  m.box(18, 0, 2, 30, 2, 14, C.lilacD);
  m.box(19, 2, 3, 21, 26, 5, C.lilac); m.box(27, 2, 3, 29, 26, 5, C.lilac);
  m.box(19, 2, 11, 21, 26, 13, C.lilac); m.box(27, 2, 11, 29, 26, 13, C.lilac);
  m.box(18, 26, 2, 30, 28, 14, C.lilacD);
  m.box(20, 14, 4, 28, 26, 12, (x, y, z) => (x === 20 || x === 27 || z === 4 || z === 11 ? C.glass : (y < 23 && (x * 7 + y * 3 + z) % 4 ? (((x + y + z) % 3) ? C.honey : C.honeyD) : undefined)));
  m.box(20, 10, 6, 28, 14, 10, C.lilacD);
  // chute
  m.box(15, 9, 10, 20, 11, 13, C.lilacD); m.box(14, 7, 10, 16, 10, 13, C.lilacD);
  m.box(22, 28, 7, 26, 30, 9, C.pink);
  const obj = finish(m, [30, 30, 18], [[3, 0, 5, 17, 5, 19], [18, 0, 2, 30, 28, 14]]);
  const food = new VoxModel();
  for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) {
    const dx = (x + 0.5 - 4.5) / 4.5, dz = (z + 0.5 - 4.5) / 4.5;
    if (dx * dx + dz * dz > 1) continue;
    food.set(x, 0, z, (x + z) % 3 ? C.honey : C.honeyD);
    if ((x * 5 + z * 3) % 4 === 0 && dx * dx + dz * dz < 0.5) food.set(x, 1, z, C.honeyD);
  }
  obj.parts.food = part(obj, food, [10, 2, 12], [4.5, 0, 4.5]);
  const flap = new VoxModel(); flap.box(0, 0, 0, 2, 1, 4, C.pinkD);
  obj.parts.flap = part(obj, flap, [14, 9, 10]);
  return obj;
}

export function cabinet() {
  const m = new VoxModel();
  m.box(0, 0, 0, 24, 13, 12, (x, y, z) => (z === 11 && (y === 6 || x === 12) ? C.creamD : C.cream));
  m.box(5, 9, 12, 7, 10, 13, C.pinkD); m.box(17, 9, 12, 19, 10, 13, C.pinkD);
  m.box(5, 3, 12, 7, 4, 13, C.pinkD); m.box(17, 3, 12, 19, 4, 13, C.pinkD);
  return finish(m, [24, 13, 12], [[0, 0, 0, 24, 13, 12]]);
}

export function boombox() {
  const m = new VoxModel();
  m.box(0, 0, 0, 22, 11, 7, (x, y, z) => (y >= 9 ? C.greyD : C.white));
  m.box(8, 3, 7, 14, 7, 8, C.lilac);   // cassette window
  m.box(9, 4, 8, 13, 6, 9, C.dark);
  m.box(3, 11, 2, 5, 15, 4, C.greyD); m.box(17, 11, 2, 19, 15, 4, C.greyD); m.box(3, 14, 2, 19, 15, 4, C.greyD);
  m.box(7, 9, 7, 9, 10, 8, C.pink); m.box(13, 9, 7, 15, 10, 8, C.mint);
  const obj = finish(m, [22, 15, 7], []);
  for (const [name, cx] of [['spkL', 4], ['spkR', 18]]) {
    const s = new VoxModel();
    s.cylinder(0, 0, 3.5, 0, 1, (x, y, z) => (Math.hypot(x + 0.5, z + 0.5) > 2.4 ? C.pinkD : C.dark));
    const p = part(obj, s, [cx, 5.5, 7]);
    p.mesh.rotation.x = Math.PI / 2;
    obj.parts[name] = p;
  }
  return obj;
}

export function plant(seed = 3) {
  const m = new VoxModel();
  m.box(2, 0, 2, 12, 9, 12, (x, y) => (y === 8 ? C.pinkD : y === 3 ? C.pink : C.terracotta));
  m.box(3, 8, 3, 11, 9, 11, C.woodD);
  const r = rnd(seed);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + r(), len = 6 + r() * 6;
    for (let t = 0; t < len; t++) {
      const x = Math.round(7 + Math.cos(a) * t * 0.5), z = Math.round(7 + Math.sin(a) * t * 0.5), y = Math.round(9 + t * 1.3 - t * t * 0.04);
      m.box(x, y, z, x + 2, y + 1, z + 2, t > len - 3 ? C.greenD : C.green);
    }
  }
  return finish(m, [14, 26, 14], [[2, 0, 2, 12, 12, 12]]);
}

export function pictureFrame(canvas) {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 14, 1, (x, y) => (x === 0 || y === 0 || x === 15 || y === 13 ? C.honeyD : C.cream));
  const obj = finish(m, [16, 14, 1], []);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(14 * U, 12 * U), new THREE.MeshLambertMaterial({ map: tex }));
  plane.position.set(0, 7 * U, 0.5 * U + 0.002);
  obj.group.add(plane);
  return obj;
}

// ---------------------------------------------------------------- bedroom
export function bed() {
  const m = new VoxModel();
  const X = 44, Z = 50;
  m.box(0, 0, 0, X, 4, Z, C.woodL);
  for (const [x, z] of [[0, 0], [X - 3, 0], [0, Z - 3], [X - 3, Z - 3]]) m.box(x, 0, z, x + 3, 6, z + 3, C.wood);
  m.box(0, 4, 0, X, 26, 3, (x, y) => (y > 23 ? C.wood : C.white));
  // heart on the headboard
  const heart = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  heart.forEach((row, i) => [...row].forEach((ch, j) => { if (ch === 'X') m.set(19 + j, 21 - i, 3, C.pink); }));
  m.box(2, 4, 3, X - 2, 9, Z - 1, C.white);
  m.box(1, 9, 16, X - 1, 11, Z, (x, y, z) => (z < 20 ? C.white : ((Math.floor(x / 5) + Math.floor(z / 5)) % 2 ? C.pink : C.pinkL)));
  m.box(1, 4, Z - 1, X - 1, 11, Z, C.pinkD);
  m.box(0, 4, 18, 1, 11, Z, C.pinkD); m.box(X - 1, 4, 18, X, 11, Z, C.pinkD);
  m.box(4, 9, 4, 20, 13, 13, C.white); m.box(24, 9, 4, 40, 13, 13, C.pinkL);
  m.box(31, 11, 24, 37, 14, 30, C.lilac); // a plush bunny-ish lump
  m.ellipsoid(34, 15, 26, 2.5, 2, 2, C.lilac);
  return finish(m, [X, 26, Z], [[0, 0, 0, X, 11, Z], [0, 0, 0, X, 26, 3]]);
}

export function phone() {
  const m = new VoxModel();
  m.box(0, 0, 0, 5, 1, 9, C.lilacD);
  const obj = finish(m, [5, 2, 9], []);
  const scr = new VoxModel(); scr.box(0, 0, 0, 4, 1, 7, C.pinkL);
  obj.parts.screen = part(obj, scr, [0.5, 1, 1], [0, 0, 0], { material: lam({ emissive: 0x6a3a4a }) });
  return obj;
}

export function bedsideTable() {
  const m = new VoxModel();
  m.box(0, 0, 0, 16, 14, 14, (x, y, z) => (z === 13 && y === 7 ? C.creamD : C.cream));
  m.box(7, 10, 14, 9, 11, 15, C.pinkD);
  m.box(6, 14, 6, 10, 21, 10, C.cream);
  const obj = finish(m, [16, 30, 14], [[0, 0, 0, 16, 14, 14]]);
  const cap = new VoxModel();
  cap.ellipsoid(8, 2, 7, 7, 4.5, 7, (x, y, z, dx, dy) => (dy < -0.1 ? undefined : (x * 3 + z * 5) % 7 === 0 ? C.white : C.pink));
  obj.parts.shade = part(obj, cap, [8, 19, 7], [8, 0, 7], { material: lam({ emissive: 0x000000 }) });
  return obj;
}

export function desk() {
  const m = new VoxModel();
  const X = 38, Z = 18;
  m.box(0, 12, 0, X, 14, Z, C.white);
  m.box(1, 0, 1, 3, 12, 3, C.mintD); m.box(1, 0, Z - 3, 3, 12, Z - 1, C.mintD);
  m.box(24, 0, 1, X - 1, 12, Z - 1, (x, y, z) => (z === Z - 2 && (y === 4 || y === 8) ? C.mint : C.mintL));
  m.box(30, 10, Z - 1, 32, 11, Z, C.pinkD); m.box(30, 6, Z - 1, 32, 7, Z, C.pinkD);
  // pencil cup + tiny cactus
  m.box(3, 14, 3, 6, 18, 6, C.pink); m.box(4, 18, 4, 5, 21, 5, C.honey); m.box(5, 18, 3, 6, 20, 4, C.blue);
  m.box(31, 14, 3, 35, 17, 7, C.terracotta); m.box(32, 17, 4, 34, 22, 6, C.green);
  return finish(m, [X, 22, Z], [[0, 0, 0, X, 14, Z]]);
}

export function laptop(screenCanvas) {
  const m = new VoxModel();
  m.box(0, 0, 0, 14, 1, 10, C.grey);
  m.box(2, 1, 4, 12, 2, 8, C.white);
  m.box(5, 1, 8, 9, 2, 9, C.greyD);
  const obj = finish(m, [14, 12, 10], []);
  const lid = new VoxModel(); lid.box(0, 0, 0, 14, 10, 1, C.lilac); lid.box(6, 4, -1, 8, 6, 0, C.pinkL);
  const p = part(obj, lid, [0, 1, 1]);
  p.pivot.rotation.x = -0.25;
  const tex = new THREE.CanvasTexture(screenCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(12.4 * U, 8.4 * U), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(7 * U, 5 * U, U + 0.003);
  p.pivot.add(scr);
  obj.parts.lid = p; obj.parts.screen = scr; obj.parts.screenTex = tex;
  return obj;
}

export function chair() {
  const m = new VoxModel();
  for (const [x, z] of [[1, 1], [11, 1], [1, 11], [11, 11]]) m.box(x, 0, z, x + 2, 8, z + 2, C.wood);
  m.box(0, 8, 0, 14, 10, 14, C.wood);
  m.box(1, 10, 1, 13, 12, 13, C.pink);
  m.box(0, 10, 0, 14, 24, 2, (x, y) => (y > 21 ? C.wood : y % 4 === 0 ? C.woodD : C.wood));
  return finish(m, [14, 24, 14], [[0, 0, 0, 14, 12, 14]]);
}

export function wheel() {
  const m = new VoxModel();
  m.box(0, 0, 0, 30, 2, 12, C.lilacD);
  m.box(1, 2, 2, 3, 16, 4, C.lilacD); m.box(27, 2, 2, 29, 16, 4, C.lilacD);
  m.box(1, 15, 2, 29, 16, 4, C.lilacD);
  const obj = finish(m, [30, 30, 12], [[0, 0, 0, 30, 28, 12]]);
  const ring = new VoxModel();
  const R = 13;
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) {
    const d = Math.hypot(x + 0.5, y + 0.5);
    for (let z = 0; z < 8; z++) {
      const rim = d > R - 2 && d <= R && (z === 0 || z === 7);
      const tread = d > R - 1.2 && d <= R && z % 2 === 1;
      const spoke = (z === 0) && d < R - 1 && (Math.abs(x + 0.5) < 1 || Math.abs(y + 0.5) < 1);
      if (rim) ring.set(x, y, z, C.lilac);
      else if (tread) ring.set(x, y, z, C.pinkL);
      else if (spoke) ring.set(x, y, z, C.white);
    }
  }
  obj.parts.ring = part(obj, ring, [15, 15, 6], [0, 0, 4]);
  return obj;
}

export function wardrobe() {
  const m = new VoxModel();
  m.box(0, 0, 0, 36, 42, 14, (x, y, z) => {
    if (z === 13 && (x === 17 || x === 18)) return C.creamD;
    if (z === 13 && (y === 2 || y === 40 || x === 1 || x === 34)) return C.creamD;
    return C.cream;
  });
  m.box(0, 42, 0, 36, 44, 14, C.pinkL);
  m.box(15, 20, 14, 16, 24, 15, C.pinkD); m.box(20, 20, 14, 21, 24, 15, C.pinkD);
  m.box(4, 44, 3, 12, 50, 11, C.pink); m.box(5, 50, 4, 11, 51, 10, C.pinkL);
  m.box(22, 44, 4, 32, 47, 10, C.mint);
  return finish(m, [36, 51, 14], [[0, 0, 0, 36, 44, 14]]);
}

export function wallClock() {
  const m = new VoxModel();
  for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) {
    const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
    if (d > 6) continue;
    m.set(x, y, 0, d > 5 ? C.pink : C.white);
  }
  m.box(6, 6, 1, 7, 10, 2, C.dark); m.box(6, 6, 1, 9, 7, 2, C.dark);
  return finish(m, [12, 12, 2], []);
}

// ---------------------------------------------------------------- outside
export function door() {
  const m = new VoxModel();
  const X = 32, Y = 48;
  m.box(0, 0, 0, X, Y, 3, (x, y, z) => {
    const edge = x < 2 || x >= X - 2 || y < 2 || y >= Y - 2;
    if (edge) return C.pinkD;
    if (y > 30 && y < 44) {
      const X2 = (x + 0.5 - 16) / 6, Z2 = -(y + 0.5 - 37) / 6 + 0.2;
      if (Math.pow(X2 * X2 + Z2 * Z2 - 1, 3) - X2 * X2 * Z2 * Z2 * Z2 < 0) return z === 1 ? C.glass : undefined;
    }
    if ((y === 10 || y === 24) && x > 4 && x < X - 4) return C.pinkD;
    return z === 2 && y % 6 === 0 ? C.pinkL : C.pink;
  });
  m.box(25, 20, 3, 28, 23, 4, C.gold); m.box(25, 20, -1, 28, 23, 0, C.gold);
  const group = new THREE.Group();
  const mesh = modelMesh(m, { origin: [0, 0, 1.5] });
  group.add(mesh);
  return { group, size: [X, Y, 3], boxes: [], parts: {}, mesh };
}

export function sign(canvas) {
  const m = new VoxModel();
  m.box(14, 0, 2, 18, 22, 4, C.woodD);
  m.box(0, 16, 1, 32, 34, 5, (x, y) => (x === 0 || x === 31 || y === 16 || y === 33 ? C.woodD : C.wood));
  m.box(2, 34, 2, 6, 37, 4, C.pink); m.box(26, 34, 2, 30, 37, 4, C.lilac);
  const obj = finish(m, [32, 37, 6], [[12, 0, 1, 20, 34, 5]]);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(29 * U, 15 * U), new THREE.MeshLambertMaterial({ map: tex }));
  plane.position.set(0, 25 * U, 2 * U + 0.01);
  obj.group.add(plane);
  return obj;
}

export function lantern() {
  const m = new VoxModel();
  m.box(6, 0, 6, 10, 2, 10, C.greyD);
  m.box(7, 2, 7, 9, 26, 9, C.white);
  m.box(4, 26, 4, 12, 27, 12, C.white); m.box(4, 34, 4, 12, 36, 12, C.pink); m.box(6, 36, 6, 10, 37, 10, C.pinkL);
  for (const [x, z] of [[4, 4], [11, 4], [4, 11], [11, 11]]) m.box(x, 27, z, x + 1, 34, z + 1, C.white);
  const obj = finish(m, [16, 37, 16], [[6, 0, 6, 10, 30, 10]]);
  const glow = new VoxModel(); glow.box(0, 0, 0, 6, 7, 6, C.honey);
  obj.parts.glow = part(obj, glow, [8, 27, 8], [3, 0, 3], { material: lam({ emissive: 0x000000 }) });
  return obj;
}

export function bench() {
  const m = new VoxModel();
  for (const x of [2, 34]) { m.box(x, 0, 2, x + 3, 8, 4, C.woodD); m.box(x, 0, 8, x + 3, 8, 10, C.woodD); m.box(x, 8, 1, x + 3, 22, 3, C.woodD); }
  m.box(0, 8, 2, 40, 10, 11, (x) => (x % 5 === 4 ? C.woodD : C.wood));
  m.box(0, 13, 1, 40, 15, 3, C.wood); m.box(0, 18, 1, 40, 20, 3, C.wood);
  return finish(m, [40, 22, 12], [[0, 0, 0, 40, 10, 12], [0, 0, 0, 40, 22, 3]]);
}

export function mailbox() {
  const m = new VoxModel();
  m.box(6, 0, 6, 9, 16, 9, C.woodD);
  m.box(1, 16, 2, 14, 24, 14, (x, y, z) => (z === 13 && y < 22 && x > 2 && x < 12 ? C.pinkD : C.pink));
  m.box(2, 24, 2, 13, 25, 14, C.pinkL);
  m.box(14, 18, 4, 15, 26, 5, C.greyD); m.box(14, 24, 5, 15, 26, 9, C.honey);
  return finish(m, [16, 26, 16], [[1, 0, 2, 14, 25, 14]]);
}

export function flowerBox(w = 30, seed = 2) {
  const m = new VoxModel();
  m.box(0, 0, 0, w, 6, 6, (x, y) => (y === 5 ? C.woodL : x % 6 === 0 ? C.woodD : C.wood));
  const r = rnd(seed);
  const cols = [C.pink, C.lilac, C.honey, C.white, C.pinkD, C.blue];
  for (let x = 2; x < w - 1; x += 3) {
    const h = 6 + Math.floor(r() * 4);
    m.box(x, 6, 2, x + 1, h, 3, C.greenD);
    const c = cols[Math.floor(r() * cols.length)];
    m.box(x - 1, h, 1, x + 2, h + 2, 4, c); m.set(x, h + 1, 4, C.honey);
    m.box(x + 1, 6, 3, x + 2, 8, 4, C.green);
  }
  return finish(m, [w, 12, 6], []);
}

export function railing(len) {
  const m = new VoxModel();
  for (let z = 0; z <= len - 2; z += 12) m.box(0, 0, z, 2, 14, z + 2, C.woodD);
  m.box(0, 12, 0, 2, 14, len, C.wood); m.box(0, 6, 0, 2, 7, len, C.wood);
  return finish(m, [2, 14, len], [[0, 0, 0, 2, 14, len]]);
}

export function rock(seed = 1) {
  const m = new VoxModel();
  const r = rnd(seed);
  m.ellipsoid(8, 2, 8, 6 + r() * 2, 4 + r() * 2, 5 + r() * 2, (x, y, z) => ((x + y * 2 + z) % 4 ? C.grey : C.greyD));
  return finish(m, [16, 8, 16], [[2, 0, 2, 14, 6, 14]]);
}

export function cloud(seed) {
  const g = new THREE.Group();
  const r = rnd(seed);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a8a96, transparent: true, opacity: 0.92 });
  const n = 3 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const w = 4 + Math.floor(r() * 8), d = 3 + Math.floor(r() * 6);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), mat);
    b.position.set(i * 3 - n * 1.5 + r() * 2, 0, r() * 4 - 2);
    g.add(b);
  }
  return g;
}

export { finish, part, lam, U };
