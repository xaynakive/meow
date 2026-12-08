// Furnishes the apartment and garden, drives every device's visuals, and lists what you can use.
// Camera looks in from the south, so everything faces the room from the north, east and west walls.
import * as THREE from 'three';
import * as M from './models.js';
import * as A from './apartment.js';
import { state, TIMES, TIME_LABEL } from './state.js';
import { command } from './link.js';
import { drawPearlPortrait } from './pearl.js';
import { spriteTexture } from './textures.js';
import { CAT_NAME } from './cat.js';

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
    interactables.push({ id, pos, reach, prompt, use: fn, obj });
    if (obj) highlightables.set(id, obj);
  };

  // ============================================================ living room + kitchen (x 27–38)
  // north wall: brick, tall windows onto the lake
  const ac = add(M.airCon(), 28.3, 6.95, 17.34, 0, false);
  const tabletCanvas = document.createElement('canvas'); tabletCanvas.width = 288; tabletCanvas.height = 200;
  const tablet = add(A.homeTablet(tabletCanvas), 28.3, 5.05, 17.04, 0, false);
  const lamp = add(M.floorLamp(), 29.55, 4, 17.6);
  const sofa = add(M.sofa(), 31.65, 4, 17.58);
  const heater = add(M.radiator(), 35.15, 4, 17.2);
  const vinylCanvas = document.createElement('canvas'); vinylCanvas.width = vinylCanvas.height = 128;
  const record = add(A.recordPlayer(vinylCanvas), 37.12, 4, 17.45);
  add(M.rug(), 31.7, 4.001, 20.9, 0, false);
  const table = add(M.teaTable(), 31.7, 4, 20.6);
  const photoTex = [new THREE.Texture(), new THREE.Texture()];
  const pol1 = add(A.polaroid(photoTex[0]), 36.75, 6.55, 17.03, 0, false); pol1.group.rotation.z = 0.12;
  const pol2 = add(A.polaroid(photoTex[1]), 37.55, 6.2, 17.03, 0, false); pol2.group.rotation.z = -0.1;

  // fairy lights draped across the windows
  const fairy = new THREE.Group();
  const bulbCols = [0xffb6cb, 0xffe1a0, 0xbfeee0, 0xd9c8ff];
  const bulbOn = bulbCols.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const bulbOff = bulbCols.map((c) => new THREE.MeshLambertMaterial({ color: new THREE.Color(c).multiplyScalar(0.75) }));
  const bulbs = [];
  const pts = [];
  for (let i = 0; i <= 120; i++) { const t = i / 120; pts.push(V(30.05 + t * 6.9, 7.85 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.42, 17.12)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  fairy.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.012, 4, false), new THREE.MeshLambertMaterial({ color: 0x8fb89a })));
  const bulbGeo = new THREE.BoxGeometry(0.09, 0.12, 0.09);
  for (let i = 1; i < 26; i++) {
    const b = new THREE.Mesh(bulbGeo, bulbOff[i % 4]);
    b.position.copy(curve.getPoint(i / 26)).add(V(0, -0.07, 0.02));
    b.userData.ci = i % 4;
    fairy.add(b); bulbs.push(b);
  }
  scene.add(fairy);

  // west wall: the kitchen
  add(A.counter(32), 27.5, 4, 19.0, 1);
  const sink = add(A.sink(), 27.5, 4, 20.75, 1);
  const stove = add(A.stove(), 27.5, 4, 22.0, 1);
  add(A.counter(32), 27.5, 4, 23.5, 1);
  const fridge = add(A.fridge(), 27.53, 4, 25.1, 1);
  const food = add(M.foodStation(), 27.6, 4, 27.4, 1);
  add(M.plant(9), 27.6, 4, 29.4);
  // café corner
  const cafe = add(A.cafeTable(), 30.4, 4, 24.9);
  add(A.stool(), 29.5, 4, 24.9); add(A.stool(), 31.3, 4, 24.9);
  // divider wall (facing west)
  const catTree = add(A.catTree(), 37.44, 4, 19.7, 3);
  const shelf = add(M.bookshelf(), 37.62, 4, 27.2, 3);
  const clock = add(M.wallClock(), 37.96, 6.4, 21.25, 3, false);
  const portrait = drawPearlPortrait(document.createElement('canvas'));
  add(M.pictureFrame(portrait), 37.97, 5.6, 24.9, 3, false);

  // ============================================================ studio + bedroom (x 39–46)
  const desk = add(A.codingDesk(), 41.4, 4, 17.58);
  const codeCanvas = document.createElement('canvas'); codeCanvas.width = 408; codeCanvas.height = 148;
  const mon = add(A.monitor(codeCanvas), 41.25, 4 + 14 / 16, 17.42, 0, false);
  add(A.keyboard(), 41.25, 4 + 15 / 16, 18.0, 0, false);
  const laptopCanvas = document.createElement('canvas'); laptopCanvas.width = 248; laptopCanvas.height = 168;
  const laptop = add(M.laptop(laptopCanvas), 42.6, 4 + 15 / 16, 17.85, 0, false); laptop.group.rotation.y = -0.35;
  const dlamp = add(A.deskLamp(), 39.95, 4 + 15 / 16, 17.5, 0, false);
  add(A.officeChair(), 41.25, 4, 18.85, 2);
  const bed = add(M.bed(), 44.62, 4, 18.56);
  const phone = add(M.phone(), 44.0, 4 + 11 / 16, 19.4, 0, false); phone.group.rotation.y = 0.35;
  const side = add(M.bedsideTable(), 45.55, 4, 20.72, 3);
  const neonCanvas = document.createElement('canvas'); neonCanvas.width = 340; neonCanvas.height = 140;
  drawNeon(neonCanvas);
  const neon = A.neonSign(neonCanvas);
  neon.group.position.set(45.96, 6.05, 18.7); neon.group.rotation.y = -Math.PI / 2; scene.add(neon.group);
  const wardrobe = add(M.wardrobe(), 45.56, 4, 28.0, 3);
  const catBed = add(A.catBed(), 40.3, 4, 28.6, 0, false);
  add(M.heartRug(), 42.3, 4.001, 24.3, 0, false);
  add(M.plant(5), 39.6, 4, 20.8);

  // ============================================================ outside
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

  // ============================================================ lights
  const L = (color, intensity, distance, decay = 1.4) => { const l = new THREE.PointLight(color, intensity, distance, decay); scene.add(l); return l; };
  const lampLight = L(0xffd4a0, 0, 11); lampLight.position.set(29.55, 6.6, 17.9);
  const bedLight = L(0xffc4cf, 0, 7); bedLight.position.set(45.3, 5.6, 20.7);
  const deskLight = L(0xffe2b8, 0, 5); deskLight.position.set(40.2, 5.5, 18.0);
  const fairyLight = L(0xffc1d6, 0, 9); fairyLight.position.set(33.5, 7.2, 17.7);
  const heatLight = L(0xff9a5c, 0, 5); heatLight.position.set(35.15, 4.7, 17.7);
  const porchLight = L(0xffe0a8, 0, 9); porchLight.position.set(32, 6.6, 31.8);
  const screenLight = L(0xc9b8ff, 1.2, 4); screenLight.position.set(41.25, 5.6, 18.3);
  const neonLight = L(0xff9ec3, 2.2, 4); neonLight.position.set(45.4, 6.4, 18.7);

  // ============================================================ particles
  const fx = [];
  function emitter(kind, size, origin, n, life, vel, spread) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3).fill(-99); const age = new Float32Array(n).map(() => Math.random() * life);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: spriteTexture(kind), size, transparent: true, alphaTest: 0.3, depthWrite: false });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false;
    scene.add(pts);
    const e = { pts, p, age, n, life, vel, spread, origin, on: false };
    fx.push(e);
    return e;
  }
  const airFx = emitter('air', 0.14, V(28.3, 6.85, 17.9), 36, 1.6, V(0, -0.7, 1.0), V(2.2, 0.05, 0.1));
  const heatFx = emitter('heat', 0.12, V(35.15, 5.0, 17.5), 30, 1.4, V(0, 0.7, 0.15), V(2.0, 0.05, 0.1));
  const noteFx = emitter('note', 0.2, V(37.1, 5.4, 17.7), 10, 2.2, V(-0.1, 0.5, 0.25), V(0.3, 0.05, 0.1));
  const crumbFx = emitter('spark', 0.1, V(28.15, 4.9, 27.9), 14, 0.6, V(0, -1.2, 0.3), V(0.05, 0.02, 0.05));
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
    const c = tabletCanvas.getContext('2d'), W = c.canvas.width, H = c.canvas.height;
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#f6d7c8'); g.addColorStop(1, '#cbd9f2');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2f2a38'; c.font = 'bold 22px Nunito, sans-serif'; c.fillText('meow home', 14, 30);
    c.font = '600 13px Nunito, sans-serif'; c.fillStyle = '#5c5468';
    c.fillText(`${state.roomTemp.toFixed(1)}° inside · ${state.heating ? 'heating' : state.cooling ? 'cooling' : state.mode}`, 14, 50);
    const tiles = [
      ['Lamps', state.lamp, '#ffcf6a'], ['Fairy', state.fairy, '#ff9ec3'], ['Heat', state.heating || state.mode === 'heat', '#ff8a6a'],
      ['AC', state.cooling || state.mode === 'cool', '#6cb8ff'], [CAT_NAME, state.hunger > 40, '#8fd6b5'], ['Music', state.radio, '#b9a2f0'],
    ];
    tiles.forEach(([name, on, col], i) => {
      const x = 14 + (i % 3) * 90, y = 64 + Math.floor(i / 3) * 64;
      c.fillStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.35)';
      round(c, x, y, 82, 56, 12); c.fill();
      c.fillStyle = on ? col : 'rgba(80,70,90,.35)';
      c.beginPath(); c.arc(x + 18, y + 18, 9, 0, 7); c.fill();
      c.fillStyle = on ? '#2f2a38' : '#5c5468'; c.font = 'bold 13px Nunito, sans-serif';
      c.fillText(name, x + 10, y + 44);
      c.font = '11px Nunito, sans-serif'; c.fillStyle = '#8a8296';
      c.fillText(on ? 'On' : 'Off', x + 56, y + 22);
    });
    tablet.parts.screenTex.needsUpdate = true;
  }
  // a little editor that keeps typing
  const CODE = [
    ['kw', 'import'], ['tx', ' { meow } '], ['kw', 'from'], ['st', " './luvr.io'"], ['nl'],
    ['nl'],
    ['kw', 'const'], ['tx', ' home = '], ['fn', 'meow'], ['tx', '.'], ['fn', 'house'], ['tx', '({'], ['nl'],
    ['tx', '  city: '], ['st', "'Zürich'"], ['tx', ', cat: '], ['st', `'${CAT_NAME}'`], ['tx', ','], ['nl'],
    ['tx', '  vibe: '], ['st', "'cozy'"], ['tx', ', bugs: '], ['nm', '0'], ['nl'],
    ['tx', '})'], ['nl'], ['nl'],
    ['kw', 'await'], ['tx', ' home.'], ['fn', 'deploy'], ['tx', '('], ['st', "'meow.luvr.io'"], ['tx', ')'], ['cm', '  // ✿'], ['nl'],
  ];
  const COL = { kw: '#f39cc1', tx: '#e9e4f6', st: '#b7e8c9', fn: '#a9cff8', nm: '#ffd88a', cm: '#8f86a8' };
  let typed = 0, lastType = 0;
  function drawCode(now) {
    const c = codeCanvas.getContext('2d'), W = codeCanvas.width, H = codeCanvas.height;
    c.fillStyle = '#2b2840'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#353150'; c.fillRect(0, 0, W, 16);
    for (const [i, col] of ['#ff8fab', '#ffd76a', '#8fe0b0'].entries()) { c.fillStyle = col; c.beginPath(); c.arc(10 + i * 12, 8, 3.5, 0, 7); c.fill(); }
    c.fillStyle = '#c9c2e0'; c.font = '10px monospace'; c.fillText('home.js — meow', 52, 11);
    c.fillStyle = '#26233a'; c.fillRect(W - 92, 16, 92, H - 16);
    c.fillStyle = '#c9b8ff'; c.font = 'bold 10px monospace'; c.fillText('✓ deployed', W - 84, 34);
    c.fillStyle = '#8f86a8'; c.fillText(`${state.roomTemp.toFixed(1)}° inside`, W - 84, 50);
    let x = 26, y = 32, line = 1, count = 0;
    c.font = '11px monospace';
    c.fillStyle = '#6a6388'; c.fillText(String(line), 6, y);
    outer: for (const [k, txt] of CODE) {
      if (k === 'nl') { line++; y += 14; x = 26; c.fillStyle = '#6a6388'; c.fillText(String(line), 6, y); continue; }
      for (const ch of txt) {
        if (count++ >= typed) break outer;
        c.fillStyle = COL[k]; c.fillText(ch, x, y); x += 6.6;
      }
    }
    if (Math.floor(now * 2) % 2) { c.fillStyle = '#f39cc1'; c.fillRect(x, y - 10, 6, 12); }
    mon.parts.screenTex.needsUpdate = true;
  }
  const codeLen = CODE.reduce((n, [k, t]) => n + (t ? t.length : 0), 0);

  let paintLaptop = () => {};
  function drawLaptop() { paintLaptop(laptopCanvas); laptop.parts.screenTex.needsUpdate = true; }

  // theme photos (polaroids on the brick) and the vinyl on the record player
  const loader = new THREE.TextureLoader();
  function setTheme({ p1, p2, vinyl }) {
    [p1, p2].forEach((url, i) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; (i ? pol2 : pol1).parts.photo.map = t; (i ? pol2 : pol1).parts.photo.needsUpdate = true; }));
    const img = new Image();
    img.onload = () => { const c = vinylCanvas.getContext('2d'); c.clearRect(0, 0, 128, 128); c.drawImage(img, 0, 0, 128, 128); record.parts.vinylTex.needsUpdate = true; };
    img.src = vinyl;
  }

  // ============================================================ interactions
  const lampPrompt = () => (state.lamp ? 'turn the lights off' : 'turn the lights on');
  const toggleLamp = () => {
    command('lamp', !state.lamp);
    api.say(state.lamp ? pickLine(['ahh, warm light ♡', 'cozy mode: on.', 'much better.']) : pickLine(['lights off… shh.', 'dim and dreamy.', 'so quiet now.']));
    api.sfx('click');
  };
  use('floorLamp', V(29.55, 5.2, 17.9), 2.2, lampPrompt, toggleLamp, lamp);
  use('deskLamp', V(40, 5.2, 17.8), 1.8, lampPrompt, toggleLamp, dlamp);
  use('bedLamp', V(45.3, 5, 20.7), 2.0, lampPrompt, toggleLamp, side);
  use('fairy', V(33.5, 5.4, 18.0), 2.2, () => (state.fairy ? 'fairy lights off' : 'fairy lights on'), () => {
    command('fairy', !state.fairy); api.say(state.fairy ? 'twinkle twinkle ✧' : 'fairy lights resting.'); api.sfx('click');
  });
  use('heater', V(35.15, 4.6, 17.7), 1.9, () => (state.mode === 'heat' ? 'heater off' : 'heater on'), () => {
    command('mode', state.mode === 'heat' ? 'off' : 'heat');
    api.say(state.mode === 'heat' ? `heater on, warming up to ${state.target.toFixed(1)}°` : 'heater off.'); api.sfx('click');
  }, heater);
  use('ac', V(28.3, 5.2, 18.0), 2.0, () => (state.mode === 'cool' ? 'AC off' : 'AC on'), () => {
    command('mode', state.mode === 'cool' ? 'off' : 'cool');
    api.say(state.mode === 'cool' ? `AC on, cooling to ${state.target.toFixed(1)}° ❄` : 'AC off.'); api.sfx('click');
  }, ac);
  use('tablet', V(28.3, 5.4, 17.6), 1.9, () => 'open the Home app', () => api.openOS('laptop', 'home'), tablet);
  let feedAnim = 0;
  use('food', V(28.2, 4.5, 27.4), 1.9, () => `feed ${CAT_NAME}`, () => {
    command('feed', 1);
    feedAnim = 1.2; crumbFx.on = true; setTimeout(() => (crumbFx.on = false), 900);
    api.say(pickLine([`dinner's served, ${CAT_NAME} ♡`, `${CAT_NAME} came running!`, 'crunch crunch crunch.'])); api.sfx('feed');
  }, food);
  use('record', V(37.1, 5.0, 17.9), 1.9, () => (state.radio ? 'stop the record' : 'play a record'), () => {
    api.setRadio(!state.radio); api.say(state.radio ? `♪ now playing: ${api.trackName()}` : 'record paused.');
  }, record);
  use('laptop', V(42.6, 5.1, 18.1), 1.8, () => 'open meow OS', () => api.openOS('laptop'), laptop);
  use('monitor', V(41.25, 5.3, 18.2), 1.9, () => 'code for a bit', () => { typed = 0; api.say(pickLine(['one more commit…', 'it works on my machine ✓', 'deploying to meow.luvr.io!'])); }, mon);
  use('phone', V(44.0, 4.8, 19.4), 1.8, () => 'check my phone', () => api.openOS('phone'), phone);
  use('bed', V(44.6, 4.6, 19.6), 2.2, () => `nap until ${TIME_LABEL[TIMES[(TIMES.indexOf(state.time) + 1) % 4]]}`, () => api.nap(), bed);
  use('fridge', V(28.1, 5, 25.1), 1.8, () => 'peek in the fridge', () => api.say(pickLine(['oat milk, strawberries, Gruyère. very Swiss of me.', 'a tub of tuna. that\'s ' + CAT_NAME + '\'s.', 'leftover rösti ♡'])), fridge);
  use('stove', V(28.1, 4.9, 22.0), 1.7, () => 'make some tea', () => { api.say('kettle on. chamomile, obviously.'); api.sfx('beep'); }, stove);
  use('sink', V(28.1, 4.9, 20.75), 1.7, () => 'do the dishes', () => api.say('sparkly clean ✧'), sink);
  use('cafe', V(30.4, 4.8, 24.9), 1.8, () => 'sip my latte', () => api.say(pickLine(['oat latte with a view of the Alps.', 'croissant first, emails later.'])), cafe);
  use('bookshelf', V(37.1, 5, 27.2), 1.9, () => 'grab a book', () => api.say(pickLine([
    '"you don\'t know JS" — ok rude.', 'a hiking guide to the Alps.', '"MQTT for tiny paws". riveting.', 'my sketchbook of cat drawings.'])), shelf);
  use('sofa', V(31.65, 4.8, 18.3), 1.9, () => 'sit for a bit', () => api.say(pickLine(['so squishy.', 'perfect sofa, perfect view.', `${CAT_NAME} usually steals this spot.`])), sofa);
  use('table', V(31.7, 4.7, 20.6), 1.8, () => 'have some tea', () => api.say(pickLine(['chamomile. calming.', 'still warm ♡'])), table);
  use('clock', V(37.5, 5.6, 21.25), 1.8, () => 'check the time', () => api.say(`it's ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} out in the real world.`), clock);
  use('wardrobe', V(45.0, 5, 28.0), 1.9, () => 'open the wardrobe', () => api.say(pickLine(['lilac sweater, lilac sweater, lilac sweater.', 'my good coat for Zürich winters.'])), wardrobe);
  use('catTree', V(36.9, 5, 19.7), 1.9, () => `${CAT_NAME}'s tower`, () => api.say(`${CAT_NAME}'s throne. I'm not allowed up there.`), catTree);
  use('sign', V(35.6, 5.2, 59.0), 2.3, () => 'read the sign', () => api.say('"meow home ♡ — a smart home, ruled by a cat." accurate.'), sign);
  use('mailbox', V(28.6, 5, 33.9), 1.9, () => 'check the mail', () => api.say(pickLine(['a letter from luvr.io: "more rooms coming soon". ooh!', 'a postcard of the Alps. from the Alps.', 'nothing today ♡'])), mail);
  use('bench', V(20.6, 4.8, 55.2), 2.2, () => 'sit by the pond', () => api.say(pickLine(['the pond is all sparkly.', 'mountains, lake, flowers. not bad.'])), bench);

  // ============================================================ per-frame visuals
  let doorOpen = 0, t = 0, lastSlow = 0;
  const warm = new THREE.Color(0x8a3a18), black = new THREE.Color(0x000000);
  function update(dt, ctx) {
    t += dt;
    const night = ctx.night;
    const near = Math.hypot(ctx.player.x - 32, ctx.player.z - 30.5) < 2.6;
    doorOpen += ((near ? 1 : 0) - doorOpen) * Math.min(1, dt * 6);
    door.group.rotation.y = doorOpen * 1.7;
    door.group.visible = !ctx.indoors;

    const lampOn = state.lamp;
    lamp.parts.shade.material.emissive.setHex(lampOn ? 0xb08040 : 0x000000);
    side.parts.shade.material.emissive.setHex(lampOn ? 0xa04a60 : 0x000000);
    dlamp.parts.shade.material.emissive.setHex(lampOn ? 0xb08a40 : 0x000000);
    lampLight.intensity = lampOn ? 6 : 0;
    bedLight.intensity = lampOn ? 3 : 0;
    deskLight.intensity = lampOn ? 2.5 : 0;
    for (const b of bulbs) b.material = state.fairy && Math.sin(t * 2 + b.position.x * 3) > -0.6 ? bulbOn[b.userData.ci] : bulbOff[b.userData.ci];
    fairyLight.intensity = state.fairy ? 2.4 + Math.sin(t * 2) * 0.4 : 0;
    const h = state.heating;
    heater.mesh.material.emissive.lerp(h ? warm : black, Math.min(1, dt * 3));
    heatLight.intensity += ((h ? 3.5 : 0) - heatLight.intensity) * Math.min(1, dt * 3);
    heatFx.on = h;
    const c = state.cooling;
    ac.parts.led.material.emissive.setHex(c ? 0x4aa8ff : state.mode !== 'off' ? 0x2a6a4a : 0x000000);
    ac.parts.flap.pivot.rotation.x += ((c ? -0.9 : 0) - ac.parts.flap.pivot.rotation.x) * Math.min(1, dt * 3);
    airFx.on = c;
    const fill = Math.max(0.02, state.hunger / 100);
    food.parts.food.pivot.scale.set(0.6 + fill * 0.4, 0.4 + fill * 1.4, 0.6 + fill * 0.4);
    food.parts.food.pivot.visible = state.hunger > 3;
    if (feedAnim > 0) feedAnim -= dt;
    food.parts.flap.pivot.rotation.z = feedAnim > 0 ? Math.sin(Math.min(1, (1.2 - feedAnim) * 2) * Math.PI) * 1.2 : 0;
    if (state.radio) record.parts.disc.rotation.y -= dt * 3.5;
    noteFx.on = state.radio;
    for (const l of lanterns) l.parts.glow.material.emissive.setHex(night > 0.5 ? 0xc08a3a : 0x000000);
    porchLight.intensity = night > 0.5 ? 4 : 0;
    phone.parts.screen.material.emissive.setHex(0x8a4a5e);
    neonLight.intensity = 1.8 + Math.sin(t * 9) * 0.1;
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
  // meshes that clicks can land on, mapped back to their interactable
  const clickables = [];
  for (const it of interactables) if (it.obj) it.obj.group.traverse((o) => { if (o.isMesh) { o.userData.use = it; clickables.push(o); } });

  drawTablet(); drawCode(0); drawLaptop();
  return {
    colliders, interactables, clickables, update, highlight, tickHighlight, setTheme,
    setLaptopPainter(fn) { paintLaptop = fn; drawLaptop(); }, drawLaptop,
    houseCamPose: { pos: V(33.5, 9.6, 30.5), look: V(32.5, 4.4, 21.5) },
    catWorld: {
      spots: [
        { id: 'sofa', pos: V(32.4, 4, 18.8), seat: V(32.4, 4, 17.85), perch: 0.78, face: 0 },
        { id: 'tower', pos: V(36.4, 4, 19.7), seat: V(37.6, 4, 20.0), perch: 2.76, face: -Math.PI / 2 },
        { id: 'rug', pos: V(31.2, 4, 22.8) },
        { id: 'radiator', pos: V(35.2, 4, 18.5), face: 0 },
        { id: 'kitchen', pos: V(29.1, 4, 22.0), face: -Math.PI / 2 },
        { id: 'catbed', pos: V(40.3, 4, 28.6), perch: 0.1 },
        { id: 'bed', pos: V(42.9, 4, 21.0), seat: V(44.3, 4, 19.6), perch: 0.7 },
        { id: 'desk', pos: V(42.3, 4, 19.6), face: Math.PI },
      ],
      bowl: V(28.7, 4, 27.4),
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
  x.fillStyle = '#a06a58'; x.textAlign = 'center';
  x.font = 'bold 19px "Pixelify Sans", monospace'; x.fillText('meow home', 58, 28);
  x.font = '12px "Pixelify Sans", monospace'; x.fillStyle = '#c0708a'; x.fillText('ruled by a cat', 58, 48);
  const heart = (hx, hy) => { for (const [a, b] of [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) x.fillRect(hx + a, hy + b, 1, 1); };
  heart(14, 41); heart(97, 41);
}

function drawNeon(c) {
  const x = c.getContext('2d');
  x.clearRect(0, 0, c.width, c.height);
  x.textAlign = 'center';
  x.font = 'bold 86px "Pixelify Sans", Nunito, sans-serif';
  for (const [blur, col] of [[28, 'rgba(255,120,180,.9)'], [12, 'rgba(255,170,210,1)'], [0, '#fff2f8']]) {
    x.shadowBlur = blur; x.shadowColor = col; x.fillStyle = blur ? col : '#fff2f8';
    x.fillText('meow', c.width / 2 - 14, 96);
  }
  x.shadowBlur = 18; x.shadowColor = '#ff9ec3'; x.fillStyle = '#ffd1e3';
  x.font = 'bold 54px sans-serif'; x.fillText('♥', c.width - 40, 70);
}
