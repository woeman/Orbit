// three.js view of the sphere board: Enceladus, Saturn, two hex shells, ships
// with their refits on the hull, and fight effects. Reads game and battle
// state; never changes it.
import * as THREE from 'three';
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
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 40;
  const g = cv.getContext('2d');
  const label = HULLS[ship.hull].name[0] + (ship.hull === 'cruiser' ? 'r' : '');
  g.fillStyle = side ? 'rgba(60,20,24,0.85)' : 'rgba(22,18,27,0.85)';
  g.beginPath(); g.roundRect(4, 4, 120, 32, 8); g.fill();
  g.strokeStyle = side ? '#d45252' : '#63b4ae'; g.lineWidth = 2; g.stroke();
  g.font = '700 22px system-ui, sans-serif'; g.fillStyle = '#eadec6'; g.textBaseline = 'middle';
  g.fillText(label, 12, 21);
  ship.roles.forEach((r, i) => {
    g.fillStyle = ROLES[r].colour;
    g.beginPath(); g.arc(58 + i * 26, 20, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#16121b'; g.font = '700 12px system-ui, sans-serif';
    g.fillText(ROLES[r].name[0], 54 + i * 26, 21);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- ship models ----------
export const SHIP_SCALE = 1.7;
const geoCache = new Map();
function cached(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

function mats(side) {
  if (side === 0) return {
    body: new THREE.MeshStandardMaterial({ color: C.teal, roughness: 0.75, metalness: 0.25 }),
    trim: new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.8, metalness: 0.1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3640, roughness: 0.7, metalness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ color: C.ochre }),
    veil: new THREE.MeshStandardMaterial({ color: 0x3b2f52, roughness: 0.4, metalness: 0.2, emissive: C.violet, emissiveIntensity: 0.35 }),
  };
  return {
    body: new THREE.MeshStandardMaterial({ color: 0x5b4a54, roughness: 0.5, metalness: 0.4 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x8a3a40, roughness: 0.6, metalness: 0.2, emissive: 0x6a1a20, emissiveIntensity: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x18141c, roughness: 0.5, metalness: 0.5 }),
    glow: new THREE.MeshBasicMaterial({ color: C.crimson }),
    veil: new THREE.MeshStandardMaterial({ color: 0x251a2c, roughness: 0.4, metalness: 0.2, emissive: C.magenta, emissiveIntensity: 0.4 }),
  };
}

// Ships point along +Z, with +Y away from the moon.
function capsule(r, l) { return cached('cap' + r + l, () => new THREE.CapsuleGeometry(r, l, 4, 10).rotateX(Math.PI / 2)); }
function cyl(r1, r2, l, seg = 10) { return cached('cyl' + r1 + r2 + l + seg, () => new THREE.CylinderGeometry(r1, r2, l, seg).rotateX(Math.PI / 2)); }
function ball(r) { return cached('ball' + r, () => new THREE.SphereGeometry(r, 10, 8)); }
function torus(r, t) { return cached('tor' + r + t, () => new THREE.TorusGeometry(r, t, 6, 18)); }

function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }

function buildHull(hull, m) {
  const g = new THREE.Group();
  const add = o => (g.add(o), o);
  if (hull === 'corvette') {
    add(mesh(capsule(0.16, 0.6), m.body));
    add(mesh(cyl(0.17, 0.17, 0.12), m.trim, 0, 0, 0.1));
    for (const s of [-1, 1]) { const f = add(mesh(cyl(0.02, 0.06, 0.4, 6), m.trim, s * 0.2, 0, -0.2)); f.rotation.z = s * 0.4; }
    add(mesh(cyl(0.1, 0.13, 0.12), m.dark, 0, 0, -0.48));
  } else if (hull === 'destroyer') {
    add(mesh(capsule(0.17, 0.9), m.body));
    add(mesh(cyl(0.18, 0.18, 0.14), m.trim, 0, 0, 0.25));
    add(mesh(cyl(0.18, 0.18, 0.08), m.trim, 0, 0, -0.15));
    for (const s of [-1, 1]) add(mesh(capsule(0.07, 0.45), m.body, s * 0.25, -0.02, -0.15));
    add(mesh(cyl(0.11, 0.15, 0.14), m.dark, 0, 0, -0.66));
  } else if (hull === 'cruiser') {
    add(mesh(capsule(0.2, 1.0), m.body));
    const ring = add(mesh(torus(0.32, 0.04), m.trim, 0, 0, -0.05));
    for (const s of [-1, 1]) add(mesh(cyl(0.03, 0.03, 0.5, 6), m.dark, s * 0.24, 0, -0.05));
    add(mesh(cyl(0.22, 0.22, 0.16), m.trim, 0, 0, 0.35));
    add(mesh(cyl(0.13, 0.18, 0.16), m.dark, 0, 0, -0.76));
    ring.rotation.x = 0;
  } else if (hull === 'battleship') {
    add(mesh(capsule(0.24, 1.2), m.body));
    for (const s of [-1, 1]) {
      add(mesh(capsule(0.13, 0.9), m.body, s * 0.36, -0.05, -0.1));
      add(mesh(cyl(0.035, 0.035, 0.36, 6), m.dark, s * 0.18, -0.03, -0.1)).rotation.y = Math.PI / 2;
      add(mesh(cyl(0.09, 0.12, 0.12), m.dark, s * 0.36, -0.05, -0.66));
    }
    add(mesh(cyl(0.25, 0.25, 0.18), m.trim, 0, 0, 0.4));
    add(mesh(cyl(0.25, 0.25, 0.1), m.trim, 0, 0, -0.2));
    add(mesh(cyl(0.15, 0.2, 0.16), m.dark, 0, 0, -0.9));
  } else {
    add(mesh(capsule(0.32, 1.5), m.body));
    add(mesh(torus(0.5, 0.06), m.trim, 0, 0, 0.1));
    add(mesh(torus(0.5, 0.06), m.trim, 0, 0, -0.5));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      add(mesh(capsule(0.1, 0.8), m.body, Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.2));
    }
    add(mesh(cyl(0.33, 0.33, 0.2), m.trim, 0, 0, 0.6));
    add(mesh(cyl(0.2, 0.27, 0.2), m.dark, 0, 0, -1.15));
  }
  return g;
}

