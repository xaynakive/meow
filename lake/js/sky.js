// Sky dome, sun/moon, hemisphere light, blocky clouds, stars and seasonal weather particles.
import * as THREE from 'three';
import { cloud } from './models.js';
import { spriteTexture } from './textures.js';
import { W, D } from './world.js';

const PRESETS = {
  // softer, warmer grade: lilac in the shadows, champagne in the light
  morning: { top: '#8fb9e6', horizon: '#fbd9cf', sun: '#ffe6cc', sunI: 1.45, elev: 20, az: 120, hemiSky: '#e4ecff', hemiGround: '#b6a9cf', hemiI: 0.85, fog: '#efd8d6', exp: 1.0, stars: 0, indoor: 0.55 },
  day: { top: '#6fa9e3', horizon: '#cfe6f6', sun: '#fff7ea', sunI: 1.7, elev: 58, az: 160, hemiSky: '#e8f1ff', hemiGround: '#b9c9a8', hemiI: 0.9, fog: '#cfe3f1', exp: 1.0, stars: 0, indoor: 0.6 },
  golden: { top: '#7f8fd0', horizon: '#ffc29a', sun: '#ffb877', sunI: 1.85, elev: 13, az: 235, hemiSky: '#ffd8c4', hemiGround: '#8c82b8', hemiI: 0.78, fog: '#f0c3b0', exp: 1.0, stars: 0, indoor: 0.5 },
  night: { top: '#13132f', horizon: '#4a3d78', sun: '#aab6ff', sunI: 0.32, elev: 48, az: 200, hemiSky: '#5b5fa6', hemiGround: '#1c1c38', hemiI: 0.42, fog: '#2c2853', exp: 1.0, stars: 1, indoor: 0.22 },
};

