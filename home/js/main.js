// luvr home — boot, render loop, HUD and glue between the 3D house, luvr OS and MQTT.
import * as THREE from 'three';
import { createAtlas, createWater } from './textures.js';
import { meshGrid } from './vox.js';
import { buildWorld, roomAt, SPAWN } from './world.js';
import { createSky } from './sky.js';
import { furnish } from './house.js';
import { createPlayer } from './player.js';
import { buildPearl } from './pearl.js';
import { createOS } from './os.js';
import { createAudio } from './audio.js';
import { state, set, onChange, tick, mood, TIMES, TIME_LABEL } from './state.js';
import { connect, command, note } from './link.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const coarse = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
let pixelMode = localStorage.getItem('luvr-pixel') === '1';
function applyPixelRatio() { renderer.setPixelRatio(pixelMode ? 0.42 : Math.min(devicePixelRatio, coarse ? 1.5 : 2)); stage.classList.toggle('chunky', pixelMode); }
applyPixelRatio();
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 600);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ---------------------------------------------------------------- world
const atlas = createAtlas();
atlas.paint(state.season);
const water = createWater();
const grid = buildWorld();
const geo = meshGrid(grid);
const mats = {
  solid: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true }),
  cutout: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  plant: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  glass: new THREE.MeshLambertMaterial({ map: atlas.texture, transparent: true, opacity: 0.85, depthWrite: false }),
  water: new THREE.MeshLambertMaterial({ map: water.texture, transparent: true, opacity: 0.86, emissive: 0x1a3a44 }),
};
for (const k of ['solid', 'cutout', 'plant', 'glass', 'water']) {
  const m = new THREE.Mesh(geo[k], mats[k]);
  m.receiveShadow = k !== 'glass';
  m.castShadow = k === 'solid' || k === 'cutout';
  if (k === 'glass' || k === 'water') m.renderOrder = 2;
  scene.add(m);
}
const sky = createSky(scene);
sky.setTime(state.time, true);
sky.setSeason(state.season);

// ---------------------------------------------------------------- audio, dialog
const audio = createAudio();
let dialogTimer = null, typeTimer = null;
function say(text, ms = 4200) {
  const box = $('dialog'), t = $('dialog-text');
  box.classList.remove('hidden');
  clearInterval(typeTimer); clearTimeout(dialogTimer);
  let i = 0; t.textContent = '';
  typeTimer = setInterval(() => { t.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typeTimer); }, 22);
  dialogTimer = setTimeout(() => box.classList.add('hidden'), ms + text.length * 22);
}
let bubbleText = '', bubbleUntil = 0;
function bubble(txt, ms = 2500) { bubbleText = txt; bubbleUntil = performance.now() + ms; }

// ---------------------------------------------------------------- house + OS
let os;
const api = {
  say, bubble,
  sfx: (n) => audio.sfx[n]?.(),
  openOS: (src) => openOS(src),
  setRadio, trackName: () => audio.trackName,
  nap,
};
const house = furnish(scene, api);
const colliders = house.colliders;

const pearl = buildPearl();
scene.add(pearl.root);

const player = createPlayer({ grid, colliders, dom: renderer.domElement, spawn: SPAWN });
player.on('step', () => audio.sfx.step(!!state.room));
player.on('hop', () => audio.sfx.hop());
player.on('land', () => audio.sfx.land());

os = createOS({
  root: $('os'),
  api: {
    close: closeOS,
    sfx: (n) => audio.sfx[n]?.(),
    snapshot,
    setRadio, nextTrack: () => audio.nextTrack(), prevTrack: () => audio.prevTrack(), trackName: () => audio.trackName,
    setTime: (t) => setTime(t),
    onTheme: () => house.setLaptopPainter((c) => os?.paintLaptop(c)),
  },
});
house.setLaptopPainter((c) => os.paintLaptop(c));
setInterval(() => house.drawLaptop(), 30000);

function setRadio(on) {
  audio.init();
  audio.setRadio(on);
  set({ radio: on });
  note(on ? `radio: playing "${audio.trackName}"` : 'radio: paused');
}
function setTime(t) {
  if (!TIMES.includes(t)) return;
  set({ time: t });
  note(`time of day: ${TIME_LABEL[t]} (house only, not sent to the board)`);
}

// react to state changes coming from anywhere (game, OS, MQTT)
onChange((keys) => {
  if (keys.includes('season')) { atlas.paint(state.season); sky.setSeason(state.season); }
  if (keys.includes('time')) { sky.setTime(state.time); water.paint(state.time === 'night'); }
  if (keys.includes('mqtt')) { $('chip-mqtt').className = 'chip-dot ' + state.mqtt; }
});
water.paint(state.time === 'night');
$('chip-mqtt').className = 'chip-dot ' + state.mqtt;

