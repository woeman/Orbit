// Past Saturn to the moon, the gate, and the hunter's scouts. Everything here
// lives in the ordinary scene, hidden until a shot needs it. Paths are worked
// out from the time alone, so a shot looks the same however it is stepped.
import * as THREE from 'three';
import { buildShip } from '../render.js';
import { colonyDir } from '../game.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const N = 3, TRAIL = 20, FIRE = [.95, .20, .22];
// Where the film comes to rest over the moon: half in light, the colony just inside the night.
const REST = V(.38, .30, .87).normalize();
const FOUND = 2.72, SIGNAL = 3.2; // seconds into the 'scouts' shot

// A smooth way through points at set times: [[t, Vector3], ...].
class Path {
  constructor(keys) {
    this.k = keys; const n = keys.length;
    this.v = keys.map(([t, p], i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; return b[1].clone().sub(a[1]).divideScalar(b[0] - a[0]); });
  }
  at(t, out) {
    const K = this.k; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const h = K[i + 1][0] - K[i][0], s = clamp((t - K[i][0]) / h), s2 = s * s, s3 = s2 * s;
    out.set(0, 0, 0).addScaledVector(K[i][1], 2 * s3 - 3 * s2 + 1).addScaledVector(this.v[i], (s3 - 2 * s2 + s) * h)
      .addScaledVector(K[i + 1][1], 3 * s2 - 2 * s3).addScaledVector(this.v[i + 1], (s3 - s2) * h);
    const over = t < K[0][0] ? t - K[0][0] : Math.max(0, t - K[K.length - 1][0]);
    if (over) out.addScaledVector(this.v[over < 0 ? 0 : K.length - 1], over);
    return out;
  }
}

export class Scouts {
  constructor(view, play) {
    this.view = view; this.play = play; this.ships = []; this.shot = null;
    this.buildFans(); this.buildRibbons(); this.buildRing(); this.buildFlames(); this.buildIce();
    this.eye = view.epic.board(`
      varying vec2 vP; uniform float uK, uHot;
      void main() { float r = length(vP); if (r > 1.0) discard;
        float core = exp(-r * r * 90.0), halo = exp(-r * 5.5) * smoothstep(1.0, 0.4, r), bar = exp(-abs(vP.y) * 46.0) * exp(-abs(vP.x) * 3.4) * smoothstep(1.0, 0.5, r);
        vec3 c = mix(vec3(0.92, 0.12, 0.12), vec3(1.0, 0.74, 0.64), uHot * 0.7);
        gl_FragColor = vec4(((c + 0.5) * core + c * (halo * 0.55 + bar * 0.6 * uHot)) * uK, 0.0); }`, { uK: { value: 0 }, uHot: { value: 0 } }, 7);
    this.eye.visible = false; view.epic.twin(this.eye, .8);
    // The hulls are only there once the models have loaded.
    view.ready.then(() => {
      for (let i = 0; i < N; i++) {
        const o = buildShip({ hull: 'corvette', pattern: 'rasp', refits: [] }, 1), D = o.userData;
        D.look.u.uRim.value = new THREE.Color(.26, .15, .20); // read against the night
        o.visible = false; this.view.scene.add(o);
        this.ships.push({ obj: o, pos: V(), fwd: V(0, 0, 1), up: V(0, 1, 0), nose: V(), speed: 0, paint: D.look.list.map(m => [m.color.clone(), m.envMapIntensity]), rim: D.look.u.uRim.value.clone() });
      }
    });
    this.tmp = [V(), V(), V(), V(), V(), V()]; this.m = new THREE.Matrix4();
  }
  add(geo, mat, order, bloom) {
    const o = new THREE.Mesh(geo, mat); o.visible = false; o.frustumCulled = false; o.renderOrder = order; this.view.scene.add(o);
    if (bloom) this.view.epic.twin(o, bloom);
    return o;
  }

