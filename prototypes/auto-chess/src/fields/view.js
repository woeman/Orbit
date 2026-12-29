// How a hazard looks: vents and their plumes, the storm and its track, the
// debris ring, the dying station, and the cells each one marks. Every piece is
// made once, before the first fight, and hidden until its round comes, so a
// phone never stops to prepare one. At most four draw calls show at a time.
// Reads what it is told by ui.js; never touches the battle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD, SHELL_R, LOW, HIGH } from '../geo.js';
import { N, spotAt } from './fields.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const Z = V(0, 0, 1), Y = V(0, 1, 0);
const MARK = { geysers: [0.52, 0.86, 0.96], storm: [0.72, 0.86, 0.92], debris: [0.90, 0.66, 0.36], station: [0.72, 0.46, 0.92] }; // the station keeps clear of the red of a ranged cell;
const VENTS_MAX = 8, ROWS = 12, JET = (ROWS + 1) * 3; // a jet is a tall strip: one stretched square shears its picture
export const STATION_R = 1.72; // between the two orbits, so it never stands in a ship's cell
const GROUND = 'ground', BETWEEN = 'between'; // one outline between the orbits stands for both, and stays readable

export class FieldView {
  constructor(view, sunDir) {
    this.view = view; this.sun = sunDir; this.t = 0; this.id = null; this.key = null;
    this.parts = {};
    this.buildMarks(); this.buildTrack(); this.buildPlumes(); this.buildStorm(); this.buildDebris(); this.buildStation();
    for (const o of this.all()) { o.visible = false; o.frustumCulled = false; view.scene.add(o); }
  }
  all() { return Object.values(this.parts).flat(); }

