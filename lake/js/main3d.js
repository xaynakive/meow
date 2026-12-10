// meow home — boot, render loop, HUD and glue between the 3D apartment, meow OS, Ocean and MQTT.
import * as THREE from 'three';
import { createAtlas, createWater } from './textures.js';
import { meshGrid } from './vox.js';
import { buildWorld, roomAt, layerOf, SPAWN } from './world.js';
import { createSky } from './sky.js';
import { createScenery } from './scenery.js';
import { furnish } from './house.js';
import { createPlayer } from './player.js';
import { buildPearl } from './pearl.js';
import { createCat, CAT_NAME } from './cat.js';
import { createOS } from './os.js';
import { createOcean } from './ocean.js';
import { createAudio } from './audio.js';
import { state, set, onChange, tick, mood, TIMES, TIME_LABEL } from './state.js';
import { connect, command, note } from './link.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const coarse = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer (pixel look by default)
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
let pixelMode = localStorage.getItem('meow-pixel') === '1'; // crisp by default
function applyPixelRatio() {
  const r = pixelMode ? THREE.MathUtils.clamp(380 / innerHeight, 0.22, 1) : Math.min(devicePixelRatio, coarse ? 1.5 : 2);
  renderer.setPixelRatio(r);
  renderer.setSize(innerWidth, innerHeight);
  stage.classList.toggle('chunky', pixelMode);
}
applyPixelRatio();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 900);
const portrait = () => innerWidth / innerHeight < 0.8;
function fitCamera() { camera.aspect = innerWidth / innerHeight; camera.fov = portrait() ? 42 : 32; camera.updateProjectionMatrix(); }
fitCamera();
addEventListener('resize', () => { applyPixelRatio(); fitCamera(); });

// ---------------------------------------------------------------- world
const atlas = createAtlas();
atlas.paint(state.season);
const water = createWater();
const grid = buildWorld();
const mats = {
  solid: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true }),
  cutout: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  plant: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  glass: new THREE.MeshLambertMaterial({ map: atlas.texture, transparent: true, opacity: 0.85, depthWrite: false }),
  water: new THREE.MeshLambertMaterial({ map: water.texture, transparent: true, opacity: 0.92, emissive: 0x0f2a38 }),
};
const layers = {};
const groundMeshes = [];
for (const [name, geos] of Object.entries(meshGrid(grid, layerOf))) {
  const g = new THREE.Group();
  for (const [k, geo] of Object.entries(geos)) {
    const m = new THREE.Mesh(geo, mats[k]);
    m.receiveShadow = k !== 'glass';
    m.castShadow = k === 'solid' || k === 'cutout';
    if (k === 'glass' || k === 'water') m.renderOrder = 2;
    g.add(m);
    if (k === 'solid' || k === 'water') groundMeshes.push(m);
  }
  scene.add(g);
  layers[name] = g;
}
const sky = createSky(scene);
sky.setTime(state.time, true);
sky.setSeason(state.season);
const scenery = createScenery(scene, { solidMat: mats.solid, waterMat: mats.water });

// ---------------------------------------------------------------- audio + dialog
const audio = createAudio();
let dialogTimer = null, typeTimer = null;
function say(text, ms = 4200, who = 'Pearl') {
  const box = $('dialog'), t = $('dialog-text');
  $('dialog-name').textContent = who;
  box.classList.toggle('ocean', who === 'Ocean');
  box.classList.remove('hidden');
  clearInterval(typeTimer); clearTimeout(dialogTimer);
  let i = 0; t.textContent = '';
  typeTimer = setInterval(() => { t.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typeTimer); }, 22);
  dialogTimer = setTimeout(() => box.classList.add('hidden'), ms + text.length * 22);
}
let bubbleText = '', bubbleUntil = 0;
const bubble = (txt, ms = 2500) => { bubbleText = txt; bubbleUntil = performance.now() + ms; };
let catBubbleText = '', catBubbleUntil = 0;
const catBubble = (txt, ms = 2200) => { catBubbleText = txt; catBubbleUntil = performance.now() + ms; };

