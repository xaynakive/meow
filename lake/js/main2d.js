// meow home (2D) — boot, input, the things you can use, and glue to meow OS, Ocean and MQTT.
import { createWorld, createCat2D, WORLD_W, HOUSE, ROOMS, OUT } from './world2d.js';
import { createOS } from './os.js';
import { createOcean } from './ocean.js';
import { createAudio } from './audio.js';
import { state, set, onChange, tick, mood, TIMES, TIME_LABEL } from './state.js';
import { connect, command, note } from './link.js';

const CAT_NAME = 'Mochi';
const $ = (id) => document.getElementById(id);
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- canvas
const canvas = document.createElement('canvas');
$('stage').appendChild(canvas);
const world = createWorld(canvas);
const portrait = () => innerWidth / innerHeight < 0.8;
function fit() { world.resize(innerWidth, innerHeight, portrait()); }
fit();
addEventListener('resize', fit);
world.setTime(state.time, true);
const S = () => ({ x: innerWidth / world.W, y: innerHeight / world.H }); // css px per world px

// ---------------------------------------------------------------- audio + dialog
const audio = createAudio();
let dialogTimer = null, typeTimer = null;
function say(text, ms = 4200, who = 'Pearl') {
  const box = $('dialog'), tEl = $('dialog-text');
  $('dialog-name').textContent = who;
  box.classList.toggle('ocean', who === 'Ocean');
  box.classList.remove('hidden');
  clearInterval(typeTimer); clearTimeout(dialogTimer);
  let i = 0; tEl.textContent = '';
  typeTimer = setInterval(() => { tEl.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typeTimer); }, 22);
  dialogTimer = setTimeout(() => box.classList.add('hidden'), ms + text.length * 22);
}
let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 1600); }

// ---------------------------------------------------------------- Pearl (the hamster gif) + Mochi
const hero = { x: 118, tx: null, face: 1, speed: 0, inside: false, after: null };
const cat = createCat2D(CAT_NAME);
const heroEl = $('hero'), heroImg = heroEl.querySelector('img');
heroImg.src = 'assets/hero.gif';
const HERO_H = 40; // world px tall

// ---------------------------------------------------------------- things you can use
const W = world;
const px = (...a) => W.px(...a);
const glowOn = () => state.lamp;
const dusk = () => state.time === 'night' ? 1 : state.time === 'golden' ? 0.65 : state.time === 'morning' ? 0.3 : 0.18;
const lightsGlow = () => (state.lamp ? dusk() : 0);
const F = (y) => y - 3; // floor top

function item(o) { return { reach: 12, w: 12, h: 14, lift: 0, ...o, box(GY) { return { x: o.x - (o.w ?? 12) / 2, y: F(GY) - (o.lift ?? 0) - (o.h ?? 14), w: o.w ?? 12, h: o.h ?? 14 }; } }; }
const lampPrompt = () => (state.lamp ? 'turn the lights off' : 'turn the lights on');
function toggleLamp() {
  command('lamp', !state.lamp); audio.sfx.click();
  say(state.lamp ? pickLine(['ahh, warm light ♡', 'cozy mode: on.', 'much better.']) : pickLine(['lights off… shh.', 'dim and dreamy.', 'so quiet now.']));
}
let feedT = 0;

