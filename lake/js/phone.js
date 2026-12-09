// Xayna's phone: talk to Ocean (type or voice) and run the house from Home tiles.
import { state, onChange, TIMES, TIME_LABEL, SEASONS } from './state.js';

const I = {
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.6 4.9 4.9 1.6-4.9 1.6L12 16l-1.6-4.9L5.5 9.5l4.9-1.6z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  bowl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18a8 8 0 0 1-8 7h-2a8 8 0 0 1-8-7z"/><path d="M8 9c0-1.5 1-2.5 2-2.5M12 8c0-2 1-3 2-3"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createPhone({ root, ocean, game, command, setRadio, setTime, trackName, sfx, onClose }) {
  root.innerHTML = `
  <div class="ph-sheet" role="dialog" aria-label="Xayna's phone">
    <header class="ph-top"><span class="ph-clock"></span><span class="ph-net"><i></i><b></b></span><button class="ph-x" aria-label="close">${I.x}</button></header>
    <div class="ph-hero"><div class="ph-orb"><i></i></div><div><div class="ph-name">Ocean</div><div class="ph-sub">your house, listening</div></div></div>
    <nav class="ph-tabs"><button data-tab="chat" class="on">Ocean</button><button data-tab="home">Home</button>${game && !game.off ? '<button data-tab="today">Today</button>' : ''}${game?.memoriesOn ? '<button data-tab="scrap">Scrapbook</button>' : ''}</nav>
    <section class="ph-chat">
      <div class="ph-log"></div>
      <div class="ph-chips"><button>lights on</button><button>make it warmer</button><button>feed Pearl</button><button>play music</button><button>make it night</button></div>
      <form class="ph-input"><input placeholder='ask Ocean, or say "hey Ocean"' enterkeyhint="send" autocomplete="off"><button type="button" class="ph-mic" aria-label="speak">${I.mic}</button><button type="submit" class="ph-send" aria-label="send">${I.send}</button></form>
      <label class="ph-wake"><input type="checkbox"><span></span>always listen for "hey Ocean"</label>
    </section>
    <section class="ph-home" hidden>
      <div class="ph-temp"><div><div class="ph-big"></div><div class="ph-small"></div></div><div class="ph-step"><button data-t="-0.5">−</button><button data-t="0.5">+</button></div></div>
      <div class="ph-seg" data-group="mode"></div>
      <div class="ph-tiles">
        <button data-dev="lamp">${I.bulb}<b>lights</b><span></span></button>
        <button data-dev="fairy">${I.spark}<b>fairy lights</b><span></span></button>
        <button data-dev="radio">${I.note}<b>music</b><span></span></button>
        <button data-dev="feed">${I.bowl}<b>feed Pearl</b><span></span></button>
      </div>
      <div class="ph-label">time of day</div><div class="ph-seg" data-group="time"></div>
      <div class="ph-label">season</div><div class="ph-seg" data-group="season"></div>
    </section>
    <section class="ph-today" hidden></section>
    <section class="ph-scrap" hidden></section>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const log = $('.ph-log'), input = $('.ph-input input');
  const msgs = [{ from: 'ocean', text: 'hi Xayna ♡ ask me anything about the house. tap the mic, or turn on "hey Ocean" and just talk.' }];
  function renderLog() { log.innerHTML = msgs.map((m) => `<div class="ph-msg ${m.from === 'you' ? 'you' : 'oc'}">${esc(m.text)}</div>`).join(''); log.scrollTop = log.scrollHeight; }
  renderLog();
  const seg = (group, items, cur) => { $(`.ph-seg[data-group="${group}"]`).innerHTML = items.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join(''); };
  function renderHome() {
    $('.ph-big').textContent = `${state.roomTemp.toFixed(1)}°`;
    $('.ph-small').innerHTML = `inside · target <b>${state.target.toFixed(1)}°</b>${state.heating ? ' · heating' : state.cooling ? ' · cooling' : ''}`;
    seg('mode', [['off', 'off'], ['heat', 'heat'], ['cool', 'cool'], ['auto', 'auto']], state.mode);
    seg('time', TIMES.map((t) => [t, TIME_LABEL[t]]), state.time);
    seg('season', SEASONS.map((x) => [x, x]), state.season);
    const tile = (d, on, sub) => { const b = $(`.ph-tiles [data-dev="${d}"]`); b.classList.toggle('on', on); b.querySelector('span').textContent = sub; };
    tile('lamp', state.lamp, state.lamp ? 'on' : 'off'); tile('fairy', state.fairy, state.fairy ? 'twinkling' : 'off');
    tile('radio', state.radio, state.radio ? trackName() : 'off'); tile('feed', state.hunger > 60, `${Math.round(state.hunger)}% full`);
    $('.ph-net b').textContent = state.mqtt === 'live' ? 'ESP32 live' : state.mqtt === 'demo' ? 'demo mode' : 'connecting';
    $('.ph-net').className = 'ph-net ' + state.mqtt;
  }
  onChange(() => { if (open) renderHome(); });
  setInterval(() => { $('.ph-clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); if (open) renderHome(); }, 1000);

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('ph-x')) { onClose(); return; }
    if (b.dataset.tab) { tab(b.dataset.tab); sfx('ui'); return; }
    if (b.closest('.ph-chips')) { ocean.handle(b.textContent); return; }
    if (b.classList.contains('ph-mic')) { ocean.talk(); return; }
    if (b.dataset.t) { command('target', state.target + Number(b.dataset.t)); sfx('click'); return; }
    const g = b.closest('.ph-seg')?.dataset.group;
    if (g === 'mode') { command('mode', b.dataset.v); sfx('click'); return; }
    if (g === 'time') { setTime(b.dataset.v); sfx('click'); return; }
    if (g === 'season') { command('season', b.dataset.v); sfx('click'); return; }
    const d = b.dataset.dev;
    if (d === 'lamp' || d === 'fairy') { command(d, !state[d]); sfx('click'); }
    if (d === 'radio') setRadio(!state.radio);
    if (d === 'feed') { command('feed', 1); sfx('feed'); }
    renderHome();
  });
  $('.ph-input').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; ocean.handle(v); });
  $('.ph-wake input').addEventListener('change', (e) => { ocean.setWake(e.target.checked); if (!ocean.supported) e.target.checked = false; });

  function renderToday() {
    if (!game) return;
    const d = game.today, all = d.done.length >= 3;
    $('.ph-today').innerHTML = `
      <div class="ph-purse"><div><div class="ph-big">${game.pearls}</div><div class="ph-small">pearls · earn them by helping Ocean and finding memories</div></div><span class="ph-pearl"></span></div>
      <div class="ph-label">Ocean's requests · ${d.date}</div>
      <div class="ph-reqs">${d.list.map((r, i) => {
        const done = d.done.includes(r.id);
        return `<div class="ph-req ${done ? 'done' : ''}"><i>${done ? '✓' : i + 1}</i><div><b>${esc(r.text)}</b><span>${done ? 'done · +10 pearls' : esc(r.ask)}</span></div></div>`;
      }).join('')}</div>
      <div class="ph-bonus ${all ? 'on' : ''}">${all ? 'all three done ♡ +25 bonus pearls. new requests at midnight.' : 'finish all three for +25 bonus pearls'}</div>`;
  }
  function renderScrap() {
    if (!game) return;
    const mem = game.memories, n = mem.filter((m) => m.found).length;
    $('.ph-scrap').innerHTML = `<div class="ph-label">memories found · ${n} of 12</div><div class="ph-polas">${mem.map((m, i) => m.found
      ? `<figure class="ph-pola" style="--r:${((i * 37) % 7) - 3}deg"><div>${m.found.img ? `<img src="${m.found.img}" alt="">` : ''}</div><figcaption><b>${esc(m.title)}</b><span>${esc(m.line)}</span></figcaption></figure>`
      : `<figure class="ph-pola locked" style="--r:${((i * 37) % 7) - 3}deg"><div><em>✧</em></div><figcaption><b>a lost memory</b><span>hint: ${esc(m.hint)}</span></figcaption></figure>`).join('')}</div>`;
  }
  game?.onChange(() => { if (open) { renderToday(); renderScrap(); } });
  function tab(name) { root.querySelectorAll('.ph-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name)); $('.ph-chat').hidden = name !== 'chat'; $('.ph-home').hidden = name !== 'home'; $('.ph-today').hidden = name !== 'today'; $('.ph-scrap').hidden = name !== 'scrap'; if (name === 'home') renderHome(); if (name === 'today') renderToday(); if (name === 'scrap') renderScrap(); }
  let open = false;
  return {
    open(which = 'chat') { open = true; root.classList.remove('hidden'); requestAnimationFrame(() => root.classList.add('on')); tab(which); renderHome(); },
    close() { open = false; root.classList.remove('on'); setTimeout(() => { if (!open) root.classList.add('hidden'); }, 450); },
    message(m) { msgs.push(m); if (msgs.length > 60) msgs.shift(); renderLog(); },
    voice(s) {
      root.classList.toggle('listening', !!(s.listening && (s.awake || s.status?.includes('listening…'))));
      $('.ph-sub').textContent = s.status && s.status !== 'idle' ? s.status : s.ai ? 'AI brain on · ask me anything' : 'your house, listening';
      $('.ph-wake input').checked = !!s.wakeOn;
    },
    get isOpen() { return open; },
  };
}
