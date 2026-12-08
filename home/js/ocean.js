// Ocean: the house's voice assistant.
// Wake word "hey ocean" (browser speech recognition where available), or type to her.
// Understanding is one swappable function, so a trained model can replace the rules later:
//   window.meow.ocean.setBrain(async (text, ctx) => ({ reply: '...', actions: [{ device: 'lamp', value: true }] }))
import { state, outsideTemp, TIME_LABEL } from './state.js';
import { CAT_NAME } from './cat.js';

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30 };
const numberIn = (t) => {
  const m = t.match(/(\d+(?:[.,]\d)?)/); if (m) return parseFloat(m[1].replace(',', '.'));
  const tw = t.match(/twenty[\s-]?(one|two|three|four|five|six|seven|eight|nine)?/);
  if (tw) return 20 + ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }[tw[1]] ?? 0);
  for (const [w, n] of Object.entries(NUM)) if (t.includes(w)) return n;
  return null;
};

/** The built-in rules: text → { reply, actions } */
export function ruleBrain(raw) {
  const t = raw.toLowerCase().replace(/[^\w\s.,'°-]/g, ' ');
  const has = (...w) => w.some((x) => t.includes(x));
  const on = has(' on', 'turn on', 'switch on', 'lights up') && !has(' off');
  const off = has(' off', 'turn off', 'switch off', 'kill the');
  const acts = [];
  if (has('fairy')) { const v = off ? false : on ? true : !state.fairy; acts.push({ device: 'fairy', value: v }); return { reply: v ? 'fairy lights on ✧' : 'fairy lights off.', actions: acts }; }
  if (has('light', 'lamp')) {
    const v = off ? false : on ? true : !state.lamp;
    if (has('all', 'every')) acts.push({ device: 'fairy', value: v });
    acts.push({ device: 'lamp', value: v });
    return { reply: v ? 'lights on. cozy.' : 'lights off. goodnight-ish.', actions: acts };
  }
  if (has('warmer', 'cold', 'freezing', 'heat', 'heater')) {
    if (off) return { reply: 'heater off.', actions: [{ device: 'mode', value: 'off' }] };
    const target = Math.max(state.target, state.roomTemp + 1.5);
    return { reply: `warming up to ${target.toFixed(1)}°.`, actions: [{ device: 'target', value: target }, { device: 'mode', value: 'heat' }] };
  }
  if (has('cooler', 'hot', 'warm in here', ' ac', 'air con', 'cool')) {
    if (off) return { reply: 'AC off.', actions: [{ device: 'mode', value: 'off' }] };
    const target = Math.min(state.target, state.roomTemp - 1.5);
    return { reply: `cooling down to ${target.toFixed(1)}°.`, actions: [{ device: 'target', value: target }, { device: 'mode', value: 'cool' }] };
  }
  if (has('auto', 'thermostat', 'set it to', 'set the temperature', 'degrees') && numberIn(t) != null) {
    const n = numberIn(t);
    return { reply: `keeping it at ${n}°, on auto.`, actions: [{ device: 'target', value: n }, { device: 'mode', value: 'auto' }] };
  }
  if (has('climate off', 'turn everything off')) return { reply: 'climate off.', actions: [{ device: 'mode', value: 'off' }] };
  if (has('feed', 'food', 'hungry', 'dinner', 'breakfast')) return { reply: `feeding ${CAT_NAME} now. she's already running.`, actions: [{ device: 'feed', value: 1 }] };
  for (const s of ['spring', 'summer', 'autumn', 'fall', 'winter']) if (has(s)) { const v = s === 'fall' ? 'autumn' : s; return { reply: `${v} it is.`, actions: [{ device: 'season', value: v }] }; }
  for (const [k, words] of Object.entries({ morning: ['morning', 'sunrise'], day: ['daytime', 'noon', 'midday'], golden: ['golden', 'sunset', 'evening'], night: ['night', 'dark'] }))
    if (has(...words)) return { reply: `switching to ${TIME_LABEL[k]}.`, actions: [{ device: 'time', value: k }] };
  if (has('play', 'music', 'song', 'record')) {
    if (has('stop', 'pause')) return { reply: 'music paused.', actions: [{ device: 'radio', value: false }] };
    if (has('next', 'skip')) return { reply: 'next one.', actions: [{ device: 'next' }] };
    return { reply: 'putting a record on ♪', actions: [{ device: 'radio', value: true }] };
  }
  if (has('stop', 'pause') && state.radio) return { reply: 'music paused.', actions: [{ device: 'radio', value: false }] };
  if (has('temperature', 'how warm', 'how cold', 'weather')) {
    return { reply: `it's ${state.roomTemp.toFixed(1)}° inside and about ${outsideTemp().toFixed(0)}° outside. ${state.heating ? 'the heater is on.' : state.cooling ? 'the AC is on.' : ''}`, actions: [] };
  }
  if (has(CAT_NAME.toLowerCase(), 'cat', 'kitty')) return { reply: state.hunger < 30 ? `${CAT_NAME} is hungry, want me to feed her?` : `${CAT_NAME} is ${state.hunger > 70 ? 'full and happy' : 'doing fine'}.`, actions: [] };
  for (const [app, words] of Object.entries({ home: ['home app', 'controls'], cam: ['camera', 'house cam'], themes: ['theme', 'wallpaper'], mqtt: ['mqtt', 'log'], esp32: ['esp32', 'wokwi'], about: ['about'] }))
    if (has(...words) && has('open', 'show')) return { reply: `opening ${app === 'cam' ? 'the house cam' : app}.`, actions: [{ device: 'open', value: app }] };
  if (has('hello', 'hi ', 'hey', 'good morning', 'good night')) return { reply: pick(['hi! I\'m here.', 'hello ♡ what can I do?', 'hey you.']), actions: [] };
  if (has('thank')) return { reply: pick(['anytime ♡', 'of course.', 'happy to help.']), actions: [] };
  if (has('who are you', 'your name')) return { reply: 'I\'m Ocean, the voice of this house. one day I\'ll be trained on your voice.', actions: [] };
  return { reply: 'I didn\'t catch that yet. try "lights on", "make it warmer", "feed the cat" or "play music".', actions: [] };
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createOcean({ act, onMessage, onState }) {
  let brain = ruleBrain;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, wakeOn = false, listening = false, awake = false, awakeTimer = null;
  const supported = !!SR;

  function speak(text) {
    try {
      const u = new SpeechSynthesisUtterance(text.replace(/[♡✧♪❄]/g, ''));
      const voices = speechSynthesis.getVoices();
      u.voice = voices.find((v) => /samantha|serena|female|zira|google uk english female/i.test(v.name)) || voices.find((v) => /^en/i.test(v.lang)) || null;
      u.rate = 1.02; u.pitch = 1.12;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch { /* no speech synthesis */ }
  }

  async function handle(text, { voice = false } = {}) {
    if (!text.trim()) return;
    onMessage({ from: 'you', text });
    let out;
    try { out = await brain(text, { state }); } catch (e) { out = { reply: 'my brain hiccuped: ' + e.message, actions: [] }; }
    for (const a of out.actions ?? []) act(a);
    onMessage({ from: 'ocean', text: out.reply });
    if (voice || wakeOn) speak(out.reply);
    return out;
  }

  function setStatus(s) { onState?.({ listening, awake, wakeOn, supported, status: s }); }

  function makeRec(continuous) {
    const r = new SR();
    r.lang = 'en-US'; r.continuous = continuous; r.interimResults = false;
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      const said = res[0].transcript.trim();
      const low = said.toLowerCase();
      const wake = low.match(/\b(hey|hi|okay|ok)?\s*ocean\b[,.!]?\s*(.*)$/);
      if (!continuous) { handle(said, { voice: true }); return; }
      if (wake) {
        const rest = wake[2]?.trim();
        if (rest) handle(rest, { voice: true });
        else { awake = true; onMessage({ from: 'ocean', text: 'yes?' }); speak('yes?'); clearTimeout(awakeTimer); awakeTimer = setTimeout(() => { awake = false; setStatus('listening for "hey ocean"'); }, 7000); setStatus('I\'m listening…'); }
      } else if (awake) { awake = false; handle(said, { voice: true }); }
    };
    r.onerror = (e) => { if (e.error === 'not-allowed') { wakeOn = false; setStatus('microphone blocked'); } };
    r.onend = () => { listening = false; if (continuous && wakeOn) { try { r.start(); listening = true; } catch { /* already started */ } } setStatus(wakeOn ? 'listening for "hey ocean"' : 'idle'); };
    return r;
  }

  return {
    handle, speak, supported,
    setBrain(fn) { brain = fn; },
    resetBrain() { brain = ruleBrain; },
    /** one-shot: listen for a single request */
    talk() {
      if (!supported) { setStatus('voice needs Chrome, Edge or Safari'); return; }
      try { const r = makeRec(false); r.start(); listening = true; setStatus('I\'m listening…'); } catch { /* busy */ }
    },
    setWake(v) {
      wakeOn = v && supported;
      if (!supported) { setStatus('voice needs Chrome, Edge or Safari'); return; }
      if (wakeOn) { rec = makeRec(true); try { rec.start(); listening = true; } catch { /* busy */ } setStatus('listening for "hey ocean"'); }
      else { try { rec?.stop(); } catch { /* */ } setStatus('idle'); }
    },
    get wakeOn() { return wakeOn; },
  };
}
