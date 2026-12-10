// Procedural 16x16 pixel textures for every block, drawn into one atlas.
// Seasons redraw the grass, leaves and flowers tiles in place.
import * as THREE from 'three';

export const TILE = 16;
export const COLS = 8;
export const ROWS = 8;

// tile indices
export const T = {
  grassTop: 0, grassSide: 1, dirt: 2, stone: 3, sand: 4, planks: 5, planks2: 6, plaster: 7,
  roof: 8, logSide: 9, logTop: 10, leaves: 11, glass: 12, path: 13, wallMint: 14, wallBlush: 15,
  ceiling: 16, trim: 17, hedge: 18, bridge: 19, flowerPink: 20, flowerLilac: 21, flowerCream: 22,
  flowerBlue: 23, tuft: 24, tallGrass: 25, foundation: 26, roofRidge: 27, tile: 28, cloud: 29,
  brick: 30, oak: 31, wallWhite: 32, marble: 33, rock: 34, snow: 35,
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

const SEASON = {
  spring: { grass: ['#9fd38a', '#a8d892', '#94cc80', '#b3de9c'], side: '#9fd38a', leaves: ['#f7c1d3', '#f3aac3', '#fbd5e1', '#fff0f5', '#f0a0bb'], tall: '#8cc67a', tint: 'flowers' },
  summer: { grass: ['#8fcf7c', '#98d486', '#84c672', '#a6dc92'], side: '#8fcf7c', leaves: ['#9fd88f', '#8fcd80', '#b2e2a0', '#a6dc96', '#7fc274'], tall: '#7fbf6c', tint: 'flowers' },
  autumn: { grass: ['#c6cf86', '#bfc97e', '#d2d494', '#b8c47a'], side: '#c6cf86', leaves: ['#f6bd85', '#f2a978', '#f8d193', '#eea06f', '#fbe0a6'], tall: '#c2bf78', tint: 'muted' },
  winter: { grass: ['#f4f6fb', '#eef1f8', '#e6ebf4', '#fbfcff'], side: '#d9e2ea', leaves: ['#f1f4f9', '#e3e9f2', '#ffffff', '#dbe3ee', '#eef2f8'], tall: '#c9d6cf', tint: 'snow' },
};

function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }

function noiseTile(ctx, ox, oy, colors, seed, weights) {
  const r = rng(seed);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    let c = colors[0];
    const v = r();
    if (weights) { let acc = 0; for (let i = 0; i < colors.length; i++) { acc += weights[i]; if (v < acc) { c = colors[i]; break; } } }
    else c = pick(r, colors);
    px(ctx, ox + x, oy + y, c);
  }
}