// ---------------------------------------------------------------- house, Pearl, cat
let os, ocean;
const api = {
  say, bubble, sfx: (n) => audio.sfx[n]?.(),
  openOS: (src, app) => openOS(src, app),
  setRadio, trackName: () => audio.trackName, nap,
};
const house = furnish(scene, api);
const pearl = buildPearl();
scene.add(pearl.root);

// ---------------------------------------------------------------- hero sprite
// Drop any GIF/PNG at assets/hero.gif and it replaces the voxel Pearl as a flat sprite that follows her.
// HERO_FACES = which way the picture looks by default ('right' or 'left').
const HERO_SRC = 'assets/hero.gif', HERO_FACES = 'right', HERO_HEIGHT = 1.7;
const heroEl = $('hero'), heroImg = heroEl.querySelector('img');
let heroOn = false, heroFlip = 1, heroLastX = null;
heroImg.onload = () => { heroOn = true; };
heroImg.src = HERO_SRC;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function placeHero() {
  const show = heroOn && mode !== 'title' && mode !== 'os';
  heroEl.classList.toggle('hidden', !show);
  if (!heroOn) return;
  pearl.root.visible = false;
  if (!show) return;
  _a.set(player.pos.x, player.visualY, player.pos.z).project(camera);
  _b.set(player.pos.x, player.visualY + HERO_HEIGHT, player.pos.z).project(camera);
  const x = (_a.x * 0.5 + 0.5) * innerWidth, y = (-_a.y * 0.5 + 0.5) * innerHeight;
  const h = Math.abs((_b.y - _a.y) * 0.5 * innerHeight);
  if (heroLastX !== null && player.speed > 0.15) { const dx = x - heroLastX; if (Math.abs(dx) > 0.4) heroFlip = (dx < 0) === (HERO_FACES === 'right') ? -1 : 1; }
  heroLastX = x;
  heroEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  heroEl.style.setProperty('--h', h.toFixed(1) + 'px');
  heroEl.style.setProperty('--flip', heroFlip);
  heroEl.classList.toggle('walking', player.speed > 0.15);
}
const cat = createCat(scene, { grid, colliders: house.colliders, roomOf: roomAt, ...house.catWorld });
cat.on('meow', () => { audio.sfx.meow(); catBubble('meow!'); });
cat.on('purr', () => { audio.sfx.purr(); catBubble('♥ purr', 3000); });
const catUse = {
  id: 'cat', pos: new THREE.Vector3(), reach: 1.7,
  prompt: () => `pet ${CAT_NAME}`,
  use: () => { cat.pet(); say(pickLine([`${CAT_NAME} is purring like a little motor ♡`, `soft, so soft.`, `${CAT_NAME} headbutts my hand.`])); },
};
// cat meshes are clickable too
scene.traverse(() => {});
const catMeshes = [];
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];

const player = createPlayer({
  grid, colliders: house.colliders, dom: renderer.domElement, spawn: SPAWN, camera,
  pickables: () => [...house.clickables, ...catMeshes, ...groundMeshes.filter((m) => isShown(m))],
});
function isShown(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }
player.on('step', () => audio.sfx.step(!!state.room));
player.onTapUse = (it) => it.use();
player.onUse = () => { if (mode === 'play' && target) target.use(); };
scene.add(player.ring);

