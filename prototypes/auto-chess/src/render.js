// three.js view of the sphere board: Enceladus, Saturn, two hex shells, ships
// with their refits on the hull, and fight effects. Reads game and battle
// state; never changes it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HULL_GLBS } from 'virtual:hull-glbs';
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, BEARINGS, MOON_R, dot } from './geo.js';
import { HULLS, ROLES } from './data.js';

const C = {
  void: 0x120e17, teal: 0x2f7274, tealLight: 0x63b4ae, ochre: 0xcf743a, cream: 0xeadec6, amber: 0xe5aa56,
  crimson: 0xd45252, magenta: 0x94436e, violet: 0x6c4d94, glow: 0xbe89ff, charcoal: 0x2a2430,
};

function rand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- textures drawn once ----------
function moonTexture() {
  const w = 1024, h = 512, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#e9e8e3'); grad.addColorStop(0.5, '#e2e2de'); grad.addColorStop(1, '#d6dcdc');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  const r = rand(7);
  // Soft mottling.
  for (let i = 0; i < 900; i++) {
    const x = r() * w, y = r() * h, s = 6 + r() * 40;
    g.fillStyle = `rgba(${170 + r() * 50 | 0},${175 + r() * 50 | 0},${178 + r() * 50 | 0},${0.04 + r() * 0.06})`;
    g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.5), 0, 0, Math.PI * 2); g.fill();
  }
  // Craters.
  for (let i = 0; i < 140; i++) {
    const x = r() * w, y = h * 0.08 + r() * h * 0.7, s = 2 + r() * r() * 22;
    g.strokeStyle = 'rgba(120,124,128,0.3)'; g.lineWidth = 1 + s * 0.15;
    g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(140,146,150,0.14)'; g.beginPath(); g.arc(x + s * 0.2, y + s * 0.2, s * 0.8, 0, Math.PI * 2); g.fill();
  }
  // Tiger stripes near the south pole: oxidised teal fractures.
  g.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const y0 = h * (0.8 + k * 0.035);
    g.strokeStyle = 'rgba(47,114,116,0.55)'; g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= w; x += 16) { const y = y0 + Math.sin(x * 0.012 + k * 2) * 10 + (r() - 0.5) * 6; x === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(99,180,174,0.35)'; g.lineWidth = 1; g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function saturnTexture() {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256;
  const g = cv.getContext('2d');
  const r = rand(3);
  for (let y = 0; y < 256; y++) {
    const b = Math.sin(y * 0.19) * 0.5 + Math.sin(y * 0.071 + 1) * 0.5;
    const l = 150 + b * 30 + (r() - 0.5) * 14;
    g.fillStyle = `rgb(${l + 40 | 0},${l + 8 | 0},${l - 40 | 0})`;
    g.fillRect(0, y, 16, 1);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function ringTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 4;
  const g = cv.getContext('2d');
  const r = rand(11);
  for (let x = 0; x < 512; x++) {
    const gap = (x > 300 && x < 318) ? 0.05 : 1;
    const a = (0.25 + 0.55 * Math.abs(Math.sin(x * 0.05)) * r()) * gap * (x < 30 ? x / 30 : 1);
    g.fillStyle = `rgba(222,200,160,${a.toFixed(3)})`; g.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function dotTexture(colour = '#ffffff', soft = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, colour); grad.addColorStop(soft ? 0.25 : 0.8, colour); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); return t;
}

function ringSpriteTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.strokeStyle = '#ffffff'; g.lineWidth = 7;
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  return new THREE.CanvasTexture(cv);
}

