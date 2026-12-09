// meow home 3D: a cottage on a lake at sunset. Valley and mountains all around, a forest behind,
// breezy grass and trees, and the teal + golden-caustic water from xayna's old portfolio.
import * as THREE from 'three';

export const WATER_Y = -0.55;
export const HOUSE = { x0: -8, x1: 8, z0: -6, z1: 6, h: 3.2, door: { x0: -6.2, x1: -4.8 } };
export const DOCK = { x0: 7.2, x1: 9.0, z0: 14, z1: 28, y: 0.05 };

// ---------------------------------------------------------------- noise
const hash = (x, z) => { let h = (Math.floor(x) * 374761393 + Math.floor(z) * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, s = (t) => t * t * (3 - 2 * t);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(zf) + (a - b - c + d) * s(xf) * s(zf);
}
const fbm = (x, z) => vnoise(x, z) * 0.5 + vnoise(x * 2.03 + 7, z * 2.03) * 0.27 + vnoise(x * 4.1 + 3, z * 4.1 + 9) * 0.15 + vnoise(x * 8.3, z * 8.3 + 5) * 0.08;
const ridge = (x, z) => 1 - Math.abs(fbm(x, z) * 2 - 1);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the land
export function heightAt(x, z) {
  let h = (fbm(x * 0.04, z * 0.04) - 0.5) * 1.4;
  // the lake: a valley opening south from the cottage
  const half = 48 + Math.max(0, z - 20) * 0.42 + (fbm(z * 0.02, 3) - 0.5) * 18;
  const lake = sstep(13, 24, z) * (1 - sstep(half - 10, half + 6, Math.abs(x)));
  h -= lake * (3.2 + fbm(x * 0.05, z * 0.05) * 2);
  // valley walls left and right of the lake
  const wall = sstep(half, half + 110, Math.abs(x)) * (x < 0 ? 1 - 0.8 * sstep(60, 200, z) : 1);
  h += wall * (9 + ridge(x * 0.012, z * 0.012) * 16);
  // forest slopes behind the cottage
  const north = sstep(-14, -80, z);
  h += north * (9 + fbm(x * 0.02, z * 0.02) * 16) + sstep(-60, -140, z) * ridge(x * 0.01, z * 0.01) * 30;
  // the mountain ring: snowy peaks in every direction
  const r = Math.hypot(x * 1.1, z - 80);
  // a gap in the mountains where the sun sets, so it sinks into the lake through the valley
  let da = Math.atan2(x, z - 80) - Math.atan2(-0.55, 0.83); da = Math.atan2(Math.sin(da), Math.cos(da));
  const gap = 1 - 0.92 * Math.exp(-(da * da) / (0.42 * 0.42));
  h += sstep(230, 400, r) * (40 + Math.pow(ridge(x * 0.006 + 2, z * 0.006), 2.2) * 160) * gap;
  // keep a gentle flat meadow around the cottage
  const flat = 1 - sstep(12, 22, Math.hypot(x * 0.8, z + 1));
  h = h * (1 - flat) + flat * ((fbm(x * 0.1, z * 0.1) - 0.5) * 0.25);
  return h;
}
const isSand = (x, z, h) => h < 0.3 && h > -1.6 && z > 14.5 + (vnoise(x * 0.2, 7) - 0.5) * 3;

let GRID = null;
/** height of the rendered terrain mesh (what you actually see), for placing trees exactly on it */
export function meshHeightAt(x, z) {
  if (!GRID) return heightAt(x, z);
  const { N, R, H } = GRID;
  const inv = (v) => { let lo = -1, hi = 1; for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (R * (0.22 * m + 0.78 * m * m * m) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
  const fi = (inv(x) + 1) / 2 * N, fj = (inv(z) + 1) / 2 * N;
  const i = Math.max(0, Math.min(N - 1, Math.floor(fi))), j = Math.max(0, Math.min(N - 1, Math.floor(fj)));
  const fx = fi - i, fz = fj - j, A = H[j * (N + 1) + i], B = H[j * (N + 1) + i + 1], D = H[(j + 1) * (N + 1) + i], E = H[(j + 1) * (N + 1) + i + 1];
  return fx + fz <= 1 ? A + (B - A) * fx + (D - A) * fz : E + (D - E) * (1 - fx) + (B - E) * (1 - fz);
}
export function buildTerrain() {
  const N = 260, R = 520;
  const Hs = new Float32Array((N + 1) * (N + 1));
  const pos = [], col = [], idx = [];
  const map = (u) => R * (0.22 * u + 0.78 * u * u * u);
  const grass = [new THREE.Color('#2e7a4a'), new THREE.Color('#5fae3c'), new THREE.Color('#9fd24a'), new THREE.Color('#c7e45c')];
  const sand = new THREE.Color('#e6c79a'), wet = new THREE.Color('#9c8a74'), rock = new THREE.Color('#8b7d92'), rockD = new THREE.Color('#5e5470'), snow = new THREE.Color('#fff6f0'), path = new THREE.Color('#d6b98e');
  const c = new THREE.Color();
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = map(i / N * 2 - 1), z = map(j / N * 2 - 1);
    const h = heightAt(x, z);
    pos.push(x, h, z); Hs[j * (N + 1) + i] = h;
    const e = 1.2, sl = Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const n = fbm(x * 0.15, z * 0.15);
    c.copy(n > 0.62 ? grass[3] : n > 0.48 ? grass[2] : n > 0.34 ? grass[1] : grass[0]);
    if (isSand(x, z, h)) c.copy(h < -0.3 ? wet : sand).lerp(grass[2], sstep(0.2, 0.35, h));
    // stone path from the door down to the dock
    const pz = z, px = -5.5 + (pz - 6) * (13.6 / 8.5);
    if (pz > 6 && pz < 14.5 && Math.abs(x - px) < 0.9 + vnoise(x, z) * 0.4) c.copy(path);
    if (sl > 0.9 || h > 22) c.lerp(sl > 1.4 ? rockD : rock, sstep(0.9, 1.6, sl) * 0.8 + sstep(22, 40, h) * 0.6);
    if (h > 70 + n * 30) c.copy(snow).lerp(rock, sstep(1.6, 2.6, sl) * 0.6);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  GRID = { N, R, H: Hs };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- palettes (state.time)
export const SKY = {
  golden: { top: '#3b3f86', mid: '#c46a92', hor: '#ff9f62', sun: '#ffd9a0', cloudLit: '#ffb27a', cloudDark: '#8a5a8e', light: '#ffb27c', lightI: 2.2, hemiSky: '#b9a2e0', hemiGround: '#4f6a3a', hemiI: 0.9, elev: 0.09, fog: '#e7a38f', deep: '#0b2b40', shallow: '#2f8f94', night: 0 },
  morning: { top: '#5b84d6', mid: '#b9b4ea', hor: '#ffd6c8', sun: '#fff2dc', cloudLit: '#ffffff', cloudDark: '#b4a6d6', light: '#ffe8d8', lightI: 2.0, hemiSky: '#cbd6ff', hemiGround: '#5d7a46', hemiI: 1.0, elev: 0.22, fog: '#e9d2d6', deep: '#123c5c', shallow: '#3aa0a8', night: 0 },
  day: { top: '#2f78d6', mid: '#66a8ec', hor: '#cdeaf8', sun: '#fffbea', cloudLit: '#ffffff', cloudDark: '#b7cbe6', light: '#fff6e6', lightI: 2.5, hemiSky: '#d6e8ff', hemiGround: '#5f8a44', hemiI: 1.1, elev: 0.75, fog: '#cfe2ef', deep: '#0e4766', shallow: '#36b0b4', night: 0 },
  night: { top: '#05061a', mid: '#141236', hor: '#3a2d66', sun: '#f6ecd6', cloudLit: '#4a4382', cloudDark: '#1c1a3c', light: '#9aa6ff', lightI: 0.5, hemiSky: '#3a3f86', hemiGround: '#141a2a', hemiI: 0.55, elev: 0.5, fog: '#1f1d44', deep: '#040c1e', shallow: '#0f3a52', night: 1 },
};
export const SUN_AZ = new THREE.Vector3(-0.55, 0, 0.83).normalize(); // the sun sets over the far end of the lake

// ---------------------------------------------------------------- sky dome (gradient, sun, streaky clouds, stars)
const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`;
const SKY_FS = `
uniform vec3 top, mid, hor, sunCol, cLit, cDark, sunDir; uniform float t, night;
varying vec3 vDir;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for(int i = 0; i < 5; i++){ v += a*n2(p); p *= 2.03; a *= .5; } return v; }
void main(){
  vec3 d = normalize(vDir); float y = d.y;
  vec3 col = y > 0. ? mix(mix(hor, mid, smoothstep(0., .22, y)), top, smoothstep(.18, .7, y)) : hor * .9;
  float s = max(dot(d, sunDir), 0.);
  col += sunCol * (pow(s, 6.) * .35 + pow(s, 40.) * .5) * (1. - night * .7);
  col = mix(col, sunCol * 1.25, smoothstep(.9988, .9994, s) * (1. - night));
  // moon
  vec3 md = normalize(vec3(.4, .45, -.8)); float m = dot(d, md);
  if(night > .1){ float disc = smoothstep(.9990, .9994, m) - smoothstep(.9990, .9994, dot(d, normalize(md + vec3(.012,.006,0.)))) ; col += vec3(1., .96, .86) * max(disc, 0.) * night * 1.4; col += vec3(.5,.55,.9) * pow(max(m,0.), 60.) * .25 * night; }
  // streaky clouds near the horizon, lit from below by the sun
  if(y > 0.){
    vec2 uv = d.xz / (y + .12); uv.x *= .45;
    float c = fbm(uv * 1.4 + vec2(t * .004, 0.)) ;
    c = smoothstep(.52, .78, c) * smoothstep(.0, .08, y) * smoothstep(.6, .25, y);
    float lit = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sunDir.x, 0., sunDir.z))), 0.), 2.);
    vec3 cc = mix(cDark, cLit, clamp(lit * .8 + (1. - y * 2.5) * .4, 0., 1.));
    col = mix(col, cc, c * .9);
  }
  // stars
  if(night > .05 && y > 0.){ vec2 sp = d.xz / (y + .3) * 220.; float st = step(.9965, h21(floor(sp))) * (.6 + .4 * sin(t * 2. + h21(floor(sp)) * 40.)); col += vec3(1., .96, .88) * st * night * smoothstep(0., .25, y); }
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;
export function buildSky() {
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, cLit: { value: new THREE.Color() }, cDark: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, t: { value: 0 }, night: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false }));
  m.renderOrder = -10; m.frustumCulled = false;
  return { mesh: m, u };
}

