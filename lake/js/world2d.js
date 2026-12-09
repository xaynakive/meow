// meow home, 2D: a side-view pixel diorama on a Swiss cliff by a lake.
// Everything is drawn into a small low-res canvas and scaled up with crisp pixels.
// Sky, clouds, sea and mountains are painted per time of day; the meadow per season.

import { state } from './state.js';

// ---------------------------------------------------------------- helpers
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = (t) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.28 + noise(x * 4.3 + 3, y * 4.3 + 9) * 0.17;

// ---------------------------------------------------------------- palettes
// sky: top → mid → horizon; clouds: lit / mid / shadow; sea: near horizon → deep; tint multiplies the land
const TIME = {
  golden: { top: '#5d4f86', mid: '#b5678a', hor: '#f79a57', sun: '#ffe7a3', cl: '#ffb36b', cm: '#d9787a', cd: '#7b5486',
    sea0: '#e8885c', sea1: '#2f3a6c', sea2: '#1b2350', glint: '#ffd08a', mtn: '#8a5d8c', snow: '#f6b38c', tint: '#ffd6b0', shade: [255, 140, 90, 0.12], amb: 0.92, night: 0 },
  morning: { top: '#7fa2e0', mid: '#c5b6e6', hor: '#ffd2c2', sun: '#fff4dc', cl: '#ffffff', cm: '#f4d2dc', cd: '#a99cc9',
    sea0: '#e9c7d4', sea1: '#5f86c4', sea2: '#3c5a9c', glint: '#ffffff', mtn: '#9aa3d4', snow: '#ffffff', tint: '#ffeef0', shade: [255, 200, 225, 0.07], amb: 1, night: 0 },
  day: { top: '#3f8fe0', mid: '#73b6ee', hor: '#c8ecf8', sun: '#fffbe6', cl: '#ffffff', cm: '#e4f0fb', cd: '#a8c4e6',
    sea0: '#a6dcef', sea1: '#2f86c4', sea2: '#1c5f9a', glint: '#ffffff', mtn: '#7f9cc8', snow: '#ffffff', tint: '#ffffff', shade: [255, 255, 255, 0], amb: 1, night: 0 },
  night: { top: '#0b0b26', mid: '#1c1a48', hor: '#3f3374', sun: '#fff1d2', cl: '#4a4384', cm: '#302b62', cd: '#1d1a40',
    sea0: '#3a3270', sea1: '#161a44', sea2: '#0b0e2a', glint: '#c9cbff', mtn: '#2a2858', snow: '#7a78b8', tint: '#7476c0', shade: [16, 16, 62, 0.52], amb: 0.55, night: 1 },
};
const SEASON = {
  spring: { g: ['#1f5a4a', '#3f8f3c', '#79c23c', '#c3e35a'], fl: ['#ff8cba', '#e94f8e', '#ffd0e2'], tree: ['#2d6b45', '#4f9f3e', '#8fd04a'], dirt: ['#5c3a36', '#7a4c3e', '#3f2832'], tall: '#c9a24a' },
  summer: { g: ['#1d5a40', '#3b9a3c', '#86cf40', '#dcef6a'], fl: ['#ffd24f', '#ff8a4c', '#fff1a8'], tree: ['#24603e', '#3f9a3a', '#86cc44'], dirt: ['#5c3a36', '#7a4c3e', '#3f2832'], tall: '#e0b84a' },
  autumn: { g: ['#5a3a2a', '#a46a2c', '#d99d3a', '#f4d06a'], fl: ['#e85a3a', '#ff9a4a', '#ffd08a'], tree: ['#8a3a2a', '#d0662e', '#f2a640'], dirt: ['#4f3230', '#6a4236', '#36222a'], tall: '#e8b04a' },
  winter: { g: ['#6f7cb4', '#a8b6e4', '#dfe8ff', '#ffffff'], fl: ['#ff9ab8', '#c9b6f2', '#ffffff'], tree: ['#5a6aa4', '#a6b6e6', '#f2f6ff'], dirt: ['#4a3e5a', '#5e5070', '#2e263e'], tall: '#d6d8f2' },
};
const P = (p) => { const o = {}; for (const [k, v] of Object.entries(p)) o[k] = typeof v === 'string' ? hex(v) : Array.isArray(v) && typeof v[0] === 'string' ? v.map(hex) : v; return o; };
const SEASONP = Object.fromEntries(Object.entries(SEASON).map(([k, v]) => [k, P(v)]));
const TIMEP = Object.fromEntries(Object.entries(TIME).map(([k, v]) => [k, P(v)]));

