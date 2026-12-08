// Voxel grid, block definitions and meshing (with Minecraft-style ambient occlusion).
import * as THREE from 'three';
import { T, tileUV } from './textures.js';

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, PLANKS: 6, PLANKS2: 7, PLASTER: 8, ROOF: 9,
  LOG: 10, LEAVES: 11, GLASS: 12, PATH: 13, CEILING: 14, TRIM: 15, HEDGE: 16, BRIDGE: 17, FOUNDATION: 18,
  RIDGE: 19, TILE: 20, BRICK: 21, OAK: 22, MARBLE: 23, ROCK: 24, SNOW: 25,
  // plants (cross-shaped, walk-through)
  F_PINK: 40, F_LILAC: 41, F_CREAM: 42, F_BLUE: 43, TUFT: 44, TALL: 45,
};

// kind: 'solid' (opaque), 'cutout' (alpha-tested, solid), 'glass', 'water', 'plant'
const DEF = {
  [B.GRASS]: { kind: 'solid', top: T.grassTop, side: T.grassSide, bottom: T.dirt },
  [B.DIRT]: { kind: 'solid', all: T.dirt },
  [B.STONE]: { kind: 'solid', all: T.stone },
  [B.SAND]: { kind: 'solid', all: T.sand },
  [B.WATER]: { kind: 'water' },
  [B.PLANKS]: { kind: 'solid', all: T.planks },
  [B.PLANKS2]: { kind: 'solid', all: T.planks2 },
  [B.PLASTER]: { kind: 'solid', all: T.plaster, wall: true },
  [B.ROOF]: { kind: 'solid', all: T.roof },
  [B.LOG]: { kind: 'solid', top: T.logTop, bottom: T.logTop, side: T.logSide },
  [B.LEAVES]: { kind: 'cutout', all: T.leaves },
  [B.GLASS]: { kind: 'glass', all: T.glass },
  [B.PATH]: { kind: 'solid', top: T.path, side: T.dirt, bottom: T.dirt },
  [B.CEILING]: { kind: 'solid', all: T.ceiling, bottom: T.ceiling, top: T.roof },
  [B.TRIM]: { kind: 'solid', all: T.trim },
  [B.HEDGE]: { kind: 'solid', all: T.hedge },
  [B.BRIDGE]: { kind: 'solid', all: T.bridge },
  [B.FOUNDATION]: { kind: 'solid', all: T.foundation },
  [B.RIDGE]: { kind: 'solid', all: T.roofRidge },
  [B.TILE]: { kind: 'solid', all: T.tile },
  [B.BRICK]: { kind: 'solid', all: T.brick },
  [B.OAK]: { kind: 'solid', all: T.oak },
  [B.MARBLE]: { kind: 'solid', all: T.marble },
  [B.ROCK]: { kind: 'solid', all: T.rock },
  [B.SNOW]: { kind: 'solid', top: T.snow, side: T.rock, bottom: T.rock },
  [B.F_PINK]: { kind: 'plant', all: T.flowerPink },
  [B.F_LILAC]: { kind: 'plant', all: T.flowerLilac },
  [B.F_CREAM]: { kind: 'plant', all: T.flowerCream },
  [B.F_BLUE]: { kind: 'plant', all: T.flowerBlue },
  [B.TUFT]: { kind: 'plant', all: T.tuft },
  [B.TALL]: { kind: 'plant', all: T.tallGrass },
};

export const kindOf = (b) => (b ? DEF[b]?.kind ?? 'solid' : 'air');
export const isSolid = (b) => { const k = kindOf(b); return k === 'solid' || k === 'cutout' || k === 'glass'; };
const occludes = (b) => kindOf(b) === 'solid';

export class Grid {
  constructor(w, h, d) {
    this.w = w; this.h = h; this.d = d;
    this.data = new Uint8Array(w * h * d);
    /** optional per-face texture override: (block, faceIndex, x, y, z) => tile | undefined */
    this.faceTex = null;
  }
  idx(x, y, z) { return (y * this.d + z) * this.w + x; }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  get(x, y, z) { return this.inside(x, y, z) ? this.data[this.idx(x, y, z)] : 0; }
  set(x, y, z, b) { if (this.inside(x, y, z)) this.data[this.idx(x, y, z)] = b; }
  fill(x0, y0, z0, x1, y1, z1, b) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, b);
  }
  solidAt(x, y, z) { return isSolid(this.get(Math.floor(x), Math.floor(y), Math.floor(z))); }
  /** highest solid block top at column (x,z) */
  top(x, z) { for (let y = this.h - 1; y >= 0; y--) if (isSolid(this.get(x, y, z))) return y + 1; return 0; }
}