// ---------------------------------------------------------------- the lake (teal water + golden caustics)
const WATER_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WATER_FS = `
uniform float t, night; uniform vec3 sunDir, sunCol, top, hor, deep, shallow, fogCol, camPos; uniform vec2 fogNF;
uniform sampler2D hmap; uniform vec4 hbox; uniform float waterY; uniform vec4 rip[6];
varying vec3 vW;
#define TAU 6.28318530718
float caustic(vec2 uv, float tt){
  vec2 p = mod(uv*TAU, TAU) - 250.; vec2 i = p; float c = 1.; float inten = .005;
  for(int n = 0; n < 4; n++){ float tn = tt * (1. - (3.5 / float(n+1)));
    i = p + vec2(cos(tn - i.x) + sin(tn + i.y), sin(tn - i.y) + cos(tn + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + tn) / inten), p.y / (cos(i.y + tn) / inten))); }
  c /= 4.; c = 1.17 - pow(c, 1.4); return clamp(pow(abs(c), 8.), 0., 1.);
}
float wave(vec2 p){ return sin(p.x*.9 + t*1.1) * .5 + sin(p.y*1.3 - t*.9 + p.x*.4) * .35 + sin((p.x + p.y)*2.7 + t*2.) * .12 + sin((p.x*1.7 - p.y)*4.1 - t*2.6) * .06; }
void main(){
  vec2 p = vW.xz;
  // ripples around Xayna, Ocean and taps
  float rp = 0.;
  for(int i = 0; i < 6; i++){ vec4 r = rip[i]; if(r.w <= 0.) continue; float d = length(p - r.xy); float age = r.z; rp += sin(d*7. - age*9.) * exp(-d*1.3) * exp(-age*1.6) * r.w * smoothstep(age*2.6 + .4, age*2.6 - .6, d); }
  float e = .08; float h0 = wave(p*.55);
  vec3 n = normalize(vec3(-(wave((p + vec2(e,0.))*.55) - h0)/e * .05 - rp * .0, 1., -(wave((p + vec2(0.,e))*.55) - h0)/e * .05));
  n = normalize(n + vec3(dFdx(rp), 0., dFdy(rp)) * 1.4);
  vec3 V = normalize(camPos - vW);
  float fr = .03 + .97 * pow(1. - max(dot(n, V), 0.), 5.);
  vec3 R = reflect(-V, n); float ry = max(R.y, 0.);
  vec3 refl = mix(hor, top, smoothstep(.0, .5, ry));
  float sp = max(dot(R, sunDir), 0.);
  refl += sunCol * (pow(sp, 300.) * 6. + pow(sp, 30.) * .5) * (1. - night * .6);
  // depth from the terrain heightmap
  vec2 huv = (p - hbox.xy) / hbox.zw; float th = (huv.x > 0. && huv.y > 0. && huv.x < 1. && huv.y < 1.) ? texture2D(hmap, huv).r * 12. - 9. : -9.;
  float depth = max(waterY - th, 0.);
  float sh = exp(-depth * .55);
  vec3 body = mix(deep, shallow, sh);
  float c = caustic(p * .09 + vec2(0., t * .01), t * .22) * .9 + caustic(p * .17 + 2.3, t * .17) * .5;
  c = mix(c, smoothstep(.22, .6, c), .45);
  body += mix(vec3(1., .74, .55), vec3(.6,.7,1.), night) * c * (.25 + sh * .55) * (1. - night * .6);
  vec3 col = mix(body, refl, clamp(fr * .9 + .08, 0., 1.));
  // glitter path toward the sun
  float gl = pow(max(dot(reflect(-V, normalize(n + vec3(sin(p.x*9. + t*3.)*.06, 0., cos(p.y*11. - t*2.5)*.06))), sunDir), 0.), 900.);
  col += sunCol * gl * 3. * (1. - night * .7);
  // soft foam where the water meets the shore
  float foam = smoothstep(.22, .0, depth) * (.55 + .45 * sin(t * 1.6 + p.x * 1.3 + p.y * .7));
  col = mix(col, vec3(1., .96, .9) * mix(1., .4, night), foam * .45);
  col += vec3(1.) * max(rp, 0.) * .12;
  float fd = length(camPos - vW); col = mix(col, fogCol, smoothstep(fogNF.x, fogNF.y, fd));
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;
export function buildWater() {
  // heightmap of the lake bed so the water knows how deep it is
  const S = 256, box = [-110, 6, 220, 220];
  const data = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = box[0] + (i + 0.5) / S * box[2], z = box[1] + (j + 0.5) / S * box[3];
    data[j * S + i] = Math.max(0, Math.min(255, Math.round((heightAt(x, z) + 9) / 12 * 255)));
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const u = {
    t: { value: 0 }, night: { value: 0 }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
    deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogNF: { value: new THREE.Vector2(90, 620) }, camPos: { value: new THREE.Vector3() },
    hmap: { value: tex }, hbox: { value: new THREE.Vector4(...box) }, waterY: { value: WATER_Y },
    rip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), new THREE.ShaderMaterial({ uniforms: u, vertexShader: WATER_VS, fragmentShader: WATER_FS, extensions: { derivatives: true } }));
  m.rotation.x = -Math.PI / 2; m.position.y = WATER_Y;
  return { mesh: m, u };
}

// ---------------------------------------------------------------- breeze: a vertex shader patch for grass, trees and flowers
export const wind = { value: 0 };
function windy(mat, strength = 1, tipOnly = true) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wpos = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wpos = instanceMatrix * wpos;
      #endif
      float k = ${tipOnly ? 'max(position.y, 0.)' : '1.'} * ${strength.toFixed(3)};
      float ph = wpos.x * .35 + wpos.z * .25;
      float gust = sin(uWind * .7 + wpos.x * .05) * .5 + .7;
      transformed.x += (sin(uWind * 1.9 + ph) * .55 + sin(uWind * 3.3 + ph * 1.7) * .2) * k * gust * .18;
      transformed.z += cos(uWind * 1.5 + ph) * k * gust * .07;`);
  };
  return mat;
}

