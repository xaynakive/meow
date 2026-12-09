// Original pixel-art sprite sheets drawn in code: Pearl (hamster) and Mochi (cat).
// Pearl: pearl-white with an apricot back patch, pink ears, rosy cheeks, a lilac scarf and a frangipani.

function raster(w, h) {
  const px = new Array(w * h).fill(null);
  const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const r = {
    w, h,
    set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (inb(x, y)) px[y * w + x] = c; return r; },
    get(x, y) { return inb(x, y) ? px[y * w + x] : null; },
    ell(cx, cy, rx, ry, c, onlyFilled = false) {
      for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1 || (onlyFilled && !r.get(x, y))) continue;
        r.set(x, y, typeof c === 'function' ? c(dx, dy) : c);
      }
      return r;
    },
    rect(x0, y0, x1, y1, c) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) r.set(x, y, c); return r; },
    dots(list, c) { for (const [x, y] of list) r.set(x, y, c); return r; },
    outline(c) {
      const src = px.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inb(x + a, y + b) && src[(y + b) * w + x + a])) px[y * w + x] = c;
      }
      return r;
    },
    blit(ctx, ox, oy) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px[y * w + x]; if (c) { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); } }
    },
  };
  return r;
}

function sheet(frames, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size * frames.length; canvas.height = size;
  const ctx = canvas.getContext('2d');
  frames.forEach((f, i) => f.blit(ctx, i * size, 0));
  return canvas;
}

