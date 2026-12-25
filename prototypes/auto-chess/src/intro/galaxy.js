// The first shot of a run: one move from the whole galaxy down to one sun, past
// Earth and out to Saturn. It has a scene of its own, in one space throughout.
// The sun is the origin, Saturn is the size it is in the game (radius 20) and
// the galaxy is four million across the radius. The lens closes on Saturn by
// tens, so every scale passes at the same stately rate, and what streams by is
// scattered by tens as well.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = 4e6, SAT = V(1400, 0, 0), TWIST = 3.1, SUN_R = 0.56, SUN_TH = TWIST * Math.log(SUN_R);
// Seconds into the shot and how far there is still to go.
const KEYS = {
  full: [[0, 3.3 * R], [2, 2.85 * R], [3.7, 9e4], [5.0, 1480], [5.8, 1125], [6.8, 500], [8.2, 165], [9, 54]],
  short: [[0, 3.1 * R], [0.55, 2.6 * R], [1.45, 9e4], [2.0, 1500], [2.38, 1120], [2.75, 540], [3.12, 180], [3.4, 54]],
};
const END = V(SAT.x - 4, 15, 13); // what the lens closes on: past Saturn's shoulder, over the rings
const clamp = x => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lcg = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const LIGHT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// A smooth curve through the keys that never turns back.
function curve(keys) {
  const x = keys.map(k => k[0]), y = keys.map(k => Math.log(k[1])), n = x.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] * 0.6 : i === n - 1 ? d[n - 2] * 1.25 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    t = Math.max(x[0], Math.min(x[n - 1], t)); let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, a = s * s, b = a * s;
    return Math.exp((2 * b - 3 * a + 1) * y[i] + (b - 2 * a + s) * h * m[i] + (3 * a - 2 * b) * y[i + 1] + (b - a) * h * m[i + 1]);
  };
}

