// The layout of the whole world as a voxel grid: garden, sea, pond, stream, hills and the cottage.
import { Grid, B } from './vox.js';
import { T } from './textures.js';

export const W = 72, H = 30, D = 76;
export const GROUND = 4; // walkable surface height on flat grass

// Interior rooms (air volumes), [x0, x1) etc.
export const LIVING = { x0: 27, x1: 38, y0: 4, y1: 8, z0: 17, z1: 30 };
export const BEDROOM = { x0: 39, x1: 46, y0: 4, y1: 8, z0: 17, z1: 30 };
export const HOUSE = { x0: 26, x1: 47, z0: 16, z1: 31 };
export const DOOR = { x: 31, z: 30, w: 2 };
export const SPAWN = { x: 32.0, y: GROUND, z: 61.5, yaw: 0 };

export const inBox = (b, x, y, z) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1 && z >= b.z0 && z < b.z1;
export function roomAt(x, y, z) {
  if (inBox(LIVING, x, y, z)) return 'living';
  if (inBox(BEDROOM, x, y, z)) return 'bedroom';
  if (x >= 38 && x < 39 && z >= 22 && z < 24 && y >= 4 && y < 7) return 'living';
  if (x >= DOOR.x && x < DOOR.x + DOOR.w && z >= 30 && z < 31 && y < 7) return 'living';
  return null;
}

function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(zf) + (a - b - c + d) * s(xf) * s(zf);
}
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

const POND = { x: 14, z: 47, rx: 7.5, rz: 6 };
const STREAM = { z0: 47, z1: 49, x0: 18, x1: 55 };
const PATH = { x0: 30, x1: 33, z0: 31, z1: 66 };
const BRIDGE = { x0: 29, x1: 34, z0: 46, z1: 50 };

export function inPond(x, z, pad = 0) {
  const dx = (x + 0.5 - POND.x) / (POND.rx + pad), dz = (z + 0.5 - POND.z) / (POND.rz + pad);
  return dx * dx + dz * dz <= 1;
}
const streamZ = (x) => Math.round(Math.sin(x * 0.18) * 1.2);
export function inStream(x, z, pad = 0) {
  if (x < STREAM.x0 || x > STREAM.x1) return false;
  const o = streamZ(x);
  return z >= STREAM.z0 + o - pad && z <= STREAM.z1 + o + pad;
}
const inPath = (x, z) => x >= PATH.x0 && x <= PATH.x1 && z >= PATH.z0 && z <= PATH.z1;

/** distance to the island's shore (soft, noisy coastline) */
export function shoreDist(x, z) {
  // a rounded, squircle-ish island with a wobbly coastline
  const dx = Math.abs(x + 0.5 - 36) / 36, dz = Math.abs(z + 0.5 - 42) / 33.5;
  const d = Math.pow(Math.pow(dx, 2.6) + Math.pow(dz, 2.6), 1 / 2.6);
  const wob = (vnoise(x * 0.09 + 4, z * 0.09 + 7) - 0.5) * 7 + (vnoise(x * 0.25, z * 0.25 + 3) - 0.5) * 2.5;
  return (1 - d) * 34 + wob;
}

/** terrain surface height (top of the highest ground block) */
export function terrainHeight(x, z) {
  const s = shoreDist(x, z);
  if (s < 1.5) return 1;               // sea floor
  if (s < 3.2) return 2;               // shallows
  if (s < 5) return 3;                 // wet sand, just under the waterline
  let h = GROUND;
  // a soft rise toward the island's middle-north, behind the cottage
  const n = vnoise(x * 0.16, z * 0.16) * 0.7 + vnoise(x * 0.4 + 9, z * 0.4) * 0.3;
  const knoll = smooth(14, 4, Math.hypot(x - 12, z - 18)) + smooth(12, 3, Math.hypot(x - 60, z - 16));
  h += Math.round(knoll * (2 + n * 3));
  return h;
}
export const isBeach = (x, z) => shoreDist(x, z) < 7.5;