// ---------------------------------------------------------------- world layout (world px)
export const WORLD_W = 760;
export const HOUSE = { x0: 250, x1: 462, wall: 66, door: 262 };
export const ROOMS = { x0: 262, x1: 452, divider: 366 };
export const OUT = { x0: 66, x1: 700 };

export function createWorld(canvas) {
  const main = canvas.getContext('2d');
  let ctx = main;
  const fg = document.createElement('canvas'), fgx = fg.getContext('2d');
  let W = 400, H = 240, GY = 180, HOR = 120;
  const bg = document.createElement('canvas'), bgx = bg.getContext('2d');
  const ground = document.createElement('canvas'), gx = ground.getContext('2d');
  let groundSeason = null;
  let cur = { ...TIMEP[state.time] }, from = null, to = null, blend = 1;
  let bgDirty = true, bgAge = 0, cloudDrift = 0;
  let t = 0;
  const stars = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 3), y: hash(i, 7), s: hash(i, 11) }));

  function resize(w, h, portrait) {
    H = portrait ? 300 : 236;
    W = Math.max(90, Math.round(H * w / h));
    canvas.width = W; canvas.height = H;
    GY = H - (portrait ? 96 : 58);      // feet line
    HOR = GY - (portrait ? 74 : 58);    // sea horizon
    bg.width = W; bg.height = H; fg.width = W; fg.height = H;
    bgDirty = true;
    return { W, H, GY };
  }

  function setTime(name, instant) {
    to = TIMEP[name]; from = { ...cur }; blend = instant ? 1 : 0;
    if (instant) cur = { ...to };
    bgDirty = true;
  }

  // ------------------------------------------------ sky, clouds, sun, sea (screen space, no parallax)
  function paintBg() {
    const img = bgx.createImageData(W, H), d = img.data;
    const sunX = W * 0.62, sunY = HOR - 6;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        let c;
        if (y < HOR) {
          const v = y / HOR;
          c = v < 0.55 ? mix(cur.top, cur.mid, v / 0.55) : mix(cur.mid, cur.hor, (v - 0.55) / 0.45);
          // banded dithering so gradients read as pixel art
          const band = ((x + y * 3) % 4 === 0) ? 0.04 : 0;
          c = mix(c, cur.hor, band * (1 - cur.night));
          // streaky clouds
          const n = fbm((x + cloudDrift) * 0.028, y * 0.11);
          const lim = 0.56 + (1 - v) * 0.06;
          if (n > lim && v < 0.93) {
            const lit = clamp((n - lim) * 9, 0, 1);
            const toward = 1 - clamp(Math.abs(x - sunX) / (W * 0.8), 0, 1);
            const under = v * 0.7 + toward * 0.4;
            c = lit > 0.55 ? mix(cur.cm, cur.cl, clamp(under, 0, 1)) : mix(cur.cd, cur.cm, clamp(under * 0.8, 0, 1));
          }
          // sun / moon glow
          const dx = x - sunX, dy = (y - sunY) * 1.4, r = Math.hypot(dx, dy);
          if (!cur.night) {
            if (r < 9) c = cur.sun;
            else if (r < 30) c = mix(c, cur.sun, (1 - r / 30) * 0.35);
          }
        } else {
          // sea
          const v = (y - HOR) / (H - HOR);
          c = v < 0.08 ? mix(cur.sea0, cur.sea1, v / 0.08) : mix(cur.sea1, cur.sea2, clamp((v - 0.08) / 0.6, 0, 1));
          const w = noise(x * 0.09, y * 0.6);
          if (w > 0.7) c = mix(c, cur.sea0, 0.35);
          // sun path
          const sx = Math.abs(x - sunX);
          const pathW = 4 + v * 26;
          if (sx < pathW && hash(Math.floor(x / 3), y) > 0.45 + v * 0.3) c = mix(c, cur.glint, (1 - sx / pathW) * (0.85 - v * 0.6));
        }
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    bgx.putImageData(img, 0, 0);
    // moon
    if (cur.night > 0.5) {
      bgx.fillStyle = rgb(cur.sun);
      const mx = Math.round(W * 0.74), my = Math.round(HOR * 0.28);
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 && (x + 3) * (x + 3) + (y + 2) * (y + 2) > 30) bgx.fillRect(mx + x, my + y, 1, 1);
    }
  }

  // ------------------------------------------------ mountains (slow parallax)
  function drawMountains(cam) {
    const off = cam * 0.12;
    for (let x = 0; x < W; x++) {
      const wx = x + off;
      const n = fbm(wx * 0.018, 3.3);
      const peak = Math.pow(n, 1.6) * 46 + noise(wx * 0.09, 1) * 4;
      const h = Math.round(peak * (HOR / 120));
      if (h <= 2) continue;
      const top = HOR - h;
      ctx.fillStyle = rgb(mix(cur.mtn, cur.hor, 0.35));
      ctx.fillRect(x, top, 1, h);
      const snowH = Math.max(0, Math.round(h - HOR * 0.22));
      if (snowH > 0) { ctx.fillStyle = rgb(mix(cur.snow, cur.hor, 0.2)); ctx.fillRect(x, top, 1, Math.min(snowH, 6 + (hash(Math.floor(wx), 4) * 3 | 0))); }
    }
  }

  // ------------------------------------------------ the meadow strip (world space, per season)
  const GROUND_DEPTH = 120, SURF = 14; // surface band above the feet line is drawn from y=GY-SURF/2
  function edgeAt(x) { // cliff edges at both ends
    const l = OUT.x0 - 14 + Math.round(noise(x * 0.2, 1) * 4), r = OUT.x1 + 14 - Math.round(noise(x * 0.2, 2) * 4);
    return x >= l && x <= r;
  }
  function paintGround() {
    const s = SEASONP[state.season];
    ground.width = WORLD_W; ground.height = GROUND_DEPTH;
    const img = gx.createImageData(WORLD_W, GROUND_DEPTH), d = img.data;
    for (let y = 0; y < GROUND_DEPTH; y++) for (let x = 0; x < WORLD_W; x++) {
      const i = (y * WORLD_W + x) * 4;
      const l = OUT.x0 - 14 + noise(x * 0.05, y * 0.05) * 10 - y * 0.05, r = OUT.x1 + 14 - noise(x * 0.05, y * 0.05 + 4) * 10 + y * 0.05;
      if (x < l || x > r) { d[i + 3] = 0; continue; }
      const bump = Math.round(noise(x * 0.35, 0) * 3);
      let c;
      if (y < bump) { d[i + 3] = 0; continue; }
      if (y < SURF + 2) {
        const n = fbm(x * 0.12, y * 0.3);
        c = n > 0.62 ? s.g[3] : n > 0.45 ? s.g[2] : s.g[1];
        if (y === bump) c = s.g[3];
        if (y > SURF - 2) c = s.g[0];
      } else {
        const n = fbm(x * 0.06, y * 0.16);
        c = n > 0.6 ? s.dirt[1] : n > 0.38 ? s.dirt[0] : s.dirt[2];
        // grassy overhang drips
        if (y < SURF + 6 && hash(x, 9) > 0.55 && y < SURF + 2 + hash(x, 5) * 6) c = s.g[0];
        // rock strata
        if ((y + Math.round(noise(x * 0.04, 2) * 6)) % 17 === 0) c = s.dirt[2];
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    gx.putImageData(img, 0, 0);
    groundSeason = state.season;
  }

  // flower clumps and tall grass placed along the meadow
  const decor = [];
  for (let x = OUT.x0 + 4; x < OUT.x1 - 4; x += 3) {
    const r = hash(x, 21);
    const inHouse = x > HOUSE.x0 - 4 && x < HOUSE.x1 + 4;
    if (inHouse) continue;
    if (r < 0.16) decor.push({ x, kind: 'clump', s: 4 + hash(x, 3) * 5 | 0, front: hash(x, 8) > 0.7 });
    else if (r < 0.42) decor.push({ x, kind: 'blade', s: 3 + hash(x, 4) * 6 | 0, front: hash(x, 6) > 0.6 });
  }
  const sparkles = Array.from({ length: 26 }, (_, i) => ({ x: OUT.x0 + hash(i, 31) * (OUT.x1 - OUT.x0), y: -4 - hash(i, 32) * 40, p: hash(i, 33) * 6 }));

  const s = () => SEASONP[state.season];
  function px(x, y, w, h, c) { ctx.fillStyle = typeof c === 'string' ? c : rgb(c); ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  function drawClump(sx, y, size, sp) {
    const fl = sp.fl, g = sp.g;
    for (let i = 0; i < size * 2; i++) {
      const a = hash(sx + i, 41), b = hash(sx, i + 44);
      const fx = sx + (a - 0.5) * size * 2.6, fy = y - 2 - b * size * 1.2;
      px(fx, fy + 2, 1, 3, g[0]);
      const c = i % 3 === 0 ? fl[1] : i % 3 === 1 ? fl[0] : fl[2];
      // tiny heart petals, like the meadow reference
      px(fx - 1, fy, 1, 1, c); px(fx + 1, fy, 1, 1, c); px(fx - 1, fy + 1, 3, 1, c); px(fx, fy + 2, 1, 1, c);
    }
  }
  function drawBlade(sx, y, h, sp, sway) {
    const c = state.season === 'winter' ? sp.g[2] : (h > 6 ? sp.g[2] : sp.g[1]);
    for (let k = 0; k < h; k++) px(sx + Math.round(sway * k / h), y - k, 1, 1, k > h - 2 ? sp.g[3] : c);
  }

  function drawTree(x, y, sp, big = 1) {
    const tr = sp.tree;
    px(x - 2, y - 26 * big, 4, 26 * big, [90, 58, 52]);
    px(x - 2, y - 26 * big, 1, 26 * big, [120, 80, 64]);
    const cx = x, cy = y - 34 * big, R = 17 * big;
    for (let yy = -R; yy <= R; yy++) for (let xx = -R - 4; xx <= R + 4; xx++) {
      const n = noise((x + xx) * 0.25, (yy) * 0.25);
      const d = Math.hypot(xx * 0.85, yy) / R + (n - 0.5) * 0.5;
      if (d > 1) continue;
      const light = (-(xx) * 0.4 - yy * 0.7) / R + n * 0.6;
      px(cx + xx, cy + yy, 1, 1, light > 0.55 ? tr[2] : light > 0.05 ? tr[1] : tr[0]);
    }
    // blossoms in spring
    if (state.season === 'spring') for (let i = 0; i < 18; i++) {
      const a = hash(x, i) * 6.28, r = hash(i, x) * R * 0.9;
      px(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 2, 1, sp.fl[i % 2]);
    }
  }

  // ------------------------------------------------ the house
  let glowRects = [];
  function drawHouseShell(y, inside, lightsGlow) {
    glowRects = [];
    const { x0, x1, wall } = HOUSE;
    const top = y - wall;
    const plaster = [246, 236, 220], plasterD = [222, 205, 190], wood = [122, 78, 60], woodL = [158, 104, 78], stone = [150, 140, 160];
    // stone base
    px(x0, y - 4, x1 - x0, 6, stone); for (let x = x0; x < x1; x += 5) px(x + (Math.floor((x - x0) / 5) % 2) * 2, y - 2, 3, 1, [120, 110, 136]);
    if (!inside) {
      px(x0, top, x1 - x0, wall - 4, plaster);
      // half-timbering
      px(x0, top, x1 - x0, 2, wood); px(x0, top + 30, x1 - x0, 2, wood);
      for (const bx of [x0, x0 + 52, x0 + 104, x0 + 156, x1 - 3]) px(bx, top, 3, wall - 4, wood);
      for (let k = 0; k < 28; k++) { px(x0 + 56 + k, top + 2 + k, 2, 1, wood); px(x0 + 152 - k, top + 2 + k, 2, 1, wood); }
      // windows with flower boxes + lilac shutters
      for (const wx of [x0 + 74, x0 + 120, x0 + 170]) {
        const glow = lightsGlow;
        const glass = glow > 0.05 ? mix(mix(cur.hor, cur.sea1, 0.3), [255, 214, 140], glow) : mix(cur.hor, cur.sea1, 0.35);
        px(wx - 1, top + 8, 18, 18, wood);
        px(wx, top + 9, 16, 16, glass);
        glowRects.push([wx, top + 9, 16, 16]);
        px(wx + 7, top + 9, 2, 16, wood); px(wx, top + 16, 16, 2, wood);
        px(wx + 2, top + 10, 3, 3, mix(glass, [255, 255, 255], 0.5));
        px(wx - 6, top + 8, 5, 18, [184, 160, 222]); px(wx + 17, top + 8, 5, 18, [184, 160, 222]);
        px(wx - 6, top + 8, 5, 1, [210, 192, 240]); px(wx + 17, top + 8, 5, 1, [210, 192, 240]);
        px(wx - 2, top + 26, 20, 4, wood);
        for (let k = 0; k < 9; k++) px(wx - 1 + k * 2, top + 23 + (k % 2), 2, 2, s().fl[k % 3]);
      }
      // door
      const dx = HOUSE.door;
      px(dx - 1, y - 36, 18, 33, wood);
      px(dx, y - 35, 16, 32, [150, 92, 70]);
      for (let k = 0; k < 4; k++) px(dx + 2 + k * 4, y - 33, 1, 28, [128, 78, 60]);
      px(dx + 4, y - 30, 8, 7, lightsGlow > 0.05 ? [255, 214, 140] : mix(cur.hor, cur.sea1, 0.4));
      glowRects.push([dx + 4, y - 30, 8, 7], [dx + 21, y - 33, 2, 4]);
      px(dx + 12, y - 18, 2, 2, [240, 200, 120]);
      px(dx - 3, y - 3, 22, 2, [200, 120, 140]); // doormat
      // lantern by the door, glows at dusk
      px(dx + 20, y - 34, 4, 6, [60, 50, 70]); px(dx + 21, y - 33, 2, 4, cur.night > 0.3 || state.time === 'golden' ? [255, 220, 140] : [200, 190, 170]);
    }
    // roof (always): overhang, rows of rose shingles, ridge
    const rTop = top - 40;
    for (let k = 0; k < 42; k++) {
      const ry = top - k, inset = Math.round(k * 2.6);
      const xa = x0 - 12 + inset, xb = x1 + 12 - inset;
      if (xb <= xa) break;
      const row = Math.floor(k / 4) % 2;
      for (let x = xa; x < xb; x++) {
        const tile = ((x + row * 3) % 6 === 0) || k % 4 === 0;
        px(x, ry, 1, 1, k < 2 ? [150, 70, 92] : tile ? [178, 86, 108] : [206, 116, 132]);
      }
    }
    px(x0 - 12, top + 1, x1 - x0 + 24, 2, [140, 62, 84]);
    // chimney + smoke
    px(x1 - 52, rTop + 6, 12, 22, [170, 150, 160]); px(x1 - 54, rTop + 4, 16, 3, [140, 120, 136]);
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.25 + i / 6) % 1;
      const sx = x1 - 46 + Math.sin(p * 6 + i) * 3 + p * 14, sy = rTop + 2 - p * 34;
      ctx.fillStyle = rgba(mix([255, 255, 255], cur.cm, 0.4), 0.55 * (1 - p));
      ctx.fillRect(Math.round(sx), Math.round(sy), 3 + Math.round(p * 3), 2 + Math.round(p * 2));
    }
    // attic round window
    const ax = (x0 + x1) / 2 - 6;
    px(ax, top - 26, 12, 12, wood); px(ax + 1, top - 25, 10, 10, lightsGlow > 0.05 ? [255, 214, 140] : mix(cur.hor, cur.sea1, 0.3));
    px(ax + 5, top - 25, 2, 10, wood); px(ax + 1, top - 21, 10, 2, wood);
    glowRects.push([ax + 1, top - 25, 10, 10]);
  }

  function drawInterior(y, items) {
    const { x0, x1, divider } = ROOMS;
    const top = y - HOUSE.wall;
    // back walls: cream with lilac stripes, wainscot
    for (let x = HOUSE.x0; x < HOUSE.x1; x++) {
      const stripe = (x % 8 < 1) ? [236, 222, 246] : [250, 242, 236];
      px(x, top, 1, HOUSE.wall - 4, stripe);
    }
    px(HOUSE.x0, y - 20, HOUSE.x1 - HOUSE.x0, 16, [214, 190, 214]);
    px(HOUSE.x0, y - 20, HOUSE.x1 - HOUSE.x0, 1, [190, 160, 196]);
    // ceiling beam + floor
    px(HOUSE.x0, top, HOUSE.x1 - HOUSE.x0, 4, [122, 78, 60]);
    for (let x = HOUSE.x0; x < HOUSE.x1; x += 10) px(x, y - 4, 9, 4, (x / 10) % 2 ? [176, 118, 86] : [160, 104, 76]);
    // side walls + divider with doorway
    px(HOUSE.x0, top, 6, HOUSE.wall, [196, 176, 168]); px(HOUSE.x1 - 6, top, 6, HOUSE.wall, [196, 176, 168]);
    px(divider, top, 4, 22, [196, 176, 168]);
    // back windows looking at the lake
    for (const [wx, ww] of [[x0 + 50, 34], [x0 + 128, 26]]) {
      px(wx - 2, top + 10, ww + 4, 26, [122, 78, 60]);
      for (let yy = 0; yy < 22; yy++) { const v = yy / 22; px(wx, top + 12 + yy, ww, 1, v < 0.7 ? mix(cur.mid, cur.hor, v / 0.7) : mix(cur.sea1, cur.sea2, (v - 0.7) / 0.3)); }
      px(wx + ww / 2 - 1, top + 12, 2, 22, [122, 78, 60]);
      px(wx - 4, top + 36, ww + 8, 3, [240, 228, 214]);
    }
    for (const it of items) if (it.inside && it.draw) it.draw(y);
  }

  // ------------------------------------------------ particles
  const parts = [];
  function emit(p) { parts.push({ life: 1, ...p }); }
  const weather = Array.from({ length: 60 }, (_, i) => ({ x: hash(i, 51) * 900, y: hash(i, 52) * 200, s: hash(i, 53) }));
  const flies = Array.from({ length: 16 }, (_, i) => ({ x: OUT.x0 + hash(i, 61) * (OUT.x1 - OUT.x0), y: hash(i, 62), p: hash(i, 63) * 6 }));

  // ------------------------------------------------ frame
  function update(dt) {
    t += dt;
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 2.2);
      const e = blend * blend * (3 - 2 * blend);
      for (const k of Object.keys(to)) cur[k] = k === 'shade' ? from[k].map((v, i) => v + (to[k][i] - v) * e) : Array.isArray(to[k]) ? mix(from[k], to[k], e) : from[k] + (to[k] - from[k]) * e;
      bgDirty = true;
    }
    bgAge += dt; cloudDrift += dt * 1.2;
    if (bgAge > 0.5) { bgAge = 0; bgDirty = true; }
    if (groundSeason !== state.season) paintGround();
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt / (p.dur || 1.2); p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
  }

  /**
   * draw everything. view = { cam, inside, items, cat, target, lightsGlow, heroX }
   */
  function render(view) {
    if (bgDirty) { paintBg(); bgDirty = false; }
    const { cam, inside } = view;
    const sp = s();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);
    // stars
    if (cur.night > 0.05) for (const st of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * (1 + st.s * 3) + st.s * 20);
      ctx.fillStyle = `rgba(255,246,220,${cur.night * tw * 0.9})`;
      ctx.fillRect(Math.round(st.x * W), Math.round(st.y * HOR * 0.8), 1, 1);
    }
    drawMountains(cam);
    // sea shimmer + sailboat (slow parallax)
    for (let i = 0; i < 40; i++) {
      const sx = Math.round((hash(i, 71) * W * 1.4 - cam * 0.2 + t * 3) % W + W) % W, sy = HOR + 2 + Math.round(hash(i, 72) * (GY - HOR + 40));
      const on = Math.sin(t * 2 + i) > 0.6;
      if (on) { ctx.fillStyle = rgba(cur.glint, 0.6); ctx.fillRect(sx, sy, 2 + (i % 3), 1); }
    }
    const bx = Math.round(((WORLD_W * 0.5 - cam * 0.25 + t * 1.5) % (W + 40) + W + 40) % (W + 40) - 20), by = HOR + 6;
    px(bx, by, 9, 2, mix(cur.sea2, [20, 20, 40], 0.4)); px(bx + 4, by - 9, 1, 9, [40, 30, 50]);
    for (let k = 0; k < 8; k++) px(bx + 5, by - 9 + k, Math.ceil(k * 0.6), 1, mix(cur.cl, [255, 255, 255], 0.3));

    // ---- the land layer, drawn on its own canvas so the time of day can tint just the land
    fgx.setTransform(1, 0, 0, 1, 0, 0); fgx.clearRect(0, 0, W, H);
    ctx = fgx;
    ctx.save();
    ctx.translate(-Math.round(cam), 0);

    // ground strip
    ctx.drawImage(ground, 0, GY - SURF / 2);

    // back decor
    const sway = Math.sin(t * 1.6);
    for (const d of decor) if (!d.front) {
      if (d.kind === 'clump') drawClump(d.x, GY - 2, d.s, sp);
      else drawBlade(d.x, GY - 2, d.s, sp, sway * (d.s / 6));
    }
    // golden tall grass at the cliff edges (like the sunset reference)
    for (const [a, b] of [[OUT.x0 - 10, OUT.x0 + 24], [OUT.x1 - 24, OUT.x1 + 10]]) for (let x = a; x < b; x += 2) {
      const h = 6 + Math.round(hash(x, 81) * 8);
      for (let k = 0; k < h; k++) px(x + Math.round(Math.sin(t * 1.3 + x * 0.2) * k / h * 1.5), GY - 1 - k, 1, 1, k > h - 3 ? mix(sp.tall, [255, 240, 200], 0.4) : sp.tall);
    }
    drawTree(212, GY, sp, 1.05);
    drawTree(500, GY, sp, 0.9);
    drawTree(640, GY, sp, 1.2);

    // outdoor props
    for (const it of view.items) if (!it.inside && it.draw && !inside) it.draw(GY);
    // the house
    if (inside) { drawInterior(GY, view.items); drawHouseShell(GY, true, view.lightsGlow); }
    else drawHouseShell(GY, false, view.lightsGlow);
    if (inside && view.cat) view.cat.draw(ctx, GY, t);

    // particles (heat, cold, notes, crumbs, sparkles)
    for (const p of parts) {
      ctx.fillStyle = rgba(p.c, Math.min(1, p.life * 1.5));
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w || 1, p.h || 1);
    }
    // front grass and flowers along the lip of the cliff
    if (!inside) for (const d of decor) if (d.front) {
      if (d.kind === 'clump') drawClump(d.x, GY + 9, d.s, sp);
      else drawBlade(d.x, GY + 9, d.s + 2, sp, sway * 1.4);
    }
    ctx.restore();
    const sh = inside ? cur.shade.map((v, i) => (i === 3 ? v * 0.55 : v)) : cur.shade;
    if (sh[3] > 0.005) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(${sh[0] | 0},${sh[1] | 0},${sh[2] | 0},${sh[3]})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
    ctx = main;
    ctx.drawImage(fg, 0, 0);
    // lit windows keep glowing through the dusk tint
    if (!inside && view.lightsGlow > 0.05) {
      ctx.save(); ctx.translate(-Math.round(cam), 0);
      for (const [x, y, w, h] of glowRects) {
        ctx.fillStyle = rgba([255, 214, 140], 0.85 * view.lightsGlow); ctx.fillRect(x, y, w, h);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, 22);
        g.addColorStop(0, rgba([255, 180, 110], 0.22 * view.lightsGlow)); g.addColorStop(1, rgba([255, 180, 110], 0));
        ctx.fillStyle = g; ctx.fillRect(x + w / 2 - 22, y + h / 2 - 22, 44, 44);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    // warm light pools inside at dusk/night
    if (inside && view.lightsGlow > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const L of view.lights) {
        const gx2 = L.x - cam, gy2 = GY + L.y;
        const g = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, L.r);
        g.addColorStop(0, rgba(L.c, 0.32 * view.lightsGlow)); g.addColorStop(1, rgba(L.c, 0));
        ctx.fillStyle = g; ctx.fillRect(gx2 - L.r, gy2 - L.r, L.r * 2, L.r * 2);
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(-Math.round(cam), 0);
    // meadow sparkles (four-point stars)
    if (!inside) for (const k of sparkles) {
      const a = Math.sin(t * 1.4 + k.p);
      if (a < 0.4) continue;
      const c = rgba([255, 250, 230], (a - 0.4) * 1.6);
      ctx.fillStyle = c; const x = Math.round(k.x), y = Math.round(GY + k.y);
      ctx.fillRect(x, y, 1, 1);
      if (a > 0.8) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    }
    // weather in front
    if (!inside) {
      const sea = state.season;
      if (cur.night > 0.4 || sea === 'summer') for (const f of flies) {
        const fx = f.x + Math.sin(t * 0.7 + f.p) * 10, fy = GY - 6 - f.y * 30 + Math.sin(t * 1.3 + f.p * 2) * 4;
        const a = 0.5 + 0.5 * Math.sin(t * 3 + f.p * 4);
        ctx.fillStyle = rgba([255, 236, 150], a); ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
      for (const w of weather) {
        const fall = sea === 'winter' ? 14 : sea === 'summer' ? 0 : 9;
        if (!fall) continue;
        const wx = ((w.x + t * (6 + w.s * 6) + cam * 0.3) % 900) + cam - 70, wy = ((w.y + t * fall * (0.6 + w.s)) % (GY + 20)) - 10;
        const c = sea === 'winter' ? [255, 255, 255] : sea === 'autumn' ? sp.tree[2] : sp.fl[0];
        ctx.fillStyle = rgb(c);
        ctx.fillRect(Math.round(wx + Math.sin(t + w.s * 9) * 3), Math.round(wy), sea === 'winter' ? 1 : 2, 1);
      }
    }
    // target highlight: corner brackets
    if (view.target && view.target.box) {
      const b = view.target.box(GY), a = 0.6 + 0.4 * Math.sin(t * 5);
      ctx.fillStyle = rgba([255, 247, 230], a);
      const L = 3;
      for (const [cx, cy, sx, sy] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]]) {
        ctx.fillRect(Math.round(cx - (sx < 0 ? L : 0)), Math.round(cy - (sy < 0 ? 1 : 0)), L, 1);
        ctx.fillRect(Math.round(cx - (sx < 0 ? 1 : 0)), Math.round(cy - (sy < 0 ? L : 0)), 1, L);
      }
    }
    ctx.restore();
  }

  return {
    resize, setTime, update, render, emit, px, ctx,
    get W() { return W; }, get H() { return H; }, get GY() { return GY; }, get t() { return t; },
    get night() { return cur.night; },
    snapshot() { return canvas.toDataURL('image/jpeg', 0.9); },
  };
}