function badgeTexture(ship, side) {
  const cv = document.createElement('canvas'); cv.width = 112; cv.height = 34;
  const g = cv.getContext('2d');
  const label = HULLS[ship.hull].name[0] + (ship.hull === 'cruiser' ? 'r' : '');
  g.fillStyle = side ? 'rgba(56,18,22,0.88)' : 'rgba(22,18,27,0.88)';
  g.beginPath(); g.roundRect(3, 3, 106, 28, 7); g.fill();
  g.strokeStyle = side ? '#d45252' : '#63b4ae'; g.lineWidth = 2; g.stroke();
  g.font = '700 18px system-ui, sans-serif'; g.fillStyle = '#eadec6'; g.textBaseline = 'middle';
  g.fillText(label, 10, 18);
  ship.roles.forEach((r, i) => {
    g.fillStyle = ROLES[r].colour;
    g.beginPath(); g.arc(52 + i * 22, 17, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#16121b'; g.font = '700 10.5px system-ui, sans-serif';
    g.fillText(ROLES[r].name[0], 48.5 + i * 22, 17.5);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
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
    Object.entries(HULL_GLBS).map(([key, b64]) => new Promise((resolve, reject) => {
      loader.parse(base64ToArrayBuffer(b64), '', gltf => {
        gltf.scene.traverse(o => {
          if (o.isMesh && o.material) {
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            for (const mt of ms) {
              if (mt.emissiveMap) mt.emissiveIntensity = 1.75;
            }
          }
        });
        hullTemplates.set(key, gltf.scene);
        resolve();
      }, reject);
    })),
  ).then(() => { hullsLoaded = true; });
  return hullLoadPromise;
}

function mats(side) {
  if (side === 0) return {
    body: new THREE.MeshStandardMaterial({ color: C.teal, roughness: 0.75, metalness: 0.25 }),
    trim: new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.8, metalness: 0.1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3640, roughness: 0.7, metalness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ color: C.ochre }),
    veil: new THREE.MeshStandardMaterial({ color: 0x3b2f52, roughness: 0.4, metalness: 0.2, emissive: C.violet, emissiveIntensity: 0.35 }),
    core: new THREE.MeshBasicMaterial({ color: 0xffc070 }),
  };
  return {
    body: new THREE.MeshStandardMaterial({ color: 0x5b4a54, roughness: 0.5, metalness: 0.4 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xb8a990, roughness: 0.65, metalness: 0.15 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x18141c, roughness: 0.5, metalness: 0.5 }),
    glow: new THREE.MeshBasicMaterial({ color: C.crimson }),
    veil: new THREE.MeshStandardMaterial({ color: 0x251a2c, roughness: 0.4, metalness: 0.2, emissive: C.magenta, emissiveIntensity: 0.4 }),
    core: new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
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

let engineGlowTex = null;
function enginePlume(side, size) {
  if (!engineGlowTex) engineGlowTex = dotTexture('#ffffff', true);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: engineGlowTex,
    color: side ? 0xff4c4c : 0xffb45c,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sp.scale.setScalar(size);
  sp.userData.isPlume = true;
  return sp;
}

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
      // Mounting strut tying the stealth vane cleanly into the hull flank.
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
      // Heavy thrust pylon bridging auxiliary engine pod cleanly into the hull stern.
      const pylon = mesh(cyl(0.022, 0.028, 0.18, 6), m.dark, -s * 0.08, 0.01, 0.02);
      pylon.rotation.z = Math.PI / 2;
      g.add(pylon);
      g.add(mesh(cyl(0.048, 0.084, 0.16, 8), m.dark, 0, 0, 0));
      const plume = enginePlume(side, 0.22);
      plume.position.set(0, 0, -0.09);
      g.add(plume);
      mount(hpName, g);
    }
  }
}

export function buildShip(spec, side) {
  const m = mats(side);
  const root = new THREE.Group();
  const model = new THREE.Group();
  const key = `${spec.hull}-${side ? 'hunter' : 'armada'}`;
  const tpl = hullTemplates.get(key);
  let muzzle = null;
  if (tpl) {
    const hullRoot = tpl.clone(true);
    // Clone materials per ship instance so cloak/damage opacity never leaks across ships.
    hullRoot.traverse(o => {
      if (o.isMesh && o.material) {
        o.material = Array.isArray(o.material) ? o.material.map(mt => mt.clone()) : o.material.clone();
      }
    });
    const engHp = hullRoot.getObjectByName('hp_engine');
    if (engHp) {
      const plume = enginePlume(side, WAIST_R[spec.hull] * 1.65);
      plume.position.set(0, 0, 0.05);
      engHp.add(plume);
    }
    for (const r of spec.refits || []) attachRefit(r, spec.hull, m, side, hullRoot);
    muzzle = hullRoot.getObjectByName('hp_muzzle') || null;
    model.add(hullRoot);
  }
  const s = HULLS[spec.hull].size * SHIP_SCALE / LEN[spec.hull];
  model.scale.setScalar(s);
  root.add(model);
  root.userData = { model, mats: m, side, muzzle };
  return root;
}

