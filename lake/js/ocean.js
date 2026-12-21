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
  if (has('cat flap', 'catflap', 'meow', 'senses', 'pearl at')) return { reply: 'opening my senses ♡ the cat flap camera and the meow translator.', actions: [{ device: 'senses', value: 'open' }] };
  if (has('porch')) { const v = off ? false : on ? true : !state.porch; return { reply: v ? 'porch light on ✧' : 'porch light off.', actions: [{ device: 'porch', value: v }] }; }
  if (has('vacuum', 'clean the house', 'hoover')) { const v = !has('stop', 'dock', 'home'); return { reply: v ? 'vacuum is on its way ✧' : 'sending the vacuum home.', actions: [{ device: 'vacuum', value: v }] }; }
  if (has('dish')) return { reply: 'dishwasher on, eco cycle.', actions: [{ device: 'dishwasher', value: true }] };
  if (has('sprinkler', 'water the garden', 'garden')) { const v = !off; return { reply: v ? 'watering the garden ✧' : 'sprinklers off.', actions: [{ device: 'sprinkler', value: v }] }; }
  if (has('lock up', 'lock the door', 'lock')) return { reply: has('unlock') ? 'door unlocked.' : 'locked up tight ♡', actions: [{ device: 'door', value: has('unlock') ? 'unlock' : 'lock' }] };
  if (has('open the door', 'let them in')) return { reply: 'opening the front door.', actions: [{ device: 'door', value: 'open' }, { device: 'camera', value: 'porch' }] };
  if (has('close the door')) return { reply: 'door closed.', actions: [{ device: 'door', value: 'close' }] };
  if (has('who', 'door', 'mail', 'package')) return { reply: 'let me show you the porch cam.', actions: [{ device: 'camera', value: 'porch' }] };
  if (has('goodnight', 'good night', 'sleep', 'bed')) return { reply: 'goodnight, Xayna ♡ locking up and dimming the house.', actions: [{ device: 'lamp', value: false }, { device: 'fairy', value: true }, { device: 'door', value: 'lock' }, { device: 'porch', value: true }, { device: 'time', value: 'night' }] };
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

// ---------------------------------------------------------------- the AI brain (Claude, through the page's capabilities)
const DEVICES = {
  lamp: (v) => typeof v === 'boolean' ? v : null,
  fairy: (v) => typeof v === 'boolean' ? v : null,
  mode: (v) => ['off', 'heat', 'cool', 'auto'].includes(v) ? v : null,
  target: (v) => Number.isFinite(+v) ? Math.max(16, Math.min(30, +v)) : null,
  feed: () => 1,
  season: (v) => ['spring', 'summer', 'autumn', 'winter'].includes(v) ? v : null,
  time: (v) => ['morning', 'day', 'golden', 'night'].includes(v) ? v : null,
  radio: (v) => typeof v === 'boolean' ? v : null,
  next: () => true,
  door: (v) => ['lock', 'unlock', 'open', 'close'].includes(v) ? v : null,
  porch: (v) => typeof v === 'boolean' ? v : null,
  vacuum: (v) => typeof v === 'boolean' ? v : null,
  dishwasher: (v) => typeof v === 'boolean' ? v : null,
  sprinkler: (v) => typeof v === 'boolean' ? v : null,
  senses: (v) => (v === 'open' ? v : null),
  camera: (v) => ['porch', 'living', 'kitchen', 'bedroom', 'utility', 'lake'].includes(v) ? v : null,
};
let extraContext = () => ({});
function houseSnapshot() {
  return {
    lights: state.lamp ? 'on' : 'off', fairy_lights: state.fairy ? 'on' : 'off',
    climate_mode: state.mode, target_c: state.target, room_c: +state.roomTemp.toFixed(1), outside_c: Math.round(outsideTemp()),
    heater: state.heating ? 'running' : 'idle', ac: state.cooling ? 'running' : 'idle',
    pearl_fullness_pct: Math.round(state.hunger), season: state.season, time_of_day: TIME_LABEL[state.time],
    record_player: state.radio ? 'playing' : 'off', esp32_link: state.mqtt === 'live' ? 'live over MQTT' : 'demo mode',
    front_door: `${state.doorOpen ? 'open' : 'closed'}, ${state.doorLocked ? 'locked' : 'unlocked'}`, porch_light: state.porch ? 'on' : 'off',
    robot_vacuum: state.vacuum, dishwasher: state.dish, sprinklers: state.sprinkler ? 'on' : 'off',
    ...extraContext(),
  };
}
function aiPrompt(text, history) {
  return `You are Ocean, a tiny white robot hamster with a pearl earpiece and a glowing heart light. You run a smart cottage on a lake in the Swiss mountains for Xayna (a girl in a black dress), who lives there with Pearl, her white cat.
You control real devices: every action you choose is sent over MQTT to an ESP32 (LEDs for the lights, relays for heater/AC with a DHT22 thermostat, a servo that feeds Pearl).

Personality: warm, playful, a little cheeky, devoted to Xayna. Speak in lowercase. Keep replies SHORT: one or two sentences, at most one of these: ♡ ✧ ♪. Your reply is also spoken aloud, so write it to be heard.

The house right now:
${JSON.stringify(houseSnapshot())}

Actions you can take (only when asked or clearly implied; several at once is fine, e.g. "goodnight" can dim lights, switch fairy lights on and set the time to night):
- {"device":"lamp","value":true|false}
- {"device":"fairy","value":true|false}
- {"device":"mode","value":"off"|"heat"|"cool"|"auto"}
- {"device":"target","value":16-30}   (°C; pair with a mode when she's cold or hot)
- {"device":"feed","value":1}   (drops food for Pearl)
- {"device":"season","value":"spring"|"summer"|"autumn"|"winter"}
- {"device":"time","value":"morning"|"day"|"golden"|"night"}
- {"device":"radio","value":true|false}   (record player)
- {"device":"next"}   (next song)
- {"device":"door","value":"lock"|"unlock"|"open"|"close"}   (smart lock + front door)
- {"device":"porch","value":true|false}   (porch light)
- {"device":"vacuum","value":true|false}   (robot vacuum: true = clean the house, false = go back to its dock)
- {"device":"dishwasher","value":true|false}
- {"device":"sprinkler","value":true|false}   (garden sprinklers)
- {"device":"senses","value":"open"}   (opens Pearl's senses: the smart cat flap camera and the meow translator)
- {"device":"camera","value":"porch"|"living"|"kitchen"|"bedroom"|"utility"|"lake"}   (shows that house cam in Ocean OS; use it when she asks to see something)
If she asks about the house (or who came by, or what happened), answer from the state and recent_activity above. If she chats about anything else, answer kindly and in character, with no actions. Never invent devices.

${history.length ? `Recent conversation:\n${history.map((m) => `${m.from === 'you' ? 'Xayna' : 'Ocean'}: ${m.text}`).join('\n')}\n\n` : ''}Xayna says: ${JSON.stringify(text)}

Answer with ONLY a JSON object: {"reply": "...", "actions": [ ... ]}`;
}
function cleanActions(list) {
  const out = [];
  for (const a of Array.isArray(list) ? list : []) {
    const check = DEVICES[a?.device]; if (!check) continue;
    const v = check(a.value); if (v === null) continue;
    out.push({ device: a.device, value: v });
  }
  return out;
}

