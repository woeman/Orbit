// three.js view of the sphere board: Enceladus, Saturn, two hex shells, ships
// with their refits on the hull, and fight effects. Reads game and battle
// state; never changes it.
import * as THREE from 'three';
import { dressMoon, skyTint, tagTexture, behindMoon } from './look.js';
import { Pace, startStep } from './pace.js';
import { sharpness } from './store.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HULL_KEYS, ENV_MIME } from 'virtual:art-keys';
import { asset } from './assets.js';
import { skipDarkLights, joinParts } from './lean.js';
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, BEARINGS, MOON_R, dot } from './geo.js';
import { HULLS, ROLES } from './data.js';
import { Fx } from './fx.js';
import { Epic } from './epic.js';

const C = {
  void: 0x0e0d10, teal: 0x2f7274, tealLight: 0x6cb8b4, ochre: 0xcf743a, cream: 0xeae0c8,
  amber: 0xeeb366, brassDim: 0xb89362, crimson: 0xd9564e, warn: 0xfa9579,
  magenta: 0x94436e, violet: 0x7b5ca0, glow: 0xb694d4, charcoal: 0x26292b,
};

// Primary single-side key sun vector: grazing side-key carves a deep dramatic
// shadow hemisphere & raking geological relief across Enceladus and Saturn (ice-shadow.png).
const SUN_DIR = new THREE.Vector3(-0.91, 0.34, 0.24).normalize();

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- environment & procedural textures ----------
function loadEnvTextures(maxAniso = 4) {
  const aniso = Math.min(8, Math.max(1, maxAniso));
  const map = {};
  const specs = [
    ['moonColor',  true,  THREE.RepeatWrapping, THREE.ClampToEdgeWrapping],
    ['moonNormal', false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping],
    ['saturn',     true,  THREE.RepeatWrapping, THREE.ClampToEdgeWrapping],
    ['rings',      true,  THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping],
    ['sky',        true,  THREE.RepeatWrapping, THREE.ClampToEdgeWrapping],
    ['plates',     true,  THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping],
  ];
  const promises = specs.map(([key, isColor, wrapS, wrapT]) => new Promise(resolve => {
    const img = new Image();
    const tex = new THREE.Texture(img);
    tex.wrapS = wrapS;
    tex.wrapT = wrapT;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    // Only the moon is ever seen edge on. The far pictures are always magnified.
    tex.anisotropy = key.startsWith('moon') ? aniso : 1;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    // Unpacked off to the side first, so showing it doesn't stall a frame.
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { tex.needsUpdate = true; resolve(); });
    img.onerror = () => resolve();
    asset(key).then(b64 => { if (b64) img.src = `data:${ENV_MIME[key]};base64,${b64}`; else resolve(); });
    map[key] = tex;
  }));
  return { map, ready: Promise.all(promises) };
}

// Subtle cosmic IBL for metallic ships and weathered colony domes so they remain
// readable on Enceladus's deep shadow side without washing out the moon's shadow.
function buildSpaceEnvMap(renderer) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0.0, '#2a333b');
  bg.addColorStop(0.45, '#3b3430');
  bg.addColorStop(0.75, '#2b3b42');
  bg.addColorStop(1.0, '#222b32');
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 64);
  // Warm sunward hemisphere lift
  const sunG = g.createRadialGradient(26, 22, 2, 26, 22, 34);
  sunG.addColorStop(0, 'rgba(242,226,196,0.95)');
  sunG.addColorStop(0.5, 'rgba(218,186,144,0.40)');
  sunG.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sunG; g.fillRect(0, 0, 128, 64);
  // Warm dusty ochre bounce from Saturn (+X)
  const satG = g.createRadialGradient(96, 30, 2, 96, 30, 34);
  satG.addColorStop(0, 'rgba(214,160,104,0.72)');
  satG.addColorStop(0.55, 'rgba(156,112,76,0.28)');
  satG.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = satG; g.fillRect(0, 0, 128, 64);
  // Cool icy Enceladus bounce from below / far flank
  const iceG = g.createRadialGradient(64, 52, 2, 64, 52, 36);
  iceG.addColorStop(0, 'rgba(130,178,188,0.58)');
  iceG.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = iceG; g.fillRect(0, 0, 128, 64);

  const src = new THREE.CanvasTexture(cv);
  src.mapping = THREE.EquirectangularReflectionMapping;
  src.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(src);
  src.dispose();
  pmrem.dispose();
  return rt.texture;
}

function dotTexture(colour = '#ffffff', soft = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, colour);
  grad.addColorStop(soft ? 0.24 : 0.72, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

// Fine crisp targeting ring with cardinal ticks (for selection & unseen echoes).
function ringSpriteTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.strokeStyle = '#eae0c8';
  g.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const a0 = i * Math.PI / 2 + 0.16;
    const a1 = (i + 1) * Math.PI / 2 - 0.16;
    g.beginPath(); g.arc(64, 64, 48, a0, a1); g.stroke();
    const ang = i * Math.PI / 2;
    g.beginPath();
    g.moveTo(64 + Math.cos(ang) * 42, 64 + Math.sin(ang) * 42);
    g.lineTo(64 + Math.cos(ang) * 56, 64 + Math.sin(ang) * 56);
    g.stroke();
  }
  return new THREE.CanvasTexture(cv);
}

// Badges repeat across a run, so each is drawn once and kept.
const badges = new Map(); // one per side and set of roles
function badgeFor(ship, side) {
  const k = [side, ...ship.roles].join('|');
  if (!badges.has(k)) badges.set(k, tagTexture(ship.roles.map(r => ROLES[r]), side));
  return badges.get(k);
}

// ---------- ship models (GLB hulls + hardpoint-mounted refits) ----------
export const SHIP_SCALE = 1.6;
const geoCache = new Map();
function cached(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

const hullTemplates = new Map();
let hullsLoaded = false;
let hullLoadPromise = null;

function base64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export function preloadHulls() {
  if (hullLoadPromise) return hullLoadPromise;
  const loader = new GLTFLoader();
  hullLoadPromise = Promise.all(
    HULL_KEYS.map(async key => { const b64 = await asset(key); if (b64) await new Promise((resolve, reject) => {
      loader.parse(base64ToArrayBuffer(b64), '', gltf => {
        gltf.scene.traverse(o => {
          if (o.isMesh && o.material) {
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            for (const mt of ms) {
              if (mt.emissiveMap) mt.emissiveIntensity = 2.4;
              if ('envMapIntensity' in mt) mt.envMapIntensity = 2.7;
            }
          }
        });
        hullTemplates.set(key, gltf.scene);
        resolve();
      }, reject);
    }); }),
  ).then(() => { hullsLoaded = true; });
  return hullLoadPromise;
}

function mats(side) {
  if (side === 0) return {
    body: new THREE.MeshStandardMaterial({ color: C.teal, roughness: 0.72, metalness: 0.28, envMapIntensity: 1.25 }),
    trim: new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.76, metalness: 0.14, envMapIntensity: 1.25 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3640, roughness: 0.65, metalness: 0.42, envMapIntensity: 1.25 }),
    glow: new THREE.MeshBasicMaterial({ color: C.ochre }),
    veil: new THREE.MeshStandardMaterial({ color: 0x3b2f52, roughness: 0.4, metalness: 0.2, emissive: C.violet, emissiveIntensity: 0.35, envMapIntensity: 1.1 }),
    core: new THREE.MeshBasicMaterial({ color: 0xeeb366 }),
  };
  return {
    body: new THREE.MeshStandardMaterial({ color: 0x5b4a54, roughness: 0.5, metalness: 0.4, envMapIntensity: 1.25 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xb8a990, roughness: 0.65, metalness: 0.15, envMapIntensity: 1.25 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x18141c, roughness: 0.5, metalness: 0.5, envMapIntensity: 1.25 }),
    glow: new THREE.MeshBasicMaterial({ color: C.crimson }),
    veil: new THREE.MeshStandardMaterial({ color: 0x251a2c, roughness: 0.4, metalness: 0.2, emissive: C.magenta, emissiveIntensity: 0.4, envMapIntensity: 1.1 }),
    core: new THREE.MeshBasicMaterial({ color: 0xe64545 }),
  };
}

// Ships point along +Z, with +Y away from the moon.
function cyl(r1, r2, l, seg = 10) { return cached('cyl' + r1 + r2 + l + seg, () => new THREE.CylinderGeometry(r1, r2, l, seg).rotateX(Math.PI / 2)); }
function ball(r) { return cached('ball' + r, () => new THREE.SphereGeometry(r, 10, 8)); }
function torus(r, t) { return cached('tor' + r + t, () => new THREE.TorusGeometry(r, t, 6, 18)); }

function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }

// Hull model lengths & radii (in model units before scaling, matching art/hulls GLBs).
export const LEN = { corvette: 0.9, destroyer: 1.3, cruiser: 1.4, battleship: 1.75, titan: 2.4 };
export const RAD = { corvette: 0.12, destroyer: 0.15, cruiser: 0.15, battleship: 0.3, titan: 0.34 };
// Actual midship waist radii of the sculpted GLBs so armour collars & struts hug the hull tightly.
const WAIST_R = { corvette: 0.088, destroyer: 0.175, cruiser: 0.178, battleship: 0.295, titan: 0.245 };

// Marks where fire comes out. epic.js draws every flame on the board at once.
function jet(r) { const o = new THREE.Object3D(); o.userData.jet = r; return o; }

