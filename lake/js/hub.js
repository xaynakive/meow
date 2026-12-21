// Ocean OS: the house's operating system. Live cams, every device, automations, Ocean's chat,
// the activity feed and the raw ESP32 / MQTT log, in one glass window.
import { state, onChange, TIMES, TIME_LABEL, outsideTemp } from './state.js';
import { getLog, onLog } from './link.js';
import { createSenses } from './senses.js';

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  bulb: P('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  spark: P('<path d="M12 3l1.6 4.9 4.9 1.6-4.9 1.6L12 16l-1.6-4.9L5.5 9.5l4.9-1.6z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'),
  lantern: P('<path d="M9 5h6l1 3v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8z"/><path d="M12 2v3M10 12h4"/>'),
  lock: P('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  unlock: P('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>'),
  door: P('<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><circle cx="14.5" cy="12" r=".8" fill="currentColor"/>'),
  temp: P('<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>'),
  vac: P('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="M8 5.5h8"/>'),
  dish: P('<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 8h16M8 5.5h.01M11 5.5h5"/><circle cx="12" cy="14.5" r="3.5"/>'),
  bowl: P('<path d="M3 12h18a8 8 0 0 1-8 7h-2a8 8 0 0 1-8-7z"/><path d="M8 9c0-1.5 1-2.5 2-2.5M12 8c0-2 1-3 2-3"/>'),
  drop: P('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'),
  note: P('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
  bell: P('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  mail: P('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>'),
  box: P('<path d="M3 7.5l9-4.5 9 4.5v9l-9 4.5-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>'),
  walk: P('<circle cx="13" cy="4" r="2"/><path d="M9 21l2.5-7.5L14 16v5M8.5 11l2-3.5 3.5 1 2.5 3"/>'),
  bolt: P('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  cam: P('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  send: P('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  x: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  play: P('<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>'),
  chip: P('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hhmm = (d = new Date()) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const CLOCK = { morning: '07:30', day: '13:10', golden: '18:40', night: '22:15' };

export function createHub({ root, smart, ocean, command, setRadio, setTime, trackName, sfx, onClose, onOpen }) {
  root.innerHTML = `
  <div class="hub-win" role="dialog" aria-label="Ocean OS">
    <header class="hub-top glass">
      <div class="hub-brand"><span class="hub-orb"><i></i></span><b>Ocean</b><em>OS</em></div>
      <div class="hub-meta"><span class="hub-clock"></span><span class="hub-sep"></span><span class="hub-weather"></span><span class="hub-sep"></span><span class="hub-power"></span><span class="hub-sep"></span><span class="hub-link"><i></i><b></b></span></div>
      <button class="hub-x" aria-label="close">${ICON.x}</button>
    </header>
    <section class="hub-camcol">
      <div class="cam">
        <div class="cam-view">
          <div class="cam-hud"><span class="hcam-rec"><i></i>LIVE</span><span class="cam-name"></span><span class="cam-time"></span></div>
          <div class="cam-motion"></div>
          <div class="cam-corners"><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="cam-tabs"></div>
      </div>
      <div class="day glass">
        <div class="day-row"><div class="hub-h">time of day</div><button class="day-play">${ICON.play}<span>play a day</span></button></div>
        <div class="day-track"><div class="day-fill"></div>${TIMES.map((t) => `<button data-time="${t}"><b>${CLOCK[t]}</b><span>${TIME_LABEL[t]}</span></button>`).join('')}</div>
        <div class="day-row tight"><button class="day-visit">${ICON.walk}<span>send a visitor</span></button><span class="day-hint">automations react on their own</span></div>
      </div>
    </section>
    <section class="hub-devcol glass">
      <div class="hub-h">scenes</div>
      <div class="scenes"></div>
      <div class="hub-h">ocean noticed</div>
      <div class="energy"><div class="en-top"><span class="en-ic">${ICON.bolt}</span><span class="en-now"><b>0</b> W now</span><span class="en-day"></span></div><svg class="en-spark" viewBox="0 0 200 40" preserveAspectRatio="none"><defs><linearGradient id="enG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f3b0cf" stop-opacity=".55"/><stop offset="1" stop-color="#c8b6f2" stop-opacity="0"/></linearGradient></defs><path class="en-area" fill="url(#enG)"/><path class="en-line" fill="none" stroke="#f6d8a8" stroke-width="1.6" stroke-linejoin="round"/></svg><div class="en-split"></div></div>
      <div class="insights"></div>
      <div class="hub-h">devices <span class="hub-legend"><i class="esp"></i>ESP32 · real board&nbsp;&nbsp;<i></i>simulated</span></div>
      <div class="dev-grid"></div>
      <div class="hub-h">automations</div>
      <div class="auto-list"></div>
    </section>
    <section class="hub-side glass">
      <nav class="side-tabs"><button data-side="ocean" class="on">Ocean</button><button data-side="senses">Senses</button><button data-side="feed">Activity <i class="feed-dot"></i></button><button data-side="log">ESP32</button></nav>
      <div class="side-ocean">
        <div class="oc-log"></div>
        <div class="oc-chips"><button>goodnight</button><button>I'm freezing</button><button>start the vacuum</button><button>who's at the door?</button><button>check the cat flap</button><button>lock up</button><button>water the garden</button></div>
        <form class="oc-input"><input placeholder="talk to Ocean…" autocomplete="off" enterkeyhint="send"><button type="button" class="oc-mic" aria-label="speak">${ICON.mic}</button><button class="oc-send" aria-label="send">${ICON.send}</button></form>
      </div>
      <div class="side-senses" hidden></div>
      <div class="side-feed" hidden></div>
      <div class="side-log" hidden></div>
    </section>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const view = $('.cam-view');

  // ---------------- cams
  $('.cam-tabs').innerHTML = Object.entries(smart.CAMS).map(([k, c]) => `<button data-cam="${k}"><i></i>${esc(c.label)}</button>`).join('');
  function showCam(k) { smart.setCam(k); root.querySelectorAll('.cam-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.cam === k)); $('.cam-name').textContent = smart.CAMS[k].label; view.classList.add('switch'); setTimeout(() => view.classList.remove('switch'), 260); }
  showCam(smart.cam);

  // ---------------- senses: the cat flap (CV) and the meow translator (DL)
  let senses;

  // ---------------- devices
  const DEV = [
    { id: 'lamp', name: 'Lights', icon: 'bulb', esp: true, on: () => state.lamp, sub: () => (state.lamp ? 'on · 3 rooms' : 'off'), tap: () => command('lamp', !state.lamp) },
    { id: 'fairy', name: 'Fairy lights', icon: 'spark', esp: true, on: () => state.fairy, sub: () => (state.fairy ? 'twinkling' : 'off'), tap: () => command('fairy', !state.fairy) },
    { id: 'porch', name: 'Porch light', icon: 'lantern', on: () => state.porch, sub: () => (state.porch ? 'on' : 'off'), tap: () => command('porch', !state.porch) },
    { id: 'door', name: 'Front door', icon: () => (state.doorLocked ? 'lock' : 'unlock'), on: () => !state.doorLocked, sub: () => (state.doorOpen ? 'open' : state.doorLocked ? 'locked' : 'unlocked'), tap: () => command('door', state.doorLocked ? 'unlock' : 'lock'), extra: () => `<span class="dev-act" data-act="door">${state.doorOpen ? 'close' : 'open'}</span>` },
    { id: 'climate', name: 'Climate', icon: 'temp', esp: true, wide: true, on: () => state.mode !== 'off', sub: () => `${state.roomTemp.toFixed(1)}° now · ${state.mode} → ${state.target.toFixed(1)}°${state.heating ? ' · heating' : state.cooling ? ' · cooling' : ''}`, tap: () => command('mode', { off: 'heat', heat: 'cool', cool: 'auto', auto: 'off' }[state.mode]), extra: () => '<span class="dev-step"><b data-t="-0.5">−</b><b data-t="0.5">+</b></span>' },
    { id: 'vacuum', name: 'Robot vacuum', icon: 'vac', on: () => state.vacuum !== 'docked', sub: () => (state.vacuum === 'cleaning' ? `${smart.vacuumInfo.room ?? 'starting'} · ${smart.vacuumInfo.pct}%` : state.vacuum === 'returning' ? 'heading home' : 'docked · charged'), tap: () => command('vacuum', state.vacuum !== 'cleaning'), bar: () => (state.vacuum === 'cleaning' ? smart.vacuumInfo.pct : null) },
    { id: 'dish', name: 'Dishwasher', icon: 'dish', on: () => state.dish === 'washing', sub: () => (state.dish === 'washing' ? `washing · ${smart.dishInfo.left}s left` : state.dish === 'done' ? 'clean ✧ ready to unload' : 'ready'), tap: () => command('dishwasher', state.dish !== 'washing'), bar: () => (state.dish === 'washing' ? smart.dishInfo.pct : null) },
    { id: 'flap', name: 'Cat flap', icon: () => (senses.flap.open ? 'unlock' : 'lock'), on: () => senses.flap.open, sub: () => (senses.flap.open ? 'open for Pearl' : senses.flap.last ? `shut · last: ${senses.flap.last}` : 'shut · only opens for Pearl'), tap: () => sideTab('senses') },
    { id: 'feed', name: 'Pearl\'s feeder', icon: 'bowl', esp: true, on: () => state.hunger > 60, sub: () => `Pearl ${Math.round(state.hunger)}% full`, tap: () => command('feed', 1), bar: () => Math.round(state.hunger) },
    { id: 'sprinkler', name: 'Sprinklers', icon: 'drop', on: () => state.sprinkler, sub: () => (state.sprinkler ? 'watering the garden' : 'off'), tap: () => command('sprinkler', !state.sprinkler) },
    { id: 'radio', name: 'Record player', icon: 'note', on: () => state.radio, sub: () => (state.radio ? trackName() : 'off'), tap: () => setRadio(!state.radio) },
  ];
  const grid = $('.dev-grid');
  grid.innerHTML = DEV.map((d) => `<button class="dev${d.wide ? ' wide' : ''}" data-dev="${d.id}"><span class="dev-ic"></span><span class="dev-tx"><b>${esc(d.name)}</b><span class="dev-sub"></span></span>${d.esp ? '<i class="esp" title="real ESP32 output"></i>' : ''}<span class="dev-x"></span><span class="dev-bar"><i></i></span></button>`).join('');
  function renderDevices() {
    for (const d of DEV) {
      const el = grid.querySelector(`[data-dev="${d.id}"]`);
      el.classList.toggle('on', !!d.on());
      const ic = typeof d.icon === 'function' ? d.icon() : d.icon; if (el.dataset.ic !== ic) { el.dataset.ic = ic; el.querySelector('.dev-ic').innerHTML = ICON[ic]; }
      const sub = d.sub(); const se = el.querySelector('.dev-sub'); if (se.textContent !== sub) se.textContent = sub;
      const x = d.extra ? d.extra() : ''; const xe = el.querySelector('.dev-x'); if (xe.dataset.h !== x) { xe.dataset.h = x; xe.innerHTML = x; }
      const b = d.bar ? d.bar() : null; el.classList.toggle('has-bar', b != null); if (b != null) el.querySelector('.dev-bar i').style.width = `${b}%`;
    }
  }
  grid.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]'); const st = e.target.closest('[data-t]');
    if (act?.dataset.act === 'door') { command('door', state.doorOpen ? 'close' : 'open'); sfx('click'); renderDevices(); return; }
    if (st) { command('target', state.target + Number(st.dataset.t)); if (state.mode === 'off') command('mode', 'auto'); sfx('click'); renderDevices(); return; }
    const el = e.target.closest('.dev'); if (!el) return;
    DEV.find((d) => d.id === el.dataset.dev)?.tap(); sfx('click'); el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 180); renderDevices();
  });

  // ---------------- energy (live watts per device, a sparkline, and today's total)
  const WATT = { base: 140, lamp: 60, fairy: 12, porch: 9, heat: 1500, cool: 900, dish: 1200, vacuum: 35, sprinkler: 380, radio: 25 };
  const hist = Array(80).fill(WATT.base); let kwh = 2.4 + Math.random() * 0.6;
  function draw() {
    const parts = [['heating', state.heating ? WATT.heat : 0], ['cooling', state.cooling ? WATT.cool : 0], ['dishwasher', state.dish === 'washing' ? WATT.dish : 0], ['sprinklers', state.sprinkler ? WATT.sprinkler : 0], ['lights', (state.lamp ? WATT.lamp : 0) + (state.fairy ? WATT.fairy : 0) + (state.porch ? WATT.porch : 0)], ['vacuum', state.vacuum !== 'docked' ? WATT.vacuum : 0], ['music', state.radio ? WATT.radio : 0], ['always on', WATT.base]];
    const w = parts.reduce((a, [, v]) => a + v, 0);
    hist.push(w); hist.shift(); kwh += w * 0.5 * 60 / 3.6e6; // the house runs a minute every half second
    const max = Math.max(600, ...hist) * 1.15, pts = hist.map((v, i) => `${(i / (hist.length - 1) * 200).toFixed(1)},${(40 - v / max * 36).toFixed(1)}`);
    $('.en-line').setAttribute('d', 'M' + pts.join('L')); $('.en-area').setAttribute('d', 'M' + pts.join('L') + 'L200,40L0,40Z');
    $('.en-now').innerHTML = w >= 1000 ? `<b>${(w / 1000).toFixed(2)}</b> kW now` : `<b>${Math.round(w)}</b> W now`;
    $('.en-day').textContent = `${kwh.toFixed(2)} kWh today`;
    $('.en-split').innerHTML = parts.filter(([, v]) => v).slice(0, 4).map(([n, v]) => `<span><i style="width:${Math.max(6, v / w * 100)}%"></i>${n} <b>${v >= 1000 ? (v / 1000).toFixed(1) + ' kW' : v + ' W'}</b></span>`).join('');
    $('.hub-power').textContent = w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`;
  }

  // ---------------- Ocean noticed: live insights, each with a one-tap fix
  const dusk = () => state.time === 'night' || state.time === 'golden';
  function insights() {
    const out = [];
    if (state.doorOpen) out.push({ tone: 'warn', icon: 'door', t: 'The front door is open', s: dusk() ? 'it\'s getting dark outside' : 'letting the breeze in', a: ['close', () => command('door', 'close')] });
    else if (!state.doorLocked && dusk()) out.push({ tone: 'warn', icon: 'unlock', t: 'Front door is unlocked', s: 'it\'s getting dark · lock up?', a: ['lock', () => command('door', 'lock')] });
    if (smart.visitorActive()) out.push({ tone: 'info', icon: 'walk', t: 'Someone is on the path', s: 'the mail carrier', a: ['watch', () => showCam('porch')] });
    else if (smart.parcel) out.push({ tone: 'info', icon: 'box', t: 'A package is waiting', s: 'on the porch step', a: ['see it', () => showCam('porch')] });
    if (state.hunger < 35) out.push({ tone: 'warn', icon: 'bowl', t: `Pearl is hungry · ${Math.round(state.hunger)}%`, s: 'she keeps staring at her bowl', a: ['feed', () => command('feed', 1)] });
    const d = state.roomTemp - state.target;
    if (state.mode === 'off' && state.roomTemp < 18) out.push({ tone: 'warn', icon: 'temp', t: `It's chilly · ${state.roomTemp.toFixed(1)}°`, s: 'climate is off', a: ['heat to 22°', () => { command('target', 22); command('mode', 'heat'); }] });
    else if (state.heating) out.push({ tone: 'info', icon: 'temp', t: `Warming up · ${state.roomTemp.toFixed(1)}° → ${state.target.toFixed(1)}°`, s: 'heater running' });
    else if (state.cooling) out.push({ tone: 'info', icon: 'temp', t: `Cooling down · ${state.roomTemp.toFixed(1)}° → ${state.target.toFixed(1)}°`, s: 'AC running' });
    if (state.lamp && state.time === 'day') out.push({ tone: 'info', icon: 'bulb', t: 'Lights on in daylight', s: 'save 60 W', a: ['turn off', () => command('lamp', false)] });
    if (state.dish === 'done') out.push({ tone: 'info', icon: 'dish', t: 'Dishes are clean', s: 'ready to unload' });
    if (!out.some((x) => x.tone === 'warn')) out.push({ tone: 'ok', icon: 'lock', t: state.doorLocked ? 'Home secure' : 'All good at home', s: `${state.doorLocked ? 'door locked' : 'door closed'} · ${Math.abs(d) < 0.8 ? `comfy ${state.roomTemp.toFixed(1)}°` : `${state.roomTemp.toFixed(1)}° inside`} · Pearl ${Math.round(state.hunger)}% full` });
    return out.slice(0, 4);
  }
  let insightActs = [], insightKey = '';
  function renderInsights() {
    const list = insights(); insightActs = list.map((x) => x.a?.[1]);
    const html = list.map((x, i) => `<div class="ins ${x.tone}"><span class="ins-ic">${ICON[x.icon] || ICON.spark}</span><span class="ins-tx"><b>${esc(x.t)}</b><span>${esc(x.s || '')}</span></span>${x.a ? `<button class="ins-act" data-ins="${i}">${esc(x.a[0])}</button>` : x.tone === 'ok' ? '<i class="ins-ok"></i>' : ''}</div>`).join('');
    if (html !== insightKey) { insightKey = html; $('.insights').innerHTML = html; }
  }
  $('.insights').addEventListener('click', (e) => { const b = e.target.closest('[data-ins]'); if (!b) return; insightActs[+b.dataset.ins]?.(); sfx('click'); renderInsights(); renderDevices(); });

  // ---------------- scenes: many devices, one tap
  const SCENES = [
    { id: 'morning', name: 'Morning', icon: 'spark', line: 'good morning ✧ door unlocked, cozy 21°, porch light off.', run: [['lamp', true], ['fairy', false], ['porch', false], ['door', 'unlock'], ['target', 21], ['mode', 'auto']] },
    { id: 'focus', name: 'Focus', icon: 'bulb', line: 'focus mode. bright light, soft music, 22°. you\'ve got this.', run: [['lamp', true], ['fairy', false], ['radio', true], ['target', 22], ['mode', 'auto']] },
    { id: 'movie', name: 'Movie night', icon: 'note', line: 'movie night ♡ lights down, fairy lights on, warm and locked in.', run: [['lamp', false], ['fairy', true], ['radio', false], ['door', 'lock'], ['target', 23], ['mode', 'heat']] },
    { id: 'away', name: 'Away', icon: 'lock', line: 'away mode. everything off, door locked, the vacuum will tidy up.', run: [['lamp', false], ['fairy', false], ['radio', false], ['mode', 'off'], ['door', 'lock'], ['porch', true], ['vacuum', true]] },
    { id: 'night', name: 'Goodnight', icon: 'lantern', line: 'goodnight, Xayna ♡ locked up, dishes running, porch light on.', run: [['lamp', false], ['fairy', false], ['radio', false], ['door', 'lock'], ['porch', true], ['dishwasher', true], ['target', 20], ['mode', 'auto']] },
  ];
  $('.scenes').innerHTML = SCENES.map((x) => `<button data-scene="${x.id}"><span>${ICON[x.icon]}</span>${esc(x.name)}</button>`).join('');
  $('.scenes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-scene]'); if (!b) return;
    const sc = SCENES.find((x) => x.id === b.dataset.scene);
    root.querySelectorAll('.scenes button').forEach((x) => x.classList.toggle('on', x === b));
    sc.run.forEach(([d, v], i) => setTimeout(() => { if (d === 'radio') setRadio(v); else if (!(d === 'dishwasher' && state.dish === 'washing') && !(d === 'vacuum' && state.vacuum !== 'docked')) command(d, v); renderDevices(); }, i * 140));
    sfx('open'); notify({ icon: 'spark', text: `Scene · ${sc.name}` }); message({ from: 'ocean', text: sc.line }); ocean.speak?.(sc.line);
  });

  // ---------------- automations
  function renderAutos() {
    $('.auto-list').innerHTML = smart.AUTOS.map((a) => `<label class="auto"><span class="auto-tx"><b>${esc(a.name)}</b><span>when ${esc(a.when)}</span></span><input type="checkbox" data-auto="${a.id}" ${a.on ? 'checked' : ''}><i></i></label>`).join('');
  }
  renderAutos();
  $('.auto-list').addEventListener('change', (e) => { const id = e.target.dataset.auto; if (id) { smart.setAuto(id, e.target.checked); sfx('click'); } });

  // ---------------- side: Ocean chat
  const ocLog = $('.oc-log'), input = $('.oc-input input');
  const msgs = [{ from: 'ocean', text: 'hi Xayna ♡ I run everything here. ask me anything, like "goodnight", or just watch the cams.' }];
  function renderChat() { ocLog.innerHTML = msgs.map((m) => `<div class="oc-msg ${m.from === 'you' ? 'you' : 'oc'}">${esc(m.text)}</div>`).join('') + (thinking ? '<div class="oc-msg oc typing"><i></i><i></i><i></i></div>' : ''); ocLog.scrollTop = ocLog.scrollHeight; }
  let thinking = false;
  renderChat();
  $('.oc-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ocean.handle(b.textContent); });
  $('.oc-input').addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; ocean.handle(t); });
  $('.oc-mic').addEventListener('click', () => ocean.talk());

  // ---------------- side: activity feed
  const feed = [];
  function renderFeed() { $('.side-feed').innerHTML = feed.length ? feed.map((f) => `<div class="feed${f.urgent ? ' urgent' : ''}"><span class="feed-ic">${ICON[f.icon] || ICON.bolt}</span><span class="feed-tx"><b>${esc(f.text)}</b><span>${f.time}${f.cam ? ` · <a data-feedcam="${f.cam}">view ${esc(smart.CAMS[f.cam].label.toLowerCase())} cam</a>` : ''}</span></span></div>`).join('') : '<div class="side-empty">nothing yet. try "play a day".</div>'; }
  renderFeed();
  $('.side-feed').addEventListener('click', (e) => { const a = e.target.closest('[data-feedcam]'); if (a) showCam(a.dataset.feedcam); });

  // ---------------- side: ESP32 / MQTT log
  const logEl = $('.side-log');
  const logRow = (e) => `<div class="lg ${e.dir}"><span class="lg-t">${e.t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span><span class="lg-d">${e.dir === 'out' ? '→' : e.dir === 'in' ? '←' : '·'}</span><span class="lg-m"><code>${esc(e.topic)}</code> <b>${esc(e.payload)}</b>${e.note ? `<em>${esc(e.note)}</em>` : ''}</span></div>`;
  function renderLog() { logEl.innerHTML = `<div class="lg-head">${ICON.chip}<span>broker.hivemq.com · topics <code>meow/xayna7i/#</code></span></div>` + getLog().slice(-80).map(logRow).join(''); logEl.scrollTop = logEl.scrollHeight; }
  onLog((e) => { if (open && side === 'log') { logEl.insertAdjacentHTML('beforeend', logRow(e)); logEl.scrollTop = logEl.scrollHeight; } });

  let side = 'ocean';
  function sideTab(n) { side = n; root.querySelectorAll('.side-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.side === n)); $('.side-ocean').hidden = n !== 'ocean'; $('.side-feed').hidden = n !== 'feed'; $('.side-senses').hidden = n !== 'senses'; if (n === 'senses') senses.load(); logEl.hidden = n !== 'log'; if (n === 'log') renderLog(); if (n === 'feed') { renderFeed(); $('.feed-dot').classList.remove('on'); } }

  // ---------------- time of day + play a day
  let playing = null;
  function renderDay() {
    root.querySelectorAll('.day-track button').forEach((b) => b.classList.toggle('on', b.dataset.time === state.time));
    $('.day-fill').style.width = `${(TIMES.indexOf(state.time) + 0.5) / TIMES.length * 100}%`;
    $('.day-play').classList.toggle('on', !!playing); $('.day-play span').textContent = playing ? 'stop' : 'play a day';
  }
  function playDay() {
    if (playing) { clearTimeout(playing); playing = null; renderDay(); return; }
    const plan = [['morning', 11000, 'good morning ✧ porch light off, and the vacuum is on its rounds.', 'living'], ['day', 15000, 'midday. I can hear someone on the path… let\'s watch the porch.', 'porch'], ['golden', 11000, 'golden hour. porch light on, and the garden gets a drink.', 'lake'], ['night', 12000, 'bedtime. door locked, dishwasher running. goodnight, Xayna ♡', 'kitchen']];
    let i = 0;
    const step = () => {
      if (i >= plan.length) { playing = null; renderDay(); notify({ icon: 'spark', text: 'That was a whole day at meow home ♡' }); return; }
      const [t, ms, line, cam] = plan[i++]; setTime(t); showCam(cam); ocean.speak?.(line); message({ from: 'ocean', text: line });
      playing = setTimeout(step, ms); renderDay();
    };
    sfx('open'); step();
  }

  // ---------------- clicks
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('hub-x')) { onClose(); return; }
    if (b.dataset.cam) { showCam(b.dataset.cam); sfx('ui'); return; }
    if (b.dataset.side) { sideTab(b.dataset.side); sfx('ui'); return; }
    if (b.dataset.time) { if (playing) { clearTimeout(playing); playing = null; } setTime(b.dataset.time); sfx('click'); renderDay(); return; }
    if (b.classList.contains('day-play')) { playDay(); return; }
    if (b.classList.contains('day-visit')) { if (smart.visitor()) { showCam('porch'); sfx('ui'); } return; }
  });

  // ---------------- notifications (inside the OS feed, and as banners when it's closed)
  const banner = document.createElement('button'); banner.className = 'hub-note hidden'; document.body.append(banner);
  let bannerT, bannerCam = null;
  banner.addEventListener('click', () => { banner.classList.add('hidden'); onOpen(bannerCam ? 'cam' : null); if (bannerCam) showCam(bannerCam); });
  function notify(n) {
    const f = { ...n, time: hhmm() }; feed.unshift(f); if (feed.length > 40) feed.pop();
    if (open) {
      if (side === 'feed') renderFeed(); else $('.feed-dot').classList.add('on');
      if (n.cam && n.urgent) showCam(n.cam);
      toastIn(f);
    } else {
      bannerCam = n.cam ?? null;
      banner.innerHTML = `<span class="hn-ic">${ICON[n.icon] || ICON.bolt}</span><span class="hn-tx"><em>Ocean OS · now</em><b>${esc(n.text)}</b></span>`;
      banner.classList.remove('hidden'); clearTimeout(bannerT); bannerT = setTimeout(() => banner.classList.add('hidden'), n.urgent ? 7000 : 4200);
    }
    (n.urgent ? sfx('notify') : null);
  }
  const toasts = document.createElement('div'); toasts.className = 'hub-toasts'; root.append(toasts);
  function toastIn(f) { const el = document.createElement('div'); el.className = 'hub-toast'; el.innerHTML = `<span>${ICON[f.icon] || ICON.bolt}</span>${esc(f.text)}`; toasts.prepend(el); setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 3700); }

  senses = createSenses({ root: $('.side-senses'), command, setRadio, notify: (n) => notify(n), message: (m) => message(m), speak: (t) => ocean.speak?.(t), sfx });

  function message(m) { msgs.push(m); if (msgs.length > 60) msgs.shift(); if (m.from === 'ocean') thinking = false; renderChat(); }

  // ---------------- live bits
  onChange(() => { if (open) { renderDevices(); renderDay(); } });
  let open = false, tick = 0;
  setInterval(() => {
    if (!open) return;
    $('.hub-clock').textContent = hhmm();
    $('.hub-weather').textContent = `${TIME_LABEL[state.time]} · ${Math.round(outsideTemp())}° outside · ${state.season}`;
    const l = $('.hub-link'); l.className = 'hub-link ' + state.mqtt; l.querySelector('b').textContent = state.mqtt === 'live' ? 'ESP32 live' : state.mqtt === 'demo' ? 'demo mode' : 'connecting';
    $('.cam-time').textContent = `${new Date().toLocaleDateString([], { day: '2-digit', month: 'short' })} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    const mo = smart.motion(); $('.cam-motion').innerHTML = mo.length ? `<i></i>motion · ${esc(mo.join(' · '))}` : '';
    view.classList.toggle('night', state.time === 'night' && !(smart.interior() && state.lamp));
    draw(); renderInsights();
    if (++tick % 2 === 0) renderDevices();
  }, 500);

  return {
    view, notify, message, showCam,
    thinking(v) { thinking = v; renderChat(); },
    open(which) {
      open = true; root.classList.remove('hidden'); requestAnimationFrame(() => root.classList.add('on'));
      renderDevices(); renderDay(); renderAutos(); renderChat(); renderInsights();
      if (which === 'chat') sideTab('ocean'); else if (which === 'log') sideTab('log'); else if (which === 'feed') sideTab('feed'); else if (which === 'senses') { sideTab('senses'); if (matchMedia('(max-aspect-ratio: 4/5)').matches) setTimeout(() => $('.hub-side').scrollIntoView({ behavior: 'smooth' }), 450); }
    },
    close() { open = false; root.classList.remove('on'); setTimeout(() => { if (!open) root.classList.add('hidden'); }, 420); },
    get isOpen() { return open; },
  };
}