export function createOcean({ act, onMessage, onState, context }) {
  if (context) extraContext = context;
  let brain = ruleBrain;
  // Claude-powered pieces, when this page runs inside Claude (sample = the brain, dictation = ears, tts = voice)
  let sample = null, dict = null, tts = null, ai = false;
  const history = [];
  const use = (n) => (window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
  use('sample').then((x) => { sample = x; if (x) { ai = true; brain = aiBrain; setStatus('idle'); } });
  use('dictation').then((x) => { dict = x; if (x) wireDictation(); setStatus('idle'); });
  use('tts').then((x) => { tts = x; });
  async function aiBrain(text) {
    const prompt = aiPrompt(text, history.slice(-6));
    let out;
    try {
      out = sample.json ? await sample.json(prompt, { modelTier: 'quick', cache: false }) : JSON.parse((await sample(prompt, { modelTier: 'quick', cache: false })).text.replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
    } catch (e) {
      if (e?.code === 'not_granted') { ai = false; brain = ruleBrain; }
      return ruleBrain(text); // never leave her without an answer
    }
    const reply = String(out?.reply || '').slice(0, 400) || 'done ♡';
    return { reply, actions: cleanActions(out?.actions) };
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, wakeOn = false, listening = false, awake = false, awakeTimer = null;
  const supported = !!SR;

  function speak(text) {
    const clean = text.replace(/[♡✧♪❄]/g, '').trim(); if (!clean) return;
    if (tts) { tts.speak(clean, { voice: 'airy', rate: 1.05 }).catch(() => {}); return; }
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
    history.push({ from: 'you', text });
    let out;
    if (ai) setStatus('thinking…');
    try { out = await brain(text, { state }); } catch (e) { out = { reply: 'my brain hiccuped: ' + e.message, actions: [] }; }
    for (const a of out.actions ?? []) act(a);
    onMessage({ from: 'ocean', text: out.reply });
    history.push({ from: 'ocean', text: out.reply }); if (history.length > 20) history.splice(0, history.length - 20);
    if (ai) setStatus('idle');
    if (voice || wakeOn || tts) speak(out.reply);
    return out;
  }

  function setStatus(s) { onState?.({ listening, awake, wakeOn, supported: !!SR || !!dict, ai, status: s }); }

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

  // dictation (Claude's speech-to-text): one request per tap of the mic
  let heard = '', dictating = false;
  function wireDictation() {
    dict.onPartial(({ text }) => setStatus(`hearing: ${text}`));
    dict.onFinal(({ text }) => { heard = (heard + ' ' + text).trim(); clearTimeout(stopT); stopT = setTimeout(() => { if (dictating) dict.stop().catch(() => {}); }, 1400); });
    dict.onState(({ state: st }) => {
      if (st === 'listening') { dictating = true; listening = true; setStatus('I\'m listening…'); return; }
      if (dictating && st === 'idle') {
        dictating = false; listening = false;
        const said = heard.replace(/^(hey|hi|okay|ok)?\s*ocean[,.!]?\s*/i, '').trim(); heard = '';
        if (said) handle(said, { voice: true }); else setStatus('idle');
      }
    });
  }
  let stopT = null;

  return {
    handle, speak,
    get supported() { return !!SR || !!dict; },
    get ai() { return ai; },
    setBrain(fn) { brain = fn; },
    resetBrain() { brain = ruleBrain; },
    /** one-shot: listen for a single request */
    talk() {
      if (dict) {
        if (dictating) { dict.stop().catch(() => {}); return; }
        heard = ''; tts?.stop?.();
        dict.start().catch((e) => setStatus(e?.code === 'not_granted' ? 'microphone not allowed' : 'tap the mic again'));
        clearTimeout(stopT); stopT = setTimeout(() => { if (dictating) dict.stop().catch(() => {}); }, 9000);
        return;
      }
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
