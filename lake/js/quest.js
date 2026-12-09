// The game layer: memory fragments to find, Ocean's daily requests, pearls, and all the little sparkles.
import * as THREE from 'three';
import { state } from './state.js';

// 12 memories hidden around the house and the valley. Each one becomes a polaroid, photographed the moment you find it.
export const MEMORIES = [
  { id: 'boot', inside: true, at: [5.2, 2.6], title: 'the night Ocean booted up', line: 'her first words were "hello, Xayna." her second were "is there a snack."', hint: 'where Ocean sleeps and thinks' },
  { id: 'box', inside: true, at: [-6.6, 3.2], title: 'Pearl, day one', line: 'she picked the cardboard box over the fancy bed. obviously.', hint: 'by Pearl\'s favourite box' },
  { id: 'tea', inside: true, at: [-3.2, -3.4], title: 'tea for three', line: 'chamomile for me, warm milk for Pearl, one drop of oil for Ocean.', hint: 'the kitchen, near the kettle' },
  { id: 'stars', inside: true, at: [4.4, -2.2], title: 'naming a star', line: 'Ocean named a star after Pearl. Pearl slept through the whole ceremony.', hint: 'next to the bed' },
  { id: 'swim', inside: false, at: [-6.5, 17.5], title: 'first swim of summer', line: 'the lake was cold enough to scream. so I screamed.', hint: 'in the shallow water, left of the path' },
  { id: 'boat', inside: false, at: [8.1, 27.2], title: 'the paper boat', line: 'we sent it toward the mountains with a wish folded inside.', hint: 'the very end of the dock' },
  { id: 'sunset', inside: false, at: [-2.5, 15.2], title: 'golden hour, every hour', line: 'Ocean learned to dim the lights at sunset. she has been showing off ever since.', hint: 'in front of the bench' },
  { id: 'letter', inside: false, at: [-9.6, 6.6], title: 'letters from elsewhere', line: 'a postcard with no stamp. it just said: keep building worlds.', hint: 'beside the mailbox' },
  { id: 'storm', inside: false, at: [-13, -9], title: 'the storm', line: 'the power went out. Ocean glowed all night so I wouldn\'t be scared.', hint: 'behind the cottage, toward the trees' },
  { id: 'snow', inside: false, at: [11.5, -11], title: 'snow on the roof', line: 'two sets of footprints, and one very tiny set of hamster ones.', hint: 'behind the cottage, the bedroom side' },
  { id: 'fairy', inside: false, at: [17, 13.5], title: 'the fairy light incident', line: 'Ocean says it was a power surge. Ocean is lying.', hint: 'along the shore, past the dock' },
  { id: 'home', inside: false, at: [-19, 12.5], title: 'what home sounds like', line: 'the house hums when all three of us are inside. I think that\'s the sound.', hint: 'far along the shore, the sunset side' },
];

// Ocean's requests. Either an event ("done") or something about the house she checks ("check").
const REQUESTS = [
  { id: 'fairy', text: 'turn on the fairy lights', ask: 'the fairy lights would look so pretty right now ✧', check: () => state.fairy },
  { id: 'lamp', text: 'turn on the lights', ask: 'it\'s a bit dim in here. lights please?', check: () => state.lamp },
  { id: 'warm', text: 'set the house to 22° or warmer', ask: 'my paws are cold. can we go to 22°?', check: () => state.target >= 22 && state.mode !== 'off' && state.mode !== 'cool' },
  { id: 'cool', text: 'switch on the AC', ask: 'my circuits are toasty. AC on?', check: () => state.mode === 'cool' },
  { id: 'music', text: 'play a record', ask: 'I want to dance. put a record on?', check: () => state.radio },
  { id: 'feed', text: 'feed Pearl', ask: 'Pearl keeps staring at me. I think she wants dinner.', done: (e) => e.type === 'cmd' && e.device === 'feed' },
  { id: 'pet', text: 'give Pearl some love', ask: 'Pearl needs a head scratch. doctor\'s orders.', done: (e) => e.type === 'pet' },
  { id: 'plant', text: 'water the plant', ask: 'the plant in my room looks thirsty.', done: (e) => e.type === 'water' },
  { id: 'bench', text: 'watch the sky from the bench', ask: 'go sit on the bench and look at the sky. for me?', done: (e) => e.type === 'bench' },
  { id: 'mail', text: 'check the mailbox', ask: 'I heard the mailbox creak. letter?', done: (e) => e.type === 'mail' },
  { id: 'dock', text: 'walk to the end of the dock', ask: 'the lake looks like glass today. go to the end of the dock?', done: (e) => e.type === 'dockEnd' },
  { id: 'talk', text: 'talk to Ocean (type, or say "hey Ocean")', ask: 'tell me something. anything. I like your voice.', done: (e) => e.type === 'talk' },
  { id: 'frag', text: 'find a memory fragment', ask: 'I can feel a memory glowing somewhere. find it?', done: (e) => e.type === 'fragment' },
  { id: 'nap', text: 'take a nap', ask: 'you look sleepy. bed?', done: (e) => e.type === 'nap' },
];

