// The view: a Swiss lake that runs north to a wall of snowy Alps, built from big voxels.
import * as THREE from 'three';
import { Grid, B, meshGrid } from './vox.js';

function hash2(x, z) { let h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, s = (t) => t * t * (3 - 2 * t);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(zf) + (a - b - c + d) * s(xf) * s(zf);
}

export function createScenery(scene, { solidMat, waterMat }) {
  // mountains: a coarse voxel range, each block 4 world units
  const S = 4, GW = 70, GD = 18, GH = 26;
  const g = new Grid(GW, GH, GD);
  for (let z = 0; z < GD; z++) for (let x = 0; x < GW; x++) {
    const ridge = 1 - Math.abs(vnoise(x * 0.09, z * 0.09) * 2 - 1);
    const peaks = Math.pow(ridge, 2.2) * 19 + vnoise(x * 0.25 + 3, z * 0.25) * 4;
    const depth = (GD - z) / GD;               // taller toward the back
    const h = Math.max(1, Math.round(peaks * (0.45 + depth * 0.75) + 2));
    for (let y = 0; y < h; y++) {
      let b = B.ROCK;
      if (y === h - 1 && h > 8) b = B.SNOW;
      else if (y >= h - 2 && h > 13) b = B.SNOW;
      else if (h <= 6 && y === h - 1) b = B.GRASS;
      else if (y < 3 && z > GD - 6) b = B.GRASS;
      g.set(x, y, z, b);
    }
  }
  const geo = meshGrid(g).base;
  const mtn = new THREE.Group();
  for (const k of ['solid']) if (geo[k]) {
    const mesh = new THREE.Mesh(geo[k], solidMat);
    mtn.add(mesh);
  }
  mtn.scale.setScalar(S);
  mtn.position.set(-104, 0, -150);
  scene.add(mtn);

  // the lake wraps all the way around the island, out to the haze
  const lakeGeo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
  const uv = lakeGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 700, uv.getY(i) * 700);
  const lake = new THREE.Mesh(lakeGeo, waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(36, 3.86, 38);
  lake.renderOrder = 1;
  scene.add(lake);

  // a little sailboat drifting on the lake
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.9), new THREE.MeshLambertMaterial({ color: 0xf6ecd9 }));
  const sail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 3, 0), new THREE.Vector3(1.4, 0.3, 0)]), new THREE.MeshLambertMaterial({ color: 0xfbd3de, side: THREE.DoubleSide }));
  sail.geometry.computeVertexNormals();
  boat.add(hull, sail);
  boat.position.set(10, 4.05, -18);
  scene.add(boat);
  let t = 0;
  return {
    update(dt) { t += dt; boat.position.x = 36 + Math.sin(t * 0.03) * 40; boat.rotation.z = Math.sin(t * 1.2) * 0.04; boat.position.y = 4.05 + Math.sin(t * 1.5) * 0.05; },
  };
}
