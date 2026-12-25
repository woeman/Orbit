// Fight effects: one GPU particle pool, one instanced bolt pool, one instanced
// shard pool and two moving lights. Everything a fight throws on screen costs
// a handful of draw calls, however busy it gets. Never touches battle state.
import * as THREE from 'three';

const MAX_P = 2600;   // particles (sparks, glows, smoke, rings)
const MAX_B = 140;    // bolts and beams
const MAX_S = 110;    // solid hull shards

// Particle shapes, decided in the fragment shader.
export const GLOW = 0, SPARK = 1, SMOKE = 2, RING = 3;

// Sun-faded paint: no pure white and no neon, even at the heart of a blast.
export const INK = {
  hot: [1.0, 0.86, 0.62], amber: [0.95, 0.66, 0.33], ochre: [0.83, 0.42, 0.18], ember: [0.62, 0.24, 0.11],
  crimson: [0.86, 0.25, 0.25], rose: [1.0, 0.62, 0.52], blood: [0.48, 0.1, 0.13],
  teal: [0.42, 0.78, 0.75], ice: [0.72, 0.9, 0.93], violet: [0.66, 0.5, 0.82], magenta: [0.58, 0.27, 0.43],
  smoke: [0.2, 0.17, 0.16], soot: [0.09, 0.075, 0.08], frost: [0.74, 0.8, 0.82],
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmp = V(), tmp2 = V();
const rnd = (a, b) => a + Math.random() * (b - a);
function onSphere(out) {
  const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(t), u, s * Math.sin(t));
}

