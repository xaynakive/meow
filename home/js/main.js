// meow home — boot, render loop, HUD, and the glue between the 3D world, meow OS, Ocean and MQTT.
import * as THREE from 'three';
import { roomAt, SPAWN, PLACES, grid } from './world.js';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';
import { createChalet } from './chalet.js';
import { furnish } from './house.js';
import { createPlayer } from './player.js';
import { buildPearl } from './pearl.js';
import { createCat, CAT_NAME } from './cat.js';
import { createOS } from './os.js';
import { createOcean } from './ocean.js';
import { createAudio } from './audio.js';
import { state, set, onChange, tick, mood, TIMES, TIME_LABEL } from './state.js';
import { connect, command, note } from './link.js';
import { ICON, TIME_ICON, SEASON_ICON } from './icons.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- renderer: low-res, scaled up with crisp pixels
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let pixelMode = localStorage.getItem('meow-pixel') !== '0';
function applySize() {
  const r = pixelMode ? THREE.MathUtils.clamp(300 / innerHeight, 0.18, 1) : Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(r);
  renderer.setSize(innerWidth, innerHeight);
  stage.classList.toggle('chunky', pixelMode);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 50 : 36;
  camera.updateProjectionMatrix();
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 3000);
applySize();
addEventListener('resize', applySize);

// ---------------------------------------------------------------- world
const sky = createSky(scene);
sky.setTime(state.time, true);
sky.setSeason(state.season);
const terrain = createTerrain(scene);
terrain.setSeason(state.season);
const chalet = createChalet(scene);
chalet.setSeason(state.season);

// ---------------------------------------------------------------- audio + dialog
const audio = createAudio();
let dialogTimer = null, typeTimer = null;
function say(text, ms = 4200, who = 'Pearl') {
  const box = $('dialog'), tx = $('dialog-text');
  $('dialog-name').textContent = who;
  box.classList.toggle('ocean', who === 'Ocean');
  box.classList.remove('hidden');
  clearInterval(typeTimer); clearTimeout(dialogTimer);
  let i = 0; tx.textContent = '';
  typeTimer = setInterval(() => { tx.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typeTimer); }, 22);
  dialogTimer = setTimeout(() => box.classList.add('hidden'), ms + text.length * 22);
}
let bubbleHTML = '', bubbleUntil = 0, catBubbleHTML = '', catBubbleUntil = 0;
const bubble = (html, ms = 2500) => { bubbleHTML = html; bubbleUntil = performance.now() + ms; };
const catBubble = (html, ms = 2200) => { catBubbleHTML = html; catBubbleUntil = performance.now() + ms; };

// ---------------------------------------------------------------- house, Pearl, Mochi
let os, ocean;
const api = { say, bubble, sfx: (n) => audio.sfx[n]?.(), openOS: (src, app) => openOS(src, app), setRadio, trackName: () => audio.trackName, nap };
const house = furnish(scene, api);
const colliders = [...house.colliders, ...terrain.colliders];
const pearl = buildPearl();
scene.add(pearl.root);
const cat = createCat(scene, { grid, colliders, roomOf: roomAt, ...house.catWorld });
cat.on('meow', () => { audio.sfx.meow?.(); catBubble('<span class="btxt">meow</span>'); });
cat.on('purr', () => { audio.sfx.purr?.(); catBubble(ICON.heart, 3000); });
const catUse = {
  id: 'cat', pos: new THREE.Vector3(), reach: 1.8, prompt: () => `pet ${CAT_NAME}`,
  use: () => { cat.pet(); say(pickLine([`${CAT_NAME} is purring like a little motor.`, 'soft, so soft.', `${CAT_NAME} headbutts my paw.`])); },
};
cat.sprite.userData.use = catUse;

const isShown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const player = createPlayer({
  grid, colliders, dom: renderer.domElement, spawn: SPAWN, camera,
  pickables: () => [...house.clickables, cat.sprite, ...terrain.ground, ...chalet.floors].filter(isShown),
});
player.on('step', () => audio.sfx.step(!!state.room));
player.onTapUse = (it) => it.use();
player.onUse = () => { if (mode === 'play' && target) target.use(); };
scene.add(player.ring);

