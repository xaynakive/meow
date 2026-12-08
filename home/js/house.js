// Furnishes the cottage and garden, drives every device's visuals, and lists what Pearl can use.
import * as THREE from 'three';
import * as M from './models.js';
import { state, mood, TIMES, TIME_LABEL } from './state.js';
import { command } from './link.js';
import { drawPearlPortrait } from './pearl.js';
import { spriteTexture } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function furnish(scene, api) {
  const colliders = [];
  const interactables = [];
  const highlightables = new Map();
  const add = (obj, x, y, z, q = 0, collide = true) => {
    M.place(obj, x, y, z, q);
    scene.add(obj.group);
    if (collide) colliders.push(...obj.world);
    return obj;
  };
  const use = (id, pos, reach, prompt, fn, obj) => {
    interactables.push({ id, pos, reach, prompt, use: fn });
    if (obj) highlightables.set(id, obj);
  };

  // ------------------------------------------------------------ living room
  const sofa = add(M.sofa(), 31, 4, 17.58);
  add(M.rug(), 31, 4.001, 20.9, 0, false);
  const table = add(M.teaTable(), 31, 4, 20.7);
  const lamp = add(M.floorLamp(), 33.3, 4, 17.55);
  const cab = add(M.cabinet(), 35.85, 4, 17.42);
  const radio = add(M.boombox(), 35.85, 4 + 13 / 16, 17.4, 0, false);
  const shelf = add(M.bookshelf(), 27.38, 4, 27.55, 1);
  const ac = add(M.airCon(), 27.35, 6.95, 24.4, 1, false);
  const heater = add(M.radiator(), 35.5, 4, 29.78, 2);
  const panel = add(M.wallPanel(), 33.5, 5.0, 29.97, 2, false);
  const food = add(M.foodStation(), 36.85, 4, 26.1);
  add(M.plant(3), 27.6, 4, 17.6);
  add(M.plant(9), 27.6, 4, 29.4);
  const portrait = drawPearlPortrait(document.createElement('canvas'));
  add(M.pictureFrame(portrait), 37.97, 5.5, 19.6, 3, false);
  const clock = add(M.wallClock(), 37.96, 6.2, 25.4, 3, false);

  // fairy lights: a sagging string with soft bulbs
  const fairy = new THREE.Group();
  const bulbCols = [0xffb6cb, 0xffe1a0, 0xbfeee0, 0xd9c8ff];
  const bulbOn = bulbCols.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const bulbOff = bulbCols.map((c) => new THREE.MeshLambertMaterial({ color: new THREE.Color(c).multiplyScalar(0.75) }));
  const bulbs = [];
  const wire = new THREE.MeshLambertMaterial({ color: 0x8fb89a });
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120, x = 27.3 + t * 10.4;
    const swag = Math.abs(Math.sin(t * Math.PI * 3));
    pts.push(V(x, 7.72 - swag * 0.38, 17.07));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  fairy.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.012, 4, false), wire));
  const bulbGeo = new THREE.BoxGeometry(0.09, 0.12, 0.09);
  for (let i = 1; i < 30; i++) {
    const p = curve.getPoint(i / 30);
    const b = new THREE.Mesh(bulbGeo, bulbOff[i % 4]);
    b.position.copy(p).add(V(0, -0.07, 0.02));
    b.userData.ci = i % 4;
    fairy.add(b); bulbs.push(b);
  }
  scene.add(fairy);

  // ------------------------------------------------------------ bedroom
  const bed = add(M.bed(), 44.62, 4, 18.56);
  const phone = add(M.phone(), 43.9, 4 + 11 / 16, 19.3, 0, false);
  phone.group.rotation.y = 0.35;
  const side = add(M.bedsideTable(), 45.55, 4, 20.72, 3);
  const desk = add(M.desk(), 40.32, 4, 17.58);
  const laptopCanvas = document.createElement('canvas');
  laptopCanvas.width = 248; laptopCanvas.height = 168;
  const laptop = add(M.laptop(laptopCanvas), 40.1, 4 + 14 / 16, 17.75, 0, false);
  add(M.chair(), 40.3, 4, 18.95, 2);
  const wheel = add(M.wheel(), 39.45, 4, 27.9, 1);
  const wardrobe = add(M.wardrobe(), 44.62, 4, 29.56, 2);
  add(M.heartRug(), 42.3, 4.001, 24.3, 0, false);
  add(M.plant(5), 39.55, 4, 20.3);

  // ------------------------------------------------------------ outside
  const door = M.door();
  door.group.position.set(31, 4, 30.5);
  scene.add(door.group);
  const signCanvas = document.createElement('canvas');
  drawSign(signCanvas);
  const sign = add(M.sign(signCanvas), 35.6, 4, 58.6);
  const mail = add(M.mailbox(), 28.6, 4, 33.6);
  const bench = add(M.bench(), 20.6, 4, 55.7, 2);
  add(M.flowerBox(30, 2), 29.0, 4.55, 31.2, 0, false);
  add(M.flowerBox(46, 5), 35.5, 4.55, 31.2, 0, false);
  add(M.flowerBox(46, 8), 41.5, 4.55, 31.2, 0, false);
  add(M.railing(80), 29.06, 4, 48.5);
  add(M.railing(80), 34.94, 4, 48.5);
  for (const [x, z, s] of [[6.5, 40.5, 2], [22.5, 51.5, 4], [7.5, 53.6, 6], [52, 46, 7], [57, 50.5, 3]]) add(M.rock(s), x, 3.9, z, s % 4);
  const lanterns = [];
  for (const [x, z] of [[29.2, 36], [34.8, 36], [29.2, 43], [34.8, 43], [29.2, 54], [34.8, 54], [29.2, 60.5]]) lanterns.push(add(M.lantern(), x, 4, z));

  // ------------------------------------------------------------ lights
  const L = (color, intensity, distance, decay = 1.4) => { const l = new THREE.PointLight(color, intensity, distance, decay); scene.add(l); return l; };
  const lampLight = L(0xffd4a0, 0, 11); lampLight.position.set(33.3, 6.6, 17.9);
  const bedLight = L(0xffc4cf, 0, 7); bedLight.position.set(45.3, 5.6, 20.7);
  const fairyLight = L(0xffc1d6, 0, 9); fairyLight.position.set(32.5, 7.1, 17.6);
  const heatLight = L(0xff9a5c, 0, 5); heatLight.position.set(35.5, 4.7, 29.2);
  const porchLight = L(0xffe0a8, 0, 9); porchLight.position.set(32, 6.6, 31.8);
  const laptopLight = L(0xbfeee0, 0.8, 3); laptopLight.position.set(40.1, 5.4, 18.2);

  // ------------------------------------------------------------ particles (AC air, heater shimmer, music notes, food)
  const fx = [];
  function emitter(kind, size, origin, n, life, vel, spread) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3); const age = new Float32Array(n).map(() => Math.random() * life);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: spriteTexture(kind), size, transparent: true, alphaTest: 0.3, depthWrite: false });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false;
    scene.add(pts);
    const e = { pts, p, age, n, life, vel, spread, origin, on: false };
    fx.push(e);
    return e;
  }
  const airFx = emitter('air', 0.14, V(27.9, 6.9, 24.4), 36, 1.6, V(1.0, -0.7, 0), V(0.1, 0.05, 1.1));
  const heatFx = emitter('heat', 0.12, V(35.5, 5.0, 29.55), 30, 1.4, V(0, 0.7, -0.15), V(1.0, 0.05, 0.1));
  const noteFx = emitter('note', 0.2, V(35.85, 5.6, 17.6), 10, 2.2, V(0.1, 0.5, 0.25), V(0.25, 0.05, 0.1));
  const crumbFx = emitter('spark', 0.1, V(36.45, 4.9, 26.7), 14, 0.6, V(-0.4, -1.2, 0), V(0.05, 0.02, 0.05));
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

  // ------------------------------------------------------------ screens
  const thermoCanvas = document.createElement('canvas');
  thermoCanvas.width = 96; thermoCanvas.height = 64;
  const thermoTex = new THREE.CanvasTexture(thermoCanvas);
  thermoTex.magFilter = THREE.NearestFilter; thermoTex.colorSpace = THREE.SRGBColorSpace;
  const thermoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ map: thermoTex }));
  thermoScreen.position.set(0, 0.42, 0.075);
  panel.group.add(thermoScreen);
  function drawThermo() {
    const c = thermoCanvas.getContext('2d');
    const g = c.createLinearGradient(0, 0, 96, 64);
    const hot = state.heating, cold = state.cooling;
    g.addColorStop(0, hot ? '#ffd9c2' : cold ? '#d3ecfb' : '#dff3ea'); g.addColorStop(1, hot ? '#ffb8a0' : cold ? '#b7dcf5' : '#c4e8d8');
    c.fillStyle = g; c.fillRect(0, 0, 96, 64);
    c.fillStyle = '#4a3f4f'; c.textAlign = 'center';
    c.font = 'bold 26px "Pixelify Sans", monospace'; c.fillText(state.roomTemp.toFixed(1) + '°', 48, 32);
    c.font = '12px "Pixelify Sans", monospace';
    c.fillText(`${state.mode.toUpperCase()} → ${state.target.toFixed(1)}°`, 48, 50);
    c.fillStyle = hot ? '#ff7a59' : cold ? '#4fa8e0' : '#9fcfba';
    c.fillRect(6, 56, 84, 3);
    thermoTex.needsUpdate = true;
  }

  let paintLaptop = defaultLaptopPainter;
  function drawLaptop() { paintLaptop(laptopCanvas); laptop.parts.screenTex.needsUpdate = true; }

  // ------------------------------------------------------------ interactions
  const lampPrompt = () => (state.lamp ? 'turn off the lamps' : 'turn on the lamps');
  const toggleLamp = () => {
    command('lamp', !state.lamp);
    api.say(state.lamp ? pickLine(['ahh, warm light ♡', 'cozy mode: on.', 'click! much better.']) : pickLine(['lights off… shh.', 'dim and dreamy.', 'click. so quiet now.']));
    api.sfx('click');
  };
  use('floorLamp', V(33.3, 5.2, 17.9), 2.3, lampPrompt, toggleLamp, lamp);
  use('bedLamp', V(45.3, 5, 20.7), 2.1, lampPrompt, toggleLamp, side);
  use('fairy', V(32.5, 5.4, 17.9), 2.4, () => (state.fairy ? 'turn off the fairy lights' : 'turn on the fairy lights'), () => {
    command('fairy', !state.fairy);
    api.say(state.fairy ? 'twinkle twinkle ✧' : 'fairy lights resting.');
    api.sfx('click');
  });
  use('heater', V(35.5, 4.6, 29.2), 2.0, () => (state.mode === 'heat' ? 'switch the heater off' : 'switch the heater on'), () => {
    command('mode', state.mode === 'heat' ? 'off' : 'heat');
    api.say(state.mode === 'heat' ? `heater on. warming up to ${state.target.toFixed(1)}°…` : 'heater off.');
    api.sfx('click');
  }, heater);
  use('ac', V(27.8, 5.2, 24.4), 2.4, () => (state.mode === 'cool' ? 'switch the AC off' : 'switch the AC on'), () => {
    command('mode', state.mode === 'cool' ? 'off' : 'cool');
    api.say(state.mode === 'cool' ? `AC on. cooling to ${state.target.toFixed(1)}° ❄` : 'AC off.');
    api.sfx('click');
  }, ac);
  use('thermostat', V(33.5, 5.3, 29.5), 1.8, () => `thermostat: ${state.mode} → next mode`, () => {
    const order = ['off', 'heat', 'cool', 'auto'];
    const next = order[(order.indexOf(state.mode) + 1) % order.length];
    command('mode', next);
    api.say({ off: 'climate off.', heat: 'heat mode.', cool: 'cool mode.', auto: 'auto: I\'ll keep it just right.' }[next] + ` it's ${state.roomTemp.toFixed(1)}° in here.`);
    api.sfx('beep');
  }, panel);
  let feedAnim = 0;
  use('food', V(36.4, 4.5, 26.6), 2.0, () => 'drop some food', () => {
    command('feed', 1);
    feedAnim = 1.2;
    crumbFx.on = true; setTimeout(() => (crumbFx.on = false), 900);
    api.say(pickLine(['nom nom nom ♡', 'sunflower seeds! my favourite.', 'crunchy crunchy. thank you!']));
    api.sfx('feed');
    api.bubble('♥');
  }, food);
  use('radio', V(35.85, 5.1, 17.8), 2.0, () => (state.radio ? 'stop the music' : 'play some music'), () => {
    api.setRadio(!state.radio);
    api.say(state.radio ? `♪ now playing: ${api.trackName()}` : 'music paused.');
  }, radio);
  use('laptop', V(40.1, 5.1, 18.0), 2.0, () => 'open luvr OS on the laptop', () => api.openOS('laptop'), laptop);
  use('phone', V(43.9, 4.8, 19.3), 1.9, () => 'check my phone', () => api.openOS('phone'), phone);
  use('bed', V(44.6, 4.6, 19.4), 2.4, () => `nap until ${TIME_LABEL[TIMES[(TIMES.indexOf(state.time) + 1) % 4]]}`, () => api.nap(), bed);
  let spin = 0;
  use('wheel', V(39.7, 4.8, 27.9), 2.0, () => 'run on my wheel', () => {
    spin = 4;
    api.say(pickLine(['wheee! cardio time.', 'run run run run…', 'I could do this all day.']));
    api.sfx('wheel');
  }, wheel);
  use('bookshelf', V(27.8, 5, 27.5), 2.0, () => 'read something', () => api.say(pickLine([
    '"the very hungry hamster". a classic.', 'a cookbook. every recipe is just seeds.', 'a book about the sea. I want to see it someday… oh wait, it\'s right outside.',
    '"MQTT for small paws". riveting.', 'a sticker book! I already used all the hearts.'])), shelf);
  use('sofa', V(31, 4.8, 18.2), 2.0, () => 'sit for a bit', () => api.say(pickLine(['so squishy.', 'perfect sofa, perfect day.', 'I could nap here… but the bed is right there.'])), sofa);
  use('table', V(31, 4.7, 20.7), 1.9, () => 'have some tea', () => api.say(pickLine(['chamomile. calming.', 'a cookie for me, a cookie for… also me.', 'still warm ♡'])), table);
  use('clock', V(37.4, 5.6, 25.4), 1.8, () => 'check the time', () => {
    const d = new Date();
    api.say(`it's ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} out in the real world.`);
  }, clock);
  use('wardrobe', V(44.6, 5, 29), 2.0, () => 'open the wardrobe', () => api.say(pickLine(['lilac scarf, lilac scarf, lilac scarf… I have a type.', 'a tiny raincoat for the autumn!', 'mittens. hamster-size.'])), wardrobe);
  use('sign', V(35.6, 5.2, 59.0), 2.4, () => 'read the sign', () => api.say('"luvr home ♡ — a smart house, ruled by Pearl." that\'s me!'), sign);
  use('mailbox', V(28.6, 5, 33.9), 2.0, () => 'check the mail', () => api.say(pickLine([
    'a letter from luvr.io: "more rooms coming soon". ooh!', 'a postcard of the sea. from the sea. hm.', 'nothing today. maybe tomorrow ♡'])), mail);
  use('bench', V(20.6, 4.8, 55.2), 2.3, () => 'sit by the pond', () => api.say(pickLine(['the pond is all sparkly.', 'I can hear the sea from here.', 'such a calm little garden.'])), bench);
  use('frame', V(37.4, 5.6, 19.6), 1.8, () => 'look at the photo', () => api.say('my portrait! I look very important.'));

  // ------------------------------------------------------------ per-frame visuals
  let doorOpen = 0, t = 0, lastThermo = 0;
  const warm = new THREE.Color(0x8a3a18), black = new THREE.Color(0x000000);
  function update(dt, ctx) {
    t += dt;
    const night = ctx.night;
    // door opens when Pearl walks up
    const near = Math.hypot(ctx.player.x - 32, ctx.player.z - 30.5) < 2.6;
    doorOpen += ((near ? 1 : 0) - doorOpen) * Math.min(1, dt * 6);
    door.group.rotation.y = doorOpen * 1.7;
    const cam = ctx.camera;
    door.group.visible = !(cam && Math.abs(cam.z - 30.5) < 1.6 && cam.x > 29.5 && cam.x < 34.5 && cam.y < 8);

    // lamps
    const lampOn = state.lamp;
    lamp.parts.shade.material.emissive.setHex(lampOn ? 0xb08040 : 0x000000);
    side.parts.shade.material.emissive.setHex(lampOn ? 0xa04a60 : 0x000000);
    lampLight.intensity = lampOn ? 7 : 0;
    bedLight.intensity = lampOn ? 3.2 : 0;
    // fairy lights twinkle
    for (const b of bulbs) {
      const on = state.fairy && (Math.sin(t * 2 + b.position.x * 3) > -0.6);
      b.material = on ? bulbOn[b.userData.ci] : bulbOff[b.userData.ci];
    }
    fairyLight.intensity = state.fairy ? 2.6 + Math.sin(t * 2) * 0.4 : 0;
    // heater + AC
    const h = state.heating;
    heater.mesh.material.emissive.lerp(h ? warm : black, Math.min(1, dt * 3));
    heatLight.intensity += ((h ? 3.5 : 0) - heatLight.intensity) * Math.min(1, dt * 3);
    heatFx.on = h;
    const c = state.cooling;
    ac.parts.led.material.emissive.setHex(c ? 0x4aa8ff : state.mode !== 'off' ? 0x2a6a4a : 0x000000);
    ac.parts.flap.pivot.rotation.x += ((c ? 0.9 : 0) - ac.parts.flap.pivot.rotation.x) * Math.min(1, dt * 3);
    airFx.on = c;
    // food bowl fill + feeder flap
    const fill = Math.max(0.02, state.hunger / 100);
    food.parts.food.pivot.scale.set(0.6 + fill * 0.4, 0.4 + fill * 1.4, 0.6 + fill * 0.4);
    food.parts.food.pivot.visible = state.hunger > 3;
    if (feedAnim > 0) feedAnim -= dt;
    food.parts.flap.pivot.rotation.z = feedAnim > 0 ? Math.sin(Math.min(1, (1.2 - feedAnim) * 2) * Math.PI) * 1.2 : 0;
    // radio
    const beat = state.radio ? Math.abs(Math.sin(t * 6.2)) : 0;
    for (const k of ['spkL', 'spkR']) radio.parts[k].pivot.scale.setScalar(1 + beat * 0.12);
    noteFx.on = state.radio;
    // wheel
    if (spin > 0) { spin -= dt; wheel.parts.ring.pivot.rotation.z -= dt * 7 * Math.min(1, spin); }
    // lanterns + porch at night
    for (const l of lanterns) l.parts.glow.material.emissive.setHex(night > 0.5 ? 0xc08a3a : 0x000000);
    porchLight.intensity = night > 0.5 ? 4 : 0;
    // screens
    phone.parts.screen.material.emissive.setHex(0x8a4a5e);
    laptopLight.intensity = 0.6 + (state.room === 'bedroom' ? 0.5 : 0);
    if (t - lastThermo > 0.5) { lastThermo = t; drawThermo(); }
    tickFx(dt);
  }

  // highlight what Pearl is looking at
  let lit = null;
  function highlight(id) {
    const obj = id ? highlightables.get(id) : null;
    if (obj === lit) return;
    if (lit?.mesh?.material?.emissive && !lit.keepEmissive) lit.mesh.material.emissive.setHex(0x000000);
    lit = obj;
  }
  function tickHighlight(t) {
    if (!lit?.mesh?.material?.emissive) return;
    if (lit === heater && state.heating) return;
    const k = 0.1 + Math.sin(t * 5) * 0.05;
    lit.mesh.material.emissive.setRGB(k, k * 0.85, k * 0.9);
  }
  // make sure furniture with highlight has its own material
  for (const obj of highlightables.values()) if (obj.mesh) obj.mesh.material = obj.mesh.material.clone();

  drawThermo();
  drawLaptop();
  return {
    colliders, interactables, update, highlight, tickHighlight,
    setLaptopPainter(fn) { paintLaptop = fn; drawLaptop(); }, drawLaptop,
    houseCamPose: { pos: V(28.4, 7.3, 28.6), look: V(33.5, 4.6, 19.5) },
    doorPos: V(32, 4, 30.5),
  };
}

function drawSign(c) {
  c.width = 116; c.height = 60;
  const x = c.getContext('2d');
  x.fillStyle = '#ead0ad'; x.fillRect(0, 0, 116, 60);
  x.fillStyle = '#dcb68c'; for (let y = 9; y < 60; y += 10) x.fillRect(0, y, 116, 1);
  x.fillStyle = '#a06a58'; x.textAlign = 'center';
  x.font = 'bold 22px "Pixelify Sans", monospace'; x.fillText('luvr home', 58, 28);
  x.font = '12px "Pixelify Sans", monospace'; x.fillStyle = '#c0708a'; x.fillText('ruled by Pearl', 58, 48);
  const heart = (hx, hy) => { for (const [a, b] of [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) x.fillRect(hx + a, hy + b, 1, 1); };
  heart(12, 41); heart(99, 41);
}

function defaultLaptopPainter(c) {
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, '#bfe3d6'); g.addColorStop(0.5, '#a9d4e8'); g.addColorStop(1, '#c3e5c0');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(10, 14, 120, 80);
  x.fillStyle = '#4a3f4f'; x.font = 'bold 28px Nunito, sans-serif';
  x.fillText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 18, 64);
  x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(60, c.height - 22, 128, 16);
}

export { mood };