const items = [
  // ---------------- outside
  item({ id: 'bench', x: 92, w: 22, h: 10, prompt: () => 'sit by the cliff', use: () => say(pickLine(['the lake goes on forever from here.', 'mountains, water, flowers. not bad at all.', 'I could watch this sky all day.'])),
    draw(GY) { const y = F(GY); px(this.x - 11, y - 8, 22, 2, [150, 100, 78]); px(this.x - 11, y - 12, 22, 2, [150, 100, 78]); px(this.x - 10, y - 6, 2, 6, [110, 72, 58]); px(this.x + 8, y - 6, 2, 6, [110, 72, 58]); } }),
  item({ id: 'sign', x: 150, w: 20, h: 18, prompt: () => 'read the sign', use: () => say('"meow home ♡ a smart home, ruled by a cat." accurate.'),
    draw(GY) { const y = F(GY); px(this.x - 1, y - 18, 2, 18, [110, 72, 58]); px(this.x - 10, y - 20, 20, 10, [150, 100, 78]); px(this.x - 9, y - 19, 18, 8, [176, 122, 92]); for (let k = 0; k < 4; k++) px(this.x - 7 + k * 4, y - 16, 3, 1, [246, 236, 220]); px(this.x - 5, y - 13, 10, 1, [246, 236, 220]); } }),
  item({ id: 'mailbox', x: 184, w: 10, h: 18, prompt: () => 'check the mail', use: () => say(pickLine(['a letter from luvr.io: "more rooms coming soon". ooh!', 'a postcard of the Alps. from the Alps.', 'nothing today ♡'])),
    draw(GY) { const y = F(GY); px(this.x - 1, y - 12, 2, 12, [110, 72, 58]); px(this.x - 5, y - 19, 10, 8, [184, 160, 222]); px(this.x - 5, y - 19, 10, 1, [210, 192, 240]); px(this.x + 4, y - 22, 1, 4, [230, 90, 120]); px(this.x + 4, y - 22, 3, 2, [230, 90, 120]); } }),
  item({ id: 'door', x: HOUSE.door + 8, w: 18, h: 34, prompt: () => 'go inside', use: () => goInside() }),
  item({ id: 'lookout', x: 680, w: 16, h: 16, prompt: () => 'look over the lake', use: () => say(pickLine(['a sailboat! hi sailboat!', 'Zürich is somewhere over there.', state.time === 'night' ? 'so many stars tonight ✧' : 'the water is so sparkly.'])),
    draw(GY) { const y = F(GY); px(this.x - 1, y - 12, 2, 12, [70, 60, 80]); px(this.x - 6, y - 16, 10, 4, [90, 80, 110]); px(this.x + 3, y - 17, 3, 6, [70, 60, 80]); px(this.x - 7, y - 15, 2, 2, [200, 230, 255]); } }),

  // ---------------- inside: living room
  item({ id: 'exit', x: ROOMS.x0 + 6, inside: true, w: 14, h: 34, prompt: () => 'go outside', use: () => goOutside(),
    draw(GY) { const y = F(GY); px(this.x - 7, y - 34, 14, 34, [122, 78, 60]); px(this.x - 6, y - 33, 12, 33, [150, 92, 70]); px(this.x + 3, y - 18, 2, 2, [240, 200, 120]); } }),
  item({ id: 'food', x: 286, inside: true, w: 12, h: 6, prompt: () => `feed ${CAT_NAME}`, use: () => {
    command('feed', 1); feedT = 1.2; audio.sfx.feed();
    for (let i = 0; i < 10; i++) W.emit({ x: 286 + (Math.random() - 0.5) * 6, y: F(W.GY) - 8, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 10, c: [200, 140, 90], dur: 0.8 });
    say(pickLine([`dinner's served, ${CAT_NAME} ♡`, `${CAT_NAME} came running!`, 'crunch crunch crunch.']));
  }, draw(GY) { const y = F(GY); px(this.x - 5, y - 3, 10, 3, [240, 120, 160]); px(this.x - 4, y - 3, 8, 1, [255, 170, 200]); if (state.hunger > 40) for (let k = 0; k < 4; k++) px(this.x - 3 + k * 2, y - 4, 1, 1, [200, 140, 90]); px(this.x - 3, y - 18, 6, 6, [246, 236, 220]); px(this.x - 2, y - 17, 4, 4, [255, 200, 220]); } }),
  item({ id: 'floorLamp', x: 298, inside: true, w: 10, h: 38, prompt: lampPrompt, use: toggleLamp,
    draw(GY) { const y = F(GY); px(this.x - 3, y - 2, 6, 2, [90, 80, 100]); px(this.x, y - 34, 1, 32, [90, 80, 100]); px(this.x - 5, y - 40, 11, 7, glowOn() ? [255, 226, 160] : [238, 226, 210]); px(this.x - 4, y - 41, 9, 1, glowOn() ? [255, 240, 200] : [246, 236, 220]); } }),
  item({ id: 'ac', x: 312, inside: true, w: 22, h: 8, lift: 50, prompt: () => (state.mode === 'cool' ? 'AC off' : 'AC on'), use: () => {
    command('mode', state.mode === 'cool' ? 'off' : 'cool'); audio.sfx.click();
    say(state.mode === 'cool' ? `AC on, cooling to ${state.target.toFixed(1)}° ❄` : 'AC off.');
  }, draw(GY) { const y = F(GY) - 50; px(this.x - 11, y - 8, 22, 8, [250, 250, 252]); px(this.x - 11, y - 1, 22, 1, [200, 205, 220]); for (let k = 0; k < 4; k++) px(this.x - 9, y - 6 + k * 1.5, 18, 1, [226, 230, 240]); px(this.x + 7, y - 7, 2, 1, state.cooling ? [120, 200, 255] : [200, 200, 210]); } }),
  item({ id: 'sofa', x: 322, inside: true, w: 34, h: 14, prompt: () => 'sit for a bit', use: () => say(pickLine(['so squishy.', 'perfect sofa, perfect view.', `${CAT_NAME} usually steals this spot.`])),
    draw(GY) { const y = F(GY); const c = [196, 170, 232], d = [164, 136, 206]; px(this.x - 17, y - 14, 34, 8, d); px(this.x - 18, y - 9, 36, 7, c); px(this.x - 19, y - 12, 4, 10, d); px(this.x + 15, y - 12, 4, 10, d); px(this.x - 16, y - 2, 2, 2, [110, 72, 58]); px(this.x + 14, y - 2, 2, 2, [110, 72, 58]); px(this.x - 12, y - 13, 7, 5, [255, 214, 226]); px(this.x + 5, y - 13, 7, 5, [246, 236, 220]); } }),
  item({ id: 'tablet', x: 334, inside: true, w: 10, h: 8, lift: 30, prompt: () => 'open the Home app', use: () => openOS('laptop', 'home'),
    draw(GY) { const y = F(GY) - 30; px(this.x - 5, y - 8, 10, 8, [40, 36, 60]); px(this.x - 4, y - 7, 8, 6, state.heating ? [255, 170, 120] : state.cooling ? [140, 200, 255] : [190, 170, 240]); px(this.x - 3, y - 5, 4, 1, [255, 255, 255]); } }),
  item({ id: 'fairy', x: 340, inside: true, w: 40, h: 6, lift: 54, prompt: () => (state.fairy ? 'fairy lights off' : 'fairy lights on'), use: () => { command('fairy', !state.fairy); audio.sfx.click(); say(state.fairy ? 'twinkle twinkle ✧' : 'fairy lights resting.'); },
    draw(GY) { const y0 = F(GY) - 58; const cols = [[255, 160, 190], [255, 230, 150], [190, 170, 255], [160, 230, 210]]; for (let x = ROOMS.x0 + 4; x < ROOMS.divider - 2; x += 1) { const sag = Math.round(Math.sin(((x - ROOMS.x0) / 24) * Math.PI) ** 2 * 4); px(x, y0 + sag, 1, 1, [120, 100, 120]); if ((x - ROOMS.x0) % 6 === 0) { const on = state.fairy && Math.sin(W.t * 3 + x) > -0.4; px(x, y0 + sag + 1, 1, 2, on ? cols[(x / 6 | 0) % 4] : [150, 140, 150]); } } } }),
  item({ id: 'heater', x: 348, inside: true, w: 14, h: 12, prompt: () => (state.mode === 'heat' ? 'heater off' : 'heater on'), use: () => {
    command('mode', state.mode === 'heat' ? 'off' : 'heat'); audio.sfx.click();
    say(state.mode === 'heat' ? `heater on, warming up to ${state.target.toFixed(1)}°` : 'heater off.');
  }, draw(GY) { const y = F(GY); const c = state.heating ? [255, 150, 110] : [236, 232, 240]; for (let k = 0; k < 6; k++) px(this.x - 7 + k * 2.4, y - 12, 2, 11, c); px(this.x - 7, y - 12, 14, 1, [210, 205, 220]); px(this.x - 7, y - 2, 14, 1, [200, 195, 210]); } }),
  item({ id: 'record', x: 358, inside: true, w: 12, h: 16, prompt: () => (state.radio ? 'stop the record' : 'play a record'), use: () => {
    setRadio(!state.radio); say(state.radio ? `♪ now playing: ${audio.trackName}` : 'record paused.');
  }, draw(GY) { const y = F(GY); px(this.x - 6, y - 12, 12, 12, [150, 100, 78]); px(this.x - 5, y - 10, 10, 1, [122, 78, 60]); px(this.x - 6, y - 15, 12, 3, [246, 236, 220]); const spin = state.radio ? (W.t * 10 | 0) % 2 : 0; px(this.x - 4, y - 16, 7, 1, [40, 30, 50]); px(this.x - 1 + spin, y - 16, 1, 1, [240, 120, 160]); } }),

  // ---------------- inside: studio
  item({ id: 'laptop', x: 392, inside: true, w: 12, h: 8, lift: 13, prompt: () => 'open meow OS', use: () => openOS('laptop'),
    draw(GY) { const y = F(GY); px(this.x - 14, y - 13, 32, 2, [176, 122, 92]); px(this.x - 13, y - 11, 2, 11, [150, 100, 78]); px(this.x + 15, y - 11, 2, 11, [150, 100, 78]); px(this.x - 5, y - 14, 10, 1, [180, 180, 196]); px(this.x - 4, y - 21, 8, 7, [60, 56, 80]); px(this.x - 3, y - 20, 6, 5, [200, 180, 250]); px(this.x - 2, y - 19, 3, 1, [255, 255, 255]); } }),
  item({ id: 'deskLamp', x: 406, inside: true, w: 8, h: 10, lift: 13, prompt: lampPrompt, use: toggleLamp,
    draw(GY) { const y = F(GY) - 13; px(this.x - 2, y - 1, 4, 1, [90, 80, 100]); px(this.x, y - 7, 1, 6, [90, 80, 100]); px(this.x - 3, y - 10, 6, 3, glowOn() ? [255, 226, 160] : [238, 226, 210]); } }),
  item({ id: 'bed', x: 432, inside: true, w: 32, h: 12, prompt: () => `nap until ${TIME_LABEL[TIMES[(TIMES.indexOf(state.time) + 1) % 4]]}`, use: () => nap(),
    draw(GY) { const y = F(GY); px(this.x - 16, y - 16, 3, 16, [150, 100, 78]); px(this.x - 14, y - 8, 30, 6, [246, 236, 220]); px(this.x - 6, y - 10, 22, 6, [196, 170, 232]); px(this.x - 6, y - 10, 22, 1, [216, 196, 246]); px(this.x - 13, y - 11, 7, 4, [255, 255, 255]); px(this.x - 14, y - 2, 2, 2, [110, 72, 58]); px(this.x + 14, y - 2, 2, 2, [110, 72, 58]); } }),
  item({ id: 'phone', x: 444, inside: true, w: 6, h: 6, lift: 10, prompt: () => 'check my phone', use: () => openOS('phone'),
    draw(GY) { const y = F(GY) - 10; px(this.x - 2, y - 2, 4, 2, [60, 56, 80]); px(this.x - 1, y - 2, 2, 1, [190, 170, 240]); } }),
  item({ id: 'clock', x: 420, inside: true, w: 10, h: 10, lift: 46, prompt: () => 'check the time', use: () => say(`it's ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} out in the real world.`),
    draw(GY) { const y = F(GY) - 46; px(this.x - 4, y - 9, 8, 8, [122, 78, 60]); px(this.x - 3, y - 8, 6, 6, [255, 250, 240]); px(this.x, y - 7, 1, 3, [60, 40, 60]); px(this.x, y - 5, 2, 1, [60, 40, 60]); } }),
];
const catItem = { id: 'cat', inside: true, reach: 14, get x() { return cat.x; }, prompt: () => `pet ${CAT_NAME}`,
  use: () => { cat.pet(); audio.sfx.purr(); say(pickLine([`${CAT_NAME} is purring like a little motor ♡`, 'soft, so soft.', `${CAT_NAME} headbutts my hand.`])); },
  box(GY) { return { x: cat.x - 11, y: GY - 18, w: 22, h: 18 }; } };