// ---------------------------------------------------------------- meow OS + Ocean (unchanged modules)
ocean = createOcean({
  act: (a) => {
    if (['lamp', 'fairy', 'mode', 'target', 'season', 'feed'].includes(a.device)) command(a.device, a.value);
    else if (a.device === 'time') setTime(a.value);
    else if (a.device === 'radio') setRadio(a.value);
    else if (a.device === 'next') audio.nextTrack();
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
  if (keys.includes('season')) { sky.setSeason(state.season); terrain.setSeason(state.season); chalet.setSeason(state.season); }
  if (keys.includes('time')) sky.setTime(state.time);
  if (keys.includes('mqtt')) $('chip-mqtt').className = 'chip-dot ' + state.mqtt;
});

// ---------------------------------------------------------------- house cam (for meow OS)
const camCam = new THREE.PerspectiveCamera(50, 16 / 10, 0.1, 3000);
function snapshot(pose = 'living') {
  const poses = {
    living: house.houseCamPose,
    bedroom: { pos: new THREE.Vector3(42.5, 14, 33), look: new THREE.Vector3(42.5, 4.4, 22) },
    garden: { pos: new THREE.Vector3(32, 12, 60), look: new THREE.Vector3(34, 6, 28) },
    pearl: { pos: new THREE.Vector3(player.pos.x + 2, player.pos.y + 3.4, player.pos.z + 4.2), look: new THREE.Vector3(player.pos.x, player.pos.y + 0.9, player.pos.z) },
    cat: { pos: new THREE.Vector3(cat.pos.x + 1.4, cat.pos.y + 2.6, cat.pos.z + 3), look: new THREE.Vector3(cat.pos.x, cat.pos.y + 0.5, cat.pos.z) },
  };
  const p = poses[pose] ?? poses.living;
  const inside = !!state.room;
  chalet.setCutaway(pose === 'garden' ? 1 : 0);
  camCam.position.copy(p.pos); camCam.lookAt(p.look);
  camCam.aspect = renderer.domElement.width / renderer.domElement.height; camCam.updateProjectionMatrix();
  sky.update(0, camCam.position);
  renderer.render(scene, camCam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.86);
  chalet.setCutaway(inside ? 0 : 1);
  return url;
}

// ---------------------------------------------------------------- modes
let mode = 'title'; // title | play | pause | os
function openOS(source = 'laptop', app) {
  if (mode !== 'play') return;
  mode = 'os'; player.enabled = false;
  audio.sfx.open(); $('use-btn').classList.add('hidden');
  os.open(source);
  if (app) os.openApp(app);
}
function closeOS() { if (mode !== 'os') return; os.close(); audio.sfx.close(); mode = 'play'; player.enabled = true; }
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (mode === 'os') closeOS(); else if (mode === 'pause') resume(); else if (mode === 'play') pause();
});

const fade = $('fade');
let napping = false;
function nap() {
  if (napping) return;
  napping = true;
  const next = TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length];
  audio.sfx.yawn(); say('*yawn*… just a little nap…', 1500);
  player.enabled = false; fade.classList.add('on');
  setTimeout(() => { set({ time: next }); sky.setTime(next, true); note(`Pearl napped until ${TIME_LABEL[next]}`); }, 900);
  setTimeout(() => {
    fade.classList.remove('on'); player.enabled = mode === 'play'; napping = false;
    say({ morning: 'good morning, lake.', day: 'what a bright day!', golden: 'golden hour… my favourite.', night: 'night already? the stars are out.' }[next]);
  }, 2000);
}
function travel(id) {
  const p = PLACES[id]; if (!p || mode !== 'play') return;
  fade.classList.add('on', 'quick');
  setTimeout(() => {
    const inside = !!roomAt(p.x, 4.5, p.z);
    player.teleport(p.x, p.z, inside);
    fade.classList.remove('on');
    setTimeout(() => fade.classList.remove('quick'), 400);
  }, 260);
}

function startPlay() {
  audio.init(); audio.setEnabled($('opt-sound').checked);
  $('title').classList.add('playing');
  setTimeout(() => $('title').classList.add('hidden'), 1200);
  $('hud').classList.remove('hidden');
  mode = 'play'; player.enabled = true; player.snapCamera();
  connect();
  setTimeout(() => say(`hi, I'm Pearl. drag the circle or tap where to go. ${CAT_NAME} is waiting inside!`, 6000), 900);
}
$('play').addEventListener('click', startPlay);
function pause() { mode = 'pause'; player.enabled = false; $('pause').classList.remove('hidden'); }
function resume() { $('pause').classList.add('hidden'); mode = 'play'; player.enabled = true; }
$('b-menu').addEventListener('click', () => { if (mode === 'play') pause(); });
$('b-os').addEventListener('click', () => openOS('laptop'));
$('resume').addEventListener('click', resume);
$('opt-sound').addEventListener('change', (e) => audio.setEnabled(e.target.checked));
$('opt-pixel').checked = pixelMode;
$('opt-pixel').addEventListener('change', (e) => { pixelMode = e.target.checked; localStorage.setItem('meow-pixel', pixelMode ? '1' : '0'); applySize(); });
$('opt-ocean').addEventListener('change', (e) => { ocean.setWake(e.target.checked); if (e.target.checked && !ocean.supported) { toast('voice needs Chrome, Edge or Safari'); e.target.checked = false; } });
$('use-btn').addEventListener('click', () => { if (mode === 'play' && target) target.use(); });
for (const b of document.querySelectorAll('[data-place]')) b.addEventListener('click', () => travel(b.dataset.place));

