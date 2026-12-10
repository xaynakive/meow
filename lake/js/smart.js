// The rest of the smart home, living in the 3D world: robot vacuum, dishwasher, smart lock + door,
// porch light, garden sprinklers, the mail carrier, the house cams and the automations engine.
import * as THREE from 'three';
import { state, set, onChange } from './state.js';
import { command } from './link.js';
import { HOUSE } from './world3d.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ROOMS = {
  living: { x0: -7.3, x1: -0.7, z0: 0.6, z1: 5.4, label: 'living room' },
  kitchen: { x0: -7.0, x1: -0.7, z0: -4.6, z1: -0.6, label: 'kitchen' },
  bedroom: { x0: 0.7, x1: 7.2, z0: -3.0, z1: -1.2, label: 'bedroom' },
  utility: { x0: 0.8, x1: 6.4, z0: 0.8, z1: 5.2, label: 'Ocean\'s room' },
};
export const CAMS = {
  porch: { label: 'Front porch', pos: V3(-1.2, 3.1, 12.2), look: V3(-5.6, 1.0, 6.2), outdoor: true },
  living: { label: 'Living room', pos: V3(-0.6, 2.85, 5.6), look: V3(-5.2, 0.4, 1.6) },
  kitchen: { label: 'Kitchen', pos: V3(-0.6, 2.85, -0.6), look: V3(-5.0, 0.4, -4.4) },
  bedroom: { label: 'Bedroom', pos: V3(0.7, 2.85, -0.6), look: V3(5.4, 0.4, -4.0) },
  utility: { label: 'Ocean\'s room', pos: V3(0.6, 2.85, 0.6), look: V3(5.0, 0.4, 4.2) },
  lake: { label: 'Lake', pos: V3(9.6, 2.2, 27.5), look: V3(-3, 1.2, 4) },
};