// Four kinds of cloud in one small tiling picture: broad, broad, threads, grain.
function noiseTexture() {
  const N = 256, r = lcg(41), out = new Uint8Array(N * N * 4), f = [0, 1, 2].map(() => new Float32Array(N * N));
  for (let c = 0; c < 3; c++) for (let o = 0, amp = 0.5; o < 6; o++, amp *= 0.55) {
    const g = 4 << o, cell = Float32Array.from({ length: g * g }, r);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let u = x * g / N, v = y * g / N; const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      const i1 = (i + 1) % g, j1 = (j + 1) % g, n = (cell[j * g + i] * (1 - u) + cell[j * g + i1] * u) * (1 - v) + (cell[j1 * g + i] * (1 - u) + cell[j1 * g + i1] * u) * v;
      f[c][y * N + x] += amp * (c === 2 ? 1 - Math.abs(2 * n - 1) * 1.6 : n * 2 - 1);
    }
  }
  for (let i = 0; i < N * N; i++) { out[i * 4] = 255 * clamp(0.5 + f[0][i] * 0.75); out[i * 4 + 1] = 255 * clamp(0.5 + f[1][i] * 0.75); out[i * 4 + 2] = 255 * clamp(f[2][i] * 1.1 - 0.05); out[i * 4 + 3] = 255 * r() ** 5; }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export class Galaxy {
  constructor(view) {
    this.view = view; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x030305);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1e9);
    this.t = 0; this.len = 9; this.curves = { full: curve(KEYS.full), short: curve(KEYS.short) }; this.dist = this.curves.full; this.pace = 1; this.fit = 1;
    this.size = new THREE.Vector2(); this.was = V(); this.look = V(); this.up = V(); this.tmp = V();
    this.quad = new THREE.PlaneGeometry(2, 2);
    this.u = { uT: { value: 0 }, uPx: { value: 1 }, uK: { value: 1 }, uNoise: { value: noiseTexture() }, uRes: { value: this.size }, uMove: { value: V() } };
    this.placeGalaxy();
    this.buildSky(); this.buildFar(); this.buildDisc(); this.buildBulge(); this.buildStars(); this.buildClouds(); this.buildStream();
    this.buildSun(); this.buildOrbits(); this.buildPlanets(); this.buildSaturn(); this.buildGrade();
  }
  add(geometry, order, uniforms, vertexShader, fragmentShader, opts = LIGHT, Kind = THREE.Mesh, parent = this.scene) {
    const o = new Kind(geometry, new THREE.ShaderMaterial({ uniforms: { ...this.u, ...uniforms }, vertexShader, fragmentShader, ...opts }));
    o.frustumCulled = false; o.renderOrder = order; parent.add(o);
    return o;
  }

  // The way in. dir: from what the lens closes on, back to the lens.
  way(L, out) {
    const high = ss(Math.log(2200), Math.log(6e4), Math.log(L));
    return out.set(-1, 0.05 + 0.41 * high, 0.095 - 0.32 * high).normalize();
  }
  // The galaxy leans away from the first lens, with the sun's arm on the near side.
  placeGalaxy() {
    const back = this.way(9e9, V()), right = V(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right);
    const lean = 0.86, roll = 0.55, n = back.clone().multiplyScalar(Math.cos(lean)).addScaledVector(up, Math.sin(lean) * Math.cos(roll)).addScaledVector(right, Math.sin(lean) * Math.sin(roll));
    const s = right.clone().multiplyScalar(0.62).addScaledVector(up, -0.62); s.addScaledVector(n, -s.dot(n)).normalize(); // middle to sun
    const q = n.clone().cross(s), c = Math.cos(SUN_TH), d = Math.sin(SUN_TH);
    const e1 = s.clone().multiplyScalar(c).addScaledVector(q, -d), e2 = s.clone().multiplyScalar(d).addScaledVector(q, c);
    this.mid = s.clone().multiplyScalar(-SUN_R * R);
    this.gal = new THREE.Group(); this.gal.position.copy(this.mid); this.gal.scale.setScalar(R);
    this.gal.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, n)); // the disc is x and y, n is z
    this.rest = this.gal.quaternion.clone(); this.spin = new THREE.Quaternion(); this.scene.add(this.gal);
  }

  // The game's own sky, which the next shot opens under.
  buildSky() {
    this.sky = this.add(new THREE.SphereGeometry(100, 32, 20), 0, { uMap: { value: this.view.envTex.sky } },
      'varying vec2 vUv; void main() { vUv = uv; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      `varying vec2 vUv; uniform sampler2D uMap; uniform float uK;
      void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uK, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { side: THREE.BackSide, depthWrite: false, depthTest: false });
    this.sky.material.uniforms.uK = { value: 0 };
  }
  // Stars too far off ever to move, and five other galaxies.
  buildFar() {
    const r = lcg(7), n = 2600, pos = new Float32Array(n * 3), dat = new Float32Array(n * 4), tint = [[0.95, 0.89, 0.78], [0.92, 0.77, 0.59], [0.78, 0.88, 0.92], [0.87, 0.77, 0.8]], col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - u * u), b = r();
      pos.set([s * Math.cos(a), u, s * Math.sin(a)], i * 3); col.set(tint[Math.floor(r() * 4)], i * 3);
      dat.set(b < 0.82 ? [1.4 + r() * 0.9, 0.2 + r() * 0.4, 0, 0] : b < 0.99 ? [2 + r() * 1.2, 0.35 + r() * 0.35, 0, 0] : [4 + r() * 2, 0.8, 0, 0], i * 4);
    }
    // Placed by hand on the first picture: right, up, size, lean, how flat.
    const back = this.way(9e9, V()), right = V(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right);
    [[0.13, 0.37, 44, 0.6, 3], [-0.16, 0.30, 24, 2.2, 1.6], [-0.12, -0.27, 30, 1.1, 3.6], [0.50, 0.12, 40, 2.6, 2.4], [-0.55, -0.1, 30, 0.3, 3]].forEach(([x, y, size, lean, flat], i) => {
      const p = this.mid.clone().addScaledVector(back, -3.3 * R).normalize().addScaledVector(right, x).addScaledVector(up, y).normalize();
      pos.set([p.x, p.y, p.z], i * 3); dat.set([size, 1, lean, flat], i * 4); col.set(i % 2 ? [0.72, 0.80, 0.92] : [0.98, 0.82, 0.64], i * 3);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4));
    this.add(g, 1, {}, `attribute vec3 aCol; attribute vec4 aDat; uniform float uPx; varying vec3 vC; varying vec2 vL;
      void main() { vC = aCol * aDat.y; vL = aDat.zw; gl_PointSize = aDat.x * uPx; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }`,
      `varying vec3 vC; varying vec2 vL;
      void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float k;
        if (vL.y > 0.0) { float c = cos(vL.x), s = sin(vL.x); p = vec2(c * p.x + s * p.y, (c * p.y - s * p.x) * vL.y); float r = length(p); k = (0.75 * exp(-r * r * 60.0) + 0.45 * exp(-r * 4.5)) * smoothstep(1.0, 0.6, r); }
        else k = smoothstep(1.0, 0.1, length(p));
        gl_FragColor = vec4(vC * k, 0.0); }`, { ...LIGHT, depthFunc: THREE.LessEqualDepth }, THREE.Points);
  }

  // The painted disc: light laid along the arms, with dust that hides what is behind it.
  buildDisc() {
    this.disc = this.add(new THREE.PlaneGeometry(2.5, 2.5), 2, { uK: { value: 1 } },
      'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      `varying vec2 vP; uniform sampler2D uNoise; uniform float uK;
      vec2 q, qx, qy;
      vec4 along(float n, float m, vec2 o) { vec2 s = vec2(n / 6.283185, m); return textureGrad(uNoise, q * s + o, qx * s, qy * s); }
      void main() {
        float r = length(vP); if (r > 1.24) discard;
        // Straightened out along the arms, so that noise is drawn out into threads.
        float a = atan(vP.y, vP.x), l = log(max(r, 0.02)), w = ${TWIST.toFixed(3)} * log(sqrt(r * r + 0.018));
        q = vec2(a - w, l); qx = dFdx(q); qy = dFdy(q);
        qx.x -= 6.283185 * floor(qx.x / 6.283185 + 0.5); qy.x -= 6.283185 * floor(qy.x / 6.283185 + 0.5);
        vec4 broad = along(3.0, 0.9, vec2(0.0)), mid = along(9.0, 1.3, vec2(0.3, 0.1)), fine = along(26.0, 2.6, vec2(0.1, 0.6));
        vec4 flat1 = texture2D(uNoise, vP * 2.3), flat2 = texture2D(uNoise, vP * 7.0 + 0.4);
        float ph = q.x + (broad.r - 0.5) * 1.1 + (flat1.g - 0.5) * 0.7;
        float c2 = 0.5 + 0.5 * cos(2.0 * ph), arm = pow(c2, 3.0), lesser = pow(0.5 - 0.5 * cos(2.0 * ph + 0.5), 5.0) * smoothstep(0.24, 0.5, r);
        float edge = smoothstep(1.2, 0.55, r + (broad.g - 0.5) * 0.4) * smoothstep(1.24, 1.0, r);
        float thread = 0.55 + 0.75 * mid.b * mid.r + 0.7 * fine.b * fine.g;
        float light = (0.13 + 0.95 * arm + 0.50 * lesser) * thread * (0.55 + 0.9 * flat1.r);
        // Dust lies on the inner edge of each arm, and in torn threads across it.
        float lane = pow(0.5 + 0.5 * cos(2.0 * ph - 1.15), 7.0), tear = smoothstep(0.42, 0.82, mid.g * 0.65 + fine.b * 0.5);
        float dust = clamp(lane * (0.35 + 0.9 * fine.r) * 1.15 + tear * 0.55 * (0.3 + arm), 0.0, 0.92) * smoothstep(0.07, 0.2, r) * edge;
        vec3 gold = vec3(1.0, 0.79, 0.50), ivory = vec3(0.94, 0.78, 0.64), teal = vec3(0.40, 0.68, 0.80), violet = vec3(0.54, 0.33, 0.62);
        vec3 col = mix(gold, ivory, smoothstep(0.08, 0.34, r)); col = mix(col, teal, smoothstep(0.32, 0.8, r + (flat1.g - 0.5) * 0.5) * 0.85); col = mix(col, violet, (1.0 - arm) * smoothstep(0.2, 0.55, r) * 0.6);
        float fall = 0.56 + 1.0 * exp(-r * 5.0);
        vec3 e = col * light * fall * edge * 2.3;
        // Knots where stars are being made.
        float knot = smoothstep(0.60, 0.82, flat2.r * 0.62 + mid.b * 0.45) * (arm + 0.5 * lesser) * smoothstep(0.2, 0.38, r) * edge;
        e += mix(vec3(0.86, 0.36, 0.46), vec3(0.58, 0.36, 0.82), smoothstep(0.35, 0.65, flat1.g)) * knot * 0.95;
        e += vec3(0.85, 0.93, 1.0) * flat2.a * fine.a * arm * edge * 0.9; // stars too small to tell apart
        // The bar and the middle.
        vec2 b = vec2(cos(-0.55) * vP.x - sin(-0.55) * vP.y, sin(-0.55) * vP.x + cos(-0.55) * vP.y);
        float bar = exp(-pow(length(b * vec2(1.0, 2.9)) / 0.17, 2.0)), core = exp(-r * 13.0);
        e = e * (1.0 - dust) + vec3(1.0, 0.80, 0.52) * bar * (0.50 + 0.3 * flat2.r) + vec3(1.0, 0.90, 0.72) * core * 0.55 + vec3(0.9, 0.58, 0.34) * exp(-r * 6.0) * 0.30 * (1.0 - dust);
        e = (1.0 - exp(-e * 1.25)) * 0.96; // paint, which never quite burns out
        // One piece of a far arm is out. Nothing here says why.
        float out1 = abs(mod(a - ${(SUN_TH + Math.PI + 0.12).toFixed(4)} + 3.14159, 6.283185) - 3.14159);
        float gone = 1.0 - smoothstep(0.55, 1.0, length(vec2(out1 / 0.24, (r - 0.64) / 0.17)) + (flat1.g - 0.5) * 0.35);
        e *= 1.0 - 0.97 * gone;
        gl_FragColor = vec4(e, max(dust * 0.75, gone * 0.9)) * uK;
      }`, { ...LIGHT, side: THREE.DoubleSide }, THREE.Mesh, this.gal);
  }
  // The middle stands up out of the disc.
  buildBulge() {
    this.bulge = this.add(this.quad, 3, { uK: { value: 1 } }, `varying vec2 vP; void main() { vP = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * ${(0.62 * R).toFixed(1)}; gl_Position = projectionMatrix * mv; }`,
      `varying vec2 vP; uniform float uK;
      void main() { float r = length(vP); if (r > 1.0) discard; float e = smoothstep(1.0, 0.3, r);
        gl_FragColor = vec4((vec3(1.0, 0.91, 0.74) * 0.55 * exp(-r * r * 160.0) + vec3(1.0, 0.76, 0.46) * 0.34 * exp(-r * 8.5) + vec3(0.62, 0.36, 0.34) * 0.12 * exp(-r * 3.0)) * e, 0.0) * uK; }`, { ...LIGHT, depthTest: false }, THREE.Mesh, this.gal);
  }
  buildStars() {
    const r = lcg(1977), n = 36000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), g1 = () => (r() + r() + r() + r() - 2) * 0.87;
    for (let i = 0; i < n; i++) {
      let x, y, z, c, s = 0.95 + r() * 0.8, b = 0.12 + 0.6 * r() ** 2; const kind = r();
      if (kind < 0.10) { // the middle, a flattened ball
        const d = 0.17 * Math.pow(r(), 0.8), u = r() * 2 - 1, a = r() * 6.2832, k = Math.sqrt(1 - u * u); x = d * k * Math.cos(a) * 1.3; y = d * k * Math.sin(a); z = d * u * 0.6; c = [1, 0.80, 0.54]; b *= 0.45;
      } else {
        let d, a, out;
        do {
          d = 0.13 - Math.log(1 - r() * 0.965) * 0.29; const w = TWIST * Math.log(Math.sqrt(d * d + 0.018));
          a = kind < 0.68 ? w + (r() < 0.5 ? 0 : Math.PI) + g1() * 0.52 : kind < 0.84 ? w + Math.PI * (r() < 0.5 ? 0.42 : 1.42) + g1() * 0.45 : r() * 6.2832;
          let o = (a - SUN_TH - Math.PI - 0.12) % 6.2832; if (o > Math.PI) o -= 6.2832; if (o < -Math.PI) o += 6.2832;
          out = Math.hypot(o / 0.24, (d - 0.64) / 0.17) < 0.8;
        } while (d > 1.14 || out);
        x = Math.cos(a) * d; y = Math.sin(a) * d; z = g1() * 0.016;
        b *= 0.45 + 0.55 * clamp((d - 0.12) * 3); const young = clamp((d - 0.2) * 1.8) * (0.4 + 0.6 * r()), q = r();
        c = [1 - 0.36 * young, 0.84 + 0.04 * young, 0.62 + 0.36 * young];
        if (kind < 0.68 && q < 0.035) { c = r() < 0.6 ? [0.88, 0.36, 0.48] : [0.60, 0.38, 0.86]; s = 5 + r() * 7; b = 0.24; } // a knot of cloud
        else if (q < 0.10) { s = 2.1 + r() * 1.5; b = 0.75 + r() * 0.25; }
      }
      pos.set([x, y, z], i * 3); col.set([c[0] * b, c[1] * b, c[2] * b], i * 3); size[i] = s;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.stars = this.add(g, 4, { uK: { value: 1 } }, `attribute vec3 aCol; attribute float aSize; uniform float uPx, uK; varying vec3 vC;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = length(mv.xyz) / ${R.toFixed(1)};
        vC = aCol * smoothstep(0.004, 0.05, d) * uK; gl_PointSize = aSize * uPx * clamp(pow(3.2 / d, 0.4), 0.9, 2.6); }`,
      'varying vec3 vC; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, r), 0.0); }', LIGHT, THREE.Points, this.gal);
  }

  // Somewhere beside the way in: along it by tens, and off to one side.
  beside(r, near, far, inner, outer, out) {
    const s = near * Math.pow(far / near, r()), d = this.way(s, V()), side = V(0, 1, 0).cross(d).normalize(), up = d.clone().cross(side), a = r() * 6.2832, k = s * (inner + (outer - inner) * r());
    out.copy(d).multiplyScalar(s).addScaledVector(side, Math.cos(a) * k).addScaledVector(up, Math.sin(a) * k).add(END); return s;
  }
  buildClouds() {
    const r = lcg(64), n = 30, at = new Float32Array(n * 4), col = new Float32Array(n * 4), p = V(), T = [[0.46, 0.25, 0.30], [0.32, 0.25, 0.42], [0.20, 0.34, 0.38], [0.46, 0.34, 0.25], [0.40, 0.25, 0.36]];
    for (let i = 0; i < n; i++) { const s = this.beside(r, 1.6e4, 1.5e6, 0.16, 0.62, p); at.set([p.x, p.y, p.z, s * (0.22 + r() * 0.30)], i * 4); col.set([...T[i % 5], r() * 6.28], i * 4); }
    const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.instanceCount = n;
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
    this.clouds = this.add(g, 5, { uK: { value: 1 } }, `attribute vec4 aAt, aCol; uniform float uK; varying vec2 vP; varying vec4 vC; varying float vS;
      void main() { vP = position.xy; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); float z = -mv.z / aAt.w, c = cos(aCol.w), s = sin(aCol.w); vS = aCol.w;
        // Gone before it is close enough to cover the lens, and no quad at all once it is.
        vC = vec4(aCol.rgb, uK * smoothstep(0.9, 2.4, z) * smoothstep(60.0, 14.0, z)); mv.xy += mat2(c, s, -s, c) * position.xy * vec2(1.35, 0.85) * aAt.w * step(0.004, vC.a); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 vP; varying vec4 vC; varying float vS; uniform sampler2D uNoise;
      void main() { float r = length(vP); if (r > 1.0) discard; vec4 a = texture2D(uNoise, vP * 0.23 + vS), b = texture2D(uNoise, vP * 0.6 + a.rg * 0.22 + vS * 3.1);
        float d = smoothstep(0.30, 0.95, a.r * 0.7 + b.g * 0.55 - r * 0.42) * smoothstep(1.0, 0.55, r), dark = smoothstep(0.5, 0.8, b.b * 0.7 + a.g * 0.3) * d;
        vec3 c = vC.rgb * (d * 0.55 + d * d * 0.9 * b.b) * (1.0 - dark * 0.75) + vec3(0.95, 0.80, 0.66) * pow(d, 4.0) * 0.35 * b.r;
        gl_FragColor = vec4(c, d * 0.35 + dark * 0.45) * vC.a; }`, { ...LIGHT, depthTest: false });
  }
  // Stars passed on the way. Each is drawn from where it is to where it was a moment ago.
  buildStream() {
    const r = lcg(5), n = 6000, at = new Float32Array(n * 4), col = new Float32Array(n * 3), p = V();
    for (let i = 0; i < n; i++) { const mote = i > 5200, s = mote ? this.beside(r, 240, 5e3, 0.03, 0.5, p) : this.beside(r, 5e3, 2.4e6, 0.012, r() < 0.5 ? 0.35 : 1.1, p), q = r(), b = (0.35 + 0.65 * r() * r()) * (mote ? 0.45 : 1); // the last are ice and dust between the planets
      at.set([p.x, p.y, p.z, s * (q < 0.03 ? 0.0028 : 0.0009)], i * 4); const c = q < 0.45 ? [0.98, 0.86, 0.68] : q < 0.8 ? [0.74, 0.88, 0.95] : [0.90, 0.70, 0.76]; col.set(c.map(x => x * b), i * 3); }
    const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.instanceCount = n;
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    this.stream = this.add(g, 6, { uK: { value: 1 } }, `attribute vec4 aAt; attribute vec3 aCol; uniform vec3 uMove; uniform vec2 uRes; uniform float uPx, uK; varying vec3 vC; varying vec2 vP; varying float vL;
      void main() { vec4 m = viewMatrix * vec4(aAt.xyz, 1.0), h = viewMatrix * vec4(aAt.xyz + uMove, 1.0); float d = -m.z; vP = position.xy; vL = 0.0; vC = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        if (d < aAt.w * 2.0 || uK < 0.01) return;
        vec4 a = projectionMatrix * m, b = projectionMatrix * h; vec2 A = a.xy / a.w * uRes * 0.5, B = b.xy / b.w * uRes * 0.5, t = A - B; float len = length(t); t = len > 0.01 ? t / len : vec2(1.0, 0.0);
        len = min(len, uRes.y * 0.35); float wide = clamp(aAt.w / d * uRes.y * 0.9, 1.0 * uPx, 5.0 * uPx);
        vec2 o = A - t * len * 0.5 + t * position.x * (len * 0.5 + wide) + vec2(-t.y, t.x) * position.y * wide; vL = len / wide;
        gl_Position = vec4(o / (uRes * 0.5) * a.w, a.z, a.w); vC = aCol * uK * smoothstep(0.0012, 0.006, aAt.w / d * 4.0) * (0.45 + 0.55 / (1.0 + vL * 0.06)); }`,
      `varying vec3 vC; varying vec2 vP; varying float vL;
      void main() { float k = smoothstep(1.0, 0.0, abs(vP.y)) * (vL > 1.5 ? smoothstep(-1.0, 0.9, vP.x) * smoothstep(1.0, 0.94, vP.x) : smoothstep(1.0, 0.0, abs(vP.x))); gl_FragColor = vec4(vC * k, 0.0); }`);
  }

  buildSun() {
    this.sun = this.add(this.quad, 8, { uK: { value: 0 }, uSize: { value: 1 }, uDisc: { value: 0.03 } }, 'uniform float uSize; varying vec2 vP; void main() { vP = position.xy; vec4 mv = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }',
      `varying vec2 vP; uniform float uK, uT, uDisc; uniform sampler2D uNoise;
      void main() { float r = length(vP); if (r > 1.0) discard; float a = atan(vP.y, vP.x) / 6.283185, e = smoothstep(1.0, 0.25, r);
        float rays = pow(textureLod(uNoise, vec2(a * 2.0, uT * 0.01), 2.0).r * textureLod(uNoise, vec2(a * 5.0, 0.4), 1.0).g * 2.0, 3.0) * exp(-r * 5.0);
        float disc = smoothstep(uDisc * 1.12, uDisc * 0.9, r), halo = 0.0016 / (r * r + 0.0016) * 0.9 + 0.24 * exp(-r * 6.0);
        gl_FragColor = vec4((vec3(1.0, 0.96, 0.86) * disc + vec3(1.0, 0.78, 0.50) * halo * e + vec3(0.95, 0.60, 0.34) * rays * e * 0.4) * uK, 0.0); }`);
  }
  // Orbits, all drawn by one flat sheet: always about a pixel wide, like ruled ink.
  buildOrbits() {
    const g = new THREE.PlaneGeometry(4400, 4400); g.rotateX(-Math.PI / 2);
    this.orbits = this.add(g, 7, { uK: { value: 0 } }, 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      `varying vec3 vP; uniform sampler2D uNoise; uniform float uK, uPx;
      float ring(float r, float w, float R0) { return smoothstep(1.5, 0.35, abs(r - R0) / w); }
      void main() { float r = length(vP.xz), w = fwidth(r) * max(1.0, uPx * 0.75), k = 0.0; if (r > 2150.0) discard;
        k = max(max(ring(r, w, 90.0), ring(r, w, 175.0)), max(ring(r, w, 430.0) * 0.8, ring(r, w, 760.0))); k = max(k, max(ring(r, w, 1400.0), ring(r, w, 2100.0) * 0.6));
        float e = ring(r, w * 1.15, 290.0), ink = 0.55 + 0.6 * texture2D(uNoise, vP.xz * 0.0011).r;
        vec3 c = vec3(0.80, 0.68, 0.50) * k * 0.42 + vec3(0.50, 0.74, 0.86) * e * 0.62;
        float far = distance(cameraPosition, vP); c *= ink * uK * smoothstep(20.0, 140.0, far) * smoothstep(60.0, 190.0, distance(vP, vec3(${SAT.x}.0, 0.0, 0.0)));
        gl_FragColor = vec4(c, 0.0); }`, { ...LIGHT, side: THREE.DoubleSide });
  }
  buildPlanets() {
    // Where, how big, colour, kind (1: Earth, 2: banded).
    const P = [[-60, 0, -67, 1.6, 0.62, 0.55, 0.48, 0], [96, 0, -146, 3, 0.92, 0.80, 0.58, 0], [284, 0, 80, 3.3, 0.30, 0.55, 0.86, 1], [289, 1.6, 71, 0.9, 0.72, 0.70, 0.66, 0], [418, 0, -100, 2.4, 0.74, 0.38, 0.24, 0], [742, 0, -165, 15, 0.66, 0.55, 0.46, 2], [1700, 0, -1230, 9, 0.55, 0.78, 0.80, 0]];
    this.glance = V(284, 0, 80).sub(this.way(1235, V()).multiplyScalar(1235).add(END)).normalize(); // where Earth is as it goes by
    const at = new Float32Array(P.length * 4), col = new Float32Array(P.length * 4); P.forEach((p, i) => { at.set(p.slice(0, 4), i * 4); col.set(p.slice(4), i * 4); });
    const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.instanceCount = P.length;
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
    this.planets = this.add(g, 9, { uK: { value: 0 } }, `attribute vec4 aAt, aCol; uniform vec2 uRes; uniform float uPx; varying vec2 vP; varying vec4 vC; varying vec3 vSun; varying float vB;
      void main() { vP = position.xy * 4.0; vC = aCol; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); vSun = normalize(mat3(viewMatrix) * -aAt.xyz);
        // Never smaller than a point of light, or it would flicker in and out.
        float px = aAt.w * projectionMatrix[1][1] * uRes.y * 0.5 / max(1.0, -mv.z), least = (aCol.w == 1.0 ? 2.1 : 1.1) * uPx; vB = smoothstep(least * 2.5, least, px); mv.xy += position.xy * 4.0 * aAt.w * max(1.0, least / px); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 vP; varying vec4 vC; varying vec3 vSun; varying float vB; uniform sampler2D uNoise; uniform float uK, uT;
      void main() { float r = length(vP), aa = fwidth(r), in1 = smoothstep(1.0 + aa, 1.0 - aa, r); vec3 n = vec3(vP, sqrt(max(0.0, 1.0 - r * r))); float day = smoothstep(-0.15, 0.7, dot(n, vSun)); vec3 c = vC.rgb;
        if (vC.w > 1.5) c *= 0.72 + 0.5 * texture2D(uNoise, vec2(vP.x * 0.04, vP.y * 0.5 + vP.x * 0.05)).r;
        else if (vC.w > 0.5) { vec4 t = texture2D(uNoise, vP * 0.16 + 0.31), s = texture2D(uNoise, vP * vec2(0.22, 0.42) + t.rg * 0.12 + uT * 0.004); c = mix(vec3(0.10, 0.27, 0.52), vec3(0.42, 0.44, 0.30), smoothstep(0.54, 0.62, t.r)); c = mix(c, vec3(0.92, 0.95, 0.97), smoothstep(0.46, 0.75, s.g * 0.6 + s.b * 0.4)); c += vec3(0.25, 0.5, 0.8) * pow(1.0 - n.z, 2.5); }
        c = mix(c * (0.03 + 1.05 * day), vC.rgb * 1.35 + 0.15, vB) * in1;
        float glow = vC.w == 1.0 ? 0.62 : 0.14; c += (vC.w == 1.0 ? vec3(0.36, 0.62, 0.95) : vC.rgb) * glow * exp(-max(0.0, r - 0.95) * 1.9) * (1.0 - in1) * smoothstep(4.0, 2.2, r);
        gl_FragColor = vec4(c, in1) * uK; }`);
  }
  // The game's own Saturn: the same shapes and pictures, with materials of its own.
  buildSaturn() {
    const from = this.view.saturn, sat = this.saturn = new THREE.Group(); sat.position.copy(SAT); sat.rotation.copy(from.rotation); this.scene.add(sat);
    this.satLook = from.children.map((o, i) => {
      const m = o.material.clone();
      for (const k in m.uniforms) { const v = o.material.uniforms[k].value; if (v && v.isTexture) m.uniforms[k].value = v; } // shared, not copied
      for (const k of ['uPos', 'uSatPos']) if (m.uniforms[k]) m.uniforms[k].value.copy(SAT);
      const c = new THREE.Mesh(o.geometry, m); c.rotation.copy(o.rotation); c.renderOrder = 10 + i; c.frustumCulled = false; sat.add(c); return c;
    });
  }
  // Vignette, grain, and the warm bloom that hides the cut.
  buildGrade() {
    this.grade = this.add(this.quad, 20, { uFlash: { value: 0 }, uWarm: { value: 0 } }, 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      `varying vec2 vP; uniform sampler2D uNoise; uniform float uT, uFlash, uWarm; uniform vec2 uRes;
      void main() { float r = length(vP * vec2(0.8, 0.72)); vec4 n = texture2D(uNoise, gl_FragCoord.xy / 256.0 + fract(uT * vec2(7.3, 5.1)));
        float grain = n.g - textureLod(uNoise, gl_FragCoord.xy / 256.0 + fract(uT * vec2(7.3, 5.1)), 3.0).g;
        float dark = 0.42 * smoothstep(0.45, 1.15, r) + max(0.0, -grain) * 0.6; vec3 c = vec3(0.14, 0.125, 0.115) * max(0.0, grain);
        c += vec3(0.85, 0.55, 0.28) * uWarm * exp(-r * r * 2.2) * 0.5;
        float f = clamp(uFlash * (1.75 - 0.6 * r), 0.0, 1.0); gl_FragColor = vec4(mix(c, vec3(0.985, 0.915, 0.765), f), mix(dark, 1.0, f)); }`, { ...LIGHT, depthTest: false });
  }

  start({ len = 9 } = {}) {
    const k = len > 6 ? 'full' : 'short'; this.len = len; this.t = 0;
    this.dist = this.curves[k]; this.pace = KEYS[k][KEYS[k].length - 1][0] / len; // in case a shot is retimed
  }
  update(t) { this.t = t; }
  end() { this.t = 0; }

  // Where the lens is at a moment.
  at(t, out) {
    const L = this.dist(t * this.pace), l = Math.log(L / R), fit = 1 + (this.fit - 1) * ss(-3, 0.5, l);
    this.way(L, out).multiplyScalar(L * fit).addScaledVector(END, 1); return L;
  }
  pose(t) {
    const c = this.camera, L = this.at(t, c.position), l = Math.log(L / R), p = c.position;
    // Eyes on the middle of the galaxy, then the sun, then Saturn, with a glance at Earth.
    const wide = ss(-1.3, 1.0, l), solar = ss(Math.log(9000), Math.log(1700), Math.log(L));
    this.look.copy(this.mid).multiplyScalar(wide).addScaledVector(END, solar);
    this.look.sub(p).normalize();
    const near = ss(1600, 1270, L) * ss(900, 1230, L); this.look.lerp(this.glance, near * 0.62).normalize();
    const roll = 0.30 * ss(-4, -0.5, l) * ss(1.3, 0, l) - 0.16 * ss(60, 700, L) * ss(9000, 1500, L);
    this.up.set(0, Math.cos(roll), Math.sin(roll)); this.look.add(p);
    // The galaxy sits a little high while the first words are up.
    c.up.copy(this.up); c.lookAt(this.look); if (wide > 0) c.rotateX(-0.055 * wide);
    this.at(t - 0.035, this.was); this.u.uMove.value.copy(p).sub(this.was);
    const turn = -0.035 * (t * this.pace); // the slow turn, about its own middle
    this.gal.quaternion.copy(this.rest).multiply(this.spin.setFromAxisAngle(this.tmp.set(0, 0, 1), turn * ss(-2.4, 0.4, l)));
    const near1 = ss(-3.5, -1.2, l);
    this.disc.material.uniforms.uK.value = near1; this.bulge.material.uniforms.uK.value = ss(-3.5, -0.8, l); this.stars.material.uniforms.uK.value = 0.08 + 0.92 * near1;
    this.sky.material.uniforms.uK.value = 1 - ss(-4.5, -0.9, l);
    this.clouds.material.uniforms.uK.value = ss(0.9, -0.9, l); this.stream.material.uniforms.uK.value = ss(1.0, -0.6, l);
    const S = this.sun.material.uniforms, far = p.length(), z = this.tmp.copy(p).negate().applyQuaternion(this.spin.copy(c.quaternion).invert()).z;
    S.uSize.value = Math.max(420, far * 0.16); S.uDisc.value = Math.max(0.012, 15 / S.uSize.value); S.uK.value = ss(-2.2, -4.2, l) * ss(-20, -520, z);
    this.orbits.material.uniforms.uK.value = ss(5e4, 9e3, L); this.planets.material.uniforms.uK.value = ss(4e4, 1e4, L); this.saturn.visible = L < 6e4;
    const left = this.len - t; this.grade.material.uniforms.uFlash.value = clamp(1.12 - left / 0.13) ** 2; this.grade.material.uniforms.uWarm.value = ss(0.7, 0.05, left) * 0.22;
    this.u.uT.value = t;
  }
  draw(renderer) {
    const cv = this.view.canvas, w = cv.clientWidth || 1, h = cv.clientHeight || 1, c = this.camera, a = w / h;
    renderer.getDrawingBufferSize(this.size); this.u.uPx.value = Math.max(1, renderer.getPixelRatio()) ** 0.75 * Math.max(0.9, Math.min(1.5, h / 844));
    this.fit = a < 0.75 ? Math.pow(0.462 / a, 0.8) : 0.74;
    this.pose(this.t);
    // The lens opens a little whenever the pace picks up.
    const rush = ss(0.4, 2.2, Math.log(Math.max(1.001, this.dist(this.t * this.pace - 0.25) / this.dist(this.t * this.pace))) * 2.2);
    c.aspect = a; c.fov = (a < 1 ? 40 + Math.min(18, (1 / a - 1) * 22) : 44) + 9 * rush; c.near = Math.max(0.5, this.dist(this.t * this.pace) * 1e-3); c.updateProjectionMatrix();
    renderer.render(this.scene, c);
  }
}
