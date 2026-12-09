// meow OS: the desktop on Pearl's laptop (and phone).
// macOS-shaped glass windows + dock + widgets, Windows 98 behaviour (beveled buttons,
// coloured active title bar, start menu with a vertical band), PurrSona's drifting wash.
import { state, onChange, mood, outsideTemp, boardDriving, OUTSIDE, TIME_LABEL } from './state.js';
import { command, getLog, onLog, note, BROKER_WS, BROKER_TCP, BASE } from './link.js';
import { drawPearlPortrait } from './pearl.js';

const A = (folder, p1, p2, sq, name = folder) => ({
  p1: `assets/themes/${folder}/${p1}`, p2: `assets/themes/${folder}/${p2}`, sq: `assets/themes/${folder}/${sq}`,
  top: `assets/themes/${folder}/top.png`, bottom: `assets/themes/${folder}/bottom.png`,
  vinyl: `assets/themes/${folder}/${name}_vinyl.png`, home: `assets/themes/${folder}/${name}_home.png`,
});
const ASSETS = {
  purrsona: A('sage', 'p1.jpg', 'p2.jpg', 'sq.jpg'),
  lavender: A('lavender', 'p1.jpeg', 'p2.jpeg', 'sq.jpeg'),
  rose: A('rose', 'p1.jpg', 'p2.jpg', 'sq.jpg'),
  blush: A('blush', 'p1.jpg', 'p2.jpg', 'sq.jpg'),
  pearl: A('pearl', 'p1.jpg', 'p2.jpg', 'sq.jpeg'),
  sky: A('sky', 'p1.jpg', 'p2.jpeg', 'sq.jpg'),
  sage: A('sage', 'p1.jpg', 'p2.jpg', 'sq.jpg'),
  night: A('void', 'p1.jpg', 'p2.jpg', 'sq.jpg'),
};
export const themeAssets = (id) => ASSETS[id] ?? ASSETS.purrsona;

export const THEMES = {
  purrsona: { name: 'PurrSona', wash: ['#bfe3d6', '#a9d4e8', '#c3e5c0', '#b0d8e0', '#c8e6d2'], blobs: ['#8fd0c4', '#a3cfe6'], accent: ['#5fb7a4', '#86c3e3'] },
  lavender: { name: 'Lavender', wash: ['#c6c8f6', '#b4b6ee', '#dcdeff', '#c9cbfb', '#d3d1fa'], blobs: ['#8b8fd9', '#c6c9ff'], accent: ['#8287d6', '#a7aaf0'] },
  rose: { name: 'Rose', wash: ['#ffc8d2', '#ffb8c0', '#ffe0e5', '#ffcbd4', '#ffd8de'], blobs: ['#f27186', '#ffb3ba'], accent: ['#e5677c', '#f49aa8'] },
  blush: { name: 'Blush', wash: ['#fff0f3', '#ffe2ea', '#fff6f8', '#ffd9e3', '#ffeef2'], blobs: ['#ffb7c6', '#ffd6dd'], accent: ['#ee98ad', '#ffc2cf'] },
  pearl: { name: 'Pearl', wash: ['#ffffff', '#f4f3fd', '#fbf9ff', '#ecebf8', '#f8f3fb'], blobs: ['#dcd8f3', '#f4e3ee'], accent: ['#a9a5cf', '#d2cbe8'] },
  sky: { name: 'Sky', wash: ['#d4f1f9', '#c1e7ff', '#e6f7ff', '#b9e2f7', '#d9f1ff'], blobs: ['#87ceeb', '#a4d9f5'], accent: ['#5fb2da', '#9bd3ef'] },
  sage: { name: 'Sage', wash: ['#e8f0df', '#d4e3c8', '#f0f7eb', '#cfe0c0', '#e1ecd6'], blobs: ['#9caf88', '#b5c7a5'], accent: ['#88a275', '#b2c6a0'] },
  night: { name: 'Night', wash: ['#1a1a3a', '#23214a', '#12122a', '#2a2552', '#1c1a40'], blobs: ['#5b5fae', '#8b5f9e'], accent: ['#7b7fd0', '#b48ad6'], dark: true },
};