// Face table (CCW, from the three.js voxel manual). face index: 0 -x, 1 +x, 2 -y, 3 +y, 4 -z, 5 +z
export const FACES = [
  { dir: [-1, 0, 0], c: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]], shade: 0.86 },
  { dir: [1, 0, 0], c: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]], shade: 0.86 },
  { dir: [0, -1, 0], c: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]], shade: 0.66 },
  { dir: [0, 1, 0], c: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]], shade: 1.0 },
  { dir: [0, 0, -1], c: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]], shade: 0.78 },
  { dir: [0, 0, 1], c: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]], shade: 0.78 },
];
const AO = [0.5, 0.68, 0.84, 1];

function aoFor(occ, x, y, z, f, cx, cy, cz) {
  const [dx, dy, dz] = f.dir;
  const bx = x + dx, by = y + dy, bz = z + dz;
  // two tangent axes
  const axes = dx !== 0 ? [1, 2] : dy !== 0 ? [0, 2] : [0, 1];
  const corner = [cx, cy, cz];
  const s = [0, 0, 0], t = [0, 0, 0];
  s[axes[0]] = corner[axes[0]] ? 1 : -1;
  t[axes[1]] = corner[axes[1]] ? 1 : -1;
  const a = occ(bx + s[0], by + s[1], bz + s[2]) ? 1 : 0;
  const b = occ(bx + t[0], by + t[1], bz + t[2]) ? 1 : 0;
  const c = occ(bx + s[0] + t[0], by + s[1] + t[1], bz + s[2] + t[2]) ? 1 : 0;
  return a && b ? 0 : 3 - (a + b + c);
}

class Buf {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.idx = []; }
  quad(verts, normal, uvs, colors, flip) {
    const n = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(...verts[i]); this.nrm.push(...normal);
      if (uvs) this.uv.push(...uvs[i]);
      this.col.push(...colors[i]);
    }
    if (flip) this.idx.push(n, n + 1, n + 3, n, n + 3, n + 2);
    else this.idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function tileFor(def, fi) {
  if (fi === 3) return def.top ?? def.all ?? def.side;
  if (fi === 2) return def.bottom ?? def.all ?? def.side;
  return def.side ?? def.all;
}

/**
 * Meshes the grid into opaque / cutout / glass / water / plant geometries, per layer.
 * `layerOf(x, y, z)` puts blocks into named layers (e.g. 'roof' so it can be hidden indoors);
 * faces are only culled against neighbours in the same layer, so hiding a layer never leaves holes.
 * Returns { [layer]: { solid, cutout, glass, water, plant } }.
 */
export function meshGrid(grid, layerOf = () => 'base') {
  const layers = {};
  const bufsFor = (name) => (layers[name] ??= { solid: new Buf(), cutout: new Buf(), glass: new Buf(), water: new Buf(), plant: new Buf() });
  const occ = (x, y, z) => occludes(grid.get(x, y, z));
  for (let y = 0; y < grid.h; y++) for (let z = 0; z < grid.d; z++) for (let x = 0; x < grid.w; x++) {
    const b = grid.get(x, y, z);
    if (!b) continue;
    const def = DEF[b]; if (!def) continue;
    const layer = layerOf(x, y, z);
    const out = bufsFor(layer);
    const kind = def.kind;
    if (kind === 'plant') { plantQuads(out.plant, x, y, z, def.all); continue; }
    if (kind === 'water') { waterFaces(out.water, grid, x, y, z); continue; }
    const buf = out[kind === 'solid' ? 'solid' : kind];
    for (let fi = 0; fi < 6; fi++) {
      const f = FACES[fi];
      const nx = x + f.dir[0], ny = y + f.dir[1], nz = z + f.dir[2];
      const nb = grid.get(nx, ny, nz);
      if (occludes(nb) && layerOf(nx, ny, nz) === layer) continue;
      if (kind === 'glass' && nb === b) continue;
      let tile = tileFor(def, fi);
      if (grid.faceTex) { const o = grid.faceTex(b, fi, x, y, z); if (o !== undefined) tile = o; }
      const [u0, v0, u1, v1] = tileUV(tile);
      const verts = [], uvs = [], cols = [], aos = [];
      for (const [cx, cy, cz, ux, uy] of f.c) {
        verts.push([x + cx, y + cy, z + cz]);
        uvs.push([ux ? u1 : u0, uy ? v1 : v0]);
        const ao = kind === 'glass' ? 3 : aoFor(occ, x, y, z, f, cx, cy, cz);
        aos.push(ao);
        const l = AO[ao] * f.shade;
        cols.push([l, l, l]);
      }
      buf.quad(verts, f.dir, uvs, cols, aos[0] + aos[3] > aos[1] + aos[2]);
    }
  }
  const result = {};
  for (const [name, o] of Object.entries(layers)) {
    result[name] = {};
    for (const k of Object.keys(o)) if (o[k].idx.length) result[name][k] = o[k].geometry();
  }
  return result;
}