// ---------------------------------------------------------------- house cam
const camCam = new THREE.PerspectiveCamera(62, 16 / 10, 0.05, 600);
function snapshot(pose = 'living') {
  const poses = {
    living: house.houseCamPose,
    bedroom: { pos: new THREE.Vector3(39.4, 7.4, 29.2), look: new THREE.Vector3(43.4, 4.6, 19.8) },
    garden: { pos: new THREE.Vector3(24, 11, 50), look: new THREE.Vector3(35, 6, 28) },
    pearl: { pos: new THREE.Vector3(player.pos.x + 2.2, player.pos.y + 2.4, player.pos.z + 2.6), look: new THREE.Vector3(player.pos.x, player.pos.y + 0.6, player.pos.z) },
  };
  const p = poses[pose] ?? poses.living;
  camCam.position.copy(p.pos); camCam.lookAt(p.look);
  camCam.aspect = renderer.domElement.width / renderer.domElement.height; camCam.updateProjectionMatrix();
  sky.update(0, camCam.position);
  renderer.render(scene, camCam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.86);
  sky.update(0, camera.position);
  return url;
}

// ---------------------------------------------------------------- open/close OS, nap
let mode = 'title'; // title | play | pause | os
function openOS(source = 'laptop') {
  if (mode !== 'play') return;
  mode = 'os';
  player.enabled = false;
  player.releaseLock();
  audio.sfx.open();
  $('prompt').classList.add('hidden');
  os.open(source);
}
function closeOS() {
  if (mode !== 'os') return;
  os.close();
  audio.sfx.close();
  mode = 'play';
  player.enabled = true;
  player.lock();
}
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && mode === 'os') { e.preventDefault(); closeOS(); }
  if (e.code === 'Tab' && mode === 'os' && !e.target.closest?.('textarea, input')) { e.preventDefault(); closeOS(); }
});

const fade = document.createElement('div'); fade.className = 'fade'; document.body.appendChild(fade);
let napping = false;
function nap() {
  if (napping) return;
  napping = true;
  const next = TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length];
  audio.sfx.yawn();
  say('*yawn*… just a little nap…', 1500);
  player.enabled = false;
  fade.classList.add('on');
  setTimeout(() => {
    sky.setTime(next, true); set({ time: next }); water.paint(next === 'night');
    note(`Pearl napped until ${TIME_LABEL[next]}`);
  }, 1000);
  setTimeout(() => {
    fade.classList.remove('on');
    player.enabled = mode === 'play';
    napping = false;
    say({ morning: 'good morning, sunshine ☀', day: 'what a bright day!', golden: 'golden hour… my favourite.', night: 'it\'s night already? the stars are out ✧' }[next]);
  }, 2200);
}

// ---------------------------------------------------------------- title, pause
function startPlay() {
  audio.init();
  audio.setEnabled($('opt-sound').checked);
  $('title').classList.add('gone');
  setTimeout(() => $('title').classList.add('hidden'), 700);
  $('hud').classList.remove('hidden');
  if (coarse) { $('touch').classList.remove('hidden'); $('keys-desktop').classList.add('hidden'); $('keys-touch').classList.remove('hidden'); }
  mode = 'play';
  player.enabled = true;
  player.yaw = SPAWN.yaw; player.pitch = -0.12;
  player.lock();
  connect();
  setTimeout(() => say(coarse ? 'hi! I\'m Pearl. use the left thumb to walk and tap "use" near things ♡' : 'hi! I\'m Pearl ♡ walk with WASD, look with the mouse, press E near things. my house is just up the path!', 6000), 600);
}
$('play').addEventListener('click', startPlay);
if (coarse) $('title-hint').textContent = 'left thumb to walk · swipe to look · tap use';

player.handlers.use = () => { if (mode === 'play') useNearest(); };
player.handlers.os = () => { if (mode === 'play') openOS('laptop'); };
player.handlers.pause = () => { if (mode === 'play') pause(); };
player.handlers.cam = (fp) => { $('hud').classList.toggle('fp', fp); toast(fp ? 'first person' : 'third person'); };

function pause() {
  mode = 'pause';
  player.enabled = false;
  $('pause').classList.remove('hidden');
}
function resume() {
  $('pause').classList.add('hidden');
  mode = 'play';
  player.enabled = true;
  player.lock();
}
$('resume').addEventListener('click', resume);
$('opt-sound').addEventListener('change', (e) => audio.setEnabled(e.target.checked));
$('opt-invert').addEventListener('change', (e) => (player.opts.invert = e.target.checked));
$('opt-sens').addEventListener('input', (e) => (player.opts.sens = parseFloat(e.target.value)));
$('opt-pixel').checked = pixelMode;
$('opt-pixel').addEventListener('change', (e) => { pixelMode = e.target.checked; localStorage.setItem('luvr-pixel', pixelMode ? '1' : '0'); applyPixelRatio(); renderer.setSize(innerWidth, innerHeight); });

let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 1400); }

