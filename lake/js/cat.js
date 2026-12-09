// The cat: a fluffy white voxel cat with a frangipani flower behind her ear.
// She wanders between favourite spots, naps, follows Pearl, asks for food and loves being petted.
import * as THREE from 'three';
import { VoxModel, modelMesh } from './vox.js';
import { state } from './state.js';

export const CAT_NAME = 'Pearl'; // ← rename the cat here

const F = { fur: 0xfdfbf8, fur2: 0xf3efea, fur3: 0xe9e4de, ear: 0xf8bccb, nose: 0xf4a3b7, eye: 0x6aa6d8, pupil: 0x2f2a3a, petal: 0xffffff, mid: 0xffd76a };
const U = 1 / 16;

function buildModel() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a4646 });
  const mk = (m) => { const mesh = modelMesh(m, { material: mat, jitter: 0.07 }); mesh.castShadow = true; return mesh; };
  const root = new THREE.Group();
  root.userData.isCat = true;
  const body = new THREE.Group(); root.add(body);
  const fluff = (x, y, z) => { const n = (x * 7 + y * 13 + z * 5) % 9; return n === 0 ? F.fur3 : n < 3 ? F.fur2 : F.fur; };

  const b = new VoxModel();
  b.ellipsoid(0, 5.5, -1, 4.6, 3.6, 6.4, fluff);
  b.ellipsoid(0, 6.2, 3.6, 4.2, 3.6, 3.2, fluff); // chest ruff
  body.add(mk(b));

  const head = new THREE.Group(); head.position.set(0, 8.4 * U, 5.2 * U); body.add(head);
  const h = new VoxModel();
  h.ellipsoid(0, 1.4, 0, 4.4, 3.8, 3.8, fluff);
  h.ellipsoid(-3.6, 0.4, 0.6, 2, 2, 2, fluff); h.ellipsoid(3.6, 0.4, 0.6, 2, 2, 2, fluff); // fluffy cheeks
  for (const ex of [-3, 1]) { h.paintFront(ex, 2, F.eye, true); h.paintFront(ex + 1, 2, F.eye, true); h.paintFront(ex, 1, F.pupil, true); h.paintFront(ex + 1, 1, F.eye, true); }
  h.paintFront(-1, 0, F.nose, true); h.paintFront(0, 0, F.nose, true);
  for (const s of [-1, 1]) h.box(s > 0 ? 1 : -4, 4, -2, s > 0 ? 4 : -1, 7, 0, (x, y, z) => (z === -1 && y < 6 && Math.abs(x + 0.5) > 1.5 && Math.abs(x + 0.5) < 3.5 ? F.ear : F.fur));
  // frangipani behind the left ear
  for (const [px, py] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) h.set(-4 + px, 4 + py, 1, F.petal);
  h.set(-4, 4, 2, F.mid);
  head.add(mk(h));
  const lids = new VoxModel();
  for (const ex of [-3, 1]) for (let x = ex; x <= ex + 1; x++) { lids.set(x, 1, 0, F.fur2); lids.set(x, 2, 0, F.fur2); }
  const lidMesh = mk(lids);
  lidMesh.position.z = 4.2 * U; lidMesh.visible = false; head.add(lidMesh);

  const tail = new THREE.Group(); tail.position.set(0, 6 * U, -6.6 * U); body.add(tail);
  const t = new VoxModel();
  for (let i = 0; i < 9; i++) t.ellipsoid(0, i * 0.9, -i * 0.7, 2.1, 1.6, 1.6, fluff);
  tail.add(mk(t));

  const legs = [];
  for (const [x, z] of [[-2.4, 3.4], [2.4, 3.4], [-2.4, -4.6], [2.4, -4.6]]) {
    const l = new VoxModel(); l.box(-1, -3, -1, 1, 0, 1, F.fur); l.box(-1, -4, -1, 1, -3, 2, F.fur2);
    const g = new THREE.Group(); g.position.set(x * U, 4 * U, z * U); g.add(mk(l)); body.add(g); legs.push(g);
  }
  return { root, body, head, tail, legs, lidMesh };
}

