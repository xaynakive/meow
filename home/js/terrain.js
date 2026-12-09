// The cliff-top meadow island, the lake to the horizon, the Alps in the haze, and everything growing.
import * as THREE from 'three';
import { toon, mesh, rng, instanced, faceted, addSway } from './look.js';
import { ISLAND, islandR, inIsland, islandPoints, HOUSE } from './world.js';

const SEASON = {
  spring: { cap: '#93c741', light: '#c3e04c', dark: '#2f7d5b', rim: '#dcb24c', tuft: '#7fbf3f', leafA: '#ff9cc6', leafB: '#f0679f', flower: '#ff4f9a', bush: '#2f7d4f', flowers: true },
  summer: { cap: '#86c23a', light: '#cbe24c', dark: '#2a7552', rim: '#e3b84a', tuft: '#6fb436', leafA: '#7fc44a', leafB: '#3f9142', flower: '#ffd23f', bush: '#2a7348', flowers: true },
  autumn: { cap: '#c7b14a', light: '#e8c25a', dark: '#8a5f3a', rim: '#eb9a3c', tuft: '#d4a040', leafA: '#ff9a3c', leafB: '#e2572b', flower: '#ff7a33', bush: '#8a5a2e', flowers: true },
  winter: { cap: '#eef3fb', light: '#ffffff', dark: '#c6d2ea', rim: '#e4e8f2', tuft: '#dde5f2', leafA: '#f2f5fb', leafB: '#c9d6ea', flower: '#ffffff', bush: '#d6e0ee', flowers: false },
};
const TREES = [[12, 30], [16, 22], [11, 42], [14, 52], [22, 60], [44, 62], [54, 56], [60, 44], [58, 30], [52, 23], [20, 40], [48, 42], [39, 58], [26, 51]];

