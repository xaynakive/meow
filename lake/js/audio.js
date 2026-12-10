// All sound is synthesized: sea + birds ambience, footsteps, UI clicks, and an original
// music-box radio that composes gentle pentatonic tunes on the fly.
export function createAudio() {
  let ctx = null, master = null, amb = null, music = null;
  let enabled = true;
  let outdoor = 1;
  let radioOn = false, track = 0, radioTimer = null;
  const TRACKS = ['seed song', 'sea breeze waltz', 'pink roof lullaby', 'golden hour loop'];

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.gain.value = enabled ? 0.8 : 0; master.connect(ctx.destination);
    amb = ctx.createGain(); amb.gain.value = 0.0; amb.connect(master);
    music = ctx.createGain(); music.gain.value = 0.32; music.connect(master);
    // sea: filtered noise with a slow swell
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * 0.04) * 0.985; d[i] = last * 3; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const swell = ctx.createGain(); swell.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 0.35;
    lfo.connect(lfoAmt); lfoAmt.connect(swell.gain); lfo.start();
    src.connect(lp); lp.connect(swell); swell.connect(amb); src.start();
    amb.gain.setTargetAtTime(0.5, ctx.currentTime, 2);
    scheduleBird();
  }

  function scheduleBird() {
    if (!ctx) return;
    setTimeout(() => { if (outdoor > 0.5 && enabled) chirp(); scheduleBird(); }, 2500 + Math.random() * 6000);
  }
  // soft water lapping at the shore (replaces the old bird chirps, which sounded like squeaks)
  function chirp() {
    const t = ctx.currentTime, len = 1.6, b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const s = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * s / len) ** 2; }
    const src = ctx.createBufferSource(); src.buffer = b;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(260 + Math.random() * 200, t); lp.frequency.linearRampToValueAtTime(520, t + len * 0.4); lp.frequency.linearRampToValueAtTime(220, t + len);
    const g = ctx.createGain(); g.gain.value = 0.06 + Math.random() * 0.04;
    src.connect(lp); lp.connect(g); g.connect(master); src.start(t);
  }


  function tone(freq, dur, { type = 'sine', vol = 0.1, at = 0, dest } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest ?? master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, { freq = 1200, vol = 0.08, q = 1 } = {}) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const b = ctx.createBuffer(1, len, ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }

  const sfx = {
    click() { tone(880, 0.06, { type: 'square', vol: 0.03 }); tone(1320, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); },
    beep() { tone(1046, 0.08, { vol: 0.06 }); tone(1568, 0.1, { vol: 0.05, at: 0.08 }); },
    feed() { for (let i = 0; i < 6; i++) noise(0.05, { freq: 2500 + Math.random() * 2000, vol: 0.06, q: 4 }); tone(660, 0.1, { vol: 0.05, at: 0.2 }); tone(990, 0.15, { vol: 0.05, at: 0.3 }); },
    step(indoor) { noise(0.06, { freq: indoor ? 500 : 900, vol: indoor ? 0.05 : 0.04, q: 0.8 }); },
    hop() { tone(520, 0.12, { vol: 0.05 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
    land() { noise(0.08, { freq: 300, vol: 0.08 }); },
    open() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, { vol: 0.05, at: i * 0.06 })); },
    close() { [784, 659, 523].forEach((f, i) => tone(f, 0.2, { vol: 0.04, at: i * 0.05 })); },
    wheel() { for (let i = 0; i < 16; i++) tone(300 + (i % 2) * 40, 0.05, { type: 'triangle', vol: 0.02, at: i * 0.18 }); },
    ui() { tone(1200, 0.04, { vol: 0.03 }); },
    doorbell() { tone(659, 0.9, { type: 'sine', vol: 0.09 }); tone(1318, 0.6, { vol: 0.02 }); tone(523, 1.2, { type: 'sine', vol: 0.09, at: 0.45 }); tone(1046, 0.8, { vol: 0.02, at: 0.45 }); },
    notify() { tone(1318, 0.18, { vol: 0.04 }); tone(1760, 0.3, { vol: 0.035, at: 0.09 }); },
    unlock() { noise(0.05, { freq: 3000, vol: 0.06, q: 3 }); tone(880, 0.06, { type: 'square', vol: 0.02, at: 0.05 }); noise(0.07, { freq: 1800, vol: 0.06, q: 3 }); },
    robo() { tone(784, 0.08, { type: 'triangle', vol: 0.04 }); tone(1046, 0.08, { type: 'triangle', vol: 0.04, at: 0.09 }); tone(1568, 0.14, { type: 'triangle', vol: 0.04, at: 0.18 }); },
    chime() { [1046, 1318, 1568, 2093, 2637].forEach((f, i) => { tone(f, 0.9, { vol: 0.045, at: i * 0.07 }); tone(f * 2.01, 0.5, { vol: 0.012, at: i * 0.07 + 0.01 }); }); noise(0.5, { freq: 7000, vol: 0.02, q: 2 }); },
    coin() { tone(1568, 0.08, { type: 'triangle', vol: 0.05 }); tone(2093, 0.22, { type: 'triangle', vol: 0.05, at: 0.07 }); },
    fanfare() { [[523, 0], [659, 0.1], [784, 0.2], [1046, 0.32], [784, 0.46], [1046, 0.56]].forEach(([f, at]) => { tone(f, 0.35, { type: 'triangle', vol: 0.05, at }); tone(f / 2, 0.35, { vol: 0.03, at }); }); },
    meow() {
      if (!ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(780, t + 0.18); o.frequency.exponentialRampToValueAtTime(430, t + 0.55);
      f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + 0.2); f.frequency.linearRampToValueAtTime(800, t + 0.55);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.62);
    },
    purr() {
      if (!ctx) return;
      const t = ctx.currentTime, len = 2.6, b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const s = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(s * Math.PI * 2 * 24)) * Math.min(1, s * 3, (len - s) * 2); }
      const src = ctx.createBufferSource(); src.buffer = b;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      const g = ctx.createGain(); g.gain.value = 0.5;
      src.connect(lp); lp.connect(g); g.connect(master); src.start(t);
    },
    yawn() { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime; o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g); g.connect(master); o.start(); o.stop(t + 1); },
  };

  // ---- music box radio ----
  const SCALES = [
    [0, 2, 4, 7, 9, 12, 14, 16],      // major pentatonic
    [0, 3, 5, 7, 10, 12, 15, 17],     // minor pentatonic
    [0, 2, 4, 7, 9, 12, 14, 16],
    [0, 2, 5, 7, 9, 12, 14, 17],
  ];
  const ROOTS = [72, 69, 67, 70];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function playBar(bar) {
    const scale = SCALES[track % 4], root = ROOTS[track % 4];
    const beat = track === 1 ? 0.42 : 0.36;
    const seed = (track + 1) * 97 + (bar % 8) * 13;
    let s = seed;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const chord = [0, 5, 3, 4][bar % 4];
    // bass
    tone(mtof(root - 24 + scale[chord % 5]), beat * 3.5, { type: 'triangle', vol: 0.07, dest: music });
    const steps = track === 1 ? 6 : 8;
    let idx = chord;
    for (let i = 0; i < steps; i++) {
      if (r() < 0.18 && i % 2) continue;
      idx = Math.max(0, Math.min(scale.length - 1, idx + Math.round((r() - 0.5) * 3)));
      const f = mtof(root + scale[idx]);
      tone(f, 0.9, { type: 'sine', vol: 0.06, at: i * beat * 0.5, dest: music });
      tone(f * 2, 0.4, { type: 'sine', vol: 0.015, at: i * beat * 0.5, dest: music });
    }
    return beat * 4;
  }
  function startRadio() {
    if (!ctx) return;
    let bar = 0;
    const loop = () => { if (!radioOn) return; const len = playBar(bar++); radioTimer = setTimeout(loop, len * 1000); };
    loop();
  }

  return {
    init, sfx,
    setEnabled(v) { enabled = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.1); },
    get enabled() { return enabled; },
    setOutdoor(v) { outdoor = v; if (amb) amb.gain.setTargetAtTime(0.12 + v * 0.42, ctx.currentTime, 0.6); },
    setRadio(on) { radioOn = on; clearTimeout(radioTimer); if (on) startRadio(); },
    nextTrack() { track = (track + 1) % TRACKS.length; if (radioOn) { clearTimeout(radioTimer); startRadio(); } return TRACKS[track]; },
    prevTrack() { track = (track + TRACKS.length - 1) % TRACKS.length; if (radioOn) { clearTimeout(radioTimer); startRadio(); } return TRACKS[track]; },
    get trackName() { return TRACKS[track]; },
    get track() { return track; },
  };
}