function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function plantQuads(buf, x, y, z, tile) {
  const [u0, v0, u1, v1] = tileUV(tile);
  const j = hash3(x, y, z);
  const ox = x + 0.5 + (j - 0.5) * 0.3, oz = z + 0.5 + (hash3(z, x, y) - 0.5) * 0.3;
  const s = 0.42, h = 0.85 + j * 0.25;
  const col = [[0.85, 0.85, 0.85], [0.85, 0.85, 0.85], [1, 1, 1], [1, 1, 1]];
  const uvs = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]];
  for (const [ax, az] of [[1, 1], [1, -1]]) {
    buf.quad([
      [ox - ax * s, y, oz - az * s], [ox + ax * s, y, oz + az * s],
      [ox - ax * s, y + h, oz - az * s], [ox + ax * s, y + h, oz + az * s],
    ], [0, 1, 0], uvs, col, false);
  }
}

function waterFaces(buf, grid, x, y, z) {
  const above = grid.get(x, y + 1, z);
  const top = 0.82;
  if (kindOf(above) !== 'water') {
    buf.quad([[x, y + top, z + 1], [x + 1, y + top, z + 1], [x, y + top, z], [x + 1, y + top, z]], [0, 1, 0],
      [[x, z + 1], [x + 1, z + 1], [x, z], [x + 1, z]].map(([u, v]) => [u / 2, v / 2]), [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], false);
  }
}

/** A small model built from tiny voxels (1/16 block by default). */
export class VoxModel {
  constructor() { this.map = new Map(); }
  static key(x, y, z) { return ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512); }
  set(x, y, z, c) { if (c == null) this.map.delete(VoxModel.key(x, y, z)); else this.map.set(VoxModel.key(x, y, z), { x, y, z, c }); return this; }
  get(x, y, z) { return this.map.get(VoxModel.key(x, y, z)); }
  has(x, y, z) { return this.map.has(VoxModel.key(x, y, z)); }
  /** [x0,x1) etc. c is a colour int or (x,y,z)=>colour|null */
  box(x0, y0, z0, x1, y1, z1, c) {
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) {
      const col = typeof c === 'function' ? c(x, y, z) : c;
      if (col !== undefined) this.set(x, y, z, col);
    }
    return this;
  }
  ellipsoid(cx, cy, cz, rx, ry, rz, c) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          if (dx * dx + dy * dy + dz * dz <= 1) {
            const col = typeof c === 'function' ? c(x, y, z, dx, dy, dz) : c;
            if (col !== undefined) this.set(x, y, z, col);
          }
        }
    return this;
  }
  /** cylinder along y */
  cylinder(cx, cz, r, y0, y1, c) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      if (dx * dx + dz * dz <= r * r) for (let y = y0; y < y1; y++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    }
    return this;
  }
  /** recolour (or add a voxel in front of) the front-most voxel at (x, y) looking from +z */
  paintFront(x, y, c, protrude = false) {
    for (let z = 64; z >= -64; z--) {
      if (!this.has(x, y, z)) continue;
      this.set(x, y, protrude ? z + 1 : z, c);
      return z;
    }
    return null;
  }
  /** Builds a BufferGeometry, scaled by `unit`, with origin at `origin` (in voxel units). */
  geometry(unit = 1 / 16, origin = [0, 0, 0], jitter = 0.045) {
    const buf = new Buf();
    const occ = (x, y, z) => this.has(x, y, z);
    const col = new THREE.Color();
    for (const { x, y, z, c } of this.map.values()) {
      col.setHex(c);
      col.convertSRGBToLinear();
      const j = 1 + (hash3(x, y, z) - 0.5) * 2 * jitter;
      for (let fi = 0; fi < 6; fi++) {
        const f = FACES[fi];
        if (this.has(x + f.dir[0], y + f.dir[1], z + f.dir[2])) continue;
        const verts = [], cols = [], aos = [];
        for (const [cx, cy, cz] of f.c) {
          verts.push([(x + cx - origin[0]) * unit, (y + cy - origin[1]) * unit, (z + cz - origin[2]) * unit]);
          const ao = aoFor(occ, x, y, z, f, cx, cy, cz);
          aos.push(ao);
          const l = (0.5 + 0.5 * AO[ao]) * (0.7 + 0.3 * f.shade) * j;
          cols.push([col.r * l, col.g * l, col.b * l]);
        }
        buf.quad(verts, f.dir, null, cols, aos[0] + aos[3] > aos[1] + aos[2]);
      }
    }
    const g = buf.geometry();
    return g;
  }
}

/** Colours in VoxModel are sRGB hex; vertex colours are converted to linear for the renderer. */
export function modelMesh(model, opts = {}) {
  const { unit = 1 / 16, origin = [0, 0, 0], emissive = 0x000000, castShadow = true, material } = opts;
  const geo = model.geometry(unit, origin, opts.jitter);
  const mat = material ?? new THREE.MeshLambertMaterial({ vertexColors: true, emissive });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}