export function buildWorld() {
  const g = new Grid(W, H, D);

  // ---- terrain ----
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const h = terrainHeight(x, z);
    for (let y = 0; y < h; y++) {
      let b = y === h - 1 ? B.GRASS : y < h - 3 ? B.STONE : B.DIRT;
      if (isBeach(x, z) && y >= h - 3) b = B.SAND;
      g.set(x, y, z, b);
    }
    for (let y = h; y <= 3; y++) g.set(x, y, z, B.WATER);
  }

  // ---- pond + stream ----
  for (let z = 30; z < 62; z++) for (let x = 2; x < 60; x++) {
    if (inPond(x, z)) {
      g.set(x, 1, z, B.SAND); g.set(x, 2, z, B.WATER); g.set(x, 3, z, B.WATER);
      if (!inPond(x, z, -2)) g.set(x, 2, z, B.SAND);
    } else if (inStream(x, z)) {
      g.set(x, 2, z, B.SAND); g.set(x, 3, z, B.WATER);
    } else if ((inPond(x, z, 1.2) || inStream(x, z, 1)) && terrainHeight(x, z) === GROUND) {
      g.set(x, 3, z, B.SAND);
    }
  }

  // ---- path + bridge ----
  for (let z = PATH.z0; z <= PATH.z1; z++) for (let x = PATH.x0; x <= PATH.x1; x++) {
    if (inStream(x, z) || inStream(x, z, 1)) continue;
    const top = terrainHeight(x, z);
    g.set(x, top - 1, z, B.PATH);
  }
  for (let z = BRIDGE.z0; z <= BRIDGE.z1; z++) for (let x = BRIDGE.x0; x <= BRIDGE.x1; x++) {
    g.set(x, 3, z, B.BRIDGE);
    if (z > BRIDGE.z0 && z < BRIDGE.z1) g.set(x, 2, z, B.WATER);
  }
  // little stepping path to the pond bench
  for (const [x, z] of [[29, 54], [28, 54], [27, 55], [26, 55], [25, 56], [24, 56], [23, 56]]) g.set(x, 3, z, B.PATH);

  // ---- cottage ----
  const { x0, x1, z0, z1 } = HOUSE; // walls on x0, x1-1, z0, z1-1
  const X1 = x1 - 1, Z1 = z1 - 1;
  // floor
  for (let z = z0; z <= Z1; z++) for (let x = x0; x <= X1; x++) {
    g.set(x, 2, z, B.FOUNDATION);
    g.set(x, 3, z, B.OAK);
    for (let y = 4; y < 30; y++) g.set(x, y, z, 0);
  }
  // walls
  for (let y = 4; y <= 7; y++) {
    for (let x = x0; x <= X1; x++) { g.set(x, y, z0, y === 4 ? B.FOUNDATION : B.PLASTER); g.set(x, y, Z1, y === 4 ? B.FOUNDATION : B.PLASTER); }
    for (let z = z0; z <= Z1; z++) { g.set(x0, y, z, y === 4 ? B.FOUNDATION : B.PLASTER); g.set(X1, y, z, y === 4 ? B.FOUNDATION : B.PLASTER); g.set(38, y, z, B.PLASTER); }
  }
  for (let z = z0; z <= Z1; z++) g.set(38, 3, z, B.FOUNDATION);
  for (const [x, z] of [[x0, z0], [X1, z0], [x0, Z1], [X1, Z1], [38, Z1], [38, z0]]) for (let y = 3; y <= 8; y++) g.set(x, y, z, B.TRIM);
  // ceiling
  for (let z = z0; z <= Z1; z++) for (let x = x0; x <= X1; x++) g.set(x, 8, z, B.CEILING);
  // eave trim
  for (let x = x0; x <= X1; x++) { g.set(x, 8, z0, B.TRIM); g.set(x, 8, Z1, B.TRIM); }
  for (let z = z0; z <= Z1; z++) { g.set(x0, 8, z, B.TRIM); g.set(X1, 8, z, B.TRIM); }

  // doorways
  for (let y = 4; y <= 6; y++) {
    for (let x = DOOR.x; x < DOOR.x + DOOR.w; x++) g.set(x, y, Z1, 0);
    for (let z = 22; z <= 23; z++) g.set(38, y, z, 0);
  }
  for (let x = DOOR.x - 1; x <= DOOR.x + DOOR.w; x++) g.set(x, 7, Z1, B.TRIM);
  g.set(38, 3, 22, B.OAK); g.set(38, 3, 23, B.OAK);
  for (let x = DOOR.x; x < DOOR.x + DOOR.w; x++) g.set(x, 3, Z1, B.PLANKS);

  // windows
  const win = (xa, xb, za, zb, ya = 5, yb = 6) => g.fill(xa, ya, za, xb, yb, zb, B.GLASS);
  win(30, 36, z0, z0, 5, 7);    // living: tall loft windows onto the lake
  for (let y = 5; y <= 7; y++) g.set(33, y, z0, B.TRIM); // mullion
  win(40, 42, z0, z0, 5, 7);    // studio window over the desk
  win(28, 29, Z1, Z1);          // living front
  win(34, 36, Z1, Z1);          // living front
  win(40, 42, Z1, Z1);          // bedroom front
  win(x0, x0, 19, 21);          // living west
  win(X1, X1, 24, 26);          // bedroom east

  // roof: stepped gable, ridge along x
  for (let k = 0; k <= 8; k++) {
    const y = 8 + k, za = z0 - 1 + k, zb = Z1 + 1 - k;
    for (let x = x0 - 1; x <= X1 + 1; x++) for (let z = za; z <= zb; z++) {
      const outer = z === za || z === zb;
      const gable = x === x0 || x === X1;
      if (k === 8) { g.set(x, y, z, B.RIDGE); continue; }
      if (x === x0 - 1 || x === X1 + 1) { if (outer) g.set(x, y, z, B.ROOF); continue; }
      if (outer) g.set(x, y, z, B.ROOF);
      else if (k > 0) g.set(x, y, z, gable ? B.PLASTER : B.ROOF);
    }
  }
  // round attic windows on the gables
  for (const x of [x0, X1]) { g.set(x, 12, 23, B.GLASS); g.set(x, 11, 23, B.GLASS); g.set(x, 12, 22, B.TRIM); g.set(x, 12, 24, B.TRIM); }
  // chimney
  for (let y = 11; y <= 17; y++) for (const [x, z] of [[43, 19], [44, 19], [43, 20], [44, 20]]) g.set(x, y, z, y === 17 ? B.TRIM : B.FOUNDATION);

  // porch step + hedges by the door
  for (let x = DOOR.x - 1; x <= DOOR.x + DOOR.w; x++) g.set(x, 3, z1, B.PATH);
  for (let x = x0 + 1; x <= X1 - 1; x++) {
    if (x >= PATH.x0 - 1 && x <= PATH.x1 + 1) continue;
    if (x % 6 === 0) g.set(x, 4, z1 + 1, B.HEDGE);
  }

  // ---- trees ----
  const trees = [[12, 24], [19, 22], [55, 21], [60, 33], [13, 61], [22, 60], [48, 61], [57, 55], [49, 38], [21, 35], [11, 38], [60, 22], [40, 54], [10, 50], [61, 46], [56, 43]];
  for (const [tx, tz] of trees) tree(g, tx, tz);

  // ---- flowers + grass ----
  for (let z = 13; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const h = g.top(x, z);
    const below = g.get(x, h - 1, z);
    if (below !== B.GRASS || g.get(x, h, z) !== 0) continue;
    const r = hash2(x * 3 + 1, z * 7 + 2);
    const nearHouse = z >= 31 && z <= 34 && x >= 25 && x <= 48 && !(x >= PATH.x0 - 1 && x <= PATH.x1 + 1);
    const nearPath = Math.abs(x - 31.5) < 5 && z > 34;
    const bed = vnoise(x * 0.22, z * 0.22) > 0.62;
    const pf = nearHouse ? 0.7 : nearPath ? 0.22 : bed ? 0.35 : 0.05;
    if (r < pf) {
      const t = hash2(x, z * 13);
      g.set(x, h, z, t < 0.34 ? B.F_PINK : t < 0.58 ? B.F_LILAC : t < 0.8 ? B.F_CREAM : B.F_BLUE);
    } else if (r < pf + 0.14) g.set(x, h, z, hash2(z, x) < 0.6 ? B.TUFT : B.TALL);
  }

  // per-face wallpaper inside the rooms
  g.faceTex = (b, fi, x, y, z) => {
    if (b !== B.PLASTER && b !== B.FOUNDATION && b !== B.TRIM) return undefined;
    const d = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]][fi];
    const nx = x + d[0] + 0.5, ny = y + d[1] + 0.5, nz = z + d[2] + 0.5;
    const room = roomAt(nx, ny, nz);
    if (!room) return undefined;
    if (b === B.TRIM) return T.trim;
    if (room === 'living' && z === HOUSE.z0 && fi === 5) return T.brick;          // exposed brick, north wall
    if (room === 'bedroom' && x === HOUSE.x1 - 1 && fi === 0) return T.wallBlush;  // accent wall behind the bed
    return T.wallWhite;
  };
  return g;
}

