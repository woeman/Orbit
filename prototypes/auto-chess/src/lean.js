// Fewer draw calls and less wasted light for the same picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Lights that cannot reach a pixel are skipped: fight flashes that are out, and
// the sun on the night side. Both used to run the full sum and add zero.
export function skipDarkLights() {
  const C = THREE.ShaderChunk, key = 'lights_fragment_begin', call = 'RE_Direct( directLight,';
  if (C[key].includes('/*lit*/')) return;
  C[key] = C[key].split(call).join('/*lit*/ if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0 ) ' + call);
}

// Joins the still parts under a group into one mesh per material. Parts in
// `keep`, and anything see-through or already joined, stay as they are.
// `cache` (a Map) and `key` let things that look the same share the result.
export function joinParts(group, { keep = [], cache = null, key = '' } = {}) {
  group.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(group.matrixWorld).invert(), sets = new Map();
  group.traverse(o => {
    if (!o.isMesh || o === group || keep.includes(o) || o.children.length || Array.isArray(o.material) || o.material.transparent) return;
    if (o.matrixWorld.determinant() < 0) return; // mirrored parts would turn inside out
    if (!sets.has(o.material)) sets.set(o.material, []);
    sets.get(o.material).push(o);
  });
  let n = 0;
  for (const [material, parts] of sets) {
    const id = key + '#' + n++;
    let g = cache && cache.get(id);
    if (!g) {
      g = mergeGeometries(parts.map(o => o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld))));
      if (!g) continue; // parts that don't fit together stay apart
      if (cache) cache.set(id, g);
    }
    for (const o of parts) o.removeFromParent();
    group.add(new THREE.Mesh(g, material));
  }
}
