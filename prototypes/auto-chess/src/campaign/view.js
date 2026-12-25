// Dresses the 3D view as another moon. The materials stay the same, so nothing
// has to be compiled again: only the pictures on them and Saturn's place change.
import * as THREE from 'three';
import { asset } from '../assets.js';

// sat: how far off Saturn is beside Enceladus's view of it, and how open its rings lie.
const LOOKS = {
  enceladus: { sat: 1, tilt: 0.36, geysers: true },
  iapetus: { sat: 1.62, tilt: 0.66, color: 'iapetus-color', normal: 'iapetus-normal' },
};
const made = {};
let now = 'enceladus';
// The pictures come as text in the page and are only unpacked when a moon needs them.
const text = Object.fromEntries(Object.values(LOOKS).flatMap(l => [l.color, l.normal]).filter(Boolean).map(k => [k, asset(k)]));

async function pictures(view, id) {
  const l = LOOKS[id], T = view.envTex;
  if (!l.color) return made[id] || (made[id] = { map: T.moonColor, normal: T.moonNormal });
  if (!made[id]) made[id] = Promise.all([[l.color, T.moonColor], [l.normal, T.moonNormal]].map(async ([k, like]) => {
    const b64 = await text[k]; if (!b64) return like;
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
    const t = new THREE.Texture(img);
    for (const p of ['wrapS', 'wrapT', 'colorSpace', 'anisotropy', 'minFilter', 'magFilter']) t[p] = like[p];
    t.needsUpdate = true; view.renderer.initTexture(t); return t;
  })).then(([map, normal]) => ({ map, normal }));
  return made[id];
}
export const isMoon = id => now === (id || 'enceladus');
export async function setMoon(view, id = 'enceladus') {
  const l = LOOKS[id] || LOOKS.enceladus, home = made.home || (made.home = view.saturn.position.clone());
  const { map, normal } = await pictures(view, LOOKS[id] ? id : 'enceladus');
  now = id;
  view.moon.material.map = map; view.moon.material.normalMap = normal;
  view.epic.black.material.uniforms.uMap.value = map;
  view.epic.geysers.visible = !!l.geysers;
  const sat = view.saturn, [planet, , ring] = sat.children;
  sat.position.copy(home).multiplyScalar(l.sat); sat.rotation.z = l.tilt; sat.updateMatrixWorld(true);
  planet.material.uniforms.uPos.value.copy(sat.position); ring.material.uniforms.uSatPos.value.copy(sat.position);
  planet.material.uniforms.uRingN.value.set(0, 0, 1).transformDirection(ring.matrixWorld);
}