// Parent each refit directly to its named hp_* empty inside the loaded GLB hull.
function attachRefit(kind, hull, m, side, hullRoot) {
  const L = LEN[hull], R = WAIST_R[hull];
  const mount = (name, obj) => {
    const hp = hullRoot.getObjectByName(name);
    (hp || hullRoot).add(obj);
    return hp;
  };
  if (kind === 'coil') {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.065, 0.078, 0.06), m.dark, 0, 0, 0)).rotation.x = Math.PI / 2;
    g.add(mesh(cyl(0.028, 0.036, 0.08, 6), m.dark, 0, -0.04, 0)).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) g.add(mesh(cyl(0.014, 0.014, 0.28, 6), m.trim, s * 0.034, 0.025, 0.14));
    mount('hp_coil', g);
  } else if (kind === 'spine') {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.026, 0.036, L * 0.86, 8), m.dark, 0, 0, -L * 0.43));
    g.add(mesh(cyl(0.044, 0.044, 0.055), m.trim, 0, 0, 0));
    mount('hp_spine', g);
  } else if (kind === 'flak') {
    const g = new THREE.Group();
    const fr = R + 0.045;
    g.add(mesh(torus(fr, 0.015), m.trim, 0, 0, 0));
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      g.add(mesh(cyl(0.011, 0.011, 0.11, 5), m.dark, Math.cos(a) * fr, Math.sin(a) * fr, 0.055));
    }
    mount('hp_flak', g);
  } else if (kind === 'veil') {
    for (const [s, hpName] of [[1, 'hp_veil_R'], [-1, 'hp_veil_L']]) {
      const g = new THREE.Group();
      const strut = mesh(cyl(0.016, 0.018, 0.14, 6), m.dark, -s * 0.06, 0, 0);
      strut.rotation.z = Math.PI / 2;
      g.add(strut);
      const vane = new THREE.Mesh(cached('vaneplane' + hull, () => {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(L * 0.48, 0.02); sh.lineTo(L * 0.30, R * 0.95); sh.lineTo(0, R * 0.62); sh.closePath();
        return new THREE.ShapeGeometry(sh);
      }), m.veil);
      vane.material.side = THREE.DoubleSide;
      vane.rotation.set(0, -Math.PI / 2, s * 0.85);
      g.add(vane);
      mount(hpName, g);
    }
  } else if (kind === 'mast') {
    const g = new THREE.Group();
    const pole = mesh(cyl(0.012, 0.016, 0.28, 6), m.dark, 0, -0.02, 0);
    pole.rotation.x = Math.PI / 2;
    g.add(pole);
    const dish = mesh(cached('dish', () => new THREE.SphereGeometry(0.095, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6)), m.trim, 0, 0.11, 0);
    dish.rotation.x = -0.6;
    g.add(dish);
    mount('hp_mast', g);
  } else if (kind === 'plate') {
    const g = new THREE.Group();
    g.add(mesh(cyl(R * 1.12, R * 1.12, L * 0.20, 12), m.trim, 0, 0, 0));
    g.add(mesh(cyl(R * 1.08, R * 1.08, L * 0.14, 12), m.trim, 0, 0, -L * 0.28));
    mount('hp_plate', g);
  } else if (kind === 'drive') {
    for (const [s, hpName] of [[1, 'hp_drive_R'], [-1, 'hp_drive_L']]) {
      const g = new THREE.Group();
      const pylon = mesh(cyl(0.022, 0.028, 0.18, 6), m.dark, -s * 0.08, 0.01, 0.02);
      pylon.rotation.z = Math.PI / 2;
      g.add(pylon);
      g.add(mesh(cyl(0.048, 0.084, 0.16, 8), m.dark, 0, 0, 0));
      const j = jet(0.05); j.position.z = -0.08; g.add(j);
      mount(hpName, g);
    }
  } else if (kind === 'baffle') {
    // A long open sleeve with fins that hides the engine glow.
    const g = new THREE.Group(), r0 = R * 0.62;
    const sleeve = new THREE.Mesh(cached('sleeve' + hull, () => new THREE.CylinderGeometry(r0 * 1.12, r0 * 1.42, L * 0.17, 14, 1, true).rotateX(Math.PI / 2)), m.dark);
    sleeve.material.side = THREE.DoubleSide;
    g.add(sleeve);
    g.add(mesh(torus(r0 * 1.42, 0.012), m.trim, 0, 0, -L * 0.085));
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + 0.5, rod = mesh(cyl(0.009, 0.014, L * 0.22, 5), m.trim, Math.cos(a) * r0 * 1.36, Math.sin(a) * r0 * 1.36, 0);
      g.add(rod);
    }
    mount('hp_engine', g);
  } else if (kind === 'grapnel') {
    // A cable drum under the bow with three hooked prongs.
    const g = new THREE.Group();
    const drum = mesh(cyl(0.04, 0.04, 0.09, 10), m.dark, 0, 0, 0); drum.rotation.y = Math.PI / 2; g.add(drum);
    g.add(mesh(cyl(0.011, 0.011, 0.2, 5), m.trim, 0, 0, 0.12));
    for (let k = 0; k < 3; k++) {
      const hook = mesh(cached('hook', () => new THREE.TorusGeometry(0.05, 0.010, 5, 10, Math.PI * 0.8)), m.trim, 0, 0, 0.22);
      hook.rotation.set(0, Math.PI / 2, 0); hook.rotateX(k * Math.PI * 2 / 3); hook.translateY(0.05);
      g.add(hook);
    }
    g.position.set(0, -R * 1.05, L * 0.24);
    hullRoot.add(g);
  } else if (kind === 'aegis') {
    // Two field hoops standing clear of the hull, with amber emitters.
    const g = new THREE.Group(), r0 = R * 1.2 + 0.12;
    for (const z of [L * 0.09, -L * 0.07]) g.add(mesh(torus(r0, 0.011), m.trim, 0, 0, z));
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * r0, y = Math.sin(a) * r0;
      g.add(mesh(cyl(0.012, 0.012, L * 0.17, 5), m.dark, x, y, L * 0.01));
      g.add(mesh(ball(0.026), m.core, x, y, L * 0.01));
    }
    hullRoot.add(g);
  } else if (kind === 'mend') {
    // Three small tenders keeping station round the hull.
    for (let k = 0; k < 3; k++) {
      const a = 0.6 + k * 2.1, g = new THREE.Group();
      g.add(mesh(ball(0.03), m.trim));
      g.add(mesh(torus(0.045, 0.007), m.dark));
      g.add(mesh(ball(0.012), m.core, 0, 0, 0.03));
      g.scale.setScalar(1.4);
      g.position.set(Math.cos(a) * (R * 1.3 + 0.16), Math.sin(a) * (R * 1.3 + 0.16), L * (0.22 - k * 0.2));
      hullRoot.add(g);
    }
  } else if (kind === 'relay') {
    // A stacked-disc aerial, set back from the sensor mast.
    const g = new THREE.Group();
    const pole = mesh(cyl(0.010, 0.016, 0.34, 6), m.dark, 0, 0.12, 0); pole.rotation.x = Math.PI / 2; g.add(pole);
    [0.075, 0.055, 0.036].forEach((r, i) => { const d = mesh(cyl(r, r, 0.012, 14), m.trim, 0, 0.09 + i * 0.075, 0); d.rotation.x = Math.PI / 2; g.add(d); });
    g.add(mesh(ball(0.017), m.core, 0, 0.30, 0));
    g.position.z = -0.14;
    mount('hp_mast', g);
  }
}

// One look for every hull part: a rim light so dark hulls read against dark
// space, a flash when hit, a shimmer when cloaked and a burn-away when lost.
// All parts of a ship share one set of uniforms, and all ships one program.
const RIM = [new THREE.Color(0.42, 0.60, 0.58), new THREE.Color(0.66, 0.16, 0.14)];
function dressShip(root, side) {
  const u = { uHit: { value: 0 }, uBurn: { value: 0 }, uGhost: { value: 0 }, uWorn: { value: 0 }, uT: { value: 0 }, uRim: { value: RIM[side ? 1 : 0] } };
  const list = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const mt of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!mt.isMeshStandardMaterial || list.includes(mt)) continue;
      list.push(mt);
      mt.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjP;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vObjP; uniform float uHit, uBurn, uGhost, uWorn, uT; uniform vec3 uRim;
          float sHash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 43758.5); }
          float sNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(sHash(i), sHash(i + vec3(1,0,0)), f.x), mix(sHash(i + vec3(0,1,0)), sHash(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(sHash(i + vec3(0,0,1)), sHash(i + vec3(1,0,1)), f.x), mix(sHash(i + vec3(0,1,1)), sHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
          .replace('#include <opaque_fragment>', `
          float rimK = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.4);
          outgoingLight += uRim * rimK * (1.0 - uBurn);
          if (uWorn > 0.0) {
            float w = sNoise(vObjP * 11.0);
            outgoingLight *= 1.0 - 0.55 * uWorn * smoothstep(0.45, 0.7, w);
            outgoingLight += vec3(0.85, 0.28, 0.07) * uWorn * smoothstep(0.70, 0.80, w) * (0.55 + 0.45 * sin(uT * 7.0 + w * 40.0));
          }
          if (uBurn > 0.0) {
            float n = sNoise(vObjP * 9.0) * 0.7 + sNoise(vObjP * 23.0) * 0.3;
            if (n < uBurn * 1.05 - 0.05) discard;
            outgoingLight = outgoingLight * (1.0 - 0.75 * min(1.0, uBurn * 2.0)) + vec3(1.0, 0.36, 0.09) * 1.7 * smoothstep(uBurn + 0.13, uBurn, n);
          }
          outgoingLight = mix(outgoingLight, vec3(1.0, 0.80, 0.56) * 1.2, uHit * 0.55);
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.30, 0.30, 0.42) + vec3(0.34, 0.26, 0.52) * rimK, uGhost);
          diffuseColor.a *= mix(1.0, 0.13 + 0.62 * rimK + 0.09 * sin(vObjP.z * 46.0 - uT * 5.0), uGhost);
          #include <opaque_fragment>`);
      };
      mt.customProgramCacheKey = () => 'orbit-ship';
    }
  });
  return { u, list };
}

export function buildShip(spec, side) {
  const m = mats(side);
  const root = new THREE.Group();
  const model = new THREE.Group();
  const key = `${spec.hull}-${side ? 'hunter' : 'armada'}`;
  const tpl = hullTemplates.get(key);
  let muzzle = null;
  const jets = [];
  if (tpl) {
    const hullRoot = tpl.clone(true);
    hullRoot.traverse(o => {
      if (o.isMesh && o.material) {
        o.material = Array.isArray(o.material) ? o.material.map(mt => mt.clone()) : o.material.clone();
      }
    });
    const engHp = hullRoot.getObjectByName('hp_engine');
    if (engHp) {
      engHp.add(jet(WAIST_R[spec.hull] * ((spec.refits || []).includes('baffle') ? 0.22 : 0.48)));
    }
    for (const r of spec.refits || []) attachRefit(r, spec.hull, m, side, hullRoot);
    if ((spec.refits || []).length) joinParts(hullRoot, { only: Object.values(m), cache: geoCache, key: 'refits|' + key + '|' + spec.refits.join() });
    muzzle = hullRoot.getObjectByName('hp_muzzle') || null;
    hullRoot.updateMatrixWorld(true);
    hullRoot.traverse(o => { if (o.userData.jet) { const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); jets.push({ x: p.x, y: p.y, z: p.z, r: o.userData.jet }); } });
    model.add(hullRoot);
  }
  const s = HULLS[spec.hull].size * SHIP_SCALE / LEN[spec.hull];
  model.scale.setScalar(s);
  root.add(model);
  const look = dressShip(model, side);
  root.userData = { model, side, muzzle, look, jets, scale: s, span: HULLS[spec.hull].size * SHIP_SCALE, used: [m.body, m.trim, m.dark, m.glow, m.veil, m.core] };
  return root;
}

// ---------- custom shaders for space, Enceladus rim, Saturn rings & colony shield ----------
function buildStarfield(pixelRatio) {
  const r = rand(19);
  const n = 4200, bn = new THREE.Vector3(0.34, 0.80, 0.50).normalize(); // the Milky Way in sky.jpg
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const sizes = new Float32Array(n);
  const alphas = new Float32Array(n);
  const phases = new Float32Array(n);
  // Natural astronomical warmth tints (never harsh neon or pure white)
  const tints = [
    [0.95, 0.89, 0.78], // warm parchment cream
    [0.92, 0.77, 0.59], // dusty amber-ochre
    [0.88, 0.85, 0.80], // warm ivory
    [0.78, 0.86, 0.90], // pale cool blue-ivory
    [0.87, 0.77, 0.78], // muted dusty rose
  ];
  for (let i = 0; i < n; i++) {
    let u, t, s;
    do { u = r() * 2 - 1; t = r() * Math.PI * 2; s = Math.sqrt(1 - u * u); }
    while (r() > 0.34 + Math.exp(-(((s * Math.cos(t) * bn.x + u * bn.y + s * Math.sin(t) * bn.z) / 0.24) ** 2)));
    const R = 175 + r() * 24;
    pos.set([s * Math.cos(t) * R, u * R, s * Math.sin(t) * R], i * 3);
    const tint = tints[Math.floor(r() * tints.length)];
    col.set(tint, i * 3);
    // Power-law distribution: overwhelmingly small & faint, with a few crisp medium stars
    const tier = r();
    if (tier < 0.86) {
      sizes[i] = 1.2 + r() * 1.0;
      alphas[i] = 0.16 + r() * 0.34;
    } else if (tier < 0.985) {
      sizes[i] = 2.0 + r() * 1.3;
      alphas[i] = 0.36 + r() * 0.30;
    } else {
      sizes[i] = 4.3 + r() * 2.1;
      alphas[i] = 0.64 + r() * 0.24;
    }
    phases[i] = r() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;
      uniform float uTime;
      void main() {
        vColor = color;
        float tw = 0.90 + 0.10 * sin(uTime * 1.4 + aPhase);
        vAlpha = aAlpha * tw;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = dot(c, c) * 4.0;
        if (d > 1.0) discard;
        // Soft round star disk: crisp bright core + gentle optical halo, zero square edges
        float core = exp(-d * 6.8);
        float halo = exp(-d * 2.2) * 0.28;
        float a = clamp((core + halo) * vAlpha, 0.0, 1.0);
        gl_FragColor = vec4(vColor, a);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -2;
  return { pts, mat };
}

function buildMoonRimShell(radius) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 72, 48),
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: SUN_DIR.clone() } },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vPosW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPosW = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalW;
        varying vec3 vPosW;
        uniform vec3 uSunDir;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vPosW);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float sun = dot(N, uSunDir);
          // Pale cream-white sunlit rim + cool slate-blue dark-side rim (matching ice-shadow.png)
          float litEdge = pow(1.0 - ndv, 3.8) * smoothstep(-0.20, 0.45, sun);
          float darkEdge = pow(1.0 - ndv, 5.0) * (1.0 - smoothstep(-0.15, 0.30, sun));
          vec3 col = vec3(0.95, 0.93, 0.86) * litEdge * 0.42 + vec3(0.46, 0.68, 0.78) * darkEdge * 0.38;
          float a = clamp(litEdge * 0.42 + darkEdge * 0.38, 0.0, 0.65);
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    }),
  );
}

function buildSaturnRimShell(radius) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 64, 42),
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: SUN_DIR.clone() } },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vPosW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPosW = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalW;
        varying vec3 vPosW;
        uniform vec3 uSunDir;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vPosW);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float sun = smoothstep(-0.12, 0.55, dot(N, uSunDir));
          float edge = pow(1.0 - ndv, 3.8) * sun;
          vec3 col = vec3(0.94, 0.78, 0.54) * edge * 0.42;
          gl_FragColor = vec4(col, edge * 0.42);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