// ---------------------------------------------------------------- Pearl (40×40, 3/4 view facing right)
const PC = {
  out: '#4b2f66', fur: '#fffaf2', sh: '#e8daf0', hi: '#ffffff', patch: '#f6c38c', patchSh: '#e6a86c',
  ear: '#ff9cbd', cheek: '#ff83aa', eye: '#2a1c38', nose: '#ff6b98', mouth: '#b4567a',
  scarf: '#8d6be0', scarf2: '#b79ff7', paw: '#ffd0dd', petal: '#ffffff', fl: '#ffc93c',
};
function pearlFrame({ step = -1, blink = false, happy = false } = {}) {
  const r = raster(40, 40);
  const b = step === 1 || step === 3 ? -1 : 0;
  const Y = (v) => v + b;
  // feet
  let lf = 0, rf = 0, ll = 0, rl = 0;
  if (step === 0) { lf = -1.5; rf = 1.5; }
  if (step === 2) { lf = 1.5; rf = -1.5; }
  if (step === 1) rl = -1;
  if (step === 3) ll = -1;
  r.ell(14 + lf, 34.5 + ll, 3.3, 1.9, PC.paw);
  r.ell(25 + rf, 34.5 + rl, 3.3, 1.9, PC.paw);
  // round ears
  r.ell(12, Y(11.5), 3.7, 3.7, PC.fur); r.ell(27.5, Y(10.5), 3.7, 3.7, PC.fur);
  r.ell(12.2, Y(11.9), 2.1, 2.1, PC.ear); r.ell(27.6, Y(10.9), 2.1, 2.1, PC.ear);
  // soft round body with lilac shading
  r.ell(20, Y(22.5), 12.6, 11.4, (dx, dy) => (-dx * 0.35 + dy * 0.9 > 0.66 ? PC.sh : (-dx * 0.5 + dy < -0.85 ? PC.hi : PC.fur)));
  r.ell(9.4, Y(25.5), 3.3, 3.3, PC.fur); r.ell(31.4, Y(25), 3.2, 3.2, (dx, dy) => (dy > 0.3 ? PC.sh : PC.fur));
  // apricot patch across the back and crown
  r.ell(13, Y(16), 7.2, 4.6, (dx, dy) => (dy > 0.45 ? PC.patchSh : PC.patch), true);
  // eyes
  for (const ex of [22, 28]) {
    if (happy) r.dots([[ex - 1, Y(21)], [ex, Y(20)], [ex + 1, Y(21)]], PC.eye);
    else if (blink) r.rect(ex - 1, Y(21), ex + 1, Y(22), PC.eye);
    else { r.rect(ex - 1, Y(19), ex + 1, Y(22), PC.eye); r.set(ex, Y(19), PC.hi); }
  }
  // cheeks, nose, mouth
  r.rect(18, Y(23), 21, Y(24), PC.cheek); r.rect(29, Y(23), 32, Y(24), PC.cheek);
  r.set(25, Y(22), PC.nose);
  r.dots([[24, Y(24)], [26, Y(24)]], PC.mouth); r.set(25, Y(23), PC.mouth);
  // lilac scarf with a little tail
  for (let x = 6; x < 34; x++) for (const yy of [Y(28), Y(29)]) if (r.get(x, yy)) r.set(x, yy, x % 3 === 0 ? PC.scarf2 : PC.scarf);
  r.rect(10, Y(29), 13, Y(33), PC.scarf); r.rect(10, Y(32), 12, Y(33), PC.scarf2);
  // paws held in front
  r.ell(17, Y(31), 2.1, 1.6, PC.paw); r.ell(24.5, Y(31), 2.1, 1.6, PC.paw);
  // frangipani behind the ear
  r.dots([[30, Y(7)], [29, Y(8)], [31, Y(8)], [30, Y(9)], [32, Y(7)], [28, Y(7)]], PC.petal); r.set(30, Y(8), PC.fl);
  r.outline(PC.out);
  return r;
}
export const PEARL = { size: 40, frames: { idle: 0, blink: 1, walk0: 2, walk1: 3, walk2: 4, walk3: 5, happy: 6 }, n: 7, bottom: 3.5 / 40 };
export function pearlSheet() {
  return sheet([pearlFrame(), pearlFrame({ blink: true }), pearlFrame({ step: 0 }), pearlFrame({ step: 1 }), pearlFrame({ step: 2 }), pearlFrame({ step: 3 }), pearlFrame({ happy: true })], PEARL.size);
}
export function pearlPortrait(canvas, bg) {
  canvas.width = canvas.height = 40;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 40, 40);
  pearlFrame().blit(ctx, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------- Mochi (32×32)
const MC = { out: '#8b6fd1', fur: '#ffffff', sh: '#e7def6', ear: '#ff9cbd', cheek: '#ff8fb3', eye: '#3a2a4a', nose: '#ff7aa2', mouth: '#c9577f' };
function catSit({ meow = false, happy = false } = {}) {
  const r = raster(32, 32);
  r.ell(24.5, 27, 4, 2.2, MC.fur);                                       // tail curled round
  r.ell(16, 23, 7.5, 7, (dx, dy) => (dx * 0.4 + dy * 0.8 > 0.6 ? MC.sh : MC.fur));
  r.ell(16, 13.5, 7.5, 6.2, MC.fur);
  for (const [x0, dir] of [[10, 1], [22, -1]]) for (let i = 0; i < 4; i++) for (let k = 0; k <= i; k++) r.set(x0 + dir * k, 6 + i, MC.fur);
  r.dots([[11, 8], [11, 9], [12, 9], [21, 8], [21, 9], [20, 9]], MC.ear);
  for (const ex of [12, 20]) {
    if (happy) r.dots([[ex - 1, 14], [ex, 13], [ex + 1, 14]], MC.eye);
    else r.rect(ex, 13, ex + 1, 15, MC.eye);
  }
  r.dots([[9, 16], [10, 16], [22, 16], [23, 16]], MC.cheek);
  r.set(16, 15, MC.nose);
  if (meow) r.rect(15, 17, 18, 18, MC.mouth); else r.dots([[15, 16], [17, 16]], MC.mouth);
  r.ell(13, 29, 2, 1.3, MC.fur); r.ell(19, 29, 2, 1.3, MC.fur);
  r.outline(MC.out);
  return r;
}
function catWalk(step) {
  const r = raster(32, 32);
  r.ell(6.5, 15, 1.5, 3.6, MC.fur); r.ell(7.5, 19.5, 1.7, 2, MC.fur);   // tail up
  const legs = step ? [[9, 0], [12, 1], [19, 1], [22, 0]] : [[9, 1], [12, 0], [19, 0], [22, 1]];
  for (const [x, lift] of legs) r.rect(x, 23, x + 2, 29 - lift, MC.fur);
  r.ell(15, 21, 9, 5.2, (dx, dy) => (dy > 0.45 ? MC.sh : MC.fur));
  r.ell(24, 15, 5.8, 5.2, MC.fur);
  r.rect(21, 9, 23, 11, MC.fur); r.set(21, 8, MC.fur); r.rect(25, 9, 27, 11, MC.fur); r.set(26, 8, MC.fur);
  r.dots([[22, 10], [26, 10]], MC.ear);
  r.rect(26, 14, 27, 16, MC.eye);
  r.dots([[27, 18], [28, 18]], MC.cheek);
  r.set(29, 16, MC.nose);
  r.outline(MC.out);
  return r;
}
function catSleep() {
  const r = raster(32, 32);
  r.ell(8, 28, 5, 1.6, MC.fur);
  r.ell(16, 25, 11, 5.5, (dx, dy) => (dy > 0.4 ? MC.sh : MC.fur));
  r.ell(22, 21.5, 5.6, 4.6, MC.fur);
  r.dots([[19, 16], [19, 17], [20, 17], [25, 16], [25, 17], [24, 17]], MC.fur);
  r.dots([[19, 17], [25, 17]], MC.ear);
  r.dots([[21, 22], [22, 22], [24, 22], [25, 22]], MC.eye);
  r.dots([[20, 24], [26, 24]], MC.cheek);
  r.outline(MC.out);
  return r;
}
export const MOCHI = { size: 32, frames: { sit: 0, meow: 1, happy: 2, walk0: 3, walk1: 4, sleep: 5 }, n: 6, bottom: 2 / 32 };
export function mochiSheet() {
  return sheet([catSit(), catSit({ meow: true }), catSit({ happy: true }), catWalk(0), catWalk(1), catSleep()], MOCHI.size);
}