// ---------- the view ----------
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(C.void);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
    this.cam = { yaw: 0.6, pitch: 0.35, dist: 6.6, tYaw: 0.6, tPitch: 0.35, tDist: 6.6 };
    this.ships = new Map();
    this.fx = [];
    this.shake = 0;
    this.shellView = 'both';
    this.highlight = { cells: null, zone: null };
    this.buildWorld();
    this.buildBoard();
    this.raycaster = new THREE.Raycaster();
    this.time = 0;
    this.ready = preloadHulls();
  }

  buildWorld() {
    const sc = this.scene;
    sc.add(new THREE.HemisphereLight(0xd0e2e8, 0x3e323c, 1.15));
    const sun = new THREE.DirectionalLight(0xfff1df, 2.85);
    sun.position.set(-6, 3, 5);
    sc.add(sun);
    // Soft Saturn warm rim + cool Enceladus back-rim so Armada & Hunter edges separate from black space on every flank.
    const rim = new THREE.DirectionalLight(0xd8a06e, 0.95); rim.position.set(8, -1, 1); sc.add(rim);
    const backRim = new THREE.DirectionalLight(0x8ec2cc, 0.85); backRim.position.set(4, 4, -7); sc.add(backRim);
    // Stars.
    const r = rand(5), n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 150;
      pos.set([s * Math.cos(t) * R, u * R, s * Math.sin(t) * R], i * 3);
      const w = 0.5 + r() * 0.5; col.set([w, w * 0.92, w * 0.8], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    sc.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.8 })));
    // Saturn off the +X side, so "the Saturn side" means something on screen.
    const sat = new THREE.Group();
    const planet = new THREE.Mesh(new THREE.SphereGeometry(16, 48, 32), new THREE.MeshStandardMaterial({ map: saturnTexture(), roughness: 1 }));
    sat.add(planet);
    const ringG = new THREE.RingGeometry(20, 36, 96, 1);
    const uv = ringG.attributes.uv, p = ringG.attributes.position;
    for (let i = 0; i < uv.count; i++) { const d = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (d - 20) / 16, 0.5); }
    const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2 + 0.12;
    sat.add(ring);
    sat.position.set(95, 9, 18);
    sat.rotation.z = 0.35;
    sc.add(sat);
    this.saturn = sat;
    // The moon.
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(MOON_R, 64, 48), new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 0.95, metalness: 0 }));
    sc.add(this.moon);
    // Faint atmosphere-like halo to lift the silhouette.
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture('rgba(150,190,200,0.35)'), transparent: true, depthWrite: false }));
    halo.scale.setScalar(2.9); sc.add(halo);
    this.tex = { dot: dotTexture('#ffffff'), ring: ringSpriteTexture() };
    // Approach marker.
    this.approach = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 10), new THREE.MeshBasicMaterial({ color: C.crimson, transparent: true, opacity: 0.75 }));
    cone.rotation.x = -Math.PI / 2; cone.position.z = SHELL_R[APPROACH] + 0.45;
    const lineG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, SHELL_R[APPROACH] + 0.6), new THREE.Vector3(0, 0, 9)]);
    const line = new THREE.Line(lineG, new THREE.LineDashedMaterial({ color: C.crimson, dashSize: 0.15, gapSize: 0.1, transparent: true, opacity: 0.8 }));
    line.computeLineDistances();
    this.approach.add(cone, line);
    this.approach.visible = false;
    this.pincer = this.approach.clone(); this.pincer.visible = false;
    sc.add(this.approach, this.pincer);
  }

  buildBoard() {
    this.cellMeshes = [[], []];
    this.gridLines = [];
    for (const shell of [LOW, HIGH]) {
      const R = SHELL_R[shell];
      const pts = [];
      for (const c of BOARD) {
        const centre = new THREE.Vector3(...c.dir).multiplyScalar(R);
        const corners = c.corners.map(k => new THREE.Vector3(...k).multiplyScalar(R).lerp(centre, 0.1));
        for (let i = 0; i < corners.length; i++) pts.push(corners[i], corners[(i + 1) % corners.length]);
        // Fill for picking and highlights.
        const g = new THREE.BufferGeometry();
        const verts = [centre, ...corners.map(k => k.clone().lerp(centre, 0.06))];
        const arr = [];
        for (let i = 0; i < corners.length; i++) arr.push(...verts[0].toArray(), ...verts[1 + i].toArray(), ...verts[1 + (i + 1) % corners.length].toArray());
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
        m.userData = { shell, cell: c.id };
        m.renderOrder = 2;
        this.scene.add(m);
        this.cellMeshes[shell].push(m);
      }
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: shell === LOW ? C.amber : C.tealLight, transparent: true, opacity: 0.4, depthWrite: false }));
      lines.renderOrder = 1;
      this.scene.add(lines);
      this.gridLines.push(lines);
    }
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the high shell on screen in portrait.
    this.camera.fov = w < h ? 40 + Math.min(18, (h / w - 1) * 22) : 44;
    this.camera.updateProjectionMatrix();
  }

  // ---------- camera ----------
  rotate(dYaw, dPitch) { this.cam.tYaw += dYaw; this.cam.tPitch = Math.max(-1.45, Math.min(1.45, this.cam.tPitch + dPitch)); }
  zoom(f) { this.cam.tDist = Math.max(3.6, Math.min(11, this.cam.tDist * f)); }
  lookAtDir(dir, pitchBias = 0.25, side = 0.75) {
    // Stand off to one side of the approach so the wave and the moon both show.
    const yaw = Math.atan2(dir[0], dir[2]) + side;
    let dy = yaw - this.cam.tYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.cam.tYaw += dy;
    this.cam.tPitch = Math.max(-1.2, Math.min(1.2, Math.asin(Math.max(-1, Math.min(1, dir[1]))) + pitchBias));
  }
  updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 8);
    const c = this.cam;
    c.yaw += (c.tYaw - c.yaw) * k; c.pitch += (c.tPitch - c.pitch) * k; c.dist += (c.tDist - c.dist) * k;
    const cp = Math.cos(c.pitch);
    this.camera.position.set(Math.sin(c.yaw) * cp * c.dist, Math.sin(c.pitch) * c.dist, Math.cos(c.yaw) * cp * c.dist);
    this.camera.lookAt(0, 0, 0);
    if (this.shake > 0.0005) {
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(this.shake * c.dist));
      this.shake *= Math.exp(-dt * 7);
    }
  }

  // ---------- board state ----------
  setShellView(v) { this.shellView = v; }
  // highlight: { place: Set of 'shell:cell' free cells, zones: approachDir or null, selected: 'shell:cell' }
  setHighlight(h) { this.highlight = h; }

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
    for (const shell of [LOW, HIGH]) {
      const shown = this.shellView === 'both' || (this.shellView === 'low' && shell === LOW) || (this.shellView === 'high' && shell === HIGH);
      const lines = this.gridLines[shell];
      lines.visible = shown || !fight;
      lines.material.opacity = fight ? 0.12 : shown ? (this.shellView === 'both' ? 0.32 : 0.55) : 0.06;
      for (const m of this.cellMeshes[shell]) {
        const key = shell + ':' + m.userData.cell;
        let op = 0, col = C.amber;
        if (!fight && shown) {
          // Zones only tint the low shell when both are shown, to keep it readable.
          if (h.zones && (this.shellView !== 'both' || shell === LOW)) {
            const z = dot(BOARD[m.userData.cell].dir, h.zones);
            const k = this.shellView === 'both' ? 0.7 : 1;
            if (z > 0.35) { op = 0.10 * k; col = C.crimson; } else if (z < -0.35) { op = 0.14 * k; col = C.glow; }
          }
          if (h.place && h.place.has(key)) { op = Math.max(op, 0.16 + 0.06 * Math.sin(this.time * 4)); col = shell === LOW ? C.amber : C.tealLight; }
          if (h.selected === key) { op = 0.5; col = C.cream; }
        }
        m.material.opacity = op;
        m.material.color.setHex(col);
        m.visible = op > 0.001;
      }
    }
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
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(s.spec, s.side), transparent: true, opacity: 1, depthTest: false }));
    const sel = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.cream, transparent: true, depthTest: false }));
    const echo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.crimson, transparent: true, opacity: 0.45, depthTest: false }));
    for (const sp of [bg, fill, badge, sel, echo]) { sp.renderOrder = 10; this.scene.add(sp); }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.scene.add(hit);
    hit.userData.key = s.key;
    return { obj, bg, fill, badge, sel, echo, hit, sig, pos: new THREE.Vector3(...s.pos), face: null, tagOp: 1 };
  }

  removeShip(k) {
    const e = this.ships.get(k);
    if (!e) return;
    for (const o of [e.obj, e.bg, e.fill, e.badge, e.sel, e.echo, e.hit]) this.scene.remove(o);
    this.ships.delete(k);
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
      e.pos.lerp(target, s.snap ? 1 : 1 - Math.exp(-dt * 18));
      const show = s.alive && s.visible;
      e.obj.visible = show;
      e.obj.position.copy(e.pos);
      // Orient: up away from the moon, nose toward the target or along the orbit.
      const up = e.pos.clone().normalize();
      let fwd;
      if (s.face) fwd = new THREE.Vector3(...s.face).sub(e.pos);
      else fwd = new THREE.Vector3(0, 1, 0).cross(up);
      fwd.sub(up.clone().multiplyScalar(fwd.dot(up)));
      if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0);
      fwd.normalize();
      if (!e.face) e.face = fwd.clone(); else e.face.lerp(fwd, 1 - Math.exp(-dt * 6)).normalize();
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), e.face.clone().negate(), up);
      e.obj.quaternion.setFromRotationMatrix(m);
      // Cloak: our own cloaked ships go ghostly; the hunter's simply vanish.
      const ghost = s.cloaked && s.side === 0;
      e.obj.traverse(o => {
        if (o.material && o.isMesh) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const mt of ms) {
            mt.transparent = ghost || s.damaged;
            mt.opacity = ghost ? 0.32 : s.damaged ? 0.72 : 1;
          }
        } else if (o.isSprite && o.userData && o.userData.isPlume) {
          o.material.opacity = ghost ? 0.22 : 0.72;
        }
      });
      // Compact HP bar and name badge positioned cleanly ABOVE the ship in screen space.
      const shipSpan = HULLS[s.spec.hull].size * SHIP_SCALE;
      const bw = 0.27 * scaleK, bh = 0.036 * scaleK;
      const badgeW = 0.25 * scaleK, badgeH = 0.074 * scaleK;
      const at = e.pos.clone().addScaledVector(camUp, shipSpan * 0.56 + 0.085 * scaleK);
      const left = camRight.clone().multiplyScalar(-bw / 2);
      e.bg.position.copy(at).add(left); e.bg.scale.set(bw, bh, 1);
      e.fill.position.copy(at).add(left);
      const frac = Math.max(0, s.hp / s.maxHp);
      e.fill.scale.set(Math.max(0.001, bw * frac), bh * 0.72, 1);
      e.fill.material.color.setHex(s.side ? C.crimson : frac < 0.35 ? C.ochre : C.tealLight);
      const badgePos = at.clone().addScaledVector(camUp, 0.068 * scaleK);
      e.badge.position.copy(badgePos);
      e.badge.scale.set(badgeW, badgeH, 1);
      const showBars = show && s.bars !== false;
      e.bg.visible = e.fill.visible = showBars && s.showHp !== false;
      e.badge.visible = showBars;
      e.sel.visible = show && !!s.selected;
      e.sel.position.copy(e.pos); e.sel.scale.setScalar(shipSpan + 0.26);
      e.sel.material.opacity = 0.6 + 0.3 * Math.sin(this.time * 5);
      e.echo.visible = s.alive && !s.visible && !!s.echo;
      if (s.echo) { e.echo.position.set(...s.echo); e.echo.scale.setScalar(0.28 + 0.04 * Math.sin(this.time * 3)); }
      e.hit.position.copy(e.pos); e.hit.visible = show;
      e.hit.scale.setScalar(Math.max(1, HULLS[s.spec.hull].size * 3));

      // Project ship silhouette box and tag box to NDC for overlap fading.
      if (show) {
        const dShip = Math.max(0.5, this.camera.position.distanceTo(e.pos));
        const sp = e.pos.clone().project(this.camera);
        const hH = tanHalf * dShip, hW = hH * aspect;
        shipBoxes.push({ e, x: sp.x, y: sp.y, rx: (shipSpan * 0.56) / hW, ry: (shipSpan * 0.48) / hH });
        if (showBars) {
          const mid = at.clone().addScaledVector(camUp, 0.036 * scaleK);
          const dTag = Math.max(0.5, this.camera.position.distanceTo(mid));
          const tp = mid.project(this.camera);
          const thH = tanHalf * dTag, thW = thH * aspect;
          tagList.push({
            e, selected: !!s.selected, side: s.side, z: tp.z,
            x: tp.x, y: tp.y,
            rx: (Math.max(bw, badgeW) * 0.56) / thW,
            ry: ((bh + badgeH + 0.035 * scaleK) * 0.54) / thH,
          });
        }
      }
    }

    // Fade tags smoothly whenever they overlap another ship or a closer/higher-priority tag.
    tagList.sort((a, b) => (b.selected - a.selected) || (a.z - b.z) || (a.side - b.side));
    const placed = [];
    const hits = (a, b) => Math.abs(a.x - b.x) < (a.rx + b.rx) && Math.abs(a.y - b.y) < (a.ry + b.ry);
    const fadeK = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
    for (const t of tagList) {
      let targetOp = 1;
      if (!t.selected) {
        const coversShip = shipBoxes.some(sb => sb.e !== t.e && hits(t, sb));
        const hitsTag = placed.some(p => hits(t, p));
        if (coversShip) targetOp = 0.14;
        else if (hitsTag) targetOp = 0.24;
      }
      if (targetOp > 0.5) placed.push(t);
      t.e.tagOp = (t.e.tagOp ?? 1) + (targetOp - (t.e.tagOp ?? 1)) * fadeK;
      const op = t.e.tagOp;
      const ro = op > 0.5 ? 10 : 9;
      t.e.badge.material.opacity = op;
      t.e.bg.material.opacity = 0.8 * op;
      t.e.fill.material.opacity = op;
      t.e.badge.renderOrder = t.e.bg.renderOrder = t.e.fill.renderOrder = ro;
    }
  }

  // ---------- colony and defences ----------
  // A glowing settlement on the ice with six sites round it for defences.
  buildColony(dir, sites) {
    const up = new THREE.Vector3(...dir);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const g = new THREE.Group();
    g.position.copy(up.clone().multiplyScalar(MOON_R * 0.995));
    g.quaternion.copy(q);
    g.scale.setScalar(1.25);
    const shell = new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.5, metalness: 0.2 });
    const lit = new THREE.MeshBasicMaterial({ color: 0xffd08a });
    const dark = new THREE.MeshStandardMaterial({ color: C.teal, roughness: 0.7 });
    const domes = [[0, 0, 0.07], [0.09, 0.03, 0.045], [-0.07, 0.06, 0.05], [0.02, -0.1, 0.045], [-0.08, -0.07, 0.035], [0.1, -0.07, 0.03]];
    for (const [x, z, r] of domes) {
      const d = new THREE.Mesh(cached('dome' + r, () => new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), shell);
      d.position.set(x, 0, z); g.add(d);
      const band = new THREE.Mesh(cached('band' + r, () => new THREE.TorusGeometry(r * 0.92, r * 0.12, 4, 18).rotateX(Math.PI / 2)), lit);
      band.position.set(x, r * 0.3, z); g.add(band);
    }
    // Walkways between the domes.
    for (const [x, z] of domes.slice(1)) {
      const len = Math.hypot(x, z);
      const w = new THREE.Mesh(cached('walk' + len.toFixed(3), () => new THREE.BoxGeometry(0.012, 0.012, len)), dark);
      w.position.set(x / 2, 0.006, z / 2); w.rotation.y = Math.atan2(x, z); g.add(w);
    }
    const mast = new THREE.Mesh(cached('cmast', () => new THREE.CylinderGeometry(0.006, 0.01, 0.2, 6)), dark);
    mast.position.set(0, 0.1, 0); g.add(mast);
    const beacon = new THREE.Mesh(ball(0.016), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    beacon.position.set(0, 0.21, 0); g.add(beacon);
    this.scene.add(g);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.dot, color: 0xffb860, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.copy(up.clone().multiplyScalar(MOON_R + 0.03));
    this.scene.add(glow);
    const light = new THREE.PointLight(0xffc070, 0.35, 0.45, 2);
    light.position.copy(up.clone().multiplyScalar(MOON_R + 0.15));
    this.scene.add(light);
    const shieldMat = new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), shieldMat);
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(0.271, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.14, depthWrite: false }));
    dome.add(wire); g.add(dome); dome.visible = false;
    const bars = this.makeBars(0xffc070);
    this.colony = { g, glow, light, beacon, dome, bars, up, state: { hp: 1, maxHp: 1, shield: 0, alive: true } };
    // Sites.
    this.sites = sites.map((d, i) => {
      const u = new THREE.Vector3(...d);
      const marker = new THREE.Mesh(cached('sitering', () => new THREE.RingGeometry(0.03, 0.04, 6)), new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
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
  // colony: { hp, maxHp, shield, alive, bars }  defences: [{ site, type, hp, maxHp, alive }]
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
    g.position.copy(up.clone().multiplyScalar(MOON_R * 0.998));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const body = new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.5, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: C.charcoal, roughness: 0.6 });
    const glowM = (c) => new THREE.MeshBasicMaterial({ color: c });
    const base = new THREE.Mesh(cached('dbase', () => new THREE.CylinderGeometry(0.035, 0.045, 0.02, 6)), dark);
    base.position.y = 0.01; g.add(base);
    if (type === 'flak') {
      const turret = new THREE.Mesh(ball(0.025), body); turret.position.y = 0.035; g.add(turret);
      for (const x of [-0.012, 0.012]) {
        const b = new THREE.Mesh(cached('flakb', () => new THREE.CylinderGeometry(0.005, 0.005, 0.06, 5)), dark);
        b.position.set(x, 0.06, 0.012); b.rotation.x = 0.6; g.add(b);
      }
    } else if (type === 'rail') {
      const tower = new THREE.Mesh(cached('railt', () => new THREE.CylinderGeometry(0.012, 0.02, 0.12, 6)), body); tower.position.y = 0.07; g.add(tower);
      for (const x of [-0.012, 0.012]) {
        const r = new THREE.Mesh(cached('railr', () => new THREE.BoxGeometry(0.006, 0.1, 0.006)), glowM(0x9fe8ff));
        r.position.set(x, 0.16, 0); g.add(r);
      }
    } else if (type === 'shield') {
      const p = new THREE.Mesh(cached('shp', () => new THREE.CylinderGeometry(0.008, 0.016, 0.07, 6)), body); p.position.y = 0.045; g.add(p);
      const orb = new THREE.Mesh(ball(0.02), glowM(0x8fdcff)); orb.position.y = 0.09; g.add(orb);
    } else if (type === 'spire') {
      const n = new THREE.Mesh(cached('spn', () => new THREE.ConeGeometry(0.014, 0.16, 5)), body); n.position.y = 0.09; g.add(n);
      const eye = new THREE.Mesh(ball(0.011), glowM(0xbe89ff)); eye.position.y = 0.13; g.add(eye);
      g.userData.blink = eye;
    }
    this.scene.add(g);
    return g;
  }
  updateColony(phase) {
    if (!this.colony) return;
    const camDir = this.camera.position.clone().normalize();
    const co = this.colony, st = co.state;
    const facing = co.up.dot(camDir) > 0.15;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
    co.glow.scale.setScalar(st.alive ? 0.26 + 0.05 * pulse : 0.12);
    co.glow.material.opacity = 0.45;
    co.glow.material.color.setHex(st.alive ? 0xffb860 : 0x6a3a30);
    co.light.intensity = st.alive ? 0.25 + 0.15 * pulse : 0;
    co.beacon.material.color.setHex(Math.sin(this.time * 6) > 0 ? 0xffe2a8 : 0x6a5030);
    co.dome.visible = st.alive && st.shield > 0;
    co.dome.material.opacity = 0.05 + 0.03 * pulse;
    const at = co.up.clone().multiplyScalar(MOON_R + 0.42);
    this.placeBars(co.bars, at, Math.max(0, st.hp / st.maxHp), facing && st.bars !== false && st.alive, 0.5);
    for (const sitex of this.sites) {
      const d = sitex.state;
      sitex.marker.visible = this.siteMarkers && phase !== 'fight' && !sitex.type;
      sitex.marker.material.opacity = (this.siteSelected === this.sites.indexOf(sitex) ? 1 : 0.45) + 0.15 * pulse;
      sitex.marker.material.color.setHex(this.siteSelected === this.sites.indexOf(sitex) ? C.cream : C.amber);
      if (sitex.obj && sitex.obj.userData.blink) sitex.obj.userData.blink.visible = Math.sin(this.time * 3 + 1) > -0.3;
      const show = facing && !!d && d.alive !== false && phase === 'fight' && d.hp < d.maxHp;
      this.placeBars(sitex.bars, sitex.up.clone().multiplyScalar(MOON_R + 0.2), d ? Math.max(0, d.hp / d.maxHp) : 0, show, 0.22);
    }
  }
  pulseShield(p) { if (this.colony) this.flash(p, 0x6ec4e8, 0.2, 0.24, { opacity: 0.45 }); }

  // ---------- effects ----------
  // Attacks look different at every cost: tracers, laser pulses, missiles,
  // a broadside of shells, and the Titan's charged beam. onImpact fires when
  // the shot lands, so hull bars drop on the hit, not on the trigger.
  // Combat flashes use capped NormalBlending tinted orange/crimson so hits
  // and explosions over pale Enceladus never white out the ships.
  attack(style, from, to, side, hit, onImpact) {
    const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to);
    if (!hit) B.add(new THREE.Vector3(Math.sin(this.time * 37), Math.cos(this.time * 23), Math.sin(this.time * 11)).multiplyScalar(0.22));
    const col = side ? C.crimson : C.ochre;
    const hot = side ? 0xd94444 : 0xe47e32;
    const land = (size, delay) => this.later(delay, () => { if (hit) this.flash(B.toArray(), hot, size, 0.28, { opacity: 0.56 }); onImpact && onImpact(); });
    const dist = A.distanceTo(B);
    if (style === 'corvette' || style === 'flak') {
      for (let i = 0; i < 2; i++) this.projectile(A, B, { colour: hot, size: 0.075, life: 0.14 + dist * 0.04, delay: i * 0.07, trail: 0.15 });
      land(0.12, 0.22 + dist * 0.04);
      this.flash(A.toArray(), col, 0.08, 0.08, { opacity: 0.5 });
    } else if (style === 'destroyer') {
      for (let i = 0; i < 3; i++) this.projectile(A, B, { colour: side ? 0xe04854 : 0x7fd8f0, size: 0.07, life: 0.18 + dist * 0.03, delay: i * 0.06, streak: 0.35 });
      land(0.15, 0.3 + dist * 0.03);
      this.flash(A.toArray(), side ? 0xd4404a : 0x70c8e0, 0.1, 0.1, { opacity: 0.5 });
    } else if (style === 'cruiser') {
      const up = A.clone().add(B).multiplyScalar(0.5).normalize().multiplyScalar(0.6 + dist * 0.2);
      for (let i = 0; i < 2; i++) {
        const side2 = new THREE.Vector3().subVectors(B, A).cross(A).normalize().multiplyScalar(i ? 0.35 : -0.35);
        const ctrl = A.clone().add(B).multiplyScalar(0.5).add(up).add(side2);
        this.projectile(A, B, { colour: hot, size: 0.095, life: 0.55 + dist * 0.05, delay: i * 0.12, ctrl, smoke: true });
      }
      this.later(0.7 + dist * 0.05, () => {
        if (hit) {
          this.flash(B.toArray(), col, 0.26, 0.36, { opacity: 0.58 });
          this.flash(B.toArray(), hot, 0.13, 0.18, { opacity: 0.65 });
        }
        onImpact && onImpact();
      });
    } else if (style === 'battleship') {
      const across = new THREE.Vector3().subVectors(B, A).cross(A).normalize();
      for (let i = 0; i < 4; i++) {
        const o = A.clone().add(across.clone().multiplyScalar((i - 1.5) * 0.07));
        this.flash(o.toArray(), hot, 0.13, 0.15, { opacity: 0.52 });
        this.projectile(o, B.clone().add(across.clone().multiplyScalar((i - 1.5) * 0.05)), { colour: side ? 0xe05248 : 0xe89642, size: 0.12, life: 0.32 + dist * 0.05, delay: i * 0.05, trail: 0.25 });
      }
      this.later(0.45 + dist * 0.05, () => {
        if (hit) {
          this.flash(B.toArray(), col, 0.30, 0.38, { opacity: 0.60 });
          this.flash(B.toArray(), hot, 0.16, 0.20, { opacity: 0.66 });
        }
        onImpact && onImpact();
      });
      this.shake = Math.max(this.shake, 0.012);
    } else if (style === 'titan') {
      // Charge, then fire a thick tinted beam with a shockwave.
      this.flash(A.toArray(), side ? 0xd93838 : 0xe48834, 0.1, 0.5, { opacity: 0.65 });
      this.fx[this.fx.length - 1].kind = 'charge';
      this.later(0.45, () => {
        const dir = new THREE.Vector3().subVectors(B, A), L = dir.length();
        const geo = new THREE.CylinderGeometry(0.032, 0.032, L, 8, 1, true);
        geo.translate(0, L / 2, 0); geo.rotateX(Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color: side ? 0xe84242 : 0xf0a64c, transparent: true, opacity: 0.9, depthWrite: false });
        const beam = new THREE.Mesh(geo, mat);
        beam.position.copy(A); beam.lookAt(B);
        this.scene.add(beam);
        this.fx.push({ obj: beam, t: 0, life: 0.55, kind: 'beamMesh', base: 0.9 });
        const glow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, depthWrite: false }));
        glow.position.copy(A); glow.lookAt(B); glow.scale.set(2.6, 2.6, 1);
        this.scene.add(glow);
        this.fx.push({ obj: glow, t: 0, life: 0.55, kind: 'beamMesh', base: 0.32 });
        if (hit) {
          this.flash(B.toArray(), col, 0.44, 0.5, { opacity: 0.62 });
          this.flash(B.toArray(), hot, 0.22, 0.26, { opacity: 0.70 });
          this.ring(B, side, 0.48);
        }
        this.shake = 0.05;
        onImpact && onImpact();
      });
    } else if (style === 'rail') {
      const g = new THREE.BufferGeometry().setFromPoints([A, B]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x9fe4f8, transparent: true, depthWrite: false }));
      this.scene.add(l); this.fx.push({ obj: l, t: 0, life: 0.3, kind: 'beam' });
      this.flash(A.toArray(), 0x7ad4ec, 0.14, 0.18, { opacity: 0.52 });
      land(0.18, 0.02);
    } else {
      land(0.1, 0.1);
    }
  }
  later(delay, fn) { this.fx.push({ t: 0, life: delay, kind: 'timer', fn }); }
  projectile(A, B, o) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.dot, color: o.colour, transparent: true, opacity: 0.9, depthWrite: false }));
    sp.scale.setScalar(o.size); sp.visible = false; sp.renderOrder = 6;
    this.scene.add(sp);
    let streak = null;
    if (o.streak || o.trail) {
      streak = new THREE.Line(new THREE.BufferGeometry().setFromPoints([A, A]), new THREE.LineBasicMaterial({ color: o.colour, transparent: true, opacity: 0.85, depthWrite: false }));
      streak.visible = false; this.scene.add(streak);
    }
    this.fx.push({ obj: sp, t: -(o.delay || 0), life: o.life, kind: 'proj', A: A.clone(), B: B.clone(), ctrl: o.ctrl || null, streak, len: o.streak || o.trail || 0, smoke: o.smoke });
  }
  pathAt(f, k) {
    if (!f.ctrl) return f.A.clone().lerp(f.B, k);
    const a = f.A.clone().lerp(f.ctrl, k), b = f.ctrl.clone().lerp(f.B, k);
    return a.lerp(b, k);
  }
  ring(p, side, maxScale = 0.45) {
    const r = new THREE.Mesh(cached('shock', () => new THREE.RingGeometry(0.82, 1, 32)), new THREE.MeshBasicMaterial({ color: side ? 0xd43e44 : 0xe0742c, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false }));
    r.position.copy(p); r.lookAt(this.camera.position); r.scale.setScalar(0.05);
    this.scene.add(r);
    this.fx.push({ obj: r, t: 0, life: 0.52, kind: 'shock', maxScale, base: 0.58 });
  }
  flash(p, colour, size, life, { opacity = 0.58, additive = false } = {}) {
    // Cap simultaneous combat flashes so stacked salvos over pale Enceladus never wash out ships.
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
  explode(p, side, size) {
    const outer = side ? 0xc42e36 : 0xd45e22;
    const core = side ? 0xe64c44 : 0xec8e38;
    const r = Math.min(0.56, size * 1.38);
    this.flash(p, outer, r, 0.58, { opacity: 0.62 });
    this.flash(p, core, r * 0.5, 0.24, { opacity: 0.72 });
    this.ring(new THREE.Vector3(...p), side, Math.min(0.46, size * 1.05));
    const n = 24, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set(p, i * 3);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(0.4 + Math.random() * 0.8);
      vel.push(v);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: side ? 0xd45252 : 0xd87434, size: 3, sizeAttenuation: false, transparent: true }));
    this.scene.add(pts);
    this.fx.push({ obj: pts, t: 0, life: 1.05, kind: 'debris', vel });
  }
  gateFlash(p) {
    this.flash(p, C.glow, 0.2, 0.85, { opacity: 0.62, additive: true });
    this.fx[this.fx.length - 1].kind = 'gate';
  }
  updateFx(dt) {
    // Effects can spawn effects (timers, smoke), so collect those separately.
    const cur = this.fx;
    this.fx = [];
    const kept = cur.filter(f => {
      f.t += dt;
      const k = f.t / f.life;
      if (f.kind === 'timer') { if (k >= 1) { f.fn(); return false; } return true; }
      if (k >= 1) {
        this.scene.remove(f.obj);
        if (!f.obj.isSprite && f.kind !== 'shock') f.obj.geometry?.dispose?.();
        f.obj.material?.dispose?.();
        if (f.streak) { this.scene.remove(f.streak); f.streak.geometry.dispose(); f.streak.material.dispose(); }
        return false;
      }
      if (f.kind === 'proj') {
        if (f.t < 0) return true;
        const p = this.pathAt(f, k);
        f.obj.visible = true; f.obj.position.copy(p);
        if (f.streak) {
          const back = this.pathAt(f, Math.max(0, k - f.len / Math.max(0.3, f.A.distanceTo(f.B))));
          f.streak.visible = true; f.streak.geometry.setFromPoints([back, p]);
        }
        if (f.smoke && Math.random() < 0.45) { this.flash(p.toArray(), 0x5c534c, 0.04, 0.42, { opacity: 0.28 }); this.fx[this.fx.length - 1].kind = 'smoke'; }
        return true;
      }
      if (f.kind === 'beam') f.obj.material.opacity = 1 - k;
      else if (f.kind === 'beamMesh') { f.obj.material.opacity = (f.base ?? 0.9) * (1 - k); f.obj.scale.x = f.obj.scale.y = (f.base < 0.5 ? 2.6 : 1) * (1 - k * 0.55); }
      else if (f.kind === 'charge') { f.obj.material.opacity = (f.base ?? 0.65) * (0.6 + 0.4 * k); f.obj.scale.setScalar(0.08 + k * 0.34); }
      else if (f.kind === 'shock') { f.obj.material.opacity = (f.base ?? 0.58) * (1 - k); f.obj.scale.setScalar(0.05 + k * (f.maxScale ?? 0.45)); }
      else if (f.kind === 'smoke') { f.obj.material.opacity = 0.26 * (1 - k); f.obj.scale.setScalar(0.04 + k * 0.07); }
      else if (f.kind === 'flash') { f.obj.material.opacity = (f.base ?? 0.58) * (1 - k); f.obj.scale.setScalar(f.size * (0.85 + 0.45 * k)); }
      else if (f.kind === 'gate') { f.obj.material.opacity = (f.base ?? 0.62) * (1 - k); f.obj.scale.setScalar(0.2 + k * 0.8); }
      else if (f.kind === 'debris') {
        const a = f.obj.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + f.vel[i].x * dt * 0.3, a.getY(i) + f.vel[i].y * dt * 0.3, a.getZ(i) + f.vel[i].z * dt * 0.3);
        a.needsUpdate = true; f.obj.material.opacity = 1 - k;
      }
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
    // Cells: nearest hit on a shown shell, but not one hidden behind the moon.
    const moonHit = this.raycaster.intersectObject(this.moon)[0];
    const meshes = shells.flatMap(s => this.cellMeshes[s]);
    meshes.forEach(m => { m.visible = true; });
    const hits = this.raycaster.intersectObjects(meshes);
    const h = hits.find(x => !moonHit || x.distance < moonHit.distance);
    if (h) return { shell: h.object.userData.shell, cell: h.object.userData.cell };
    return null;
  }

  frame(dt, phase) {
    this.time += dt;
    this.updateCamera(dt);
    this.updateBoard(phase);
    this.updateShips(dt);
    this.updateColony(phase);
    this.updateFx(dt);
    this.moon.rotation.y = 0;
    this.renderer.render(this.scene, this.camera);
  }
}