let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 1800); }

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
let moodKey = 'happy', moodSaidAt = 0, lastRoom, titleT = 0, frameCount = 0, chipKey = '';
const bubbleEl = $('bubble'), catBubbleEl = $('cat-bubble');
const MOOD_ICON = { cold: ICON.snow, hot: ICON.drop, sleepy: '<span class="btxt">z z</span>' };
function placeBubble(el, world, html) {
  const v = world.clone().project(camera);
  if (!html || v.z > 1) { el.classList.add('hidden'); return; }
  el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px';
  el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  el.classList.remove('hidden');
}
function updateChip() {
  const key = `${state.time}|${state.season}|${state.roomTemp.toFixed(1)}|${state.heating}|${state.cooling}`;
  if (key === chipKey) return;
  chipKey = key;
  $('chip-time-ic').innerHTML = TIME_ICON[state.time]; $('chip-time').textContent = TIME_LABEL[state.time];
  $('chip-season-ic').innerHTML = SEASON_ICON[state.season]; $('chip-season').textContent = state.season;
  $('chip-temp-ic').innerHTML = state.heating ? ICON.flame : state.cooling ? ICON.snow : ICON.thermo;
  $('chip-temp').textContent = `${state.roomTemp.toFixed(1)}°`;
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  tick(dt);

  if (mode === 'title') {
    titleT += dt * 0.04;
    camera.position.set(36 + Math.cos(titleT + 1.2) * 44, 15 + Math.sin(titleT * 0.7) * 2, 38 + Math.sin(titleT + 1.2) * 42);
    camera.lookAt(36, 11, 24);
  } else if (mode !== 'os') player.update(dt);

  // Pearl + Mochi (pixel billboards, tinted by the time of day)
  pearl.root.position.set(player.pos.x, player.visualY, player.pos.z);
  pearl.setFacing(Math.sin(player.facing));
  const m = mood(CAT_NAME);
  pearl.animate(dt, mode === 'play' ? player.speed : 0, !player.onGround, m.key === 'sleepy', now < bubbleUntil && bubbleHTML === ICON.heart);
  pearl.root.visible = mode !== 'title';
  const room = roomAt(player.pos.x, player.pos.y + 0.5, player.pos.z);
  const tint = sky.cur.tint.clone();
  if (room) tint.lerp(new THREE.Color('#fff1e0'), 0.55);
  pearl.setTint(tint); cat.setTint(tint);
  cat.update(dt, player.pos);
  catUse.pos.copy(cat.pos).add(new THREE.Vector3(0, cat.perch + 0.4, 0));

  if (room !== lastRoom) {
    const was = !!lastRoom;
    lastRoom = room; state.room = room;
    player.indoors = !!room; sky.setIndoors(!!room); audio.setOutdoor(room ? 0 : 1);
    for (const b of document.querySelectorAll('[data-place]')) b.classList.toggle('on', b.dataset.place === (room === 'bedroom' ? 'studio' : room ? 'living' : ''));
    if (mode === 'play' && room && !was && !sessionStorage.getItem('saw-home')) { sessionStorage.setItem('saw-home', 1); say(`home sweet home. tap anything to use it, or tap ${CAT_NAME} to pet her.`); }
  }
  if (mode === 'play' && m.key !== moodKey) { moodKey = m.key; if (m.line && now - moodSaidAt > 15000) { moodSaidAt = now; say(m.line); } }
  const pb = now < bubbleUntil ? bubbleHTML : (MOOD_ICON[m.key] ?? '');
  placeBubble(bubbleEl, new THREE.Vector3(player.pos.x, player.visualY + 2.05, player.pos.z), mode === 'play' ? pb : '');
  const cb = now < catBubbleUntil ? catBubbleHTML : cat.mode === 'sleep' ? '<span class="btxt">z z</span>' : '';
  placeBubble(catBubbleEl, cat.headWorld(), mode === 'play' && (room || !roomAt(cat.pos.x, cat.pos.y + 0.3, cat.pos.z)) ? cb : '');

  if (mode === 'play') {
    target = findTarget();
    house.highlight(target?.id);
    const b = $('use-btn');
    if (target) { b.classList.remove('hidden'); const txt = target.prompt(); if ($('use-text').textContent !== txt) $('use-text').textContent = txt; }
    else b.classList.add('hidden');
  } else house.highlight(null);
  house.tickHighlight(now / 1000);
  updateChip();

  house.update(dt);
  chalet.update(dt, { night: sky.night, indoors: !!room && mode !== 'title', player: player.pos });
  terrain.update(dt, sky);
  sky.update(dt, camera.position);
  if (mode !== 'os' || frameCount++ % 4 === 0) renderer.render(scene, camera);
}
$('chip-mqtt').className = 'chip-dot ' + state.mqtt;
frame();

window.meow = { state, command, player, cat, scene, camera, setTime, nap, ocean, travel, openOS: (app) => openOS('laptop', app) };
