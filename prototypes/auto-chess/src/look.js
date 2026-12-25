// Light and mood for the 3D view: the moon's night side, its fractures and the
// sky. Costs no extra draw calls. dread runs 0 to 1 and follows Exposure.
import * as THREE from 'three';

const TEAL = new THREE.Color(0.10, 0.36, 0.36), BLOOD = new THREE.Color(0.62, 0.07, 0.06);

// The soft light the sky throws on the ice, as a curve in the surface's facing.
// Fitted to buildSpaceEnvMap in render.js (off by at most 0.004), so the moon,
// the biggest thing on screen, needs no lookups for it. If that map changes,
// fit this again or drop the lights_fragment_maps line below.
const SKYLIGHT = `
        #ifdef USE_ENVMAP
        { vec3 w = normalize((vec4(geometryNormal, 0.0) * viewMatrix).xyz);
          vec3 e = vec3(0.13601, 0.11081, 0.08307) + vec3(-0.02624, -0.01443, -0.00515) * w.x + vec3(0.04633, 0.02480, 0.00880) * w.y + vec3(-0.04228, -0.04570, -0.03716) * w.z
            + vec3(-0.01867, -0.02042, -0.01793) * w.x * w.y + vec3(-0.04126, -0.03510, -0.02441) * w.y * w.z + vec3(0.02956, 0.02424, 0.01642) * w.x * w.z
            + vec3(-0.03597, -0.02342, -0.01232) * (w.x * w.x - w.z * w.z) + vec3(-0.03258, -0.01757, -0.00563) * w.y * w.y;
          iblIrradiance += PI * e * envMapIntensity; radiance += e * envMapIntensity; }
        #endif`;

const SHADES = 6, SCARS = 6; // ship shadows and burns drawn at once
export function dressMoon(material, sunDir, saturnDir) {
  const vecs = n => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
  const u = { uSun: { value: sunDir }, uSaturn: { value: saturnDir }, uDread: { value: 0 }, uT: { value: 0 }, uTeal: { value: TEAL }, uBlood: { value: BLOOD },
    uShade: vecs(SHADES), uShades: { value: 0 }, uScar: vecs(SCARS), uWave: { value: new THREE.Vector4(0, 1, 0, -1) }, uWaveK: { value: 0 } };
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDir = normalize(position);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vDir; uniform vec3 uSun, uSaturn, uTeal, uBlood; uniform float uDread, uT, uWaveK;
        uniform vec4 uShade[${SHADES}], uScar[${SCARS}], uWave; uniform int uShades;`)
      .replace('#include <lights_fragment_maps>', SKYLIGHT)
      .replace('#include <opaque_fragment>', `
        float sun = dot(vDir, uSun), day = smoothstep(-0.12, 0.42, sun);
        // Ships throw soft shadows on the ice.
        float shade = 1.0;
        if (sun > 0.0) for (int i = 0; i < ${SHADES}; i++) {
          if (i >= uShades) break;
          vec3 to = uShade[i].xyz - vDir; float along = dot(to, uSun);
          if (along > 0.0) shade *= 1.0 - 0.72 * smoothstep(uShade[i].w * 1.25, uShade[i].w * 0.35, length(to - uSun * along));
        }
        // Low sun reddens the ice; the night side is cold slate with a little of Saturn's light.
        outgoingLight *= shade * mix(vec3(0.42, 0.66, 0.92), mix(vec3(1.10, 0.82, 0.62), vec3(0.93, 0.95, 0.97), smoothstep(0.02, 0.46, sun)), day);
        float saturnshine = max(0.0, dot(vDir, uSaturn)) * (1.0 - day);
        outgoingLight += diffuseColor.rgb * (vec3(0.20, 0.15, 0.10) * saturnshine * (0.7 + 0.6 * dot(normal, normalize(vNormal))) * 0.45);
        // The fractures hold a light of their own, and it changes with Exposure.
        float crack = smoothstep(0.42, 0.86, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + diffuseColor.r + 0.01)); crack *= 0.35 + 0.65 * crack;
        float beat = 0.72 + 0.28 * sin(uT * (0.7 + uDread * 1.5) + vDir.y * 5.0 + vDir.x * 3.0);
        outgoingLight += mix(uTeal, uBlood, smoothstep(0.35, 0.85, uDread)) * crack * beat * (0.95 + 1.1 * uDread) * mix(1.0, 0.10, day);
        // Burns that cool from amber to soot, and the shockwave of a great ship dying.
        for (int i = 0; i < ${SCARS}; i++) {
          if (uScar[i].w <= 0.0) continue;
          float d = distance(vDir, uScar[i].xyz) * (1.0 + 0.5 * sin(vDir.x * 90.0) * sin(vDir.z * 80.0)), k = uScar[i].w;
          outgoingLight *= 1.0 - 0.75 * min(1.0, k * 1.6) * smoothstep(0.085, 0.015, d);
          outgoingLight += vec3(1.0, 0.36, 0.10) * k * k * 1.6 * smoothstep(0.040, 0.0, d);
        }
        if (uWaveK > 0.0) { float a = acos(clamp(dot(vDir, uWave.xyz), -1.0, 1.0)); outgoingLight += diffuseColor.rgb * vec3(1.0, 0.56, 0.26) * uWaveK * (exp(-pow((a - uWave.w * 2.6) * 11.0, 2.0)) * 1.8 + exp(-a * 3.0) * 1.2 * (1.0 - uWave.w)); }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'orbit-moon';
  return u;
}

// The sky warms from violet dusk to a bruise as Exposure climbs.
const CALM = new THREE.Color(1.0, .98, 1.0), DIRE = new THREE.Color(1.9, 0.66, 0.62);
// strange: { c: colour, k: how far it has taken over }, set by a strange sector.
export function skyTint(material, dread, strange) { material.color.copy(CALM).lerp(DIRE, dread * dread); if (strange && strange.k > 0.01) material.color.lerp(strange.c, strange.k); }

// Ship tags: a disc for your ships, a diamond for the hunter's, in role colours
// with a role letter big enough to read at arm's length.
export function tagTexture(roles, side) {
  const S = 96, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), c = S / 2, r = side ? 43 : 38;
  const shape = k => { g.beginPath(); if (side) { g.moveTo(c, c - k); g.lineTo(c + k, c); g.lineTo(c, c + k); g.lineTo(c - k, c); g.closePath(); } else g.arc(c, c, k, 0, Math.PI * 2); };
  shape(r + 4); g.fillStyle = 'rgba(12,14,15,.95)'; g.fill();
  shape(r); g.fillStyle = side ? '#e06a5c' : '#eadec6'; g.fill();
  g.save(); shape(r - 5); g.clip();
  g.fillStyle = roles[0].colour; g.fillRect(0, 0, S, S);
  if (roles[1]) { g.fillStyle = roles[1].colour; g.beginPath(); g.moveTo(S, 0); g.lineTo(S, S); g.lineTo(0, S); g.fill(); }
  g.restore();
  g.fillStyle = '#14110f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 46px system-ui, sans-serif';
  g.fillText(roles[0].name[0], c, c + 3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Is the moon between the camera and a point?
export function behindMoon(cam, p, R = 0.985) {
  const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, L2 = dx * dx + dy * dy + dz * dz;
  const t = -(cam.x * dx + cam.y * dy + cam.z * dz) / L2;
  if (t <= 0 || t >= 1) return false;
  const x = cam.x + dx * t, y = cam.y + dy * t, z = cam.z + dz * t;
  return x * x + y * y + z * z < R * R;
}