const draw = {
  grassTop(ctx, ox, oy, s) {
    noiseTile(ctx, ox, oy, s.grass, 11, [0.45, 0.25, 0.18, 0.12]);
    if (s.tint === 'snow') { const r = rng(5); for (let i = 0; i < 6; i++) px(ctx, ox + (r() * 16 | 0), oy + (r() * 16 | 0), '#dfe7f1'); }
  },
  grassSide(ctx, ox, oy, s) {
    noiseTile(ctx, ox, oy, ['#c9a184', '#bf967a', '#d4ad90', '#b88f74'], 21);
    const r = rng(22);
    for (let x = 0; x < TILE; x++) {
      const d = 3 + (r() * 3 | 0);
      for (let y = 0; y < d; y++) px(ctx, ox + x, oy + y, pick(r, s.grass));
    }
  },
  dirt(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#c9a184', '#bf967a', '#d4ad90', '#b88f74'], 31); },
  stone(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#cbc7d3', '#c0bccb', '#d6d2de', '#b8b3c4'], 41); },
  sand(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#f4e4bf', '#eedaae', '#f8edcd', '#e8d3a3'], 51, [0.4, 0.3, 0.2, 0.1]); },
  planks(ctx, ox, oy, s, base = ['#f1d6ae', '#ebcd9f', '#f5ddb8'], line = '#dcb48a') {
    const r = rng(61);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, pick(r, base));
    for (let row = 0; row < 4; row++) {
      for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + row * 4 + 3, line);
      const cut = (row * 7 + 3) % 16;
      for (let y = 0; y < 3; y++) px(ctx, ox + cut, oy + row * 4 + y, line);
    }
  },
  planks2(ctx, ox, oy, s) { draw.planks(ctx, ox, oy, s, ['#f1dccb', '#ebd3bf', '#f6e4d6'], '#d9b9a5'); },
  plaster(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#fdf6ea', '#f8eedf', '#fff9f0'], 71, [0.55, 0.25, 0.2]); },
  roof(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const row = Math.floor(y / 4), off = (row % 2) * 2, cx = (x + off) % 4;
      let c = '#fbbccd';
      if (y % 4 === 3) c = '#eb9bb3';
      else if (cx === 0) c = '#f4a9bf';
      else if (y % 4 === 0) c = '#fdd3de';
      px(ctx, ox + x, oy + y, c);
    }
  },
  roofRidge(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, y % 5 === 4 ? '#e3dbe6' : (x + y) % 7 === 0 ? '#f3eef6' : '#fbf8fc');
  },
  logSide(ctx, ox, oy) {
    const r = rng(91);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, x % 4 === 1 ? '#a77a68' : pick(r, ['#bb8e7b', '#c39886', '#b48573']));
  },
  logTop(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      px(ctx, ox + x, oy + y, d > 6.5 ? '#b48573' : (Math.floor(d) % 2 ? '#e7c8a8' : '#d9b592'));
    }
  },
  leaves(ctx, ox, oy, s) {
    const r = rng(101);
    ctx.clearRect(ox, oy, TILE, TILE);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      if (r() < 0.14) continue;
      px(ctx, ox + x, oy + y, pick(r, s.leaves));
    }
  },
  glass(ctx, ox, oy) {
    ctx.clearRect(ox, oy, TILE, TILE);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const edge = x === 0 || y === 0 || x === 15 || y === 15;
      let c = edge ? 'rgba(255,255,255,0.95)' : 'rgba(205,234,245,0.32)';
      if (!edge && (x + y === 9 || x + y === 11 || x + y === 21)) c = 'rgba(255,255,255,0.7)';
      ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  },
  path(ctx, ox, oy) {
    const r = rng(121);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, '#d6c4a4');
    const stones = [[1, 1, 6, 5], [8, 0, 7, 6], [0, 7, 5, 4], [6, 7, 6, 5], [12, 7, 4, 4], [1, 12, 7, 4], [9, 13, 6, 3]];
    for (const [sx, sy, w, h] of stones) for (let y = sy; y < sy + h && y < 16; y++) for (let x = sx; x < sx + w && x < 16; x++) {
      const e = y === sy || x === sx;
      px(ctx, ox + x, oy + y, e ? '#f7ecd8' : pick(r, ['#efe2c8', '#e9dabd', '#f2e6cf']));
    }
  },
  wallMint(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = x % 8 < 4 ? '#d3ecdf' : '#c6e5d5';
      if ((x % 8 === 6) && y % 6 === 2) c = '#ffffff';
      px(ctx, ox + x, oy + y, c);
    }
  },
  wallBlush(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, (x + y) % 2 ? '#f9dfe6' : '#f8dae2');
    const heart = [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]];
    for (const [hx, hy] of heart) { px(ctx, ox + 2 + hx, oy + 2 + hy, '#f3b7c8'); px(ctx, ox + 10 + hx, oy + 10 + hy, '#f3b7c8'); }
  },
  ceiling(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, y % 8 === 7 ? '#efe3d2' : '#fff9f1');
  },
  trim(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#ffffff', '#f6f4fa', '#efedf5'], 141, [0.6, 0.3, 0.1]); },
  hedge(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#8fca8b', '#82bf80', '#9dd498', '#78b577', '#b6e0ae'], 151, [0.35, 0.25, 0.2, 0.12, 0.08]); },
  bridge(ctx, ox, oy, s) { draw.planks(ctx, ox, oy, s, ['#dcb68c', '#d3ab80', '#e4c098'], '#b98f68'); },
  foundation(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const row = Math.floor(y / 4), off = (row % 2) * 4;
      const mortar = y % 4 === 3 || (x + off) % 8 === 7;
      px(ctx, ox + x, oy + y, mortar ? '#cfc3cf' : ((x * 3 + y) % 5 ? '#e5dae3' : '#ddd1db'));
    }
  },
  tile(ctx, ox, oy) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, ((x >> 3) + (y >> 3)) % 2 ? '#fbeff2' : '#e7f3ee');
  },
  brick(ctx, ox, oy) {
    const r = rng(191);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const row = Math.floor(y / 4), off = (row % 2) * 4;
      const mortar = y % 4 === 3 || (x + off) % 8 === 7;
      px(ctx, ox + x, oy + y, mortar ? '#efe4dc' : pick(r, ['#dfa294', '#e4ab9c', '#d8988a', '#e9b5a6']));
    }
  },
  oak(ctx, ox, oy) {
    const r = rng(201);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const board = Math.floor(x / 4), seam = x % 4 === 3 || (y + board * 5) % 16 === 0;
      px(ctx, ox + x, oy + y, seam ? '#d6b896' : pick(r, ['#f0dcc0', '#ead3b4', '#f4e3ca', '#e6cdac']));
    }
  },
  wallWhite(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#fbf6f0', '#f7f1ea', '#fdfaf6'], 211, [0.5, 0.3, 0.2]); },
  marble(ctx, ox, oy) {
    const r = rng(221);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(ctx, ox + x, oy + y, (x * 2 + y * 3) % 13 === 0 || (x - y + 16) % 17 === 0 ? '#e4dfe8' : pick(r, ['#fbfaff', '#f6f4fa', '#ffffff']));
  },
  rock(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#a9a7c0', '#9e9bb6', '#b6b3cb', '#928fac'], 231); },
  snow(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#ffffff', '#f3f5fc', '#e8ecf7'], 241, [0.55, 0.3, 0.15]); },
  cloud(ctx, ox, oy) { noiseTile(ctx, ox, oy, ['#ffffff', '#fbfbff'], 161); },
  flower(ctx, ox, oy, s, petal, center) {
    ctx.clearRect(ox, oy, TILE, TILE);
    const stem = s.tall;
    for (let y = 8; y < 16; y++) px(ctx, ox + 7, oy + y, stem);
    px(ctx, ox + 6, oy + 12, stem); px(ctx, ox + 5, oy + 11, stem); px(ctx, ox + 8, oy + 13, stem); px(ctx, ox + 9, oy + 12, stem);
    if (s.tint === 'snow') { petal = '#ffffff'; }
    const p = [[7, 3], [6, 4], [8, 4], [5, 5], [9, 5], [6, 6], [8, 6], [7, 7], [6, 5], [8, 5], [7, 4], [7, 6]];
    for (const [x, y] of p) px(ctx, ox + x, oy + y, petal);
    px(ctx, ox + 7, oy + 5, center);
  },
  tuft(ctx, ox, oy, s) {
    ctx.clearRect(ox, oy, TILE, TILE);
    const r = rng(171);
    for (let i = 0; i < 7; i++) {
      const x = 2 + (r() * 12 | 0), h = 3 + (r() * 5 | 0);
      for (let y = 0; y < h; y++) px(ctx, ox + x, oy + 15 - y, y > h - 2 ? s.grass[3] : s.tall);
    }
  },
  tallGrass(ctx, ox, oy, s) {
    ctx.clearRect(ox, oy, TILE, TILE);
    const r = rng(181);
    for (let i = 0; i < 9; i++) {
      const x = 1 + (r() * 14 | 0), h = 6 + (r() * 9 | 0);
      for (let y = 0; y < h; y++) px(ctx, ox + x + (y > h * 0.6 && i % 2 ? 1 : 0), oy + 15 - y, y > h - 3 ? s.grass[2] : s.tall);
    }
  },
};

export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * COLS; canvas.height = TILE * ROWS;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  // crisp up close, smooth (no shimmer) far away; tiles sit on a 16-px grid so mips don't bleed
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;

  function paint(season = 'spring') {
    const s = SEASON[season] ?? SEASON.spring;
    const at = (i) => [(i % COLS) * TILE, Math.floor(i / COLS) * TILE];
    const muted = s.tint === 'muted';
    const jobs = {
      grassTop: draw.grassTop, grassSide: draw.grassSide, dirt: draw.dirt, stone: draw.stone, sand: draw.sand,
      planks: draw.planks, planks2: draw.planks2, plaster: draw.plaster, roof: draw.roof, logSide: draw.logSide,
      logTop: draw.logTop, leaves: draw.leaves, glass: draw.glass, path: draw.path, wallMint: draw.wallMint,
      wallBlush: draw.wallBlush, ceiling: draw.ceiling, trim: draw.trim, hedge: draw.hedge, bridge: draw.bridge,
      tuft: draw.tuft, tallGrass: draw.tallGrass, foundation: draw.foundation, roofRidge: draw.roofRidge, tile: draw.tile, cloud: draw.cloud,
      brick: draw.brick, oak: draw.oak, wallWhite: draw.wallWhite, marble: draw.marble, rock: draw.rock, snow: draw.snow,
    };
    for (const [name, fn] of Object.entries(jobs)) { const [x, y] = at(T[name]); fn(ctx, x, y, s); }
    const fl = [
      ['flowerPink', muted ? '#e9a7b3' : '#f59ab8', '#fff3c4'],
      ['flowerLilac', muted ? '#bfa9d6' : '#c7aef0', '#fff6d8'],
      ['flowerCream', muted ? '#f2d58f' : '#fff2b8', '#f5b06e'],
      ['flowerBlue', muted ? '#a9c3dc' : '#a9d7f6', '#ffffff'],
    ];
    for (const [name, petal, center] of fl) { const [x, y] = at(T[name]); draw.flower(ctx, x, y, s, petal, center); }
    tex.needsUpdate = true;
  }
  paint();
  return { canvas, texture: tex, paint };
}

/** UV rectangle for a tile index, inset a hair to avoid bleeding. */
export function tileUV(i) {
  const u0 = (i % COLS) / COLS, v1 = 1 - Math.floor(i / COLS) / ROWS;
  const e = 0.0005;
  return [u0 + e, v1 - 1 / ROWS + e, u0 + 1 / COLS - e, v1 - e];
}

/** Animated sparkly water, a tiling texture of its own. */
export function createWater() {
  const canvas = document.createElement('canvas');
  canvas.width = 32; canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  let frame = 0;
  function paint(night = false) {
    frame++;
    const r = rng(7 + frame);
    const base = night ? ['#33407a', '#3a4886', '#2e3a70'] : ['#5fb0c4', '#68b9cb', '#56a6bc'];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const wave = Math.sin((x + frame * 0.5) * 0.4 + y * 0.9) > 0.85;
      px(ctx, x, y, wave ? (night ? '#5b6cae' : '#9fdbe4') : base[(x * 7 + y * 3 + (y >> 2)) % 3]);
    }
    for (let i = 0; i < 4; i++) {
      const x = r() * 30 | 0, y = r() * 30 | 0;
      px(ctx, x, y, '#ffffff'); px(ctx, x + 1, y, night ? '#d5def5' : '#f2fdff'); px(ctx, x, y + 1, night ? '#d5def5' : '#f2fdff');
    }
    tex.needsUpdate = true;
  }
  paint();
  return { texture: tex, paint };
}