// ---------------------------------------------------------------- meow OS + Ocean
ocean = createOcean({
  act: (a) => {
    if (['lamp', 'fairy', 'mode', 'target', 'season', 'feed'].includes(a.device)) command(a.device, a.value);
    else if (a.device === 'time') setTime(a.value);
    else if (a.device === 'radio') setRadio(a.value);
    else if (a.device === 'next') { audio.nextTrack(); }
    else if (a.device === 'open') { if (mode === 'play') openOS('laptop', a.value); else os.openApp(a.value); }
  },
  onMessage: (m) => { os?.oceanMessage(m); if (m.from === 'ocean' && mode !== 'os') say(m.text, 3500, 'Ocean'); },
  onState: (s) => os?.oceanState(s),
});
os = createOS({
  root: $('os'),
  api: {
    close: closeOS, sfx: (n) => audio.sfx[n]?.(), snapshot,
    setRadio, nextTrack: () => audio.nextTrack(), prevTrack: () => audio.prevTrack(), trackName: () => audio.trackName,
    setTime: (t) => setTime(t), ocean,
    onTheme: (assets) => { house.setTheme(assets); house.setLaptopPainter((c) => os?.paintLaptop(c)); },
  },
});
setInterval(() => house.drawLaptop(), 30000);

function setRadio(on) { audio.init(); audio.setRadio(on); set({ radio: on }); note(on ? `record: playing "${audio.trackName}"` : 'record: paused'); }
function setTime(t) { if (!TIMES.includes(t)) return; set({ time: t }); note(`time of day: ${TIME_LABEL[t]} (house only, not sent to the board)`); }

onChange((keys) => {
  if (keys.includes('season')) { atlas.paint(state.season); sky.setSeason(state.season); }
  if (keys.includes('time')) { sky.setTime(state.time); water.paint(state.time === 'night'); }
  if (keys.includes('mqtt')) $('chip-mqtt').className = 'chip-dot ' + state.mqtt;
});
water.paint(state.time === 'night');

// ---------------------------------------------------------------- house cam
const camCam = new THREE.PerspectiveCamera(55, 16 / 10, 0.1, 900);
function snapshot(pose = 'living') {
  const poses = {
    living: house.houseCamPose,
    bedroom: { pos: new THREE.Vector3(42.5, 9.4, 30.5), look: new THREE.Vector3(42.5, 4.4, 21.5) },
    garden: { pos: new THREE.Vector3(30, 14, 56), look: new THREE.Vector3(34, 5, 30) },
    pearl: { pos: new THREE.Vector3(player.pos.x + 2.2, player.pos.y + 3.4, player.pos.z + 3.4), look: new THREE.Vector3(player.pos.x, player.pos.y + 0.7, player.pos.z) },
    cat: { pos: new THREE.Vector3(cat.pos.x + 1.6, cat.pos.y + 2.6, cat.pos.z + 2.4), look: new THREE.Vector3(cat.pos.x, cat.pos.y + 0.4, cat.pos.z) },
  };
  const p = poses[pose] ?? poses.living;
  const indoorPose = pose !== 'garden';
  const vis = { roof: layers.roof.visible, front: layers.front.visible };
  layers.roof.visible = layers.front.visible = !indoorPose;
  camCam.position.copy(p.pos); camCam.lookAt(p.look);
  camCam.aspect = renderer.domElement.width / renderer.domElement.height; camCam.updateProjectionMatrix();
  renderer.render(scene, camCam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.86);
  layers.roof.visible = vis.roof; layers.front.visible = vis.front;
  return url;
}

// ---------------------------------------------------------------- modes
let mode = 'title'; // title | play | pause | os
function openOS(source = 'laptop', app) {
  if (mode !== 'play') return;
  mode = 'os';
  player.enabled = false;
  audio.sfx.open();
  $('use-btn').classList.add('hidden');
  os.open(source);
  if (app) os.openApp(app);
}
function closeOS() {
  if (mode !== 'os') return;
  os.close(); audio.sfx.close();
  mode = 'play'; player.enabled = true;
}
addEventListener('keydown', (e) => { if (e.code === 'Escape') { if (mode === 'os') closeOS(); else if (mode === 'pause') resume(); else if (mode === 'play') pause(); } });