// Saturn: soft terminator, the shadow of the rings across the cloud tops, haze at the limb.
function buildSaturnMaterial(map, rings, pos, R) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uRings: { value: rings }, uSun: { value: SUN_DIR.clone() }, uPos: { value: pos.clone() }, uRingN: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec2 vUv; varying vec3 vN, vW; uniform sampler2D uMap, uRings; uniform vec3 uSun, uPos, uRingN;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float s = dot(n, uSun), day = smoothstep(-0.10, 0.75, s), ndv = max(0.0, dot(n, v));
        vec3 c = texture2D(uMap, vUv).rgb;
        float dn = dot(uSun, uRingN), t = -dot(vW - uPos, uRingN) / (abs(dn) < 1e-3 ? 1e-3 : dn), shade = 1.0;
        if (t > 0.0) { float r = (length(vW - uPos + uSun * t) - 24.5) / 21.5; if (r > 0.0 && r < 1.0) shade = 1.0 - 0.78 * texture2D(uRings, vec2(r, 0.5)).a; }
        c *= day * shade * (0.22 + 0.78 * pow(ndv, 0.7));
        c = mix(c, c * vec3(1.15, 0.72, 0.48), smoothstep(0.45, 0.0, s) * 0.8);
        c += vec3(0.95, 0.74, 0.46) * pow(1.0 - ndv, 4.0) * day * 0.22 + vec3(0.010, 0.008, 0.012);
        gl_FragColor = vec4(c * 0.95, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

function buildSaturnRingMaterial(ringTex, satPos, satRadius) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: ringTex },
      uSunDir: { value: SUN_DIR.clone() },
      uSatPos: { value: satPos.clone() },
      uSatR: { value: satRadius },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vPosW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSatPos;
      uniform float uSatR;
      varying vec2 vUv;
      varying vec3 vPosW;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;
        // Fine grooves the texture is too small to hold.
        float gr = sin(vUv.x * 610.0) * 0.5 + sin(vUv.x * 983.0 + 1.7) * 0.5;
        tex.rgb = pow(tex.rgb, vec3(0.4545)) * (0.94 + 0.035 * gr); tex.a *= 0.96 + 0.04 * gr;
        // Analytical ray-sphere shadow cast by Saturn across the rear arc of its rings
        vec3 toSat = uSatPos - vPosW;
        float proj = dot(toSat, uSunDir);
        float shadow = 1.0;
        if (proj > 0.0) {
          float perp = length(toSat - uSunDir * proj);
          shadow = mix(0.11, 1.0, smoothstep(uSatR * 0.94, uSatR * 1.03, perp));
        }
        // Gentle phase-angle warmth gradient across rings
        vec3 radDir = normalize(vPosW - uSatPos);
        float phase = 0.78 + 0.24 * clamp(dot(radDir, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = tex.rgb * phase * shadow;
        gl_FragColor = vec4(col, tex.a * 0.92);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

// Fine tactical crimson targeting reticle (replaces red cone & blocky dashed line).
// Built purely from crisp hairline arcs, corner brackets, diamond fix, and inbound ticks
// matching docs/art/mockups/06-ping.png & docs/art/concepts/saturn-gate.png.
function buildStrikeReticle() {
  const root = new THREE.Group();
  const zRet = SHELL_R[HIGH] + 0.26;
  const lineMat = new THREE.LineBasicMaterial({ color: C.crimson, transparent: true, opacity: 0.84, depthWrite: false });
  const hiMat = new THREE.LineBasicMaterial({ color: C.warn, transparent: true, opacity: 0.92, depthWrite: false });
  const dimMat = new THREE.LineBasicMaterial({ color: C.crimson, transparent: true, opacity: 0.48, depthWrite: false });

  // Spinning outer reticle ring group (4 segmented arcs + 4 fine tick marks)
  const spin = new THREE.Group();
  spin.position.z = zRet;
  const arcPts = [];
  const rOut = 0.23;
  for (let q = 0; q < 4; q++) {
    const a0 = q * Math.PI / 2 + 0.20;
    const a1 = (q + 1) * Math.PI / 2 - 0.20;
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const t0 = a0 + (a1 - a0) * (i / steps);
      const t1 = a0 + (a1 - a0) * ((i + 1) / steps);
      arcPts.push(new THREE.Vector3(Math.cos(t0) * rOut, Math.sin(t0) * rOut, 0));
      arcPts.push(new THREE.Vector3(Math.cos(t1) * rOut, Math.sin(t1) * rOut, 0));
    }
    const ca = q * Math.PI / 2;
    arcPts.push(new THREE.Vector3(Math.cos(ca) * (rOut - 0.032), Math.sin(ca) * (rOut - 0.032), 0));
    arcPts.push(new THREE.Vector3(Math.cos(ca) * (rOut + 0.06), Math.sin(ca) * (rOut + 0.06), 0));
  }
  const outerSegs = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(arcPts), lineMat);
  outerSegs.renderOrder = 4;
  spin.add(outerSegs);
  root.add(spin);

  // Inner fixed precision diamond + crosshair + corner brackets (like 06-ping.png Fix A)
  const fixPts = [];
  const rd = 0.095;
  const dVerts = [[0, rd], [rd, 0], [0, -rd], [-rd, 0]];
  for (let i = 0; i < 4; i++) {
    const [x0, y0] = dVerts[i], [x1, y1] = dVerts[(i + 1) % 4];
    fixPts.push(new THREE.Vector3(x0, y0, zRet), new THREE.Vector3(x1, y1, zRet));
  }
  // Orthogonal side-profile diamond along YZ & XZ so reticle reads clearly even viewed edge-on!
  const dSide = [[0, rd], [rd, 0], [0, -rd], [-rd, 0]];
  for (let i = 0; i < 4; i++) {
    const [u0, v0] = dSide[i], [u1, v1] = dSide[(i + 1) % 4];
    fixPts.push(new THREE.Vector3(0, v0, zRet + u0), new THREE.Vector3(0, v1, zRet + u1));
  }
  // Tiny inner + crosshair
  const rc = 0.04;
  fixPts.push(new THREE.Vector3(-rc, 0, zRet), new THREE.Vector3(rc, 0, zRet));
  fixPts.push(new THREE.Vector3(0, -rc, zRet), new THREE.Vector3(0, rc, zRet));
  // 4 crisp corner brackets framing the reticle
  const rb = 0.295, bl = 0.06;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      fixPts.push(new THREE.Vector3(sx * rb, sy * rb, zRet), new THREE.Vector3(sx * (rb - bl), sy * rb, zRet));
      fixPts.push(new THREE.Vector3(sx * rb, sy * rb, zRet), new THREE.Vector3(sx * rb, sy * (rb - bl), zRet));
    }
  }
  const fixSegs = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fixPts), hiMat);
  fixSegs.renderOrder = 5;
  root.add(fixSegs);

  // Fine inbound trajectory hairline + delicate range ticks + 2 open inward chevrons (ZERO pixel squares!)
  const rayPts = [
    new THREE.Vector3(0, 0, zRet + 0.12),
    new THREE.Vector3(0, 0, 6.4),
  ];
  for (let z = zRet + 0.45; z <= 5.8; z += 0.65) {
    const tw = 0.038;
    rayPts.push(new THREE.Vector3(-tw, 0, z), new THREE.Vector3(tw, 0, z));
    rayPts.push(new THREE.Vector3(0, -tw, z), new THREE.Vector3(0, tw, z));
  }
  const raySegs = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rayPts), dimMat);
  raySegs.renderOrder = 4;
  root.add(raySegs);

  // Two razor-thin open inward chevrons pointing toward Enceladus along the approach vector
  const chevPts = [];
  for (const cz of [zRet + 0.34, zRet + 0.78]) {
    const cw = 0.082, cl = 0.115;
    chevPts.push(new THREE.Vector3(-cw, 0, cz + cl), new THREE.Vector3(0, 0, cz));
    chevPts.push(new THREE.Vector3( cw, 0, cz + cl), new THREE.Vector3(0, 0, cz));
    chevPts.push(new THREE.Vector3(0, -cw, cz + cl), new THREE.Vector3(0, 0, cz));
    chevPts.push(new THREE.Vector3(0,  cw, cz + cl), new THREE.Vector3(0, 0, cz));
  }
  const chevSegs = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(chevPts), hiMat);
  chevSegs.renderOrder = 5;
  root.add(chevSegs);

  root.userData.spin = spin;
  return root;
}