const vert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
const frag = `
uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform float night;
varying vec3 vDir;
void main(){
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 col = mix(horizon, top, pow(max(h,0.0), 0.55));
  col = mix(col, horizon * 0.92, clamp(-h * 4.0, 0.0, 1.0));
  float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
  float disc = smoothstep(0.9975, 0.9985, d);
  col += sunCol * (pow(d, 48.0) * 0.35 + pow(d, 6.0) * 0.12 * (1.0 - night));
  col = mix(col, sunCol * 1.1 + 0.15, disc);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createSky(scene) {
  const cur = {}; const from = {}; const to = {};
  const colorKeys = ['top', 'horizon', 'sun', 'hemiSky', 'hemiGround', 'fog'];
  const numKeys = ['sunI', 'elev', 'az', 'hemiI', 'stars', 'indoor'];
  const load = (dst, p) => { for (const k of colorKeys) dst[k] = new THREE.Color(p[k]); for (const k of numKeys) dst[k] = p[k]; };
  load(cur, PRESETS.golden);

  const uniforms = {
    top: { value: cur.top.clone() }, horizon: { value: cur.horizon.clone() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: cur.sun.clone() }, night: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -1;
  scene.add(dome);

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -44; sc.right = 44; sc.top = 44; sc.bottom = -44; sc.near = 1; sc.far = 220;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  const fill = new THREE.AmbientLight(0xfff4ea, 0.35); // keeps interiors readable
  scene.add(fill);
  scene.fog = new THREE.Fog(cur.fog.clone(), 120, 340);

  // stars
  const sg = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 500; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.random() * 0.9 + 0.08;
    const r = 380;
    sp.push(Math.cos(u) * Math.cos(v * Math.PI / 2) * r, Math.sin(v * Math.PI / 2) * r, Math.sin(u) * Math.cos(v * Math.PI / 2) * r);
  }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff6e0, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(sg, starMat);
  scene.add(stars);

  // clouds
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const c = cloud(i * 7 + 3);
    c.position.set(Math.random() * 320 - 120, 96 + Math.random() * 14, Math.random() * 320 - 120);
    c.scale.setScalar(1.4 + Math.random() * 1.2);
    scene.add(c); clouds.push(c);
  }
  const cloudMat = clouds[0].children[0].material;

  // seasonal particles around the player
  const N = 420;
  const pg = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * 60 - 30; pos[i * 3 + 1] = Math.random() * 24; pos[i * 3 + 2] = Math.random() * 60 - 30; seed[i] = Math.random(); }
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = { spring: spriteTexture('petal'), summer: spriteTexture('spark'), autumn: spriteTexture('leaf'), winter: spriteTexture('snow') };
  const pm = new THREE.PointsMaterial({ map: tex.spring, size: 0.32, transparent: true, alphaTest: 0.4, depthWrite: false });
  const particles = new THREE.Points(pg, pm);
  particles.frustumCulled = false;
  scene.add(particles);
  let season = 'spring';

  let blend = 1, preset = 'golden';
  function setTime(name, instant = false) {
    preset = name;
    for (const k of colorKeys) from[k] = cur[k].clone();
    for (const k of numKeys) from[k] = cur[k];
    load(to, PRESETS[name]);
    blend = instant ? 1 : 0;
    if (instant) { for (const k of colorKeys) cur[k].copy(to[k]); for (const k of numKeys) cur[k] = to[k]; }
  }
  setTime('golden', true);

  function setSeason(s) {
    season = s;
    pm.map = tex[s]; pm.size = s === 'winter' ? 0.26 : s === 'summer' ? 0.2 : 0.32; pm.needsUpdate = true;
  }

  const sunDir = new THREE.Vector3();
  let indoors = false;
  function update(dt, center) {
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 2.5);
      const e = blend * blend * (3 - 2 * blend);
      for (const k of colorKeys) cur[k].copy(from[k]).lerp(to[k], e);
      for (const k of numKeys) cur[k] = from[k] + (to[k] - from[k]) * e;
    }
    const el = THREE.MathUtils.degToRad(cur.elev), az = THREE.MathUtils.degToRad(cur.az);
    sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    uniforms.top.value.copy(cur.top); uniforms.horizon.value.copy(cur.horizon);
    uniforms.sunDir.value.copy(sunDir); uniforms.sunCol.value.copy(cur.sun); uniforms.night.value = cur.stars;
    dome.position.copy(center);
    stars.position.copy(center);
    starMat.opacity = cur.stars * 0.9;
    const c = new THREE.Vector3(W / 2, 0, D / 2);
    sun.position.copy(c).addScaledVector(sunDir, 120);
    sun.target.position.copy(c);
    sun.color.copy(cur.sun); sun.intensity = cur.sunI;
    hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiI;
    fill.intensity = cur.indoor * 0.7;
    scene.fog.color.copy(cur.fog);
    cloudMat.emissive.copy(cur.horizon).multiplyScalar(0.35);
    cloudMat.color.setRGB(1, 1, 1).lerp(new THREE.Color('#8f8fc2'), cur.stars * 0.6);
    for (const cl of clouds) { cl.position.x += dt * 0.8; if (cl.position.x > 220) cl.position.x = -140; }

    // particles
    const p = pg.attributes.position.array;
    const t = performance.now() / 1000;
    const fall = season === 'winter' ? 1.1 : season === 'summer' ? -0.05 : 0.8;
    for (let i = 0; i < N; i++) {
      const s = seed[i];
      p[i * 3] += (Math.sin(t * 0.8 + s * 30) * 0.6 + 0.35) * dt;
      p[i * 3 + 1] -= (fall * (0.6 + s * 0.6)) * dt + (season === 'summer' ? Math.sin(t + s * 9) * 0.004 : 0);
      p[i * 3 + 2] += Math.cos(t * 0.6 + s * 20) * 0.4 * dt;
      if (p[i * 3 + 1] < -1 || p[i * 3 + 1] > 26) p[i * 3 + 1] = 22 + s * 3;
      if (p[i * 3] > 30) p[i * 3] -= 60;
    }
    pg.attributes.position.needsUpdate = true;
    particles.position.set(center.x, 0, center.z);
    particles.visible = !indoors;
    pm.opacity = season === 'summer' ? 0.7 : 1;
  }
  return { setIndoors(v) { indoors = v; }, update, setTime, setSeason, sun, get preset() { return preset; }, get night() { return cur.stars; }, particles };
}