const waterVert = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const waterFrag = /* glsl */`
uniform float uTime, uNight; uniform vec3 uSunDir, uSunCol, uDeep, uHor;
varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec2 p = vW.xz; float t = uTime;
  vec3 N = normalize(vec3(sin(p.x * 0.6 + t * 1.1) * 0.05 + sin(p.y * 0.9 - t * 0.8 + p.x * 0.3) * 0.04, 1.0,
                          cos(p.y * 0.7 + t * 0.9) * 0.05 + sin(p.x * 1.3 + t) * 0.03));
  vec3 R = reflect(-V, N);
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  vec3 col = mix(uDeep, uHor, fres * 0.85);
  float s = max(dot(R, normalize(uSunDir)), 0.0);
  vec2 cell = floor(p * vec2(0.9, 2.6) + vec2(0.0, t * 0.6));
  float sp = step(0.8, hash(cell + floor(t * 3.0)));
  col += uSunCol * (pow(s, 400.0) * 2.2 + pow(s, 28.0) * 0.32 + sp * pow(s, 5.0) * 1.1);
  float band = smoothstep(0.93, 1.0, sin(p.y * 0.22 + sin(p.x * 0.05) * 2.0 + t * 0.3));
  col = mix(col, uHor, band * 0.1);
  float d = length(vW.xz - cameraPosition.xz);
  col = mix(col, uHor, smoothstep(160.0, 1150.0, d));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createTerrain(scene) {
  const R = rng(11);
  const colliders = [];
  const uTime = { value: 0 };
  const houseZone = (x, z) => x > HOUSE.x0 - 1.6 && x < HOUSE.x1 + 1.6 && z > HOUSE.z0 - 1.6 && z < HOUSE.z1 + 1.8;
  const pathZone = (x, z) => x > 30 && x < 34 && z > 31;
  const free = (x, z, pad = 1) => inIsland(x, z, pad) && !houseZone(x, z) && !pathZone(x, z);
  const scatter = (n, pad, fn) => {
    const out = []; let guard = 0;
    while (out.length < n && guard++ < n * 60) {
      const x = ISLAND.cx + (R() * 2 - 1) * ISLAND.rx, z = ISLAND.cz + (R() * 2 - 1) * ISLAND.rz;
      if (free(x, z, pad)) out.push(fn(x, z));
    }
    return out;
  };

  // ---- island: flat meadow on top of sandstone cliffs
  const pts = islandPoints(96);
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(Math.PI / 2); geo.translate(0, 4, 0); geo.computeVertexNormals();
  const capMat = toon(SEASON.spring.cap), cliffMat = toon('#b8796a');
  const island = mesh(geo, [capMat, cliffMat], false, true);
  scene.add(island);

  // a second, lower ledge so the cliff reads in layers
  const pts2 = islandPoints(96, 1.035);
  const ledge = new THREE.ExtrudeGeometry(new THREE.Shape(pts2.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 4, bevelEnabled: false, curveSegments: 1 });
  ledge.rotateX(Math.PI / 2); ledge.translate(0, 1.6, 0); ledge.computeVertexNormals();
  scene.add(mesh(ledge, [toon('#9a6a6e'), toon('#8f5f68')], false, true));

  // rocks along the cliff face
  const rocks = [];
  for (let i = 0; i < 120; i++) {
    const th = (i / 120) * Math.PI * 2 + R() * 0.04, r = islandR(th) * (1.01 + R() * 0.03);
    const s = 0.9 + R() * 1.9;
    rocks.push({ x: ISLAND.cx + Math.cos(th) * ISLAND.rx * r, y: 0.4 + R() * 2.6, z: ISLAND.cz + Math.sin(th) * ISLAND.rz * r, s: [s, s * (0.6 + R() * 0.6), s], ry: R() * 6, rx: R() });
  }
  scene.add(instanced(faceted(new THREE.IcosahedronGeometry(1, 0)), toon('#8d6577'), rocks, { cast: true }));

  // painterly light and dark grass patches
  const disc = new THREE.CircleGeometry(1, 7); disc.rotateX(-Math.PI / 2);
  const lightMat = toon(SEASON.spring.light, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const darkMat = toon(SEASON.spring.dark, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  scene.add(instanced(disc, lightMat, scatter(44, 2.2, (x, z) => { const s = 1.5 + R() * 3.6; return { x, y: 4.012, z, s: [s, 1, s * (0.55 + R() * 0.5)], ry: R() * 6 }; })));
  scene.add(instanced(disc, darkMat, scatter(38, 2.2, (x, z) => { const s = 1.2 + R() * 3; return { x, y: 4.02, z, s: [s, 1, s * (0.55 + R() * 0.5)], ry: R() * 6 }; })));

  // stepping-stone path from the door
  const stones = [];
  for (let z = 32.2; z < 63; z += 1.25) stones.push({ x: 32 + Math.sin(z * 0.3) * 0.6, y: 4.04, z, s: [0.8 + R() * 0.3, 1, 0.75 + R() * 0.3], ry: R() * 6 });
  scene.add(instanced(new THREE.CylinderGeometry(0.55, 0.62, 0.1, 7), toon('#f0e2c6'), stones));

  // flower clumps (hot-pink hearts in spring)
  const clumps = [...scatter(40, 2.5, (x, z) => ({ x, z })), ...[[27, 33], [29.4, 33.2], [35.5, 33.1], [38, 33.4], [41, 33], [44.5, 33.3]].map(([x, z]) => ({ x, z }))];
  const bushMat = toon(SEASON.spring.bush), flowerMat = toon(SEASON.spring.flower);
  const bushes = clumps.map(({ x, z }) => ({ x, y: 4.15, z, s: [1.1 + R() * 0.5, 0.55, 1 + R() * 0.5], ry: R() * 6 }));
  const flowers = [];
  for (const { x, z } of clumps) for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * 1.05; const s = 0.13 + R() * 0.08; flowers.push({ x: x + Math.cos(a) * r, y: 4.42 + R() * 0.22, z: z + Math.sin(a) * r * 0.8, s: [s, s, s], ry: R() * 6 }); }
  const bushMesh = instanced(faceted(new THREE.IcosahedronGeometry(0.55, 0)), bushMat, bushes, { cast: true });
  const flowerMesh = instanced(faceted(new THREE.IcosahedronGeometry(1, 0)), flowerMat, flowers);
  scene.add(bushMesh, flowerMesh);

  // tall golden grass along the cliff edge and short tufts in the meadow
  const blade = new THREE.ConeGeometry(0.09, 1, 3); blade.translate(0, 0.5, 0);
  const rimMat = toon(SEASON.spring.rim); addSway(rimMat, uTime, 0.2);
  const tuftMat = toon(SEASON.spring.tuft); addSway(tuftMat, uTime, 0.14);
  const rim = [];
  for (let i = 0; i < 1100; i++) {
    const th = R() * Math.PI * 2, rr = islandR(th) * (1 - R() * 0.075) - 0.012;
    const x = ISLAND.cx + Math.cos(th) * ISLAND.rx * rr, z = ISLAND.cz + Math.sin(th) * ISLAND.rz * rr;
    if (houseZone(x, z) || pathZone(x, z)) continue;
    rim.push({ x, y: 3.98, z, s: [1, 0.7 + R() * 1.0, 1], rz: (R() - 0.5) * 0.4 });
  }
  scene.add(instanced(blade, rimMat, rim));
  scene.add(instanced(blade, tuftMat, scatter(520, 1, (x, z) => ({ x, y: 3.98, z, s: [1, 0.3 + R() * 0.35, 1], rz: (R() - 0.5) * 0.5 }))));

  // chunky round trees
  const trunkMat = toon('#7a4a3c'), leafA = toon(SEASON.spring.leafA), leafB = toon(SEASON.spring.leafB);
  const blob = faceted(new THREE.IcosahedronGeometry(1, 1));
  const trees = [];
  for (const [x, z] of TREES) {
    const g = new THREE.Group(), s = 0.9 + R() * 0.4;
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.38, 2.6, 6), trunkMat)).position.y = 1.3;
    const canopy = new THREE.Group(); canopy.position.y = 2.5;
    for (const [bx, by, bz, br, m] of [[0, 1.1, 0, 1.9, leafA], [1.1, 0.4, 0.4, 1.3, leafB], [-1, 0.5, -0.3, 1.4, leafB], [0.2, 2.2, -0.2, 1.2, leafA]]) {
      const b = mesh(blob, m); b.position.set(bx, by, bz); b.scale.setScalar(br); canopy.add(b);
    }
    g.add(canopy); g.position.set(x, 4, z); g.scale.setScalar(s); g.rotation.y = R() * 6;
    scene.add(g);
    trees.push({ canopy, ph: R() * 6 });
    colliders.push({ min: [x - 0.4, 4, z - 0.4], max: [x + 0.4, 8, z + 0.4] });
  }

  // white four-point sparkles
  const st = document.createElement('canvas'); st.width = st.height = 9;
  const sx = st.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(4, 0, 1, 9); sx.fillRect(0, 4, 9, 1); sx.fillRect(3, 3, 3, 3);
  const stTex = new THREE.CanvasTexture(st); stTex.magFilter = stTex.minFilter = THREE.NearestFilter; stTex.colorSpace = THREE.SRGBColorSpace;
  const sparkles = scatter(30, 1.5, (x, z) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stTex, transparent: true, depthWrite: false }));
    sp.position.set(x, 4.5 + R() * 1.4, z); scene.add(sp);
    return { sp, ph: R() * 10 };
  });

  // the lake, to the horizon in every direction
  const wu = { uTime, uNight: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.ShaderMaterial({ uniforms: wu, vertexShader: waterVert, fragmentShader: waterFrag }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.3; water.receiveShadow = false;
  scene.add(water);
  // shore foam
  const foamGeo = new THREE.ShapeGeometry(new THREE.Shape(islandPoints(96, 1.075).map(([x, z]) => new THREE.Vector2(x, z))));
  foamGeo.rotateX(Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  foam.position.y = 0.34; scene.add(foam);

  // the Alps, fading into haze
  const mtnMat = toon('#ffffff', { vertexColors: true });
  const rock = new THREE.Color('#6d6a9a'), snow = new THREE.Color('#f4f6ff');
  for (let i = 0; i < 34; i++) {
    const a = -1.9 + (i / 33) * 3.8 + (R() - 0.5) * 0.08, dist = 430 + R() * 180;
    const r = 50 + R() * 85, h = 80 + R() * 130;
    const g = new THREE.ConeGeometry(r, h, 5 + Math.floor(R() * 3), 2).toNonIndexed();
    const p = g.attributes.position, cols = [];
    for (let k = 0; k < p.count; k++) {
      const yy = p.getY(k);
      if (yy < h / 2 - 1 && yy > -h / 2 + 1) { p.setX(k, p.getX(k) * (0.85 + R() * 0.3)); p.setZ(k, p.getZ(k) * (0.85 + R() * 0.3)); }
      const tt = (yy + h / 2) / h;
      const c = tt > 0.55 ? snow : rock;
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mtnMat);
    m.position.set(36 + Math.sin(a) * dist, h / 2 - 8, 38 - Math.cos(a) * dist);
    scene.add(m);
  }

  // a little sailboat
  const boat = new THREE.Group();
  boat.add(mesh(new THREE.BoxGeometry(2.6, 0.55, 1), toon('#f6ead6')));
  const sailGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.2, 0.3, 0), new THREE.Vector3(-0.2, 3.4, 0), new THREE.Vector3(1.4, 0.3, 0)]);
  sailGeo.computeVertexNormals();
  boat.add(mesh(sailGeo, toon('#ffd3df', { side: THREE.DoubleSide })));
  scene.add(boat);

  function setSeason(s) {
    const c = SEASON[s] ?? SEASON.spring;
    capMat.color.set(c.cap); lightMat.color.set(c.light); darkMat.color.set(c.dark);
    rimMat.color.set(c.rim); tuftMat.color.set(c.tuft);
    leafA.color.set(c.leafA); leafB.color.set(c.leafB);
    bushMat.color.set(c.bush); flowerMat.color.set(c.flower);
    flowerMesh.visible = c.flowers;
  }

  let t = 0;
  function update(dt, sky) {
    t += dt; uTime.value = t;
    wu.uSunDir.value.copy(sky.dir);
    wu.uSunCol.value.copy(sky.cur.sun).multiplyScalar(sky.night > 0.5 ? 0.7 : 1);
    wu.uDeep.value.copy(sky.cur.water); wu.uHor.value.copy(sky.cur.hor);
    for (const tr of trees) tr.canopy.rotation.z = Math.sin(t * 0.8 + tr.ph) * 0.025;
    for (const s of sparkles) { const k = Math.max(0, Math.sin(t * 2.2 + s.ph)); s.sp.scale.setScalar(0.08 + k * 0.32); s.sp.material.opacity = 0.3 + k * 0.7; }
    const a = t * 0.012;
    boat.position.set(36 + Math.cos(a) * 72, 0.55 + Math.sin(t * 1.5) * 0.06, 34 + Math.sin(a) * 66);
    boat.rotation.set(0, -a, Math.sin(t * 1.2) * 0.05);
    foam.scale.setScalar(1 + Math.sin(t * 0.9) * 0.004);
    foam.material.opacity = 0.28 + Math.sin(t * 0.9) * 0.08;
  }

  return { ground: [island], colliders, update, setSeason };
}
