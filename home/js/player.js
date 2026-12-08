// Walking Pearl around: input (keys, mouse, touch), Minecraft-style physics against the voxel grid
// and furniture boxes, and a third/first-person camera that won't clip through walls.
import * as THREE from 'three';
import { W, D } from './world.js';

const R = 0.3, HEIGHT = 1.2, EYE = 1.0;
const WALK = 4.2, RUN = 6.8, JUMP = 8.4, GRAVITY = 26;
const STEP = 1.05; // auto step-up height (one block, like Minecraft's auto-jump but smooth)

export function createPlayer({ grid, colliders, dom, spawn }) {
  const pos = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
  const vel = new THREE.Vector3();
  let yaw = spawn.yaw ?? 0, pitch = -0.18;
  let facing = yaw;           // where Pearl's body points
  let onGround = false;
  let visualY = pos.y;        // smoothed for step-ups
  let camDist = 4.2, camDistSmooth = 4.2;
  let firstPerson = false;
  let enabled = false;
  const opts = { sens: 1, invert: false };

  // ---------------------------------------------------------------- collision
  const bounds = { min: [1.2, -10, 11.2], max: [W - 1.2, 60, D - 1.2] };
  function hits(x, y, z) {
    const x0 = x - R, x1 = x + R, y0 = y, y1 = y + HEIGHT, z0 = z - R, z1 = z + R;
    if (x0 < bounds.min[0] || x1 > bounds.max[0] || z0 < bounds.min[2] || z1 > bounds.max[2]) return true;
    for (let by = Math.floor(y0); by <= Math.floor(y1 - 1e-4); by++)
      for (let bz = Math.floor(z0); bz <= Math.floor(z1 - 1e-4); bz++)
        for (let bx = Math.floor(x0); bx <= Math.floor(x1 - 1e-4); bx++)
          if (grid.solidAt(bx, by, bz)) return true;
    for (const b of colliders) {
      if (x1 > b.min[0] && x0 < b.max[0] && y1 > b.min[1] && y0 < b.max[1] && z1 > b.min[2] && z0 < b.max[2]) return true;
    }
    return false;
  }
  function moveAxis(axis, d) {
    if (d === 0) return false;
    const n = Math.ceil(Math.abs(d) / 0.08);
    const s = d / n;
    for (let i = 0; i < n; i++) {
      const before = pos.getComponent(axis);
      pos.setComponent(axis, before + s);
      if (hits(pos.x, pos.y, pos.z)) {
        // refine: binary-search the free fraction of this sub-step
        let lo = 0, hi = 1;
        for (let k = 0; k < 7; k++) {
          const mid = (lo + hi) / 2;
          pos.setComponent(axis, before + s * mid);
          if (hits(pos.x, pos.y, pos.z)) hi = mid; else lo = mid;
        }
        pos.setComponent(axis, before + s * lo);
        return true;
      }
    }
    return false;
  }
  /** horizontal move with auto step-up onto ledges up to one block */
  function moveHorizontal(axis, d) {
    const startY = pos.y;
    const startV = pos.getComponent(axis);
    if (!moveAxis(axis, d)) return;
    if (!onGround) return;
    const remaining = d - (pos.getComponent(axis) - startV);
    // try stepping up
    const tryUp = startY + STEP;
    if (hits(pos.x, tryUp, pos.z)) return;
    const save = pos.clone();
    pos.y = tryUp;
    const blocked = moveAxis(axis, remaining);
    if (Math.abs(pos.getComponent(axis) - save.getComponent(axis)) < 0.02 && blocked) { pos.copy(save); return; }
    // settle back down onto the step
    moveAxis(1, -STEP - 0.01);
    if (pos.y - startY < 0.02) { pos.copy(save); return; }
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  const input = { fwd: 0, strafe: 0, run: false, jump: false };
  const touchState = { stick: null, look: null, run: false };
  const coarse = matchMedia('(pointer: coarse)').matches;
  let onUse = () => {}, onOS = () => {}, onPause = () => {}, onToggleCam = () => {};
  const handlers = { set use(f) { onUse = f; }, set os(f) { onOS = f; }, set pause(f) { onPause = f; }, set cam(f) { onToggleCam = f; } };

  addEventListener('keydown', (e) => {
    if (!enabled) return;
    if (e.target.closest?.('input, textarea, select')) return;
    const k = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'Tab'].includes(k)) e.preventDefault();
    keys.add(k);
    if (e.repeat) return;
    if (k === 'KeyE' || k === 'Enter') onUse();
    if (k === 'KeyV' || k === 'F5') { e.preventDefault(); toggleView(); }
    if (k === 'Tab') onOS();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const locked = () => document.pointerLockElement === dom;
  let drag = null;
  dom.addEventListener('mousedown', (e) => {
    if (!enabled || coarse) return;
    if (!locked()) { dom.requestPointerLock?.()?.catch?.(() => {}); drag = { x: e.clientX, y: e.clientY }; }
  });
  addEventListener('mouseup', () => { drag = null; });
  addEventListener('mousemove', (e) => {
    if (!enabled) return;
    if (locked()) look(e.movementX, e.movementY, 0.0024);
    else if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, 0.004); drag.x = e.clientX; drag.y = e.clientY; }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!locked() && enabled && !suppressPause) onPause();
    suppressPause = false;
  });
  let suppressPause = false;
  dom.addEventListener('wheel', (e) => {
    if (!enabled) return;
    e.preventDefault();
    camDist = THREE.MathUtils.clamp(camDist + Math.sign(e.deltaY) * 0.5, 1.6, 9);
    if (firstPerson && e.deltaY > 0) { firstPerson = false; camDist = 2.5; }
  }, { passive: false });

  function look(dx, dy, k) {
    const s = k * opts.sens;
    yaw += dx * s;
    pitch -= dy * s * (opts.invert ? -1 : 1);
    pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.2);
  }
  function toggleView() { firstPerson = !firstPerson; onToggleCam(firstPerson); }

  // touch: left half = joystick, right half = look
  const stickEl = document.getElementById('stick'), knob = document.getElementById('stick-knob');
  dom.addEventListener('touchstart', (e) => {
    if (!enabled) return;
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && !touchState.stick) {
        touchState.stick = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
        stickEl.style.left = (t.clientX - 60) + 'px'; stickEl.style.top = (t.clientY - 60) + 'px';
        stickEl.classList.add('active');
      } else if (!touchState.look) touchState.look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  dom.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (touchState.stick?.id === t.identifier) {
        touchState.stick.x = t.clientX; touchState.stick.y = t.clientY;
        let dx = t.clientX - touchState.stick.x0, dy = t.clientY - touchState.stick.y0;
        const l = Math.hypot(dx, dy); if (l > 50) { dx *= 50 / l; dy *= 50 / l; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (touchState.look?.id === t.identifier) {
        look(t.clientX - touchState.look.x, t.clientY - touchState.look.y, 0.0065);
        touchState.look.x = t.clientX; touchState.look.y = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (touchState.stick?.id === t.identifier) {
        touchState.stick = null; knob.style.transform = ''; stickEl.classList.remove('active');
        stickEl.style.left = ''; stickEl.style.top = '';
      }
      if (touchState.look?.id === t.identifier) touchState.look = null;
    }
  };
  dom.addEventListener('touchend', endTouch); dom.addEventListener('touchcancel', endTouch);
  const btn = (id, down, up) => {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('down'); up?.(); }, { passive: false });
    el.addEventListener('click', (e) => { e.preventDefault(); if (!coarse) down(); });
  };
  btn('t-use', () => onUse());
  btn('t-jump', () => { input.jumpTouch = true; }, () => { input.jumpTouch = false; });
  btn('t-run', () => { touchState.run = !touchState.run; document.getElementById('t-run').classList.toggle('on', touchState.run); });
  btn('t-cam', () => toggleView());
  btn('t-os', () => onOS());
  btn('t-menu', () => onPause());

  function readInput() {
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    let analog = 1;
    if (touchState.stick) {
      const dx = touchState.stick.x - touchState.stick.x0, dy = touchState.stick.y - touchState.stick.y0;
      const l = Math.hypot(dx, dy);
      if (l > 8) { s = dx / Math.max(l, 50); f = -dy / Math.max(l, 50); analog = Math.min(1, l / 50); }
    }
    input.fwd = f; input.strafe = s; input.analog = analog;
    input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchState.run;
    input.jump = keys.has('Space') || input.jumpTouch;
  }

  // ---------------------------------------------------------------- update
  const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();
  let speed01 = 0;
  let stepT = 0;
  let onStep = () => {}, onLand = () => {}, onHop = () => {};
  function update(dt, camera) {
    dt = Math.min(dt, 0.05);
    readInput();
    let wishX = 0, wishZ = 0;
    if (enabled) {
      const fx = Math.sin(yaw), fz = -Math.cos(yaw);
      const rx = Math.cos(yaw), rz = Math.sin(yaw);
      wishX = fx * input.fwd + rx * input.strafe;
      wishZ = fz * input.fwd + rz * input.strafe;
      const l = Math.hypot(wishX, wishZ);
      if (l > 1) { wishX /= l; wishZ /= l; }
    }
    const sp = (input.run ? RUN : WALK) * (input.analog ?? 1);
    const accel = onGround ? 14 : 5;
    vel.x += (wishX * sp - vel.x) * Math.min(1, accel * dt);
    vel.z += (wishZ * sp - vel.z) * Math.min(1, accel * dt);
    if (enabled && input.jump && onGround) { vel.y = JUMP; onGround = false; onHop(); }
    vel.y -= GRAVITY * dt;
    if (vel.y < -30) vel.y = -30;

    const wasGround = onGround;
    moveHorizontal(0, vel.x * dt);
    moveHorizontal(2, vel.z * dt);
    const hitY = moveAxis(1, vel.y * dt);
    if (hitY) { if (vel.y < 0) { onGround = true; if (!wasGround && vel.y < -9) onLand(); } vel.y = 0; }
    else {
      // still standing if something is right below
      onGround = hits(pos.x, pos.y - 0.04, pos.z);
      if (onGround && vel.y < 0) vel.y = 0;
    }
    if (pos.y < -5) { pos.set(spawn.x, spawn.y + 1, spawn.z); vel.set(0, 0, 0); }

    const hs = Math.hypot(vel.x, vel.z);
    speed01 = THREE.MathUtils.clamp(hs / WALK, 0, 1.4);
    if (hs > 0.4) {
      const target = Math.atan2(vel.x, -vel.z);
      let d = target - facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      facing += d * Math.min(1, dt * 12);
      if (onGround) { stepT += hs * dt; if (stepT > 0.55) { stepT = 0; onStep(); } }
    }
    visualY += (pos.y - visualY) * Math.min(1, dt * (pos.y > visualY ? 14 : 30));
    if (Math.abs(pos.y - visualY) > 1.5) visualY = pos.y;

    // camera
    camDistSmooth += (camDist - camDistSmooth) * Math.min(1, dt * 8);
    const head = new THREE.Vector3(pos.x, visualY + EYE, pos.z);
    const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    if (firstPerson) {
      camPos.copy(head).addScaledVector(fwd, 0.15);
      camTarget.copy(camPos).add(fwd);
    } else {
      const pivot = new THREE.Vector3(pos.x, visualY + EYE + 0.25, pos.z);
      // shoulder offset so Pearl isn't dead-centre
      const right = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
      pivot.addScaledVector(right, 0.35);
      const want = pivot.clone().addScaledVector(fwd, -camDistSmooth);
      // march toward the camera, stop before walls
      const dir = want.clone().sub(pivot); const len = dir.length(); dir.normalize();
      let free = len;
      for (let d = 0.2; d <= len; d += 0.08) {
        const p = pivot.clone().addScaledVector(dir, d);
        if (pointBlocked(p)) { free = Math.max(0.3, d - 0.3); break; }
      }
      camPos.copy(pivot).addScaledVector(dir, free);
      camTarget.copy(pivot).addScaledVector(fwd, 2);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }
  function pointBlocked(p) {
    const m = 0.14;
    for (const [dx, dy, dz] of [[0, 0, 0], [m, 0, 0], [-m, 0, 0], [0, m, 0], [0, -m, 0], [0, 0, m], [0, 0, -m]])
      if (grid.solidAt(p.x + dx, p.y + dy, p.z + dz)) return true;
    return false;
  }

  return {
    pos, handlers, update, opts,
    get yaw() { return yaw; }, set yaw(v) { yaw = v; facing = v; },
    get pitch() { return pitch; }, set pitch(v) { pitch = v; },
    get facing() { return facing; },
    get speed() { return speed01; },
    get onGround() { return onGround; },
    get visualY() { return visualY; },
    get firstPerson() { return firstPerson; },
    set firstPerson(v) { firstPerson = v; },
    get camForward() { return new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)); },
    set enabled(v) { enabled = v; if (!v) { keys.clear(); vel.x = vel.z = 0; } },
    get enabled() { return enabled; },
    on(ev, fn) { if (ev === 'step') onStep = fn; if (ev === 'land') onLand = fn; if (ev === 'hop') onHop = fn; },
    releaseLock() { if (locked()) { suppressPause = true; document.exitPointerLock(); } },
    lock() { if (!coarse) dom.requestPointerLock?.()?.catch?.(() => {}); },
    coarse,
  };
}