function tree(g, tx, tz) {
  const base = g.top(tx, tz);
  const r0 = hash2(tx, tz);
  const trunk = 4 + Math.round(r0 * 2);
  for (let y = base; y < base + trunk; y++) g.set(tx, y, tz, B.LOG);
  const cy = base + trunk;
  const rad = 2.6 + r0 * 0.8;
  for (let y = -2; y <= 3; y++) for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) {
    const ry = y < 0 ? rad * 0.75 : rad * 0.85;
    const d = (x * x) / (rad * rad) + (y * y) / (ry * ry) + (z * z) / (rad * rad);
    if (d > 1) continue;
    if (d > 0.7 && hash2(tx * 31 + x * 7 + y, tz * 17 + z * 5 + y * 3) < 0.35) continue;
    const X = tx + x, Y = cy + y, Z = tz + z;
    if (g.get(X, Y, Z) === 0 || g.get(X, Y, Z) >= 40) g.set(X, Y, Z, B.LEAVES);
  }
  // a couple of droopy blossom strands
  for (const [dx, dz] of [[3, 0], [-3, 1], [0, 3], [1, -3]]) {
    if (hash2(tx + dx, tz + dz) < 0.5) continue;
    for (let y = cy - 2; y >= cy - 3; y--) if (g.get(tx + dx, y, tz + dz) === 0) g.set(tx + dx, y, tz + dz, B.LEAVES);
  }
}

export const LAYOUT = { POND, STREAM, PATH, BRIDGE };

/** Cutaway layers: the roof/ceiling and the front wall hide while Pearl is indoors. */
export function layerOf(x, y, z) {
  const inFoot = x >= HOUSE.x0 - 1 && x <= HOUSE.x1 && z >= HOUSE.z0 - 1 && z <= HOUSE.z1;
  if (!inFoot) return 'base';
  if (y >= 8) return 'roof';
  if (z === HOUSE.z1 - 1 && y >= 4) return 'front';
  return 'base';
}