// ---------------------------------------------------------------- Mochi, the white cat (pixel sprite)
export function createCat2D(name) {
  const cat = { name, x: 340, tx: 340, mode: 'sit', timer: 2, face: 1, step: 0, petT: 0 };
  const W = [255, 252, 248], O = [150, 120, 196], PK = [255, 150, 186], EY = [60, 40, 80];
  function sprite(ctx, x, y, frame, sleeping) {
    const p = (dx, dy, w, h, c) => { ctx.fillStyle = `rgb(${c})`; ctx.fillRect(Math.round(x + dx * cat.face), y + dy, w, h); };
    const f = cat.face;
    const P = (dx, dy, w, h, c) => { ctx.fillStyle = `rgb(${c})`; ctx.fillRect(Math.round(f > 0 ? x + dx : x - dx - w), y + dy, w, h); };
    if (sleeping) {
      // a little loaf
      P(-7, -6, 14, 6, O); P(-6, -5, 12, 5, W); P(4, -9, 6, 5, O); P(5, -8, 4, 4, W);
      P(5, -10, 1, 2, O); P(8, -10, 1, 2, O); P(6, -6, 2, 1, EY); P(-9, -3, 3, 2, O);
      return;
    }
    const leg = frame % 2;
    // tail (up, curly)
    P(-9, -13, 2, 6, O); P(-8, -12, 1, 5, W); P(-10, -14, 2, 2, O);
    // body
    P(-7, -8, 13, 6, O); P(-6, -7, 11, 4, W);
    // legs
    P(-6 + leg, -2, 2, 2, O); P(-2 - leg, -2, 2, 2, O); P(2 + leg, -2, 2, 2, O); P(5 - leg, -2, 2, 2, O);
    // head
    P(3, -14, 9, 8, O); P(4, -13, 7, 6, W);
    P(3, -16, 2, 3, O); P(10, -16, 2, 3, O); P(4, -15, 1, 1, PK); P(10, -15, 1, 1, PK);
    // happy closed eyes + cheeks
    P(5, -11, 2, 1, EY); P(8, -11, 2, 1, EY); P(4, -9, 1, 1, PK); P(10, -9, 1, 1, PK);
  }
  cat.draw = (ctx, GY, t) => {
    const frame = cat.mode === 'walk' ? Math.floor(t * 8) : 0;
    sprite(ctx, cat.x, GY - 1, frame, cat.mode === 'sleep');
    if (cat.petT > 0) { ctx.fillStyle = 'rgb(255,150,186)'; const y = GY - 22 - (1 - cat.petT) * 8; ctx.fillRect(Math.round(cat.x - 1), Math.round(y), 1, 1); ctx.fillRect(Math.round(cat.x + 1), Math.round(y), 1, 1); ctx.fillRect(Math.round(cat.x - 1), Math.round(y + 1), 3, 1); ctx.fillRect(Math.round(cat.x), Math.round(y + 2), 1, 1); }
  };
  cat.update = (dt, { heroX, inside, hungry, bowlX, night }) => {
    cat.petT = Math.max(0, cat.petT - dt);
    cat.timer -= dt;
    if (hungry) { cat.tx = bowlX + 10; if (Math.abs(cat.x - cat.tx) < 1) cat.mode = 'beg'; }
    else if (cat.timer <= 0) {
      cat.timer = 3 + Math.random() * 5;
      const r = Math.random();
      if (night && r < 0.5) { cat.mode = 'sleep'; cat.tx = cat.x; }
      else if (inside && r < 0.45) cat.tx = clamp(heroX + (Math.random() < 0.5 ? -16 : 16), ROOMS.x0 + 10, ROOMS.x1 - 10);
      else if (r < 0.8) cat.tx = ROOMS.x0 + 12 + Math.random() * (ROOMS.x1 - ROOMS.x0 - 24);
      else { cat.mode = 'sit'; cat.tx = cat.x; }
    }
    const d = cat.tx - cat.x;
    if (Math.abs(d) > 1 && cat.mode !== 'sleep') { cat.mode = 'walk'; cat.face = d > 0 ? 1 : -1; cat.x += Math.sign(d) * Math.min(Math.abs(d), 22 * dt); }
    else if (cat.mode === 'walk') cat.mode = hungry ? 'beg' : 'sit';
  };
  cat.pet = () => { cat.petT = 1.2; if (cat.mode === 'sleep') cat.mode = 'sit'; };
  return cat;
}