// ---------------------------------------------------------------- trees
function mergeColored(parts) {
  const pos = [], col = [], nor = [];
  for (const { geo, color, m } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const c = new THREE.Color(color);
    for (let i = 0; i < p.length; i += 3) {
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
      const v = 0.86 + hash(p[i] * 13, p[i + 1] * 7 + p[i + 2] * 5) * 0.2; col.push(c.r * v, c.g * v, c.b * v);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const M4 = (x, y, z, s = 1, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, sy, s));
export function buildTrees() {
  const group = new THREE.Group();
  const pine = mergeColored([
    { geo: new THREE.CylinderGeometry(0.18, 0.28, 1.6, 6), color: '#6b4a3e', m: M4(0, 0.8, 0) },
    { geo: new THREE.ConeGeometry(1.7, 2.6, 7), color: '#1f5a46', m: M4(0, 2.4, 0) },
    { geo: new THREE.ConeGeometry(1.35, 2.3, 7), color: '#2b6c4e', m: M4(0, 3.6, 0) },
    { geo: new THREE.ConeGeometry(0.95, 2.0, 7), color: '#3a7f52', m: M4(0, 4.7, 0) },
  ]);
  const leafy = mergeColored([
    { geo: new THREE.CylinderGeometry(0.16, 0.24, 2.0, 6), color: '#7a5444', m: M4(0, 1.0, 0) },
    { geo: new THREE.IcosahedronGeometry(1.5, 1), color: '#5aa83c', m: M4(0, 2.9, 0, 1.1, 0.95) },
    { geo: new THREE.IcosahedronGeometry(1.05, 1), color: '#86c94a', m: M4(0.8, 3.5, 0.3) },
    { geo: new THREE.IcosahedronGeometry(0.95, 1), color: '#4c9a3c', m: M4(-0.8, 3.3, -0.2) },
    { geo: new THREE.IcosahedronGeometry(0.7, 1), color: '#f6a8c4', m: M4(0.2, 3.9, 0.9) },
    { geo: new THREE.IcosahedronGeometry(0.55, 1), color: '#ffc6d8', m: M4(-0.6, 3.0, 1.0) },
  ]);
  const mat = windy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.25, true);
  const place = (geo, list, castShadow) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, Math.min(meshHeightAt(p.x, p.z), heightAt(p.x, p.z)) - 0.35, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r), new THREE.Vector3(p.s, p.s * (0.9 + p.r * 0.05), p.s))));
    im.castShadow = castShadow; im.receiveShadow = false;
    group.add(im);
  };
  const pines = [];
  for (let i = 0; i < 2600 && pines.length < 900; i++) {
    const x = (hash(i, 1) - 0.5) * 320, z = -14 - hash(i, 2) * 150 + (hash(i, 9) < 0.35 ? hash(i, 3) * 170 : 0);
    const h = heightAt(x, z);
    if (h < 0.6 || h > 60) continue;
    if (Math.hypot(x, z) < 20) continue;
    const e = 2, sl = Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); if (sl > 0.9) continue;
    if (z > 10 && Math.abs(x) < 60) continue;
    const dense = z < -14 ? 1 : 0.35;
    if (hash(i, 5) > dense) continue;
    pines.push({ x, z, s: 0.8 + hash(i, 4) * 0.9, r: hash(i, 6) * 6.28 });
  }
  place(pine, pines, true);
  const near = [[-12, -3], [12.5, -4], [-11.5, 8.5], [14, 7], [-15, -10], [5, -11.5], [-5, -12], [17, -7]].map(([x, z], i) => ({ x, z, s: 0.9 + hash(i, 8) * 0.35, r: hash(i, 7) * 6.28 }));
  place(leafy, near, true);
  return { group, pines, near };
}