/**
 * @param {{ grid, colliders, spots: {id,pos:THREE.Vector3,perch?:number,face?:number}[], doorway: THREE.Vector3,
 *           roomOf:(x,y,z)=>string|null, bowl: THREE.Vector3, bed: THREE.Vector3 }} world
 */
export function createCat(scene, world) {
  const m = buildModel();
  scene.add(m.root);
  const pos = new THREE.Vector3(33, 4, 23);
  let facing = 0, speed = 0, perchY = 0, perchTarget = 0;
  let mode = 'idle', timer = 2, target = null, path = [], purr = 0, eating = 0, t = 0, meowAt = 0;
  let onMeow = () => {}, onPurr = () => {};

  const R = 0.22, Hh = 0.6;
  function hits(x, z) {
    const y = pos.y + 0.05;
    for (let by = Math.floor(y); by <= Math.floor(y + Hh); by++)
      for (let bz = Math.floor(z - R); bz <= Math.floor(z + R); bz++)
        for (let bx = Math.floor(x - R); bx <= Math.floor(x + R); bx++) if (world.grid.solidAt(bx, by, bz)) return true;
    for (const c of world.colliders) if (x + R > c.min[0] && x - R < c.max[0] && z + R > c.min[2] && z - R < c.max[2] && y + Hh > c.min[1] && y < c.max[1]) return true;
    return false;
  }

  let seatedFrom = null; // approach point to hop back down to
  function goTo(p, then) {
    if (seatedFrom) { pos.x = seatedFrom.x; pos.z = seatedFrom.z; seatedFrom = null; }
    const here = world.roomOf(pos.x, pos.y + 0.3, pos.z), there = world.roomOf(p.x, p.y + 0.3, p.z);
    path = here && there && here !== there ? [world.doorway.clone(), p.clone()] : [p.clone()];
    target = then; mode = 'walk'; perchTarget = 0;
  }
  function pickSpot() {
    const spots = world.spots.filter((s) => s.pos.distanceTo(pos) > 1.2);
    return spots[Math.floor(Math.random() * spots.length)];
  }

  function update(dt, pearlPos) {
    t += dt;
    timer -= dt;
    const hungry = state.hunger < 28;
    const night = state.time === 'night';
    // decide
    if (mode !== 'walk' && mode !== 'eat' && timer <= 0) {
      const near = pearlPos.distanceTo(pos) < 6 && world.roomOf(pearlPos.x, pearlPos.y + 0.5, pearlPos.z);
      if (hungry) goTo(world.bowl, { kind: 'beg' });
      else if (night && Math.random() < 0.6) goTo(world.bed, { kind: 'sleep' });
      else if (near && Math.random() < 0.35) goTo(pearlPos.clone().add(new THREE.Vector3(0.8, 0, 0.6)), { kind: 'sit' });
      else { const s = pickSpot(); goTo(s.pos, { kind: Math.random() < 0.4 ? 'sleep' : 'sit', perch: s.perch ?? 0, face: s.face, seat: s.seat, from: s.pos }); }
    }
    // just fed: run to the bowl
    if (state.lastFed && Date.now() - state.lastFed < 1500 && mode !== 'eat' && target?.kind !== 'eat') goTo(world.bowl, { kind: 'eat' });

    if (mode === 'walk') {
      const wp = path[0];
      const dx = wp.x - pos.x, dz = wp.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) {
        path.shift();
        if (!path.length) arrive();
      } else {
        const sp = target?.kind === 'eat' ? 2.6 : 1.5;
        const vx = dx / d * sp * dt, vz = dz / d * sp * dt;
        const ox = pos.x, oz = pos.z;
        if (!hits(pos.x + vx, pos.z)) pos.x += vx; else if (!hits(pos.x, pos.z + Math.sign(vz) * sp * dt)) pos.z += Math.sign(vz || 1) * sp * dt;
        if (!hits(pos.x, pos.z + vz)) pos.z += vz; else if (!hits(pos.x + Math.sign(vx || 1) * sp * dt, pos.z)) pos.x += Math.sign(vx || 1) * sp * dt;
        const moved = Math.hypot(pos.x - ox, pos.z - oz);
        speed = moved / dt / sp;
        stuck = moved < 0.002 ? stuck + dt : 0;
        if (stuck > 1.2) { stuck = 0; path.shift(); if (!path.length) arrive(); }
        facing = lerpAngle(facing, Math.atan2(dx, dz), Math.min(1, dt * 10));
      }
    } else speed = Math.max(0, speed - dt * 4);

    if (mode === 'eat') { eating -= dt; if (eating <= 0) { mode = 'sit'; timer = 4; } }
    if (mode === 'beg' && !hungry) { mode = 'idle'; timer = 1; }
    if (mode === 'beg' && t - meowAt > 6) { meowAt = t; onMeow(); }
    if (mode === 'sleep' && timer <= 0 && !night) { mode = 'idle'; timer = 0.5; }
    if (purr > 0) purr -= dt;

    perchY += (perchTarget - perchY) * Math.min(1, dt * 6);
    // pose
    m.root.position.set(pos.x, pos.y + perchY + (Math.abs(perchTarget - perchY) > 0.05 ? Math.sin(Math.PI * (1 - Math.abs(perchTarget - perchY) / Math.max(0.01, Math.abs(perchTarget)))) * 0.35 : 0), pos.z);
    m.root.rotation.y = facing;
    const w = t * 10;
    const sleeping = mode === 'sleep';
    const sitting = mode === 'sit' || mode === 'beg' || mode === 'eat';
    m.legs.forEach((l, i) => { l.rotation.x = Math.sin(w + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * speed; l.visible = !sleeping; });
    m.body.position.y = sleeping ? -3.5 * U : sitting ? -0.5 * U : Math.abs(Math.sin(w)) * 0.02 * speed;
    m.body.rotation.x = sitting ? -0.28 : 0;
    m.head.rotation.x = mode === 'eat' ? 0.6 + Math.sin(t * 12) * 0.08 : sitting ? 0.25 : sleeping ? 0.3 : 0;
    m.head.rotation.z = purr > 0 ? Math.sin(t * 3) * 0.15 : 0;
    m.tail.rotation.x = sleeping ? 1.3 : 0.4 + Math.sin(t * 2.2) * 0.25;
    m.tail.rotation.y = Math.sin(t * (purr > 0 ? 5 : 1.6)) * (sleeping ? 0.1 : 0.45);
    m.lidMesh.visible = sleeping || purr > 0 || (Math.sin(t * 0.9) > 0.985);
  }
  let stuck = 0;
  function arrive() {
    const k = target?.kind ?? 'sit';
    perchTarget = target?.perch ?? 0;
    if (target?.seat) { pos.x = target.seat.x; pos.z = target.seat.z; seatedFrom = target.from; }
    if (target?.face !== undefined) facing = target.face;
    if (k === 'eat') { mode = 'eat'; eating = 4.5; }
    else if (k === 'beg') { mode = 'beg'; meowAt = t - 10; }
    else if (k === 'sleep') { mode = 'sleep'; timer = 14 + Math.random() * 10; }
    else { mode = 'sit'; timer = 5 + Math.random() * 6; }
  }
  function pet() {
    purr = 3.5;
    if (mode === 'walk') { mode = 'sit'; path = []; timer = 4; }
    onPurr();
  }
  return {
    update, pet, pos,
    get mode() { return mode; },
    get perch() { return perchY; },
    headWorld() { return new THREE.Vector3(pos.x, pos.y + perchY + 0.95, pos.z); },
    on(ev, fn) { if (ev === 'meow') onMeow = fn; if (ev === 'purr') onPurr = fn; },
  };
}

function lerpAngle(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }
