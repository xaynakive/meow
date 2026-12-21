// meow home 3D — Xayna, Ocean (her robot hamster) and Pearl (the cat) in a cottage on a lake at sunset.
// Glue between the world, the smart home (state + MQTT), Ocean (the assistant) and meow OS.
import * as THREE from 'three';
import { heightAt, buildTerrain, buildSky, buildWater, buildTrees, buildMeadow, buildAir, buildHouse, buildYard, SKY, SUN_AZ, WATER_Y, HOUSE, DOCK, PARTS, wind } from './world3d.js';
import { createXayna, createOcean as createOceanPet, createMochi } from './chars3d.js';
import { createOS } from './os.js';
import { createPhone } from './phone.js';
import { createGame } from './quest.js';
import { createSmart } from './smart.js';
import { createHub } from './hub.js';
import { createOcean } from './ocean.js';
import { createAudio } from './audio.js';
import { state, set, onChange, tick, mood, TIMES, TIME_LABEL } from './state.js';
import { connect, command, note } from './link.js';

const CAT = 'Pearl';
const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const coarse = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let quality = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
renderer.setPixelRatio(quality); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
const portrait = () => innerWidth / innerHeight < 0.8;
function fit() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = portrait() ? 62 : 48; camera.updateProjectionMatrix(); }
fit(); addEventListener('resize', fit);

// ---------------------------------------------------------------- world
const sky = buildSky(); scene.add(sky.mesh);
const water = buildWater(); scene.add(water.mesh);
scene.add(buildTerrain());
const trees = buildTrees(); scene.add(trees.group);
scene.add(buildMeadow());
const air = buildAir(); scene.add(air.points);
const house = buildHouse(); scene.add(house.group);
// butterflies over the meadow (day), mist on the lake (morning)
const flies = [];
{ const wing = new THREE.PlaneGeometry(0.16, 0.12); wing.translate(0.08, 0, 0);
  const cols = ['#ffd0e2', '#c9b0ff', '#fff3c4', '#ffffff', '#a6e7ff'];
  for (let i = 0; i < 0; i++) { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: cols[i % 5], side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m); r.scale.x = -1; g.add(l, r); scene.add(g);
    const a = Math.random() * 6.28, rad = 9 + Math.random() * 16; flies.push({ g, l, r, home: V3(Math.cos(a) * rad, 0, Math.sin(a) * rad * 0.8 + 2), ph: Math.random() * 10, sp: 0.6 + Math.random() * 0.5 }); } }
const mist = [];
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: '#ffffff', fog: false }));
    m.rotation.x = -Math.PI / 2 + 0.25; m.scale.set(34 + Math.random() * 30, 9 + Math.random() * 6, 1); m.position.set(-40 + Math.random() * 80, WATER_Y + 0.8 + Math.random() * 1.6, 24 + Math.random() * 90); scene.add(m); mist.push(m); } }
const yard = buildYard(); scene.add(yard.group);
scene.fog = new THREE.Fog('#e7a38f', 120, 760);

const sun = new THREE.DirectionalLight('#ffb27c', 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#b9a2e0', '#4f6a3a', 0.9); scene.add(hemi);

// ---------------------------------------------------------------- furniture + devices, room by room
const F = 0.19; // floor height
const inside = house.inside;
const lam = (c, o = {}) => (o.emissive ? new THREE.MeshLambertMaterial({ color: c, ...o }) : new THREE.MeshToonMaterial({ color: c, ...o }));
// soft rounded boxes: everything in the house is a little squishy, like a toy
const rgCache = new Map();
function rgeo(w, h, d) {
  const k = [w, h, d].map((v) => v.toFixed(3)).join(); if (rgCache.has(k)) return rgCache.get(k);
  const r = Math.min(0.07, Math.min(w, h, d) * 0.28);
  let g;
  if (r < 0.012) g = new THREE.BoxGeometry(w, h, d);
  else {
    const sh = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
    sh.moveTo(x, y - r); sh.lineTo(x + W, y - r); sh.quadraticCurveTo(x + W + r, y - r, x + W + r, y); sh.lineTo(x + W + r, y + H); sh.quadraticCurveTo(x + W + r, y + H + r, x + W, y + H + r);
    sh.lineTo(x, y + H + r); sh.quadraticCurveTo(x - r, y + H + r, x - r, y + H); sh.lineTo(x - r, y); sh.quadraticCurveTo(x - r, y - r, x, y - r);
    g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: 0, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals();
  }
  rgCache.set(k, g); return g;
}
function box(w, h, d, x, y, z, m, parent = inside) { const b = new THREE.Mesh(m.isMeshBasicMaterial ? new THREE.BoxGeometry(w, h, d) : rgeo(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; }
const devices = {};
const woodM = lam('#a8705a'), woodD = lam('#7d4f3e'), cream = lam('#fff7ee'), metal = lam('#3e3450');
function floorLamp(x, z, shadeC = '#fff0d8') { box(0.05, 1.5, 0.05, x, F + 0.8, z, metal); box(0.4, 0.05, 0.4, x, F + 0.03, z, metal); return box(0.5, 0.45, 0.5, x, F + 1.75, z, lam(shadeC, { emissive: '#ffb860', emissiveIntensity: 0 })); }

// LIVING ROOM (front left): sofa, rug, floor lamp, fairy lights, heater, AC, Home tablet, record player
const sofaM = lam('#bba4ea'), sofaD = lam('#9e86d6');
box(2.6, 0.45, 0.9, -6, F + 0.25, 0.75, sofaM); box(2.6, 0.7, 0.25, -6, F + 0.6, 0.35, sofaD); box(0.25, 0.6, 0.9, -7.35, F + 0.35, 0.75, sofaD); box(0.25, 0.6, 0.9, -4.65, F + 0.35, 0.75, sofaD);
box(0.5, 0.35, 0.18, -6.6, F + 0.65, 0.6, lam('#ffd3e0')); box(0.5, 0.35, 0.18, -5.4, F + 0.65, 0.6, cream);
const rug = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), lam('#f6d6e2')); rug.rotation.x = -Math.PI / 2; rug.position.set(-5.6, F + 0.02, 2.9); inside.add(rug);
box(1.1, 0.35, 0.6, -5.6, F + 0.18, 2.6, woodM); box(0.14, 0.16, 0.14, -5.4, F + 0.43, 2.6, lam('#ffffff')); // coffee table + mug
const lampShade = floorLamp(-7.5, 0.6);
const lampLight = new THREE.PointLight('#ffc07a', 0, 10, 1.5); lampLight.position.set(-7.2, F + 1.7, 1.2); inside.add(lampLight);
devices.lamp = { pos: V3(-7.3, 1.2, 1.1) };
const bulbs = [], bulbCols = ['#ff9ec0', '#ffe39a', '#c9b0ff', '#a6f0d8'];
for (let i = 0; i < 20; i++) { const z = 0.5 + i * 0.27, y = F + 2.9 - Math.sin((i / 19) * Math.PI) * 0.4; const bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: bulbCols[i % 4] })); bl.position.set(-7.66, y, z); inside.add(bl); bulbs.push(bl); }
const fairyLight = new THREE.PointLight('#ffb0d0', 0, 8, 2); fairyLight.position.set(-6.8, F + 2.5, 3); inside.add(fairyLight);
devices.fairy = { pos: V3(-7.2, 2.6, 3) };
const heaterBars = [];
for (let i = 0; i < 6; i++) heaterBars.push(box(0.12, 0.7, 0.1, -7.7, F + 0.5, 3.9 + i * 0.2, lam('#eeeaf2', { emissive: '#ff6a30', emissiveIntensity: 0 })));
devices.heater = { pos: V3(-7.3, 0.6, 4.4) };
box(0.3, 0.42, 1.5, -7.7, F + 2.55, 4.4, lam('#fbfbff'));
const acLed = box(0.04, 0.05, 0.12, -7.53, F + 2.45, 5.0, new THREE.MeshBasicMaterial({ color: '#cfd6e6' }));
devices.ac = { pos: V3(-7.3, 2.5, 4.6) };
box(1.0, 0.1, 1.0, -1.1, F + 0.05, 2.6, lam('#e9dcf0')); box(0.2, 1.4, 0.2, -1.1, F + 0.75, 2.6, lam('#d9c2ae')); box(0.8, 0.1, 0.8, -1.1, F + 1.45, 2.6, lam('#e9dcf0')); // Pearl's tower
box(0.7, 0.45, 0.55, -2.6, F + 0.23, 5.2, lam('#d8b48a')); // a cardboard box (Pearl's favourite)
box(0.6, 0.6, 1.0, -0.5, F + 0.3, 4.8, woodM);
const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), lam('#1a1622')); vinyl.position.set(-0.5, F + 0.66, 4.8); inside.add(vinyl);
const label = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 16), lam('#ff8fb8')); label.position.copy(vinyl.position); inside.add(label);
devices.record = { pos: V3(-0.9, 0.8, 4.8) };

