// Sky: painterly gradient with streaky clouds, sun, crescent moon and stars (one shader),
// plus sun/hemisphere/ambient light, fog, 2 s blends between times of day, falling petals/leaves/snow and fireflies.
import * as THREE from 'three';
import { spriteTexture } from './textures.js';

const PRESETS = {
  golden: { zen: '#2b2763', mid: '#8e4a8f', hor: '#ff9259', glow: '#ffd27a', cLit: '#ffb27c', cShade: '#6e3f86', sun: '#ffb35a', hemiSky: '#e8a7c2', hemiGround: '#3c2f6e', amb: '#9a78c4', fog: '#e48a72', water: '#1c2659', tint: '#ffe0c0', elev: 3, az: -18, sunI: 2.6, hemiI: 0.8, ambI: 0.5, stars: 0, clouds: 1 },
  morning: { zen: '#6f7fd1', mid: '#c49ad6', hor: '#ffc4c4', glow: '#fff0d8', cLit: '#fff1ef', cShade: '#a68cc8', sun: '#ffe0c4', hemiSky: '#e6d6f5', hemiGround: '#5b5a8f', amb: '#ac9dd3', fog: '#eab9cf', water: '#3b4f9a', tint: '#fff0f2', elev: 11, az: 38, sunI: 2.1, hemiI: 0.9, ambI: 0.5, stars: 0, clouds: 0.7 },
  day: { zen: '#2f7fe0', mid: '#6fb5f0', hor: '#c8e8f7', glow: '#ffffff', cLit: '#ffffff', cShade: '#a6bfe6', sun: '#fff4e0', hemiSky: '#d8ecff', hemiGround: '#4f6a5a', amb: '#b8c6e6', fog: '#bfe0f2', water: '#1f5fa6', tint: '#ffffff', elev: 55, az: 15, sunI: 2.7, hemiI: 1.0, ambI: 0.45, stars: 0, clouds: 0.55 },
  night: { zen: '#070b26', mid: '#151c4d', hor: '#343879', glow: '#8f9cff', cLit: '#4f538f', cShade: '#161a42', sun: '#b8c4ff', hemiSky: '#4b5296', hemiGround: '#13153a', amb: '#454789', fog: '#2b2d66', water: '#0a1033', tint: '#a3a8e0', elev: 26, az: -30, sunI: 0.6, hemiI: 0.5, ambI: 0.45, stars: 1, clouds: 0.6 },
};
const COLORS = ['zen', 'mid', 'hor', 'glow', 'cLit', 'cShade', 'sun', 'hemiSky', 'hemiGround', 'amb', 'fog', 'water', 'tint'];
const NUMS = ['elev', 'az', 'sunI', 'hemiI', 'ambI', 'stars', 'clouds'];