// Thin faint Fresnel energy shell for the colony shield (replaces loud bright wireframe bubble).
function buildShieldShell(radius) {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x7cc8d4) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vPosW);
        float ndv = abs(dot(N, V));
        // Transparent center, crisp delicate Fresnel rim shell
        float rim = pow(1.0 - ndv, 2.8);
        float a = clamp((0.02 + 0.98 * rim) * uOpacity, 0.0, 0.6);
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mat,
  );
  shell.renderOrder = 4;
  group.add(shell);

  // Subtle thin base perimeter ring seated on the ice
  const ringPts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * radius, 0.004, Math.sin(a) * radius));
  }
  const baseRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({ color: 0x7cc8d4, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  baseRing.renderOrder = 4;
  group.add(baseRing);

  group.userData.shellMat = mat;
  group.userData.ringMat = baseRing.material;
  return group;
}

// ---------- the view ----------
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    skipDarkLights();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(C.void);
    this.scene.environment = buildSpaceEnvMap(this.renderer);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);
    this.cam = { yaw: 0.6, pitch: 0.35, dist: 6.6, tYaw: 0.6, tPitch: 0.35, tDist: 6.6 };
    this.ships = new Map();
    this.fx = [];
    this.wrecks = [];
    this.trauma = 0; this.shakeMul = 1; this.fovKick = 0; this.kickDir = new THREE.Vector3();
    this.dir = { on: false, hold: 0, focus: new THREE.Vector3(), heat: 0, cine: null, drift: 0 };
    this.inset = { top: 0, bottom: 0, y: 0 };
    this.fxRate = 1; this.shieldHit = 0;
    this.dread = 0; this.dreadNow = 0; // 0 to 1, follows Exposure
    this.quality = 'auto'; this.pr = Math.min(window.devicePixelRatio || 1, 2);
    this.shellView = 'both';
    this.highlight = { cells: null, zone: null };
    const env = loadEnvTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.envTex = env.map;
    this.buildWorld();
    this.buildBoard();
    this.raycaster = new THREE.Raycaster();
    this.time = 0;
    this.blast = new Fx(this.scene);
    this.blast.onKick = (k, dir) => this.kick(k, dir);
    this.epic = new Epic(this, SUN_DIR);
    this.epic.adopt(this.blast);
    // Shaders for the big moments are made ready now, not in the middle of one.
    this.loaded = false; this.toWarm = [];
    this.ready = Promise.all([preloadHulls(), env.ready]).then(() => this.warmUp()).catch(e => console.error(e)).then(() => { this.loaded = true; });
  }

  // Everything the graphics chip needs, handed over while the title is up. The
  // pictures and the compiling come first, and the game can start after them.
  async warmUp() {
    const rest = () => new Promise(done => setTimeout(done, 0)), seen = new Set();
    const send = async t => { if (t && t.image && !seen.has(t)) { seen.add(t); this.renderer.initTexture(t); await rest(); } };
    for (const t of Object.values(this.envTex)) await send(t);
    const maps = [];
    for (const tpl of hullTemplates.values()) tpl.traverse(o => { if (o.isMesh) for (const mt of [].concat(o.material)) maps.push(mt.map, mt.emissiveMap); });
    for (const t of maps) await send(t);
    // One solid and one cloaked ship a side with every kind of refit part, then
    // marks, bars and flashes. They are kept so that their shaders are too.
    const all = ['veil', 'baffle', 'aegis', 'plate'], samples = this.samples = [];
    for (const see of [false, true]) for (const side of [0, 1]) {
      const s = buildShip({ hull: 'corvette', refits: all }, side);
      if (see) for (const mt of s.userData.look.list) mt.transparent = true;
      samples.push(s);
    }
    const also = { transparent: true, depthWrite: false }, bright = { ...also, blending: THREE.AdditiveBlending };
    for (const m of [{}, { map: this.tex.dot }, { map: this.tex.dot, ...bright }]) samples.push(new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, ...m })));
    for (const m of [{ ...bright, side: THREE.DoubleSide }, { ...also, side: THREE.DoubleSide }, also]) samples.push(mesh(ball(0.02), new THREE.MeshBasicMaterial(m)));
    samples.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial(also)));
    for (const s of samples) { s.traverse(o => { o.frustumCulled = false; }); this.scene.add(s); }
    const done = this.renderer.compileAsync ? this.renderer.compileAsync(this.scene, this.camera) : this.renderer.compile(this.scene, this.camera);
    for (const s of samples) this.scene.remove(s);
    await done;
    // Some chips only finish a shader when it first draws. The rest are drawn
    // once each, a few milliseconds at a time, so no fight has to stop for one.
    const alike = new Set(), props = this.renderer.properties;
    this.toWarm = [...samples.slice(0, 4), ...this.scene.children, ...samples.slice(4)].filter(o => {
      if (o.isLight || (o.material && !o.material.visible)) return false;
      if (!o.material || o.children.length) return true;
      const m = o.material, prog = props.get(m).currentProgram, k = [o.type, o.layers.mask, prog ? prog.id : m.uuid, m.blending, m.side, m.depthTest].join();
      return !alike.has(k) && !!alike.add(k); // one of each will do
    });
    const tick = () => { if (!this.toWarm.length) return; if (performance.now() - (this.drawnAt || 0) > 300) this.warmOne(); setTimeout(tick, 25); };
    setTimeout(tick, 0); // while the title covers the board; frame() does it after that
  }
  // Draws one thing alone in a corner. The caller draws over it, or it is covered.
  warmOne() {
    const o = this.toWarm.shift(), r = this.renderer, cam = this.camera, own = !o.parent, mask = cam.layers.mask;
    if (own) this.scene.add(o);
    const were = this.scene.children.map(c => c.visible);
    for (const c of this.scene.children) if (!c.isLight) c.visible = c === o;
    cam.layers.mask = o.layers.mask;
    if (o.layers.mask !== mask) r.setRenderTarget(this.epic.rt[0]);
    r.setScissor(0, 0, 8, 8); r.setScissorTest(true);
    r.render(this.scene, cam);
    r.setScissorTest(false); r.setRenderTarget(null);
    cam.layers.mask = mask;
    this.scene.children.forEach((c, i) => { c.visible = were[i]; });
    if (own) this.scene.remove(o);
  }

  buildWorld() {
    const sc = this.scene;
    // Dramatic single-side lighting: crisp pale-ivory key sun + cool blue-slate shadow fill
    // matching ice-shadow.png (pale cream-white lit ice, deep cool blue-slate shadow).
    sc.add(new THREE.HemisphereLight(0x7ca4b8, 0x162530, 0.22));
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.1);
    sun.position.copy(SUN_DIR).multiplyScalar(14);
    sc.add(sun);
    // Subtle cool icy shadow-side rim fill (replaces warm brown graze so Enceladus shadows stay cool!)
    const coolShadow = new THREE.DirectionalLight(0x4c7c92, 0.18);
    coolShadow.position.set(10, -2, 1);
    sc.add(coolShadow);

    // Dusty sepia & bruised violet nebula sky sphere (matches ice-shadow.png & saturn-gate.png)
    // Painted after the solid things, so the sky behind the moon and ships is never worked out.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(220, 48, 32),
      new THREE.MeshBasicMaterial({ map: this.envTex.sky, side: THREE.BackSide, depthWrite: false }),
    );
    this.strange = { on: false, k: 0, c: new THREE.Color() };
    this.skyMat = sky.material; skyTint(this.skyMat, 0);
    sky.renderOrder = 50; // among the solid things; the stars are see-through and still come later
    sc.add(sky);

    // Small round multi-size, varied-warmth stars (mostly faint)
    const starObj = buildStarfield(this.renderer.getPixelRatio());
    this.starMat = starObj.mat;
    sc.add(starObj.pts);

    // Saturn off the +X side, painted to match saturn-gate.png with cast ring shadow
    const sat = new THREE.Group();
    const satPos = new THREE.Vector3(95, 11, 18);
    const satR = 20;
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(satR, 64, 42),
      buildSaturnMaterial(this.envTex.saturn, this.envTex.rings, satPos, satR),
    );
    planet.rotation.x = 0.16; // its bands follow the rings
    sat.add(planet);
    sat.add(buildSaturnRimShell(satR * 1.006));
    const ringG = new THREE.RingGeometry(24.5, 46, 160, 1);
    const uv = ringG.attributes.uv, p = ringG.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const d = Math.hypot(p.getX(i), p.getY(i));
      uv.setXY(i, (d - 24.5) / 21.5, 0.5);
    }
    const ringMat = buildSaturnRingMaterial(this.envTex.rings, satPos, satR);
    const ring = new THREE.Mesh(ringG, ringMat);
    ring.rotation.x = -Math.PI / 2 + 0.16;
    sat.add(ring);
    ring.updateMatrix();
    sat.position.copy(satPos);
    sat.rotation.z = 0.36;
    sc.add(sat);
    this.saturn = sat;
    sat.updateMatrixWorld(true);
    planet.material.uniforms.uRingN.value.set(0, 0, 1).transformDirection(ring.matrixWorld);

    // Enceladus: pale cream-white ice, teal cracks, fine surface relief & cool shadows (ice-shadow.png)
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(MOON_R, 96, 64),
      new THREE.MeshStandardMaterial({
        map: this.envTex.moonColor,
        normalMap: this.envTex.moonNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.92,
        metalness: 0,
        envMapIntensity: 0,
      }),
    );
    this.moonLook = dressMoon(this.moon.material, SUN_DIR, satPos.clone().normalize());
    sc.add(this.moon);
    sc.add(buildMoonRimShell(MOON_R * 1.006));

    this.tex = {
      dot: dotTexture('#f2e6d0', true),
      spark: dotTexture('#f5e8d0', false),
      ring: ringSpriteTexture(),
    };

    // Fine precision crimson strike targeting reticles (main wave + pincer)
    this.approach = buildStrikeReticle();
    this.approach.visible = false;
    this.pincer = buildStrikeReticle();
    this.pincer.visible = false;
    sc.add(this.approach, this.pincer);
  }

  buildBoard() {
    this.cellMeshes = [[], []];
    this.cellOutlines = [[], []];
    this.gridLines = [];
    for (const shell of [LOW, HIGH]) {
      const R = SHELL_R[shell];
      const pts = [];
      for (const c of BOARD) {
        const centre = new THREE.Vector3(...c.dir).multiplyScalar(R);
        const corners = c.corners.map(k => new THREE.Vector3(...k).multiplyScalar(R).lerp(centre, 0.08));
        for (let i = 0; i < corners.length; i++) pts.push(corners[i], corners[(i + 1) % corners.length]);

        // Subtle fill mesh (also used for raycast picking)
        const g = new THREE.BufferGeometry();
        const verts = [centre, ...corners.map(k => k.clone().lerp(centre, 0.04))];
        const arr = [];
        for (let i = 0; i < corners.length; i++) {
          arr.push(...verts[0].toArray(), ...verts[1 + i].toArray(), ...verts[1 + (i + 1) % corners.length].toArray());
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
          color: C.amber, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
        }));
        m.userData = { shell, cell: c.id };
        m.renderOrder = 2; m.matrixAutoUpdate = false;
        this.scene.add(m);
        this.cellMeshes[shell].push(m);

        // Per-cell active border outline (only lit when cell is occupied, selected, legal target, or zone)
        const og = new THREE.BufferGeometry().setFromPoints(corners);
        const outline = new THREE.LineLoop(og, new THREE.LineBasicMaterial({
          color: C.amber, transparent: true, opacity: 0, depthWrite: false,
        }));
        outline.visible = false;
        outline.renderOrder = 3; outline.matrixAutoUpdate = false;
        this.scene.add(outline);
        this.cellOutlines[shell].push(outline);
      }
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      // Thin faint amber orbital hairlines for both shells (brass-amber low, muted warm-gold high)
      const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({
        color: shell === LOW ? C.amber : C.brassDim,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      }));
      lines.renderOrder = 1;
      this.scene.add(lines);
      this.gridLines.push(lines);
    }
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.pr);
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = this.pr;
    this.renderer.setSize(w, h, false);
    this.epic.resize(w, h);
    this.camera.aspect = w / h;
    // Keep the high shell on screen in portrait.
    this.baseFov = w < h ? 40 + Math.min(18, (h / w - 1) * 22) : 44;
    this.applyLens();
  }
  // The moon sits in the middle of whatever the panels leave free.
  setInset(top, bottom) { this.inset.top = top; this.inset.bottom = bottom; }
  applyLens() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.camera.fov = this.baseFov * (1 - this.fovKick * 0.05);
    this.camera.setViewOffset(w, h, 0, Math.round(this.inset.y), w, h);
    this.camera.updateProjectionMatrix();
    this.blast.setScale(h * this.pr / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))));
  }
  // 'auto' settles on the sharpest picture the phone can hold (pace.js).
  setQuality(q) {
    this.quality = q;
    const top = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.2 : 2);
    const steps = [1, 1.25, 1.5, 1.75, 2].filter(x => x < top).concat(top);
    const start = q === 'auto' ? startStep(steps, sharpness.get()) : steps.length - 1;
    this.pr = steps[start];
    this.pace = q === 'auto' ? new Pace(steps, start, i => { this.pr = steps[i]; sharpness.set(this.pr); this.resize(); }) : null;
    this.blast.budget = q === 'low' ? 0.55 : 1;
    this.epic.setBloom(q !== 'low');
    this.resize();
  }
  watchSpeed(ms) {
    if (this.pace && this.pace.frame(ms) === 'floor') { this.blast.budget = 0.5; this.epic.setBloom(false); }
  }

  // ---------- camera ----------
  rotate(dYaw, dPitch) { this.cam.tYaw += dYaw; this.cam.tPitch = Math.max(-1.45, Math.min(1.45, this.cam.tPitch + dPitch)); }
  zoom(f) { this.cam.tDist = Math.max(3.6, Math.min(11, this.cam.tDist * f)); }
  lookAtDir(dir, pitchBias = 0.25, side = 0.75) {
    const yaw = Math.atan2(dir[0], dir[2]) + side;
    let dy = yaw - this.cam.tYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.cam.tYaw += dy;
    this.cam.tPitch = Math.max(-1.2, Math.min(1.2, Math.asin(Math.max(-1, Math.min(1, dir[1]))) + pitchBias));
  }
  // A blow the camera feels. dir pushes it the way the shot went.
  kick(k, dir) {
    this.trauma = Math.min(1, this.trauma + k * 0.75);
    this.fovKick = Math.min(1, this.fovKick + k * 0.6);
    if (dir) this.kickDir.addScaledVector(dir, k * 0.05);
  }
  // ---- fight director: leans toward the action unless the player is steering ----
  setDirector(on) { this.dir.on = on; this.dir.hold = 0; this.dir.focus.set(0, 0, 0); this.dir.cine = null; this.dir.heat = 0; }
  userMoved() { this.dir.hold = 5; this.dir.cine = null; }
  interest(p, w) {
    this.dir.focus.addScaledVector(new THREE.Vector3(...p).normalize(), w);
    this.dir.heat = Math.min(1, this.dir.heat + w * 0.05);
  }
  closeUp(p, life = 1.6, dist = 4.7) { if (this.dir.on && this.dir.hold <= 0) this.dir.cine = { d: new THREE.Vector3(...p).normalize(), t: 0, life, dist }; }
  updateDirector(dt) {
    const D = this.dir, c = this.cam;
    D.heat *= Math.exp(-dt * 0.35);
    D.focus.multiplyScalar(Math.exp(-dt * 0.5));
    if (D.hold > 0) { D.hold -= dt; return; }
    if (!D.on || !dt) return;
    let aim = null, rate = 0.55, dist = 5.75;
    if (D.cine) {
      D.cine.t += dt;
      if (D.cine.t > D.cine.life) D.cine = null; else { aim = D.cine.d; rate = 2.8; dist = D.cine.dist * (this.camera.aspect < 1 ? 1.2 : 1); }
    }
    if (!aim && D.focus.lengthSq() > 0.09) aim = D.focus;
    c.tDist += (dist - c.tDist) * Math.min(1, dt * (D.cine ? 3 : 0.7));
    if (!aim) { c.tYaw += dt * 0.05; return; }
    // Stand off to one side of the fight, so fire crosses the screen instead of coming at the lens.
    D.drift += dt;
    const n = aim.clone().normalize();
    const yaw = Math.atan2(n.x, n.z) + 0.38 * Math.sin(D.drift * 0.13 + 0.9);
    const pitch = Math.max(-1.05, Math.min(1.05, Math.asin(n.y) * 0.8 + 0.12));
    let dy = yaw - c.tYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const cap = rate * dt;
    c.tYaw += Math.max(-cap, Math.min(cap, dy * dt * (D.cine ? 5 : 2.2)));
    c.tPitch += Math.max(-cap, Math.min(cap, (pitch - c.tPitch) * dt * 2.2));
  }
  updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 8);
    const c = this.cam;
    c.yaw += (c.tYaw - c.yaw) * k; c.pitch += (c.tPitch - c.pitch) * k; c.dist += (c.tDist - c.dist) * k;
    const cp = Math.cos(c.pitch);
    this.camera.position.set(Math.sin(c.yaw) * cp * c.dist, Math.sin(c.pitch) * c.dist, Math.cos(c.yaw) * cp * c.dist);
    this.camera.rotation.z = 0;
    this.camera.lookAt(0, 0, 0);
    const amt = this.trauma * this.trauma * this.shakeMul;
    if (amt > 0.0004) {
      const t = this.time * 31, a = amt * c.dist * 0.014;
      this.camera.translateX(a * (Math.sin(t) + Math.sin(t * 2.3 + 1)));
      this.camera.translateY(a * (Math.sin(t * 1.17 + 4) + Math.sin(t * 2.7)));
      this.camera.rotateZ(amt * 0.012 * Math.sin(t * 0.9 + 2));
    }
    if (this.kickDir.lengthSq() > 1e-7) this.camera.position.addScaledVector(this.kickDir, c.dist * 0.25 * this.shakeMul);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.kickDir.multiplyScalar(Math.exp(-dt * 9));
    this.fovKick *= Math.exp(-dt * 5);
    const wantY = (this.inset.bottom - this.inset.top) / 2;
    this.inset.y += (wantY - this.inset.y) * (1 - Math.exp(-dt * 7));
    this.applyLens();
  }

  // ---------- board state ----------
  setShellView(v) { this.shellView = v; }
  // highlight: { place: Set, occupied: Set, zones: approachDir or null, selected: 'shell:cell' }
  setHighlight(h) { this.highlight = h; }

  // The sky takes on a strange sector's colour. null puts it back.
  setStrange(css) { this.strange.on = !!css; if (css) this.strange.c.set(css).multiplyScalar(2.3); }
  setApproach(dir, pincerDir) {
    const set = (g, d) => {
      if (!d) { g.visible = false; return; }
      g.visible = true;
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d));
    };
    set(this.approach, dir); set(this.pincer, pincerDir);
  }

  updateBoard(phase) {
    const fight = phase === 'fight';
    const h = this.highlight || {};
    const placing = !fight && !!(h.place && h.place.size > 0);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.8);
    for (const shell of [LOW, HIGH]) {
      const shown = this.shellView === 'both' || (this.shellView === 'low' && shell === LOW) || (this.shellView === 'high' && shell === HIGH);
      const lines = this.gridLines[shell];
      lines.visible = shown || !fight;
      // Whisper-faint amber grid when idle; noticeably brighter during ship placement only.
      const baseOp = shell === LOW ? 0.11 : 0.075;
      lines.material.opacity = fight
        ? (shell === LOW ? 0.045 : 0.03)
        : placing
          ? (shown ? (this.shellView === 'both' ? (shell === LOW ? 0.34 : 0.26) : 0.46) : 0.05)
          : shown
            ? (this.shellView === 'both' ? baseOp : baseOp * 1.45)
            : 0.025;

      if (fight && this.boardQuiet) continue; // no cell is lit in a fight
      const meshes = this.cellMeshes[shell];
      const outlines = this.cellOutlines[shell];
      for (let idx = 0; idx < meshes.length; idx++) {
        const m = meshes[idx];
        const ol = outlines[idx];
        const key = shell + ':' + m.userData.cell;
        let fillOp = 0, lineOp = 0, col = C.amber;

        if (!fight && shown) {
          // Subtle scanned zone outlines (front threat in terracotta-crimson, far Underline in dusty violet)
          if (h.zones && (this.shellView !== 'both' || shell === LOW)) {
            const z = dot(BOARD[m.userData.cell].dir, h.zones);
            const k = this.shellView === 'both' ? 0.78 : 1.0;
            if (z > 0.35) { fillOp = 0.038 * k; lineOp = 0.28 * k; col = C.crimson; }
            else if (z < -0.35) { fillOp = 0.044 * k; lineOp = 0.26 * k; col = C.glow; }
          }
          // Occupied cell: brightened crisp amber border showing ships currently stationed here
          if (h.occupied && h.occupied.has(key)) {
            fillOp = Math.max(fillOp, 0.055);
            lineOp = Math.max(lineOp, 0.56);
            col = shell === LOW ? C.amber : 0xdfb97a;
          }
          // A cell the hunter has the range of
          if (h.ranged && h.ranged.has(key)) { fillOp = 0.12 + 0.07 * pulse; lineOp = 0.7 + 0.25 * pulse; col = C.crimson; }
          // Active placement targets: clearly illuminated while placing a ship
          if (h.place && h.place.has(key)) {
            fillOp = Math.max(fillOp, 0.10 + 0.05 * pulse);
            lineOp = Math.max(lineOp, 0.62 + 0.18 * pulse);
            col = shell === LOW ? C.amber : C.tealLight;
          }
          // Selected cell
          if (h.selected === key) {
            fillOp = 0.18;
            lineOp = 0.92;
            col = C.cream;
          }
        }
        m.material.opacity = fillOp;
        m.material.color.setHex(col);
        m.visible = fillOp > 0.001;
        ol.material.opacity = lineOp;
        ol.material.color.setHex(col);
        ol.visible = lineOp > 0.001;
      }
    }
    this.boardQuiet = fight;
  }

  // ships: [{ key, spec, side, pos:[x,y,z], face:[x,y,z]|null, hp, maxHp, cloaked, visible, echo, selected, alive, damaged }]
  syncShips(list) {
    const keep = new Set();
    for (const s of list) {
      keep.add(s.key);
      let e = this.ships.get(s.key);
      const sig = s.spec.hull + '|' + (s.spec.refits || []).join(',') + '|' + s.side + '|' + (hullsLoaded ? 1 : 0);
      if (!e || e.sig !== sig) {
        if (e) this.removeShip(s.key);
        e = this.makeShipEntry(s, sig);
        this.ships.set(s.key, e);
      }
      e.state = s;
    }
    for (const k of [...this.ships.keys()]) if (!keep.has(k)) this.removeShip(k);
  }

  makeShipEntry(s, sig) {
    const obj = buildShip(s.spec, s.side);
    this.scene.add(obj);
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x16121b, transparent: true, opacity: 0.8, depthTest: false }));
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: s.side ? C.crimson : C.tealLight, transparent: true, opacity: 1, depthTest: false }));
    bg.center.set(0, 0.5); fill.center.set(0, 0.5);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeFor(s.spec, s.side), transparent: true, opacity: 1, depthTest: false }));
    const sel = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.cream, transparent: true, depthTest: false }));
    const echo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.crimson, transparent: true, opacity: 0.52, depthTest: false }));
    for (const sp of [bg, fill, badge, sel, echo]) { sp.renderOrder = 10; this.scene.add(sp); }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.scene.add(hit);
    hit.userData.key = s.key;
    return { obj, bg, fill, badge, sel, echo, hit, sig, pos: new THREE.Vector3(...s.pos), face: null, tagOp: 1,
      kick: new THREE.Vector3(), roll: 0, hitT: 0, ghost: 0, smokeT: 0, enter: null, seen: false };
  }

  removeShip(k) {
    const e = this.ships.get(k);
    if (!e) return;
    for (const o of [e.obj, e.bg, e.fill, e.badge, e.sel, e.echo, e.hit]) this.scene.remove(o);
    // Free the copies this ship made. Hull geometry and textures are shared and stay.
    this.freeShip(e.obj);
    for (const o of [e.bg, e.fill, e.badge, e.sel, e.echo, e.hit]) o.material.dispose();
    e.hit.geometry.dispose();
    this.ships.delete(k);
  }
  freeShip(obj) {
    const d = obj.userData;
    if (!d || !d.look) return;
    for (const m of new Set([...d.look.list, ...d.used])) m.dispose();
  }
  posOf(key) { const e = this.ships.get(key); return e ? e.pos : null; }
  // A ship comes in: 'gate' folds it out of the wormhole, 'drop' falls from transfer orbit.
  enter(key, kind, delay = 0) { (this.entering = this.entering || new Map()).set(key, { kind, t: -delay, life: kind === 'gate' ? 0.55 : 0.95, rang: false }); }
  recoil(key, dir, k) { const e = this.ships.get(key); if (e) e.kick.addScaledVector(dir, k); }
  struck(key, dir, k) {
    const e = this.ships.get(key); if (!e) return;
    e.hitT = Math.min(1, e.hitT + 0.22 + k * 0.6); if (dir) e.kick.addScaledVector(dir, 0.03 + k * 0.06);
  }
  // The hull stays behind for a moment: it tumbles, blackens and burns away.
  wreck(key, spec, side) {
    const e = this.ships.get(key); if (!e || e.dead) return;
    e.dead = true;
    if (!e.obj.visible) return;
    const big = spec.hull === 'titan' ? 1.45 : spec.hull === 'battleship' ? 0.78 : 0;
    const out = e.pos.clone().normalize();
    this.wrecks.push({ obj: e.obj, t: -big, life: 1.1 + HULLS[spec.hull].size * 3.4, vel: e.kick.clone().multiplyScalar(1.4).addScaledVector(out, 0.03),
      ax: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 0.5 + Math.random() * 0.9, side });
    e.obj = new THREE.Group(); this.scene.add(e.obj);
  }
  updateWrecks(dt) {
    if (!this.wrecks.length) return;
    this.wrecks = this.wrecks.filter(w => {
      w.t += dt;
      const k = Math.max(0, w.t / w.life), u = w.obj.userData.look.u;
      if (k >= 1) { this.scene.remove(w.obj); this.freeShip(w.obj); return false; }
      w.obj.position.addScaledVector(w.vel, dt);
      w.obj.rotateOnWorldAxis(w.ax, w.spin * dt * (0.3 + k));
      u.uWorn.value = 1; u.uBurn.value = k; u.uHit.value *= Math.exp(-dt * 9); u.uT.value = this.time;
      if (Math.random() < dt * 14 * (1 - k)) this.blast.smoke(w.obj.position, 1, 0.1, 0.9, { alpha: 0.35 });
      return true;
    });
  }

  muzzlePos(key, fallback) {
    const e = this.ships.get(key);
    const m = e && e.obj && e.obj.userData && e.obj.userData.muzzle;
    if (!m) return fallback;
    e.obj.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    m.getWorldPosition(v);
    return [v.x, v.y, v.z];
  }

  updateShips(dt) {
    const camUp = new THREE.Vector3().copy(this.camera.up).applyQuaternion(this.camera.quaternion);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const scaleK = this.cam.dist / 7.2;
    const tagList = [];
    const shipBoxes = [];
    this.camera.updateMatrixWorld();
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const aspect = this.camera.aspect || 1;

    for (const e of this.ships.values()) {
      const s = e.state;
      const target = new THREE.Vector3(...s.pos);
      e.pos.lerp(target, 1 - Math.exp(-dt * 14));
      if (this.entering && this.entering.has(s.key)) { e.enter = this.entering.get(s.key); this.entering.delete(s.key); }
      let show = s.alive && s.visible;
      const D = e.obj.userData, L = D.look;
      let stretch = 1, grow = 1, gone = 0;
      if (e.enter) {
        const n = e.enter; n.t += dt;
        const k = Math.max(0, Math.min(1, n.t / n.life)), ease = 1 - Math.pow(1 - k, 3);
        if (n.t < 0) show = false;
        else if (n.kind === 'gate') {
          if (!n.rang) { n.rang = true; this.blast.gate(e.pos.clone()); }
          grow = 0.15 + 0.85 * ease + 0.12 * Math.sin(k * Math.PI); stretch = 1 + (1 - ease) * 2.2; gone = 1 - k;
        } else {
          gone = 0; stretch = 1 + (1 - ease) * 2.5;
          e.kick.copy(target).normalize().multiplyScalar((1 - ease) * 3.2);
          if (k < 0.9 && Math.random() < dt * 60) this.blast.smoke(e.pos.clone().add(e.kick), 1, 0.07, 0.6, { alpha: 0.4 });
        }
        if (n.t >= n.life) { e.enter = null; if (n.kind === 'drop') { e.kick.set(0, 0, 0); this.blast.ring(e.pos, [0.86, 0.25, 0.25], 0.3, 0.35, 0.5); } }
      } else e.kick.multiplyScalar(Math.exp(-dt * 7));
      e.obj.visible = show;
      e.obj.position.copy(e.pos).add(e.kick);
      const up = e.pos.clone().normalize();
      let fwd;
      if (s.heading) fwd = new THREE.Vector3(...s.heading).sub(e.pos);
      else if (s.face) fwd = new THREE.Vector3(...s.face).sub(e.pos);
      else if (e.face) fwd = e.face.clone();
      else fwd = new THREE.Vector3(0, 1, 0).cross(up);
      fwd.sub(up.clone().multiplyScalar(fwd.dot(up)));
      if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0);
      fwd.normalize();
      if (!e.face) e.face = fwd.clone();
      else {
        const turn = e.face.clone().cross(fwd).dot(up);
        e.roll += (Math.max(-0.7, Math.min(0.7, turn * 1.1)) - e.roll) * (1 - Math.exp(-dt * 4));
        // Big hulls swing round slowly.
        e.face.lerp(fwd, 1 - Math.exp(-dt * (6.5 - HULLS[s.spec.hull].size * 7)));
        e.face.addScaledVector(up, -e.face.dot(up)).normalize();
      }
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), e.face.clone().negate(), up);
      e.obj.quaternion.setFromRotationMatrix(m);
      if (L) {
        e.obj.rotateZ(-e.roll);
        const ms = D.scale * grow;
        D.model.scale.set(ms / Math.sqrt(stretch), ms / Math.sqrt(stretch), ms * stretch);
        const hpk = s.hp / s.maxHp, ghost = Math.max(s.cloaked && s.side === 0 ? 1 : 0, gone);
        e.ghost += (ghost - e.ghost) * (1 - Math.exp(-dt * 9));
        if (e.ghost < 0.01) e.ghost = 0;
        const see = e.ghost > 0;
        if (see !== D.see) { D.see = see; for (const mt of L.list) { mt.transparent = see; mt.needsUpdate = true; } }
        e.hitT *= Math.exp(-dt * 11);
        L.u.uHit.value = Math.min(1, e.hitT); L.u.uGhost.value = e.ghost; L.u.uT.value = this.time;
        L.u.uWorn.value = s.damaged ? 0.8 : Math.max(0, Math.min(1, (0.6 - hpk) * 2.4));
        // Holed hulls trail smoke and embers.
        if (show && s.fight && hpk < 0.45 && hpk > 0 && e.ghost < 0.5) {
          e.smokeT -= dt * (1.6 - hpk * 2);
          if (e.smokeT < 0) {
            e.smokeT = 0.11;
            const q = e.pos.clone().addScaledVector(e.face, -HULLS[s.spec.hull].size * 0.4);
            this.blast.smoke(q, 1, 0.05 + HULLS[s.spec.hull].size * 0.16, 0.9, { alpha: 0.42 });
            if (Math.random() < 0.4) this.blast.sparks(q, null, 2, 0.35, [0.95, 0.5, 0.2], { life: 0.5, size: 0.016 });
          }
        }
      }

      const shipSpan = HULLS[s.spec.hull].size * SHIP_SCALE;
      // One row above the ship: role tag, then hull bar. Behind the moon only a faint tag stays.
      const bw = 0.23 * scaleK, bh = 0.046 * scaleK, badgeW = 0.135 * scaleK, wide = bw + badgeW * 0.8;
      const at = e.pos.clone().addScaledVector(camUp, shipSpan * 0.56 + 0.1 * scaleK);
      const left = camRight.clone().multiplyScalar(badgeW * 0.8 - wide / 2);
      const hid = behindMoon(this.camera.position, e.pos);
      e.bg.position.copy(at).add(left); e.bg.scale.set(bw, bh, 1);
      e.fill.position.copy(at).add(left);
      const frac = Math.max(0, s.hp / s.maxHp);
      e.fill.scale.set(Math.max(0.001, bw * frac), bh * 0.72, 1);
      e.fill.material.color.setHex(s.side ? C.crimson : frac < 0.35 ? C.ochre : C.tealLight);
      e.badge.position.copy(at).addScaledVector(camRight, (badgeW - wide) / 2 - badgeW * 0.02);
      e.badge.scale.set(badgeW, badgeW, 1);
      const showBars = show && s.bars !== false;
      e.bg.visible = e.fill.visible = showBars && s.showHp !== false && !hid;
      e.badge.visible = showBars;
      e.sel.visible = show && !!s.selected;
      e.sel.position.copy(e.pos); e.sel.scale.setScalar(shipSpan + 0.26);
      e.sel.material.opacity = 0.6 + 0.3 * Math.sin(this.time * 5);
      e.echo.visible = s.alive && !s.visible && !!s.echo;
      if (s.echo) { e.echo.position.set(...s.echo); e.echo.scale.setScalar(0.28 + 0.04 * Math.sin(this.time * 3)); }
      e.hit.position.copy(e.pos); e.hit.visible = show;
      e.hit.scale.setScalar(Math.max(1, HULLS[s.spec.hull].size * 3));

      if (show) {
        const dShip = Math.max(0.5, this.camera.position.distanceTo(e.pos));
        const sp = e.pos.clone().project(this.camera);
        const hH = tanHalf * dShip, hW = hH * aspect;
        shipBoxes.push({ e, x: sp.x, y: sp.y, rx: (shipSpan * 0.56) / hW, ry: (shipSpan * 0.48) / hH });
        if (showBars) {
          const mid = at;
          const dTag = Math.max(0.5, this.camera.position.distanceTo(mid));
          const tp = mid.project(this.camera);
          const thH = tanHalf * dTag, thW = thH * aspect;
          tagList.push({
            e, hid, selected: !!s.selected, side: s.side, z: tp.z,
            x: tp.x, y: tp.y,
            rx: (wide * 0.5) / thW,
            ry: (badgeW * 0.5) / thH,
          });
        }
      }
    }

    tagList.sort((a, b) => (b.selected - a.selected) || (a.z - b.z) || (a.side - b.side));
    const placed = [];
    const hits = (a, b) => Math.abs(a.x - b.x) < (a.rx + b.rx) && Math.abs(a.y - b.y) < (a.ry + b.ry);
    const fadeK = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
    for (const t of tagList) {
      let targetOp = 1;
      if (t.hid) targetOp = 0.3;
      else if (!t.selected) {
        const coversShip = shipBoxes.some(sb => sb.e !== t.e && hits(t, sb));
        const hitsTag = placed.some(p => hits(t, p));
        if (coversShip) targetOp = 0.3;
        else if (hitsTag) targetOp = 0.35;
      }
      if (targetOp > 0.5) placed.push(t);
      t.e.tagOp = (t.e.tagOp ?? 1) + (targetOp - (t.e.tagOp ?? 1)) * fadeK;
      const op = t.e.tagOp;
      const ro = op > 0.5 ? 10 : 9;
      t.e.badge.material.opacity = op;
      t.e.bg.material.opacity = 0.8 * op;
      t.e.fill.material.opacity = op;
      t.e.bg.renderOrder = t.e.fill.renderOrder = ro; t.e.badge.renderOrder = ro + 0.5;
    }
  }

  // ---------- weathered industrial colony & defences set into the ice ----------
  buildColony(dir, sites) {
    const up = new THREE.Vector3(...dir);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const g = new THREE.Group();
    // Recessed solidly into the icy surface so structures feel excavated & anchored
    g.position.copy(up.clone().multiplyScalar(MOON_R * 0.990));
    g.quaternion.copy(q);
    g.scale.setScalar(1.22);

    // Weathered matte materials (matching saturn-gate.png industrial outpost aesthetic)
    const shellMat   = new THREE.MeshStandardMaterial({ color: 0xc2b69e, roughness: 0.78, metalness: 0.18, envMapIntensity: 1.45 });
    const tealMat    = new THREE.MeshStandardMaterial({ color: 0x3b6568, roughness: 0.72, metalness: 0.32, envMapIntensity: 1.50 });
    const steelMat   = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.60, metalness: 0.48, envMapIntensity: 1.50 });
    const rustMat    = new THREE.MeshStandardMaterial({ color: 0x764f3a, roughness: 0.80, metalness: 0.25, envMapIntensity: 1.35 });
    const winMat     = new THREE.MeshBasicMaterial({ color: 0xeeb058 });
    const winDimMat  = new THREE.MeshBasicMaterial({ color: 0xc4863c });

    // Helper: build a ribbed weathered dome embedded directly into Enceladus's ice crust
    // (deep steel footing sinks below the local sphere curvature so zero circular pad seam appears)
    const addDome = (x, z, r, hScale, bodyMat, ribCount, winCount) => {
      const dg = new THREE.Group();
      const sag = -(x * x + z * z) * 0.45;
      dg.position.set(x, sag + 0.004, z);
      // Deep foundation collar embedded seamlessly into the ice
      const skirt = new THREE.Mesh(cached('dsk' + r, () => new THREE.CylinderGeometry(r * 1.01, r * 1.07, 0.024, 16)), steelMat);
      skirt.position.y = 0.0;
      dg.add(skirt);
      // Flattened heavy pressure dome
      const dome = new THREE.Mesh(cached('wdome' + r, () => new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), bodyMat);
      dome.scale.y = hScale;
      dome.position.y = 0.008;
      dg.add(dome);
      // Structural exterior arched ribs
      for (let k = 0; k < ribCount; k++) {
        const rib = new THREE.Mesh(cached('drib' + r, () => new THREE.TorusGeometry(r * 1.005, 0.0032, 5, 16, Math.PI)), steelMat);
        rib.scale.y = hScale;
        rib.rotation.y = (k / ribCount) * Math.PI;
        rib.position.y = 0.008;
        dg.add(rib);
      }
      // Subtle discrete recessed amber slit windows around the habitable lower deck
      for (let k = 0; k < winCount; k++) {
        const ang = (k / winCount) * Math.PI * 2 + 0.3;
        const arcLen = Math.min(0.28, (Math.PI * 2 / winCount) * 0.36);
        const wGeo = cached(`win_${r}_${arcLen.toFixed(2)}`, () =>
          new THREE.CylinderGeometry(r * 1.016, r * 1.016, 0.0068, 5, 1, true, -arcLen * 0.5, arcLen),
        );
        const wMesh = new THREE.Mesh(wGeo, k % 3 === 0 ? winDimMat : winMat);
        wMesh.position.y = 0.016;
        wMesh.rotation.y = ang;
        dg.add(wMesh);
      }
      g.add(dg);
    };

    // Main central reactor/records dome + surrounding weathered habitat & refinery structures
    addDome(0, 0, 0.068, 0.74, shellMat, 4, 8);
    // Top cupola on main dome
    const cupola = new THREE.Mesh(cached('cupola', () => new THREE.CylinderGeometry(0.020, 0.028, 0.020, 10)), tealMat);
    cupola.position.set(0, 0.068, 0);
    g.add(cupola);

    addDome(0.088, 0.032, 0.042, 0.76, tealMat, 3, 5);
    addDome(-0.072, 0.056, 0.046, 0.72, shellMat, 3, 6);
    addDome(0.018, -0.092, 0.042, 0.75, tealMat, 3, 5);
    addDome(-0.076, -0.062, 0.032, 0.80, rustMat, 2, 4);

    // Cylindrical industrial cryo-silo & comms-tower pod (NO cubes!)
    const silo = new THREE.Mesh(cached('csilo', () => new THREE.CylinderGeometry(0.022, 0.025, 0.052, 12)), shellMat);
    silo.position.set(0.092, 0.040, -0.058);
    g.add(silo);
    const siloCap = new THREE.Mesh(cached('csiloc', () => new THREE.CylinderGeometry(0.014, 0.023, 0.014, 12)), steelMat);
    siloCap.position.set(0.092, 0.072, -0.058);
    g.add(siloCap);

    // Pressurised cylindrical conduit tubes linking domes (replaces BoxGeometry walkways)
    const links = [[0.088, 0.032], [-0.072, 0.056], [0.018, -0.092], [-0.076, -0.062], [0.092, -0.058]];
    for (const [x, z] of links) {
      const len = Math.hypot(x, z);
      const pipe = new THREE.Mesh(cached('cpipe' + len.toFixed(3), () => new THREE.CylinderGeometry(0.007, 0.008, len, 8).rotateX(Math.PI / 2)), steelMat);
      pipe.position.set(x * 0.5, 0.024, z * 0.5);
      pipe.rotation.y = Math.atan2(x, z);
      g.add(pipe);
    }

    // Two slender industrial communications/sensor towers + fine dish rings + tiny dim nav pinpoint
    const addTower = (x, z, h, hasDish) => {
      const base = new THREE.Mesh(cached('tbase', () => new THREE.CylinderGeometry(0.012, 0.018, 0.026, 8)), steelMat);
      base.position.set(x, 0.030, z);
      g.add(base);
      const mast = new THREE.Mesh(cached('tmast' + h, () => new THREE.CylinderGeometry(0.0022, 0.0075, h, 8)), steelMat);
      mast.position.set(x, 0.035 + h * 0.5, z);
      g.add(mast);
      // Fine ring collars along tower
      for (const f of [0.35, 0.68]) {
        const colRing = new THREE.Mesh(cached('tring', () => new THREE.TorusGeometry(0.011, 0.0018, 5, 12).rotateX(Math.PI / 2)), rustMat);
        colRing.position.set(x, 0.035 + h * f, z);
        g.add(colRing);
      }
      if (hasDish) {
        const dish = new THREE.Mesh(cached('tdish', () => new THREE.SphereGeometry(0.022, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.35)), shellMat);
        dish.position.set(x + 0.008, 0.035 + h * 0.76, z);
        dish.rotation.z = -1.1;
        g.add(dish);
      }
    };
    addTower(-0.024, 0.022, 0.175, true);
    addTower(0.048, -0.028, 0.125, false);

    // Tiny muted navigation beacon pinpoint on the tallest mast (no glowing ball!)
    const beacon = new THREE.Mesh(ball(0.0055), new THREE.MeshBasicMaterial({ color: 0xeeb366 }));
    beacon.position.set(-0.024, 0.214, 0.022);
    g.add(beacon);

    joinParts(g, { keep: [beacon] });
    this.scene.add(g);

    // Subtle localized warm window bounce on the ice (deliberately faint, never a glowing orb)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.dot, color: 0xd99646, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.copy(up.clone().multiplyScalar(MOON_R + 0.025));
    this.scene.add(glow);
    const light = new THREE.PointLight(0xe5a250, 0.22, 0.42, 2);
    light.position.copy(up.clone().multiplyScalar(MOON_R + 0.14));
    this.scene.add(light);

    // Whisper-thin faint translucent Fresnel shield shell
    const dome = buildShieldShell(0.275);
    g.add(dome);
    dome.visible = false;

    const bars = this.makeBars(0xeeb366);
    this.colony = { g, glow, light, beacon, dome, bars, up, state: { hp: 1, maxHp: 1, shield: 0, alive: true } };

    // Six surface defence sites around the colony
    this.sites = sites.map((d, i) => {
      const u = new THREE.Vector3(...d);
      const marker = new THREE.Mesh(
        cached('sitering', () => new THREE.RingGeometry(0.032, 0.038, 6)),
        new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      );
      marker.position.copy(u.clone().multiplyScalar(MOON_R + 0.004));
      marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), u);
      this.scene.add(marker);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(u.clone().multiplyScalar(MOON_R + 0.03)); hit.userData.site = i;
      this.scene.add(hit);
      return { up: u, marker, hit, obj: null, type: null, bars: this.makeBars(C.tealLight), state: null };
    });
    this.colonyHit = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.colonyHit.position.copy(up.clone().multiplyScalar(MOON_R + 0.05));
    this.scene.add(this.colonyHit);
  }

  makeBars(colour) {
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x16121b, transparent: true, opacity: 0.8, depthTest: false }));
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: colour, depthTest: false }));
    bg.center.set(0, 0.5); fill.center.set(0, 0.5); bg.renderOrder = fill.renderOrder = 10;
    this.scene.add(bg); this.scene.add(fill);
    return { bg, fill, colour };
  }
  placeBars(b, at, frac, show, width = 0.42) {
    const scaleK = this.cam.dist / 7.2;
    const bw = width * scaleK, bh = 0.05 * scaleK;
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(-bw / 2);
    b.bg.position.copy(at).add(left); b.bg.scale.set(bw, bh, 1);
    b.fill.position.copy(at).add(left); b.fill.scale.set(Math.max(0.001, bw * frac), bh * 0.7, 1);
    b.fill.material.color.setHex(frac < 0.35 ? C.crimson : b.colour);
    b.bg.visible = b.fill.visible = show;
  }
  setColony(c) { if (this.colony) this.colony.state = c; }
  setDefences(list, { markers = true, selected = -1 } = {}) {
    if (!this.sites) return;
    this.siteMarkers = markers; this.siteSelected = selected;
    const by = new Map(list.map(d => [d.site, d]));
    this.sites.forEach((st, i) => {
      const d = by.get(i);
      const type = d && d.alive !== false ? d.type : null;
      if (type !== st.type) {
        if (st.obj) this.scene.remove(st.obj);
        st.obj = type ? this.buildDefence(type, st.up) : null;
        st.type = type;
      }
      st.state = d || null;
    });
  }

  buildDefence(type, up) {
    const g = new THREE.Group();
    g.position.copy(up.clone().multiplyScalar(MOON_R * 0.994));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const body = new THREE.MeshStandardMaterial({ color: 0xc2b69e, roughness: 0.74, metalness: 0.24, envMapIntensity: 1.15 });
    const teal = new THREE.MeshStandardMaterial({ color: 0x3b6568, roughness: 0.70, metalness: 0.32, envMapIntensity: 1.15 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2d3035, roughness: 0.62, metalness: 0.45, envMapIntensity: 1.15 });
    const glowM = (c) => new THREE.MeshBasicMaterial({ color: c });
    // Tapered octagonal base foundation anchored into the ice
    const base = new THREE.Mesh(cached('dbase', () => new THREE.CylinderGeometry(0.032, 0.048, 0.022, 8)), dark);
    base.position.y = 0.008; g.add(base);
    if (type === 'flak') {
      const turret = new THREE.Mesh(cached('flakt', () => new THREE.CylinderGeometry(0.020, 0.026, 0.026, 10)), teal);
      turret.position.y = 0.030; g.add(turret);
      for (const x of [-0.011, 0.011]) {
        const b = new THREE.Mesh(cached('flakb', () => new THREE.CylinderGeometry(0.004, 0.0055, 0.062, 6)), dark);
        b.position.set(x, 0.056, 0.012); b.rotation.x = 0.58; g.add(b);
      }
    } else if (type === 'rail') {
      const tower = new THREE.Mesh(cached('railt', () => new THREE.CylinderGeometry(0.012, 0.022, 0.115, 8)), body);
      tower.position.y = 0.068; g.add(tower);
      // Slim cylindrical magnetic rails + coil rings (zero BoxGeometry!)
      for (const x of [-0.010, 0.010]) {
        const r = new THREE.Mesh(cached('railc', () => new THREE.CylinderGeometry(0.0028, 0.0042, 0.095, 6)), dark);
        r.position.set(x, 0.155, 0); g.add(r);
      }
      for (const y of [0.125, 0.160]) {
        const coil = new THREE.Mesh(cached('railring', () => new THREE.TorusGeometry(0.012, 0.002, 5, 10).rotateX(Math.PI / 2)), glowM(0x7cc8d4));
        coil.position.y = y; g.add(coil);
      }
    } else if (type === 'shield') {
      const p = new THREE.Mesh(cached('shp', () => new THREE.CylinderGeometry(0.008, 0.018, 0.068, 8)), teal);
      p.position.y = 0.044; g.add(p);
      // Emitter ring cage instead of a glowing ball
      const r1 = new THREE.Mesh(cached('shring1', () => new THREE.TorusGeometry(0.018, 0.0026, 6, 14)), dark);
      r1.position.y = 0.088; g.add(r1);
      const r2 = new THREE.Mesh(cached('shring2', () => new THREE.TorusGeometry(0.018, 0.0022, 6, 14).rotateY(Math.PI / 2)), glowM(0x7cc8d4));
      r2.position.y = 0.088; g.add(r2);
    } else if (type === 'spire') {
      const n = new THREE.Mesh(cached('spn', () => new THREE.ConeGeometry(0.013, 0.155, 6)), body);
      n.position.y = 0.086; g.add(n);
      const collar = new THREE.Mesh(cached('spcol', () => new THREE.TorusGeometry(0.014, 0.002, 5, 12).rotateX(Math.PI / 2)), dark);
      collar.position.y = 0.11; g.add(collar);
      const eye = new THREE.Mesh(ball(0.0065), glowM(0xb896d8));
      eye.position.y = 0.132; g.add(eye);
      g.userData.blink = eye;
    }
    joinParts(g, { keep: [g.userData.blink], cache: geoCache, key: 'defence|' + type });
    this.scene.add(g);
    return g;
  }

  updateColony(phase) {
    if (!this.colony) return;
    const camDir = this.camera.position.clone().normalize();
    const co = this.colony, st = co.state;
    const facing = co.up.dot(camDir) > 0.15;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.0);
    co.glow.scale.setScalar(st.alive ? 0.14 + 0.015 * pulse : 0.06);
    co.glow.material.opacity = st.alive ? 0.10 : 0.05;
    co.glow.material.color.setHex(st.alive ? 0xd99646 : 0x5c3028);
    co.light.intensity = st.alive ? 0.09 + 0.03 * pulse : 0;
    co.beacon.material.color.setHex(Math.sin(this.time * 5) > 0 ? 0xeeb366 : 0x5a462a);
    co.dome.visible = st.alive && st.shield > 0;
    if (co.dome.visible && co.dome.userData.shellMat) {
      co.dome.userData.shellMat.uniforms.uOpacity.value = 0.22 + 0.05 * pulse + 0.75 * this.shieldHit;
      co.dome.userData.ringMat.opacity = 0.22 + 0.06 * pulse;
    }
    const at = co.up.clone().multiplyScalar(MOON_R + 0.42);
    this.placeBars(co.bars, at, Math.max(0, st.hp / st.maxHp), facing && st.bars !== false && st.alive && (phase === 'fight' || st.hp < st.maxHp), 0.36);
    for (const sitex of this.sites) {
      const d = sitex.state;
      sitex.marker.visible = this.siteMarkers && phase !== 'fight' && !sitex.type;
      sitex.marker.material.opacity = (this.siteSelected === this.sites.indexOf(sitex) ? 0.9 : 0.35) + 0.12 * pulse;
      sitex.marker.material.color.setHex(this.siteSelected === this.sites.indexOf(sitex) ? C.cream : C.amber);
      if (sitex.obj && sitex.obj.userData.blink) sitex.obj.userData.blink.visible = Math.sin(this.time * 3 + 1) > -0.3;
      const show = facing && !!d && d.alive !== false && phase === 'fight' && d.hp < d.maxHp;
      this.placeBars(sitex.bars, sitex.up.clone().multiplyScalar(MOON_R + 0.2), d ? Math.max(0, d.hp / d.maxHp) : 0, show, 0.22);
    }
  }
  pulseShield(p) { this.shieldHit = 1; this.blast.ring(new THREE.Vector3(...p), [0.42, 0.78, 0.85], 0.42, 0.4, 0.6); }

  // ---------- effects ----------
  // target: () => [x, y, z], read as the shot flies so it follows a moving ship.
  attack(style, from, target, side, hit, onImpact, opts) {
    this.blast.attack(style, new THREE.Vector3(...from), () => new THREE.Vector3(...target()), side, hit, onImpact, opts);
  }
  blastVec(p) { return new THREE.Vector3(...p); }
  later(delay, fn) { this.fx.push({ t: 0, life: delay, kind: 'timer', fn }); }
  flash(p, colour, size, life, { opacity = 0.58, additive = false } = {}) {
    let activeFlashes = 0;
    for (const f of this.fx) if (f.kind === 'flash') activeFlashes++;
    const capMul = activeFlashes > 10 ? 0.65 : 1;
    const base = Math.min(0.72, opacity * capMul);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.dot,
      color: colour,
      transparent: true,
      opacity: base,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    }));
    s.position.set(...p); s.scale.setScalar(size); s.renderOrder = 5;
    this.scene.add(s);
    this.fx.push({ obj: s, t: 0, life, kind: 'flash', size: Math.min(size, 0.62), base });
    return s;
  }
  // The hunter's gate opens behind the moon, where the camera is about to look.
  // Against the main fleet, something larger shows itself behind the gate.
  arrive(boss) {
    const { tYaw, tPitch } = this.cam, cp = Math.cos(tPitch);
    const back = new THREE.Vector3(-Math.sin(tYaw) * cp, -Math.sin(tPitch), -Math.cos(tYaw) * cp);
    const right = new THREE.Vector3(Math.cos(tYaw), 0, -Math.sin(tYaw)), up = right.clone().cross(back);
    this.epic.openGate(back.clone().multiplyScalar(6).addScaledVector(up, this.camera.aspect > 1 ? 2.7 : 3.7).addScaledVector(right, boss ? 0.3 : 1.2), boss ? 4.4 : 2.7, boss ? 6.5 : 3.6, boss ? 1 : 0.15);
    if (boss) { this.epic.lookAt = 0.9; }
  }
  explode(p, side, size, opts = {}) {
    const q = new THREE.Vector3(...p), big = { battleship: 1.5, titan: 3.1 }[opts.hull];
    this.blast.explode(q, side, size, opts);
    // The great ones light up the moon. Timed to the reactor in fx.js.
    if (big) this.blast.later(opts.hull === 'titan' ? 1.29 : 0.62, () => this.epic.nova(q, big, opts.hull === 'titan' ? 2.8 : 1.6, side));
    if (opts.surface) this.epic.scar(q, opts.hull === 'battleship' ? 1.3 : 0.8);
  }
  gateFlash(p) { this.blast.gate(new THREE.Vector3(...p)); }
  // Project a 3D world point to canvas CSS pixel coordinates for crisp HUD power tags.
  projectPos(pos) {
    const v = new THREE.Vector3(...pos);
    v.project(this.camera);
    if (v.z > 1) return { x: -999, y: -999, visible: false };
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05 };
  }
  // Distinct, non-cartoony 1970s-sci-fi 3D visual effects when a ship power fires.
  // Scales dramatically on Battleships & Titans so giant ships feel genuinely intimidating.
  powerEffect(style, pos, { targetPos = null, fromPos = null, targets = null, color = C.amber, hull = 'destroyer' } = {}) {
    const A = new THREE.Vector3(...pos);
    const up = A.clone().normalize();
    const qUp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
    const scaleMap = { corvette: 0.72, destroyer: 0.90, cruiser: 1.16, battleship: 1.65, titan: 2.38 };
    const sc = scaleMap[hull] || 1.0;
    const giant = hull === 'battleship' || hull === 'titan';
    const titan = hull === 'titan';

    const spawnRing = (center, maxR, life, { col = color, op = 0.68, shrink = false, tangent = true, thin = false, hex = false } = {}) => {
      const geo = hex
        ? cached('pring_hex', () => new THREE.RingGeometry(0.94, 1.0, 6))
        : thin
          ? cached('pring_thin', () => new THREE.RingGeometry(0.975, 1.0, 64))
          : cached('pring_med', () => new THREE.RingGeometry(0.955, 1.0, 64));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      m.position.copy(center);
      if (tangent) m.quaternion.copy(qUp); else m.lookAt(this.camera.position);
      m.scale.setScalar(shrink ? maxR : 0.08 * sc);
      m.renderOrder = 7;
      this.scene.add(m);
      this.fx.push({ obj: m, t: 0, life, kind: shrink ? 'pShrink' : 'pRing', maxScale: maxR, base: op });
    };

    const spawnBeam = (p0, p1, life, { col = color, thick = false } = {}) => {
      const V0 = new THREE.Vector3(...p0), V1 = new THREE.Vector3(...p1);
      const L = V0.distanceTo(V1);
      if (L < 0.02) return;
      if (thick) {
        const g = new THREE.CylinderGeometry(0.020 * sc, 0.013 * sc, L, 8, 1, true);
        g.translate(0, L / 2, 0); g.rotateX(Math.PI / 2);
        const bm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.80, depthWrite: false }));
        bm.position.copy(V0); bm.lookAt(V1); bm.renderOrder = 7;
        this.scene.add(bm);
        this.fx.push({ obj: bm, t: 0, life, kind: 'beamMesh', base: 0.80 });
      } else {
        const g = new THREE.BufferGeometry().setFromPoints([V0, V1]);
        const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.88, depthWrite: false }));
        l.renderOrder = 7;
        this.scene.add(l);
        this.fx.push({ obj: l, t: 0, life, kind: 'beam' });
      }
    };

    // Slip / Leap / Take Post afterimage streak
    if (fromPos) {
      spawnBeam(fromPos, pos, 0.62, { col: color, thick: giant });
      spawnRing(new THREE.Vector3(...fromPos), 0.26 * sc, 0.50, { col: color, op: 0.48, shrink: true, tangent: false, thin: true });
    }

    if (style === 'shock') {
      spawnRing(A, 0.46 * sc, 0.88, { col: color, op: 0.72, tangent: true });
      spawnRing(A, 0.34 * sc, 0.72, { col: C.cream, op: 0.50, tangent: false, thin: true });
      this.flash(pos, color, Math.min(0.48, 0.20 * sc), 0.48, { opacity: 0.54 });
    } else if (style === 'tether') {
      spawnRing(A, 0.28 * sc, 0.58, { col: color, op: 0.64, tangent: false, thin: true });
      if (targetPos) {
        spawnBeam(pos, targetPos, 0.68, { col: color, thick: giant });
        const T = new THREE.Vector3(...targetPos);
        spawnRing(T, 0.30 * Math.min(1.35, sc), 0.72, { col: color, op: 0.84, shrink: true, tangent: false, hex: true });
        this.flash(targetPos, color, 0.18, 0.34, { opacity: 0.52 });
      }
    } else if (style === 'veil') {
      spawnRing(A, 0.38 * sc, 0.68, { col: color, op: 0.72, shrink: true, tangent: false, thin: true });
      spawnRing(A, 0.28 * sc, 0.56, { col: C.tealLight, op: 0.48, shrink: true, tangent: true, hex: true });
      this.flash(pos, color, Math.min(0.38, 0.18 * sc), 0.45, { opacity: 0.40 });
    } else if (style === 'scan') {
      spawnRing(A, 0.54 * sc, 0.90, { col: color, op: 0.68, tangent: true, thin: true });
      spawnRing(A, 0.34 * sc, 0.65, { col: C.cream, op: 0.46, tangent: true, hex: true });
      if (targetPos) {
        spawnBeam(pos, targetPos, 0.48, { col: color, thick: false });
        spawnRing(new THREE.Vector3(...targetPos), 0.22, 0.52, { col: color, op: 0.72, shrink: true, tangent: false, hex: true });
      }
    } else {
      // salvo / surge / overdrive
      spawnRing(A, 0.42 * sc, 0.72, { col: color, op: 0.74, tangent: false });
      this.flash(pos, color, Math.min(0.46, 0.22 * sc), 0.44, { opacity: 0.58 });
      if (targetPos) spawnBeam(pos, targetPos, 0.52, { col: color, thick: giant });
    }

    // Multi-target broadsweep / clamp beams (e.g. Consolidated Statement Titan ALL-TARGET, Final Notice LEAP · ROOT)
    if (targets && targets.length) {
      for (const tp of targets) {
        spawnBeam(pos, tp, titan ? 0.75 : 0.58, { col: color, thick: titan });
        spawnRing(new THREE.Vector3(...tp), titan ? 0.32 : 0.22, 0.65, { col: color, op: 0.76, shrink: true, tangent: false, hex: true });
        this.flash(tp, color, titan ? 0.24 : 0.15, 0.36, { opacity: 0.56 });
      }
    }

    // Giant ship intimidating overcharge spire & deep orbital shockwave (Battleship & Titan)
    if (giant) {
      spawnRing(A, (titan ? 0.90 : 0.58), titan ? 1.18 : 0.90, { col: color, op: 0.78, tangent: true });
      spawnRing(A, (titan ? 0.68 : 0.42), titan ? 0.96 : 0.75, { col: C.ochre, op: 0.58, tangent: false, thin: true });
      if (titan) {
        this.later(0.16, () => spawnRing(A, 1.06, 1.15, { col: C.ochre, op: 0.56, tangent: true, thin: true }));
      }
      const colH = titan ? 0.98 : 0.54;
      const spireG = new THREE.CylinderGeometry(0.006, titan ? 0.046 : 0.026, colH, 10, 1, true);
      const spireM = new THREE.Mesh(spireG, new THREE.MeshBasicMaterial({
        color: color, transparent: true, opacity: 0.64, side: THREE.DoubleSide, depthWrite: false,
      }));
      spireM.position.copy(A);
      spireM.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      spireM.renderOrder = 7;
      this.scene.add(spireM);
      this.fx.push({ obj: spireM, t: 0, life: titan ? 1.05 : 0.72, kind: 'pSpire', base: 0.64 });
      this.kick(titan ? 0.4 : 0.2);
    }
  }
  updateFx(dt) {
    const cur = this.fx;
    this.fx = [];
    const kept = cur.filter(f => {
      f.t += dt;
      const k = f.t / f.life;
      if (f.kind === 'timer') { if (k >= 1) { f.fn(); return false; } return true; }
      if (k >= 1) {
        this.scene.remove(f.obj);
        if (!f.obj.isSprite && f.kind !== 'pRing' && f.kind !== 'pShrink') f.obj.geometry?.dispose?.();
        f.obj.material?.dispose?.();
        return false;
      }
      if (f.kind === 'beam') f.obj.material.opacity = 1 - k;
      else if (f.kind === 'beamMesh') { f.obj.material.opacity = (f.base ?? 0.9) * (1 - k); f.obj.scale.x = f.obj.scale.y = (f.base < 0.5 ? 2.6 : 1) * (1 - k * 0.55); }
      else if (f.kind === 'pRing') { const e = 1 - (1 - k) * (1 - k); f.obj.material.opacity = (f.base ?? 0.68) * (1 - k); f.obj.scale.setScalar(0.08 + e * (f.maxScale ?? 0.45)); }
      else if (f.kind === 'pShrink') { const e = 1 - (1 - k) * (1 - k); f.obj.material.opacity = (f.base ?? 0.72) * (1 - k * 0.85); f.obj.scale.setScalar((f.maxScale ?? 0.35) * (1 - 0.76 * e)); }
      else if (f.kind === 'pSpire') { f.obj.material.opacity = (f.base ?? 0.62) * (1 - k); f.obj.scale.set(1 + k * 0.9, 1 + k * 0.5, 1 + k * 0.9); }
      else if (f.kind === 'flash') { f.obj.material.opacity = (f.base ?? 0.58) * (1 - k); f.obj.scale.setScalar(f.size * (0.85 + 0.45 * k)); }
      return true;
    });
    this.fx = kept.concat(this.fx);
  }

  // ---------- picking ----------
  pick(clientX, clientY, { shells = [LOW, HIGH], ships = true, surface = true } = {}) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    if (ships) {
      const hits = this.raycaster.intersectObjects([...this.ships.values()].filter(e => e.hit.visible).map(e => e.hit));
      if (hits.length) return { ship: hits[0].object.userData.key };
    }
    if (surface && this.colonyHit) {
      const moonHit0 = this.raycaster.intersectObject(this.moon)[0];
      const near = x => !moonHit0 || x.distance < moonHit0.distance + 0.02;
      const sh = this.raycaster.intersectObjects(this.sites.map(t => t.hit)).find(near);
      if (sh) return { site: sh.object.userData.site };
      const ch = this.raycaster.intersectObject(this.colonyHit).find(near);
      if (ch) return { colony: true };
    }
    const moonHit = this.raycaster.intersectObject(this.moon)[0];
    const meshes = shells.flatMap(s => this.cellMeshes[s]);
    meshes.forEach(m => { m.visible = true; }); this.boardQuiet = false;
    const hits = this.raycaster.intersectObjects(meshes);
    const h = hits.find(x => !moonHit || x.distance < moonHit.distance);
    if (h) return { shell: h.object.userData.shell, cell: h.object.userData.cell };
    return null;
  }

  frame(dt, phase) {
    this.time += dt;
    if (this.starMat) this.starMat.uniforms.uTime.value = this.time;
    if (this.approach.visible && this.approach.userData.spin) this.approach.userData.spin.rotation.z = this.time * 0.18;
    if (this.pincer.visible && this.pincer.userData.spin) this.pincer.userData.spin.rotation.z = -this.time * 0.18;
    // The arrow has done its job once the wave is here.
    const showAim = phase !== 'fight' || (this.aimT = (this.aimT || 0) + dt) < 2.2;
    if (phase !== 'fight') this.aimT = 0;
    if (!showAim) this.approach.visible = this.pincer.visible = false;
    this.dreadNow += (this.dread - this.dreadNow) * (1 - Math.exp(-dt * 0.8));
    this.moonLook.uDread.value = this.dreadNow; this.moonLook.uT.value = this.time;
    this.strange.k += ((this.strange.on ? 0.8 : 0) - this.strange.k) * (1 - Math.exp(-dt * 1.6));
    skyTint(this.skyMat, this.dreadNow, this.strange);
    const ft = dt * this.fxRate; // fight time: slows for big moments, stops on pause
    this.updateDirector(dt);
    this.updateCamera(dt);
    this.updateBoard(phase);
    this.updateShips(ft);
    this.updateWrecks(ft);
    this.shieldHit *= Math.exp(-dt * 5);
    this.updateColony(phase);
    this.updateFx(ft);
    this.blast.update(ft);
    this.epic.update(dt, ft, this.dreadNow, phase);
    if (this.renderless) return;
    if (this.toWarm.length && phase !== 'fight' && (this.warmGap = (this.warmGap || 0) + 1) % 3 === 0) this.warmOne();
    this.draw();
    this.drawnAt = performance.now();
  }
  draw() {
    this.epic.render(this.renderer, this.camera);
    // The bloom pass has just placed everything; once a frame is enough.
    this.scene.matrixWorldAutoUpdate = !this.epic.on;
    this.renderer.render(this.scene, this.camera);
    this.scene.matrixWorldAutoUpdate = true;
  }
}