// KITCHEN (back left): counter, fridge, stove + kettle, sink, café table, Mochi's bowl
box(5.0, 0.9, 0.7, -5.4, F + 0.45, -5.4, cream); box(5.0, 0.06, 0.74, -5.4, F + 0.92, -5.4, lam('#e9dff2'));
box(0.9, 1.9, 0.8, -7.4, F + 0.95, -5.3, lam('#f4f2ff')); box(0.06, 0.5, 0.04, -7.0, F + 1.3, -4.88, metal);
box(0.7, 0.04, 0.5, -4.8, F + 0.95, -5.4, lam('#2a2640')); const kettle = box(0.22, 0.24, 0.22, -4.8, F + 1.09, -5.35, lam('#ffb3c6'));
box(0.6, 0.05, 0.45, -3.6, F + 0.95, -5.4, lam('#c9d8ee'));
for (let i = 0; i < 3; i++) box(0.5, 0.5, 0.04, -6.2 + i * 0.9, F + 2.1, -5.7, lam(['#ffd3e0', '#cfe8dd', '#e2d6ff'][i])); // little framed prints
box(1.0, 0.06, 1.0, -2.0, F + 0.75, -2.6, woodM); box(0.08, 0.72, 0.08, -2.0, F + 0.38, -2.6, woodD);
for (const dx of [-0.7, 0.7]) box(0.4, 0.45, 0.4, -2.0 + dx, F + 0.23, -2.6, sofaM);
const cup = box(0.12, 0.14, 0.12, -1.9, F + 0.85, -2.5, lam('#fff'));
const bowl = box(0.4, 0.12, 0.4, -6.6, F + 0.06, -1.0, lam('#ff8fb8'));
const kibble = box(0.3, 0.04, 0.3, -6.6, F + 0.14, -1.0, lam('#c78a5a'));
box(0.36, 0.6, 0.36, -7.2, F + 0.3, -1.0, lam('#f4f2ff')); // the smart feeder (servo on the ESP32)
devices.food = { pos: V3(-6.6, 0.3, -1.0) };
devices.fridge = { pos: V3(-7.4, 1, -4.6) }; devices.stove = { pos: V3(-4.8, 1, -4.8) }; devices.table = { pos: V3(-2, 0.8, -2.6) };

// UTILITY ROOM (front right): Ocean's territory. charging dock, her glowing brain cabinet (the ESP32), the thermostat
const dock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.1, 36), lam('#f4f0ff')); dock.position.set(4, F + 0.05, 3); dock.receiveShadow = true; inside.add(dock);
const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: '#b9e6ff' })); dockRing.rotation.x = -Math.PI / 2; dockRing.position.set(4, F + 0.11, 3); inside.add(dockRing);
devices.dock = { pos: V3(4, F, 3) };
box(0.9, 2.0, 1.6, 7.4, F + 1.0, 2.6, lam('#eae6f6'));
const leds = [];
for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { const l = box(0.04, 0.06, 0.12, 6.93, F + 0.5 + r * 0.32, 2.05 + i * 0.36, new THREE.MeshBasicMaterial({ color: '#9fe8ff' })); leds.push(l); }
box(0.06, 0.5, 0.9, 6.94, F + 1.85, 2.6, new THREE.MeshBasicMaterial({ color: '#2a2640' }));
devices.brain = { pos: V3(6.9, 1, 2.6) };
const tabScreen = box(0.6, 0.42, 0.03, 2.3, F + 1.35, 0.17, new THREE.MeshBasicMaterial({ color: '#c9b0ff' }));
box(0.68, 0.5, 0.03, 2.3, F + 1.35, 0.145, lam('#2a2640'));
devices.tablet = { pos: V3(2.3, 1.3, 0.7) };
box(1.6, 0.5, 0.6, 1.3, F + 0.25, 5.5, lam('#d9c2ae')); for (let i = 0; i < 3; i++) box(0.4, 0.3, 0.4, 0.8 + i * 0.5, F + 0.65, 5.5, lam(['#ffd3e0', '#cfe8dd', '#e2d6ff'][i])); // storage boxes
box(0.45, 0.45, 0.45, 7.3, F + 0.22, 5.3, lam('#d9c2ae')); const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), new THREE.MeshToonMaterial({ color: '#5fae3c' })); plant.position.set(7.3, F + 0.85, 5.3); inside.add(plant);
devices.plant = { pos: V3(7.0, F, 4.8) };
for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.5 + i * 0.12, 0.018, 6, 30, Math.PI), lam('#3e3450')); c.position.set(6.4 - i * 0.2, F + 0.02, 1.8); c.rotation.x = -Math.PI / 2; inside.add(c); } // cables

// BEDROOM (back right): bed + phone, bedside lamp, wardrobe, clock
box(2.0, 0.4, 2.8, 5.6, F + 0.2, -4.3, cream); box(2.0, 0.12, 2.0, 5.6, F + 0.46, -3.9, lam('#c9b0f4')); box(1.3, 0.16, 0.5, 5.6, F + 0.48, -5.25, lam('#ffffff')); box(2.0, 1.1, 0.12, 5.6, F + 0.55, -5.75, woodM);
const phoneM = box(0.12, 0.02, 0.22, 5.1, F + 0.55, -3.6, new THREE.MeshBasicMaterial({ color: '#2a2640' }));
devices.bed = { pos: V3(5.6, 0.5, -3.2) };
box(0.5, 0.5, 0.5, 7.35, F + 0.25, -5.4, woodM); const bShade = box(0.3, 0.25, 0.3, 7.35, F + 0.75, -5.4, lam('#ffe0ea', { emissive: '#ff9ab8', emissiveIntensity: 0 }));
const bedLight = new THREE.PointLight('#ffb0c0', 0, 6, 1.8); bedLight.position.set(7.1, F + 1.0, -5.0); inside.add(bedLight);
box(1.6, 2.2, 0.7, 1.2, F + 1.1, -5.5, lam('#e9dcf0')); box(0.04, 1.8, 0.02, 1.2, F + 1.1, -5.14, woodD);
box(2.2, 0.08, 0.8, 2.6, F + 0.78, -0.6, woodM); for (const x of [1.6, 3.6]) box(0.08, 0.78, 0.7, x, F + 0.39, -0.6, woodD);
box(0.6, 0.03, 0.42, 2.4, F + 0.84, -0.65, lam('#d6d2e0'));
const lscreen = box(0.6, 0.4, 0.03, 2.4, F + 1.04, -0.43, new THREE.MeshBasicMaterial({ color: '#cbb6ff' })); lscreen.rotation.y = Math.PI;
devices.laptop = { pos: V3(2.4, 1.0, -1.1) };
const dShade = box(0.22, 0.18, 0.22, 3.3, F + 1.2, -0.5, lam('#fff0d8', { emissive: '#ffb860', emissiveIntensity: 0 }));
box(0.03, 0.4, 0.03, 3.3, F + 1.0, -0.5, metal);
const deskLight = new THREE.PointLight('#ffc07a', 0, 6, 1.8); deskLight.position.set(3.3, F + 1.4, -1.0); inside.add(deskLight);
devices.deskLamp = { pos: V3(3.3, 1.1, -1.1) };
box(0.6, 0.4, 0.5, 2.5, F + 0.2, -1.4, sofaM);
devices.wardrobe = { pos: V3(1.2, 1, -4.7) };
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), lam('#fffaf2')); clockFace.position.set(3.2, F + 2.1, -5.66); inside.add(clockFace);
const hand = box(0.02, 0.18, 0.01, 3.2, F + 2.16, -5.64, new THREE.MeshBasicMaterial({ color: '#3a2840' }));
const rug2 = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), lam('#e8dcff')); rug2.rotation.x = -Math.PI / 2; rug2.position.set(3.6, F + 0.02, -2.4); inside.add(rug2);

// ---------------------------------------------------------------- characters
const xayna = createXayna(); scene.add(xayna.root);
const pet = createOceanPet(); scene.add(pet.root);
const mochi = createMochi(); scene.add(mochi.root);
const me = { pos: V3(-1.5, 0, 12.5), face: 0, speed: 0, target: null, after: null, inside: false };
const oc = { pos: V3(-0.6, 0, 12.0), face: Math.PI, speed: 0, path: null, then: null, reach: 0.4 };
let ocTask = null, ocIdle = 9;
const cat = { pos: V3(-5, F, 2.5), face: 0, speed: 0, path: null, timer: 2, lift: 0, want: null, spot: null, nap: 0 };

// ---------------------------------------------------------------- audio, dialog, toast
const audio = createAudio();
let dTimer, tTimer;
function say(text, ms = 4200, who = 'Xayna') {
  // no dialog box: short speech bubbles over whoever is talking
  const secs = Math.min(6, 1.6 + text.length * 0.045) * (ms / 4200 > 1.2 ? 1.2 : 1);
  if (who === 'Ocean') { ocBubble(text, secs); pet.talk(Math.min(5, 1 + text.length * 0.05)); } else { meBubbleText = text; meBubbleT = secs; }
}
let toT; function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toT); toT = setTimeout(() => el.classList.add('hidden'), 1600); }

// ---------------------------------------------------------------- Ocean does the smart-home things (she runs there)
const deviceFor = { lamp: 'lamp', fairy: 'fairy', mode: 'heater', target: 'tablet', feed: 'food', season: 'tablet', radio: 'record' };
function oceanDo(device, value, line) {
  const d = devices[deviceFor[device]];
  let ran = false;
  const run = () => {
    if (ran) return; ran = true;
    if (device === 'radio') setRadio(value); else command(device, value);
    pet.mood = state.radio ? 'dance' : 'happy';
    if (line) say(line, 3000, 'Ocean');
    game?.event({ type: 'cmd', device, value });
    if (device === 'feed') { kibble.visible = true; audio.sfx.feed(); }
    else audio.sfx.click();
  };
  if (d && me.inside) {
    if (oc.then && oc.path?.length) { const prev = oc.then; oc.then = () => { prev(); run(); }; setTimeout(run, 4000); return; } // already on an errand: do this one too when she gets there
    ocTask = null; oc.path = plan(oc.pos, V3(d.pos.x, F, d.pos.z)); oc.reach = 0.8; oc.then = run;
    setTimeout(run, 4000); // she's quick, but never leave a command waiting
  } else run();
}

// ---------------------------------------------------------------- things you can use
const items = [];
function item(o) { items.push({ reach: 1.6, inside: true, ...o }); }
const lampPrompt = () => (state.lamp ? 'turn the lights off' : 'turn the lights on');
const lampLine = () => (!state.lamp ? pick(['lights on ♡', 'cozy mode, done.', 'warm light for you.']) : pick(['lights off, shh.', 'dim and dreamy now.']));
item({ id: 'lamp', pos: devices.lamp.pos, prompt: lampPrompt, use: () => oceanDo('lamp', !state.lamp, lampLine()) });
item({ id: 'deskLamp', pos: devices.deskLamp.pos, prompt: lampPrompt, use: () => oceanDo('lamp', !state.lamp, lampLine()) });
item({ id: 'fairy', pos: devices.fairy.pos, prompt: () => (state.fairy ? 'fairy lights off' : 'fairy lights on'), use: () => oceanDo('fairy', !state.fairy, !state.fairy ? 'twinkle twinkle ✧' : 'fairy lights resting.') });
item({ id: 'heater', pos: devices.heater.pos, prompt: () => (state.mode === 'heat' ? 'heater off' : 'heater on'), use: () => oceanDo('mode', state.mode === 'heat' ? 'off' : 'heat', state.mode === 'heat' ? 'heater off.' : `warming up to ${state.target.toFixed(1)}°`) });
item({ id: 'ac', pos: devices.ac.pos, prompt: () => (state.mode === 'cool' ? 'AC off' : 'AC on'), use: () => oceanDo('mode', state.mode === 'cool' ? 'off' : 'cool', state.mode === 'cool' ? 'AC off.' : `cooling to ${state.target.toFixed(1)}° ❄`) });
item({ id: 'tablet', pos: devices.tablet.pos, prompt: () => 'open Ocean OS', use: () => openHub() });
item({ id: 'record', pos: devices.record.pos, prompt: () => (state.radio ? 'stop the music' : 'play a record'), use: () => oceanDo('radio', !state.radio, !state.radio ? `♪ ${audio.trackName}. dance with me!` : 'music off.') });
item({ id: 'food', pos: devices.food.pos, prompt: () => `feed ${CAT}`, use: () => oceanDo('feed', 1, pick([`dinner's served, ${CAT} ♡`, 'crunch crunch crunch.'])) });
item({ id: 'laptop', pos: devices.laptop.pos, prompt: () => 'open Ocean OS', use: () => openHub() });
item({ id: 'fridge', pos: devices.fridge.pos, prompt: () => 'peek in the fridge', use: () => say(pick(['oat milk, strawberries, Gruyère. very Swiss of me.', 'a tub of tuna. that\'s Pearl\'s.', 'leftover biryani ♡'])) });
item({ id: 'stove', pos: devices.stove.pos, prompt: () => 'make some tea', use: () => { say('kettle on. chamomile, obviously.'); audio.sfx.beep(); } });
item({ id: 'table', pos: devices.table.pos, prompt: () => 'sip my latte', use: () => say(pick(['oat latte with a view of the Alps.', 'croissant first, emails later.'])) });
item({ id: 'brain', pos: devices.brain.pos, prompt: () => 'peek at Ocean\'s brain', use: () => say(pick(['that\'s my ESP32 brain ✧ every light you switch goes through here.', `MQTT: ${state.mqtt === 'live' ? 'connected to the real board!' : 'demo mode, pretending very hard.'}`, 'please don\'t unplug me.']), 4000, 'Ocean') });
item({ id: 'plant', pos: devices.plant.pos, prompt: () => 'water the plant', use: () => { ocBusy('water', devices.plant.pos); game.event({ type: 'water' }); } });
item({ id: 'dock', pos: devices.dock.pos, reach: 1.3, prompt: () => 'tell Ocean to rest', use: () => ocBusy('charge', devices.dock.pos) });
item({ id: 'wardrobe', pos: devices.wardrobe.pos, prompt: () => 'open the wardrobe', use: () => say(pick(['black dress, black dress, black dress.', 'my good coat for winter by the lake.'])) });
item({ id: 'bed', pos: devices.bed.pos, reach: 1.9, prompt: () => `nap until ${TIME_LABEL[TIMES[(TIMES.indexOf(state.time) + 1) % 4]]}`, use: () => nap() });
item({ id: 'clock', pos: V3(3.2, 2.1, -5.2), prompt: () => 'check the time', use: () => say(`it's ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} in the real world.`) });
item({ id: 'exit', pos: V3((HOUSE.door.x0 + HOUSE.door.x1) / 2, 1, HOUSE.z1 - 0.7), reach: 1.2, prompt: () => 'go outside', use: () => goOutside() });
item({ id: 'door', inside: false, pos: V3((HOUSE.door.x0 + HOUSE.door.x1) / 2, 1, HOUSE.z1 + 0.9), reach: 1.5, prompt: () => 'go inside', use: () => goInside() });
item({ id: 'bench', inside: false, pos: yard.bench.position.clone(), reach: 1.8, prompt: () => 'sit and watch the sunset', use: () => (game.event({ type: 'bench' }), say(pick(['the lake goes on forever from here.', 'mountains, water, flowers. not bad at all.', state.time === 'night' ? 'so many stars tonight ✧' : 'I could watch this sky all day.']))) });
item({ id: 'sign', inside: false, pos: yard.sign.position.clone(), reach: 1.6, prompt: () => 'read the sign', use: () => say('"meow home ♡ a smart home, run by a hamster." accurate.') });
item({ id: 'mail', inside: false, pos: yard.mail.position.clone(), reach: 1.5, prompt: () => (smart.mailFlag ? 'a letter came! read it' : 'check the mail'), use: () => (game.event({ type: 'mail' }), smart.takeMail() ? say(pick(['a letter from luvr.io: "your worlds are opening on January 1st ✧"', 'a postcard from the Alps, signed by a marmot.', 'an invitation to the lake festival, with a pressed flower inside ♡'])) : say(pick(['a letter from luvr.io: "more worlds coming soon". ooh!', 'a postcard of the Alps. from the Alps.', 'nothing today ♡']))) });
item({ id: 'dockEnd', inside: false, pos: V3((DOCK.x0 + DOCK.x1) / 2, 0, DOCK.z1 - 1), reach: 1.6, prompt: () => 'look out over the lake', use: () => { game.event({ type: 'dockEnd' }); say(pick(['the water is so clear here.', 'golden all the way to the mountains.', 'hi little boat.'])); ripple(me.pos.x, me.pos.z + 1.5, 1.4); } });
const petItem = { id: 'ocean', inside: null, reach: 1.4, get pos() { return oc.pos; }, prompt: () => 'talk to Ocean', use: () => openHub('chat') };
const catItem = { id: 'cat', inside: true, reach: 1.3, get pos() { return cat.pos; }, prompt: () => `pet ${CAT}`, use: () => { game.event({ type: 'pet' }); audio.sfx.purr(); catBubble('♡ purr', 2.5); say(pick([`${CAT} is purring like a little motor ♡`, 'soft, so soft.', `${CAT} headbutts my hand.`])); } };

// ---------------------------------------------------------------- doors (fade + dollhouse cutaway)
const fade = document.createElement('div'); fade.className = 'fade'; document.body.appendChild(fade);
let busy = false;
function goInside() { if (busy) return; busy = true; fade.classList.add('on'); setTimeout(() => { me.inside = true; me.pos.set(-5.5, F, 4.6); me.face = Math.PI; oc.pos.set(-4.7, F, 4.9); oc.path = null; ocTask = null; ocIdle = 10; pet.mood = 'happy'; ocBubble('welcome home ♡', 2.5); state.room = 'living'; audio.setOutdoor(0); smart?.welcome(); fade.classList.remove('on'); busy = false; if (!sessionStorage.getItem('saw-home')) { sessionStorage.setItem('saw-home', 1); setTimeout(() => say(`home sweet home ♡ ask me anything, or tap things and I'll do them.`, 4000, 'Ocean'), 400); } }, 420); }
function goOutside() { if (busy) return; busy = true; fade.classList.add('on'); setTimeout(() => { me.inside = false; me.pos.set(-5.5, 0, 7.2); me.face = 0; oc.pos.set(-4.6, 0, 7.6); oc.path = null; ocTask = null; state.room = null; audio.setOutdoor(1); fade.classList.remove('on'); busy = false; }, 420); }

// ---------------------------------------------------------------- walking + collisions
const WALLS = [
  ...PARTS.list.map(([a, b, c, d]) => [a - 0.05, b + 0.05, c - 0.05, d + 0.05]),
  [-7.5, -4.5, 0.2, 1.3], [-8, -2.9, -6, -4.9], [-2.6, -1.4, -3.1, -2.1], [-0.85, -0.15, 4.3, 5.3], [-1.6, -0.6, 2.1, 3.1], [-3.0, -2.2, 4.9, 5.5], [-7.8, -7.3, 0.3, 0.9], [-7.6, -6.9, -1.3, -0.7],
  [6.9, 8, 1.7, 3.5], [0.4, 2.2, 5.1, 6], [6.9, 8, 4.9, 6],
  [1.4, 3.8, -1.05, -0.15], [4.5, 6.7, -6, -2.85], [0.3, 2.1, -6, -5.1], [6.9, 8, -6, -4.9],
];
function onDock(x, z) { return x > DOCK.x0 - 0.1 && x < DOCK.x1 + 0.1 && z > DOCK.z0 - 0.3 && z < DOCK.z1; }
function groundY(x, z) { if (me.inside) return F; if (onDock(x, z)) return DOCK.y + 0.06; return heightAt(x, z); }
function free(x, z, r = 0.3) {
  if (me.inside) {
    if (x < HOUSE.x0 + 0.5 || x > HOUSE.x1 - 0.5 || z < HOUSE.z0 + 0.5 || z > HOUSE.z1 - 0.45) return false;
  } else {
    if (x > HOUSE.x0 - 0.3 && x < HOUSE.x1 + 0.3 && z > HOUSE.z0 - 0.3 && z < HOUSE.z1 + 0.3) return false;
    if (Math.hypot(x, z - 6) > 46) return false;
    if (!onDock(x, z)) { const h = heightAt(x, z); if (h < WATER_Y - 0.45 || h > 2.6) return false; }
  }
  for (const [a, b, c, d] of WALLS) if (me.inside && x > a - r && x < b + r && z > c - r && z < d + r) return false;
  return true;
}
function step(o, dx, dz) {
  if (free(o.pos.x + dx, o.pos.z)) o.pos.x += dx;
  if (free(o.pos.x, o.pos.z + dz)) o.pos.z += dz;
}

// ---------------------------------------------------------------- finding the way between rooms (kitchen – living – utility – bedroom)
const ROOM_ORDER = ['kitchen', 'living', 'utility', 'bedroom'];
const DOORS = [V3(-2.8, F, 0), V3(0, F, 2.8), V3(5.2, F, 0.1)];
const roomOf = (x, z) => (z > 0.05 ? (x < 0 ? 'living' : 'utility') : (x < 0 ? 'kitchen' : 'bedroom'));
function plan(from, to) {
  if (!me.inside) return [to.clone()];
  const a = ROOM_ORDER.indexOf(roomOf(from.x, from.z)), b = ROOM_ORDER.indexOf(roomOf(to.x, to.z));
  const pts = [];
  if (a < b) for (let i = a; i < b; i++) pts.push(DOORS[i].clone().add(V3(i === 1 ? 0.0 : 0, 0, i === 1 ? 0 : 0)));
  else for (let i = a - 1; i >= b; i--) pts.push(DOORS[i].clone());
  // step through each doorway: a point on each side so nobody clips the wall
  const out = [];
  for (const d of pts) { const across = d.x === 0 ? V3(1, 0, 0) : V3(0, 0, 1); out.push(d.clone().addScaledVector(across, -0.6 * Math.sign((d.x === 0 ? to.x - from.x : to.z - from.z) || 1)), d.clone().addScaledVector(across, 0.6 * Math.sign((d.x === 0 ? to.x - from.x : to.z - from.z) || 1))); }
  out.push(to.clone());
  return out;
}
function walk(o, dt, speed, blocked) { // follow o.path; returns true when the path is done
  if (!o.path?.length) return true;
  const g = o.path[0], dx = g.x - o.pos.x, dz = g.z - o.pos.z, d = Math.hypot(dx, dz);
  const last = o.path.length === 1, near = last ? (o.reach ?? 0.25) : 0.3;
  if (d < near) { o.path.shift(); return !o.path.length; }
  const st = Math.min(d, speed * dt), nx = o.pos.x + dx / d * st, nz = o.pos.z + dz / d * st;
  if (!blocked || !blocked(nx, nz)) { o.pos.x = nx; o.pos.z = nz; } else { o.pos.x += dx / d * st * 0.3; o.pos.z += dz / d * st * 0.3; }
  o.face = Math.atan2(dx, dz); o.speed = speed / 3.6;
  return false;
}
const hitsWall = (x, z, r = 0.2) => PARTS.list.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);

const SPOTS = [
  { id: 'sofa', p: V3(-6.4, F, 0.8), y: 0.48 }, { id: 'heater', p: V3(-7.1, F, 4.4), y: 0 }, { id: 'box', p: V3(-2.6, F, 5.2), y: 0.3 },
  { id: 'tower', p: V3(-1.1, F, 2.6), y: 1.36 }, { id: 'bed', p: V3(5.9, F, -3.9), y: 0.52 }, { id: 'rug', p: V3(-5.0, F, 3.2), y: 0 },
  { id: 'window', p: V3(-4.5, F, -5.0), y: 0.9 }, { id: 'dock', p: V3(4.4, F, 3.4), y: 0.08 },
];
function planCat(from, to) { const keep = me.inside; me.inside = true; const pth = plan(from, to); me.inside = keep; return pth; }
function walkCat(dt) { const o = { pos: cat.pos, path: cat.path, face: cat.face, speed: 0, reach: 0.15 }; const done = walk(o, dt, 1.4, null); cat.face = o.face; cat.speed = done ? 0 : 1; return done; }

// ---------------------------------------------------------------- Ocean's own little routines
function ocBusy(kind, pos, dur) { oc.path = plan(oc.pos, V3(pos.x, F, pos.z)); oc.reach = 0.7; ocTask = { kind, t: 0, dur: dur ?? (kind === 'charge' ? 12 : 3), arrived: false };
  oc.then = () => { ocTask.arrived = true; ocTask.t = 0; ocArrive(kind); }; }
function ocArrive(kind) {
  if (kind === 'water') { ocBubble('watering ✧', 2.5); for (let i = 0; i < 12; i++) drops.push({ p: V3(7.2 + Math.random() * 0.3, F + 1.4, 5.1 + Math.random() * 0.3), v: V3((Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4), t: 0 }); }
  if (kind === 'charge') ocBubble('charging… zzz', 3);
  if (kind === 'mischief') { command('fairy', !state.fairy); audio.sfx.click(); ocBubble('oops ✧', 2); if (Math.random() < 0.6) setTimeout(() => say(pick(['I didn\'t touch the fairy lights. definitely not me.', 'the fairy lights looked lonely.', 'a little sparkle never hurt anyone ✧']), 3500, 'Ocean'), 700); }
  if (kind === 'pearl') { ocBubble('♡', 2); }
  if (kind === 'patrol') ocBubble(pick(['all clear', 'checking…', 'hmm ✧']), 1.6);
  if (kind === 'brain') ocBubble('syncing ✧', 2.2);
}
function ocRoutine() {
  const r = Math.random();
  if (r < 0.22) ocBusy('patrol', V3(-7 + Math.random() * 14, F, -5 + Math.random() * 10), 2);
  else if (r < 0.4) ocBusy('water', devices.plant.pos);
  else if (r < 0.55) ocBusy('charge', devices.dock.pos);
  else if (r < 0.85) ocBusy('pearl', cat.pos.clone().add(V3(0.5, 0, 0.5)), 3);
  else ocBusy('brain', devices.brain.pos, 2.5);
}
let ocBubbleText = '', ocBubbleT = 0, catBubbleText = '', catBubbleT = 0, meBubbleText = '', meBubbleT = 0;
const ocBubble = (t, s = 2) => { ocBubbleText = t; ocBubbleT = s; };
const catBubble = (t, s = 2) => { catBubbleText = t; catBubbleT = s; };
const drops = [];
const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: '#9fe0ff' }), 40); dropMesh.count = 0; dropMesh.frustumCulled = false; scene.add(dropMesh);
const _pv = new THREE.Vector3();
function place3D(el, pos, up, text) {
  if (!text) { el.classList.add('hidden'); return; }
  _pv.set(pos.x, pos.y + up, pos.z).project(camera);
  if (_pv.z > 1) { el.classList.add('hidden'); return; }
  el.style.left = ((_pv.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - _pv.y) / 2 * innerHeight) + 'px';
  if (el.textContent !== text) el.textContent = text; el.classList.remove('hidden');
}

// ---------------------------------------------------------------- ripples in the lake
const rips = water.u.rip.value; let ripI = 0;
function ripple(x, z, s = 1) { rips[ripI].set(x, z, 0, s); ripI = (ripI + 1) % rips.length; }

// ---------------------------------------------------------------- input
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Escape') { if (mode === 'hub') closeHub(); else if (mode === 'phone') closePhone(); else if (mode === 'os') closeOS(); else if (mode === 'pause') resume(); else if (mode === 'play') pause(); }
  if (['Space', 'Enter', 'KeyE'].includes(e.code) && mode === 'play' && target) { e.preventDefault(); target.use(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const stickEl = $('stick'), knob = $('stick-knob'); let stick = null;
stickEl.addEventListener('pointerdown', (e) => { const r = stickEl.getBoundingClientRect(); stick = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0 }; stickEl.setPointerCapture(e.pointerId); stickEl.classList.add('active'); moveStick(e); e.stopPropagation(); });
function moveStick(e) { if (!stick || e.pointerId !== stick.id) return; const max = stickEl.clientWidth * 0.36; let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy; const l = Math.hypot(dx, dy); if (l > max) { dx *= max / l; dy *= max / l; } stick.dx = dx / max; stick.dy = dy / max; knob.style.transform = `translate(${dx}px, ${dy}px)`; }
stickEl.addEventListener('pointermove', moveStick);
const endStick = () => { stick = null; knob.style.transform = ''; stickEl.classList.remove('active'); };
stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);

let camMode = 'adventure', dreamT = 0;
let camYaw = Math.PI - 0.585, camPitch = 0.34, camDist = 7, drag = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => { if (mode !== 'play') return; drag = { x: e.clientX, y: e.clientY, yaw: camYaw, pitch: camPitch, moved: 0 }; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (drag.moved > 8 && !me.inside) { camYaw = drag.yaw - dx * 0.006; camPitch = clamp(drag.pitch + dy * 0.004, 0.12, 1.0); } });
renderer.domElement.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (!d || d.moved > 8 || mode !== 'play') return; tapAt(e.clientX, e.clientY); });
function tapAt(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  // nearest usable thing to the ray
  let best = null, bd = 0.9;
  for (const it of [...zone(), petItem, ...(me.inside ? [catItem] : [])]) { const d = ray.ray.distanceToPoint(it.pos); if (d < bd) { bd = d; best = it; } }
  const p = ray.ray.origin.clone(), dir = ray.ray.direction;
  if (best) { me.target = best.pos.clone(); me.path = plan(me.pos, V3(best.pos.x, F, best.pos.z)); me.after = best; return; }
  // otherwise walk to where the ray meets the ground
  for (let t = 0.5; t < 120; t += 0.25) { p.copy(ray.ray.origin).addScaledVector(dir, t); if (p.y <= groundY(p.x, p.z) + 0.02 || (me.inside && p.y < F + 0.02)) { me.target = p.clone(); me.path = plan(me.pos, p.clone()); me.after = null; if (!me.inside && heightAt(p.x, p.z) < WATER_Y) ripple(p.x, p.z, 0.8); return; } }
}
const zone = () => items.filter((it) => it.inside === me.inside && (!it.cond || it.cond()));

// ---------------------------------------------------------------- the rest of the smart home (vacuum, dishwasher, lock, porch, sprinklers, mail carrier, cams)
const recent = [];
let lastScare = 0;
const smart = createSmart({
  scene, inside, house, yard, F, heightAt, planCat, walk, lam, box, cat, audio,
  scareCat: (from) => { const now = performance.now(); if (now - lastScare < 4000 || cat.path?.length) return; lastScare = now; const far = SPOTS.filter((x) => x.p.distanceTo(from) > 4); const sp = far[Math.floor(Math.random() * far.length)]; if (!sp) return; cat.want = sp.id; cat.spot = sp; cat.path = planCat(cat.pos, V3(sp.p.x, F, sp.p.z)); cat.nap = 0; cat.timer = 12; catBubble('!!', 1.5); },
  notify: (n) => { recent.unshift(`${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ${n.text}`); recent.length = Math.min(recent.length, 8); hub?.notify(n); },
  tell: (line) => { say(line, 5000, 'Ocean'); oceanAI?.speak(line); hub?.message({ from: 'ocean', text: line }); },
});
item({ id: 'parcel', inside: false, cond: () => smart.parcel, pos: smart.parcelPos, reach: 1.3, prompt: () => 'pick up the package', use: () => { smart.takeParcel(); audio.sfx.chime?.(); say(pick(['a package! new cat toys for Pearl ♡', 'it\'s the wool for my crochet keychains!', 'a little box of Swiss chocolate. Ocean, don\'t tell anyone.'])); } });

// ---------------------------------------------------------------- meow OS + Ocean (the assistant)
let os, oceanAI, phone, game, hub;
oceanAI = createOcean({
  act: (a) => {
    if (['lamp', 'fairy', 'mode', 'target', 'season', 'feed'].includes(a.device)) oceanDo(a.device, a.value);
    else if (a.device === 'time') setTime(a.value);
    else if (a.device === 'radio') oceanDo('radio', a.value);
    else if (a.device === 'next') audio.nextTrack();
    else if (['door', 'porch', 'vacuum', 'dishwasher', 'sprinkler'].includes(a.device)) { command(a.device, a.value); game?.event({ type: 'cmd', device: a.device, value: a.value }); }
    else if (a.device === 'senses') { if (mode === 'hub') hub.open('senses'); else { if (mode === 'phone') closePhone(); if (mode === 'os') closeOS(); openHub('senses'); } }
    else if (a.device === 'camera') { if (mode === 'play' || mode === 'phone') openHub(); hub?.showCam(a.value); }
    else if (a.device === 'open') { if (a.value === 'home' || portrait()) { if (mode === 'play') openPhone('home'); } else if (mode === 'play') openOS('laptop', a.value); else os.openApp(a.value); }
  },
  context: () => ({ recent_activity: recent.slice(0, 6), visitor_at_door_now: smart.visitorActive(), package_on_porch: smart.parcel, letter_in_mailbox: smart.mailFlag, open_cam: hub?.isOpen ? smart.cam : 'none' }),
  onMessage: (m) => { if (m.from === 'you') game?.event({ type: 'talk' }); hub?.message(m); os?.oceanMessage(m); phone?.message(m); if (m.from === 'ocean') { ocBubble('♡', 1.2); pet.talk(3); if (mode === 'play') say(m.text, 3500, 'Ocean'); } },
  onState: (s) => { os?.oceanState(s); phone?.voice(s); if (s.status === 'thinking…') { ocBubble('thinking… ✧', 6); hub?.thinking(true); } else if (s.status?.startsWith('hearing:')) toast(s.status.slice(9).trim()); else if (s.status === "I'm listening…") ocBubble('listening ♡', 9); $('b-mic').classList.toggle('live', !!(s.listening || s.wakeOn)); if (/blocked|needs/.test(s.status || '')) toast(s.status.includes('blocked') ? 'microphone blocked here. it works on your live site' : s.status); },
});
os = createOS({ root: $('os'), api: { close: closeOS, sfx: (n) => audio.sfx[n]?.(), snapshot: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); }, setRadio, nextTrack: () => audio.nextTrack(), prevTrack: () => audio.prevTrack(), trackName: () => audio.trackName, setTime: (t) => setTime(t), ocean: oceanAI, onTheme: () => {} } });
// the pearls/requests game layer is switched off: the house itself is the experience
const GAME_ON = false;
game = GAME_ON ? createGame({ scene, camera, renderer, audio, heightAt, F, hud: $('hud'), say, bubble: (t) => ocBubble(t, 3), openPhone: (w) => openPhone(w) })
  : { event() {}, update() {}, announce() {}, reset() {}, onChange() {}, memories: [], today: { list: [], done: [], date: '' }, pearls: 0, memoriesOn: false, off: true };
phone = createPhone({ root: $('phone'), ocean: oceanAI, game, command: (d, v) => oceanDo(d, v), setRadio: (v) => oceanDo('radio', v), setTime: (t) => setTime(t), trackName: () => audio.trackName, sfx: (n) => audio.sfx[n]?.(), onClose: () => closePhone() });
hub = createHub({ root: $('hub'), smart, ocean: oceanAI, command: (d, v) => { audio.init(); command(d, v); game.event({ type: 'cmd', device: d, value: v }); if (d === 'feed') audio.sfx.feed(); }, setRadio, setTime: (t) => setTime(t), trackName: () => audio.trackName, sfx: (n) => audio.sfx[n]?.(), onClose: () => closeHub(), onOpen: (w) => openHub(w) });
function setRadio(on) { audio.init(); audio.setRadio(on); set({ radio: on }); note(on ? `record: playing "${audio.trackName}"` : 'record: paused'); }
function setTime(t) { if (!TIMES.includes(t)) return; set({ time: t }); note(`time of day: ${TIME_LABEL[t]} (house only, not sent to the board)`); }

// ---------------------------------------------------------------- modes
let mode = 'title';
function openOS(src = 'laptop', app) { if (mode !== 'play') return; mode = 'os'; audio.sfx.open(); $('use-btn').classList.add('hidden'); os.open(src); if (app) os.openApp(app); }
function openPhone(which = 'chat') { if (mode !== 'play') return; mode = 'phone'; audio.sfx.open(); $('use-btn').classList.add('hidden'); phone.open(which); }
function openHub(which) { if (mode === 'phone') closePhone(); if (mode === 'os') closeOS(); if (mode !== 'play') return; mode = 'hub'; audio.init(); audio.sfx.open(); $('use-btn').classList.add('hidden'); document.body.classList.add('hub-open'); hub.open(which); }
function closeHub() { if (mode !== 'hub') return; hub.close(); audio.sfx.close(); mode = 'play'; document.body.classList.remove('hub-open'); }
function closePhone() { if (mode !== 'phone') return; phone.close(); audio.sfx.close(); mode = 'play'; }
function closeOS() { if (mode !== 'os') return; os.close(); audio.sfx.close(); mode = 'play'; }
let napping = false;
function nap() {
  if (napping) return; napping = true;
  const next = TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length];
  audio.sfx.yawn(); say('*yawn*… just a little nap…', 1500); fade.classList.add('on');
  game.event({ type: 'nap' });
  setTimeout(() => { set({ time: next }); applyTime(true); note(`Xayna napped until ${TIME_LABEL[next]}`); }, 1000);
  setTimeout(() => { fade.classList.remove('on'); napping = false; say({ morning: 'good morning ☀ the lake is all pink.', day: 'what a bright day!', golden: 'golden hour again. my favourite.', night: 'the stars are out ✧' }[next], 3500, 'Ocean'); }, 2200);
}
function startPlay() {
  audio.init(); audio.setEnabled($('opt-sound').checked);
  $('title').classList.add('gone'); setTimeout(() => $('title').classList.add('hidden'), 1200);
  $('hud').classList.remove('hidden'); mode = 'play'; snap = 1; connect();
  setTimeout(() => say('welcome home, Xayna ♡', 3000, 'Ocean'), 1200);
}
$('play').addEventListener('click', startPlay);
function pause() { mode = 'pause'; $('pause').classList.remove('hidden'); }
function resume() { $('pause').classList.add('hidden'); mode = 'play'; }
$('b-menu').addEventListener('click', () => { if (mode === 'play') pause(); });
// (the old phone button is gone: Ocean OS lives in the pill at the bottom)
$('b-hub').addEventListener('click', () => (mode === 'hub' ? closeHub() : openHub()));
const CAM_MODES = ['adventure', 'dollhouse', 'dream'], CAM_LABEL = { adventure: 'adventure view · follows you', dollhouse: 'dollhouse view · all four rooms', dream: 'dream view · just watch' };
$('b-cam').addEventListener('click', () => { if (mode !== 'play') return; camMode = CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % 3]; toast(CAM_LABEL[camMode]); document.body.classList.toggle('dreaming', camMode === 'dream'); audio.sfx.ui(); });
$('b-mic').addEventListener('click', () => { if (mode !== 'play' && mode !== 'phone') return; audio.init(); if (!oceanAI.supported) { toast('voice works in Chrome or Safari on your live site'); return; } oceanAI.talk(); toast(oceanAI.ai ? 'listening… say anything' : 'listening… say "lights on"'); });
$('resume').addEventListener('click', resume);
$('fresh').addEventListener('click', () => { try { localStorage.removeItem('meow-home'); localStorage.removeItem('meow-autos'); } catch { /* */ } location.reload(); });
$('opt-sound').addEventListener('change', (e) => audio.setEnabled(e.target.checked));
$('opt-ocean').addEventListener('change', (e) => { oceanAI.setWake(e.target.checked); if (e.target.checked && !oceanAI.supported) { toast('voice needs Chrome, Edge or Safari'); e.target.checked = false; } });
$('use-btn').addEventListener('click', () => { if (mode === 'play' && target) target.use(); });

// ---------------------------------------------------------------- time of day
const cur = {}; let from = null, to = null, blend = 1;
const keysC = ['top', 'mid', 'hor', 'sun', 'cloudLit', 'cloudDark', 'light', 'hemiSky', 'hemiGround', 'fog', 'deep', 'shallow'];
const keysN = ['lightI', 'hemiI', 'elev', 'night'];
function load(dst, p) { for (const k of keysC) dst[k] = new THREE.Color(p[k]); for (const k of keysN) dst[k] = p[k]; }
load(cur, SKY[state.time]);
function applyTime(instant) { to = {}; load(to, SKY[state.time]); from = {}; for (const k of keysC) from[k] = cur[k].clone(); for (const k of keysN) from[k] = cur[k]; blend = instant ? 1 : 0; if (instant) { for (const k of keysC) cur[k].copy(to[k]); for (const k of keysN) cur[k] = to[k]; } }
onChange((k) => { if (k.includes('time')) applyTime(false); if (k.includes('mqtt')) $('chip-mqtt').className = 'chip-dot ' + state.mqtt; });
const sunDir = new THREE.Vector3();

// ---------------------------------------------------------------- loop
let fishT = 3, slowAvg = 0.016, snap = 0, last = performance.now(), t = 0, target = null, titleT = 0, moodKey = 'happy', moodSaid = 0, ripT = 0, ripT2 = 0, frames = 0, slow = 0;
const camPos = V3(0, 10, -20), camLook = V3(0, 1, 10);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  tick(dt); wind.value = t;
  // perf guard on slower phones
  frames++; slow += dt; slowAvg = slowAvg * 0.95 + dt * 0.05; if (frames === 90) { if (slow / 90 > 1 / 40 && quality > 0.8) { quality *= 0.85; renderer.setPixelRatio(quality); fit(); } frames = 0; slow = 0; }

  // time-of-day blend
  if (blend < 1) { blend = Math.min(1, blend + dt / 2.5); const e = blend * blend * (3 - 2 * blend); for (const k of keysC) cur[k].copy(from[k]).lerp(to[k], e); for (const k of keysN) cur[k] = from[k] + (to[k] - from[k]) * e; }
  const night = cur.night;
  sunDir.copy(SUN_AZ).multiplyScalar(Math.cos(cur.elev * 1.4)).setY(Math.sin(cur.elev * 1.4)).normalize();
  if (night > 0.5) sunDir.set(0.4, 0.6, -0.7).normalize(); // moonlight from behind the house
  const su = sky.u; su.top.value.copy(cur.top); su.mid.value.copy(cur.mid); su.hor.value.copy(cur.hor); su.sunCol.value.copy(cur.sun); su.cLit.value.copy(cur.cloudLit); su.cDark.value.copy(cur.cloudDark); su.sunDir.value.copy(night > 0.5 ? SUN_AZ.clone().setY(-0.3).normalize() : sunDir); su.t.value = t; su.night.value = night;
  const wu = water.u; wu.t.value = t; wu.night.value = night; wu.sunDir.value.copy(su.sunDir.value.y > 0 ? su.sunDir.value : V3(0.4, 0.45, -0.8).normalize()); wu.sunCol.value.copy(cur.sun); wu.top.value.copy(cur.top); wu.hor.value.copy(cur.hor); wu.deep.value.copy(cur.deep); wu.shallow.value.copy(cur.shallow); wu.fogCol.value.copy(cur.fog); wu.camPos.value.copy(camera.position);
  for (const r of rips) if (r.w > 0) { r.z += dt; if (r.z > 3) r.w = 0; }
  scene.fog.color.copy(cur.fog);
  sun.color.copy(cur.light); sun.intensity = cur.lightI * (me.inside ? 0.6 : 1);
  hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiI;
  const focus = mode === 'title' ? V3(0, 0, 8) : me.pos;
  sun.position.copy(focus).addScaledVector(sunDir, 70); sun.target.position.copy(focus);

  // ---- Xayna
  let mx = 0, mz = 0;
  if (mode === 'play' && !busy && !napping) {
    const fwd = V3(-Math.sin(camYaw), 0, -Math.cos(camYaw)), right = V3(-fwd.z, 0, fwd.x);
    let ix = 0, iz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (stick && Math.hypot(stick.dx, stick.dy) > 0.15) { ix = stick.dx; iz = -stick.dy; }
    if (me.inside) { fwd.set(0, 0, -1); right.set(1, 0, 0); }
    if (ix || iz) { mx = fwd.x * iz + right.x * ix; mz = fwd.z * iz + right.z * ix; me.target = null; me.path = null; me.after = null; }
    else if (me.target) {
      if (me.path?.length > 1) { const w = me.path[0]; if (Math.hypot(w.x - me.pos.x, w.z - me.pos.z) < 0.35) me.path.shift(); }
      const wp = me.path?.length ? me.path[0] : me.target;
      const dx = wp.x - me.pos.x, dz = wp.z - me.pos.z, d0 = Math.hypot(dx, dz);
      const d = me.path?.length > 1 ? 99 : d0;
      const reach = me.after ? Math.min(me.after.reach * 0.7, 1.1) : 0.15;
      if (d < reach) { const a = me.after; me.target = null; me.after = null; if (a) { me.face = Math.atan2(dx, dz); a.use(); } }
      else { mx = dx / d0; mz = dz / d0; }
    }
  }
  const ml = Math.hypot(mx, mz);
  if (ml > 0.01) {
    const sp = 3.2 * Math.min(1, ml);
    const bx = me.pos.x, bz = me.pos.z;
    step(me, mx / ml * sp * dt, mz / ml * sp * dt);
    const moved = Math.hypot(me.pos.x - bx, me.pos.z - bz);
    me.speed = moved / dt / 3.2;
    if (moved < 0.002 && me.target && !me.after) me.target = null;
    let df = Math.atan2(mx, mz) - me.face; df = Math.atan2(Math.sin(df), Math.cos(df)); me.face += df * Math.min(1, dt * 12);
  } else me.speed *= 0.8;
  if (me.inside) state.room = me.pos.z > 0 ? (me.pos.x < 0 ? 'living' : 'studio') : (me.pos.x < 0 ? 'kitchen' : 'bedroom');
  me.pos.y += (groundY(me.pos.x, me.pos.z) - me.pos.y) * Math.min(1, dt * 14);
  const wet = !me.inside && !onDock(me.pos.x, me.pos.z) && heightAt(me.pos.x, me.pos.z) < WATER_Y + 0.02;
  if (wet && me.speed > 0.2) { ripT += dt; if (ripT > 0.35) { ripT = 0; ripple(me.pos.x, me.pos.z, 0.9); } }
  xayna.root.position.copy(me.pos); xayna.root.rotation.y = me.face;
  xayna.update(dt, mode === 'play' ? me.speed : 0, { phone: mode === 'os' || mode === 'phone' });
  xayna.root.visible = mode !== 'title' || true;
  game.update(dt, t, me, mode);
  smart.update(dt, t);

  // ---- Ocean: follows Xayna, runs errands, and lives her own little life inside
  if (mode !== 'title') {
    if (oc.path?.length) { if (walk(oc, dt, 4.0, me.inside ? hitsWall : null)) { const f = oc.then; oc.then = null; f?.(); } }
    else if (ocTask?.arrived) { oc.speed = 0; ocTask.t += dt; if (ocTask.t > ocTask.dur) { ocTask = null; ocIdle = 8 + Math.random() * 10; } }
    else {
      const side = V3(Math.cos(me.face) * -0.8, 0, -Math.sin(me.face) * -0.8);
      const og = me.pos.clone().add(side).addScaledVector(V3(Math.sin(me.face), 0, Math.cos(me.face)), -0.5);
      const odx = og.x - oc.pos.x, odz = og.z - oc.pos.z, od = Math.hypot(odx, odz);
      if (od > 0.35) {
        const sp = Math.min(od * 3, 3.6);
        if (me.inside && roomOf(oc.pos.x, oc.pos.z) !== roomOf(og.x, og.z)) { oc.path = plan(oc.pos, og); oc.reach = 0.4; }
        else { oc.pos.x += odx / od * sp * dt; oc.pos.z += odz / od * sp * dt; oc.speed = sp / 3.6; oc.face = Math.atan2(odx, odz); }
      } else { oc.speed = 0; let df = Math.atan2(me.pos.x - oc.pos.x, me.pos.z - oc.pos.z) - oc.face; df = Math.atan2(Math.sin(df), Math.cos(df)); oc.face += df * Math.min(1, dt * 4); }
      // her own routines while you're home
      if (me.inside && me.speed < 0.1) { ocIdle -= dt; if (ocIdle < 0) ocRoutine(); }
    }
  }
  if (!me.inside && oc.pos.distanceTo(me.pos) > 12) { oc.pos.copy(me.pos).add(V3(0.8, 0, 0.6)); oc.path = null; ocTask = null; }
  oc.pos.y = me.inside ? F : (onDock(oc.pos.x, oc.pos.z) ? DOCK.y + 0.06 : Math.max(heightAt(oc.pos.x, oc.pos.z), WATER_Y - 0.1));
  if (!me.inside && heightAt(oc.pos.x, oc.pos.z) < WATER_Y && oc.speed > 0.2) { ripT2 += dt; if (ripT2 > 0.3) { ripT2 = 0; ripple(oc.pos.x, oc.pos.z, 0.5); } }
  // her mood follows the house
  const inT = state.roomTemp;
  if (pet.mood !== 'happy') pet.mood = ocTask?.kind === 'charge' && ocTask.arrived ? 'sleep' : state.radio && me.inside ? 'dance' : me.inside && inT < 17 ? 'cold' : me.inside && inT > 27 ? 'hot' : state.time === 'night' && !state.lamp && !state.fairy ? 'sleep' : 'idle';
  pet.root.position.copy(oc.pos); pet.root.rotation.y = oc.face; pet.update(dt, oc.speed);
  pet.root.visible = mode !== 'title';
  xayna.root.visible = mode !== 'title';

  // ---- Pearl: favourite spots, naps, begging at her bowl
  const hungry = state.hunger < 25;
  cat.timer -= dt;
  if (hungry && cat.want !== 'bowl') { cat.want = 'bowl'; cat.path = planCat(cat.pos, V3(-6.1, F, -1.0)); cat.nap = 0; }
  else if (!hungry && cat.timer < 0 && !cat.path?.length) {
    const cold = state.roomTemp < 18, dark = state.time === 'night' && !state.lamp;
    const pool = dark ? SPOTS.filter((x) => x.id === 'bed' || x.id === 'box') : cold ? SPOTS.filter((x) => x.id === 'heater' || x.id === 'rug') : SPOTS;
    const spot = Math.random() < 0.2 && me.inside ? { id: 'xayna', p: me.pos.clone().add(V3(0.6, 0, 0.6)), y: 0, nap: false } : pool[Math.floor(Math.random() * pool.length)];
    cat.want = spot.id; cat.spot = spot; cat.path = planCat(cat.pos, V3(spot.p.x, F, spot.p.z)); cat.timer = 14 + Math.random() * 18; cat.nap = 0;
  }
  if (cat.path?.length) { cat.lift += (0 - cat.lift) * Math.min(1, dt * 8); if (walkCat(dt)) { cat.speed = 0; if (cat.spot && cat.want === cat.spot.id) { cat.nap = cat.spot.nap === false ? 0 : 1; } } }
  else { cat.speed = 0; const ly = cat.want === 'bowl' ? 0 : cat.spot?.y ?? 0; cat.lift += (ly - cat.lift) * Math.min(1, dt * 5); }
  cat.pos.x = clamp(cat.pos.x, HOUSE.x0 + 0.5, HOUSE.x1 - 0.5); cat.pos.z = clamp(cat.pos.z, HOUSE.z0 + 0.5, HOUSE.z1 - 0.5); cat.pos.y = F + cat.lift;
  const catSleep = !cat.path?.length && (cat.nap && cat.timer < 10 || (state.time === 'night' && !state.lamp));
  mochi.root.position.copy(cat.pos); mochi.root.rotation.y = cat.face; mochi.update(dt, cat.speed, catSleep ? 'sleep' : 'awake');
  kibble.visible = state.hunger > 35;

  // ---- little lives: bubbles, water drops, dock glow, Ocean's brain LEDs, butterflies, mist, fish
  ocBubbleT -= dt; catBubbleT -= dt; meBubbleT -= dt;
  place3D($('me-bubble'), me.pos, 2.05, mode === 'play' && meBubbleT > 0 ? meBubbleText : '');
  place3D($('bubble'), oc.pos, pet.height + 0.25, mode === 'play' && ocBubbleT > 0 ? ocBubbleText : '');
  const catText = catBubbleT > 0 ? catBubbleText : (me.inside && catSleep ? 'zzz' : me.inside && hungry && !cat.path?.length ? 'meow?' : '');
  place3D($('cat-bubble'), cat.pos, 0.6, mode === 'play' && me.inside ? catText : '');
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; d.v.y -= 3 * dt; d.p.addScaledVector(d.v, dt); if (d.t > 0.9) drops.splice(i, 1); }
  dropMesh.count = drops.length; drops.forEach((d, i) => dropMesh.setMatrixAt(i, new THREE.Matrix4().setPosition(d.p))); dropMesh.instanceMatrix.needsUpdate = true;
  const charging = ocTask?.kind === 'charge' && ocTask.arrived;
  dockRing.material.color.set(charging ? '#9fe8ff' : '#d9d2f0'); dockRing.scale.setScalar(charging ? 1 + Math.sin(t * 3) * 0.04 : 1);
  leds.forEach((l, i) => l.material.color.set(Math.sin(t * (2 + (i % 5)) + i * 1.7) > (state.mqtt === 'live' ? -0.2 : 0.4) ? '#9fe8ff' : '#3a4c66'));
  const dayish = night < 0.5 && state.time !== 'night';
  for (const f of flies) {
    f.g.visible = dayish && !me.inside && mode !== 'title' ? true : mode === 'title' && dayish;
    if (!f.g.visible) continue;
    f.ph += dt * f.sp; const hx = f.home.x + Math.sin(f.ph * 0.7) * 3 + Math.sin(f.ph * 1.9) * 0.6, hz = f.home.z + Math.cos(f.ph * 0.5) * 3;
    f.g.position.set(hx, heightAt(hx, hz) + 0.6 + Math.sin(f.ph * 2.3) * 0.35, hz); f.g.rotation.y = f.ph * 0.7;
    const flap = Math.sin(t * 18 + f.ph * 5) * 1.1; f.l.rotation.y = flap; f.r.rotation.y = -flap;
  }
  const mistA = state.time === 'morning' ? 0.42 : state.time === 'night' ? 0.16 : state.time === 'golden' ? 0.1 : 0;
  mist.forEach((m, i) => { m.material.opacity += (mistA * (0.6 + 0.4 * Math.sin(t * 0.2 + i)) - m.material.opacity) * Math.min(1, dt); m.position.x += dt * 0.25; if (m.position.x > 60) m.position.x = -60; m.material.color.copy(cur.fog).lerp(new THREE.Color('#ffffff'), 0.5); });
  fishT -= dt; if (fishT < 0) { fishT = 2.5 + Math.random() * 4; const a = Math.random() * 6.28, r = 6 + Math.random() * 25; const fx = me.pos.x + Math.cos(a) * r, fz = Math.max(18, me.pos.z + Math.abs(Math.sin(a)) * r); if (heightAt(fx, fz) < WATER_Y - 0.6) ripple(fx, fz, 0.6); }

  // ---- devices
  const lit = state.lamp, glowAmt = lit ? (state.time === 'night' ? 1 : state.time === 'golden' ? 0.7 : 0.35) : 0;
  lampShade.material.emissiveIntensity = lit ? 0.9 : 0; dShade.material.emissiveIntensity = lit ? 0.9 : 0;
  lampLight.intensity = lit ? 7 : 0; deskLight.intensity = lit ? 3 : 0; bedLight.intensity = lit ? 2.5 : 0; bShade.material.emissiveIntensity = lit ? 0.9 : 0;
  bulbs.forEach((b, i) => { const on = state.fairy && Math.sin(t * 3 + i * 1.7) > -0.5; b.material.color.set(on ? bulbCols[i % 4] : '#8a8494'); });
  fairyLight.intensity = state.fairy ? 2.2 : 0;
  heaterBars.forEach((b) => (b.material.emissiveIntensity = state.heating ? 0.7 + Math.sin(t * 2) * 0.1 : 0));
  acLed.material.color.set(state.cooling ? '#7fd0ff' : '#cfd6e6');
  tabScreen.material.color.set(state.heating ? '#ffb48a' : state.cooling ? '#9fd8ff' : '#c9b0ff');
  if (state.radio) { vinyl.rotation.y += dt * 4; label.rotation.y = vinyl.rotation.y; }
  hand.rotation.z = -t * 0.2; hand.position.set(3.2 + Math.sin(t * 0.2) * 0.07, F + 2.1 + Math.cos(t * 0.2) * 0.07, -5.64);
  for (const g of house.glow) { if (g.userData.sky) { g.material.color.copy(cur.hor).lerp(cur.mid, 0.3); continue; } g.material.emissiveIntensity = glowAmt; if (g.material.emissive && g !== house.glow[house.glow.length - 1]) g.material.color.set(glowAmt > 0.05 ? '#ffd58e' : '#2b3354'); }
  for (const l of yard.lamps) l.material.emissiveIntensity = state.time === 'night' ? 1.4 : state.time === 'golden' ? 0.7 : 0.15;
  yard.boat.position.y = WATER_Y + 0.05 + Math.sin(t * 1.3) * 0.04; yard.boat.rotation.z = Math.sin(t * 0.9) * 0.04;
  // dollhouse: hide the front wall + roof while inside
  const cut = ((me.inside && camMode !== 'dream') || camMode === 'dollhouse') && mode !== 'title'; house.front.visible = !cut; house.roof.visible = !cut;
  air.update(dt, t, me.pos, night, state.season);

  // ---- camera
  let want, look;
  if (mode === 'title') {
    titleT += dt * 0.025;
    const a = Math.sin(titleT) * 0.5;
    want = V3(-4 + Math.sin(a) * 30, 13 + Math.sin(titleT * 1.3) * 1.5, -24 + Math.cos(a) * 2);
    look = V3(-8 + Math.sin(titleT) * 8, 0, 40);
  } else if (camMode === 'dream') {
    dreamT += dt * 0.05;
    const R = 16 + Math.sin(dreamT * 0.7) * 3;
    want = V3(me.pos.x + Math.sin(dreamT + 2.3) * R, 5.5 + Math.sin(dreamT * 1.3) * 1.5, me.pos.z + Math.cos(dreamT + 2.3) * R);
    look = V3(me.pos.x - 6, 2, me.pos.z + 20);
  } else if (me.inside || camMode === 'dollhouse') {
    const fx = me.inside ? me.pos.x : 0, fz = me.inside ? me.pos.z : 0;
    const cx = portrait() ? clamp(fx, -5, 5) : clamp(fx * 0.55, -3, 3), cz = clamp(fz * 0.45, -2, 2);
    want = V3(cx, portrait() ? 15 : 12.5, cz + (portrait() ? 10 : 9)); look = V3(cx, 0, cz - 0.6);
  } else {
    look = me.pos.clone().add(V3(0, portrait() ? 1.9 : 1.1, 0));
    const d = portrait() ? camDist * 1.2 : camDist, pp = portrait() ? camPitch * 0.55 : camPitch;
    want = look.clone().add(V3(Math.sin(camYaw) * Math.cos(pp) * d, Math.sin(pp) * d + 0.4, Math.cos(camYaw) * Math.cos(pp) * d));
    // don't dip under the ground or into the cottage
    want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.8, WATER_Y + 0.6);
    // pull the camera in rather than let the cottage block the view
    const inHouse = (p) => p.x > HOUSE.x0 - 0.9 && p.x < HOUSE.x1 + 0.9 && p.z > HOUSE.z0 - 0.9 && p.z < HOUSE.z1 + 0.9 && p.y < 6.6;
    const probe = new THREE.Vector3();
    for (let i = 1; i <= 24; i++) { probe.lerpVectors(look, want, i / 24); if (inHouse(probe)) { want.lerpVectors(look, want, Math.max(0.25, (i - 1.5) / 24)); want.y += 0.8; break; } }
  }
  const k = snap ? 1 : Math.min(1, dt * (mode === 'title' ? 1.5 : 4)); snap = Math.max(0, snap - dt);
  camPos.lerp(want, k); camLook.lerp(look, snap ? 1 : Math.min(1, dt * 5));
  camera.position.copy(camPos); camera.lookAt(camLook);
  sky.mesh.position.copy(camera.position);

  // ---- what's nearby
  target = null;
  if (mode === 'play') {
    let bd = Infinity;
    for (const it of [...zone(), petItem, ...(me.inside ? [catItem] : [])]) { const d = Math.hypot(it.pos.x - me.pos.x, it.pos.z - me.pos.z); if (d < it.reach && d < bd) { bd = d; target = it; } }
  }
  const ub = $('use-btn');
  if (target && mode === 'play') { ub.classList.remove('hidden'); const tx = target.prompt(); if ($('use-text').textContent !== tx) $('use-text').textContent = tx; } else ub.classList.add('hidden');

  // ---- mood lines + HUD
  const m = mood(CAT);
  void m; void moodSaid;
  $('chip-time').textContent = TIME_LABEL[state.time];
  $('chip-season').textContent = state.season;
  $('chip-temp').textContent = `${state.roomTemp.toFixed(1)}°${state.heating ? ' · heating' : state.cooling ? ' · cooling' : ''}`;
  if (document.body.dataset.time !== state.time) document.body.dataset.time = state.time;

  if (mode === 'hub') renderHub();
  else if ((mode !== 'os' && !(mode === 'phone' && coarse)) || frames % 3 === 0) renderer.render(scene, camera);
}
// Ocean OS: the world behind the glass, plus the live house cam drawn straight into the cam window
function renderHub() {
  const r = hub.view.getBoundingClientRect();
  if (portrait()) { renderer.setClearColor('#151126', 1); renderer.clear(); } else renderer.render(scene, camera);
  if (r.width < 10 || r.bottom < 0 || r.top > innerHeight) return;
  const cam = smart.camera, interior = smart.interior(), fv = house.front.visible, rv = house.roof.visible;
  if (interior) { house.front.visible = false; house.roof.visible = false; }
  cam.aspect = r.width / r.height; cam.updateProjectionMatrix();
  sky.mesh.position.copy(cam.position); water.u.camPos.value.copy(cam.position);
  const y = innerHeight - r.bottom;
  renderer.setScissorTest(true); renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height);
  renderer.render(scene, cam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  house.front.visible = fv; house.roof.visible = rv; sky.mesh.position.copy(camera.position); water.u.camPos.value.copy(camera.position);
}
applyTime(true);
requestAnimationFrame(frame);
window.meow = { fps: () => 1 / (slowAvg || 1), state, command, setTime, nap, me, oc, camera, scene, goInside, goOutside, ocean: oceanAI, openPhone, game, smart, openHub, hub: () => hub };