// ---------------------------------------------------------------- grass + flowers around the cottage
export function buildMeadow() {
  const group = new THREE.Group();
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.06, 0, 0, 0.06, 0, 0, 0.0, 0.34, 0.02], 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute([0.17, 0.36, 0.17, 0.17, 0.36, 0.17, 0.42, 0.6, 0.26], 3));
  blade.computeVertexNormals();
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const gm = windy(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 1.2, true);
  const spots = [];
  for (let i = 0; i < 26000 && spots.length < 9000; i++) {
    const a = hash(i, 11) * 6.283, r = Math.sqrt(hash(i, 12)) * 38;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 2;
    if (x > HOUSE.x0 - 0.4 && x < HOUSE.x1 + 0.4 && z > HOUSE.z0 - 0.4 && z < HOUSE.z1 + 0.4) continue;
    const h = heightAt(x, z);
    if (h < -0.25 || isSand(x, z, h)) continue;
    const pz = z, px = -5.5 + (pz - 6) * (13.6 / 8.5);
    if (pz > 6 && pz < 14.5 && Math.abs(x - px) < 1.1) continue;
    spots.push([x, h, z, hash(i, 13)]);
  }
  const im = new THREE.InstancedMesh(blade, gm, spots.length);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, h, z, r], i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, h - 0.02, z), q.setFromAxisAngle(up, r * 6.28).clone(), new THREE.Vector3(1, 0.45 + r * 0.55, 1))));
  // blades read as dark spikes in this light: the soft green ground + flowers look calmer without them
  void im;
  // flower clumps: tiny pink, lilac and cream heads on stems
  const head = new THREE.IcosahedronGeometry(0.04, 1); head.translate(0, 0.22, 0);
  const fm = windy(new THREE.MeshBasicMaterial({ vertexColors: false }), 1.0, true);
  const fl = new THREE.InstancedMesh(head, fm, 2200);
  const cols = ['#ff7fb0', '#ff9cc4', '#e85a98', '#c9b0f4', '#fff2d6', '#ffd24f'].map((c) => new THREE.Color(c));
  let n = 0;
  for (let i = 0; i < 14000 && n < 2200; i++) {
    const cx = (hash(i, 21) - 0.5) * 60, cz = (hash(i, 22) - 0.5) * 50 - 2;
    if (vnoise(cx * 0.12, cz * 0.12) < 0.55) continue;
    if (cx > HOUSE.x0 - 0.6 && cx < HOUSE.x1 + 0.6 && cz > HOUSE.z0 - 0.6 && cz < HOUSE.z1 + 0.6) continue;
    const h = heightAt(cx, cz); if (h < -0.2 || isSand(cx, cz, h)) continue;
    fl.setMatrixAt(n, new THREE.Matrix4().compose(new THREE.Vector3(cx, h, cz), new THREE.Quaternion(), new THREE.Vector3(1, 0.7 + hash(i, 23) * 0.8, 1)));
    fl.setColorAt(n, cols[(hash(i, 24) * (vnoise(cx * 0.05, cz * 0.05) > 0.5 ? 3 : 6)) | 0]);
    n++;
  }
  fl.count = n;
  group.add(fl);
  return group;
}