// Where refit parts sit, per hull (in model units before scaling).
const LEN = { corvette: 0.9, destroyer: 1.25, cruiser: 1.4, battleship: 1.7, titan: 2.2 };
const RAD = { corvette: 0.17, destroyer: 0.18, cruiser: 0.22, battleship: 0.26, titan: 0.34 };

function buildRefit(kind, hull, m) {
  const L = LEN[hull], R = RAD[hull];
  const g = new THREE.Group();
  if (kind === 'coil') {
    // Twin-barrel turret on the dorsal spine.
    g.add(mesh(cyl(0.07, 0.08, 0.06), m.dark, 0, R + 0.03, L * 0.12)).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) g.add(mesh(cyl(0.015, 0.015, 0.3, 6), m.trim, s * 0.035, R + 0.06, L * 0.12 + 0.15));
  } else if (kind === 'spine') {
    // A long spinal gun past the bow.
    g.add(mesh(cyl(0.03, 0.04, L * 0.9, 8), m.dark, 0, R * 0.55, L * 0.45));
    g.add(mesh(cyl(0.05, 0.05, 0.06), m.trim, 0, R * 0.55, L * 0.88));
  } else if (kind === 'flak') {
    // A lattice ring of small barrels round the waist.
    const ring = mesh(torus(R + 0.05, 0.015), m.trim, 0, 0, L * 0.05);
    g.add(ring);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const b = mesh(cyl(0.012, 0.012, 0.12, 5), m.dark, Math.cos(a) * (R + 0.05), Math.sin(a) * (R + 0.05), L * 0.05 + 0.06);
      g.add(b);
    }
  } else if (kind === 'veil') {
    // Folded dark vanes along both flanks.
    for (const s of [-1, 1]) {
      const vane = new THREE.Mesh(cached('vaneplane' + hull, () => {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(L * 0.55, 0.02); sh.lineTo(L * 0.35, R * 1.1); sh.lineTo(0, R * 0.7); sh.closePath();
        return new THREE.ShapeGeometry(sh);
      }), m.veil);
      vane.material.side = THREE.DoubleSide;
      vane.rotation.set(0, -Math.PI / 2, s * 0.9);
      vane.position.set(s * R * 0.9, 0, -L * 0.25);
      g.add(vane);
    }
  } else if (kind === 'mast') {
    // A sensor dish on a short mast.
    g.add(mesh(cyl(0.012, 0.012, 0.22, 5), m.dark, 0, R + 0.11, -L * 0.15)).rotation.x = 0;
    const pole = g.children[g.children.length - 1]; pole.rotation.x = Math.PI / 2;
    const dish = mesh(cached('dish', () => new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6)), m.trim, 0, R + 0.24, -L * 0.15);
    dish.rotation.x = -0.6;
    dish.material = m.trim;
    g.add(dish);
  } else if (kind === 'plate') {
    // Cream armour sleeves.
    g.add(mesh(cyl(R * 1.18, R * 1.18, L * 0.22, 12), m.trim, 0, 0, L * 0.12));
    g.add(mesh(cyl(R * 1.12, R * 1.12, L * 0.14, 12), m.trim, 0, 0, -L * 0.18));
  } else if (kind === 'drive') {
    // Extra engine bells with an ochre bloom.
    for (const s of [-1, 1]) {
      g.add(mesh(cyl(0.05, 0.09, 0.16, 8), m.dark, s * (R + 0.04), -0.02, -L * 0.42));
      g.add(mesh(ball(0.05), m.glow, s * (R + 0.04), -0.02, -L * 0.52));
    }
  }
  return g;
}