export function createSmart({ scene, inside, house, yard, F, heightAt, planCat, walk, lam, box, cat, scareCat, audio, notify, tell }) {
  const roomAt = (x, z) => Object.entries(ROOMS).find(([, r]) => x > r.x0 - 0.7 && x < r.x1 + 0.7 && z > r.z0 - 0.7 && z < r.z1 + 0.7)?.[0] ?? null;

  // ------------------------------------------------ front door + smart lock
  const D = HOUSE.door, hingeX = D.x0 + 0.05, doorW = D.x1 - D.x0 - 0.1, doorZ = HOUSE.z1 + 0.02;
  const lockLed = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff6b8a' }));
  house.front.add(lockLed);
  let doorA = 0;

  // ------------------------------------------------ porch light
  const porchLight = new THREE.PointLight('#ffc27a', 0, 9, 1.6); porchLight.position.set(D.x0 - 0.45, 2.1, HOUSE.z1 + 0.7); scene.add(porchLight);

  // ------------------------------------------------ robot vacuum "Pebble" (+ its dock in the kitchen corner)
  const vac = new THREE.Group();
  const vBody = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.09, 32), lam('#f4f0ff')); vBody.position.y = 0.05; vBody.castShadow = true;
  const vTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), lam('#2a2640')); vTop.position.y = 0.105;
  const vLed = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.012, 6, 36), new THREE.MeshBasicMaterial({ color: '#9fe8ff' })); vLed.rotation.x = -Math.PI / 2; vLed.position.y = 0.1;
  const vBump = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), lam('#c9b0ff')); vBump.position.set(0, 0.05, 0.25);
  const vEye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); vEye.position.set(0, 0.12, 0.12);
  vac.add(vBody, vTop, vLed, vBump, vEye); inside.add(vac);
  const VDOCK = V3(-0.75, F, -5.3);
  const vDock = box(0.5, 0.06, 0.35, VDOCK.x, F + 0.03, VDOCK.z - 0.12, lam('#e9e4f7'));
  box(0.5, 0.3, 0.08, VDOCK.x, F + 0.15, VDOCK.z - 0.3, lam('#e9e4f7'));
  const vDockLed = box(0.12, 0.03, 0.02, VDOCK.x, F + 0.25, VDOCK.z - 0.25, new THREE.MeshBasicMaterial({ color: '#9fe8ff' }));
  void vDock;
  const v = { pos: VDOCK.clone(), face: Math.PI, path: null, speed: 0, reach: 0.2, queue: [], room: null, total: 1, done: 0 };
  vac.position.copy(v.pos);
  function planClean() {
    v.queue = [];
    for (const k of ['living', 'kitchen', 'bedroom', 'utility']) {
      const r = ROOMS[k];
      for (let i = 0; i < 4; i++) v.queue.push({ room: k, p: V3(r.x0 + Math.random() * (r.x1 - r.x0), F, r.z0 + Math.random() * (r.z1 - r.z0)) });
    }
    v.total = v.queue.length; v.done = 0; v.path = null;
  }

  // ------------------------------------------------ dishwasher (under the kitchen counter, between fridge and stove)
  const dPanel = box(0.62, 0.74, 0.04, -6.05, F + 0.42, -5.03, lam('#f1eefb'));
  const dHandle = box(0.4, 0.04, 0.04, -6.05, F + 0.72, -4.99, lam('#3e3450'));
  const dStrip = box(0.5, 0.025, 0.02, -6.05, F + 0.8, -5.0, new THREE.MeshBasicMaterial({ color: '#d9d2f0' }));
  void dHandle;
  let dishT = 0; const DISH_TIME = 40;
  const steam = [];
  const steamMat = new THREE.SpriteMaterial({ map: soft(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(steamMat.clone()); s.scale.setScalar(0.3); s.visible = false; inside.add(s); steam.push({ s, t: Math.random() * 2 }); }

  // ------------------------------------------------ garden sprinklers
  const heads = [[-13, 9.6], [-1.5, 9.2], [11, 9.8]].map(([x, z]) => { const y = heightAt(x, z); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 8), lam('#3e3450')); h.position.set(x, y + 0.09, z); scene.add(h); return V3(x, y + 0.18, z); });
  const SN = 360, sPos = new Float32Array(SN * 3), sp = [];
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const spray = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.09, color: '#d6f2ff', transparent: true, opacity: 0.85, depthWrite: false, map: soft(), alphaTest: 0.01 }));
  spray.frustumCulled = false; scene.add(spray);
  for (let i = 0; i < SN; i++) sp.push({ p: V3(0, -99, 0), v: V3(), life: 0 });
  let si = 0, sprayA = 0;

  // ------------------------------------------------ the mail carrier
  const mc = new THREE.Group();
  const navy = lam('#34407a'), skin = lam('#d9a37e'), bagM = lam('#a8705a');
  const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.5, 6, 12), navy); mBody.position.y = 0.95;
  const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skin); mHead.position.y = 1.55;
  const mCap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 16), navy); mCap.position.y = 1.72;
  const mBill = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.18), navy); mBill.position.set(0, 1.67, 0.22);
  const mBag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.14), bagM); mBag.position.set(0.28, 0.95, 0);
  const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.3), lam('#d8b48a')); mBox.position.set(0, 1.05, 0.3);
  const legs = [-0.11, 0.11].map((x) => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.38, 4, 8), lam('#2a2640')); l.position.set(x, 0.32, 0); return l; });
  mc.add(mBody, mHead, mCap, mBill, mBag, mBox, ...legs); mc.traverse((o) => { o.castShadow = true; }); mc.visible = false; scene.add(mc);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.3), lam('#d8b48a')); parcel.position.set(-4.6, 0.25, HOUSE.z1 + 0.75); parcel.visible = false; scene.add(parcel);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.27, 0.06), lam('#c9b0ff')); parcel.add(tape);
  const ROUTE = [V3(-36, 0, 9.4), V3(-14, 0, 8.9), V3(-8.4, 0, 8.4)];
  const m = { pos: ROUTE[0].clone(), face: 0, path: null, stage: 'off', t: 0, speed: 0 };
  let mailFlag = false;
  function visitor() {
    if (m.stage !== 'off') return false;
    m.pos.copy(ROUTE[0]); m.path = ROUTE.slice(1).map((p) => p.clone()); m.stage = 'toMailbox'; mc.visible = true; mBox.visible = true;
    notify({ icon: 'walk', text: 'Mail carrier is walking up the path', cam: 'porch' });
    return true;
  }

  // ------------------------------------------------ house cams
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 900);
  let camKey = 'porch';
  function camLook(dt, t) {
    const c = CAMS[camKey];
    camera.position.copy(c.pos);
    const sway = Math.sin(t * 0.25) * 0.35;
    camera.lookAt(c.look.x + sway, c.look.y, c.look.z + sway * 0.3);
  }
  function motion() {
    const seen = [];
    if (camKey === 'porch') { if (mc.visible && m.pos.distanceTo(CAMS.porch.look) < 16) seen.push('mail carrier'); if (parcel.visible) seen.push('package'); }
    else if (camKey === 'lake') { if (state.sprinkler) seen.push('sprinklers'); }
    else {
      if (roomAt(cat.pos.x, cat.pos.z) === camKey) seen.push('Pearl');
      if (state.vacuum !== 'docked' && roomAt(v.pos.x, v.pos.z) === camKey) seen.push('robot vacuum');
      if (camKey === 'kitchen' && state.dish === 'washing') seen.push('dishwasher running');
    }
    return seen;
  }

  // ------------------------------------------------ automations (simple rules engine: trigger → actions)
  const AUTOS = [
    { id: 'sunset', name: 'Sunset: porch light on', when: 'golden hour', on: true },
    { id: 'night', name: 'Bedtime: lock the door, porch light on', when: 'night', on: true },
    { id: 'morning', name: 'Morning: porch off, robot vacuum cleans', when: 'morning', on: true },
    { id: 'dishes', name: 'After dinner: run the dishwasher', when: 'night', on: true },
    { id: 'garden', name: 'Golden hour: water the garden', when: 'golden hour', on: true },
    { id: 'feed', name: 'Pearl hungry: auto-feed', when: 'fullness under 25%', on: true },
    { id: 'bell', name: 'Doorbell: show the porch cam', when: 'someone rings', on: true },
    { id: 'welcome', name: 'Welcome home: lights on after dark', when: 'Xayna comes in', on: true },
  ];
  try { const s = JSON.parse(localStorage.getItem('meow-autos') || '{}'); for (const a of AUTOS) if (s[a.id] != null) a.on = s[a.id]; } catch { /* */ }
  const saveAutos = () => { try { localStorage.setItem('meow-autos', JSON.stringify(Object.fromEntries(AUTOS.map((a) => [a.id, a.on])))); } catch { /* */ } };
  const auto = (id) => AUTOS.find((a) => a.id === id)?.on;
  function fire(id, text, fn) { if (!auto(id)) return; fn(); notify({ icon: 'bolt', text: `Automation · ${text}` }); }
  let lastTime = state.time, sprinkleT = 0, lastAutoFeed = 0;
  onChange((keys) => {
    if (!keys.includes('time')) return;
    const t = state.time; if (t === lastTime) return; lastTime = t;
    if (t === 'golden') {
      fire('sunset', 'sunset, porch light on', () => command('porch', true));
      fire('garden', 'watering the garden for 20 s', () => { command('sprinkler', true); sprinkleT = 20; });
    }
    if (t === 'night') {
      fire('night', 'bedtime, door locked, porch light on', () => { command('door', 'lock'); command('porch', true); });
      fire('dishes', 'dishwasher started', () => { if (state.dish !== 'washing') { command('dishwasher', true); dishT = 0; } });
    }
    if (t === 'morning') fire('morning', 'good morning, porch off, vacuum started', () => { command('porch', false); if (state.vacuum === 'docked') { command('vacuum', true); planClean(); } });
    if (t === 'day') setTimeout(visitor, 1800);
  });

  // device side effects that need setup (from the OS, Ocean, or automations)
  let prev = { vacuum: state.vacuum, dish: state.dish, doorLocked: state.doorLocked, doorOpen: state.doorOpen };
  onChange((keys) => {
    if (keys.includes('vacuum')) {
      if (state.vacuum === 'cleaning' && prev.vacuum !== 'cleaning') { planClean(); audio.sfx.robo?.(); notify({ icon: 'vac', text: 'Robot vacuum started cleaning', cam: 'living' }); }
      if (state.vacuum === 'returning') { v.queue = []; v.path = planCat(v.pos, VDOCK); }
    }
    if (keys.includes('dish') && state.dish === 'washing' && prev.dish !== 'washing') { dishT = 0; notify({ icon: 'dish', text: 'Dishwasher started · eco cycle', cam: 'kitchen' }); }
    if (keys.includes('doorLocked') && state.doorLocked !== prev.doorLocked) { audio.sfx.unlock?.(); notify({ icon: state.doorLocked ? 'lock' : 'unlock', text: state.doorLocked ? 'Front door locked' : 'Front door unlocked' }); }
    if (keys.includes('doorOpen') && state.doorOpen && !prev.doorOpen) notify({ icon: 'door', text: 'Front door opened', cam: 'porch' });
    if (keys.includes('sprinkler') && state.sprinkler && !sprinkleT) sprinkleT = 30;
    prev = { vacuum: state.vacuum, dish: state.dish, doorLocked: state.doorLocked, doorOpen: state.doorOpen };
  });

  // ------------------------------------------------ per frame
  function update(dt, t) {
    // door swings on its hinge, lock LED
    doorA += ((state.doorOpen ? 1.35 : 0) - doorA) * Math.min(1, dt * 4);
    house.door.rotation.y = doorA;
    house.door.position.x = hingeX + Math.cos(doorA) * doorW / 2; house.door.position.z = doorZ + Math.sin(doorA) * doorW / 2;
    lockLed.position.set(house.door.position.x + Math.cos(doorA) * (doorW / 2 - 0.12), 1.25, house.door.position.z + Math.sin(doorA) * (doorW / 2 - 0.12) + 0.06);
    lockLed.material.color.set(state.doorLocked ? '#ff6b8a' : '#7ef0b0');
    if (state.doorOpen && state.doorLocked) set({ doorLocked: false });

    // porch light
    porchLight.intensity += ((state.porch ? 5 : 0) - porchLight.intensity) * Math.min(1, dt * 5);
    house.porch.material.emissiveIntensity = state.porch ? 1.8 : 0.15;

    // robot vacuum
    if (state.vacuum === 'cleaning') {
      if (!v.path?.length) {
        if (v.queue.length) { const n = v.queue.shift(); v.room = n.room; v.path = planCat(v.pos, n.p); v.done++; }
        else { set({ vacuum: 'returning' }); notify({ icon: 'vac', text: 'Robot vacuum finished · all four rooms clean ✧' }); }
      }
    }
    if (v.path?.length) {
      walk(v, dt, 0.95, null);
      vac.rotation.y += (Math.atan2(Math.sin(v.face - vac.rotation.y), Math.cos(v.face - vac.rotation.y))) * Math.min(1, dt * 6);
      if (cat.pos.distanceTo(v.pos) < 1.2) scareCat(v.pos);
    } else if (state.vacuum === 'returning') { set({ vacuum: 'docked' }); audio.sfx.robo?.(); }
    vac.position.set(v.pos.x, F + 0.005 + (v.path?.length ? Math.sin(t * 30) * 0.003 : 0), v.pos.z);
    vLed.material.color.set(state.vacuum === 'cleaning' ? (Math.sin(t * 4) > 0 ? '#9fe8ff' : '#c9b0ff') : state.vacuum === 'returning' ? '#ffd08a' : '#7ef0b0');
    vDockLed.material.color.set(state.vacuum === 'docked' ? '#7ef0b0' : '#3a4c66');

    // dishwasher
    if (state.dish === 'washing') {
      dishT += dt;
      dPanel.position.x = -6.05 + Math.sin(t * 40) * 0.003;
      dStrip.scale.x = Math.max(0.02, dishT / DISH_TIME); dStrip.position.x = -6.05 - 0.25 + 0.25 * dStrip.scale.x; dStrip.material.color.set('#9fe8ff');
      for (const s of steam) { s.t += dt; if (s.t > 2) s.t = 0; s.s.visible = true; s.s.position.set(-6.05 + Math.sin(s.t * 3 + s.s.id) * 0.2, F + 0.98 + s.t * 0.45, -5.2); s.s.material.opacity = Math.sin(s.t / 2 * Math.PI) * 0.35; s.s.scale.setScalar(0.2 + s.t * 0.2); }
      if (dishT > DISH_TIME) { set({ dish: 'done' }); audio.sfx.chime?.(); notify({ icon: 'dish', text: 'Dishwasher finished · dishes sparkling ✧', cam: 'kitchen' }); }
    } else {
      steam.forEach((s) => (s.s.visible = false)); dPanel.position.x = -6.05;
      dStrip.scale.x = 1; dStrip.position.x = -6.05; dStrip.material.color.set(state.dish === 'done' ? '#7ef0b0' : '#d9d2f0');
    }

    // sprinklers
    if (sprinkleT > 0) { sprinkleT -= dt; if (sprinkleT <= 0 && state.sprinkler) command('sprinkler', false); }
    sprayA += dt * 1.6;
    if (state.sprinkler) for (let k = 0; k < 9; k++) {
      const h = heads[k % 3], p = sp[si]; si = (si + 1) % SN;
      const a = sprayA + (k % 3) * 2.1 + (Math.random() - 0.5) * 0.5, s = 3.6 + Math.random() * 1.2;
      p.p.copy(h); p.v.set(Math.cos(a) * s, 3.4 + Math.random() * 0.8, Math.sin(a) * s * 0.7); p.life = 1.2;
    }
    for (let i = 0; i < SN; i++) { const p = sp[i]; if (p.life > 0) { p.life -= dt; p.v.y -= 7 * dt; p.p.addScaledVector(p.v, dt); } sPos[i * 3] = p.p.x; sPos[i * 3 + 1] = p.life > 0 ? p.p.y : -99; sPos[i * 3 + 2] = p.p.z; }
    sGeo.attributes.position.needsUpdate = true;

    // mail carrier
    if (m.stage !== 'off') {
      m.t += dt;
      const moving = !!m.path?.length;
      if (moving) walk(m, dt, 2.3, null);
      m.pos.y = heightAt(m.pos.x, m.pos.z);
      mc.position.copy(m.pos); mc.rotation.y = m.face;
      const sw = moving ? Math.sin(t * 9) * 0.5 : 0; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; mBody.position.y = 0.95 + (moving ? Math.abs(Math.sin(t * 9)) * 0.04 : 0);
      if (!moving) {
        if (m.stage === 'toMailbox') { m.stage = 'mailbox'; m.t = 0; m.face = Math.PI; }
        else if (m.stage === 'mailbox' && m.t > 1.4) { mailFlag = true; m.stage = 'toDoor'; m.path = [V3(-6.6, 0, 8.4), V3(-5.5, 0, HOUSE.z1 + 1.15)]; notify({ icon: 'mail', text: 'A letter was left in the mailbox' }); }
        else if (m.stage === 'toDoor') {
          m.stage = 'ring'; m.t = 0; m.face = Math.PI; audio.sfx.doorbell?.();
          notify({ icon: 'bell', text: 'Doorbell · the mail carrier has a package', cam: 'porch', urgent: true });
          if (auto('bell')) tell('someone\'s at the door ✧ it\'s the mail carrier with a package. want me to open it?');
        } else if (m.stage === 'ring' && (state.doorOpen || m.t > 9)) {
          mBox.visible = false;
          if (state.doorOpen) notify({ icon: 'box', text: 'Package handed over at the door ♡' }); else { parcel.visible = true; notify({ icon: 'box', text: 'Package left on the porch', cam: 'porch' }); }
          m.stage = 'leave'; m.path = [V3(-8.4, 0, 9.2), V3(-14, 0, 9.1), ROUTE[0].clone()];
        } else if (m.stage === 'leave') { m.stage = 'off'; mc.visible = false; }
      }
    }
    yard.flag.rotation.z = mailFlag ? -1.2 : 0;

    // Pearl gets hungry → auto-feed
    if (state.hunger < 25 && performance.now() - lastAutoFeed > 60000 && auto('feed')) { lastAutoFeed = performance.now(); fire('feed', 'Pearl was hungry, feeder ran', () => command('feed', 1)); }

    camLook(dt, t);
  }

  return {
    update, visitor, camera, CAMS, AUTOS, ROOMS, debug: { m, v },
    get cam() { return camKey; }, setCam(k) { if (CAMS[k]) camKey = k; },
    motion, saveAutos,
    setAuto(id, on) { const a = AUTOS.find((x) => x.id === id); if (a) { a.on = on; saveAutos(); } },
    get vacuumInfo() { return { room: v.room ? ROOMS[v.room].label : null, pct: Math.round((v.done / v.total) * 100) }; },
    get dishInfo() { return { pct: Math.round(Math.min(1, dishT / DISH_TIME) * 100), left: Math.max(0, Math.ceil(DISH_TIME - dishT)) }; },
    get mailFlag() { return mailFlag; }, takeMail() { const had = mailFlag; mailFlag = false; return had; },
    get parcel() { return parcel.visible; }, takeParcel() { const had = parcel.visible; parcel.visible = false; return had; },
    parcelPos: parcel.position, visitorActive: () => m.stage !== 'off',
    welcome() { if ((state.time === 'night' || state.time === 'golden') && !state.lamp) fire('welcome', 'welcome home, lights on', () => command('lamp', true)); },
    interior: (k = camKey) => !CAMS[k].outdoor && k !== 'lake',
  };
}

function soft() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
