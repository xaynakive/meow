// Moving Pearl around with as few controls as possible:
//  • a joystick circle (mouse or finger), or arrow keys / WASD if you like keys
//  • click or tap anywhere to walk there; click a thing to walk over and use it
// The camera follows on its own from a cozy 3/4 angle (no mouse-look to learn).
import * as THREE from 'three';
import { W, D, GROUND } from './world.js';

const R = 0.3, HEIGHT = 1.3;
const WALK = 4.0, GRAVITY = 26, STEP = 1.05;

export function createPlayer({ grid, colliders, dom, spawn, camera, pickables }) {
  const pos = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
  const vel = new THREE.Vector3();
  let facing = Math.PI;       // 0 faces -z (north); Pearl starts facing the camera
  let onGround = false, visualY = pos.y, enabled = false;
  let walkTo = null;          // { point, use?, stuck }
  let indoors = false;
  const opts = { sens: 1 };

  // ---------------------------------------------------------------- collision
  const bounds = { min: [1.2, 11.2], max: [W - 1.2, D - 1.2] };
  function hits(x, y, z) {
    const x0 = x - R, x1 = x + R, y0 = y, y1 = y + HEIGHT, z0 = z - R, z1 = z + R;
    if (x0 < bounds.min[0] || x1 > bounds.max[0] || z0 < bounds.min[1] || z1 > bounds.max[1]) return true;
    for (let by = Math.floor(y0); by <= Math.floor(y1 - 1e-4); by++)
      for (let bz = Math.floor(z0); bz <= Math.floor(z1 - 1e-4); bz++)
        for (let bx = Math.floor(x0); bx <= Math.floor(x1 - 1e-4); bx++)
          if (grid.solidAt(bx, by, bz)) return true;
    for (const b of colliders) if (x1 > b.min[0] && x0 < b.max[0] && y1 > b.min[1] && y0 < b.max[1] && z1 > b.min[2] && z0 < b.max[2]) return true;
    return false;
  }
  function moveAxis(axis, d) {
    if (d === 0) return false;
    const n = Math.ceil(Math.abs(d) / 0.08), s = d / n;
    for (let i = 0; i < n; i++) {
      const before = pos.getComponent(axis);
      pos.setComponent(axis, before + s);
      if (hits(pos.x, pos.y, pos.z)) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2; pos.setComponent(axis, before + s * mid); if (hits(pos.x, pos.y, pos.z)) hi = mid; else lo = mid; }
        pos.setComponent(axis, before + s * lo);
        return true;
      }
    }
    return false;
  }
  function moveHorizontal(axis, d) {
    const startY = pos.y, startV = pos.getComponent(axis);
    if (!moveAxis(axis, d) || !onGround) return;
    const remaining = d - (pos.getComponent(axis) - startV);
    if (hits(pos.x, startY + STEP, pos.z)) return;
    const save = pos.clone();
    pos.y = startY + STEP;
    const blocked = moveAxis(axis, remaining);
    if (blocked && Math.abs(pos.getComponent(axis) - save.getComponent(axis)) < 0.02) { pos.copy(save); return; }
    moveAxis(1, -STEP - 0.01);
    if (pos.y - startY < 0.02) pos.copy(save);
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  let onUse = () => {}, onTapUse = () => {};
  addEventListener('keydown', (e) => {
    if (!enabled || e.target.closest?.('input, textarea, select')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) onUse();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // joystick (mouse + touch, same circle)
  const stickEl = document.getElementById('stick'), knob = document.getElementById('stick-knob');
  let stick = null; // { id, cx, cy, dx, dy }
  stickEl.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    e.preventDefault(); e.stopPropagation();
    stickEl.setPointerCapture(e.pointerId);
    const r = stickEl.getBoundingClientRect();
    stick = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0 };
    moveStick(e);
    walkTo = null;
    stickEl.classList.add('active');
  });
  const moveStick = (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
    const l = Math.hypot(dx, dy), max = 46;
    if (l > max) { dx *= max / l; dy *= max / l; }
    stick.dx = dx / max; stick.dy = dy / max;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  stickEl.addEventListener('pointermove', moveStick);
  const endStick = (e) => { if (stick && e.pointerId === stick.id) { stick = null; knob.style.transform = ''; stickEl.classList.remove('active'); } };
  stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);

  // click / tap to walk (or walk + use)
  const ray = new THREE.Raycaster();
  let down = null;
  dom.addEventListener('pointerdown', (e) => { if (enabled) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  dom.addEventListener('pointerup', (e) => {
    if (!enabled || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 12) return;
    const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables(), false).find((h) => h.object.visible && isShown(h.object));
    if (!hit) return;
    const it = hit.object.userData.use;
    if (it) {
      // walk next to it, then use it
      const p = it.pos.clone();
      const toMe = new THREE.Vector3(pos.x - p.x, 0, pos.z - p.z);
      if (toMe.length() < it.reach * 0.8) { face(p); onTapUse(it); return; }
      toMe.setLength(Math.min(it.reach * 0.6, 1.1));
      walkTo = { point: p.clone().add(toMe), use: it, stuck: 0, face: p };
    } else {
      walkTo = { point: hit.point.clone(), stuck: 0 };
    }
    marker(walkTo.point);
  });
  function isShown(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }

  // little ring where you tapped
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false;
  let ringT = 0;
  function marker(p) { ring.position.set(p.x, Math.floor(p.y + 0.01) + 0.03, p.z); ring.visible = true; ringT = 0; }
  function face(p) { facing = Math.atan2(p.x - pos.x, -(p.z - pos.z)); }

  // ---------------------------------------------------------------- update
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let camDist = 21, camPitch = 0.42, speed01 = 0, stepT = 0;
  let onStep = () => {}, onArrive = () => {};
  function update(dt) {
    dt = Math.min(dt, 0.05);
    let mx = 0, mz = 0;
    if (enabled) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (stick) { mx = stick.dx; mz = stick.dy; }
      if (mx || mz) walkTo = null;
      if (walkTo) {
        const dx = walkTo.point.x - pos.x, dz = walkTo.point.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.2) {
          const w = walkTo; walkTo = null;
          if (w.face) face(w.face);
          if (w.use) onTapUse(w.use);
          onArrive();
        } else { mx = dx / d; mz = dz / d; if (d < 0.6) { mx *= d / 0.6; mz *= d / 0.6; } }
      }
    }
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const accel = onGround ? 14 : 5;
    vel.x += (mx * WALK - vel.x) * Math.min(1, accel * dt);
    vel.z += (mz * WALK - vel.z) * Math.min(1, accel * dt);
    vel.y -= GRAVITY * dt;
    if (vel.y < -30) vel.y = -30;
    const before = pos.clone();
    moveHorizontal(0, vel.x * dt);
    moveHorizontal(2, vel.z * dt);
    if (moveAxis(1, vel.y * dt)) { if (vel.y < 0) onGround = true; vel.y = 0; }
    else { onGround = hits(pos.x, pos.y - 0.04, pos.z); if (onGround && vel.y < 0) vel.y = 0; }
    if (pos.y < -5) { pos.set(spawn.x, spawn.y + 1, spawn.z); vel.set(0, 0, 0); }
    // give up on a tap-walk if we're stuck against something
    if (walkTo) {
      const moved = Math.hypot(pos.x - before.x, pos.z - before.z);
      walkTo.stuck = moved < 0.004 ? walkTo.stuck + dt : 0;
      if (walkTo.stuck > 0.5) { const w = walkTo; walkTo = null; if (w.use && Math.hypot(w.use.pos.x - pos.x, w.use.pos.z - pos.z) < w.use.reach) { face(w.use.pos); onTapUse(w.use); } }
    }

    const hs = Math.hypot(vel.x, vel.z);
    speed01 = THREE.MathUtils.clamp(hs / WALK, 0, 1.3);
    if (hs > 0.4) {
      const target = Math.atan2(vel.x, -vel.z);
      let d = target - facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      facing += d * Math.min(1, dt * 12);
      if (onGround) { stepT += hs * dt; if (stepT > 0.6) { stepT = 0; onStep(); } }
    }
    visualY += (pos.y - visualY) * Math.min(1, dt * (pos.y > visualY ? 14 : 30));
    if (Math.abs(pos.y - visualY) > 1.5) visualY = pos.y;

    // camera: a cozy 3/4 diorama angle; steeper indoors, pulled back in portrait
    const portrait = camera.aspect < 1;
    const targetDist = (indoors ? 22 : 21) * (portrait ? 1.55 : 1);
    camDist += (targetDist - camDist) * Math.min(1, dt * 3);
    camPitch += ((indoors ? 0.88 : 0.42) - camPitch) * Math.min(1, dt * 3);
    const lookAt = indoors
      ? new THREE.Vector3(THREE.MathUtils.lerp(pos.x, 36.5, 0.6), visualY + 0.6, THREE.MathUtils.lerp(pos.z, 23.5, 0.6))
      : new THREE.Vector3(pos.x, visualY + 1.4, pos.z - 2.5);
    const want = lookAt.clone().add(new THREE.Vector3(0, Math.sin(camPitch) * camDist, Math.cos(camPitch) * camDist));
    if (camPos.lengthSq() === 0) { camPos.copy(want); camLook.copy(lookAt); }
    camPos.lerp(want, Math.min(1, dt * 4));
    camLook.lerp(lookAt, Math.min(1, dt * 5));
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    if (ring.visible) { ringT += dt; ring.material.opacity = Math.max(0, 0.85 - ringT * 0.9); ring.scale.setScalar(1 + ringT); if (ringT > 1) ring.visible = false; }
  }

  return {
    pos, update, opts, ring,
    get facing() { return facing; },
    get speed() { return speed01; },
    get onGround() { return onGround; },
    get visualY() { return visualY; },
    get firstPerson() { return false; },
    get camForward() { return new THREE.Vector3(0, 0, -1); },
    set indoors(v) { indoors = v; },
    set enabled(v) { enabled = v; if (!v) { keys.clear(); vel.x = vel.z = 0; walkTo = null; } },
    get enabled() { return enabled; },
    set onUse(f) { onUse = f; }, set onTapUse(f) { onTapUse = f; },
    on(ev, fn) { if (ev === 'step') onStep = fn; if (ev === 'arrive') onArrive = fn; },
    snapCamera() { camPos.set(0, 0, 0); camLook.set(0, 0, 0); },
    teleport(x, z, inside = false) { pos.set(x, GROUND, z); vel.set(0, 0, 0); walkTo = null; indoors = inside; camPitch = inside ? 0.88 : 0.42; camDist = (inside ? 22 : 21) * (camera.aspect < 1 ? 1.55 : 1); camPos.set(0, 0, 0); },
  };
}