const APPS = {
  home: { title: 'Home', icon: '🏠', grad: ['#bfeedd', '#8fd3bd'], w: 600, h: 520 },
  cam: { title: 'House cam', icon: '📷', grad: ['#cfe9fb', '#8fc6ea'], w: 520, h: 430 },
  themes: { title: 'Themes', icon: '🎨', grad: ['#ffd9e4', '#f6a6bf'], w: 520, h: 470 },
  mqtt: { title: 'MQTT log', icon: '📡', grad: ['#e2d8ff', '#b7a4ef'], w: 600, h: 430 },
  esp32: { title: 'ESP32', icon: '🔌', grad: ['#ffecc4', '#f4c978'], w: 640, h: 520 },
  about: { title: 'About', icon: '♡', grad: ['#ffe3ec', '#ffbfd2'], w: 560, h: 520 },
  ocean: { title: 'Ocean', icon: '🌊', grad: ['#d6f1fb', '#8fc3ee'], w: 440, h: 540 },
};
const APP_ORDER = ['home', 'ocean', 'cam', 'themes', 'mqtt', 'esp32', 'about'];

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createOS({ root, api }) {
  let theme = localStorage.getItem('meow-os-theme') || 'purrsona';
  let avatar = localStorage.getItem('meow-os-avatar') || null;
  const pearlPic = drawPearlPortrait(document.createElement('canvas'), '#f3eef6').toDataURL();
  let snapshot = null, snapshotAt = null;
  let isOpen = false;
  const wins = new Map(); // id -> { el, minimized }
  let z = 10;
  let noteText = localStorage.getItem('meow-os-note') ?? 'feed Pearl ♡\nask sir about the viva\nwater the blossom tree';

  root.innerHTML = `
    <div class="os-screen">
      <div class="os-bg"></div><div class="os-blob b1"></div><div class="os-blob b2"></div>
      <div class="menubar">
        <button class="mb-logo" data-act="start" title="start">✿</button>
        <b class="mb-app" id="mb-app">Finder</b>
        <span class="mb-menu">File</span><span class="mb-menu">Edit</span><span class="mb-menu">View</span><span class="mb-menu">Help</span>
        <span class="mb-spacer"></span>
        <span class="mb-item" data-bind="mqttChip"></span>
        <span class="mb-item" data-bind="tempChip"></span>
        <span class="mb-item mb-batt" title="battery">▮▮▮▯</span>
        <span class="mb-item" data-bind="clock"></span>
      </div>
      <img class="decor d-top" alt="" data-bind="decorTop"><img class="decor d-bottom" alt="" data-bind="decorBottom">
      <div class="desktop">
        <div class="widgets">
          <section class="wg wg-clock">
            <div class="wg-time" data-bind="bigTime"></div>
            <div class="wg-date" data-bind="bigDate"></div>
            <div class="cal" data-bind="calendar"></div>
          </section>
          <section class="wg wg-cam" data-act="open" data-app="cam">
            <img alt="house cam" data-bind="camImg">
            <div class="wg-cam-label"><span class="rec"></span> house cam · <span data-bind="camTime"></span></div>
          </section>
          <section class="wg wg-temp">
            <div class="wg-title">inside</div>
            <div class="ring" data-bind="ring"><div class="ring-val" data-bind="roomTemp"></div></div>
            <div class="wg-sub" data-bind="climateLine"></div>
          </section>
          <section class="wg wg-controls">
            <button class="cc" data-act="toggle" data-dev="lamp"><span class="cc-ic">💡</span><span>lamp</span></button>
            <button class="cc" data-act="toggle" data-dev="fairy"><span class="cc-ic">✨</span><span>fairy</span></button>
            <button class="cc" data-act="toggle" data-dev="heat"><span class="cc-ic">🔥</span><span>heat</span></button>
            <button class="cc" data-act="toggle" data-dev="cool"><span class="cc-ic">❄️</span><span>cool</span></button>
          </section>
          <section class="wg wg-weather">
            <div class="wg-title">outside</div>
            <div class="wx"><span class="wx-ic" data-bind="wxIcon"></span><span class="wx-t" data-bind="outTemp"></span></div>
            <div class="wg-sub" data-bind="wxLine"></div>
          </section>
          <section class="wg wg-pearl">
            <img class="avatar" alt="Pearl" data-bind="avatar">
            <div class="pearl-info">
              <div class="pearl-name">Pearl <span data-bind="moodIcon"></span></div>
              <div class="wg-sub" data-bind="moodLine"></div>
              <div class="bar"><div class="bar-fill" data-bind="hunger"></div></div>
              <div class="wg-tiny">fullness</div>
            </div>
          </section>
          <section class="wg wg-music">
            <div class="disc" data-bind="disc">♪</div>
            <div class="music-info">
              <div class="wg-title">now playing</div>
              <div class="music-name" data-bind="track"></div>
              <div class="music-btns">
                <button class="b98 sm" data-act="prev">⏮</button>
                <button class="b98 sm" data-act="play" data-bind="playBtn">▶</button>
                <button class="b98 sm" data-act="next">⏭</button>
              </div>
            </div>
          </section>
          <section class="wg-polaroids" data-act="open" data-app="themes">
            <figure class="pol p1"><img alt="" data-bind="photo1"></figure>
            <figure class="pol p2"><img alt="" data-bind="photo2"></figure>
            <span class="spark s1">✦</span><span class="spark s2">✦</span><span class="spark s3">✦</span>
          </section>
          <section class="wg wg-note">
            <div class="pin"></div>
            <textarea spellcheck="false" aria-label="sticky note" data-bind="note"></textarea>
          </section>
        </div>
        <div class="win-layer"></div>
      </div>
      <div class="startmenu hidden">
        <div class="sm-band"><span>meow<b>OS</b></span></div>
        <div class="sm-body">
          <div class="sm-user"><img alt="" data-bind="avatarSmall"><div><b>Pearl</b><small>developer · Zürich</small></div></div>
          ${APP_ORDER.map((id) => { const a = APPS[id]; return `<button class="sm-item" data-act="open" data-app="${id}"><span class="sm-ic vinyl-ic"><img alt="" data-bind="vinyl"><b>${a.icon}</b></span>${a.title}</button>`; }).join('')}
          <div class="sm-sep"></div>
          <button class="sm-item" data-act="close-os"><span class="sm-ic" style="--g1:#fff;--g2:#e9e4f3">⏻</span>back to the house</button>
        </div>
      </div>
      <div class="dock-wrap">
        <div class="dock">
          <button class="dk" data-act="start" data-label="start"><span class="dk-ic dk-start"><img alt="start" data-bind="homeIcon"></span></button>
          <span class="dk-sep"></span>
          ${APP_ORDER.map((id) => { const a = APPS[id]; return `<button class="dk" data-act="open" data-app="${id}" data-label="${a.title}"><span class="dk-ic dk-vinyl"><img alt="" data-bind="vinyl"><b>${a.icon}</b></span><i class="dk-dot"></i></button>`; }).join('')}
          <span class="dk-sep"></span>
          <button class="dk" data-act="close-os" data-label="back home"><span class="dk-ic" style="--g1:#fff7f0;--g2:#f3dcc8">🏡</span></button>
        </div>
      </div>
    </div>`;

  const screen = $('.os-screen', root);
  const layer = $('.win-layer', root);
  const startMenu = $('.startmenu', root);
  const dock = $('.dock', root);
  $('[data-bind="note"]', root).value = noteText;
  $('[data-bind="note"]', root).addEventListener('input', (e) => { noteText = e.target.value; localStorage.setItem('meow-os-note', noteText); });

  // ---------------------------------------------------------------- theme
  let refresh = null;
  function applyTheme(id) {
    theme = THEMES[id] ? id : 'purrsona';
    const t = THEMES[theme];
    const s = screen.style;
    t.wash.forEach((c, i) => s.setProperty(`--w${i + 1}`, c));
    s.setProperty('--b1', t.blobs[0]); s.setProperty('--b2', t.blobs[1]);
    s.setProperty('--accent', t.accent[0]); s.setProperty('--accent2', t.accent[1]);
    screen.classList.toggle('dark', !!t.dark);
    localStorage.setItem('meow-os-theme', theme);
    root.querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('on', c.dataset.theme === theme));
    api.onTheme?.(themeAssets(theme));
    refresh?.();
  }
  applyTheme(theme);

  // ---------------------------------------------------------------- dock magnify
  dock.addEventListener('mousemove', (e) => {
    for (const b of dock.querySelectorAll('.dk')) {
      const r = b.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      const s = 1 + 0.55 * Math.max(0, 1 - d / 120);
      b.style.setProperty('--s', s.toFixed(3));
    }
  });
  dock.addEventListener('mouseleave', () => dock.querySelectorAll('.dk').forEach((b) => b.style.setProperty('--s', 1)));

  // ---------------------------------------------------------------- events
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !root.contains(el)) { if (!e.target.closest('.startmenu')) startMenu.classList.add('hidden'); return; }
    const act = el.dataset.act;
    if (act !== 'start') startMenu.classList.add('hidden');
    switch (act) {
      case 'start': startMenu.classList.toggle('hidden'); api.sfx('ui'); break;
      case 'open': openApp(el.dataset.app); break;
      case 'close-os': api.close(); break;
      case 'toggle': {
        const d = el.dataset.dev;
        if (d === 'lamp') command('lamp', !state.lamp);
        if (d === 'fairy') command('fairy', !state.fairy);
        if (d === 'heat') command('mode', state.mode === 'heat' ? 'off' : 'heat');
        if (d === 'cool') command('mode', state.mode === 'cool' ? 'off' : 'cool');
        api.sfx('click');
        break;
      }
      case 'play': api.setRadio(!state.radio); break;
      case 'next': api.nextTrack(); refresh(); break;
      case 'prev': api.prevTrack(); refresh(); break;
      case 'feed': command('feed', 1); api.sfx('feed'); break;
      case 'win-close': closeWin(el.closest('.win').dataset.id); break;
      case 'win-min': minimize(el.closest('.win').dataset.id); break;
      case 'win-max': el.closest('.win').classList.toggle('max'); break;
      case 'theme': applyTheme(el.dataset.theme); api.sfx('ui'); break;
      case 'snap': takeSnap(el.dataset.pose); break;
      case 'copy': copyFile(el.dataset.file, el); break;
      case 'tab': showTab(el); break;
      case 'log-clear': { const l = $('.log-list', root); if (l) l.innerHTML = ''; break; }
      case 'avatar-reset': avatar = null; localStorage.removeItem('meow-os-avatar'); refresh(); break;
      case 'target': command('target', state.target + Number(el.dataset.d)); break;
      case 'oc-talk': api.ocean?.talk(); break;
      default: break;
    }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    const cmd = el.dataset.cmd;
    if (cmd === 'lamp' || cmd === 'fairy') command(cmd, el.checked);
    else if (cmd === 'mode' || cmd === 'season') command(cmd, el.value);
    else if (cmd === 'target') command('target', parseFloat(el.value));
    else if (cmd === 'time') api.setTime(el.value);
    else if (cmd === 'useBoard') { state.useBoardSensor = el.checked; note(`room temperature source: ${el.checked ? 'ESP32 DHT22 when online' : 'simulation'}`); }
    else if (cmd === 'avatar') loadAvatar(el.files?.[0]);
    else if (cmd === 'ocWake') { api.ocean?.setWake(el.checked); const o = document.getElementById('opt-ocean'); if (o) o.checked = el.checked; }
    api.sfx('ui');
  });
  root.addEventListener('submit', (e) => {
    if (e.target.dataset.form !== 'ocean') return;
    e.preventDefault();
    const inp = e.target.querySelector('.oc-in');
    const txt = inp.value; inp.value = '';
    api.ocean?.handle(txt);
  });
  const chatLog = [{ from: 'ocean', text: 'hi, I\'m Ocean ♡ ask me to change anything in the house.' }];
  function renderChat() {
    setAll('ocChat', (el) => { el.innerHTML = chatLog.map((m) => `<div class="msg ${m.from}">${esc(m.text)}</div>`).join(''); el.scrollTop = el.scrollHeight; });
  }
  root.addEventListener('input', (e) => {
    if (e.target.dataset.cmd === 'target') { const v = $('[data-bind="targetVal"]', root); if (v) v.textContent = Number(e.target.value).toFixed(1) + '°'; }
  });

  function loadAvatar(file) {
    if (!file) return;
    if (file.size > 3.5e6) { alert('that image is a bit big, try one under 3 MB'); return; }
    const r = new FileReader();
    r.onload = () => {
      avatar = r.result;
      try { localStorage.setItem('meow-os-avatar', avatar); } catch { /* too big to keep; still used this session */ }
      refresh();
    };
    r.readAsDataURL(file);
  }

  // ---------------------------------------------------------------- windows
  function openApp(id) {
    if (!APPS[id]) return;
    api.sfx('ui');
    if (wins.has(id)) { const w = wins.get(id); w.el.classList.remove('min'); focus(id); return; }
    const a = APPS[id];
    const el = document.createElement('div');
    el.className = 'win opening';
    el.dataset.id = id;
    const n = wins.size;
    const sw = screen.clientWidth, sh = screen.clientHeight;
    const w = Math.min(a.w, sw - 40), h = Math.min(a.h, sh - 150);
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.left = Math.max(12, Math.min(sw - w - 12, sw / 2 - w / 2 + (n - 1) * 34)) + 'px';
    el.style.top = Math.max(40, Math.min(sh - h - 100, 70 + n * 28)) + 'px';
    el.innerHTML = `
      <div class="win-title">
        <span class="win-ic" style="--g1:${a.grad[0]};--g2:${a.grad[1]}">${a.icon}</span>
        <span class="win-name">${a.title}</span>
        <span class="win-btns">
          <button class="b98 wb" data-act="win-min" aria-label="minimize"><i class="g-min"></i></button>
          <button class="b98 wb" data-act="win-max" aria-label="maximize"><i class="g-max"></i></button>
          <button class="b98 wb" data-act="win-close" aria-label="close"><i class="g-x">×</i></button>
        </span>
      </div>
      <div class="win-body">${renderApp(id)}</div>
      <div class="win-status">${statusFor(id)}</div>`;
    layer.appendChild(el);
    wins.set(id, { el });
    setTimeout(() => el.classList.remove('opening'), 260);
    el.addEventListener('pointerdown', () => focus(id));
    dragify(el);
    focus(id);
    afterOpen(id, el);
    refresh();
  }
  function focus(id) {
    for (const [k, w] of wins) w.el.classList.toggle('active', k === id);
    const w = wins.get(id); if (!w) return;
    w.el.style.zIndex = ++z;
    $('#mb-app', root).textContent = APPS[id].title;
  }
  function closeWin(id) {
    const w = wins.get(id); if (!w) return;
    w.el.classList.add('closing');
    setTimeout(() => w.el.remove(), 180);
    wins.delete(id);
    const last = [...wins.keys()].pop();
    if (last) focus(last); else $('#mb-app', root).textContent = 'Finder';
    refresh();
  }
  function minimize(id) { const w = wins.get(id); if (w) { w.el.classList.add('min'); w.el.classList.remove('active'); } }
  function dragify(el) {
    const bar = $('.win-title', el);
    let d = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || el.classList.contains('max') || screen.clientWidth < 700) return;
      d = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e) => {
      if (!d) return;
      el.style.left = Math.max(-el.offsetWidth + 80, Math.min(screen.clientWidth - 80, d.l + e.clientX - d.x)) + 'px';
      el.style.top = Math.max(28, Math.min(screen.clientHeight - 60, d.t + e.clientY - d.y)) + 'px';
    });
    bar.addEventListener('pointerup', () => { d = null; });
    bar.addEventListener('dblclick', () => el.classList.toggle('max'));
  }

  function statusFor(id) {
    if (id === 'home') return `<span class="st" data-bind="stLink"></span><span class="st" data-bind="stSource"></span>`;
    if (id === 'mqtt') return `<span class="st">${esc(BROKER_WS)}</span><span class="st" data-bind="stCount"></span>`;
    if (id === 'esp32') return `<span class="st">Wokwi · ESP32 DevKitC v4</span><span class="st">${esc(BROKER_TCP)}</span>`;
    if (id === 'cam') return `<span class="st" data-bind="camTime2"></span><span class="st">rendered from the live 3D house</span>`;
    return `<span class="st">meow OS 1.0</span><span class="st">♡</span>`;
  }

  // ---------------------------------------------------------------- apps
  function renderApp(id) {
    switch (id) {
      case 'home': return `
        <div class="ahome">
          <div class="ah-head"><b>meow home</b><span data-bind="ahSummary"></span></div>
          <div class="ah-tiles">
            <button class="ah-tile" data-act="toggle" data-dev="lamp"><span class="ah-ic">💡</span><b>Lamps</b><small data-bind="ahLamp"></small></button>
            <button class="ah-tile" data-act="toggle" data-dev="fairy"><span class="ah-ic">✨</span><b>Fairy lights</b><small data-bind="ahFairy"></small></button>
            <button class="ah-tile" data-act="toggle" data-dev="heat"><span class="ah-ic">🔥</span><b>Heater</b><small data-bind="ahHeat"></small></button>
            <button class="ah-tile" data-act="toggle" data-dev="cool"><span class="ah-ic">❄️</span><b>AC</b><small data-bind="ahCool"></small></button>
            <button class="ah-tile" data-act="feed"><span class="ah-ic">🐱</span><b>Feeder</b><small data-bind="ahFeed"></small></button>
            <button class="ah-tile" data-act="play"><span class="ah-ic">💿</span><b>Record</b><small data-bind="ahMusic"></small></button>
          </div>
        </div>
        <div class="cols">
          <div>
            <fieldset class="grp"><legend>Lights</legend>
              <label class="c98"><input type="checkbox" data-cmd="lamp"><span>Lamps</span><small>GPIO 25 · yellow LED</small></label>
              <label class="c98"><input type="checkbox" data-cmd="fairy"><span>Fairy lights</span><small>GPIO 26 · pink LED</small></label>
            </fieldset>
            <fieldset class="grp"><legend>Climate</legend>
              <div class="big-read"><span data-bind="roomTemp"></span><small data-bind="tempSource"></small></div>
              <div class="radios">${['off', 'heat', 'cool', 'auto'].map((m) => `<label class="r98"><input type="radio" name="mode" value="${m}" data-cmd="mode"><span>${m}</span></label>`).join('')}</div>
              <div class="slider-row"><span>target</span>
                <button class="b98 sm" data-act="target" data-d="-0.5">−</button>
                <input type="range" class="s98" min="16" max="30" step="0.5" data-cmd="target">
                <button class="b98 sm" data-act="target" data-d="0.5">+</button>
                <b data-bind="targetVal"></b></div>
              <div class="relays"><span class="led heat" data-bind="ledHeat"></span>heater relay <small>GPIO 27</small>
                <span class="led cool" data-bind="ledCool"></span>AC relay <small>GPIO 14</small></div>
              <label class="c98"><input type="checkbox" data-cmd="useBoard"><span>Use the ESP32's DHT22 when it's online</span></label>
            </fieldset>
          </div>
          <div>
            <fieldset class="grp"><legend>Season</legend>
              <div class="radios col2">${Object.keys(OUTSIDE).map((s) => `<label class="r98"><input type="radio" name="season" value="${s}" data-cmd="season"><span>${s} <small>${OUTSIDE[s]}°</small></span></label>`).join('')}</div>
            </fieldset>
            <fieldset class="grp"><legend>Time of day</legend>
              <div class="radios col2">${Object.keys(TIME_LABEL).map((t) => `<label class="r98"><input type="radio" name="time" value="${t}" data-cmd="time"><span>${TIME_LABEL[t]}</span></label>`).join('')}</div>
            </fieldset>
            <fieldset class="grp"><legend>Cat feeder</legend>
              <div class="feed-row"><button class="b98" data-act="feed">🌻 drop food</button><small>servo · GPIO 13</small></div>
              <div class="bar sunken"><div class="bar-fill" data-bind="hunger"></div></div>
              <small data-bind="lastFed"></small>
            </fieldset>
            <fieldset class="grp"><legend>ESP32 live</legend>
              <div class="kv"><span>board</span><b data-bind="boardOnline"></b></div>
              <div class="kv"><span>DHT22</span><b data-bind="boardTemp"></b></div>
              <div class="kv"><span>humidity</span><b data-bind="boardHum"></b></div>
              <div class="kv"><span>last seen</span><b data-bind="boardSeen"></b></div>
            </fieldset>
          </div>
        </div>`;
      case 'cam': return `
        <div class="cam-view sunken"><img alt="house cam" data-bind="camBig"><span class="cam-rec"><span class="rec"></span> REC</span></div>
        <div class="cam-btns">
          <button class="b98" data-act="snap" data-pose="living">living room</button>
          <button class="b98" data-act="snap" data-pose="bedroom">bedroom</button>
          <button class="b98" data-act="snap" data-pose="garden">garden</button>
          <button class="b98" data-act="snap" data-pose="pearl">find Pearl</button>
        </div>`;
      case 'themes': return `
        <fieldset class="grp"><legend>Theme</legend>
          <div class="theme-grid">${Object.entries(THEMES).map(([id, t]) => `
            <button class="theme-card${id === theme ? ' on' : ''}" data-act="theme" data-theme="${id}">
              <span class="tc-prev" style="background:linear-gradient(135deg,${t.wash[0]},${t.wash[1]},${t.wash[2]})"><i style="background:linear-gradient(90deg,${t.accent[0]},${t.accent[1]})"></i><img src="${themeAssets(id).sq}" alt=""><img class="tc-vinyl" src="${themeAssets(id).vinyl}" alt=""></span>
              <span>${t.name}</span></button>`).join('')}
          </div>
        </fieldset>
        <fieldset class="grp"><legend>Profile picture</legend>
          <div class="avatar-row"><img class="avatar lg" alt="" data-bind="avatarBig">
            <div><label class="b98 file">choose image…<input type="file" accept="image/*" data-cmd="avatar"></label>
            <button class="b98" data-act="avatar-reset">use the theme's</button>
            <p class="hint">Each theme brings its own picture. Choose your own (GIFs keep animating) to use it in every theme. It stays in this browser only.</p></div>
          </div>
        </fieldset>`;
      case 'mqtt': return `
        <div class="toolbar"><span class="chip98" data-bind="mqttStatus"></span>
          <label class="c98 inline"><input type="checkbox" class="hide-readings" checked><span>hide sensor readings</span></label>
          <button class="b98 sm" data-act="log-clear">clear</button></div>
        <div class="log-list sunken"></div>`;
      case 'esp32': return `
        <div class="tabs">
          <button class="tab on" data-act="tab" data-tab="sketch">sketch.ino</button>
          <button class="tab" data-act="tab" data-tab="diagram">diagram.json</button>
          <button class="tab" data-act="tab" data-tab="libs">libraries.txt</button>
          <button class="tab" data-act="tab" data-tab="pins">wiring</button>
        </div>
        <div class="tab-panel sunken">
          ${['sketch', 'diagram', 'libs'].map((t, i) => `<div class="tp${i ? '' : ' on'}" data-tp="${t}">
            <div class="code-bar"><span>${{ sketch: 'sketch.ino', diagram: 'diagram.json', libs: 'libraries.txt' }[t]}</span><button class="b98 sm" data-act="copy" data-file="${t}">Copy</button></div>
            <pre class="code" data-code="${t}">loading…</pre></div>`).join('')}
          <div class="tp" data-tp="pins">
            <table class="t98"><tr><th>part</th><th>pin</th><th>job</th></tr>
              <tr><td>🟡 yellow LED</td><td>GPIO 25</td><td>lamp</td></tr>
              <tr><td>🩷 pink LED</td><td>GPIO 26</td><td>fairy lights</td></tr>
              <tr><td>🔴 red LED</td><td>GPIO 27</td><td>heater relay</td></tr>
              <tr><td>🔵 blue LED</td><td>GPIO 14</td><td>AC relay</td></tr>
              <tr><td>⚙️ servo</td><td>GPIO 13</td><td>food feeder</td></tr>
              <tr><td>🌡️ DHT22</td><td>GPIO 15</td><td>temperature + humidity</td></tr></table>
            <ol class="steps"><li>Open <b>wokwi.com</b> → new <b>ESP32</b> project.</li>
              <li>Paste <b>sketch.ino</b>, <b>diagram.json</b> and <b>libraries.txt</b> (Copy buttons above).</li>
              <li>Press ▶. The board joins <b>Wokwi-GUEST</b> Wi-Fi and the HiveMQ broker.</li>
              <li>Flip a switch in the house: the LED lights in Wokwi. Drag the DHT22's temperature: the house reacts.</li></ol>
          </div>
        </div>`;
      case 'about': return `
        <div class="about">
          <div class="about-head"><img class="avatar" alt="" data-bind="avatarSmall2"><div><h2>meow home</h2><p>a cozy smart house, ruled by a hamster · IoT semester project · the first piece of luvr.io</p></div></div>
          <div class="arch">
            <div class="node">🎮<b>browser game</b><small>three.js house + meow OS<br>mqtt.js over WebSocket</small></div>
            <div class="wire">⇄<small>wss :8884</small></div>
            <div class="node">☁️<b>HiveMQ</b><small>public MQTT broker</small></div>
            <div class="wire">⇄<small>tcp :1883</small></div>
            <div class="node">🔌<b>ESP32</b><small>Wokwi · LEDs, servo,<br>DHT22</small></div>
          </div>
          <fieldset class="grp"><legend>Topics</legend>
            <div class="kv"><span>commands</span><code>${BASE}/cmd/&lt;lamp|fairy|mode|target|season|feed&gt;</code></div>
            <div class="kv"><span>state</span><code>${BASE}/state/&lt;device&gt;</code></div>
            <div class="kv"><span>sensor</span><code>${BASE}/state/temp, /humidity · every 5 s</code></div>
          </fieldset>
          <fieldset class="grp"><legend>How the climate works</legend>
            <p>The room drifts toward the outside temperature (spring 19°, summer 35°, autumn 13°, winter 3°). <b>Heat</b> runs while the room is below the target, <b>cool</b> while it's above, and <b>auto</b> picks one with a 0.5° dead-band so the relays don't flicker. The ESP32 runs the same rule on its own DHT22 reading and reports its relays back; when it's online the house follows the board.</p>
          </fieldset>
          <fieldset class="grp"><legend>Demo mode</legend>
            <p>If the broker can't be reached, everything still works locally and the MQTT log says what the ESP32 would have done.</p>
          </fieldset>
          <fieldset class="grp"><legend>Next</legend>
            <p>Camera app (CV course: pet detection with COCO-SSD), Ocean the voice assistant and the meow translator (DL course), more rooms, and hosting at home.luvr.io.</p>
          </fieldset>
        </div>`;
      case 'ocean': return `
        <div class="ocean">
          <div class="orb" data-bind="orb"><i></i><i></i><i></i></div>
          <div class="oc-status" data-bind="ocStatus">say "hey Ocean", or type below</div>
          <div class="oc-chat sunken" data-bind="ocChat"></div>
          <form class="oc-form" data-form="ocean">
            <input class="oc-in" placeholder="turn on the lights…" aria-label="message Ocean">
            <button class="b98" type="submit">send</button>
            <button class="b98 mic" type="button" data-act="oc-talk" title="talk">🎙</button>
          </form>
          <label class="c98"><input type="checkbox" data-cmd="ocWake"><span>always listen for "hey Ocean"</span></label>
          <p class="hint">Try: "lights off", "make it warmer", "set it to 23", "feed the cat", "play music", "make it winter", "what's the temperature?". Ocean runs on simple rules for now; a trained model can replace them later (<code>meow.ocean.setBrain</code>).</p>
        </div>`;
      default: return '';
    }
  }

  const fileCache = {};
  const FILES = { sketch: 'esp32/sketch.ino', diagram: 'esp32/diagram.json', libs: 'esp32/libraries.txt' };
  async function loadFile(k) {
    if (fileCache[k]) return fileCache[k];
    try { const r = await fetch(FILES[k]); if (!r.ok) throw new Error(r.status); fileCache[k] = await r.text(); }
    catch { fileCache[k] = `// couldn't load ${FILES[k]} (open the game from a web server or GitHub Pages)`; }
    return fileCache[k];
  }
  async function copyFile(k, btn) {
    const txt = await loadFile(k);
    try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copied ✓'; }
    catch {
      const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); btn.textContent = 'Copied ✓'; } catch { btn.textContent = 'select + copy'; }
      ta.remove();
    }
    setTimeout(() => (btn.textContent = 'Copy'), 1600);
  }
  function showTab(btn) {
    const win = btn.closest('.win');
    win.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === btn));
    win.querySelectorAll('.tp').forEach((p) => p.classList.toggle('on', p.dataset.tp === btn.dataset.tab));
  }

  function afterOpen(id, el) {
    if (id === 'esp32') for (const k of Object.keys(FILES)) loadFile(k).then((t) => { const pre = el.querySelector(`[data-code="${k}"]`); if (pre) pre.textContent = t; });
    if (id === 'mqtt') {
      const list = $('.log-list', el);
      const hide = $('.hide-readings', el);
      const render = () => { list.innerHTML = ''; for (const e of getLog()) appendLog(list, e, hide.checked); list.scrollTop = list.scrollHeight; };
      hide.addEventListener('change', render);
      render();
    }
    if (id === 'cam' && !snapshot) takeSnap('living');
    if (id === 'ocean') { renderChat(); const w = el.querySelector('[data-cmd="ocWake"]'); if (w) w.checked = !!api.ocean?.wakeOn; }
  }
  function appendLog(list, e, hideReadings) {
    if (hideReadings && /state\/(temp|humidity)$/.test(e.topic)) return;
    const row = document.createElement('div');
    row.className = 'log-row ' + e.dir;
    const time = e.t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const arrow = e.dir === 'out' ? '→' : e.dir === 'in' ? '←' : '•';
    row.innerHTML = `<span class="lt">${time}</span><span class="la">${arrow}</span><span class="ltopic">${esc(e.topic)}</span><span class="lp">${esc(e.payload)}</span>${e.note ? `<span class="ln">${esc(e.note)}</span>` : ''}`;
    list.appendChild(row);
    while (list.children.length > 300) list.firstChild.remove();
  }
  onLog((e) => {
    const w = wins.get('mqtt'); if (!w) return;
    const list = $('.log-list', w.el);
    const stick = list.scrollTop + list.clientHeight > list.scrollHeight - 30;
    appendLog(list, e, $('.hide-readings', w.el).checked);
    if (stick) list.scrollTop = list.scrollHeight;
    refreshSoon();
  });

  function takeSnap(pose = 'living') {
    snapshot = api.snapshot(pose);
    snapshotAt = new Date();
    refresh();
  }

  // ---------------------------------------------------------------- live values
  function setAll(bind, fn) { root.querySelectorAll(`[data-bind="${bind}"]`).forEach(fn); }
  function text(bind, v) { setAll(bind, (el) => { if (el.textContent !== v) el.textContent = v; }); }
  refresh = function refresh() {
    const now = new Date();
    text('clock', now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' + now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    text('bigTime', now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''));
    text('bigDate', now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }));
    setAll('calendar', (el) => { const k = now.toDateString(); if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = calendar(now); } });
    const live = state.mqtt === 'live';
    setAll('mqttChip', (el) => { el.innerHTML = `<i class="dot ${state.mqtt}"></i>${live ? 'MQTT' : state.mqtt === 'demo' ? 'demo' : '…'}`; });
    text('tempChip', `🌡 ${state.roomTemp.toFixed(1)}°`);
    text('roomTemp', state.roomTemp.toFixed(1) + '°');
    const climate = state.heating ? `heating → ${state.target.toFixed(1)}°` : state.cooling ? `cooling → ${state.target.toFixed(1)}°` : state.mode === 'off' ? 'climate off' : `${state.mode} · holding ${state.target.toFixed(1)}°`;
    text('climateLine', climate);
    setAll('ring', (el) => {
      const p = Math.max(0, Math.min(1, (state.roomTemp - 0) / 40));
      el.style.setProperty('--p', p.toFixed(3));
      el.classList.toggle('hot', state.heating); el.classList.toggle('cold', state.cooling);
    });
    text('tempSource', boardDriving() ? 'ESP32 DHT22' : 'simulated');
    // controls
    root.querySelectorAll('.cc').forEach((b) => {
      const d = b.dataset.dev;
      const on = d === 'lamp' ? state.lamp : d === 'fairy' ? state.fairy : d === 'heat' ? state.mode === 'heat' : state.mode === 'cool';
      b.classList.toggle('on', on);
      b.classList.toggle('running', (d === 'heat' && state.heating) || (d === 'cool' && state.cooling));
    });
    root.querySelectorAll('input[data-cmd="lamp"]').forEach((i) => (i.checked = state.lamp));
    root.querySelectorAll('input[data-cmd="fairy"]').forEach((i) => (i.checked = state.fairy));
    root.querySelectorAll('input[data-cmd="useBoard"]').forEach((i) => (i.checked = state.useBoardSensor));
    root.querySelectorAll('input[data-cmd="mode"]').forEach((i) => (i.checked = i.value === state.mode));
    root.querySelectorAll('input[data-cmd="season"]').forEach((i) => (i.checked = i.value === state.season));
    root.querySelectorAll('input[data-cmd="time"]').forEach((i) => (i.checked = i.value === state.time));
    root.querySelectorAll('input[data-cmd="target"]').forEach((i) => { if (document.activeElement !== i) i.value = state.target; });
    text('targetVal', state.target.toFixed(1) + '°');
    root.querySelectorAll('.ah-tile').forEach((b) => {
      const d = b.dataset.dev, act = b.dataset.act;
      const on = act === 'feed' ? state.hunger > 40 : act === 'play' ? state.radio : d === 'lamp' ? state.lamp : d === 'fairy' ? state.fairy : d === 'heat' ? state.mode === 'heat' || state.heating : state.mode === 'cool' || state.cooling;
      b.classList.toggle('on', on);
    });
    text('ahLamp', state.lamp ? 'On' : 'Off'); text('ahFairy', state.fairy ? 'On' : 'Off');
    text('ahHeat', state.heating ? `Heating → ${state.target.toFixed(1)}°` : state.mode === 'heat' ? 'Idle' : 'Off');
    text('ahCool', state.cooling ? `Cooling → ${state.target.toFixed(1)}°` : state.mode === 'cool' ? 'Idle' : 'Off');
    text('ahFeed', state.hunger < 25 ? 'Hungry!' : `${Math.round(state.hunger)}% full`);
    text('ahMusic', state.radio ? 'Playing' : 'Paused');
    text('ahSummary', `${state.roomTemp.toFixed(1)}° inside · ${outsideTemp().toFixed(0)}° outside`);
    setAll('ledHeat', (el) => el.classList.toggle('on', state.heating));
    setAll('ledCool', (el) => el.classList.toggle('on', state.cooling));
    // weather
    const wx = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' }[state.season];
    text('wxIcon', state.time === 'night' ? '🌙' : wx);
    text('outTemp', outsideTemp().toFixed(0) + '°');
    text('wxLine', `${state.season} · ${TIME_LABEL[state.time]}`);
    // pearl
    const m = mood();
    text('moodIcon', m.icon);
    text('moodLine', m.label);
    setAll('hunger', (el) => { el.style.width = state.hunger.toFixed(0) + '%'; el.classList.toggle('low', state.hunger < 25); });
    text('lastFed', state.lastFed ? `last fed ${ago(state.lastFed)}` : 'not fed yet today');
    const ta = themeAssets(theme);
    const pic = avatar || ta.sq || pearlPic;
    for (const [b, src] of [['photo1', ta.p1], ['photo2', ta.p2], ['decorTop', ta.top], ['decorBottom', ta.bottom], ['vinyl', ta.vinyl], ['homeIcon', ta.home]])
      setAll(b, (el) => { if (!el.src.endsWith(src)) el.src = src; });
    for (const b of ['avatar', 'avatarSmall', 'avatarBig', 'avatarSmall2']) setAll(b, (el) => { if (el.src !== pic) el.src = pic; });
    // music
    text('track', api.trackName());
    text('playBtn', state.radio ? '⏸' : '▶');
    setAll('disc', (el) => el.classList.toggle('spin', state.radio));
    // cam
    if (snapshot) for (const b of ['camImg', 'camBig']) setAll(b, (el) => { if (el.src !== snapshot) el.src = snapshot; });
    const camT = snapshotAt ? snapshotAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
    text('camTime', camT); text('camTime2', 'snapshot ' + camT);
    // board
    const b = state.board;
    text('boardOnline', b.online ? 'online ●' : live ? 'waiting for the board…' : 'offline (demo)');
    text('boardTemp', b.temp != null ? b.temp.toFixed(1) + ' °C' : '—');
    text('boardHum', b.humidity != null ? b.humidity.toFixed(0) + ' %' : '—');
    text('boardSeen', b.lastSeen ? ago(b.lastSeen) : 'never');
    text('stLink', live ? 'MQTT live · broker.hivemq.com' : state.mqtt === 'demo' ? 'demo mode · no broker' : 'connecting…');
    text('stSource', 'room: ' + (boardDriving() ? 'ESP32 sensor' : 'simulation'));
    text('mqttStatus', live ? '● live' : state.mqtt === 'demo' ? '● demo mode' : '● connecting');
    setAll('mqttStatus', (el) => (el.dataset.s = state.mqtt));
    text('stCount', `${getLog().length} messages`);
    // dock dots
    dock.querySelectorAll('.dk[data-app]').forEach((d) => d.classList.toggle('open', wins.has(d.dataset.app)));
  }
  let pending = false;
  function refreshSoon() { if (pending || !isOpen) return; pending = true; requestAnimationFrame(() => { pending = false; refresh(); }); }
  onChange(() => refreshSoon());
  setInterval(() => { if (isOpen) refresh(); }, 1000);

  function calendar(d) {
    const y = d.getFullYear(), m = d.getMonth();
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    let h = `<div class="cal-m">${d.toLocaleDateString([], { month: 'long' })}</div><div class="cal-g">` + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<b>${x}</b>`).join('');
    for (let i = 0; i < first; i++) h += '<span></span>';
    for (let i = 1; i <= days; i++) h += `<span class="${i === d.getDate() ? 'today' : ''}">${i}</span>`;
    return h + '</div>';
  }
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 5 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };

  // ---------------------------------------------------------------- open / close
  function open(source = 'laptop') {
    isOpen = true;
    root.classList.remove('hidden');
    root.classList.toggle('phone', source === 'phone');
    root.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => root.classList.add('shown'));
    takeSnap('living');
    refresh();
  }
  function close() {
    isOpen = false;
    root.classList.remove('shown');
    startMenu.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!isOpen) root.classList.add('hidden'); }, 320);
  }

  /** draws a tiny version of this desktop onto the 3D laptop screen */
  function paintLaptop(c) {
    const t = THEMES[theme];
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, c.width, c.height);
    t.wash.forEach((col, i) => g.addColorStop(i / (t.wash.length - 1), col));
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    x.globalAlpha = 0.5; x.fillStyle = t.blobs[0]; x.beginPath(); x.arc(20, 10, 60, 0, 7); x.fill();
    x.fillStyle = t.blobs[1]; x.beginPath(); x.arc(c.width - 10, c.height, 70, 0, 7); x.fill(); x.globalAlpha = 1;
    x.fillStyle = t.dark ? 'rgba(20,20,40,.5)' : 'rgba(255,255,255,.55)'; x.fillRect(0, 0, c.width, 10);
    const card = (cx, cy, w, h) => { x.fillStyle = t.dark ? 'rgba(40,40,70,.55)' : 'rgba(255,255,255,.5)'; roundRect(x, cx, cy, w, h, 8); x.fill(); };
    card(10, 18, 92, 60); card(10, 84, 92, 52); card(110, 18, 60, 60); card(176, 18, 60, 60);
    const ph = photoImg(themeAssets(theme).p1);
    if (ph.complete && ph.naturalWidth) { x.save(); x.translate(206, 112); x.rotate(-0.12); x.fillStyle = '#fff'; x.fillRect(-26, -30, 52, 60); x.drawImage(ph, -22, -26, 44, 44); x.restore(); }
    x.fillStyle = t.dark ? '#eee' : '#3e3a48'; x.font = 'bold 26px Nunito, sans-serif';
    x.fillText(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''), 18, 56);
    x.font = 'bold 18px Nunito, sans-serif'; x.fillText(state.roomTemp.toFixed(0) + '°', 124, 56);
    x.fillStyle = t.accent[0]; roundRect(x, 116, 92, 120, 46, 8); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 11px Nunito, sans-serif'; x.fillText('meow OS', 128, 108);
    card(50, c.height - 20, 148, 16);
    for (let i = 0; i < 7; i++) { x.fillStyle = Object.values(APPS)[i % 6].grad[1]; roundRect(x, 58 + i * 19, c.height - 18, 13, 12, 3); x.fill(); }
  }
  const imgCache = {};
  function photoImg(src) { if (!imgCache[src]) { imgCache[src] = new Image(); imgCache[src].onload = () => api.onTheme?.(themeAssets(theme)); imgCache[src].src = src; } return imgCache[src]; }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  function oceanMessage(m) { chatLog.push(m); if (chatLog.length > 60) chatLog.shift(); renderChat(); setAll('orb', (el) => { el.classList.remove('talk'); void el.offsetWidth; el.classList.add('talk'); }); }
  function oceanState(st) { text('ocStatus', st.status); setAll('orb', (el) => el.classList.toggle('listening', st.listening)); }

  return { open, close, get isOpen() { return isOpen; }, paintLaptop, openApp, oceanMessage, oceanState };
}
