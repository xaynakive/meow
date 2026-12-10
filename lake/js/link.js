// MQTT link between the browser and the ESP32 (via broker.hivemq.com).
// Commands: meow/xayna7i/cmd/<device>   State: meow/xayna7i/state/<device>
// If the broker can't be reached, the game keeps working in demo mode and the log
// says what the ESP32 would have done.
import { state, set, touch } from './state.js';

export const BROKER_WS = 'wss://broker.hivemq.com:8884/mqtt';
export const BROKER_TCP = 'broker.hivemq.com:1883';
export const BASE = 'meow/xayna7i';

const log = [];
const logListeners = new Set();
export const getLog = () => log;
export function onLog(fn) { logListeners.add(fn); return () => logListeners.delete(fn); }
function addLog(dir, topic, payload, note = '') {
  const entry = { t: new Date(), dir, topic, payload: String(payload), note };
  log.push(entry);
  if (log.length > 300) log.shift();
  for (const fn of logListeners) fn(entry);
}

let client = null;
let demoTimer = null;

function goDemo(reason) {
  if (state.mqtt === 'demo') return;
  set({ mqtt: 'demo' });
  addLog('sys', '—', reason, 'demo mode: commands are simulated locally');
}

export function connect() {
  if (typeof window.mqtt === 'undefined') {
    // the library may still be loading (it's deferred); give it a moment
    let tries = 0;
    const wait = setInterval(() => {
      if (typeof window.mqtt !== 'undefined') { clearInterval(wait); connect(); }
      else if (++tries > 20) { clearInterval(wait); goDemo('mqtt.js could not be loaded'); }
    }, 250);
    return;
  }
  addLog('sys', BROKER_WS, 'connecting…');
  try {
    client = window.mqtt.connect(BROKER_WS, {
      clientId: 'meow-home-' + Math.random().toString(16).slice(2, 10),
      clean: true, connectTimeout: 6000, reconnectPeriod: 8000, keepalive: 30,
    });
  } catch (e) { goDemo(String(e.message || e)); return; }
  demoTimer = setTimeout(() => { if (state.mqtt !== 'live') goDemo('broker did not answer in time'); }, 8000);
  client.on('connect', () => {
    clearTimeout(demoTimer);
    set({ mqtt: 'live' });
    addLog('sys', BROKER_WS, 'connected');
    client.subscribe(`${BASE}/state/#`, { qos: 0 });
    // tell the board what the house currently wants
    publishAll();
  });
  client.on('message', (topic, buf) => onMessage(topic, buf.toString()));
  client.on('error', (e) => addLog('sys', '—', 'error: ' + (e?.message || e)));
  client.on('close', () => { if (state.mqtt === 'live') { set({ mqtt: 'connecting' }); addLog('sys', '—', 'connection closed, retrying'); } });
  client.on('offline', () => { if (state.mqtt !== 'live') goDemo('browser is offline or the broker is blocked'); });
}

function onMessage(topic, payload) {
  addLog('in', topic, payload);
  const key = topic.slice(`${BASE}/state/`.length);
  const b = { ...state.board, lastSeen: Date.now() };
  const onoff = (v) => v === 'on' || v === '1' || v === 'true';
  switch (key) {
    case 'online': b.online = payload === '1'; break;
    case 'temp': b.temp = parseFloat(payload); b.online = true; break;
    case 'humidity': b.humidity = parseFloat(payload); break;
    case 'heat': b.heat = onoff(payload); break;
    case 'cool': b.cool = onoff(payload); break;
    default: break;
  }
  state.board = b;
  touch(['board']);
}

function publish(device, value) {
  const topic = `${BASE}/cmd/${device}`;
  if (state.mqtt === 'live' && client?.connected) {
    client.publish(topic, String(value), { qos: 0, retain: device !== 'feed' });
    addLog('out', topic, value);
  } else {
    addLog('out', topic, value, demoNote(device, value));
  }
}

function demoNote(device, v) {
  const onoff = v === 'on' ? 'on' : 'off';
  switch (device) {
    case 'lamp': return `ESP32 would turn the yellow LED (GPIO 25) ${onoff}`;
    case 'fairy': return `ESP32 would turn the pink LED (GPIO 26) ${onoff}`;
    case 'mode': return `ESP32 would switch climate to ${v} and drive the red/blue relay LEDs (GPIO 27/14) from its DHT22`;
    case 'target': return `ESP32 would aim for ${v}°C`;
    case 'season': return `ESP32 would note the season: ${v}`;
    case 'feed': return 'ESP32 would sweep the servo (GPIO 13) 0°→90°→0° to drop food';
    case 'door': return `smart lock: ${v}`;
    case 'porch': return `porch light relay ${onoff}`;
    case 'vacuum': return `robot vacuum: ${v}`;
    case 'dishwasher': return `dishwasher: ${v}`;
    case 'sprinkler': return `garden valve ${onoff}`;
    default: return '';
  }
}

function publishAll() {
  publish('lamp', state.lamp ? 'on' : 'off');
  publish('fairy', state.fairy ? 'on' : 'off');
  publish('mode', state.mode);
  publish('target', state.target.toFixed(1));
  publish('season', state.season);
}

/** The one way to change a device: updates the house and tells the board. */
export function command(device, value) {
  switch (device) {
    case 'lamp': set({ lamp: !!value }); publish('lamp', value ? 'on' : 'off'); break;
    case 'fairy': set({ fairy: !!value }); publish('fairy', value ? 'on' : 'off'); break;
    case 'mode': set({ mode: value }); publish('mode', value); break;
    case 'target': {
      const t = Math.max(16, Math.min(30, Math.round(value * 2) / 2));
      set({ target: t }); publish('target', t.toFixed(1)); break;
    }
    case 'season': set({ season: value }); publish('season', value); break;
    case 'feed': set({ hunger: 100, lastFed: Date.now() }); publish('feed', '1'); break;
    case 'door':
      if (value === 'lock') set({ doorLocked: true, doorOpen: false });
      else if (value === 'unlock') set({ doorLocked: false });
      else if (value === 'open') set({ doorLocked: false, doorOpen: true });
      else if (value === 'close') set({ doorOpen: false });
      else break;
      publish('door', value); break;
    case 'porch': set({ porch: !!value }); publish('porch', value ? 'on' : 'off'); break;
    case 'vacuum': set({ vacuum: value ? 'cleaning' : (state.vacuum === 'docked' ? 'docked' : 'returning') }); publish('vacuum', value ? 'start' : 'dock'); break;
    case 'dishwasher': set({ dish: value ? 'washing' : 'idle' }); publish('dishwasher', value ? 'start' : 'stop'); break;
    case 'sprinkler': set({ sprinkler: !!value }); publish('sprinkler', value ? 'on' : 'off'); break;
    default: break;
  }
}

/** Lets the log show house-only changes (time of day, radio) that never go to the board. */
export function note(text) { addLog('sys', '—', text); }