// ---------------------------------------------------------------- moving between garden and house
const fade = document.createElement('div'); fade.className = 'fade'; document.body.appendChild(fade);
let busy = false;
function goInside() { if (busy) return; busy = true; fade.classList.add('on'); setTimeout(() => { hero.inside = true; hero.x = ROOMS.x0 + 18; hero.tx = null; state.room = 'living'; audio.setOutdoor?.(0); fade.classList.remove('on'); busy = false; if (!sessionStorage.getItem('saw-home')) { sessionStorage.setItem('saw-home', 1); say(`home sweet home ♡ tap anything to use it. tap ${CAT_NAME} to pet her.`); } }, 450); }
function goOutside() { if (busy) return; busy = true; fade.classList.add('on'); setTimeout(() => { hero.inside = false; hero.x = HOUSE.door + 8; hero.tx = null; state.room = null; audio.setOutdoor?.(1); fade.classList.remove('on'); busy = false; }, 450); }

// ---------------------------------------------------------------- input
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Escape') { if (mode === 'os') closeOS(); else if (mode === 'pause') resume(); else if (mode === 'play') pause(); }
  if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'ArrowUp' || e.code === 'KeyW') && mode === 'play' && target) { e.preventDefault(); target.use(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const stickEl = $('stick'), knob = $('stick-knob');
let stick = null;
stickEl.addEventListener('pointerdown', (e) => {
  const r = stickEl.getBoundingClientRect(); stick = { id: e.pointerId, cx: r.left + r.width / 2, dx: 0 };
  stickEl.setPointerCapture(e.pointerId); stickEl.classList.add('active'); moveStick(e); e.stopPropagation();
});
function moveStick(e) {
  if (!stick || e.pointerId !== stick.id) return;
  const max = stickEl.clientWidth * 0.36;
  const dx = clamp(e.clientX - stick.cx, -max, max);
  stick.dx = dx / max; knob.style.transform = `translate(${dx}px, 0)`;
}
stickEl.addEventListener('pointermove', moveStick);
const endStick = () => { stick = null; knob.style.transform = ''; stickEl.classList.remove('active'); };
stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  const s = S(), wx = cam + e.clientX / s.x, wy = e.clientY / s.y;
  const list = zoneItems();
  let hit = null;
  for (const it of list) { const b = it.box(W.GY); if (wx >= b.x - 3 && wx <= b.x + b.w + 3 && wy >= b.y - 3 && wy <= b.y + b.h + 3) { hit = it; break; } }
  if (hit) { hero.tx = hit.x; hero.after = hit; }
  else { hero.tx = wx; hero.after = null; }
  W.emit({ x: wx, y: W.GY - 1, c: [255, 247, 230], dur: 0.5, w: 3, h: 1 });
});