// ---------------------------------------------------------------- interaction
let target = null;
function findTarget() {
  const p = player.pos;
  const fwd = player.firstPerson ? new THREE.Vector3(Math.sin(player.yaw), 0, -Math.cos(player.yaw)) : new THREE.Vector3(Math.sin(player.facing), 0, -Math.cos(player.facing));
  const camF = player.camForward;
  let best = null, bestScore = Infinity;
  for (const it of house.interactables) {
    const dx = it.pos.x - p.x, dz = it.pos.z - p.z, dy = it.pos.y - (p.y + 0.6);
    const d = Math.hypot(dx, dz);
    if (d > it.reach || Math.abs(dy) > 2.6) continue;
    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    const face = Math.max(fwd.dot(dir), camF.dot(dir));
    if (face < (player.firstPerson ? 0.55 : -0.1) && d > 0.9) continue;
    const score = d - face * 1.2;
    if (score < bestScore) { bestScore = score; best = it; }
  }
  return best;
}
function useNearest() { if (target) target.use(); }

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let moodKey = 'happy', moodSaidAt = 0, lastRoom = null, attractT = 0;
const bubbleEl = $('bubble');
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  tick(dt);

  if (mode === 'title') {
    attractT += dt * 0.06;
    const r = 36;
    camera.position.set(36 + Math.cos(attractT) * r, 23 + Math.sin(attractT * 0.7) * 2, 36 + Math.sin(attractT) * r);
    camera.lookAt(36, 7, 30);
  } else if (mode !== 'os') {
    player.update(dt, camera);
  }

  // Pearl follows the player body
  pearl.root.position.set(player.pos.x, player.visualY, player.pos.z);
  pearl.root.rotation.y = Math.PI - player.facing;
  const m = mood();
  pearl.animate(dt, mode === 'play' ? player.speed : 0, !player.onGround, m.key === 'sleepy');
  pearl.root.visible = !(player.firstPerson && mode === 'play') && mode !== 'title';

  // where is she?
  const room = roomAt(player.pos.x, player.pos.y + 0.5, player.pos.z);
  if (room !== lastRoom) {
    lastRoom = room;
    state.room = room;
    audio.setOutdoor(room ? 0 : 1);
    sky.setIndoors(!!room);
    if (mode === 'play' && room === 'bedroom' && !sessionStorage.getItem('saw-bed')) { sessionStorage.setItem('saw-bed', 1); say('my bedroom! the laptop on the desk runs luvr OS. my phone is on the bed too.'); }
    if (mode === 'play' && room === 'living' && !sessionStorage.getItem('saw-living')) { sessionStorage.setItem('saw-living', 1); say('home sweet home ♡ walk up to the lamp, heater, AC or my bowl and press E.'.replace('press E', coarse ? 'tap use' : 'press E')); }
  }

  // mood: comment when it changes, show a bubble
  if (mode === 'play' && m.key !== moodKey) {
    moodKey = m.key;
    if (m.line && now - moodSaidAt > 15000) { moodSaidAt = now; say(m.line); }
  }
  const showBubble = now < bubbleUntil ? bubbleText : (m.icon && m.key !== 'happy' ? m.icon : '');
  if (showBubble && mode === 'play' && !player.firstPerson) {
    const v = new THREE.Vector3(player.pos.x, player.visualY + pearl.height + 0.35, player.pos.z).project(camera);
    if (v.z < 1) {
      bubbleEl.style.left = ((v.x + 1) / 2 * innerWidth) + 'px';
      bubbleEl.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
      if (bubbleEl.textContent !== showBubble) bubbleEl.textContent = showBubble;
      bubbleEl.classList.remove('hidden');
    } else bubbleEl.classList.add('hidden');
  } else bubbleEl.classList.add('hidden');

  // interaction prompt + highlight
  if (mode === 'play') {
    target = findTarget();
    house.highlight(target?.id);
    const pr = $('prompt');
    if (target) {
      pr.classList.remove('hidden');
      pr.querySelector('kbd').textContent = coarse ? 'use' : 'E';
      const txt = target.prompt();
      if ($('prompt-text').textContent !== txt) $('prompt-text').textContent = txt;
    } else pr.classList.add('hidden');
  } else house.highlight(null);
  house.tickHighlight(now / 1000);

  // chip
  $('chip-time').textContent = TIME_LABEL[state.time];
  $('chip-season').textContent = state.season;
  $('chip-temp').textContent = `${state.roomTemp.toFixed(1)}°${state.heating ? ' 🔥' : state.cooling ? ' ❄' : ''}`;

  house.update(dt, { player: player.pos, camera: camera.position, night: sky.night });
  sky.update(dt, camera.position);
  if (mode !== 'os' || frameCount++ % 4 === 0) renderer.render(scene, camera);
}
let frameCount = 0;
frame();

// handy for debugging from the console
window.luvr = { state, command, player, scene, camera, setTime, nap, openOS: () => openOS('laptop') };