const vert = /* glsl */`varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const frag = /* glsl */`
uniform vec3 zen, mid, hor, glow, cLit, cShade, sunDir, sunCol; uniform float time, night, clouds;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(mix(hor, mid, smoothstep(0.0, 0.22, h)), zen, smoothstep(0.18, 0.85, h));
  if (h < 0.0) col = hor;
  vec3 S = normalize(sunDir);
  float sd = max(dot(d, S), 0.0);
  col += glow * (pow(sd, 5.0) * 0.45 + pow(sd, 40.0) * 0.4) * (1.0 - night * 0.6);
  // long streaky clouds, lit from the sun side
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12);
    vec2 p = vec2(uv.x * 0.32 + time * 0.006, uv.y * 1.6);
    float n = fbm(p * 1.1);
    float c = smoothstep(0.62 - clouds * 0.17, 0.78, n) * smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.45, 0.85, h));
    float lit = clamp(pow(sd, 3.0) * 1.4 + (n - 0.55) * 1.5, 0.0, 1.0);
    col = mix(col, mix(cShade, cLit, lit), c * 0.92);
  }
  float disc = smoothstep(0.99905, 0.99935, sd);
  col = mix(col, sunCol * 1.25 + 0.08, disc * (1.0 - night));
  if (night > 0.01) {
    float m1 = smoothstep(0.99935, 0.99955, sd);
    float m2 = smoothstep(0.99935, 0.99955, max(dot(d, normalize(S + vec3(0.016, 0.008, 0.0))), 0.0));
    col = mix(col, vec3(1.0, 0.96, 0.84), clamp(m1 - m2, 0.0, 1.0) * night);
    vec2 sp = vec2(atan(d.z, d.x) * 90.0, h * 150.0);
    vec2 cell = floor(sp); float r = hash(cell);
    float star = step(0.986, r) * smoothstep(0.55, 0.0, length(fract(sp) - 0.5)) * (0.55 + 0.45 * sin(time * 2.5 + r * 80.0));
    col += star * night * smoothstep(0.04, 0.3, h) * 1.3;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createSky(scene) {
  const cur = {}, from = {}, to = {};
  const load = (dst, p) => { for (const k of COLORS) dst[k] = new THREE.Color(p[k]); for (const k of NUMS) dst[k] = p[k]; };
  load(cur, PRESETS.golden);
  const dir = new THREE.Vector3();

  const uniforms = { time: { value: 0 }, night: { value: 0 }, clouds: { value: 1 }, sunDir: { value: dir }, sunCol: { value: new THREE.Color() } };
  for (const k of ['zen', 'mid', 'hor', 'glow', 'cLit', 'cShade']) uniforms[k] = { value: new THREE.Color() };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -1; dome.frustumCulled = false;
  scene.add(dome);

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const amb = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(hemi, amb);
  scene.fog = new THREE.Fog(cur.fog.clone(), 90, 1250);

  // ---- falling petals / leaves / snow around the camera
  const N = 260;
  const pg = new THREE.BufferGeometry();
  const pp = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pp[i * 3] = Math.random() * 50 - 25; pp[i * 3 + 1] = Math.random() * 18; pp[i * 3 + 2] = Math.random() * 50 - 25; seed[i] = Math.random(); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const tex = { spring: spriteTexture('petal'), autumn: spriteTexture('leaf'), winter: spriteTexture('snow') };
  const pm = new THREE.PointsMaterial({ map: tex.spring, size: 0.34, transparent: true, alphaTest: 0.4, depthWrite: false });
  const fall = new THREE.Points(pg, pm); fall.frustumCulled = false; scene.add(fall);

  // ---- fireflies over the meadow
  const FN = 70;
  const fg = new THREE.BufferGeometry();
  const fp = new Float32Array(FN * 3), fbase = [];
  for (let i = 0; i < FN; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 26; fbase.push([36 + Math.cos(a) * r, 4.6 + Math.random() * 2.4, 40 + Math.sin(a) * r * 0.8, Math.random() * 10]); }
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); const g = x.createRadialGradient(8, 8, 0, 8, 8, 8); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.35, 'rgba(255,230,120,.7)'); g.addColorStop(1, 'rgba(255,220,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 16, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const fm = new THREE.PointsMaterial({ map: glowTex, size: 0.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const flies = new THREE.Points(fg, fm); flies.frustumCulled = false; scene.add(flies);

  let blend = 1, preset = 'golden', season = 'spring', indoors = false, indoorK = 0, t = 0;
  function setTime(name, instant = false) {
    if (!PRESETS[name]) return;
    preset = name;
    for (const k of COLORS) from[k] = cur[k].clone();
    for (const k of NUMS) from[k] = cur[k];
    load(to, PRESETS[name]);
    blend = instant ? 1 : 0;
    if (instant) { for (const k of COLORS) cur[k].copy(to[k]); for (const k of NUMS) cur[k] = to[k]; }
  }
  function setSeason(s) {
    season = s;
    if (tex[s]) { pm.map = tex[s]; pm.needsUpdate = true; }
    pm.size = s === 'winter' ? 0.28 : 0.34;
  }

  function update(dt, center) {
    t += dt;
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 2);
      const e = blend * blend * (3 - 2 * blend);
      for (const k of COLORS) cur[k].copy(from[k]).lerp(to[k], e);
      for (const k of NUMS) cur[k] = from[k] + (to[k] - from[k]) * e;
    }
    const el = THREE.MathUtils.degToRad(cur.elev), az = THREE.MathUtils.degToRad(cur.az);
    dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    for (const k of ['zen', 'mid', 'hor', 'glow', 'cLit', 'cShade']) uniforms[k].value.copy(cur[k]);
    uniforms.sunCol.value.copy(cur.sun); uniforms.night.value = cur.stars; uniforms.clouds.value = cur.clouds; uniforms.time.value = t;
    dome.position.copy(center);
    // light: never lower than 20° so shadows stay readable
    const lel = Math.max(el, THREE.MathUtils.degToRad(20));
    const ld = new THREE.Vector3(Math.cos(lel) * Math.sin(az), Math.sin(lel), -Math.cos(lel) * Math.cos(az));
    sun.target.position.set(36, 4, 36);
    sun.position.copy(sun.target.position).addScaledVector(ld, 90);
    sun.color.copy(cur.sun); sun.intensity = cur.sunI;
    hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiI;
    indoorK += ((indoors ? 1 : 0) - indoorK) * Math.min(1, dt * 3);
    amb.color.copy(cur.amb); amb.intensity = cur.ambI + indoorK * 0.35;
    scene.fog.color.copy(cur.fog);

    // falling things
    const showFall = !indoors && season !== 'summer';
    fall.visible = showFall;
    if (showFall) {
      const p = pg.attributes.position.array;
      const sp = season === 'winter' ? 1.2 : 0.8;
      for (let i = 0; i < N; i++) {
        const s = seed[i];
        p[i * 3] += (Math.sin(t * 0.8 + s * 30) * 0.6 + 0.4) * dt;
        p[i * 3 + 1] -= sp * (0.6 + s * 0.6) * dt;
        p[i * 3 + 2] += Math.cos(t * 0.6 + s * 20) * 0.4 * dt;
        if (p[i * 3 + 1] < -2) p[i * 3 + 1] = 16 + s * 3;
        if (p[i * 3] > 25) p[i * 3] -= 50;
      }
      pg.attributes.position.needsUpdate = true;
      fall.position.set(center.x, 2, center.z - 8);
    }
    // fireflies: at night (not in winter), and at dusk/night in summer
    const ffTarget = season === 'winter' ? 0 : Math.max(cur.stars, season === 'summer' && preset !== 'day' ? 0.8 : 0);
    fm.opacity += (ffTarget - fm.opacity) * Math.min(1, dt * 2);
    flies.visible = fm.opacity > 0.02;
    if (flies.visible) {
      const a = fg.attributes.position.array;
      fbase.forEach(([x, y, z, ph], i) => {
        a[i * 3] = x + Math.sin(t * 0.4 + ph) * 1.4; a[i * 3 + 1] = y + Math.sin(t * 0.9 + ph * 2) * 0.4; a[i * 3 + 2] = z + Math.cos(t * 0.35 + ph) * 1.4;
      });
      fg.attributes.position.needsUpdate = true;
      fm.size = 0.42 + Math.sin(t * 3) * 0.08;
    }
  }

  return {
    update, setTime, setSeason, setIndoors(v) { indoors = v; },
    get night() { return cur.stars; }, get preset() { return preset; },
    dir, cur, sun,
  };
}