class Particles {
  constructor(scene) {
    const g = this.geo = new THREE.BufferGeometry();
    const attr = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(MAX_P * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = attr('position', 3); this.v = attr('aVel', 3); this.c = attr('aCol', 4);
    this.t = attr('aTime', 3);  // born, life, drag
    this.s = attr('aSize', 4);  // size at birth, size at death, shape, additive share
    for (let i = 0; i < MAX_P; i++) this.t.setXYZ(i, -99, 0.01, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uNow: { value: 0 }, uScale: { value: 800 } },
      vertexShader: `
        attribute vec3 aVel; attribute vec4 aCol; attribute vec3 aTime; attribute vec4 aSize;
        uniform float uNow, uScale;
        varying vec4 vCol; varying float vShape, vAdd, vK, vSeed;
        void main() {
          float age = uNow - aTime.x;
          float k = age / aTime.y;
          if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float d = aTime.z;
          vec3 p = position + aVel * (d > 0.01 ? (1.0 - exp(-d * age)) / d : age);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Fire and smoke sit in front of the hull they come from, not inside it.
          float near = abs(aSize.z - 1.0) > 0.5 ? min(0.3, aSize.y * 0.45) : 0.02;
          gl_Position = projectionMatrix * vec4(mv.xy * (1.0 - near / max(0.5, -mv.z)), mv.z + near, 1.0);
          float grow = 1.0 - (1.0 - k) * (1.0 - k);
          gl_PointSize = clamp(mix(aSize.x, aSize.y, grow) * uScale / max(0.1, -mv.z), 1.0, 480.0);
          vCol = aCol; vShape = aSize.z; vAdd = aSize.w; vK = k;
          vSeed = fract(aTime.x * 13.7 + position.x * 7.1 + position.y * 3.3);
        }`,
      fragmentShader: `
        varying vec4 vCol; varying float vShape, vAdd, vK, vSeed;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float r = length(q);
          if (r > 1.0) discard;
          float a; vec3 col = vCol.rgb;
          float fade = 1.0 - vK;
          if (vShape < 0.5) {            // glow: soft core and long skirt
            a = exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r) * fade;
          } else if (vShape < 1.5) {     // spark: small bright round
            a = smoothstep(1.0, 0.15, r) * smoothstep(0.0, 0.35, fade);
          } else if (vShape < 2.5) {     // smoke: ragged, rolls as it ages
            float n = noise(q * 2.2 + vSeed * 40.0 + vK * 1.3) * 0.65 + noise(q * 4.7 - vSeed * 21.0) * 0.35;
            a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.75) * fade * smoothstep(0.0, 0.08, vK);
            col *= 0.75 + n * 0.55;
          } else {                       // ring: thins as it opens
            float w = mix(0.11, 0.022, vK);
            a = smoothstep(w, 0.0, abs(r - (0.97 - w))) * fade;
          }
          a *= vCol.a;
          gl_FragColor = vec4(col * a, a * (1.0 - vAdd));
        }`,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false; this.pts.renderOrder = 6;
    scene.add(this.pts);
    this.i = 0; this.dirtyLo = MAX_P; this.dirtyHi = -1; this.until = 0;
  }
  add(now, x, y, z, vx, vy, vz, col, alpha, life, s0, s1, shape, additive, drag = 0) {
    const i = this.i; this.i = (i + 1) % MAX_P;
    this.p.setXYZ(i, x, y, z); this.v.setXYZ(i, vx, vy, vz);
    this.c.setXYZW(i, col[0], col[1], col[2], alpha);
    this.t.setXYZ(i, now, life, drag); this.s.setXYZW(i, s0, s1, shape, additive);
    if (i < this.dirtyLo) this.dirtyLo = i;
    if (i > this.dirtyHi) this.dirtyHi = i;
    if (now + life > this.until) this.until = now + life;
  }
  flush(now) {
    this.mat.uniforms.uNow.value = now;
    this.pts.visible = now < this.until;
    if (this.dirtyHi < 0) return;
    const lo = this.dirtyLo, n = this.dirtyHi - lo + 1;
    for (const a of [this.p, this.v, this.c, this.t, this.s]) {
      a.addUpdateRange(lo * a.itemSize, n * a.itemSize); a.needsUpdate = true; // three clears the ranges once they are uploaded
    }
    this.dirtyLo = MAX_P; this.dirtyHi = -1;
  }
}

class Bolts {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_B * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = attr('aTail', 3); this.b = attr('aHead', 3); this.c = attr('aCol', 4); this.w = attr('aW', 2); // width, beam share
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uNow: { value: 0 } },
      vertexShader: `
        attribute vec3 aTail, aHead; attribute vec4 aCol; attribute vec2 aW;
        varying vec2 vUv; varying vec4 vCol; varying float vBeam, vLen;
        void main() {
          vec3 a = (modelViewMatrix * vec4(aTail, 1.0)).xyz, b = (modelViewMatrix * vec4(aHead, 1.0)).xyz;
          vec3 d = b - a; float L = max(length(d), 1e-4); d /= L;
          vec3 s = cross(d, normalize(-(a + b)));
          float sl = length(s); s = sl > 1e-3 ? s / sl : vec3(1.0, 0.0, 0.0);
          // Widen along the line too, so a bolt seen end on is still a dot.
          vec3 p = mix(a - d * aW.x, b + d * aW.x, position.y) + s * position.x * aW.x;
          vUv = position.xy; vCol = aCol; vBeam = aW.y; vLen = L;
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv; varying vec4 vCol; varying float vBeam, vLen; uniform float uNow;
        void main() {
          float x = abs(vUv.x);
          float core = smoothstep(0.42, 0.0, x), skirt = exp(-x * x * 4.5) * (1.0 - x);
          float along = mix(smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.94, vUv.y), smoothstep(0.0, 0.02, vUv.y) * smoothstep(1.0, 0.98, vUv.y), vBeam);
          float flick = 1.0 - vBeam * 0.16 * (0.5 + 0.5 * sin(vUv.y * vLen * 34.0 - uNow * 55.0));
          vec3 hot = mix(vCol.rgb, vec3(1.0, 0.9, 0.72), core * 0.7);
          float a = (core * 0.85 + skirt * 0.55) * along * flick * vCol.a;
          gl_FragColor = vec4(hot * a, a * 0.12);
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
    scene.add(this.mesh);
    this.n = 0;
  }
  begin() { this.n = 0; }
  put(ax, ay, az, bx, by, bz, col, alpha, width, beam) {
    if (this.n >= MAX_B) return;
    const i = this.n++;
    this.a.setXYZ(i, ax, ay, az); this.b.setXYZ(i, bx, by, bz);
    this.c.setXYZW(i, col[0], col[1], col[2], alpha); this.w.setXY(i, width, beam);
  }
  end(now) {
    this.mat.uniforms.uNow.value = now % 100;
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) for (const a of [this.a, this.b, this.c, this.w]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}

class Shards {
  constructor(scene) {
    // A bent hull plate, not a cube: five uneven corners.
    const g = new THREE.BufferGeometry();
    const p = [[-1, 0, -0.5], [0.3, 0.12, -0.8], [1.1, -0.05, 0.2], [0.1, 0.1, 0.9], [-0.8, -0.12, 0.5], [0, 0.3, 0]];
    const f = [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 4, 5], [4, 0, 5], [0, 4, 1], [1, 4, 3], [1, 3, 2]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap(i => p[i]), 3));
    g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide, envMapIntensity: 1.6 }), MAX_S);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.live = []; this.d = new THREE.Object3D(); this.col = new THREE.Color();
  }
  add(p, v, size, life, hex) {
    if (this.live.length >= MAX_S) this.live.shift();
    this.live.push({ p: p.clone(), v: v.clone(), size, life, t: 0, hex, ax: onSphere(V()), spin: rnd(2, 9), q: new THREE.Quaternion().setFromAxisAngle(onSphere(tmp), rnd(0, 6)) });
  }
  update(dt, fx) {
    if (!this.live.length && !this.mesh.count) return;
    const dq = new THREE.Quaternion();
    this.live = this.live.filter(s => (s.t += dt) < s.life);
    this.live.forEach((s, i) => {
      s.v.multiplyScalar(Math.exp(-dt * 0.5));
      s.p.addScaledVector(s.v, dt);
      const r = s.p.length();
      if (r < 1.01) { // lands on the ice
        s.p.multiplyScalar(1.012 / r);
        if (s.v.lengthSq() > 0.02) fx.frost(s.p, 0.35);
        s.v.set(0, 0, 0); s.spin = 0; s.t = Math.max(s.t, s.life - 0.5);
      }
      s.q.premultiply(dq.setFromAxisAngle(s.ax, s.spin * dt));
      const k = s.t / s.life;
      this.d.position.copy(s.p); this.d.quaternion.copy(s.q);
      this.d.scale.setScalar(s.size * (k > 0.75 ? (1 - k) * 4 : 1));
      this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix);
      this.mesh.setColorAt(i, this.col.setHex(s.hex));
      if (s.size > 0.02 && s.t < 0.9 && Math.random() < dt * 16) fx.p.add(fx.now, s.p.x, s.p.y, s.p.z, 0, 0, 0, INK.ochre, 0.5, 0.45, s.size * 1.2, s.size * 0.4, GLOW, 1);
    });
    this.mesh.count = this.live.length;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Fx {
  constructor(scene) {
    this.scene = scene; this.now = 0; this.acts = []; this.waiting = 0; this.budget = 1;
    this.p = new Particles(scene); this.b = new Bolts(scene); this.s = new Shards(scene);
    // Always in the scene at zero power: adding lights later would recompile every material.
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffb070, 0, 2.6, 1.8); scene.add(l); return { l, t: 1, life: 1, power: 0 }; });
    this.onSound = () => {}; this.onKick = () => {};
  }
  setScale(px) { this.p.mat.uniforms.uScale.value = px; }
  count(n) { return Math.max(1, Math.round(n * this.budget)); }

  // ---- building blocks ----
  glow(p, col, size, life, alpha = 0.8) { this.p.add(this.now, p.x, p.y, p.z, 0, 0, 0, col, alpha, life, size, size * 1.35, GLOW, 1); }
  ring(p, col, size, life, alpha = 0.75) { this.p.add(this.now, p.x, p.y, p.z, 0, 0, 0, col, alpha, life, size * 0.12, size, RING, 0.9); }
  light(p, hex, power, life) {
    const s = this.lights.reduce((a, b) => (a.power * (1 - a.t / a.life) <= b.power * (1 - b.t / b.life) ? a : b));
    s.l.position.copy(p); s.l.color.setHex(hex); s.power = power; s.t = 0; s.life = life;
  }
  sparks(p, dir, n, speed, col, { spread = 0.8, life = 0.55, size = 0.022 } = {}) {
    for (let i = this.count(n); i > 0; i--) {
      onSphere(tmp).multiplyScalar(spread); if (dir) tmp.add(dir); tmp.normalize().multiplyScalar(speed * rnd(0.35, 1.15));
      this.p.add(this.now, p.x, p.y, p.z, tmp.x, tmp.y, tmp.z, col, 1, life * rnd(0.5, 1.2), size * rnd(0.7, 1.3), size * 0.3, SPARK, 0.95, 2.6);
    }
  }
  smoke(p, n, size, life, { col = INK.smoke, speed = 0.12, alpha = 0.5, jitter = 0.4 } = {}) {
    for (let i = this.count(n); i > 0; i--) {
      onSphere(tmp).multiplyScalar(speed * rnd(0.3, 1.2)); onSphere(tmp2).multiplyScalar(size * jitter);
      this.p.add(this.now, p.x + tmp2.x, p.y + tmp2.y, p.z + tmp2.z, tmp.x, tmp.y, tmp.z, col, alpha, life * rnd(0.7, 1.25), size * rnd(0.4, 0.7), size * rnd(1.2, 1.9), SMOKE, 0, 1.4);
    }
  }
  // Ice thrown up from the surface: a low cone of vapour and glitter.
  frost(p, k = 1) {
    const up = V().copy(p).normalize();
    for (let i = this.count(14 * k); i > 0; i--) {
      onSphere(tmp).multiplyScalar(0.55).add(up).normalize().multiplyScalar(rnd(0.15, 0.62) * (0.6 + 0.4 * k));
      this.p.add(this.now, p.x, p.y, p.z, tmp.x, tmp.y, tmp.z, INK.frost, 0.5, rnd(0.6, 1.3), 0.03, 0.12 * (0.5 + k * 0.5), SMOKE, 0.25, 2.2);
    }
    this.sparks(p, up, 7 * k, 0.8, INK.ice, { spread: 0.7, life: 0.7, size: 0.014 });
  }

  // ---- things that fly ----
  later(delay, fn) { this.waiting++; this.acts.push({ kind: 'timer', t: 0, life: delay, fn }); }
  // aim: () => Vector3, so a shot that will hit follows a ship that moves.
  shot(A, aim, o) { this.acts.push({ kind: 'shot', t: -(o.delay || 0), life: o.life, A: A.clone(), aim, prev: null, ...o }); }
  beam(from, aim, o) { this.acts.push({ kind: 'beam', t: -(o.delay || 0), life: o.life, from, aim, ...o }); }

  muzzle(p, dir, col, size) {
    this.glow(p, col, size, 0.1, 0.95);
    this.p.add(this.now, p.x, p.y, p.z, dir.x * 0.5, dir.y * 0.5, dir.z * 0.5, INK.hot, 0.9, 0.07, size * 0.5, size * 0.3, GLOW, 1);
  }

  hit(p, dir, side, size, { heavy = false } = {}) {
    const col = side ? INK.crimson : INK.amber, back = dir ? tmp2.copy(dir).multiplyScalar(-1).clone() : null;
    this.glow(p, INK.hot, size * 1.1, 0.13, 0.95); this.glow(p, col, size * 2.1, 0.28, 0.6);
    this.sparks(p, back, heavy ? 16 : 7, heavy ? 1.5 : 1.05, side ? INK.rose : INK.hot, { size: heavy ? 0.024 : 0.018 });
    if (heavy) { this.ring(p, col, size * 3.2, 0.34, 0.6); this.smoke(p, 4, size * 1.1, 0.8); }
  }

  // One attack. A: muzzle, aim(): live target point, hit: lands or goes wide.
  attack(style, A, aim, side, hit, onImpact, { surface = false, tint = null, single = false } = {}) {
    const B0 = aim(), dir = V().subVectors(B0, A), dist = Math.max(0.05, dir.length()); dir.normalize();
    const cross = V().crossVectors(dir, A).normalize();
    // A miss keeps going past the ship and burns out behind it.
    let target = aim;
    if (!hit) {
      const wide = B0.clone().addScaledVector(cross, rnd(0.09, 0.17) * (Math.random() < 0.5 ? -1 : 1)).addScaledVector(V().copy(A).normalize(), rnd(-0.03, 0.12)).addScaledVector(dir, 0.75);
      target = () => wide;
    }
    const warm = side ? INK.crimson : tint || INK.amber;
    const land = (delay, size, heavy) => this.later(delay, () => {
      if (hit) {
        const p = aim();
        this.hit(p, dir, side, size, { heavy });
        if (surface) this.frost(p, heavy ? 1.1 : 0.4);
        this.onSound(heavy ? 'hitHeavy' : 'hit', p, side);
      }
      onImpact && onImpact(dir);
    });
    if (style === 'corvette' || style === 'flak') {
      const life = 0.1 + dist * 0.055, n = style === 'flak' ? 4 : single ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const off = cross.clone().multiplyScalar((i % 2 ? 1 : -1) * 0.018);
        const from = A.clone().add(off);
        this.shot(from, target, { life, delay: i * 0.06, col: warm, w: 0.018, len: 0.18 });
        this.later(i * 0.06, () => this.muzzle(from, dir, warm, 0.07));
      }
      land(life + 0.06, 0.055, false);
      this.onSound(style === 'flak' ? 'flak' : 'cannon', A, side);
    } else if (style === 'destroyer') {
      const col = side ? INK.rose : tint || INK.teal, life = 0.14 + dist * 0.045;
      for (let i = 0; i < 3; i++) this.shot(A, target, { life, delay: i * 0.07, col, w: 0.028, len: 0.42 });
      this.muzzle(A, dir, col, 0.13); this.ring(A, col, 0.13, 0.2, 0.5);
      land(life + 0.07, 0.075, false);
      this.onSound('laser', A, side);
    } else if (style === 'cruiser') {
      const lift = V().copy(A).add(B0).normalize(), life = 0.62 + dist * 0.08;
      for (let i = 0; i < 4; i++) {
        const s = (i - 1.5) / 1.5;
        const ctrl = A.clone().lerp(B0, 0.42).addScaledVector(lift, 0.3 + dist * 0.16 + (i % 2) * 0.12).addScaledVector(cross, s * (0.28 + dist * 0.08));
        this.shot(A, target, { life: life + i * 0.03, delay: i * 0.08, ctrl, col: warm, w: 0.022, len: 0.1, trail: true, ease: true });
        this.later(i * 0.08, () => { this.muzzle(A, dir, warm, 0.09); this.smoke(A, 1, 0.07, 0.6); });
        if (hit && i) this.later(life + i * 0.11, () => { const p = aim().addScaledVector(onSphere(V()), 0.05); this.hit(p, dir, side, 0.06); });
      }
      land(life + 0.02, 0.11, true);
      this.onSound('missile', A, side);
    } else if (style === 'battleship') {
      const life = 0.26 + dist * 0.07;
      for (let i = 0; i < 4; i++) {
        const off = cross.clone().multiplyScalar((i - 1.5) * 0.075), from = A.clone().add(off);
        const tgt = hit ? () => aim().addScaledVector(off, 0.55) : () => target().clone().add(off);
        this.shot(from, tgt, { life, delay: i * 0.055, col: side ? INK.crimson : tint || INK.ochre, w: 0.032, len: 0.2 });
        this.later(i * 0.055, () => { this.muzzle(from, dir, warm, 0.2); this.smoke(from.clone().addScaledVector(dir, 0.05), 2, 0.11, 0.9, { alpha: 0.4 }); });
        if (hit && i) this.later(life + i * 0.055, () => this.hit(tgt(), dir, side, 0.09));
      }
      this.light(A, side ? 0xff6a5a : 0xffb060, 1.3, 0.25);
      this.onKick(0.22, dir); land(life, 0.17, true);
      this.onSound('broadside', A, side);
    } else if (style === 'titan') {
      const col = side ? INK.crimson : tint || INK.amber, charge = 0.62;
      this.acts.push({ kind: 'charge', t: 0, life: charge, A: A.clone(), col });
      this.light(A, side ? 0xff4a48 : 0xffb060, 1.6, charge + 0.3);
      this.onSound('charge', A, side);
      this.beam(A.clone(), target, { delay: charge, life: 0.75, col, w: 0.11 });
      this.later(charge, () => { this.onKick(0.65, dir); this.onSound('beam', A, side); this.glow(A, col, 0.5, 0.5, 0.8); });
      land(charge + 0.03, 0.26, true);
      if (hit) for (let i = 1; i < 6; i++) this.later(charge + i * 0.1, () => { const p = aim().addScaledVector(onSphere(V()), 0.09); this.hit(p, dir, side, 0.1); if (surface) this.frost(p, 0.6); });
    } else if (style === 'rail') {
      this.beam(A.clone(), target, { life: 0.34, col: INK.teal, w: 0.03 });
      this.muzzle(A, dir, INK.ice, 0.22); this.ring(A, INK.teal, 0.3, 0.3, 0.6);
      land(0.02, 0.13, true); this.onKick(0.07, dir);
      this.onSound('rail', A, side);
    } else land(0.1, 0.06, false);
  }

  // A ship dies. size is the hull's size on the board, vel its last drift.
  explode(p, side, size, { hull = 'destroyer', surface = false } = {}) {
    const rank = { corvette: 0, destroyer: 1, cruiser: 2, battleship: 3, titan: 4 }[hull] ?? 1;
    const col = side ? INK.crimson : INK.ochre, plate = side ? 0x4a3a42 : 0x39686a, r = 0.16 + size * 0.95;
    const blast = (q, k, shards) => {
      this.glow(q, INK.hot, r * 1.5 * k, 0.2, 1); this.glow(q, col, r * 3.1 * k, 0.55, 0.75);
      this.smoke(q, 5 + rank * 3, r * 0.9 * k, 1.5 + rank * 0.25, { speed: 0.3 * k, alpha: 0.55 });
      this.smoke(q, 3 + rank, r * 0.6 * k, 0.55, { col: INK.ember, speed: 0.42 * k, alpha: 0.75 });
      this.sparks(q, null, 16 + rank * 9, 1.0 + rank * 0.24, side ? INK.rose : INK.hot, { life: 0.95, size: 0.021 });
      for (let i = this.count(shards); i > 0; i--) {
        onSphere(tmp).multiplyScalar(rnd(0.14, 0.62) * (0.8 + rank * 0.1));
        this.s.add(q, tmp, rnd(0.012, 0.03 + rank * 0.009), rnd(1.4, 3), Math.random() < 0.3 ? 0xb8a990 : plate);
      }
    };
    const near = k => p.clone().addScaledVector(onSphere(V()), size * k);
    if (rank >= 3) {
      // Big hulls cook off along their length before the reactor goes.
      const n = rank === 4 ? 9 : 5, gap = rank === 4 ? 0.13 : 0.1;
      for (let i = 0; i < n; i++) this.later(i * gap, () => { const q = near(0.7); this.glow(q, INK.hot, 0.2, 0.16, 1); this.glow(q, col, 0.36, 0.32, 0.7); this.sparks(q, null, 8, 0.8, INK.hot); this.smoke(q, 2, 0.16, 0.8); this.onSound('crack', q); this.onKick(0.12); });
      this.later(n * gap + 0.12, () => {
        blast(p, 1, 20 + rank * 5);
        this.ring(p, INK.hot, r * 4.6, 0.7, 0.55); this.ring(p, col, r * 6.4, 1.2, 0.34);
        this.light(p, side ? 0xff5a4c : 0xffa050, 2.2 + rank * 0.8, 1.1); this.onKick(rank === 4 ? 1 : 0.7);
        this.onSound(rank === 4 ? 'boomTitan' : 'boomBig', p, side);
      });
      this.later(n * gap + 0.42, () => blast(near(0.4), 0.55, 6));
    } else {
      blast(p, 1, 6 + rank * 5);
      this.ring(p, col, r * 3.4, 0.5, 0.42);
      this.light(p, side ? 0xff5a4c : 0xffa050, 1.6 + rank * 1.2, 0.6); this.onKick(0.14 + rank * 0.13);
      if (rank === 2) { this.later(0.2, () => { blast(near(0.5), 0.55, 4); this.onKick(0.2); }); }
      this.onSound(rank === 2 ? 'boom' : 'boomSmall', p, side);
    }
    if (surface) this.frost(p, 1.6);
  }

  // Coming through the gate: light folds in, then the hull is there.
  gate(p) {
    this.ring(p, INK.violet, 0.75, 0.6, 0.85); this.glow(p, INK.violet, 0.55, 0.55, 0.85); this.glow(p, INK.hot, 0.16, 0.3, 0.9);
    for (let i = this.count(26); i > 0; i--) {
      onSphere(tmp).multiplyScalar(rnd(0.28, 0.5));
      this.p.add(this.now, p.x + tmp.x, p.y + tmp.y, p.z + tmp.z, -tmp.x * 2.4, -tmp.y * 2.4, -tmp.z * 2.4, Math.random() < 0.4 ? INK.hot : INK.violet, 0.9, rnd(0.3, 0.42), 0.022, 0.01, SPARK, 1);
    }
    this.light(p, 0xb694d4, 1.6, 0.6);
  }
  mend(p) { this.ring(p, INK.teal, 0.4, 0.7, 0.55); this.sparks(p, V().copy(p).normalize(), 6, 0.35, INK.teal, { life: 0.8, size: 0.018 }); }

  // True while something in flight still has to land.
  get busy() { return this.waiting > 0; }
  clear() { this.acts = []; this.waiting = 0; this.s.live = []; this.p.until = 0; for (let i = 0; i < MAX_P; i++) this.p.t.setX(i, -99); this.p.dirtyLo = 0; this.p.dirtyHi = MAX_P - 1; }

  update(dt) {
    this.now += dt;
    const acts = this.acts; this.acts = [];
    this.b.begin();
    const pathAt = (f, B, k, out) => {
      if (!f.ctrl) return out.lerpVectors(f.A, B, k);
      const i = 1 - k; return out.set(0, 0, 0).addScaledVector(f.A, i * i).addScaledVector(f.ctrl, 2 * i * k).addScaledVector(B, k * k);
    };
    const kept = [];
    for (const f of acts) {
      f.t += dt;
      const k = f.t / f.life;
      if (f.kind === 'timer') { if (k >= 1) { this.waiting--; f.fn(); } else kept.push(f); continue; }
      if (k >= 1) continue;
      kept.push(f);
      if (f.t < 0) continue;
      if (f.kind === 'shot') {
        const B = f.aim(), L = Math.max(0.2, f.A.distanceTo(B)), kk = f.ease ? k * k * (1.6 - 0.6 * k) : k;
        const h = pathAt(f, B, kk, tmp), t = pathAt(f, B, Math.max(0, kk - f.len / L), tmp2);
        this.b.put(t.x, t.y, t.z, h.x, h.y, h.z, f.col, 1, f.w, 0);
        if (f.trail) {
          f.acc = (f.acc || 0) + dt;
          while (f.acc > 0.022) { f.acc -= 0.022; this.p.add(this.now, t.x, t.y, t.z, rnd(-0.03, 0.03), rnd(-0.03, 0.03), rnd(-0.03, 0.03), INK.smoke, 0.5, rnd(0.45, 0.8), 0.05, 0.12, SMOKE, 0); }
          this.p.add(this.now, h.x, h.y, h.z, 0, 0, 0, INK.amber, 0.7, 0.07, 0.07, 0.03, GLOW, 1);
        }
      } else if (f.kind === 'beam') {
        const B = f.aim(), grow = Math.min(1, f.t / 0.06), w = f.w * grow * (1 - k * k);
        this.b.put(f.from.x, f.from.y, f.from.z, B.x, B.y, B.z, f.col, 0.95 * (1 - k * 0.5), w, 1);
        if (f.w > 0.05) this.b.put(f.from.x, f.from.y, f.from.z, B.x, B.y, B.z, f.col, 0.3 * (1 - k), w * 3, 1);
      } else if (f.kind === 'charge') {
        if (Math.random() < dt * 90) {
          onSphere(tmp).multiplyScalar(rnd(0.2, 0.42));
          this.p.add(this.now, f.A.x + tmp.x, f.A.y + tmp.y, f.A.z + tmp.z, -tmp.x * 3, -tmp.y * 3, -tmp.z * 3, f.col, 0.95, 0.32, 0.024, 0.01, SPARK, 1);
        }
        this.p.add(this.now, f.A.x, f.A.y, f.A.z, 0, 0, 0, f.col, 0.18 + 0.3 * k, 0.09, 0.1 + 0.3 * k, 0.08 + 0.26 * k, GLOW, 1);
      }
    }
    this.acts = kept.concat(this.acts);
    this.b.end(this.now);
    this.s.update(dt, this);
    this.p.flush(this.now);
    for (const s of this.lights) { s.t = Math.min(s.life, s.t + dt); const k = 1 - s.t / s.life; s.l.intensity = s.power * 0.5 * k * k; }
  }
}