  // The scanning light: a thin sheet from the scout's nose, and the line where
  // it meets the ground, with a little of its light left behind it. The line
  // climbs over the colony's domes. All three scouts in one draw.
  buildFans() {
    const U = 56, pos = [], part = [], idx = [];
    const row = (y, z, s) => { for (let i = 0; i <= U; i++) { pos.push(i / U * 2 - 1, y, z); part.push(s); } };
    const join = (a, b) => { for (let i = 0; i < U; i++) { const p = a * (U + 1) + i, q = b * (U + 1) + i; idx.push(p, p + 1, q, p + 1, q + 1, q); } };
    row(0, 0, 0); row(1, 0, 0); join(0, 1); row(1, -1, 1); row(1, 0, 1); row(1, 1, 1); join(2, 3); join(3, 4);
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.instanceCount = N;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
    this.fA = ['aNose', 'aGround', 'aSide', 'aK'].map((n, i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * (i === 3 ? 4 : 3)), i === 3 ? 4 : 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.fans = this.add(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 }, uDome: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 9, 0, 0)) } },
      vertexShader: `
        attribute float aPart; attribute vec3 aNose, aGround, aSide; attribute vec4 aK; uniform vec4 uDome[5];
        varying vec3 vQ; varying float vPart; varying vec4 vK;
        void main() {
          vQ = position; vPart = aPart; vK = aK;
          vec3 on = normalize(cross(aSide, aGround));
          vec3 g = normalize(aGround + aSide * position.x + on * (position.z < 0.0 ? aK.w * position.z : position.z * 0.016) * (1.0 - 0.25 * position.x * position.x));
          float h = 0.0;
          for (int i = 0; i < 5; i++) { float d = distance(g, uDome[i].xyz), r = uDome[i].w; h = max(h, 0.80 * sqrt(max(0.0, r * r - d * d))); }
          vec3 p = mix(aNose, g * (1.0055 + h), position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vQ; varying float vPart; varying vec4 vK; uniform float uT; ${NOISE}
        void main() {
          float u = vQ.x, a = abs(u), lock = vK.y; vec3 c; float k, solid;
          vec3 red = vec3(0.90, 0.11, 0.12), hot = mix(vec3(1.0, 0.40, 0.33), vec3(1.0, 0.80, 0.70), lock);
          if (vPart < 0.5) {
            // Rays run down the sheet and never quite settle; its two edges are brightest.
            float rays = 0.45 + 0.55 * vnoise(vec2(u * 26.0 + vK.z, uT * 1.7)) * (0.55 + 0.9 * vnoise(vec2(u * 9.0 - uT * 2.2, vK.z)));
            float edge = exp(-(1.0 - a) * 26.0);
            float beat = 0.86 + 0.14 * sin(vQ.y * 34.0 - uT * 30.0);
            k = (rays * mix(0.34, 0.62, lock) * beat + edge * 0.60) * mix(1.0, 0.55, vQ.y) + exp(-vQ.y * 9.0) * 0.45 + exp(-(1.0 - vQ.y) * 14.0) * 0.30;
            c = mix(red, hot, edge * 0.35 + lock * 0.35); solid = 0.22;
          } else {
            float line = vQ.z < 0.0 ? exp(vQ.z * 30.0) : 1.0 - vQ.z, wake = vQ.z < 0.0 ? pow(1.0 + vQ.z, 2.0) * (0.45 + 0.55 * vnoise(vec2(u * 30.0, vQ.z * 9.0 + vK.z))) : 0.0;
            // Brightest in the middle and broken along its length, as light on rough ice.
            k = (line * (0.70 + 0.95 * vnoise(vec2(u * 22.0 + vK.z, uT * 9.0))) + wake * 0.42) * pow(max(0.0, 1.0 - a * a), 0.55);
            c = mix(red, hot, line * 0.62); solid = 0.45 + 0.50 * line; // covers bright ice, so the line stays crimson there
          }
          k *= vK.x; gl_FragColor = vec4(c * k, min(0.92, k * solid));
        }` }), 4, .7);
  }
  // Engine trails, and the signal's beam: strips that turn to face the lens.
  buildRibbons() {
    const S = N + 2, n = S * TRAIL, idx = [], side = [], g = new THREE.BufferGeometry();
    for (let s = 0; s < S; s++) for (let i = 0; i < TRAIL; i++) { side.push(-1, 1); if (i) { const b = (s * TRAIL + i) * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
    const attr = (name, k) => { const a = new THREE.BufferAttribute(new Float32Array(n * 2 * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.rP = attr('position', 3); this.rD = attr('aDir', 3); this.rC = attr('aCol', 4); this.rW = attr('aWide', 1);
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx);
    this.ribbons = this.add(g, new THREE.ShaderMaterial({ ...PREMUL,
      vertexShader: `
        attribute vec3 aDir; attribute vec4 aCol; attribute float aWide, aSide; varying vec4 vC; varying float vS;
        void main() {
          vec4 p = viewMatrix * vec4(position, 1.0); vec3 d = (viewMatrix * vec4(aDir, 0.0)).xyz, s = cross(d, normalize(p.xyz)); float l = length(s);
          vC = aCol; vC.a *= smoothstep(0.12, 0.7, -p.z); vS = aSide;
          p.xyz += (l > 1e-4 ? s / l : vec3(1.0, 0.0, 0.0)) * aSide * aWide; gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying vec4 vC; varying float vS;
        void main() { float x = vS * vS; gl_FragColor = vec4((vC.rgb * exp(-x * 5.0) + vec3(1.0, 0.86, 0.76) * exp(-x * 60.0) * 0.8) * (1.0 - x) * vC.a, 0.0); }` }), 5, .9);
  }
  ribbon(s, i, p, d, col, a, w) {
    for (let j = (s * TRAIL + i) * 2, e = j + 2; j < e; j++) { this.rP.setXYZ(j, p.x, p.y, p.z); this.rD.setXYZ(j, d.x, d.y, d.z); this.rC.setXYZW(j, col[0], col[1], col[2], a); this.rW.setX(j, w); }
  }
  // The signal's shock, rolling away over the ice.
  buildRing() {
    const U = 120, pos = [], idx = [];
    for (let i = 0; i <= U; i++) { const a = i / U * Math.PI * 2; for (const z of [-1, 0, 1]) pos.push(Math.cos(a), Math.sin(a), z); if (i) for (const j of [0, 1]) { const b = i * 3 + j; idx.push(b - 3, b - 2, b, b - 2, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.ring = this.add(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uC: { value: V(0, 1, 0) }, uX: { value: V(1) }, uY: { value: V(0, 0, 1) }, uA: { value: 0 }, uK: { value: 0 } },
      vertexShader: `uniform vec3 uC, uX, uY; uniform float uA; varying float vZ, vA;
        void main() { vZ = position.z; vA = atan(position.y, position.x); float a = uA + (vZ < 0.0 ? vZ * min(uA, 0.34) : vZ * 0.022); vec3 p = uC * cos(a) + (uX * position.x + uY * position.y) * sin(a); gl_Position = projectionMatrix * viewMatrix * vec4(p * 1.0055, 1.0); }`,
      fragmentShader: `varying float vZ, vA; uniform float uK; ${NOISE}
        void main() { float line = vZ < 0.0 ? exp(vZ * 24.0) : 1.0 - vZ, wake = vZ < 0.0 ? (1.0 + vZ) * (1.0 + vZ) * (0.3 + 0.7 * vnoise(vec2(vA * 14.0, vZ * 4.0))) : 0.0;
          gl_FragColor = vec4((vec3(1.0, 0.42, 0.36) * line * 1.1 + vec3(0.80, 0.10, 0.12) * wake * 0.42) * uK, (line * 0.4 + wake * 0.2) * uK); }` }), 4, .7);
  }
  // The same fire as every other hunter engine, in the same material.
  buildFlames() {
    const src = this.view.epic.flames, g = new THREE.InstancedBufferGeometry(); g.setIndex(src.geometry.index); g.setAttribute('position', src.geometry.attributes.position);
    this.jA = [['aAt', 3], ['aTo', 3], ['aC', 4], ['aW', 2]].map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(24 * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.jets = this.add(g, src.material, 5, .9);
  }
  // Blocks and grit of the rings, near enough to rush past the lens.
  buildIce() {
    const r = seeded(4711), n = 420, geo = new THREE.IcosahedronGeometry(1, 1), at = geo.attributes.position;
    for (let i = 0; i < at.count; i++) { const k = .72 + .5 * Math.abs(Math.sin(at.getX(i) * 12.9 + at.getY(i) * 78.2 + at.getZ(i) * 37.7)); at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * .8, at.getZ(i) * k); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', at); g.instanceCount = n;
    const o = new Float32Array(n * 4), s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const z = (r() + r() - 1) * 1.1; // along the way, across it, above the ring, and size
      o.set([mix(-20, 34, r()), mix(-13, 13, r()) * (.25 + .75 * r()), z, .018 + .13 * Math.pow(r(), 4)], i * 4); s.set([r() * 6.3, r() * 6.3, r() * 2 - 1, r()], i * 4);
    }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    this.ice = this.add(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uB: { value: new THREE.Matrix4() }, uT: { value: 0 }, uSun: { value: this.view.epic.sunDir }, uStreak: { value: V() } },
      vertexShader: `attribute vec4 aO, aS; uniform mat4 uB; uniform float uT; uniform vec3 uStreak; varying vec3 vW; varying float vL;
        void main() {
          float a = aS.x + uT * aS.z * 1.5, b = aS.y + uT * aS.z; vec3 p = position;
          p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; p.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.yz;
          vec3 c = (uB * vec4(aO.xyz, 1.0)).xyz, w = c + p * aO.w;
          w += uStreak * dot(normalize(p), normalize(uStreak)) * (0.35 + 0.65 * aS.w); // drawn out by our own speed
          vW = w; vL = 0.55 + 0.45 * aS.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `varying vec3 vW; varying float vL; uniform vec3 uSun;
        void main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.0) n = -n; float d = max(0.0, dot(n, uSun));
          gl_FragColor = vec4((vec3(0.13, 0.115, 0.13) + vec3(0.86, 0.74, 0.58) * d) * vL, 1.0); }` }), 0);
  }

  // ---------- starting and stopping ----------
  start(o) {
    this.end(); this.o = o; this.shot = o.shot; this.last = -1; this.place();
    this.cues = o.shot === 'arrive' ? this.setArrive(o) : o.shot === 'scouts' ? this.setScouts(o) : this.setSweep(o);
  }
  end() {
    if (!this.shot) return;
    for (const s of this.ships) { s.obj.visible = false; s.obj.userData.look.u.uHit.value = 0; }
    for (const m of [this.fans, this.ribbons, this.ring, this.jets, this.ice, this.eye]) m.visible = false;
    const E = this.view.epic;
    if (this.shot !== 'sweep') { E.gateState = null; E.gate.visible = false; E.gate.material.uniforms.uOpen.value = 0; for (const l of this.view.blast.lights) { l.t = l.life; l.l.intensity = 0; } }
    this.shot = null;
  }
  // Saturn is elsewhere for other moons, so the way in is measured from it.
  // P(x, y, z): x along the rings toward the moon, y across them, z above them.
  place() {
    const v = this.view, S = v.saturn.position, k = v.saturn.scale.x, ring = v.saturn.children[2];
    const n = V(0, 0, 1).transformDirection(ring.matrixWorld); if (n.y < 0) n.negate();
    const a = S.clone().negate().normalize(); a.addScaledVector(n, -a.dot(n)).normalize(); const b = n.clone().cross(a);
    this.S = S.clone(); this.rn = n; this.ra = a; this.rb = b;
    this.P = (x, y, z) => S.clone().addScaledVector(a, x * k).addScaledVector(b, y * k).addScaledVector(n, z * k);
    this.gateAt = this.P(56, -30, -6);
    // Round the colony: c up, f along the ice toward the gate, l across.
    const c = this.c = V(...colonyDir()).normalize(), g = this.gateAt.clone().normalize();
    this.f = g.clone().addScaledVector(c, -g.dot(c)).normalize(); this.l = c.clone().cross(this.f);
    this.Q = (f, l, r) => c.clone().addScaledVector(this.f, f).addScaledVector(this.l, l).normalize().multiplyScalar(r);
    if (v.colony) { // its domes, as buildColony sets them out
      const u = this.fans.material.uniforms.uDome.value;
      [[0, 0, .068], [.088, .032, .042], [-.072, .056, .046], [.018, -.092, .042], [-.076, -.062, .032]].forEach(([x, z, r], i) => { const p = V(x, 0, z).multiplyScalar(1.22).applyQuaternion(v.colony.g.quaternion).add(c).normalize(); u[i].set(p.x, p.y, p.z, r * 1.27); });
    }
    this.gateSize = 14 * k;
  }

  // ---------- past Saturn ----------
  setArrive(o) {
    const L = o.len, T = this.T = o.first ? { gate: 1.0, turn: 1.75 } : { gate: .45, turn: .95 }, k = T.turn / 1.75, P = this.P;
    this.way = new Path([[0, P(-38, -25, 1.0)], [.95 * k, P(-15, -35, 1.4)], [T.turn, P(20, -36, 3.8)]]);
    this.ice.visible = true; this.ice.material.uniforms.uB.value.makeBasis(this.ra, this.rb, this.rn).setPosition(P(-14, -34, 0));
    return [[0, 'ringPass', { pan: -.3 }], [T.gate, 'gateFar', { pan: .3 }, () => this.view.epic.openGate(this.gateAt, this.gateSize, o.first ? 16 : 3.2)]];
  }
  // How far off to stop for the moon to fill two thirds of the picture's short side.
  restAt(camera) { const h = Math.tan(this.view.baseFov * Math.PI / 360) * .66 * Math.min(1, camera.aspect); return Math.sqrt(1 + 1 / (h * h)); }
  aimArrive(camera, t, len) {
    const T = this.T, [p, d, q, u] = this.tmp, end = this.restAt(camera), k = T.turn / 1.75;
    this.way.at(Math.min(t, T.turn), p);
    if (t > T.turn) {
      // Closing by the same share each moment, so the moon grows evenly all the way in.
      const s = clamp((t - T.turn) / (len - T.turn)), h = len - T.turn, D = p.length();
      const v0 = .30, v1 = .10, e = (s * s * s - 2 * s * s + s) * v0 + (3 * s * s - 2 * s * s * s) + (s * s * s - s * s) * v1;
      d.copy(p).normalize().lerp(REST, smooth(0, 1, s * .9 + .1 * s * s)).normalize(); p.copy(d).multiplyScalar(D * Math.pow(end / D, e));
    }
    camera.position.copy(p);
    // First across the rings at the planet, then the gate and the moon together, then only the moon.
    d.copy(this.ra).multiplyScalar(.90).addScaledVector(this.rb, .42).addScaledVector(this.rn, .03);
    q.copy(this.gateAt).sub(p).normalize().multiplyScalar(.52); u.copy(p).normalize().multiplyScalar(-.48); q.add(u).normalize();
    d.lerp(q, smooth(.35 * k, 1.35 * k, t)).normalize(); d.lerp(u.copy(p).normalize().negate(), smooth(1.35 * k, 2.5 * k, t)).normalize();
    u.copy(this.rn).lerp(Y, smooth(.9 * k, 3 * k, t)).normalize();
    this.look(camera, d, u, mix(-.20, 0, smooth(0, 2.2 * k, t)));
    camera.fov = this.view.baseFov * mix(1.24, 1, smooth(0, 1, t / len));
  }
  look(camera, dir, up, roll = 0) {
    this.m.lookAt(camera.position, this.tmp[5].copy(camera.position).add(dir), up); camera.quaternion.setFromRotationMatrix(this.m); if (roll) camera.rotateZ(roll);
  }

  // ---------- the scouts, and the one that finds the colony ----------
  setScouts() {
    const Q = this.Q, e = REST, R = e.clone().negate().cross(Y).normalize(), U = R.clone().cross(e.clone().negate());
    const E = (d, r, u) => e.clone().multiplyScalar(d).addScaledVector(R, r).addScaledVector(U, u);
    const O = (d, r, u, h) => E(d, r, u).normalize().multiplyScalar(h);
    // Behind the lens by now. Brought to where it stands over the colony's horizon, whichever moon this is.
    const d = this.gateAt.length(), g = Math.min(.35, this.gateAt.dot(this.c) / d);
    this.gateAt = this.c.clone().multiplyScalar(g).addScaledVector(this.f, Math.sqrt(1 - g * g)).multiplyScalar(Math.min(d, 55));
    this.view.epic.openGate(this.gateAt, this.gateSize, 16); this.view.epic.gateState.t = 3.5;
    this.paths = [
      new Path([[-.4, E(10, .6, .5)], [.34, E(5.6, .22, .16)], [1.0, O(.75, .35, -.8, 1.42)], [1.4, O(-.1, .75, -.75, 1.22)], [1.75, O(-.5, 1, -.35, 1.2)], [2.1, Q(1.05, .30, 1.2)], [2.42, Q(.50, .10, 1.32)], [2.7, Q(.16, .0, 1.36)], [3.1, Q(.10, 0, 1.37)], [5.5, Q(.10, 0, 1.385)]]),
      new Path([[-.4, E(10, -.9, .2)], [.56, E(5.6, -.30, -.10)], [1.0, O(1, -.42, -.35, 1.28)], [1.75, O(.9, -.42, .45, 1.2)], [2.25, O(-.1, -.6, .9, 1.2)], [2.8, O(-.8, .1, .9, 1.25)], [3.3, Q(.95, -.62, 1.24)], [3.8, Q(.56, -.27, 1.33)], [5.5, Q(.50, -.25, 1.35)]]),
      new Path([[-.4, E(11, .2, -.9)], [.78, E(5.4, .12, -.34)], [1.2, O(1, .10, -.45, 1.28)], [1.8, O(.9, .2, .42, 1.2)], [2.2, O(-.1, .5, .95, 1.2)], [2.8, O(-.8, .9, .5, 1.25)], [3.4, Q(1.05, .66, 1.22)], [3.95, Q(.66, .33, 1.29)], [5.5, Q(.60, .31, 1.31)]]),
    ];
    this.scale = 1.15;
    return [[.12, 'scoutPass', { pan: .5 }], [.34, 'scoutPass', { pan: -.6, vol: .8 }], [.55, 'scoutPass', { pan: .2, vol: .7 }], [.95, 'sweep', { pan: 0, vol: .7 }], [2.15, 'sweep', { pan: .2 }],
      [FOUND, 'found', {}, () => { this.view.blast.light(this.c.clone().multiplyScalar(1.22), 0xff3a30, 1.5, 3.4); }],
      [SIGNAL, 'signal', {}, () => { this.view.blast.light(this.ships[0].pos, 0xff5a48, 1.6, 1.0); }]];
  }
  updateScouts(t) {
    const c = this.c, lock = smooth(FOUND, FOUND + .28, t);
    this.ships.forEach((s, i) => {
      // Once it has the colony the finder hangs over it, nose down. The others turn to it.
      const turn = i ? smooth(3.2, 3.9, t) : smooth(2.45, 2.8, t);
      this.fly(s, this.paths[i], t, turn, i ? .35 : .62, c);
      const on = i ? smooth(.85 + i * .1, 1.0 + i * .1, t) * (1 - smooth(2.6, 2.9, t)) : smooth(.85, 1.05, t);
      const late = i ? smooth(3.7, 4.1, t) * .45 : 0;
      this.fan(i, s, t, { on: Math.max(on, late), half: i ? mix(.42, .16, late * 2.2) : mix(mix(.42, .30, smooth(2.0, 2.4, t)), .115, lock), lock: i ? 0 : lock, at: c, k: i ? late * 2.2 : smooth(2.3, 2.72, t), wake: mix(.34, .05, i ? late * 2 : lock) });
    });
    const S = this.ships[0]; if (!S) return;
    const fire = t - SIGNAL, hot = Math.exp(-Math.max(0, fire) * 3.2) * (fire > 0 ? 1 : 0);
    this.beam(N, S.pos, this.gateAt, clamp(fire / .5), fire > 0 ? (.42 + .58 * Math.exp(-fire * 1.6)) * (1 - smooth(1.5, 2.2, fire)) : 0, .012 + .016 * hot, t);
    this.flare(S.nose, lock * (.40 + .08 * Math.sin(t * 21)) + hot * .42, .22 + .34 * hot, Math.max(lock * .6, hot));
    this.roll(c, fire, 1.15, .95);
    S.obj.userData.look.u.uHit.value = hot * .12;
  }
  aimScouts(camera, t, len) {
    const [p, d, u, q, w] = this.tmp, home = this.home ||= V(), far = this.restAt(camera);
    home.copy(camera.position); const fov = camera.fov;
    // In behind them, down to the ice beside the colony, a held breath, then back out.
    const near = this.near ||= V(); near.copy(this.c).multiplyScalar(1.31).addScaledVector(this.f, -.98).addScaledVector(this.l, -.10 + .012 * (t - 2.7));
    const k = smooth(.75, 2.45, t), D = mix(far - .18 * t, near.length(), k), out = smooth(4.05, 5.45, t);
    p.copy(REST).lerp(near, smooth(.5, 2.4, t)).normalize(); if (k < 1) p.multiplyScalar(D); else p.copy(near);
    if (t < .75) p.copy(REST).multiplyScalar(far - .18 * t);
    d.set(0, 0, 0).lerp(q.copy(this.c).multiplyScalar(1.35).addScaledVector(this.f, .30).addScaledVector(this.l, -.02), smooth(.9, 2.4, t));
    u.copy(Y).lerp(this.c, smooth(1.0, 2.4, t)).normalize();
    if (out > 0) {
      const r = mix(p.length(), home.length(), out * out * (3 - 2 * out)); p.normalize().lerp(w.copy(home).normalize(), out).normalize().multiplyScalar(r);
      d.lerp(w.copy(this.c).multiplyScalar(1 - out), smooth(4.0, 4.9, t)); u.lerp(Y, out).normalize();
    }
    camera.position.copy(p);
    if (t > SIGNAL) { const a = .012 * Math.exp(-(t - SIGNAL) * 4); d.addScaledVector(this.l, a * Math.sin(t * 61)).addScaledVector(this.c, a * Math.sin(t * 47)); }
    this.look(camera, w.copy(d).sub(p).normalize(), u);
    camera.fov = mix(mix(this.view.baseFov, 64, k), fov, out);
  }

  // ---------- the look round before every fight ----------
  setSweep(o) {
    const v = this.view, d = V(...o.dir).normalize(), y = v.cam.tYaw, p = v.cam.tPitch, cp = Math.cos(p), L = o.len;
    const e = V(Math.sin(y) * cp, Math.sin(p), Math.cos(y) * cp), R = V(Math.cos(y), 0, -Math.sin(y)), U = e.clone().cross(R), side = d.dot(R) < 0 ? 1 : -1;
    const O = (a, r, u, h) => V().addScaledVector(e, a).addScaledVector(R, r * side).addScaledVector(U, u).normalize().multiplyScalar(h);
    this.d = d; this.sig = L - .85; const a = L * .16, s = this.sig;
    const come = (r, u) => d.clone().multiplyScalar(4.6).addScaledVector(R, r).addScaledVector(U, u);
    this.paths = [
      new Path([[-.05, come(.1, .5)], [a, d.clone().multiplyScalar(1.9)], [a + (s - a) * .5, O(.9, -.45, .1, 1.3)], [s, O(.95, .12, .22, 1.42)], [s + .25, O(.9, .3, .34, 1.44)], [L - .2, O(.1, 1.0, .7, 1.4)], [L, O(-.6, 1.0, .5, 1.4)]]),
      new Path([[.02, come(-.5, -.3)], [a * 1.2, d.clone().multiplyScalar(1.8).addScaledVector(U, -.35)], [a + (s - a) * .55, O(.9, -.25, -.5, 1.25)], [s, O(.75, .55, -.45, 1.25)], [L - .3, O(-.1, 1.0, -.2, 1.35)], [L, O(-.8, .8, 0, 1.4)]]),
      new Path([[.1, come(.4, 1.1)], [a * 1.5, d.clone().multiplyScalar(1.9).addScaledVector(U, .6)], [a + (s - a) * .7, O(.75, -.3, .72, 1.25)], [s, O(.5, .25, .9, 1.25)], [L - .3, O(-.3, .6, .9, 1.4)], [L, O(-1, .5, .6, 1.5)]]),
    ];
    this.scale = 1.25; this.sweepOn = a;
    v.closeUp([e.x, e.y, e.z], Math.max(.8, this.sig + .15), 4.4, 0);
    return [[.1, 'scoutPass', { pan: -.3 * side, vol: .7 }], [a, 'sweep', { vol: .8 }], [this.sig, 'signal', { vol: .7 }, () => { const p = this.ships[0].pos; v.blast.glow(p, [1, .72, .6], .34, .3, .9); v.blast.ring(p, [.86, .25, .25], .8, .5, .7); v.blast.light(p, 0xff5040, 2.4, .6); v.kick(.12); }]];
  }
  updateSweep(t, L) {
    const s0 = this.sig, fire = t - s0, hot = fire > 0 ? Math.exp(-fire * 6) : 0;
    this.ships.forEach((s, i) => {
      this.fly(s, this.paths[i], t, i ? 0 : smooth(s0 - .22, s0, t) * (1 - smooth(s0 + .15, s0 + .4, t)), 0, this.far ||= V());
      const a = this.sweepOn;
      this.fan(i, s, t, { on: smooth(a, a + .18, t) * (1 - smooth(s0 + (i ? .05 : -.05), s0 + .22, t)), half: .44, lock: hot, k: 0, wake: .42 });
      if (t > L - .02) s.obj.visible = false;
    });
    const S = this.ships[0]; if (!S) return;
    this.beam(N, this.paths[0].at(s0, this.from ||= V()), this.tmp[4].copy(this.d).multiplyScalar(26), clamp(fire / .22), fire > 0 ? 1 - smooth(.25, .6, fire) : 0, .022, t);
    this.flare(S.nose, hot * 1.4, .5, hot); this.roll(S.pos, fire, .55, 1.6);
  }

  // ---------- parts every shot uses ----------
  // Sets a scout on its way at t. turn: how far it has turned to face `at`. down: how far the nose drops.
  fly(s, path, t, turn, down, at) {
    const [a, b, c, d] = this.tmp, h = .03, D = s.obj.userData;
    path.at(t, s.pos); path.at(t + h, a); path.at(t - h, b); s.path = path;
    const r = s.pos.length(); if (r < 1.12) s.pos.multiplyScalar(1.12 / r);
    c.copy(a).add(b).addScaledVector(s.pos, -2).divideScalar(h * h); // how hard it is turning
    a.sub(b).divideScalar(2 * h); s.speed = a.length();
    s.up.copy(s.pos).normalize(); s.fwd.copy(a).normalize();
    if (turn > 0) {
      if (at.lengthSq() < .1) d.copy(this.d); else d.copy(at).sub(s.pos);
      d.normalize(); if (at.lengthSq() > .1) { d.addScaledVector(s.up, -d.dot(s.up)); if (d.lengthSq() < 1e-3) d.copy(this.f).negate(); d.normalize().addScaledVector(s.up, -down).normalize(); }
      s.fwd.lerp(d, turn).normalize();
    }
    d.crossVectors(s.up, s.fwd).normalize();
    const bank = clamp(c.dot(d) * .035, -1.1, 1.1) * (1 - turn);
    s.up.addScaledVector(s.fwd, -s.up.dot(s.fwd)).normalize().addScaledVector(d, Math.tan(bank * .8)).normalize();
    s.obj.position.copy(s.pos); this.m.lookAt(this.tmp[5].set(0, 0, 0), b.copy(s.fwd).negate(), s.up); s.obj.quaternion.setFromRotationMatrix(this.m);
    const k = D.scale * this.scale; D.model.scale.setScalar(k); s.nose.copy(s.pos).addScaledVector(s.fwd, D.span * .47 * this.scale);
    // The game's sun shines through the moon, so its shadow is laid on here.
    const sun = this.view.epic.sunDir, along = s.pos.dot(sun), lit = along > 0 ? 1 : smooth(.75, 1.25, b.copy(s.pos).addScaledVector(sun, -along).length());
    D.look.list.forEach((m, i) => { m.color.copy(s.paint[i][0]).multiplyScalar(mix(.24, .85, lit)); m.envMapIntensity = s.paint[i][1] * mix(.30, 1, lit); });
    D.look.u.uRim.value.copy(s.rim).multiplyScalar(mix(.6, 1, lit));
    D.look.u.uT.value = t; s.obj.visible = true;
  }
  // k: how far the line has been drawn from the scout's own path onto o.at.
  fan(i, s, t, o) {
    const [a, b, c] = this.tmp, up = b.copy(s.pos).normalize();
    a.copy(s.fwd).addScaledVector(up, -s.fwd.dot(up)).normalize();
    c.copy(up).cross(a).multiplyScalar(o.half);
    // It searches a little to and fro ahead of the scout as it goes.
    a.copy(up).addScaledVector(s.fwd, .17 + .07 * Math.sin(t * 6.5 + i * 2)).normalize();
    if (o.k > 0) { a.lerp(o.at, o.k); a.addScaledVector(this.f, o.lock ? .055 * Math.sin((t - FOUND) * 5.0) * Math.exp(-(t - FOUND) * 1.1) * o.lock : 0).normalize(); c.copy(this.l).multiplyScalar(-o.half * o.k).addScaledVector(up.cross(s.fwd).normalize(), o.half * (1 - o.k)); }
    const [n, g, w, k] = this.fA;
    n.setXYZ(i, s.nose.x, s.nose.y, s.nose.z); g.setXYZ(i, a.x, a.y, a.z); w.setXYZ(i, c.x, c.y, c.z); k.setXYZW(i, o.on * (1 + .5 * o.lock), o.lock, i * 13.7, o.wake);
  }
  beam(slot, from, to, grow, a, w, t) {
    const [p, d] = this.tmp; d.copy(to).sub(from).normalize();
    for (let i = 0; i < TRAIL; i++) {
      const k = Math.pow(i / (TRAIL - 1), 3) * grow, puls = 1 + .5 * Math.max(0, Math.sin(k * 40 - t * 34)); p.lerpVectors(from, to, k);
      // Kept from thinning to nothing on its way out.
      this.ribbon(slot, i, p, d, [1, .30, .26], a, w * puls * (1 + k * from.distanceTo(to) * .32)); this.ribbon(slot + 1, i, p, d, [.85, .08, .12], a * .32, w * 6 * (1 + k * from.distanceTo(to) * .3));
    }
  }
  flare(p, k, size, hot) { const u = this.eye.material.uniforms; this.eye.visible = k > .01; u.uPos.value.copy(p); u.uSize.value = size; u.uK.value = k; u.uHot.value = hot; }
  roll(at, t, life, speed) {
    this.ring.visible = t > 0 && t < life; if (!this.ring.visible) return;
    const u = this.ring.material.uniforms, k = t / life; u.uC.value.copy(at).normalize(); u.uX.value.crossVectors(u.uC.value, Math.abs(u.uC.value.y) > .9 ? X : Y).normalize(); u.uY.value.crossVectors(u.uC.value, u.uX.value);
    u.uA.value = .06 + speed * t * (1.5 - .5 * k); u.uK.value = (1 - k) * (1 - k * .4);
  }
  drawTrails(t) {
    const [p, a, b, d] = this.tmp, [jA, jB, jC, jW] = this.jA; let n = 0;
    this.ships.forEach((s, i) => {
      for (let k = 0; k < TRAIL; k++) {
        const q = k / (TRAIL - 1), u = t - q * .24; s.path.at(u, p); s.path.at(u + .02, a); s.path.at(u - .02, b); a.sub(b); const v = a.length() / .04; a.normalize();
        if (!k) p.copy(s.pos).addScaledVector(s.fwd, -.10 * this.scale);
        this.ribbon(i, k, p, a, FIRE, s.obj.visible ? Math.pow(1 - q, 1.8) * .6 * smooth(.3, 2.4, v) : 0, mix(.020, .034, q) * this.scale);
      }
      if (!s.obj.visible) return;
      const D = s.obj.userData, S = D.model.scale.x, burn = clamp(.3 + s.speed * .22, .3, 1.25);
      for (const j of D.jets) {
        if (n >= 24) break;
        p.set(j.x, j.y, j.z).multiplyScalar(S).applyQuaternion(s.obj.quaternion).add(s.pos); d.copy(s.fwd).negate(); const w = j.r * S, L = w * (2.4 + 8 * burn) * (.94 + .06 * Math.sin(t * 31 + n * 7));
        jA.setXYZ(n, p.x, p.y, p.z); jB.setXYZ(n, p.x + d.x * L, p.y + d.y * L, p.z + d.z * L); jC.setXYZW(n, ...FIRE, .55 + .55 * burn); jW.setXY(n, w, n * 2.4); n++;
      }
    });
    this.jets.geometry.instanceCount = n; this.jets.visible = n > 0; this.ribbons.visible = this.fans.visible = true;
    for (const x of [...this.jA, ...this.fA, this.rP, this.rD, this.rC, this.rW]) x.needsUpdate = true;
    this.fans.material.uniforms.uT.value = t;
  }

  update(t) {
    if (!this.shot) return;
    for (const [at, name, o, then] of this.cues) if (at <= t && at > this.last) { this.play(name, o); if (then && (this.ships.length || this.shot === 'arrive')) then(); }
    this.last = t;
    if (this.shot === 'arrive') {
      const u = this.ice.material.uniforms, a = this.way.at(Math.min(t, this.T.turn), this.tmp[0]), b = this.way.at(Math.min(t, this.T.turn) - .012, this.tmp[1]);
      u.uT.value = t; u.uStreak.value.copy(a).sub(b); this.ice.visible = t < this.T.turn + .3; return;
    }
    if (!this.ships.length) return;
    if (this.shot === 'scouts') this.updateScouts(t); else this.updateSweep(t, this.o.len);
    this.drawTrails(t);
  }
  aim(camera, shot, t, len) { if (!this.shot) return; if (shot === 'arrive') this.aimArrive(camera, t, len); else this.aimScouts(camera, t, len); }
}