export function buildShip(spec, side) {
  const m = mats(side);
  const root = new THREE.Group();
  const model = new THREE.Group();
  model.add(buildHull(spec.hull, m));
  // Engine glow.
  model.add(mesh(ball(RAD[spec.hull] * 0.45), m.glow, 0, 0, -LEN[spec.hull] * 0.58));
  for (const r of spec.refits || []) model.add(buildRefit(r, spec.hull, m));
  const s = HULLS[spec.hull].size * SHIP_SCALE / LEN[spec.hull];
  model.scale.setScalar(s);
  root.add(model);
  root.userData = { model, mats: m, side };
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
    this.shellView = 'both';
    this.highlight = { cells: null, zone: null };
    this.buildWorld();
    this.buildBoard();
    this.raycaster = new THREE.Raycaster();
    this.time = 0;
  }

  buildWorld() {
    const sc = this.scene;
    sc.add(new THREE.HemisphereLight(0xbfd0d8, 0x2a1f26, 0.7));
    const sun = new THREE.DirectionalLight(0xfff1df, 2.6);
    sun.position.set(-6, 3, 5);
    sc.add(sun);
    const rim = new THREE.DirectionalLight(0xcf9a6a, 0.35); rim.position.set(8, -1, 0); sc.add(rim); // Saturn shine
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
      const sig = s.spec.hull + '|' + (s.spec.refits || []).join(',') + '|' + s.side;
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
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: s.side ? C.crimson : C.tealLight, depthTest: false }));
    bg.center.set(0, 0.5); fill.center.set(0, 0.5);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(s.spec, s.side), transparent: true, depthTest: false }));
    const sel = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.cream, transparent: true, depthTest: false }));
    const echo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, color: C.crimson, transparent: true, opacity: 0.45, depthTest: false }));
    for (const sp of [bg, fill, badge, sel, echo]) { sp.renderOrder = 10; this.scene.add(sp); }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.scene.add(hit);
    hit.userData.key = s.key;
    return { obj, bg, fill, badge, sel, echo, hit, sig, pos: new THREE.Vector3(...s.pos), face: null };
  }

  removeShip(k) {
    const e = this.ships.get(k);
    if (!e) return;
    for (const o of [e.obj, e.bg, e.fill, e.badge, e.sel, e.echo, e.hit]) this.scene.remove(o);
    this.ships.delete(k);
  }

  updateShips(dt) {
    const camUp = new THREE.Vector3().copy(this.camera.up).applyQuaternion(this.camera.quaternion);
    const scaleK = this.cam.dist / 7.2;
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
        if (o.material && o.material !== undefined && o.isMesh) {
          o.material.transparent = ghost || s.damaged;
          o.material.opacity = ghost ? 0.32 : s.damaged ? 0.7 : 1;
        }
      });
      // HP bar and badge just above the ship, in screen-facing sprites.
      const lift = up.clone().multiplyScalar(HULLS[s.spec.hull].size * SHIP_SCALE * 0.45 + 0.1);
      const bw = 0.42 * scaleK, bh = 0.055 * scaleK;
      const at = e.pos.clone().add(lift).add(camUp.clone().multiplyScalar(0.05 * scaleK));
      const left = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(-bw / 2);
      e.bg.position.copy(at).add(left); e.bg.scale.set(bw, bh, 1);
      e.fill.position.copy(at).add(left);
      const frac = Math.max(0, s.hp / s.maxHp);
      e.fill.scale.set(Math.max(0.001, bw * frac), bh * 0.7, 1);
      e.fill.material.color.setHex(s.side ? C.crimson : frac < 0.35 ? C.ochre : C.tealLight);
      e.badge.position.copy(at).add(camUp.clone().multiplyScalar(0.11 * scaleK));
      e.badge.scale.set(0.42 * scaleK, 0.13 * scaleK, 1);
      const showBars = show && s.bars !== false;
      e.bg.visible = e.fill.visible = showBars && s.showHp !== false;
      e.badge.visible = showBars;
      e.sel.visible = show && !!s.selected;
      e.sel.position.copy(e.pos); e.sel.scale.setScalar(HULLS[s.spec.hull].size * SHIP_SCALE + 0.3);
      e.sel.material.opacity = 0.6 + 0.3 * Math.sin(this.time * 5);
      e.echo.visible = s.alive && !s.visible && !!s.echo;
      if (s.echo) { e.echo.position.set(...s.echo); e.echo.scale.setScalar(0.28 + 0.04 * Math.sin(this.time * 3)); }
      e.hit.position.copy(e.pos); e.hit.visible = show;
      e.hit.scale.setScalar(Math.max(1, HULLS[s.spec.hull].size * 3));
    }
  }

  // ---------- effects ----------
  beam(from, to, side, hit, heavy) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    if (!hit) b.add(new THREE.Vector3(Math.sin(this.time * 37), Math.cos(this.time * 23), Math.sin(this.time * 11)).multiplyScalar(0.18));
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const m = new THREE.LineBasicMaterial({ color: side ? C.crimson : heavy ? C.cream : C.amber, transparent: true, opacity: 1, depthWrite: false });
    const l = new THREE.Line(g, m);
    l.renderOrder = 5;
    this.scene.add(l);
    this.fx.push({ obj: l, t: 0, life: heavy ? 0.35 : 0.22, kind: 'beam' });
    if (hit) this.flash(b.toArray(), side ? 0xff8a7a : 0xffd79a, heavy ? 0.28 : 0.16, 0.25);
    this.flash(a.toArray(), side ? 0xd45252 : 0xe5aa56, 0.12, 0.12);
  }
  flash(p, colour, size, life) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.dot, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.set(...p); s.scale.setScalar(size); s.renderOrder = 6;
    this.scene.add(s);
    this.fx.push({ obj: s, t: 0, life, kind: 'flash', size });
    return s;
  }
  explode(p, side, size) {
    this.flash(p, side ? 0xff6a50 : 0xffc070, size * 2.2, 0.7);
    this.flash(p, 0xffffff, size, 0.25);
    const n = 24, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set(p, i * 3);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(0.4 + Math.random() * 0.8);
      vel.push(v);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: side ? 0xd45252 : 0xcf743a, size: 3, sizeAttenuation: false, transparent: true }));
    this.scene.add(pts);
    this.fx.push({ obj: pts, t: 0, life: 1.1, kind: 'debris', vel });
  }
  gateFlash(p) {
    this.flash(p, C.glow, 0.2, 0.9);
    this.fx[this.fx.length - 1].kind = 'gate';
  }
  updateFx(dt) {
    this.fx = this.fx.filter(f => {
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { this.scene.remove(f.obj); f.obj.geometry?.dispose?.(); f.obj.material?.dispose?.(); return false; }
      if (f.kind === 'beam') f.obj.material.opacity = 1 - k;
      else if (f.kind === 'flash') { f.obj.material.opacity = 1 - k; f.obj.scale.setScalar(f.size * (1 + k)); }
      else if (f.kind === 'gate') { f.obj.material.opacity = 1 - k; f.obj.scale.setScalar(0.2 + k * 0.9); }
      else if (f.kind === 'debris') {
        const a = f.obj.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + f.vel[i].x * dt * 0.3, a.getY(i) + f.vel[i].y * dt * 0.3, a.getZ(i) + f.vel[i].z * dt * 0.3);
        a.needsUpdate = true; f.obj.material.opacity = 1 - k;
      }
      return true;
    });
  }

  // ---------- picking ----------
  pick(clientX, clientY, { shells = [LOW, HIGH], ships = true } = {}) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    if (ships) {
      const hits = this.raycaster.intersectObjects([...this.ships.values()].filter(e => e.hit.visible).map(e => e.hit));
      if (hits.length) return { ship: hits[0].object.userData.key };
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
    this.updateFx(dt);
    this.moon.rotation.y = 0;
    this.renderer.render(this.scene, this.camera);
  }
}
