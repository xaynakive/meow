// Pearl's senses: the house's eyes and ears, inside Ocean OS.
//  • Eyes (Computer Vision): the smart cat flap. A MobileNetV2 CNN (exported to ONNX) runs in the
//    browser on the door-cam photo and opens the flap only for Pearl.
//  • Ears (Deep Learning): the meow translator. A CNN on mel spectrograms says whether a meow
//    sounds hungry, alone or being brushed (scores made with that cat held out of training).
// Both act on the real smart home: a hungry meow runs the ESP32 feeder over MQTT, a lonely one
// turns on the lamp and the record player, and the cat flap reports to Ocean and the feed.
import { ICON } from './hub.js';

const BASE = 'senses/';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (v) => `${Math.round(v * 100)}%`;
const MEANING = { brushing: 'being brushed', hungry: 'hungry', alone: 'lonely' };

export function createSenses({ root, command, setRadio, notify, message, speak, sfx }) {
  root.innerHTML = `
    <div class="sn-part">
      <div class="sn-h">${ICON.cam}<b>cat flap</b><span>computer vision · runs on your device</span></div>
      <div class="sn-door"><img alt="cat flap camera"><span class="sn-rec"><i></i>CAT FLAP</span><span class="sn-scan"></span><div class="sn-verdict" aria-live="polite"></div></div>
      <div class="sn-strip" aria-label="visitors at the cat flap"></div>
      <div class="sn-bars sn-cvbars"></div>
    </div>
    <div class="sn-part">
      <div class="sn-h">${ICON.mic}<b>meow translator</b><span>deep learning · house mic</span></div>
      <div class="sn-clips"></div>
      <div class="sn-bars sn-dlbars"></div>
    </div>
    <p class="sn-foot">Smart cat flap: 86% on 420 unseen photos. Meow translator: 55% on cats it never heard (guessing is 33%).</p>`;
  const $ = (s) => root.querySelector(s);
  let photos, meows, session, loading = null, audio = null;
  const flap = { open: false, last: null, at: null };

  function bars(el, names, probs, n) {
    const order = probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, n);
    el.innerHTML = order.map(([p, i], k) => `<div class="sn-bar${k === 0 ? ' top' : ''}"><span>${esc(names[i])}</span><i><b style="width:0" data-w="${p}"></b></i><span>${pct(p)}</span></div>`).join('');
    requestAnimationFrame(() => el.querySelectorAll('b').forEach((b) => (b.style.width = `${b.dataset.w * 100}%`)));
  }

  // ---------------- data + model (loaded the first time the tab opens)
  function loadScript(src) { return new Promise((ok, no) => { if (window.ort) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
  function load() {
    if (loading) return loading;
    loading = (async () => {
      [photos, meows] = await Promise.all([fetch(BASE + 'photos.json').then((r) => r.json()), fetch(BASE + 'meows.json').then((r) => r.json())]);
      buildStrip(); buildClips();
      $('.sn-door img').src = BASE + photos.photos[0].file;
      $('.sn-verdict').className = 'sn-verdict show wait'; $('.sn-verdict').innerHTML = 'waking up the cat flap…<small>loading the vision model</small>';
      try {
        await loadScript(BASE + 'ort/ort.wasm.min.js');
        ort.env.wasm.wasmPaths = new URL(BASE + 'ort/', location.href).href;
        ort.env.wasm.numThreads = 1;
        const m = await fetch(BASE + 'model/smart_cat_flap.onnx.json').then((r) => r.json());   // ONNX bytes, base64 in JSON
        const bin = atob(m.data), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
        $('.sn-verdict').className = 'sn-verdict';
        message({ from: 'ocean', text: 'my eyes are on ♡ I can see the cat flap now. pick a visitor, or snap a photo of any cat.' });
      } catch (err) {
        console.log(err);
        $('.sn-verdict').className = 'sn-verdict show no'; $('.sn-verdict').innerHTML = 'the cat flap camera couldn\'t start<small>this browser blocked the vision model</small>';
      }
    })();
    return loading;
  }

  // ---------------- eyes: smart cat flap
  async function classify(img) {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, 160, 160);                                   // squash to 160x160, same as training
    const px = g.getImageData(0, 0, 160, 160).data, x = new Float32Array(160 * 160 * 3);
    for (let i = 0, j = 0; i < px.length; i += 4) { x[j++] = px[i]; x[j++] = px[i + 1]; x[j++] = px[i + 2]; }
    const out = await session.run({ image: new ort.Tensor('float32', x, [1, 160, 160, 3]) });
    return Array.from(Object.values(out)[0].data);
  }
  async function visit(src, truth) {
    await load();
    const img = $('.sn-door img'), v = $('.sn-verdict'), door = $('.sn-door');
    v.className = 'sn-verdict'; img.src = src; await img.decode().catch(() => {});
    if (!session) return;
    door.classList.add('busy');
    const [probs] = await Promise.all([classify(img), new Promise((r) => setTimeout(r, 650))]);
    door.classList.remove('busy');
    const C = photos.classes, r = C.indexOf(photos.resident), top = probs.indexOf(Math.max(...probs));
    const ok = probs[r] >= photos.threshold;
    const who = top === r ? 'a cat that looks like Pearl' : C[top] === 'dog' ? 'a dog' : `a ${C[top]} cat`;
    flap.open = ok; flap.last = ok ? 'Pearl' : who; flap.at = new Date();
    door.classList.toggle('open', ok);
    v.className = `sn-verdict show ${ok ? 'ok' : 'no'}`;
    v.innerHTML = ok ? `welcome home, Pearl<small>${pct(probs[r])} sure it's her · flap open</small>` : `flap stays shut<small>looks like ${esc(who)} · ${pct(probs[r])} Pearl</small>`;
    bars($('.sn-cvbars'), C.map((c) => (c === photos.resident ? 'Pearl (Ragdoll)' : c)), probs, 3);
    const line = ok ? `Pearl's at the cat flap. opening it for her ♡` : `someone's at the cat flap: ${who}. keeping it shut.`;
    message({ from: 'ocean', text: line }); speak?.(line);
    notify({ icon: ok ? 'unlock' : 'lock', text: ok ? 'Cat flap opened for Pearl' : `Cat flap kept shut · ${who}` });
    sfx(ok ? 'open' : 'click');
    if (ok) { clearTimeout(flap.t); flap.t = setTimeout(() => { flap.open = false; door.classList.remove('open'); }, 8000); }
    if (truth && truth !== (top === r ? photos.resident : C[top])) message({ from: 'ocean', text: `(honest note: that one was really a ${truth === photos.resident ? 'Ragdoll' : truth}. I got it wrong.)` });
  }
  function buildStrip() {
    $('.sn-strip').innerHTML = photos.photos.map((p, i) => `<button data-i="${i}" aria-label="visitor ${i + 1}"><img src="${BASE + esc(p.file)}" alt="" loading="lazy"></button>`).join('')
      + `<label class="sn-snap">${ICON.cam}<span>snap</span><input type="file" accept="image/*" capture="environment" hidden></label>`;
    $('.sn-strip').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      root.querySelectorAll('.sn-strip button').forEach((x) => x.classList.toggle('on', x === b));
      const p = photos.photos[+b.dataset.i]; visit(BASE + p.file, p.true);
    });
    $('.sn-snap input').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      root.querySelectorAll('.sn-strip button').forEach((x) => x.classList.remove('on'));
      visit(URL.createObjectURL(f));
    });
  }

  // ---------------- ears: meow translator → real smart-home actions
  function buildClips() {
    const C = meows.classes;
    $('.sn-clips').innerHTML = meows.clips.map((m, i) => {
      const pred = C[m.probs.indexOf(Math.max(...m.probs))];
      return `<button class="sn-clip" data-i="${i}"><span class="sn-play">${ICON.play}</span><span class="sn-ct">meow ${i + 1}<small>cat ${esc(m.cat)} · recorded while ${esc(MEANING[m.true] === 'lonely' ? 'alone' : MEANING[m.true])}</small></span><span class="sn-tag ${pred === m.true ? 'hit' : 'miss'}">${pred === m.true ? 'right' : 'missed'}</span></button>`;
    }).join('');
    $('.sn-clips').addEventListener('click', (e) => {
      const b = e.target.closest('.sn-clip'); if (!b) return;
      root.querySelectorAll('.sn-clip').forEach((x) => x.classList.toggle('on', x === b));
      const m = meows.clips[+b.dataset.i];
      try { audio?.pause(); audio = new Audio(BASE + m.file); audio.play().catch(() => {}); } catch {}
      bars($('.sn-dlbars'), C.map((c) => MEANING[c]), m.probs, 3);
      hear(C[m.probs.indexOf(Math.max(...m.probs))], Math.max(...m.probs));
    });
  }
  function hear(what, p) {
    let line;
    if (what === 'hungry') { line = `that meow sounds hungry (${pct(p)}). running the feeder ♡`; command('feed', 1); notify({ icon: 'bowl', text: 'Hungry meow · feeder ran' }); }
    else if (what === 'alone') { line = `that meow sounds lonely (${pct(p)}). lamp on and some soft music.`; command('lamp', true); setRadio(true); notify({ icon: 'note', text: 'Lonely meow · lamp + music on' }); }
    else { line = `that sounds like a brushing meow (${pct(p)}). logging a grooming session.`; notify({ icon: 'spark', text: 'Brushing meow · grooming logged' }); }
    setTimeout(() => { message({ from: 'ocean', text: line }); speak?.(line); }, 450);
  }

  return { load, flap };
}
