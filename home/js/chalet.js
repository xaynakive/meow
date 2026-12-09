// The Swiss chalet: cream half-timbered walls, dusty-rose roof, lilac shutters, window boxes,
// chimney smoke and a lantern. The roof and front wall fade away (dollhouse cutaway) when Pearl is inside;
// they keep casting shadows so the lamps matter indoors.
import * as THREE from 'three';
import { toon, box, mesh } from './look.js';

const COL = {
  cream: '#f6e5c4', timber: '#6b4234', roof: '#cf6a7d', roofD: '#a94f66', ridge: '#8f4258', shutter: '#9a80d8',
  trim: '#fff4e2', stone: '#b4a6c2', door: '#d55a77', chimney: '#b8a2b4', floorL: '#d49a62', floorS: '#e2ad7f',
  blush: '#f4b9c9', sage: '#cfe3c4', wood: '#8b5a3c', flower: '#ff5c9e',
};
const Y0 = 4, Y1 = 8;

export function createChalet(scene) {
  const base = new THREE.Group(), front = new THREE.Group(), roof = new THREE.Group();
  scene.add(base, front, roof);
  const fadeMats = [], cache = new Map();
  const mat = (g, color) => {
    const k = g.id + color;
    if (!cache.has(k)) { const m = toon(color, g === base ? {} : { transparent: true }); cache.set(k, m); if (g !== base) fadeMats.push(m); }
    return cache.get(k);
  };
  const bx = (g, color, w, h, d, x, y, z) => { const m = box(w, h, d, mat(g, color), x, y, z); g.add(m); return m; };

  // ---- floors with plank lines
  const floors = [bx(base, COL.floorL, 12, 0.3, 14, 32.5, 3.86, 23.5), bx(base, COL.floorS, 8, 0.3, 14, 42.5, 3.86, 23.5)];
  for (let x = 27.5; x < 46; x += 1) bx(base, x < 38.5 ? '#bf8552' : '#cf9a6c', 0.05, 0.02, 13.6, x, 4.015, 23.5).castShadow = false;

  // ---- walls (with holes for windows and doors)
  function run(g, dir, fixed, a0, a1, holes, color = COL.cream, t = 1) {
    const cuts = [a0, a1, ...holes.flatMap((h) => [h.a, h.b])].sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      const s = cuts[i], e = cuts[i + 1]; if (e - s < 1e-4) continue;
      const mid = (s + e) / 2, h = holes.find((o) => mid > o.a && mid < o.b);
      for (const [y0, y1] of h ? [[Y0, h.y0], [h.y1, Y1]] : [[Y0, Y1]]) {
        if (y1 - y0 < 1e-3) continue;
        if (dir === 'x') bx(g, color, e - s, y1 - y0, t, mid, (y0 + y1) / 2, fixed);
        else bx(g, color, t, y1 - y0, e - s, fixed, (y0 + y1) / 2, mid);
      }
    }
  }
  const BACK = [{ a: 30, b: 36, y0: 5, y1: 7.4 }, { a: 40, b: 42.5, y0: 5, y1: 7.4 }];
  const FRONT_WIN = [{ a: 27.6, b: 29.8, y0: 5, y1: 7.2 }, { a: 34.4, b: 36.6, y0: 5, y1: 7.2 }, { a: 40.4, b: 42.6, y0: 5, y1: 7.2 }];
  const DOORH = { a: 31, b: 33, y0: 4, y1: 7 };
  const WEST = [{ a: 19, b: 21.5, y0: 5, y1: 7.2 }];
  const EAST = [{ a: 24, b: 26.5, y0: 5, y1: 7.2 }];
  run(base, 'x', 16.5, 26, 47, BACK);
  run(front, 'x', 30.5, 26, 47, [...FRONT_WIN, DOORH]);
  run(base, 'z', 26.5, 17, 30, WEST);
  run(base, 'z', 46.5, 17, 30, EAST);
  run(base, 'z', 38.5, 17, 30, [{ a: 22, b: 24, y0: 4, y1: 7 }]);
  // studio accent walls, living room sage back wall
  run(base, 'x', 17.02, 39, 46, [BACK[1]], COL.blush, 0.04);
  run(base, 'z', 45.98, 17, 30, EAST, COL.blush, 0.04);
  run(base, 'x', 17.02, 27, 38, [BACK[0]], COL.sage, 0.04);

  // ---- half-timbering on the outside
  const T = 0.17;
  const beamX = (g, z, x0, x1, y) => bx(g, COL.timber, x1 - x0, T, T, (x0 + x1) / 2, y, z);
  const beamZ = (g, x, z0, z1, y) => bx(g, COL.timber, T, T, z1 - z0, x, y, (z0 + z1) / 2);
  const postX = (g, z, x) => bx(g, COL.timber, T, Y1 - Y0, T, x, (Y0 + Y1) / 2, z);
  const postZ = (g, x, z) => bx(g, COL.timber, T, Y1 - Y0, T, x, (Y0 + Y1) / 2, z);
  const braceX = (g, z, x0, x1) => {
    const len = Math.hypot(x1 - x0, 3.3), ang = Math.atan2(3.3, x1 - x0);
    for (const s of [1, -1]) { const m = bx(g, COL.timber, len, T, T, (x0 + x1) / 2, 6.1, z); m.rotation.z = s * ang; }
  };
  beamX(front, 31.07, 26, 31, 4.45); beamX(front, 31.07, 33, 47, 4.45); beamX(front, 31.07, 26, 47, 7.9);
  for (const x of [26.08, 30.45, 33.6, 37.5, 39.5, 43.9, 46.92]) postX(front, 31.07, x);
  braceX(front, 31.07, 37.5, 39.5);
  beamX(base, 15.93, 26, 47, 4.45); beamX(base, 15.93, 26, 47, 7.9);
  for (const x of [26.08, 29.2, 37, 39.3, 43.4, 46.92]) postX(base, 15.93, x);
  braceX(base, 15.93, 37, 39.3);
  for (const [x, zs] of [[25.93, [16.1, 23.5, 30.9]], [47.07, [16.1, 23.5, 30.9]]]) {
    beamZ(base, x, 16, 31, 4.45); beamZ(base, x, 16, 31, 7.9);
    for (const z of zs) postZ(base, x, z);
  }
  // stone plinth
  bx(base, COL.stone, 21.2, 0.4, 0.15, 36.5, 4.2, 15.9);
  bx(front, COL.stone, 5.1, 0.4, 0.15, 28.5, 4.2, 31.08); bx(front, COL.stone, 14.1, 0.4, 0.15, 40.05, 4.2, 31.08);
  bx(base, COL.stone, 0.15, 0.4, 15, 25.9, 4.2, 23.5); bx(base, COL.stone, 0.15, 0.4, 15, 47.1, 4.2, 23.5);

  // ---- windows: glass, sills, lilac shutters, glow at night
  const glassB = new THREE.MeshLambertMaterial({ color: '#cfeaf5', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const glassF = glassB.clone();
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffc879', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const glows = [];
  function windowAt(g, axis, fixed, h, out) {
    const w = h.b - h.a, hh = h.y1 - h.y0, mid = (h.a + h.b) / 2, my = (h.y0 + h.y1) / 2;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), g === front ? glassF : glassB);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), glowMat);
    if (axis === 'x') {
      glass.position.set(mid, my, fixed); glow.position.set(mid, my, fixed + out * 0.53);
      bx(g, COL.trim, w + 0.4, 0.16, 0.34, mid, h.y0 - 0.06, fixed + out * 0.6);
      bx(g, COL.trim, w + 0.3, 0.14, 0.2, mid, h.y1 + 0.08, fixed + out * 0.55);
      bx(g, COL.trim, 0.1, hh, 0.12, mid, my, fixed + out * 0.52);
      for (const sx of [h.a - 0.36, h.b + 0.36]) bx(g, COL.shutter, 0.56, hh, 0.1, sx, my, fixed + out * 0.58);
    } else {
      glass.rotation.y = glow.rotation.y = Math.PI / 2;
      glass.position.set(fixed, my, mid); glow.position.set(fixed + out * 0.53, my, mid);
      bx(g, COL.trim, 0.34, 0.16, w + 0.4, fixed + out * 0.6, h.y0 - 0.06, mid);
      bx(g, COL.trim, 0.2, 0.14, w + 0.3, fixed + out * 0.55, h.y1 + 0.08, mid);
      for (const sz of [h.a - 0.36, h.b + 0.36]) bx(g, COL.shutter, 0.1, hh, 0.56, fixed + out * 0.58, my, sz);
    }
    g.add(glass); base.add(glow); glows.push(glow);
  }
  for (const h of BACK) windowAt(base, 'x', 16.5, h, -1);
  for (const h of FRONT_WIN) windowAt(front, 'x', 30.5, h, 1);
  for (const h of WEST) windowAt(base, 'z', 26.5, h, -1);
  for (const h of EAST) windowAt(base, 'z', 46.5, h, 1);
  // window boxes with pink flowers
  const flowerMat = mat(front, COL.flower);
  const fgeo = new THREE.IcosahedronGeometry(0.17, 0);
  for (const h of FRONT_WIN) {
    const mid = (h.a + h.b) / 2;
    bx(front, COL.wood, h.b - h.a + 0.2, 0.34, 0.42, mid, h.y0 - 0.32, 31.3);
    for (let i = 0; i < 6; i++) { const f = mesh(fgeo, i % 2 ? flowerMat : mat(front, '#3f8f4f')); f.position.set(h.a + 0.2 + i * ((h.b - h.a - 0.4) / 5), h.y0 - 0.05 + (i % 2) * 0.08, 31.3); front.add(f); }
  }

  // ---- roof
  const th = Math.atan2(4.5, 8.5), L = Math.hypot(8.5, 4.5) + 0.35;
  const roofMat = mat(roof, COL.roof), roofDMat = mat(roof, COL.roofD), ridgeMat = mat(roof, COL.ridge);
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(36.5, 10.1, side < 0 ? 19.25 : 27.75);
    g.rotation.x = side < 0 ? -th : th;
    g.add(box(23, 0.45, L, roofMat, 0, 0, 0));
    for (const k of [-0.34, -0.1, 0.14, 0.38]) g.add(box(23.06, 0.08, 0.32, roofDMat, 0, 0.25, k * L));
    roof.add(g);
  }
  roof.add(box(23.4, 0.36, 0.8, ridgeMat, 36.5, 12.5, 23.5));
  const tri = new THREE.Shape([new THREE.Vector2(-16, 8), new THREE.Vector2(-31, 8), new THREE.Vector2(-23.5, 12.35)]);
  const gg = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }); gg.rotateY(Math.PI / 2);
  for (const [x, out] of [[26, -1], [46, 1]]) {
    const m = mesh(gg, mat(roof, COL.cream)); m.position.x = x; roof.add(m);
    const ox = x + (out < 0 ? -0.07 : 1.07);
    roof.add(box(T, T, 15, mat(roof, COL.timber), ox, 8.15, 23.5));
    roof.add(box(T, 4.1, T, mat(roof, COL.timber), ox, 10.2, 23.5));
    // little round gable window
    const gw = new THREE.Mesh(new THREE.CircleGeometry(0.55, 10), glowMat);
    gw.position.set(ox + out * 0.02, 10.1, 21.9); gw.rotation.y = out * Math.PI / 2; base.add(gw); glows.push(gw);
    const gwf = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 10), mat(roof, COL.trim)); gwf.position.copy(gw.position); gwf.rotation.y = gw.rotation.y; roof.add(gwf);
  }
  // chimney + smoke
  bx(roof, COL.chimney, 1.3, 3.4, 1.3, 43, 11.7, 19.5);
  bx(roof, '#8f7a8f', 1.55, 0.3, 1.55, 43, 13.5, 19.5);
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(8, 8, 7, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; return t; })();
  const puffs = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: '#f3ecf6' })); scene.add(s); puffs.push({ s, age: i / 7 }); }

  // ---- door
  const door = new THREE.Group();
  door.position.set(31, 4, 30.95);
  door.add(box(2, 3, 0.16, toon(COL.door), 1, 1.5, 0));
  door.add(box(0.16, 0.16, 0.12, toon('#f3c45a'), 1.72, 1.45, 0.12));
  door.add(box(0.5, 0.5, 0.05, toon('#ffd7e3'), 1, 2.3, 0.1));
  scene.add(door);
  bx(front, COL.trim, 2.5, 0.22, 0.3, 32, 7.1, 31.12);
  bx(base, COL.stone, 3, 0.1, 1.1, 32, 4.0, 31.6);

  // ---- lantern by the door
  const lantern = new THREE.Group();
  lantern.add(box(0.1, 0.1, 0.45, toon('#3e3048'), 33.75, 6.7, 31.25));
  lantern.add(box(0.5, 0.12, 0.5, toon('#3e3048'), 33.75, 6.55, 31.48));
  const lampMat = new THREE.MeshBasicMaterial({ color: '#f0dcb8' });
  lantern.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.36), lampMat)).position.set(33.75, 6.2, 31.48);
  lantern.add(box(0.44, 0.08, 0.44, toon('#3e3048'), 33.75, 5.93, 31.48));
  scene.add(lantern);
  const lanternLight = new THREE.PointLight('#ffc46e', 0, 9, 1.4); lanternLight.position.set(33.75, 6.1, 31.9); scene.add(lanternLight);

  // ---- fading + per-frame
  let f = 1, fTarget = 1, doorOpen = 0, t = 0;
  function applyFade() {
    const vis = f > 0.02;
    for (const m of fadeMats) { m.opacity = f; m.depthWrite = f > 0.97; m.colorWrite = vis; }
    glassF.opacity = 0.22 * f; glassF.colorWrite = vis;
    door.visible = f > 0.5; lantern.visible = f > 0.3;
    for (const p of puffs) p.s.visible = f > 0.5;
  }
  function update(dt, { night, indoors, player }) {
    t += dt;
    fTarget = indoors ? 0 : 1;
    f += (fTarget - f) * Math.min(1, dt * 5);
    if (Math.abs(f - fTarget) < 0.004) f = fTarget;
    applyFade();
    const near = Math.hypot(player.x - 32, player.z - 30.8) < 2.5;
    doorOpen += ((near ? 1 : 0) - doorOpen) * Math.min(1, dt * 6);
    door.rotation.y = doorOpen * 1.6;
    glowMat.opacity = Math.min(1, night * 1.2) * f * 0.9;
    lampMat.color.set(night > 0.4 ? '#ffd27a' : '#efdcba');
    lanternLight.intensity = night * 6;
    for (const p of puffs) {
      p.age = (p.age + dt * 0.12) % 1;
      p.s.position.set(43 + Math.sin(p.age * 5 + t * 0.4) * 0.4 - p.age * 1.2, 13.8 + p.age * 4.5, 19.5);
      p.s.scale.setScalar(0.45 + p.age * 1.4);
      p.s.material.opacity = (1 - p.age) * 0.6 * f;
    }
  }
  function setCutaway(v) { f = fTarget = v; applyFade(); }
  function setSeason(s) {
    const w = s === 'winter';
    roofMat.color.set(w ? '#eef2fa' : COL.roof);
    roofDMat.color.set(w ? '#d4dcee' : COL.roofD);
    ridgeMat.color.set(w ? '#c6d0e6' : COL.ridge);
  }
  return { base, front, roof, door, floors, update, setCutaway, setSeason };
}
