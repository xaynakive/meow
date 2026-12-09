// World layout: a cliff-top island in a Swiss lake, the chalet's rooms, and collision.
export const W = 72, D = 76, GROUND = 4;

export const LIVING = { x0: 27, x1: 38, y0: 4, y1: 8, z0: 17, z1: 30 };
export const BEDROOM = { x0: 39, x1: 46, y0: 4, y1: 8, z0: 17, z1: 30 };
export const HOUSE = { x0: 26, x1: 47, z0: 16, z1: 31 };
export const DOOR = { x: 31, z: 30, w: 2 };
export const SPAWN = { x: 32, y: GROUND, z: 45, yaw: 0 };

/** quick-travel spots for demos */
export const PLACES = {
  garden: { x: 32, z: 44, label: 'Garden' },
  living: { x: 32.5, z: 25.5, label: 'Living room' },
  studio: { x: 42.5, z: 25, label: 'Studio' },
  cliff: { x: 19, z: 21, label: 'Sunset cliff' },
};

export const inBox = (b, x, y, z) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1 && z >= b.z0 && z < b.z1;
export function roomAt(x, y, z) {
  if (inBox(LIVING, x, y, z)) return 'living';
  if (inBox(BEDROOM, x, y, z)) return 'bedroom';
  if (x >= 38 && x < 39 && z >= 22 && z < 24 && y >= 4 && y < 7) return 'living';
  if (x >= DOOR.x && x < DOOR.x + DOOR.w && z >= 30 && z < 31 && y < 7) return 'living';
  return null;
}

// ---- island shape
export const ISLAND = { cx: 36, cz: 38, rx: 30, rz: 28 };
export const islandR = (th) => 1 + 0.05 * Math.sin(3 * th + 0.6) + 0.035 * Math.sin(5 * th + 2.1) + 0.02 * Math.sin(9 * th);
export function inIsland(x, z, pad = 0) {
  const dx = (x - ISLAND.cx) / ISLAND.rx, dz = (z - ISLAND.cz) / ISLAND.rz;
  return Math.hypot(dx, dz) < islandR(Math.atan2(dz, dx)) - pad / ISLAND.rz;
}
export function islandPoints(n, scale = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2, r = islandR(th) * scale;
    pts.push([ISLAND.cx + Math.cos(th) * ISLAND.rx * r, ISLAND.cz + Math.sin(th) * ISLAND.rz * r]);
  }
  return pts;
}

// ---- collision: 1-unit cells (ground, island edge, chalet walls)
const H = 12;
const onIsland = new Uint8Array(W * D);
for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) onIsland[z * W + x] = inIsland(x + 0.5, z + 0.5, 0.4) ? 1 : 0;
const walls = new Uint8Array(W * D * H);
const wset = (x, y, z, v = 1) => { walls[(y * D + z) * W + x] = v; };
for (let y = 4; y < 8; y++) {
  for (let x = HOUSE.x0; x < HOUSE.x1; x++) { wset(x, y, HOUSE.z0); wset(x, y, HOUSE.z1 - 1); }
  for (let z = HOUSE.z0; z < HOUSE.z1; z++) { wset(HOUSE.x0, y, z); wset(HOUSE.x1 - 1, y, z); wset(38, y, z); }
}
for (let y = 4; y < 7; y++) {
  for (let x = DOOR.x; x < DOOR.x + DOOR.w; x++) wset(x, y, DOOR.z, 0);
  wset(38, y, 22, 0); wset(38, y, 23, 0);
}

export const grid = {
  solidAt(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    if (yi < 0) return true;
    if (xi < 0 || zi < 0 || xi >= W || zi >= D || !onIsland[zi * W + xi]) return yi < 16; // the cliff edge is a wall
    if (yi < GROUND) return true;
    if (yi < H && walls[(yi * D + zi) * W + xi]) return true;
    return false;
  },
};