/** Small round particle sprites. */
export function spriteTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const ctx = c.getContext('2d');
  const shapes = {
    petal: { color: '#f7b7cc', dots: [[3, 1], [4, 1], [2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [3, 5]] },
    leaf: { color: '#f2ad78', dots: [[4, 1], [3, 2], [4, 2], [5, 2], [2, 3], [3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [5, 4], [3, 5], [2, 6]] },
    snow: { color: '#ffffff', dots: [[3, 2], [4, 2], [2, 3], [3, 3], [4, 3], [5, 3], [2, 4], [3, 4], [4, 4], [5, 4], [3, 5], [4, 5]] },
    spark: { color: '#fff6c9', dots: [[3, 1], [3, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [3, 4], [3, 5]] },
    air: { color: '#e9f8ff', dots: [[2, 3], [3, 3], [4, 3], [5, 3], [3, 4], [4, 4]] },
    heat: { color: '#ffd0a6', dots: [[3, 2], [4, 3], [3, 4], [4, 5]] },
    note: { color: '#c7aef0', dots: [[4, 0], [5, 0], [4, 1], [6, 1], [4, 2], [4, 3], [4, 4], [2, 4], [3, 4], [2, 5], [3, 5]] },
  };
  const s = shapes[kind] ?? shapes.spark;
  ctx.fillStyle = s.color;
  for (const [x, y] of s.dots) ctx.fillRect(x, y, 1, 1);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