const KEY = 'meow-game-v1';
export const MEMORIES_ON = false; // the hidden memory fragments (off: Ocean is the star)
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const today = () => new Date().toISOString().slice(0, 10);

function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(200,160,255,.5)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, inner); r.addColorStop(0.25, mid); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
  const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#000'); l.addColorStop(0.55, '#1c1430'); l.addColorStop(0.92, '#5a4388'); l.addColorStop(1, '#000');
  g.fillStyle = l; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createGame({ scene, camera, renderer, audio, heightAt, F, hud, say, bubble, openPhone }) {
  const save = load();
  save.found ??= {}; save.pearls ??= 0; save.day ??= null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or blocked: play on */ } };
  const listeners = new Set();
  const changed = () => { renderHud(); listeners.forEach((f) => f()); };

  // ------------------------------------------------ fragments
  const halo = glowTex('rgba(255,250,235,1)', 'rgba(190,150,255,.55)');
  const coreM = new THREE.MeshBasicMaterial({ color: '#fff6e0' });
  const shellM = new THREE.MeshBasicMaterial({ color: '#b892ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamM = new THREE.MeshBasicMaterial({ map: beamTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const coreG = new THREE.OctahedronGeometry(0.17), shellG = new THREE.OctahedronGeometry(0.3), beamG = new THREE.CylinderGeometry(0.05, 0.16, 16, 10, 1, true);
  const frags = (MEMORIES_ON ? MEMORIES : []).map((m, i) => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(coreG, coreM), shell = new THREE.Mesh(shellG, shellM);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(1.5);
    g.add(core, shell, glow);
    let beam = null;
    if (!m.inside) { beam = new THREE.Mesh(beamG, beamM); beam.position.y = 7.6; g.add(beam); }
    const [x, z] = m.at; const y = m.inside ? F + 0.85 : Math.max(heightAt(x, z), -0.55) + 0.95;
    g.position.set(x, y, z); g.userData.baseY = y; g.visible = !save.found[m.id];
    scene.add(g);
    return { m, g, core, shell, glow, beam, ph: i * 1.3 };
  });

  // ------------------------------------------------ sparkle bursts (one pool of additive points)
  const N = 220, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), parts = [];
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.32, map: glowTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  points.frustumCulled = false; scene.add(points);
  for (let i = 0; i < N; i++) parts.push({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), life: 0, max: 1, c: new THREE.Color() });
  let pi = 0;
  const PAL = ['#fff3d6', '#c9a8ff', '#ffd08a', '#ffb3d1', '#a8e6ff'].map((c) => new THREE.Color(c));
  function burst(at, n = 60, power = 3) {
    for (let k = 0; k < n; k++) {
      const p = parts[pi]; pi = (pi + 1) % N;
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = power * (0.4 + Math.random() * 0.8);
      p.p.copy(at); p.v.set(Math.cos(a) * Math.sqrt(1 - u * u) * s, Math.abs(u) * s * 0.8 + 1.2, Math.sin(a) * Math.sqrt(1 - u * u) * s);
      p.life = p.max = 0.8 + Math.random() * 0.9; p.c.copy(PAL[k % PAL.length]);
    }
  }

  // ------------------------------------------------ HUD: pearls, memories, Ocean's current request
  const stats = document.createElement('button'); stats.className = 'q-stats'; stats.setAttribute('aria-label', 'pearls and memories');
  const task = document.createElement('button'); task.className = 'q-task';
  const card = document.createElement('div'); card.className = 'q-polaroid hidden';
  hud.append(stats, task); document.body.append(card);
  stats.addEventListener('click', () => openPhone(MEMORIES_ON ? 'scrap' : 'today'));
  task.addEventListener('click', () => openPhone('today'));
  let shownPearls = save.pearls, pearlBump = 0;
  function renderHud() {
    const n = Object.keys(save.found).length;
    stats.innerHTML = `<span class="q-pearl"></span><b>${Math.round(shownPearls)}</b>` + (MEMORIES_ON ? `<span class="q-sep"></span><span class="q-shard"></span><b>${n}</b><i>/12</i>` : '<i>&nbsp;pearls</i>');
    const d = day(), left = d.list.filter((r) => !d.done.includes(r.id));
    task.classList.toggle('all', !left.length);
    task.innerHTML = left.length
      ? `<span class="q-k">Ocean asks · ${d.done.length}/3</span><span class="q-t">${left[0].text}</span>`
      : `<span class="q-k">all done today ♡</span><span class="q-t">new requests tomorrow</span>`;
  }
  const popLayer = document.createElement('div'); popLayer.className = 'q-pops'; document.body.append(popLayer);
  const v = new THREE.Vector3();
  function pop(text, at, cls = '') {
    v.copy(at).project(camera); if (v.z > 1) return;
    const el = document.createElement('div'); el.className = 'q-pop ' + cls; el.textContent = text;
    el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - v.y) / 2 * innerHeight}px`;
    popLayer.append(el); setTimeout(() => el.remove(), 1600);
  }
  function addPearls(n, at) {
    save.pearls += n; persist(); audio.sfx.coin?.(); pearlBump = 1;
    if (at) pop(`+${n} pearls`, at, 'pearl');
    stats.classList.remove('bump'); void stats.offsetWidth; stats.classList.add('bump');
  }

  // ------------------------------------------------ daily requests (same three all day, new ones at midnight)
  function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
  function day() {
    const d = today();
    if (save.day?.date !== d || (!MEMORIES_ON && save.day.ids.includes('frag'))) {
      const rnd = seeded(d), pool = REQUESTS.filter((r) => !r.check?.() && (MEMORIES_ON || r.id !== 'frag'));
      const ids = []; while (ids.length < 3 && pool.length) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
      save.day = { date: d, ids, done: [], bonus: false }; persist();
    }
    return { ...save.day, list: save.day.ids.map((id) => REQUESTS.find((r) => r.id === id)).filter(Boolean) };
  }
  let lastCheck = 0, askT = 30, announced = false;
  function complete(r, at) {
    save.day.done.push(r.id); persist();
    audio.sfx.chime(); addPearls(10, at);
    const d = day();
    if (d.done.length >= 3 && !save.day.bonus) {
      save.day.bonus = true; persist();
      setTimeout(() => { audio.sfx.fanfare(); addPearls(25, at); say('that\'s all three ♡ you\'re the best human a hamster could ask for. +25 pearls.', 4200, 'Ocean'); burst(at.clone().add(new THREE.Vector3(0, 0.6, 0)), 120, 4.5); }, 900);
    } else {
      const next = d.list.find((x) => !d.done.includes(x.id));
      say(pick(['done! thank you ♡', 'perfect ✧', 'you\'re so good at this.', 'yay ♡']) + (next ? ` next: ${next.text}.` : ''), 3600, 'Ocean');
    }
    changed();
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ------------------------------------------------ the polaroid moment
  function photograph() {
    renderer.render(scene, camera);
    const src = renderer.domElement, w = src.width, h = src.height, s = Math.min(w, h) * 0.8;
    const c = document.createElement('canvas'); c.width = c.height = 260;
    c.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2 - h * 0.04, s, s, 0, 0, 260, 260);
    try { return c.toDataURL('image/jpeg', 0.72); } catch { return ''; }
  }
  let cardT;
  function showCard(m, img, n) {
    card.innerHTML = `<div class="q-k">memory ${n} of 12</div><div class="q-photo">${img ? `<img src="${img}" alt="">` : ''}</div><div class="q-title">${m.title}</div><div class="q-line">${m.line}</div>`;
    card.classList.remove('hidden', 'away'); card.classList.add('in');
    clearTimeout(cardT); cardT = setTimeout(() => { card.classList.add('away'); setTimeout(() => card.classList.add('hidden'), 700); }, 4600);
  }
  function collect(f) {
    const at = f.g.position.clone();
    burst(at, 90, 3.6); audio.sfx.chime();
    f.g.visible = false;
    const img = photograph();
    save.found[f.m.id] = { img, at: Date.now() }; persist();
    const n = Object.keys(save.found).length;
    pop('memory found ✧', at.clone().add(new THREE.Vector3(0, 0.5, 0)), 'mem');
    setTimeout(() => addPearls(5, at), 350);
    showCard(f.m, img, n);
    if (n === 12) setTimeout(() => { audio.sfx.fanfare(); say('all twelve memories ♡ the whole story of us, in one scrapbook.', 5000, 'Ocean'); }, 2400);
    event({ type: 'fragment', at });
    changed();
  }

  // ------------------------------------------------ events from the world
  let lastAt = new THREE.Vector3();
  function event(e) {
    const d = day(); const at = e.at || lastAt;
    for (const r of d.list) if (!d.done.includes(r.id) && r.done?.(e)) { complete(r, at); break; }
  }

  let hintT = 6;
  renderHud();
  return {
    event,
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    memoriesOn: MEMORIES_ON,
    get pearls() { return save.pearls; },
    get memories() { return MEMORIES.map((m) => ({ ...m, found: save.found[m.id] || null })); },
    get today() { return day(); },
    announce() {
      if (announced) return; announced = true;
      const d = day(), left = d.list.filter((r) => !d.done.includes(r.id));
      if (left.length) setTimeout(() => say(left[0].ask, 4200, 'Ocean'), 300);
    },
    reset() { save.found = {}; save.pearls = 0; save.day = null; persist(); frags.forEach((f) => (f.g.visible = true)); shownPearls = 0; changed(); },
    update(dt, t, me, mode) {
      const playing = mode === 'play', live = playing || mode === 'phone' || mode === 'hub';
      lastAt.copy(me.pos).setY(me.pos.y + 1.2);
      // fragments: bob, spin, pick up when close
      let near = Infinity;
      for (const f of frags) {
        if (save.found[f.m.id]) { f.g.visible = false; continue; }
        f.g.visible = f.m.inside === me.inside;
        if (!f.g.visible) continue;
        f.ph += dt;
        f.g.position.y = f.g.userData.baseY + Math.sin(f.ph * 2) * 0.12;
        f.core.rotation.y = f.ph * 1.6; f.shell.rotation.y = -f.ph * 0.9; f.shell.rotation.x = Math.sin(f.ph) * 0.4;
        f.glow.material.opacity = 0.75 + Math.sin(f.ph * 3.1) * 0.25;
        if (f.beam) f.beam.visible = !me.inside;
        const d = Math.hypot(f.g.position.x - me.pos.x, f.g.position.z - me.pos.z);
        near = Math.min(near, d);
        if (playing && d < 0.95) collect(f);
      }
      hintT -= dt;
      if (playing && near < 7 && near > 2.5 && hintT < 0) { hintT = 25; bubble('a memory, close by ✧'); }
      // sparkles
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.life > 0) { p.life -= dt; p.v.y -= 2.4 * dt; p.v.multiplyScalar(1 - dt * 1.6); p.p.addScaledVector(p.v, dt); }
        const k = Math.max(0, p.life / p.max);
        pos[i * 3] = p.p.x; pos[i * 3 + 1] = k > 0 ? p.p.y : -99; pos[i * 3 + 2] = p.p.z;
        col[i * 3] = p.c.r * k; col[i * 3 + 1] = p.c.g * k; col[i * 3 + 2] = p.c.b * k;
      }
      pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
      // counter rolls up
      if (Math.round(shownPearls) !== save.pearls) { shownPearls += (save.pearls - shownPearls) * Math.min(1, dt * 6); if (Math.abs(save.pearls - shownPearls) < 0.5) shownPearls = save.pearls; renderHud(); }
      // requests that are about the house's state
      lastCheck += dt;
      if (live && lastCheck > 0.5) {
        lastCheck = 0; const d = day();
        for (const r of d.list) if (!d.done.includes(r.id) && r.check?.()) { complete(r, lastAt.clone()); break; }
      }
      // Ocean reminds you now and then
      askT -= dt;
      if (playing && askT < 0) { askT = 70; const d = day(), r = d.list.find((x) => !d.done.includes(x.id)); if (r) bubble(r.text + '?'); }
    },
  };
}