const fade = document.createElement('div'); fade.className = 'fade'; document.body.appendChild(fade);
let napping = false;
function nap() {
  if (napping) return;
  napping = true;
  const next = TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length];
  audio.sfx.yawn(); say('*yawn*… just a little nap…', 1500);
  player.enabled = false; fade.classList.add('on');
  setTimeout(() => { sky.setTime(next, true); set({ time: next }); water.paint(next === 'night'); note(`Pearl napped until ${TIME_LABEL[next]}`); }, 1000);
  setTimeout(() => {
    fade.classList.remove('on'); player.enabled = mode === 'play'; napping = false;
    say({ morning: 'good morning, Zürich ☀', day: 'what a bright day!', golden: 'golden hour over the lake… my favourite.', night: 'it\'s night already? the stars are out ✧' }[next]);
  }, 2200);
}

function startPlay() {
  audio.init(); audio.setEnabled($('opt-sound').checked);
  $('title').classList.add('gone'); setTimeout(() => $('title').classList.add('hidden'), 700);
  $('hud').classList.remove('hidden');
  mode = 'play'; player.enabled = true; player.snapCamera();
  connect();
  setTimeout(() => say(`hi, I'm Pearl ♡ drag the circle or tap the path to walk. ${CAT_NAME} is waiting inside!`, 6000), 600);
}
$('play').addEventListener('click', startPlay);
function pause() { mode = 'pause'; player.enabled = false; $('pause').classList.remove('hidden'); }
function resume() { $('pause').classList.add('hidden'); mode = 'play'; player.enabled = true; }
$('b-menu').addEventListener('click', () => { if (mode === 'play') pause(); });
$('b-os').addEventListener('click', () => openOS('laptop'));
$('resume').addEventListener('click', resume);
$('opt-sound').addEventListener('change', (e) => audio.setEnabled(e.target.checked));
$('opt-pixel').checked = pixelMode;
$('opt-pixel').addEventListener('change', (e) => { pixelMode = e.target.checked; localStorage.setItem('meow-pixel', pixelMode ? '1' : '0'); applyPixelRatio(); });
$('opt-ocean').addEventListener('change', (e) => { ocean.setWake(e.target.checked); if (e.target.checked && !ocean.supported) { toast('voice needs Chrome, Edge or Safari'); e.target.checked = false; } });
$('use-btn').addEventListener('click', () => { if (mode === 'play' && target) target.use(); });

let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 1600); }