// ---------------------------------------------------------------- drifting petals + fireflies
export function buildAir() {
  const N = 260, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), s = new Float32Array(N);
  for (let i = 0; i < N; i++) { p[i * 3] = (hash(i, 31) - 0.5) * 60; p[i * 3 + 1] = hash(i, 32) * 10; p[i * 3 + 2] = (hash(i, 33) - 0.5) * 60; s[i] = hash(i, 34); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const grd = x.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: '#ffc6dc' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return {
    points: pts,
    update(dt, t, center, night, season) {
      const a = g.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const k = s[i];
        if (night > 0.5) { a[i * 3] += Math.sin(t * 0.7 + k * 30) * dt * 0.4; a[i * 3 + 1] += Math.cos(t * 0.9 + k * 20) * dt * 0.3; }
        else { a[i * 3] += (0.9 + Math.sin(t + k * 20) * 0.5) * dt; a[i * 3 + 1] -= (season === 'winter' ? 0.9 : 0.35) * (0.6 + k) * dt; a[i * 3 + 2] += Math.cos(t * 0.6 + k * 10) * 0.3 * dt; }
        if (a[i * 3 + 1] < 0 || a[i * 3 + 1] > 12) a[i * 3 + 1] = night > 0.5 ? 0.4 + k * 2.5 : 8 + k * 3;
        if (a[i * 3] > 30) a[i * 3] -= 60;
        if (a[i * 3] < -30) a[i * 3] += 60;
      }
      g.attributes.position.needsUpdate = true;
      pts.position.set(center.x, heightAt(center.x, center.z), center.z);
      m.color.set(night > 0.5 ? '#ffe68a' : season === 'winter' ? '#ffffff' : season === 'autumn' ? '#ffa45a' : season === 'summer' ? '#fff2b0' : '#ffc6dc');
      m.size = night > 0.5 ? 0.12 : 0.16;
      m.blending = night > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending;
    },
  };
}