// ---------------------------------------------------------------- what's nearby
const zoneItems = () => [...items.filter((it) => !!it.inside === hero.inside), ...(hero.inside ? [catItem] : [])];
let target = null;
function findTarget() {
  let best = null, bd = Infinity;
  for (const it of zoneItems()) { const d = Math.abs(it.x - hero.x); if (d < (it.reach ?? 12) && d < bd) { bd = d; best = it; } }
  return best;
}

// ---------------------------------------------------------------- meow OS + Ocean
let os, ocean;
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
    close: closeOS, sfx: (n) => audio.sfx[n]?.(), snapshot: () => W.snapshot(),
    setRadio, nextTrack: () => audio.nextTrack(), prevTrack: () => audio.prevTrack(), trackName: () => audio.trackName,
    setTime: (t) => setTime(t), ocean, onTheme: () => {},
  },
});
function setRadio(on) { audio.init(); audio.setRadio(on); set({ radio: on }); note(on ? `record: playing "${audio.trackName}"` : 'record: paused'); }
function setTime(t) { if (!TIMES.includes(t)) return; set({ time: t }); note(`time of day: ${TIME_LABEL[t]} (house only, not sent to the board)`); }
onChange((k) => {
  if (k.includes('time')) W.setTime(state.time);
  if (k.includes('mqtt')) $('chip-mqtt').className = 'chip-dot ' + state.mqtt;
});