// ---------------------------------------------------------------- what's nearby
let target = null;
function findTarget() {
  const p = player.pos;
  const fwd = new THREE.Vector3(Math.sin(player.facing), 0, -Math.cos(player.facing));
  let best = null, bestScore = Infinity;
  for (const it of [...house.interactables, catUse]) {
    const dx = it.pos.x - p.x, dz = it.pos.z - p.z, dy = it.pos.y - (p.y + 0.6);
    const d = Math.hypot(dx, dz);
    if (d > it.reach || Math.abs(dy) > 2.8) continue;
    const face = d > 0.01 ? (dx * fwd.x + dz * fwd.z) / d : 1;
    const score = d - face * 0.8 - (it === catUse ? 0.3 : 0);
    if (score < bestScore) { bestScore = score; best = it; }
  }
  return best;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let moodKey = 'happy', moodSaidAt = 0, lastRoom = undefined, attractT = 0, frameCount = 0, catMeshesReady = false;
const bubbleEl = $('bubble'), catBubbleEl = $('cat-bubble');
function place(el, world, text) {
  const v = world.clone().project(camera);
  if (!text || v.z > 1) { el.classList.add('hidden'); return; }
  el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px';
  el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
  if (el.textContent !== text) el.textContent = text;
  el.classList.remove('hidden');
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  tick(dt);
  if (!catMeshesReady) { catMeshesReady = true; }

  if (mode === 'title') {
    attractT += dt * 0.05;
    const R = portrait() ? 118 : 92;
    camera.position.set(36 + Math.cos(attractT) * R, R * 0.63 + Math.sin(attractT * 0.7) * 3, 40 + Math.sin(attractT) * R);
    camera.lookAt(36, 2, 40);
  } else if (mode !== 'os') player.update(dt);

  pearl.root.position.set(player.pos.x, player.visualY, player.pos.z);
  pearl.root.rotation.y = Math.PI - player.facing;
  const m = mood(CAT_NAME);
  pearl.animate(dt, mode === 'play' ? player.speed : 0, !player.onGround, m.key === 'sleepy', now < bubbleUntil && bubbleText === '♥' ? 1 : 0);
  pearl.root.visible = mode !== 'title';
  placeHero();
  cat.update(dt, player.pos);
  catUse.pos.copy(cat.pos).add(new THREE.Vector3(0, cat.perch + 0.4, 0));

  // indoors: cutaway (hide roof + front wall) like a dollhouse
  const room = roomAt(player.pos.x, player.pos.y + 0.5, player.pos.z);
  if (room !== lastRoom) {
    const wasInside = !!lastRoom;
    lastRoom = room; state.room = room;
    const inside = !!room;
    layers.roof.visible = !inside; layers.front.visible = !inside;
    player.indoors = inside; sky.setIndoors(inside);
    audio.setOutdoor(inside ? 0 : 1);
    if (mode === 'play' && inside && !wasInside && !sessionStorage.getItem('saw-home')) { sessionStorage.setItem('saw-home', 1); say(`home sweet home ♡ tap anything to use it. tap ${CAT_NAME} to pet her.`); }
    if (mode === 'play' && room === 'bedroom' && !sessionStorage.getItem('saw-studio')) { sessionStorage.setItem('saw-studio', 1); say('my studio! the laptop runs meow OS, and my phone is on the bed.'); }
  }
  if (mode === 'play' && m.key !== moodKey) { moodKey = m.key; if (m.line && now - moodSaidAt > 15000) { moodSaidAt = now; say(m.line); } }
  const pb = now < bubbleUntil ? bubbleText : (m.icon && !['happy', 'hungry', 'fed'].includes(m.key) ? m.icon : '');
  place(bubbleEl, new THREE.Vector3(player.pos.x, player.visualY + pearl.height + 0.3, player.pos.z), mode === 'play' ? pb : '');
  const cb = now < catBubbleUntil ? catBubbleText : cat.mode === 'sleep' ? 'zzz' : (state.hunger < 25 && cat.mode === 'beg' ? '🍽' : '');
  place(catBubbleEl, cat.headWorld(), mode === 'play' && room ? cb : '');

  if (mode === 'play') {
    target = findTarget();
    house.highlight(target?.id);
    const b = $('use-btn');
    if (target) { b.classList.remove('hidden'); const txt = target.prompt(); if ($('use-text').textContent !== txt) $('use-text').textContent = txt; }
    else b.classList.add('hidden');
  } else house.highlight(null);
  house.tickHighlight(now / 1000);

  $('chip-time').textContent = TIME_LABEL[state.time];
  $('chip-season').textContent = state.season;
  $('chip-temp').textContent = `${state.roomTemp.toFixed(1)}°${state.heating ? ' 🔥' : state.cooling ? ' ❄' : ''}`;

  house.update(dt, { player: player.pos, camera: camera.position, night: sky.night, indoors: !!room });
  scenery.update(dt);
  sky.update(dt, camera.position);
  if (document.body.dataset.time !== state.time) document.body.dataset.time = state.time;
  if (mode !== 'os' || frameCount++ % 4 === 0) renderer.render(scene, camera);
}

// make the cat clickable once her meshes exist
requestAnimationFrame(() => {
  scene.traverse((o) => { if (o.isMesh && o.parent && isCatMesh(o)) { o.userData.use = catUse; catMeshes.push(o); } });
});
function isCatMesh(o) { for (let n = o; n; n = n.parent) if (n.userData?.isCat) return true; return false; }
frame();

window.meow = { state, command, player, cat, scene, camera, setTime, nap, ocean, openOS: (app) => openOS('laptop', app) };