// ---------------------------------------------------------------- the cottage (four rooms, dollhouse cutaway)
export const PARTS = { // interior walls (low, so the camera sees every room from above)
  wallH: 1.9,
  // [x0, x1, z0, z1]
  list: [[-0.12, 0.12, -6, 2.2], [-0.12, 0.12, 3.4, 6], [-8, -3.4, -0.12, 0.12], [-2.2, 0, -0.12, 0.12], [0, 4.6, -0.12, 0.12], [5.8, 8, -0.12, 0.12]],
};
export function buildHouse() {
  const { x0, x1, z0, z1, h } = HOUSE;
  const g = new THREE.Group();
  const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const box = (w, hh, d, x, y, z, m, parent = g, cast = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; parent.add(b); return b; };
  const plaster = mat('#f6ebdc'), wood = mat('#7d4f3e'), woodL = mat('#a8705a'), stone = mat('#a79eb4'), roofM = mat('#c4687c'), roofD = mat('#9e4b62'), wallIn = mat('#fbf1ea'), lilac = mat('#b9a2e6');
  const floors = { living: mat('#c08a64'), kitchen: mat('#efe6f2'), studio: mat('#b5835e'), bed: mat('#c9a88c') };
  const T = 0.25;
  const front = new THREE.Group(), roof = new THREE.Group(), shell = new THREE.Group(), inside = new THREE.Group();
  g.add(front, roof, shell, inside);
  const glow = [];
  const lift = (m) => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; };
  // base + floors per room
  box(x1 - x0 + 0.4, 0.5, z1 - z0 + 0.4, 0, -0.1, 0, stone, shell);
  box(7.8, 0.06, 5.8, -4, 0.16, 3, floors.living, inside, false);
  box(7.8, 0.06, 5.8, -4, 0.16, -3, floors.kitchen, inside, false);
  box(7.8, 0.06, 5.8, 4, 0.16, 3, floors.studio, inside, false);
  box(7.8, 0.06, 5.8, 4, 0.16, -3, floors.bed, inside, false);
  // kitchen floor tiles
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) box(1.0, 0.01, 1.0, -7.4 + i * 1.12, 0.195, -5.5 + j * 1.12, mat('#dcd0e6'), inside, false);
  // outer walls
  box(x1 - x0, h, T, 0, h / 2 + 0.15, z0 + T / 2, plaster, shell);
  box(T, h, z1 - z0, x0 + T / 2, h / 2 + 0.15, 0, plaster, shell);
  box(T, h, z1 - z0, x1 - T / 2, h / 2 + 0.15, 0, plaster, shell);
  // inside faces, softly coloured per room
  const tint = { living: mat('#fbefe6'), kitchen: mat('#f1f4ff'), studio: mat('#f6eefc'), bed: mat('#fdeef2') };
  box(7.6, h - 0.1, 0.02, -4, h / 2 + 0.15, z0 + T + 0.03, tint.kitchen, inside, false); box(7.6, h - 0.1, 0.02, 4, h / 2 + 0.15, z0 + T + 0.03, tint.bed, inside, false);
  box(0.02, h - 0.1, 5.7, x0 + T + 0.03, h / 2 + 0.15, -3, tint.kitchen, inside, false); box(0.02, h - 0.1, 5.7, x0 + T + 0.03, h / 2 + 0.15, 3, tint.living, inside, false);
  box(0.02, h - 0.1, 5.7, x1 - T - 0.03, h / 2 + 0.15, -3, tint.bed, inside, false); box(0.02, h - 0.1, 5.7, x1 - T - 0.03, h / 2 + 0.15, 3, tint.studio, inside, false);
  // interior partitions (low, with doorways) + wood caps
  for (const [a, b, c, d] of PARTS.list) { const w = Math.max(b - a, 0.24), dd = Math.max(d - c, 0.24); box(w, PARTS.wallH, dd, (a + b) / 2, PARTS.wallH / 2 + 0.19, (c + d) / 2, wallIn, inside); box(w + 0.04, 0.06, dd + 0.04, (a + b) / 2, PARTS.wallH + 0.22, (c + d) / 2, woodL, inside, false); }
  // front wall with the door (hidden when inside)
  const D = HOUSE.door;
  box(D.x0 - x0, h, T, (x0 + D.x0) / 2, h / 2 + 0.15, z1 - T / 2, plaster, front);
  box(x1 - D.x1, h, T, (D.x1 + x1) / 2, h / 2 + 0.15, z1 - T / 2, plaster, front);
  box(D.x1 - D.x0, h - 2.3, T, (D.x0 + D.x1) / 2, 2.3 + (h - 2.3) / 2 + 0.15, z1 - T / 2, plaster, front);
  for (const x of [x0 + 0.1, -0.05, x1 - 0.1]) box(0.22, h, 0.12, x, h / 2 + 0.15, z1 + 0.06, wood, front);
  box(x1 - x0, 0.16, 0.12, 0, h + 0.1, z1 + 0.06, wood, front);
  box(x1 - x0, 0.14, 0.12, 0, 0.42, z1 + 0.06, wood, front);
  for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1]]) box(0.26, h, 0.26, x, h / 2 + 0.15, z, wood, shell);
  // door + its little window
  const door = box(D.x1 - D.x0 - 0.1, 2.2, 0.08, (D.x0 + D.x1) / 2, 1.27, z1 + 0.02, woodL, front);
  const dw = box(0.36, 0.36, 0.02, (D.x0 + D.x1) / 2, 1.85, z1 + 0.09, lift(mat('#2b3354', { emissive: '#ffb860', emissiveIntensity: 0 })), front, false); glow.push(dw);
  // windows: glowing panes, frames, lilac shutters and flower boxes (offset so nothing z-fights)
  const win = (x, y, z, w, hh, parent, axis = 'z', dir = 1) => {
    const grp = new THREE.Group(); grp.position.set(x, y, z); if (axis === 'x') grp.rotation.y = dir * Math.PI / 2; else if (dir < 0) grp.rotation.y = Math.PI; parent.add(grp);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), lift(new THREE.MeshLambertMaterial({ color: '#2b3354', emissive: '#ffc070', emissiveIntensity: 0 }))); pane.position.z = 0.04; grp.add(pane); glow.push(pane);
    const b = (ww, h2, d, px, py, pz, m) => box(ww, h2, d, px, py, pz, m, grp);
    b(w + 0.18, 0.1, 0.12, 0, hh / 2, 0.09, wood); b(w + 0.18, 0.1, 0.12, 0, -hh / 2, 0.09, wood); b(0.08, hh, 0.08, 0, 0, 0.1, wood); b(w, 0.06, 0.06, 0, 0, 0.1, wood);
    b(w * 0.48, hh + 0.05, 0.06, -w * 0.76, 0, 0.1, lilac); b(w * 0.48, hh + 0.05, 0.06, w * 0.76, 0, 0.1, lilac);
    b(w + 0.24, 0.22, 0.28, 0, -hh / 2 - 0.16, 0.2, wood);
    for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(['#ff7fb0', '#ffd0e0', '#e85a98'][k % 3])); f.position.set(-w / 2 + 0.06 + k * (w / 6.3), -hh / 2 - 0.02, 0.22); grp.add(f); }
  };
  win(-2.4, 2.1, z1, 1.4, 1.1, front);
  win(2.6, 2.1, z1, 1.3, 1.1, front);
  win(5.8, 2.1, z1, 1.3, 1.1, front);
  win(-4.5, 2.1, z0, 1.3, 1.0, shell, 'z', -1);
  win(4.5, 2.1, z0, 1.3, 1.0, shell, 'z', -1);
  win(x0, 2.1, -3, 1.2, 1.0, shell, 'x', -1);
  win(x1, 2.1, 3, 1.2, 1.0, shell, 'x', 1);
  win(x1, 2.1, -3.2, 1.2, 1.0, shell, 'x', 1);
  // inside the back windows: the evening sky
  for (const x of [-4.5, 4.5]) { const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.95), new THREE.MeshBasicMaterial({ color: '#f2a27e' })); sky.position.set(x, 2.1, z0 + T + 0.06); inside.add(sky); glow.push(sky); sky.userData.sky = true; }
  // gable roof: ridge runs front-to-back so the gable faces the lake
  const rh = 3.0, over = 0.75, half = (x1 - x0) / 2 + over, slope = Math.hypot(half, rh);
  for (const s of [-1, 1]) { const r = box(slope, 0.24, z1 - z0 + over * 2, s * half / 2, h + 0.15 + rh / 2, 0, roofM, roof); r.rotation.z = -s * Math.atan2(rh, half); }
  box(0.4, 0.32, z1 - z0 + over * 2 + 0.1, 0, h + 0.15 + rh + 0.06, 0, roofD, roof);
  for (const s of [-1, 1]) box(x1 - x0 + over * 2 + 0.2, 0.1, 0.16, 0, h + 0.16, s * (z1 + over), roofD, roof);
  const tri = new THREE.Shape(); tri.moveTo(-(x1 - x0) / 2, 0); tri.lineTo((x1 - x0) / 2, 0); tri.lineTo(0, rh - 0.1); tri.closePath();
  const triGeo = new THREE.ExtrudeGeometry(tri, { depth: T, bevelEnabled: false });
  const gf = new THREE.Mesh(triGeo, woodL); gf.position.set(0, h + 0.15, z1 - T); gf.castShadow = true; roof.add(gf);
  const gb = new THREE.Mesh(triGeo, woodL); gb.position.set(0, h + 0.15, z0); gb.castShadow = true; shell.add(gb);
  // balcony under the gable
  box(4.6, 0.14, 1.1, 0, h + 0.22, z1 + 0.55, wood, roof);
  for (let i = 0; i < 12; i++) box(0.07, 0.6, 0.07, -2.2 + i * 0.4, h + 0.55, z1 + 1.05, woodL, roof);
  box(4.6, 0.08, 0.1, 0, h + 0.86, z1 + 1.05, wood, roof);
  // round attic window
  const att = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), lift(new THREE.MeshLambertMaterial({ color: '#2b3354', emissive: '#ffc070', emissiveIntensity: 0 })));
  att.position.set(0, h + 1.35, z1 + 0.04); roof.add(att); glow.push(att);
  box(0.9, 2.4, 0.9, 4.6, h + 2.3, -2.5, stone, roof);
  const lan = box(0.24, 0.36, 0.24, D.x0 - 0.45, 2.15, z1 + 0.2, mat('#ffe2a0', { emissive: '#ffb860', emissiveIntensity: 0.4 }), front);
  glow.push(lan);
  box(2.2, 0.2, 0.8, (D.x0 + D.x1) / 2, 0.0, z1 + 0.5, stone, shell);
  return { group: g, front, roof, shell, inside, glow, door, porch: lan };
}

