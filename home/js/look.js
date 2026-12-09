// Shared look: toon materials with a 4-step ramp (painterly banding), small helpers.
import * as THREE from 'three';

let grad = null;
export function gradientMap() {
  if (grad) return grad;
  grad = new THREE.DataTexture(new Uint8Array([80, 150, 215, 255]), 4, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;
  return grad;
}
export const toon = (color, opts = {}) => new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts });

export function mesh(geo, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
export function box(w, h, d, mat, x, y, z, cast = true) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, cast);
  m.position.set(x, y, z);
  return m;
}
/** faceted normals for that low-poly look */
export function faceted(geo) { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); return g; }

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** list: [{ x, y, z, s:[sx,sy,sz], rx, ry }] */
export function instanced(geo, mat, list, { cast = false, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const o = new THREE.Object3D();
  list.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
    const s = p.s || [1, 1, 1];
    o.scale.set(s[0], s[1], s[2]);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.count = list.length;
  m.instanceMatrix.needsUpdate = true;
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

/** adds a gentle wind sway to an instanced material (taller vertices move more) */
export function addSway(mat, uTime, amount = 0.18) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3]);
        float sw = sin(uTime * 1.7 + ip.x * 0.6 + ip.z * 0.45) * ${amount.toFixed(3)} * position.y;
        transformed.x += sw; transformed.z += sw * 0.4;
      #endif`);
  };
}
