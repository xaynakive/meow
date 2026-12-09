// Furniture, device visuals and everything you can use. Every switch goes through command(device, value).
// The camera looks in from the south, so furniture stands against the north, east and west walls.
import * as THREE from 'three';
import * as M from './models.js';
import * as A from './apartment.js';
import { state, TIMES, TIME_LABEL } from './state.js';
import { command } from './link.js';
import { spriteTexture } from './textures.js';
import { CAT_NAME } from './cat.js';
import { toon } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const F = 4.01; // floor height
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];

export function furnish(scene, api) {
  const colliders = [], interactables = [], highlightables = new Map();
  const add = (obj, x, y, z, q = 0, collide = true) => { M.place(obj, x, y, z, q); scene.add(obj.group); if (collide) colliders.push(...obj.world); return obj; };
  const use = (id, pos, reach, prompt, fn, obj) => { interactables.push({ id, pos, reach, prompt, use: fn, obj }); if (obj) highlightables.set(id, obj); };

  // ============================================================ living room (x 27–38)
  const tabletCanvas = document.createElement('canvas'); tabletCanvas.width = 288; tabletCanvas.height = 200;
  const tablet = add(A.homeTablet(tabletCanvas), 28.2, 5.2, 17.04, 0, false);
  const lamp = add(M.floorLamp(), 29.55, F, 17.6);
  const sofa = add(M.sofa(), 32.8, F, 17.6);
  add(M.plant(3), 35.3, F, 17.5);
  const vinylCanvas = document.createElement('canvas'); vinylCanvas.width = vinylCanvas.height = 128;
  const record = add(A.recordPlayer(vinylCanvas), 37.1, F, 17.45);
  add(M.rug(), 32.6, F + 0.01, 21.6, 0, false);
  const table = add(M.teaTable(), 32.6, F, 21.4);
  const heater = add(M.radiator(), 27.2, F, 20.25, 1);
  const ac = add(M.airCon(), 27.36, 6.9, 24.5, 1, false);
  const food = add(M.foodStation(), 29.2, F, 29.4, 2);
  const catTree = add(A.catTree(), 37.44, F, 27.9, 3);
  const photo = [new THREE.Texture(), new THREE.Texture()];
  const pol1 = add(A.polaroid(photo[0]), 37.97, 6.1, 24.9, 3, false); pol1.group.rotation.z = 0.1;
  const pol2 = add(A.polaroid(photo[1]), 37.97, 5.75, 25.75, 3, false); pol2.group.rotation.z = -0.12;

  // fairy lights strung across the ceiling
  const bulbCols = [0xffb6cb, 0xffe1a0, 0xbfeee0, 0xd9c8ff];
  const bulbOn = bulbCols.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const bulbOff = bulbCols.map((c) => new THREE.MeshLambertMaterial({ color: new THREE.Color(c).multiplyScalar(0.6) }));
  const bulbs = [];
  const wireMat = new THREE.MeshLambertMaterial({ color: 0x6f8a70 });
  const bulbGeo = new THREE.BoxGeometry(0.1, 0.13, 0.1);
  for (const x of [29.4, 32.6, 35.8]) {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(V(x + Math.sin(t * 9) * 0.15, 7.9 - Math.sin(t * Math.PI) * 0.55, 17.1 + t * 12.8)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.015, 3, false), wireMat));
    for (let i = 1; i < 14; i++) { const b = new THREE.Mesh(bulbGeo, bulbOff[i % 4]); b.position.copy(curve.getPoint(i / 14)).add(V(0, -0.08, 0)); b.userData.ci = i % 4; scene.add(b); bulbs.push(b); }
  }

  // ============================================================ studio (x 39–46)
  const desk = add(A.codingDesk(), 41.4, F, 17.58);
  const codeCanvas = document.createElement('canvas'); codeCanvas.width = 408; codeCanvas.height = 148;
  const mon = add(A.monitor(codeCanvas), 41.25, F + 14 / 16, 17.42, 0, false);
  add(A.keyboard(), 41.25, F + 15 / 16, 18.0, 0, false);
  const laptopCanvas = document.createElement('canvas'); laptopCanvas.width = 248; laptopCanvas.height = 168;
  const laptop = add(M.laptop(laptopCanvas), 42.5, F + 15 / 16, 17.85, 0, false); laptop.group.rotation.y = -0.35;
  const dlamp = add(A.deskLamp(), 39.95, F + 15 / 16, 17.5, 0, false);
  add(A.officeChair(), 41.25, F, 18.85, 2);
  const bed = add(M.bed(), 44.62, F, 18.56);
  const phone = add(M.phone(), 44.0, F + 11 / 16, 19.4, 0, false); phone.group.rotation.y = 0.35;
  const clock = add(M.wallClock(), 45.97, 6.3, 23.2, 3, false);
  add(A.catBed(), 40.3, F, 28.6, 0, false);
  add(M.heartRug(), 42.4, F + 0.01, 24.5, 0, false);
  add(M.plant(5), 45.4, F, 29.3);

  // ============================================================ outside
  const signCanvas = document.createElement('canvas'); drawSign(signCanvas);
  const sign = add(M.sign(signCanvas), 35.6, 4, 40);
  const mail = add(M.mailbox(), 29, 4, 34);
  const bench = add(M.bench(), 21.5, 4, 17.6, 2); bench.group.rotation.y += 0.35;
  const scope = new THREE.Group();
  const sMat = toon('#5a4a6a'), sBrass = toon('#e0b45a');
  for (let i = 0; i < 3; i++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 4), sMat); const a = i * 2.1; leg.position.set(Math.cos(a) * 0.25, 0.68, Math.sin(a) * 0.25); leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); scope.add(leg); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 8), sBrass); tube.rotation.x = Math.PI / 2 - 0.25; tube.position.set(0, 1.45, -0.1); scope.add(tube);
  scope.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scope.position.set(51, 4, 17.6); scope.rotation.y = -0.4; scene.add(scope);
  colliders.push({ min: [50.6, 4, 17.2], max: [51.4, 6, 18] });
  const scopeObj = { group: scope, mesh: tube };

  // ============================================================ lights
  const L = (color, distance) => { const l = new THREE.PointLight(color, 0, distance, 1.4); scene.add(l); return l; };
  const lampLight = L(0xffcf96, 11); lampLight.position.set(29.55, 6.6, 18.0);
  const deskLight = L(0xffe2b8, 6); deskLight.position.set(40.2, 5.6, 18.1);
  const studioLight = L(0xffc4cf, 9); studioLight.position.set(43, 7.2, 22);
  const fairyLight = L(0xffc1d6, 12); fairyLight.position.set(32.6, 7.3, 23.5);
  const heatLight = L(0xff9a5c, 5); heatLight.position.set(27.9, 4.7, 20.25);
  const screenLight = L(0xc9b8ff, 4); screenLight.position.set(41.25, 5.6, 18.4); screenLight.intensity = 1.4;

  // ============================================================ particles
  const fx = [];
  function emitter(kind, size, origin, n, life, vel, spread) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3).fill(-99), age = new Float32Array(n).map(() => Math.random() * life);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: spriteTexture(kind), size, transparent: true, alphaTest: 0.3, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    const e = { pts, p, age, n, life, vel, spread, origin, on: false }; fx.push(e); return e;
  }
  const airFx = emitter('air', 0.16, V(27.95, 6.8, 24.5), 36, 1.6, V(1.0, -0.7, 0), V(0.1, 0.05, 2.2));
  const heatFx = emitter('heat', 0.14, V(27.7, 5.0, 20.25), 30, 1.4, V(0.15, 0.7, 0), V(0.1, 0.05, 2.0));
  const noteFx = emitter('note', 0.22, V(37.1, 5.4, 17.7), 10, 2.2, V(-0.1, 0.5, 0.25), V(0.3, 0.05, 0.1));
  const crumbFx = emitter('spark', 0.12, V(29.5, 4.9, 29.2), 14, 0.6, V(0, -1.2, -0.3), V(0.05, 0.02, 0.05));
  function tickFx(dt) {
    for (const e of fx) {
      e.pts.visible = e.on || e.age.some((a) => a < e.life);
      if (!e.pts.visible) continue;
      for (let i = 0; i < e.n; i++) {
        e.age[i] += dt;
        if (e.age[i] > e.life) {
          if (!e.on) { e.p[i * 3 + 1] = -99; continue; }
          e.age[i] = 0;
          e.p[i * 3] = e.origin.x + (Math.random() - 0.5) * e.spread.x;
          e.p[i * 3 + 1] = e.origin.y + (Math.random() - 0.5) * e.spread.y;
          e.p[i * 3 + 2] = e.origin.z + (Math.random() - 0.5) * e.spread.z;
        }
        e.p[i * 3] += e.vel.x * dt; e.p[i * 3 + 1] += e.vel.y * dt; e.p[i * 3 + 2] += e.vel.z * dt;
      }
      e.pts.geometry.attributes.position.needsUpdate = true;
    }
  }

  // ============================================================ screens
  function drawTablet() {
    const c = tabletCanvas.getContext('2d'), W = 288, H = 200;
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f6d7c8'); g.addColorStop(1, '#cbd9f2');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2f2a38'; c.font = 'bold 22px Geist, sans-serif'; c.fillText('meow home', 14, 30);
    c.font = '13px Geist, sans-serif'; c.fillStyle = '#5c5468';
    c.fillText(`${state.roomTemp.toFixed(1)}° inside · ${state.heating ? 'heating' : state.cooling ? 'cooling' : state.mode}`, 14, 50);
    const tiles = [['Lamps', state.lamp, '#ffcf6a'], ['Fairy', state.fairy, '#ff9ec3'], ['Heat', state.heating || state.mode === 'heat', '#ff8a6a'],
      ['AC', state.cooling || state.mode === 'cool', '#6cb8ff'], [CAT_NAME, state.hunger > 40, '#8fd6b5'], ['Music', state.radio, '#b9a2f0']];
    tiles.forEach(([name, on, col], i) => {
      const x = 14 + (i % 3) * 90, y = 64 + Math.floor(i / 3) * 64;
      c.fillStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.35)'; round(c, x, y, 82, 56, 12); c.fill();
      c.fillStyle = on ? col : 'rgba(80,70,90,.35)'; c.beginPath(); c.arc(x + 18, y + 18, 9, 0, 7); c.fill();
      c.fillStyle = '#2f2a38'; c.font = 'bold 13px Geist, sans-serif'; c.fillText(name, x + 10, y + 44);
      c.font = '11px Geist, sans-serif'; c.fillStyle = '#8a8296'; c.fillText(on ? 'On' : 'Off', x + 56, y + 22);
    });
    tablet.parts.screenTex.needsUpdate = true;
  }
  const CODE = [['kw', 'import'], ['tx', ' { meow } '], ['kw', 'from'], ['st', " './luvr.io'"], ['nl'], ['nl'],
    ['kw', 'const'], ['tx', ' home = '], ['fn', 'meow'], ['tx', '.'], ['fn', 'house'], ['tx', '({'], ['nl'],
    ['tx', '  city: '], ['st', "'Zurich'"], ['tx', ', cat: '], ['st', `'${CAT_NAME}'`], ['tx', ','], ['nl'],
    ['tx', '  vibe: '], ['st', "'cozy'"], ['tx', ', bugs: '], ['nm', '0'], ['nl'], ['tx', '})'], ['nl'], ['nl'],
    ['kw', 'await'], ['tx', ' home.'], ['fn', 'deploy'], ['tx', '('], ['st', "'meow.luvr.io'"], ['tx', ')'], ['nl']];
  const COL = { kw: '#f39cc1', tx: '#e9e4f6', st: '#b7e8c9', fn: '#a9cff8', nm: '#ffd88a' };
  const codeLen = CODE.reduce((n, [, t]) => n + (t ? t.length : 0), 0);
  let typed = 0, lastType = 0;
  function drawCode(now) {
    const c = codeCanvas.getContext('2d'), W = 408, H = 148;
    c.fillStyle = '#2b2840'; c.fillRect(0, 0, W, H); c.fillStyle = '#353150'; c.fillRect(0, 0, W, 16);
    ['#ff8fab', '#ffd76a', '#8fe0b0'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(10 + i * 12, 8, 3.5, 0, 7); c.fill(); });
    c.fillStyle = '#c9c2e0'; c.font = '10px monospace'; c.fillText('home.js', 52, 11);
    let x = 26, y = 32, line = 1, count = 0;
    c.font = '11px monospace'; c.fillStyle = '#6a6388'; c.fillText('1', 6, y);
    outer: for (const [k, txt] of CODE) {
      if (k === 'nl') { line++; y += 14; x = 26; c.fillStyle = '#6a6388'; c.fillText(String(line), 6, y); continue; }
      for (const ch of txt) { if (count++ >= typed) break outer; c.fillStyle = COL[k]; c.fillText(ch, x, y); x += 6.6; }
    }
    if (Math.floor(now * 2) % 2) { c.fillStyle = '#f39cc1'; c.fillRect(x, y - 10, 6, 12); }
    mon.parts.screenTex.needsUpdate = true;
  }
  let paintLaptop = () => {};
  function drawLaptop() { paintLaptop(laptopCanvas); laptop.parts.screenTex.needsUpdate = true; }

  const loader = new THREE.TextureLoader();
  function setTheme({ p1, p2, vinyl }) {
    [p1, p2].forEach((url, i) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; const p = i ? pol2 : pol1; p.parts.photo.map = t; p.parts.photo.needsUpdate = true; }));
    const img = new Image();
    img.onload = () => { const c = vinylCanvas.getContext('2d'); c.clearRect(0, 0, 128, 128); c.drawImage(img, 0, 0, 128, 128); record.parts.vinylTex.needsUpdate = true; };
    img.src = vinyl;
  }

  // ============================================================ interactions
  const lampPrompt = () => (state.lamp ? 'turn the lights off' : 'turn the lights on');
  const toggleLamp = () => {
    command('lamp', !state.lamp);
    api.say(state.lamp ? pickLine(['ahh, warm light.', 'cozy mode: on.']) : pickLine(['lights off… shh.', 'dim and dreamy.']));
    api.sfx('click');
  };
  use('floorLamp', V(29.55, 5.2, 18.0), 2.2, lampPrompt, toggleLamp, lamp);
  use('deskLamp', V(40.0, 5.2, 18.0), 1.9, lampPrompt, toggleLamp, dlamp);
  use('fairy', V(32.6, 5.2, 24.5), 2.0, () => (state.fairy ? 'turn the fairy lights off' : 'turn the fairy lights on'), () => {
    command('fairy', !state.fairy); api.say(state.fairy ? 'twinkle twinkle.' : 'fairy lights resting.'); api.sfx('click');
  });
  use('heater', V(27.8, 4.6, 20.25), 2.0, () => (state.mode === 'heat' ? 'turn the heater off' : 'turn the heater on'), () => {
    command('mode', state.mode === 'heat' ? 'off' : 'heat');
    api.say(state.mode === 'heat' ? `heater on, warming up to ${state.target.toFixed(1)}°` : 'heater off.'); api.sfx('click');
  }, heater);
  use('ac', V(27.9, 5.4, 24.5), 2.0, () => (state.mode === 'cool' ? 'turn the AC off' : 'turn the AC on'), () => {
    command('mode', state.mode === 'cool' ? 'off' : 'cool');
    api.say(state.mode === 'cool' ? `AC on, cooling to ${state.target.toFixed(1)}°` : 'AC off.'); api.sfx('click');
  }, ac);
  use('tablet', V(28.2, 5.2, 17.7), 1.8, () => 'open the Home app', () => api.openOS('laptop', 'home'), tablet);
  let feedAnim = 0;
  use('food', V(29.3, 4.5, 28.6), 1.9, () => `feed ${CAT_NAME}`, () => {
    command('feed', 1);
    feedAnim = 1.2; crumbFx.on = true; setTimeout(() => (crumbFx.on = false), 900);
    api.say(pickLine([`dinner's served, ${CAT_NAME}.`, `${CAT_NAME} came running!`])); api.sfx('feed');
  }, food);
  use('record', V(37.1, 5.0, 18.0), 1.9, () => (state.radio ? 'stop the record' : 'play a record'), () => {
    api.setRadio(!state.radio); api.say(state.radio ? `now playing: ${api.trackName()}` : 'record paused.');
  }, record);
  use('laptop', V(42.5, 5.1, 18.2), 1.8, () => 'open meow OS', () => api.openOS('laptop'), laptop);
  use('monitor', V(41.25, 5.3, 18.3), 1.9, () => 'code for a bit', () => { typed = 0; api.say(pickLine(['one more commit…', 'it works on my machine.', 'deploying to meow.luvr.io!'])); }, mon);
  use('phone', V(44.0, 4.8, 19.6), 1.8, () => 'check my phone', () => api.openOS('phone'), phone);
  use('bed', V(44.6, 4.6, 20.0), 2.2, () => `nap until ${TIME_LABEL[TIMES[(TIMES.indexOf(state.time) + 1) % 4]]}`, () => api.nap(), bed);
  use('sofa', V(32.8, 4.8, 18.4), 1.9, () => 'sit for a bit', () => api.say(pickLine(['so squishy.', `${CAT_NAME} usually steals this spot.`])), sofa);
  use('table', V(32.6, 4.7, 21.4), 1.8, () => 'have some tea', () => api.say(pickLine(['chamomile. calming.', 'still warm.'])), table);
  use('clock', V(45.3, 5.6, 23.2), 1.8, () => 'check the time', () => api.say(`it's ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} out in the real world.`), clock);
  use('catTree', V(36.9, 5, 27.9), 1.9, () => `${CAT_NAME}'s tower`, () => api.say(`${CAT_NAME}'s throne. I'm not allowed up there.`), catTree);
  use('sign', V(35.6, 5.2, 40.4), 2.3, () => 'read the sign', () => api.say('"meow home. a smart home, ruled by a cat." accurate.'), sign);
  use('mailbox', V(29, 5, 34.4), 1.9, () => 'check the mail', () => api.say(pickLine(['a letter from luvr.io: "more rooms coming soon".', 'a postcard of the Alps. from the Alps.'])), mail);
  use('bench', V(21.5, 4.8, 18.2), 2.2, () => 'watch the lake', () => api.say(pickLine(['the sun on the water… perfect.', 'mountains, lake, flowers. not bad at all.'])), bench);
  use('scope', V(51, 5, 17.8), 1.9, () => 'look through the scope', () => api.say(pickLine(['the Alps look close enough to touch.', 'I can see a sailboat!'])), scopeObj);

  // ============================================================ per-frame visuals
  let t = 0, lastSlow = 0;
  const warm = new THREE.Color(0x8a3a18), black = new THREE.Color(0x000000);
  function update(dt) {
    t += dt;
    const lampOn = state.lamp;
    lamp.parts.shade.material.emissive.setHex(lampOn ? 0xb08040 : 0x000000);
    dlamp.parts.shade.material.emissive.setHex(lampOn ? 0xb08a40 : 0x000000);
    lampLight.intensity = lampOn ? 9 : 0; deskLight.intensity = lampOn ? 3 : 0; studioLight.intensity = lampOn ? 4 : 0;
    for (const b of bulbs) b.material = state.fairy && Math.sin(t * 2 + b.position.z * 2 + b.position.x) > -0.6 ? bulbOn[b.userData.ci] : bulbOff[b.userData.ci];
    fairyLight.intensity = state.fairy ? 4 + Math.sin(t * 2) * 0.5 : 0;
    heater.mesh.material.emissive.lerp(state.heating ? warm : black, Math.min(1, dt * 3));
    heatLight.intensity += ((state.heating ? 4 : 0) - heatLight.intensity) * Math.min(1, dt * 3);
    heatFx.on = state.heating;
    ac.parts.led.material.emissive.setHex(state.cooling ? 0x4aa8ff : state.mode !== 'off' ? 0x2a6a4a : 0x000000);
    ac.parts.flap.pivot.rotation.x += ((state.cooling ? -0.9 : 0) - ac.parts.flap.pivot.rotation.x) * Math.min(1, dt * 3);
    airFx.on = state.cooling;
    const fill = Math.max(0.02, state.hunger / 100);
    food.parts.food.pivot.scale.set(0.6 + fill * 0.4, 0.4 + fill * 1.4, 0.6 + fill * 0.4);
    food.parts.food.pivot.visible = state.hunger > 3;
    if (feedAnim > 0) feedAnim -= dt;
    food.parts.flap.pivot.rotation.z = feedAnim > 0 ? Math.sin(Math.min(1, (1.2 - feedAnim) * 2) * Math.PI) * 1.2 : 0;
    if (state.radio) record.parts.disc.rotation.y -= dt * 3.5;
    noteFx.on = state.radio;
    phone.parts.screen.material.emissive.setHex(0x8a4a5e);
    if (t - lastType > 0.09) { lastType = t; typed = typed >= codeLen + 30 ? 0 : typed + 1; drawCode(t); }
    if (t - lastSlow > 0.5) { lastSlow = t; drawTablet(); }
    tickFx(dt);
  }

  let lit = null;
  function highlight(id) {
    const obj = id ? highlightables.get(id) : null;
    if (obj === lit) return;
    if (lit?.mesh?.material?.emissive) lit.mesh.material.emissive.setHex(0x000000);
    lit = obj;
  }
  function tickHighlight(time) {
    if (!lit?.mesh?.material?.emissive || (lit === heater && state.heating)) return;
    const k = 0.12 + Math.sin(time * 5) * 0.06;
    lit.mesh.material.emissive.setRGB(k, k * 0.85, k * 0.9);
  }
  for (const obj of highlightables.values()) if (obj.mesh) obj.mesh.material = obj.mesh.material.clone();
  const clickables = [];
  for (const it of interactables) if (it.obj) it.obj.group.traverse((o) => { if (o.isMesh) { o.userData.use = it; clickables.push(o); } });

  drawTablet(); drawCode(0); drawLaptop();
  return {
    colliders, interactables, clickables, update, highlight, tickHighlight, setTheme,
    setLaptopPainter(fn) { paintLaptop = fn; drawLaptop(); }, drawLaptop,
    houseCamPose: { pos: V(36.5, 16, 36.5), look: V(36.5, 4.4, 23.5) },
    catWorld: {
      spots: [
        { pos: V(32.0, 4, 18.9), seat: V(32.0, 4, 17.9), perch: 0.78 },
        { pos: V(36.6, 4, 27.9), seat: V(37.5, 4, 27.9), perch: 2.65 },
        { pos: V(31.4, 4, 23.6) },
        { pos: V(28.4, 4, 20.3) },
        { pos: V(34.6, 4, 18.7) },
        { pos: V(40.3, 4, 28.6), perch: 0.1 },
        { pos: V(43.0, 4, 21.2), seat: V(44.4, 4, 19.4), perch: 0.7 },
        { pos: V(42.4, 4, 20.0) },
      ],
      bowl: V(29.5, 4, 28.4),
      bed: V(40.3, 4, 28.6),
      doorway: V(38.5, 4, 23),
    },
  };
}

function round(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function drawSign(c) {
  c.width = 116; c.height = 60;
  const x = c.getContext('2d');
  x.fillStyle = '#ead0ad'; x.fillRect(0, 0, 116, 60);
  x.fillStyle = '#dcb68c'; for (let y = 9; y < 60; y += 10) x.fillRect(0, y, 116, 1);
  x.textAlign = 'center';
  x.fillStyle = '#8a4a58'; x.font = 'italic 22px "Instrument Serif", serif'; x.fillText('meow home', 52, 25);
  x.fillStyle = '#d0587a';
  for (const [a, b] of [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) x.fillRect(100 + a, 15 + b, 1, 1);
  x.fillStyle = '#8a4a58'; x.font = '9px "Geist Mono", monospace';
  x.fillText('a smart home,', 58, 40); x.fillText('ruled by a cat', 58, 51);
}