// ---------------------------------------------------------------- dock, bench, sign, mailbox, lanterns
export function buildYard() {
  const g = new THREE.Group();
  const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const wood = mat('#8a5a44'), woodL = mat('#b07c5e');
  const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
  // dock out into the lake
  for (let z = DOCK.z0; z < DOCK.z1; z += 0.55) box(DOCK.x1 - DOCK.x0, 0.1, 0.48, (DOCK.x0 + DOCK.x1) / 2, DOCK.y, z + 0.25, (z * 2 | 0) % 2 ? wood : woodL);
  for (let z = DOCK.z0 + 1; z < DOCK.z1; z += 3) for (const x of [DOCK.x0 + 0.1, DOCK.x1 - 0.1]) box(0.18, 1.6, 0.18, x, -0.65, z, wood);
  // a little rowboat tied at the end
  const boat = new THREE.Group();
  const shell = mat('#f3e7d8'), trimC = mat('#b9a2e6'), inner = mat('#c79a76');
  const hullB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 2.2), shell); hullB.position.y = 0.1; boat.add(hullB);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.7, 4), shell); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.47); bow.position.set(0, 0.1, 1.45); boat.add(bow);
  const floorB = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 2.0), inner); floorB.position.y = 0.24; boat.add(floorB);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 2.24), trimC); rim.position.y = 0.27; boat.add(rim);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.3), inner); seat.position.set(0, 0.3, -0.2); boat.add(seat);
  boat.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  boat.position.set(DOCK.x1 + 1.2, WATER_Y + 0.05, DOCK.z1 - 2.5); boat.rotation.y = 0.15; g.add(boat);
  // bench facing the sunset
  const bench = new THREE.Group();
  for (const [w, h, d, x, y, z] of [[1.8, 0.08, 0.5, 0, 0.5, 0], [1.8, 0.4, 0.06, 0, 0.8, -0.22], [0.08, 0.5, 0.45, -0.8, 0.25, 0], [0.08, 0.5, 0.45, 0.8, 0.25, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodL); b.position.set(x, y, z); b.castShadow = true; bench.add(b); }
  bench.position.set(-2.5, heightAt(-2.5, 13.6), 13.6); bench.rotation.y = 0.35; g.add(bench);
  // sign + mailbox
  const sign = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), wood); post.position.y = 0.65; sign.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.07), woodL); board.position.y = 1.2; sign.add(board);
  sign.position.set(-10.5, heightAt(-10.5, 9), 9); sign.rotation.y = 0.5; g.add(sign);
  const mail = new THREE.Group();
  const mp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1, 0.08), wood); mp.position.y = 0.5; mail.add(mp);
  const mb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.5), mat('#b9a2e6')); mb.position.y = 1.1; mail.add(mb);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.12), mat('#ff6f98')); flag.position.set(0.19, 1.2, 0.05); mail.add(flag);
  mail.position.set(-8.4, heightAt(-8.4, 7.6), 7.6); g.add(mail);
  // lanterns along the path
  const lamps = [];
  for (const t of [0.25, 0.6, 0.92]) {
    const z = 6 + t * 8.5, x = -5.5 + t * 13.6 + 1.4;
    const l = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), mat('#3e3450')); p.position.y = 0.55; l.add(p);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), mat('#ffe2a0', { emissive: '#ffb860', emissiveIntensity: 0.3 })); head.position.y = 1.2; l.add(head); lamps.push(head);
    l.position.set(x, heightAt(x, z), z); g.add(l);
  }
  return { group: g, boat, bench, sign, mail, lamps, flag };
}
