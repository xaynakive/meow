// Mochi: a small white pixel cat. She wanders between favourite spots, follows Pearl,
// naps at night, begs at her bowl when hungry (state.hunger < 25) and purrs when petted.
import * as THREE from 'three';
import { state } from './state.js';
import { mochiSheet, MOCHI } from './sprites.js';

export const CAT_NAME = 'Mochi'; // rename the cat here

export function createCat(scene, world) {
  const tex = new THREE.CanvasTexture(mochiSheet());
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / MOCHI.n, 1);
  const mat = new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5, depthWrite: true });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, MOCHI.bottom);
  sprite.scale.set(1.15, 1.15, 1);
  sprite.userData.isCat = true;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), new THREE.MeshBasicMaterial({ color: 0x2a1840, transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.045; shadow.scale.set(1.4, 0.8, 1);
  const root = new THREE.Group();
  root.add(shadow, sprite);
  scene.add(root);

  const pos = new THREE.Vector3(33, 4, 23);
  let flip = false, speed = 0, perchY = 0, perchTarget = 0, vxLast = 0;
  let mode = 'idle', timer = 2, target = null, path = [], purr = 0, eating = 0, t = 0, meowAt = 0, meowShow = 0, stuck = 0;
  let seatedFrom = null;
  let onMeow = () => {}, onPurr = () => {};

  const R = 0.22, HH = 0.6;
  function hits(x, z) {
    const y = pos.y + 0.05;
    for (let by = Math.floor(y); by <= Math.floor(y + HH); by++)
      for (let bz = Math.floor(z - R); bz <= Math.floor(z + R); bz++)
        for (let bx = Math.floor(x - R); bx <= Math.floor(x + R); bx++) if (world.grid.solidAt(bx, by, bz)) return true;
    for (const c of world.colliders) if (x + R > c.min[0] && x - R < c.max[0] && z + R > c.min[2] && z - R < c.max[2] && y + HH > c.min[1] && y < c.max[1]) return true;
    return false;
  }
  function goTo(p, then) {
    if (seatedFrom) { pos.x = seatedFrom.x; pos.z = seatedFrom.z; seatedFrom = null; }
    const here = world.roomOf(pos.x, pos.y + 0.3, pos.z), there = world.roomOf(p.x, p.y + 0.3, p.z);
    path = here !== there && (here || there) ? [world.doorway.clone(), p.clone()] : [p.clone()];
    if (here && !there) path.unshift(world.doorway.clone());
    target = then; mode = 'walk'; perchTarget = 0;
  }
  function pickSpot() {
    const spots = world.spots.filter((s) => s.pos.distanceTo(pos) > 1.2);
    return spots[Math.floor(Math.random() * spots.length)];
  }
  function arrive() {
    const k = target?.kind ?? 'sit';
    perchTarget = target?.perch ?? 0;
    if (target?.seat) { pos.x = target.seat.x; pos.z = target.seat.z; seatedFrom = target.from; }
    if (k === 'eat') { mode = 'eat'; eating = 4.5; }
    else if (k === 'beg') { mode = 'beg'; meowAt = t - 10; }
    else if (k === 'sleep') { mode = 'sleep'; timer = 14 + Math.random() * 10; }
    else { mode = 'sit'; timer = 5 + Math.random() * 6; }
  }

  function update(dt, pearlPos) {
    t += dt; timer -= dt;
    const hungry = state.hunger < 25;
    const night = state.time === 'night';
    if (mode !== 'walk' && mode !== 'eat' && timer <= 0) {
      const pearlInside = world.roomOf(pearlPos.x, pearlPos.y + 0.5, pearlPos.z);
      const near = pearlPos.distanceTo(pos) < 7 && pearlInside;
      if (hungry) goTo(world.bowl, { kind: 'beg' });
      else if (night && Math.random() < 0.6) goTo(world.bed, { kind: 'sleep' });
      else if (near && Math.random() < 0.45) goTo(pearlPos.clone().add(new THREE.Vector3(0.9, 0, 0.5)), { kind: 'sit' });
      else { const s = pickSpot(); goTo(s.pos, { kind: Math.random() < 0.35 ? 'sleep' : 'sit', perch: s.perch ?? 0, seat: s.seat, from: s.pos }); }
    }
    if (state.lastFed && Date.now() - state.lastFed < 1500 && mode !== 'eat' && target?.kind !== 'eat') goTo(world.bowl, { kind: 'eat' });

    if (mode === 'walk') {
      const wp = path[0];
      const dx = wp.x - pos.x, dz = wp.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { path.shift(); if (!path.length) arrive(); }
      else {
        const sp = target?.kind === 'eat' ? 2.6 : 1.6;
        const vx = (dx / d) * sp * dt, vz = (dz / d) * sp * dt;
        const ox = pos.x, oz = pos.z;
        if (!hits(pos.x + vx, pos.z)) pos.x += vx;
        if (!hits(pos.x, pos.z + vz)) pos.z += vz;
        const moved = Math.hypot(pos.x - ox, pos.z - oz);
        speed = moved / dt / sp;
        if (Math.abs(vx) > 0.001) vxLast = vx;
        stuck = moved < 0.002 ? stuck + dt : 0;
        if (stuck > 1.2) { stuck = 0; path.shift(); if (!path.length) arrive(); }
      }
    } else speed = Math.max(0, speed - dt * 4);

    if (mode === 'eat') { eating -= dt; if (eating <= 0) { mode = 'sit'; timer = 4; } }
    if (mode === 'beg' && !hungry) { mode = 'idle'; timer = 1; }
    if (mode === 'beg' && t - meowAt > 6) { meowAt = t; meowShow = 0.8; onMeow(); }
    if (mode === 'sleep' && timer <= 0 && !night) { mode = 'idle'; timer = 0.5; }
    if (purr > 0) purr -= dt;
    if (meowShow > 0) meowShow -= dt;

    perchY += (perchTarget - perchY) * Math.min(1, dt * 6);
    root.position.set(pos.x, pos.y + perchY, pos.z);
    if (vxLast > 0) flip = false; else if (vxLast < 0) flip = true;
    let f = MOCHI.frames.sit;
    if (mode === 'walk' && speed > 0.1) f = MOCHI.frames.walk0 + (Math.floor(t * 8) % 2);
    else if (mode === 'sleep') f = MOCHI.frames.sleep;
    else if (purr > 0) f = MOCHI.frames.happy;
    else if (meowShow > 0) f = MOCHI.frames.meow;
    else if (mode === 'eat') f = Math.floor(t * 4) % 2 ? MOCHI.frames.sit : MOCHI.frames.happy;
    const side = f === MOCHI.frames.walk0 || f === MOCHI.frames.walk1 || f === MOCHI.frames.sleep;
    const fl = side && flip;
    tex.repeat.x = (fl ? -1 : 1) / MOCHI.n;
    tex.offset.x = fl ? (f + 1) / MOCHI.n : f / MOCHI.n;
    sprite.position.y = mode === 'walk' ? Math.abs(Math.sin(t * 8)) * 0.03 : 0;
  }

  return {
    update, pos, sprite,
    pet() { purr = 3.5; if (mode === 'walk') { mode = 'sit'; path = []; timer = 4; } onPurr(); },
    setTint(c) { mat.color.copy(c); },
    get mode() { return mode; },
    get perch() { return perchY; },
    headWorld() { return new THREE.Vector3(pos.x, pos.y + perchY + 1.25, pos.z); },
    on(ev, fn) { if (ev === 'meow') onMeow = fn; if (ev === 'purr') onPurr = fn; },
  };
}