// ---------------------------------------------------------------- modes
let mode = 'title';
function openOS(source = 'laptop', app) { if (mode !== 'play') return; mode = 'os'; audio.sfx.open(); $('use-btn').classList.add('hidden'); os.open(source); if (app) os.openApp(app); }
function closeOS() { if (mode !== 'os') return; os.close(); audio.sfx.close(); mode = 'play'; }
let napping = false;
function nap() {
  if (napping) return; napping = true;
  const next = TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length];
  audio.sfx.yawn(); say('*yawn*… just a little nap…', 1500); fade.classList.add('on');
  setTimeout(() => { W.setTime(next, true); set({ time: next }); note(`Pearl napped until ${TIME_LABEL[next]}`); }, 1000);
  setTimeout(() => { fade.classList.remove('on'); napping = false; say({ morning: 'good morning, Zürich ☀', day: 'what a bright day!', golden: 'golden hour over the lake… my favourite.', night: 'it\'s night already? the stars are out ✧' }[next]); }, 2200);
}
function startPlay() {
  audio.init(); audio.setEnabled($('opt-sound').checked);
  $('title').classList.add('gone'); setTimeout(() => $('title').classList.add('hidden'), 1200);
  $('hud').classList.remove('hidden');
  mode = 'play'; connect();
  setTimeout(() => say(`hi, I'm Pearl ♡ drag the circle or tap where you want to go. ${CAT_NAME} is waiting inside!`, 6000), 900);
}
$('play').addEventListener('click', startPlay);
function pause() { mode = 'pause'; $('pause').classList.remove('hidden'); }
function resume() { $('pause').classList.add('hidden'); mode = 'play'; }
$('b-menu').addEventListener('click', () => { if (mode === 'play') pause(); });
$('b-os').addEventListener('click', () => openOS('laptop'));
$('resume').addEventListener('click', resume);
$('opt-sound').addEventListener('change', (e) => audio.setEnabled(e.target.checked));
$('opt-ocean').addEventListener('change', (e) => { ocean.setWake(e.target.checked); if (e.target.checked && !ocean.supported) { toast('voice needs Chrome, Edge or Safari'); e.target.checked = false; } });
$('use-btn').addEventListener('click', () => { if (mode === 'play' && target) target.use(); });

