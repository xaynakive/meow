// Pearl: an original pixel-art hamster, shown as a camera-facing billboard with a soft shadow.
import * as THREE from 'three';
import { pearlSheet, pearlPortrait, PEARL } from './sprites.js';

export function buildPearl() {
  const canvas = pearlSheet();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / PEARL.n, 1);
  const mat = new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5, depthWrite: true });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, PEARL.bottom);
  const SIZE = 1.7 / (1 - PEARL.bottom - 4 / 40);
  sprite.scale.set(SIZE, SIZE, 1);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshBasicMaterial({ color: 0x2a1840, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.04; shadow.scale.set(1.3, 0.8, 1);
  const root = new THREE.Group();
  root.add(shadow, sprite);

  let t = 0, flip = false, blinkAt = 2, blink = 0;
  function show(i) {
    tex.repeat.x = (flip ? -1 : 1) / PEARL.n;
    tex.offset.x = flip ? (i + 1) / PEARL.n : i / PEARL.n;
  }
  function animate(dt, speed, air, sleepy, happy = 0) {
    t += dt;
    blinkAt -= dt;
    if (blinkAt < 0) { blink = 0.14; blinkAt = 2.4 + Math.random() * 3; }
    if (blink > 0) blink -= dt;
    let f = PEARL.frames.idle;
    if (happy) f = PEARL.frames.happy;
    else if (speed > 0.15) f = PEARL.frames.walk0 + (Math.floor(t * 9) % 4);
    else if (sleepy || blink > 0) f = PEARL.frames.blink;
    show(f);
    sprite.position.y = speed > 0.15 ? Math.abs(Math.sin(t * 9)) * 0.05 : Math.sin(t * 2.2) * 0.012;
    shadow.scale.set(1.3 - sprite.position.y, 0.8, 1);
  }
  function setFacing(dx) { if (dx > 0.2) flip = false; else if (dx < -0.2) flip = true; }
  function setTint(c) { mat.color.copy(c); }
  show(0);
  return { root, sprite, animate, setFacing, setTint, height: 1.7 };
}

/** Used by meow OS for the default profile picture. */
export function drawPearlPortrait(canvas, bg = '#f3eef6') { return pearlPortrait(canvas, bg); }
