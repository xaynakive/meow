// The smart home: one shared state, the climate simulation, and Pearl's needs.
// Everything (the 3D house, meow OS, MQTT) reads and writes through here.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const OUTSIDE = { spring: 19, summer: 35, autumn: 13, winter: 3 };
export const TIMES = ['morning', 'day', 'golden', 'night'];
export const TIME_LABEL = { morning: 'morning', day: 'daytime', golden: 'golden hour', night: 'night' };
export const MODES = ['off', 'heat', 'cool', 'auto'];
export const DEADBAND = 0.5;

const saved = (() => { try { return JSON.parse(localStorage.getItem('meow-home') || '{}'); } catch { return {}; } })();

export const state = {
  lamp: saved.lamp ?? true,
  fairy: saved.fairy ?? true,
  mode: saved.mode ?? 'auto',
  target: saved.target ?? 22,
  season: saved.season ?? 'spring',
  time: saved.time ?? 'golden',
  roomTemp: 21,
  humidity: 46,
  heating: false,
  cooling: false,
  hunger: saved.hunger ?? 72,
  lastFed: saved.lastFed ?? null,
  radio: false,
  // the rest of the smart home (simulated devices; they publish over MQTT too)
  doorLocked: saved.doorLocked ?? false, doorOpen: false, porch: saved.porch ?? false,
  vacuum: 'docked', dish: 'idle', sprinkler: false,
  track: 0,
  useBoardSensor: saved.useBoardSensor ?? true,
  board: { online: false, temp: null, humidity: null, heat: null, cool: null, lastSeen: 0 },
  mqtt: 'connecting', // 'connecting' | 'live' | 'demo'
  room: null,         // where Pearl is: null (garden) | 'living' | 'bedroom'
};

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(keys) { for (const fn of listeners) fn(keys); }

export function set(patch) {
  const keys = [];
  for (const [k, v] of Object.entries(patch)) if (state[k] !== v) { state[k] = v; keys.push(k); }
  if (keys.length) { persist(); emit(keys); }
}
function persist() {
  const { lamp, fairy, mode, target, season, time, hunger, lastFed, useBoardSensor, doorLocked, porch } = state;
  try { localStorage.setItem('meow-home', JSON.stringify({ lamp, fairy, mode, target, season, time, hunger, lastFed, useBoardSensor, doorLocked, porch })); } catch { /* private mode */ }
}
export function touch(keys) { emit(keys); }

export const outsideTemp = () => OUTSIDE[state.season] + (state.time === 'night' ? -3 : state.time === 'day' ? 2 : 0);

/**
 * Thermostat rule, shared with the ESP32 sketch:
 * heat runs until the room reaches the target, then waits until it drops DEADBAND below;
 * cool mirrors it; auto picks whichever is needed, with the same dead-band.
 */
export function decide(mode, temp, target, heating, cooling) {
  if (mode === 'off') return { heating: false, cooling: false };
  let h = heating, c = cooling;
  if (mode === 'heat' || mode === 'auto') {
    if (h && temp >= target) h = false;
    else if (!h && temp < target - DEADBAND) h = true;
  } else h = false;
  if (mode === 'cool' || mode === 'auto') {
    if (c && temp <= target) c = false;
    else if (!c && temp > target + DEADBAND) c = true;
  } else c = false;
  if (h && c) c = false;
  return { heating: h, cooling: c };
}

/** True when the real board is feeding us its DHT22 reading. */
export const boardDriving = () => state.useBoardSensor && state.board.online && state.board.temp != null && Date.now() - state.board.lastSeen < 15000;

let acc = 0;
export function tick(dt) {
  acc += dt;
  if (acc < 0.1) return;
  const step = acc; acc = 0;
  const patch = {};
  if (boardDriving()) {
    patch.roomTemp = state.board.temp;
    if (state.board.humidity != null) patch.humidity = state.board.humidity;
    // relays follow the board when it reports them, else our own rule
    const d = decide(state.mode, state.board.temp, state.target, state.heating, state.cooling);
    patch.heating = state.board.heat ?? d.heating;
    patch.cooling = state.board.cool ?? d.cooling;
  } else {
    const out = outsideTemp();
    let T = state.roomTemp;
    T += ((out - T) * 0.018 + (state.heating ? 0.24 : 0) - (state.cooling ? 0.28 : 0)) * step;
    T = Math.round(T * 100) / 100;
    const d = decide(state.mode, T, state.target, state.heating, state.cooling);
    patch.roomTemp = T;
    patch.heating = d.heating;
    patch.cooling = d.cooling;
    const hum = 46 + (state.season === 'summer' ? 10 : state.season === 'winter' ? -8 : 0) - (state.cooling ? 8 : 0) - (state.heating ? 4 : 0);
    patch.humidity = Math.round((state.humidity + (hum - state.humidity) * 0.02 * step * 10) * 10) / 10;
  }
  patch.hunger = Math.max(0, state.hunger - step * 0.28);
  // these change every tick, so skip persisting on each one
  const keys = [];
  for (const [k, v] of Object.entries(patch)) if (state[k] !== v) { state[k] = v; keys.push(k); }
  if (keys.length) emit(keys);
}

/** Pearl's mood (and the cat's tummy), from the house around her. */
export function mood(catName = 'the cat') {
  const t = state.roomTemp;
  const inside = !!state.room;
  if (state.hunger < 25) return { key: 'hungry', icon: '🍽', label: `${catName} is hungry`, line: `${catName} keeps meowing at her bowl… time to feed her?` };
  if (inside && t < 17) return { key: 'cold', icon: '❄️', label: 'chilly', line: 'brr… it\'s so cold in here. heater?' };
  if (inside && t > 27) return { key: 'hot', icon: '💧', label: 'too warm', line: 'phew, it\'s hot. the AC please?' };
  const dark = state.time === 'night' && !state.lamp && !state.fairy;
  if (inside && dark) return { key: 'sleepy', icon: 'zzz', label: 'sleepy', line: 'lights off… *yawn* bedtime.' };
  if (state.lastFed && Date.now() - state.lastFed < 20000) return { key: 'fed', icon: '♥', label: `${catName} is full`, line: '' };
  return { key: 'happy', icon: '', label: 'cozy', line: '' };
}