  // ---------- the cells a hazard touches ----------
  buildMarks() {
    const m = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 }, uCol: { value: V(1, 1, 1) }, uA: { value: 1 }, uHot: { value: 0 } },
      vertexShader: 'attribute float aEdge; varying float vE; varying vec3 vP; void main() { vE = aEdge; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying float vE; varying vec3 vP; uniform float uT, uA, uHot; uniform vec3 uCol;
        void main() {
          float rim = smoothstep(0.86, 0.93, vE), hatch = smoothstep(0.42, 0.5, abs(fract((vP.x + vP.y + vP.z) * 7.0) - 0.5));
          float pulse = 0.5 + 0.5 * sin(uT * mix(2.2, 14.0, uHot));
          float a = (rim * 0.62 + hatch * 0.16 * smoothstep(0.2, 0.8, vE) + 0.05) * (0.75 + 0.25 * pulse) * uA * (1.0 + uHot);
          gl_FragColor = vec4(uCol * a, a * 0.55);
        }` });
    this.marks = new THREE.Mesh(this.cellGeometry([[LOW, 0]]), m); this.marks.renderOrder = 4;
    this.parts.marks = [this.marks];
  }
  cellGeometry(cells) {
    const pos = [], edge = [];
    for (const [shell, id] of cells) {
      const c = BOARD[id], R = shell === GROUND ? 1.012 : shell === BETWEEN ? STATION_R : SHELL_R[shell] * 0.995, size = shell === GROUND ? 0.34 : 0.86, mid = V(...c.dir).multiplyScalar(R);
      const at = c.corners.map(k => V(...k).multiplyScalar(R).lerp(mid, 1 - size));
      at.forEach((p, i) => { for (const [q, e] of [[mid, 0], [p, 1], [at[(i + 1) % at.length], 1]]) { pos.push(q.x, q.y, q.z); edge.push(e); } });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    return g;
  }

  // ---------- the storm's road, with a notch every five seconds ----------
  buildTrack() {
    const m = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 }, uAt: { value: 0 }, uA: { value: 1 } },
      vertexShader: 'attribute vec2 aS; varying vec2 vS; void main() { vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vS; uniform float uT, uAt, uA;
        void main() {
          float w = abs(vS.y), line = smoothstep(0.30, 0.16, w) * step(0.35, fract(vS.x * 1.0 - uT * 0.7));
          float near5 = abs(fract(vS.x / 5.0 + 0.5) - 0.5) * 5.0, notch = smoothstep(0.16, 0.08, near5);
          float a = max(line * 0.55, notch * 0.95) * uA * smoothstep(0.0, 1.0, vS.x) * (vS.x < uAt ? 0.35 : 1.0);
          gl_FragColor = vec4(vec3(0.80, 0.92, 0.96) * a, a * 0.5);
        }` });
    this.track = new THREE.Mesh(this.trackGeometry({ id: 'storm', from: [1, 0, 0], to: [0, 0, 1] }), m); this.track.renderOrder = 5;
    this.parts.track = [this.track];
  }
  trackGeometry(f) {
    const pos = [], s = [], ix = [], n = 120, R = SHELL_R[LOW] * 1.02, side = V(...f.from).cross(V(...f.to)).normalize().multiplyScalar(0.075);
    for (let i = 0; i <= n; i++) {
      const sec = i / n * 30, c = V(...spotAt(f, sec)).multiplyScalar(R);
      for (const y of [-1, 1]) { pos.push(c.x + side.x * y, c.y + side.y * y, c.z + side.z * y); s.push(sec, y); }
      if (i < n) ix.push(...[0, 1, 2, 1, 3, 2].map(k => k + i * 2));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2)); g.setIndex(ix);
    return g;
  }

  // ---------- vents ----------
  buildPlumes() {
    const pos = [], at = new Float32Array(VENTS_MAX * 2 * JET * 3), sz = [], ix = [];
    for (let i = 0; i < VENTS_MAX * 2; i++) {
      for (let y = 0; y <= ROWS; y++) for (const x of [-1, 0, 1]) { pos.push(x, y / ROWS, 0); sz.push(i % 2 ? 0.62 : 1, i * 3.1); }
      for (let y = 0; y < ROWS; y++) for (const x of [0, 1]) ix.push(...[0, 1, 3, 1, 4, 3].map(k => k + i * JET + y * 3 + x));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.BufferAttribute(at, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sz, 2)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 }, uH: { value: 0.3 }, uP: { value: 0.4 }, uSun: { value: this.sun } },
      vertexShader: `attribute vec3 aAt; attribute vec2 aS; uniform float uH; uniform vec3 uSun; varying vec2 vUv; varying float vSeed, vLit;
        void main() {
          float y = position.y; vec3 p = aAt * (1.0 + uH * aS.x * y), side = normalize(cross(aAt, cameraPosition - p));
          p += side * position.x * mix(0.05, 0.07 + uH * 0.34 * aS.x, pow(y, 0.6));
          vUv = position.xy; vSeed = aS.y; vLit = smoothstep(-0.25, 0.35, dot(normalize(aAt), uSun));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying vec2 vUv; varying float vSeed, vLit; uniform float uT, uP; ${NOISE}
        void main() {
          float y = vUv.y, t = uT * 1.5;
          // The jet bends and frays more the higher it goes, so it never has a straight edge.
          float x = vUv.x + (vnoise(vec2(vSeed, y * 3.0 - t)) - 0.5) * 0.9 * y;
          float n = vnoise(vec2(x * 2.2 + vSeed, y * 3.2 - t)) * 0.55 + vnoise(vec2(x * 6.0 - vSeed, y * 7.0 - t * 1.7)) * 0.45;
          float core = exp(-x * x * mix(7.0, 4.0, y)), puff = smoothstep(0.30 + 0.25 * y, 0.85, n + 0.35 * core);
          float a = core * mix(1.0, puff, smoothstep(0.02, 0.25, y)) * pow(1.0 - y, 1.1) * smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.6, abs(vUv.x)) * uP * mix(0.45, 0.95, smoothstep(0.0, 0.3, y));
          vec3 c = mix(vec3(0.42, 0.66, 0.78), vec3(0.97, 0.95, 0.90), 0.25 + 0.6 * vLit) + vec3(0.25, 0.5, 0.55) * exp(-y * 9.0);
          gl_FragColor = vec4(c * a, a * 0.55);
        }` });
    this.plumes = new THREE.Mesh(g, m); this.plumes.renderOrder = 6;
    this.parts.geysers = [this.plumes];
  }

  // ---------- the storm: two sheets of cloud and the ice between them ----------
  buildStorm() {
    const pos = [], k = [], ix = [], rings = 9, seg = 44, top = N.storm.reach * 1.12;
    [1.30, 2.14].forEach((R, layer) => {
      const base = pos.length / 3;
      for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
        const a = top * i / rings, th = j / seg * Math.PI * 2;
        pos.push(Math.sin(a) * Math.cos(th) * R, Math.sin(a) * Math.sin(th) * R, Math.cos(a) * R); k.push(a / N.storm.reach, th, layer);
        if (i < rings && j < seg) { const q = base + i * (seg + 1) + j; ix.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix);
    const uni = this.stormU = { uT: { value: 0 }, uA: { value: 1 }, uSun: { value: this.sun }, uPx: { value: 800 } };
    this.cloud = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: uni,
      vertexShader: 'attribute vec3 aK; uniform vec3 uSun; varying vec3 vK; varying vec2 vP; varying float vLit; void main() { vK = aK; vP = position.xy; vLit = dot(normalize((modelMatrix * vec4(position, 0.0)).xyz), uSun); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK; varying vec2 vP; varying float vLit; uniform float uT, uA; ${NOISE}
        void main() {
          float r = vK.x, turn = uT * (0.5 + 0.2 * vK.z) + 2.6 * (1.0 - r); // the middle winds tighter
          float c = cos(turn), s = sin(turn); vec2 q = mat2(c, -s, s, c) * vP * (2.6 + vK.z);
          float n = vnoise(q * 1.6 + vK.z * 9.0) * 0.6 + vnoise(q * 4.3 - uT * 0.4) * 0.4;
          float arms = 0.5 + 0.5 * sin(vK.y * 3.0 + r * 7.0 + uT * 1.4);
          float a = smoothstep(1.1, 0.72, r + (n - 0.5) * 0.35) * (0.18 + 0.82 * smoothstep(0.3, 0.75, n * 0.75 + arms * 0.25)) * smoothstep(0.03, 0.2, r);
          a *= mix(0.66, 0.46, vK.z) * uA;
          vec3 col = mix(vec3(0.24, 0.36, 0.45), vec3(0.90, 0.93, 0.92), smoothstep(-0.3, 0.6, vLit) * (0.55 + 0.45 * n));
          gl_FragColor = vec4(col * a, a);
        }` }));
    this.cloud.renderOrder = 5;
    const r = rand(4711), p = [], n = 420;
    for (let i = 0; i < n; i++) { p.push(N.storm.reach * Math.sqrt(r()), r() * Math.PI * 2, 1.3 + r() * 0.85); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.hail = new THREE.Points(pg, new THREE.ShaderMaterial({ ...PREMUL, uniforms: uni,
      vertexShader: `uniform float uT, uPx; varying float vA; void main() {
        float th = position.y + uT * (1.3 + 1.2 * fract(position.y * 7.7)), a = position.x, R = position.z + 0.06 * sin(uT * 2.0 + position.y * 20.0);
        vec4 mv = modelViewMatrix * vec4(sin(a) * cos(th) * R, sin(a) * sin(th) * R, cos(a) * R, 1.0);
        vA = 0.5 + 0.5 * fract(position.y * 3.3); gl_PointSize = clamp(0.017 * uPx / max(0.1, -mv.z), 1.0, 7.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; uniform float uA; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); float a = smoothstep(1.0, 0.2, r) * vA * uA; gl_FragColor = vec4(vec3(0.93, 0.97, 0.98) * a, a * 0.4); }' }));
    this.hail.renderOrder = 6;
    this.parts.storm = [this.cloud, this.hail];
  }

  // ---------- what is left of somebody else's fleet ----------
  buildDebris() {
    const plate = new THREE.BufferGeometry(), pt = [[-1, 0, -0.5], [0.3, 0.16, -0.8], [1.1, -0.05, 0.2], [0.1, 0.12, 0.9], [-0.8, -0.14, 0.5], [0, 0.34, 0]];
    plate.setAttribute('position', new THREE.Float32BufferAttribute([[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 4, 5], [4, 0, 5], [0, 4, 1], [1, 4, 3], [1, 3, 2]].flat().flatMap(i => pt[i]), 3)); plate.computeVertexNormals();
    const rib = new THREE.TorusGeometry(1, 0.07, 5, 14, 2.1);
    const r = rand(90210), d = new THREE.Object3D(), col = new THREE.Color();
    const scatter = (g, n, small, big, tint) => {
      const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.45, side: THREE.DoubleSide, envMapIntensity: 1.7 }), n);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, h = (r() + r() - 1) * N.debris.half * 1.0, R = SHELL_R[HIGH] + (r() - 0.5) * 0.26, c = Math.sqrt(1 - h * h);
        d.position.set(Math.cos(a) * c * R, h * R, Math.sin(a) * c * R); d.rotation.set(r() * 6, r() * 6, r() * 6);
        d.scale.setScalar(small + (big - small) * r() * r()); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        m.setColorAt(i, col.setHex(tint[Math.floor(r() * tint.length)]));
      }
      return m;
    };
    const dust = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 1, 72, 1, true), new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uSun: { value: this.sun } },
      vertexShader: 'varying vec2 vUv; varying float vLit; uniform vec3 uSun; void main() { vUv = uv; vLit = dot(normalize((modelMatrix * vec4(position, 0.0)).xyz), uSun); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying float vLit; ${NOISE}
        void main() { float n = vnoise(vec2(vUv.x * 60.0, vUv.y * 5.0)) * 0.6 + vnoise(vec2(vUv.x * 170.0, vUv.y * 13.0)) * 0.4;
          float a = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y) * smoothstep(0.25, 0.8, n) * 0.30;
          gl_FragColor = vec4(mix(vec3(0.30, 0.25, 0.24), vec3(0.86, 0.68, 0.48), smoothstep(-0.4, 0.6, vLit)) * a, a * 0.7); }` }));
    dust.renderOrder = 4;
    const ring = new THREE.Group();
    ring.add(scatter(plate, 190, 0.014, 0.075, [0x8d8578, 0x6d6a66, 0xa88a64, 0x5c5450]), scatter(rib, 22, 0.04, 0.12, [0x7a7166, 0x9a7a55]), dust);
    ring.traverse(o => { o.frustumCulled = false; });
    this.ring = ring; this.parts.debris = [ring];
  }

  // ---------- the station: a broken wheel with its lamps still on ----------
  buildStation() {
    const dark = [], lamps = [], add = (list, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); list.push(g.index ? g.toNonIndexed() : g); };
    add(dark, new THREE.TorusGeometry(1, 0.10, 10, 40, 4.9), 0, 0, 0, Math.PI / 2, 0, 0.5);
    add(dark, new THREE.TorusGeometry(0.62, 0.035, 6, 32, 5.6), 0, 0.10, 0, Math.PI / 2);
    add(dark, new THREE.LatheGeometry([[0, 1.05], [0.10, 1.0], [0.13, 0.62], [0.27, 0.48], [0.30, 0.10], [0.24, -0.12], [0.33, -0.34], [0.30, -0.62], [0.12, -0.80], [0, -0.82]].map(p => new THREE.Vector2(...p)), 18));
    for (let i = 0; i < 5; i++) { const a = 0.9 + i * 0.98; add(dark, new THREE.CylinderGeometry(0.03, 0.045, 0.76, 7), Math.cos(a) * 0.61, 0, Math.sin(a) * 0.61, 0, -a, Math.PI / 2); }
    add(dark, new THREE.LatheGeometry([[0.02, 0], [0.18, 0.03], [0.32, 0.12], [0.40, 0.24]].map(p => new THREE.Vector2(...p)), 18), 0.16, 0.92, 0, 0, 0, -0.7);
    add(dark, new THREE.CylinderGeometry(0.012, 0.018, 0.9, 5), -0.05, 1.35, 0.04, 0.1, 0, 0.12);
    for (let i = 0; i < 13; i++) { const a = 0.7 + i * 0.36; add(lamps, new THREE.SphereGeometry(0.030, 6, 5), Math.cos(a) * 1.1, 0.02, Math.sin(a) * 1.1); }
    for (let i = 0; i < 6; i++) add(lamps, new THREE.SphereGeometry(0.04, 6, 5), Math.cos(i * 1.05) * 0.30, -0.02, Math.sin(i * 1.05) * 0.30);
    for (const g of [...dark, ...lamps]) g.deleteAttribute('uv');
    this.stationLamps = new THREE.MeshBasicMaterial({ color: 0xff8a50 });
    const g = this.station = new THREE.Group();
    this.wheel = new THREE.Group();
    this.wheel.add(new THREE.Mesh(mergeGeometries(dark), new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: 0.66, metalness: 0.5, side: THREE.DoubleSide, envMapIntensity: 1.9 })), new THREE.Mesh(mergeGeometries(lamps), this.stationLamps));
    this.wheel.scale.setScalar(0.17); g.add(this.wheel);
    g.traverse(o => { o.frustumCulled = false; });
    this.parts.station = [g];
  }

  // ---------- each round ----------
  // f: the round's hazard, or null. Cheap to call every frame.
  set(f) {
    const key = f ? f.id + JSON.stringify([f.cells, f.from, f.to]) : null;
    if (key === this.key) return;
    this.key = key; this.id = f ? f.id : null; this.f = f; this.blown = false;
    for (const o of this.all()) o.visible = false;
    if (!f) return;
    for (const o of this.parts[f.id]) o.visible = true;
    const cells = f.id === 'geysers' ? f.cells.flatMap(c => [[LOW, c], [GROUND, c]]) : f.id === 'debris' ? f.cells.map(c => [HIGH, c])
      : f.id === 'station' ? [f.cells[0], ...BOARD[f.cells[0]].neighbours].map(c => [BETWEEN, c]) : null;
    if (cells) { this.marks.geometry.dispose(); this.marks.geometry = this.cellGeometry(cells); this.marks.material.uniforms.uCol.value.set(...MARK[f.id]); }
    this.marks.visible = !!cells;
    if (f.id === 'storm') { this.track.geometry.dispose(); this.track.geometry = this.trackGeometry(f); this.track.visible = true; this.at = 0; }
    if (f.id === 'geysers') {
      const a = this.plumes.geometry.attributes.aAt;
      for (let i = 0; i < VENTS_MAX * 2; i++) { const c = f.cells[i >> 1]; const d = c == null ? [0, 0, 0] : BOARD[c].dir; for (let k = 0; k < JET; k++) a.setXYZ(i * JET + k, d[0] * 0.995, d[1] * 0.995, d[2] * 0.995); }
      a.needsUpdate = true; this.plumes.geometry.setDrawRange(0, f.cells.length * 2 * ROWS * 12);
    }
    if (f.id === 'debris') this.ring.quaternion.setFromUnitVectors(Y, V(...f.axis));
    if (f.id === 'station') { const d = V(...BOARD[f.cells[0]].dir); this.station.position.copy(d).multiplyScalar(STATION_R); this.station.quaternion.setFromUnitVectors(Y, d); }
  }
  // sec: seconds into the fight, or null while planning. left: seconds to the next strike, or null.
  frame(dt, sec, left) {
    if (!this.id) return;
    this.t += dt;
    const t = this.t, plan = sec == null, U = m => m.uniforms, warn = !plan && left != null && left < N[this.id].warnS;
    if (this.marks.visible) { const m = U(this.marks.material); m.uT.value = t; m.uHot.value = warn ? 1 : 0; m.uA.value = plan ? 1 : warn ? 0.9 : this.id === 'debris' ? 0.16 : 0.42; }
    if (this.id === 'geysers') {
      const n = N.geysers, u = U(this.plumes.material);
      // While planning, a small breath on the same beat shows where and how often.
      const since = plan ? (t % n.everyS) : sec < n.firstS ? 99 : n.everyS - left, blast = Math.exp(-since * 1.5) * Math.min(1, since * 9);
      const swell = plan ? 0 : warn ? 1 - left / n.warnS : 0;
      u.uT.value = t; u.uH.value = 0.16 + 0.22 * swell + blast * (plan ? 0.45 : 1.5); u.uP.value = Math.min(1.25, 0.42 + 0.4 * swell + blast * (plan ? 0.5 : 1.3));
    }
    if (this.id === 'storm') {
      const goal = plan ? (t * 3.2) % 32 : sec;
      this.at = plan || Math.abs(goal - this.at) > 1 ? goal : this.at + (goal - this.at) * Math.min(1, dt * 12);
      const q = this.cloud.quaternion.setFromUnitVectors(Z, V(...spotAt(this.f, this.at))); this.hail.quaternion.copy(q);
      this.stormU.uT.value = t; this.stormU.uA.value = plan ? 0.62 * Math.min(1, this.at / 2, (32 - this.at) / 2) : Math.min(1, 0.3 + this.at / 2);
      this.stormU.uPx.value = this.view.canvas.clientHeight * this.view.pr / (2 * Math.tan(this.view.camera.fov * Math.PI / 360));
      const k = U(this.track.material); k.uT.value = t; k.uAt.value = plan ? 0 : this.at; k.uA.value = plan ? 1 : 0.5;
    }
    if (this.id === 'debris') this.ring.rotateY(dt * 0.025);
    if (this.id === 'station') {
      const gone = !plan && left == null;
      this.station.visible = !gone; if (gone) this.marks.visible = false;
      this.wheel.rotation.y = t * 0.25; this.wheel.rotation.z = 0.16;
      const beat = warn ? 0.5 + 0.5 * Math.sin(t * (10 + (N.station.warnS - left) * 4)) : (Math.sin(t * 2.1) + Math.sin(t * 7.3) > -0.9 ? 1 : 0.25);
      this.stationLamps.color.setRGB(1.6 * beat, (warn ? 0.35 : 0.85) * beat, (warn ? 0.2 : 0.5) * beat);
    }
  }
}