// ---------------------------------------------------------------- loop
let cam = 0, titleT = 0, last = performance.now(), moodKey = 'happy', moodSaidAt = 0, stepT = 0;
const bubbleEl = $('bubble'), catBubbleEl = $('cat-bubble');
function place(el, wx, wy, text) {
  if (!text) { el.classList.add('hidden'); return; }
  const s = S(); el.style.left = ((wx - cam) * s.x) + 'px'; el.style.top = (wy * s.y) + 'px';
  if (el.textContent !== text) el.textContent = text; el.classList.remove('hidden');
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  tick(dt); W.update(dt);

  // walking
  let dir = 0;
  if (mode === 'play' && !busy && !napping) {
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dir = -1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dir = 1;
    if (stick && Math.abs(stick.dx) > 0.15) dir = stick.dx;
    if (dir) { hero.tx = null; hero.after = null; }
    else if (hero.tx != null) {
      const d = hero.tx - hero.x;
      if (Math.abs(d) < 1.5) { hero.tx = null; const a = hero.after; hero.after = null; if (a) a.use(); }
      else dir = Math.sign(d);
    }
  }
  const lo = hero.inside ? ROOMS.x0 + 8 : OUT.x0, hi = hero.inside ? ROOMS.x1 - 8 : OUT.x1;
  hero.speed = Math.abs(dir);
  if (dir) { hero.x = clamp(hero.x + dir * 52 * dt, lo, hi); hero.face = dir > 0 ? 1 : -1; stepT += dt; if (stepT > 0.32) { stepT = 0; audio.sfx.step(hero.inside); } }

  // camera
  let want;
  if (mode === 'title') { titleT += dt * 0.04; want = (Math.sin(titleT) * 0.5 + 0.5) * (WORLD_W - W.W); }
  else if (hero.inside) { const span = HOUSE.x1 - HOUSE.x0 + 16; want = span <= W.W ? (HOUSE.x0 + HOUSE.x1) / 2 - W.W / 2 : hero.x - W.W / 2; want = clamp(want, HOUSE.x0 - 8, Math.max(HOUSE.x0 - 8, HOUSE.x1 + 8 - W.W)); if (span <= W.W) want = (HOUSE.x0 + HOUSE.x1) / 2 - W.W / 2; }
  else want = hero.x - W.W * 0.45;
  if (mode !== 'title') want = clamp(want, 0, WORLD_W - W.W);
  cam += (want - cam) * Math.min(1, dt * (mode === 'title' ? 1 : 4));

  // the cat + house effects
  const hungry = state.hunger < 25;
  cat.update(dt, { heroX: hero.x, inside: hero.inside, hungry, bowlX: 286, night: state.time === 'night' && !state.lamp });
  if (hero.inside) {
    if (state.heating && Math.random() < dt * 8) W.emit({ x: 348 + (Math.random() - 0.5) * 12, y: W.GY - 16, vx: 0, vy: -12, c: [255, 170, 120], dur: 1.2 });
    if (state.cooling && Math.random() < dt * 8) W.emit({ x: 312 + (Math.random() - 0.5) * 18, y: W.GY - 52, vx: 0, vy: 10, c: [190, 230, 255], dur: 1.3 });
    if (state.radio && Math.random() < dt * 1.5) W.emit({ x: 360, y: W.GY - 22, vx: 6, vy: -10, c: [200, 170, 250], dur: 1.6, w: 2, h: 2 });
  }

  // nearby target + use button
  target = mode === 'play' ? findTarget() : null;
  const ub = $('use-btn');
  if (target && mode === 'play') { ub.classList.remove('hidden'); const txt = target.prompt(); if ($('use-text').textContent !== txt) $('use-text').textContent = txt; }
  else ub.classList.add('hidden');

  const glow = lightsGlow();
  W.render({ cam, inside: hero.inside, items, cat, target, lightsGlow: glow,
    lights: [{ x: 298, y: -40, r: 40, c: [255, 200, 120] }, { x: 406, y: -24, r: 26, c: [255, 200, 120] }, ...(state.fairy ? [{ x: 314, y: -56, r: 46, c: [255, 170, 200] }] : [])] });

  // Pearl (gif) on top of the canvas
  const s = S();
  const show = mode !== 'title' && mode !== 'os';
  heroEl.classList.toggle('hidden', !show);
  heroEl.style.transform = `translate3d(${(hero.x - cam) * s.x}px, ${(W.GY + 1) * s.y}px, 0)`;
  heroEl.style.setProperty('--h', (HERO_H * s.y).toFixed(1) + 'px');
  heroEl.style.setProperty('--flip', hero.face);
  heroEl.classList.toggle('walking', hero.speed > 0.1);

  // mood + bubbles
  const m = mood(CAT_NAME);
  if (mode === 'play' && m.key !== moodKey) { moodKey = m.key; if (m.line && now - moodSaidAt > 15000) { moodSaidAt = now; say(m.line); } }
  place(bubbleEl, hero.x, W.GY - HERO_H - 4, mode === 'play' && m.icon && !['happy', 'hungry', 'fed'].includes(m.key) ? m.icon : '');
  place(catBubbleEl, cat.x, W.GY - 22, mode === 'play' && hero.inside ? (cat.mode === 'sleep' ? 'zzz' : hungry && cat.mode === 'beg' ? 'meow?' : '') : '');

  $('chip-time').textContent = TIME_LABEL[state.time];
  $('chip-season').textContent = state.season;
  $('chip-temp').textContent = `${state.roomTemp.toFixed(1)}°${state.heating ? ' · heating' : state.cooling ? ' · cooling' : ''}`;
  if (document.body.dataset.time !== state.time) document.body.dataset.time = state.time;
}
requestAnimationFrame(frame);

window.meow = { state, command, setTime, nap, ocean, hero, cat, world: W, openOS: (app) => openOS('laptop', app) };
