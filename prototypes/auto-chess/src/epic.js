// The grand scale of the view: the sun, painted galaxies, the thing between
// them, ice geysers, the hunter's gate, engine fire, shockwaves and the bloom
// that ties them together. Reads the view, never the battle.
//
// Bloom without a second full-size picture: only what glows is drawn again,
// into a target about 260 lines high, with the moon in black so it still hides
// what is behind it. That is blurred and added by one quad at the end of the
// ordinary picture, which also carries the vignette and the grain.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GLOW_LAYER = 1, MAX_FLAMES = 96;
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// A quad that always faces the lens. uPos: centre, uSize: half width.
const BILLBOARD = `
  uniform vec3 uPos; uniform float uSize; varying vec2 vP;
  void main() { vP = position.xy; vec4 mv = viewMatrix * vec4(uPos, 1.0); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`;

export class Epic {
  constructor(view, sunDir, satPos) {
    this.view = view; this.scene = view.scene; this.sunDir = sunDir;
    this.t = 0; this.on = true; this.quad = new THREE.PlaneGeometry(2, 2);
    this.black = new THREE.Mesh(view.moon.geometry, moonGlow(view.envTex.moonColor, view.moonLook));
    this.black.layers.set(GLOW_LAYER); this.scene.add(this.black);
    this.buildSun(); this.buildPlates(view.envTex.plates, view.envTex.entity); this.buildGeysers(); this.buildGate(); this.buildFlames(); this.buildNovas(); this.buildGlow();
    this.scars = []; this.wave = { t: 9, p: V(), k: 0 };
  }
  // The same thing drawn again for the bloom, with a material of its own.
  twin(o, k = 1) {
    const m = o.material.clone();
    m.uniforms = { ...o.material.uniforms }; // shared, so one update serves both
    if (k !== 1) m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, `gl_FragColor *= ${k.toFixed(2)}; }`);
    const c = o.isPoints ? new THREE.Points(o.geometry, m) : new THREE.Mesh(o.geometry, m);
    c.frustumCulled = false; c.renderOrder = o.renderOrder; c.layers.set(GLOW_LAYER);
    c.onBeforeRender = () => {}; this.scene.add(c);
    (this.twins ||= []).push([o, c]);
    return c;
  }
  board(fragmentShader, uniforms, order, opts = PREMUL) {
    const m = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ uniforms: { uPos: { value: V() }, uSize: { value: 1 }, uT: { value: 0 }, ...uniforms }, vertexShader: BILLBOARD, fragmentShader, ...opts }));
    m.frustumCulled = false; m.renderOrder = order; this.scene.add(m);
    return m;
  }

  buildSun() {
    this.sun = this.board(`
      varying vec2 vP; uniform float uT; ${NOISE}
      void main() {
        float r = length(vP); if (r > 1.0) discard;
        float a = atan(vP.y, vP.x);
        float disc = smoothstep(0.052, 0.042, r);
        float halo = 0.0035 / (r * r + 0.004) + 0.10 * exp(-r * 5.0);
        float rays = pow(vnoise(vec2(a * 7.0, uT * 0.05)) * vnoise(vec2(a * 19.0 + 4.0, 2.0)), 2.0) * exp(-r * 4.2) * 0.9;
        float edge = smoothstep(1.0, 0.35, r);
        vec3 c = vec3(1.0, 0.95, 0.84) * disc + (vec3(1.0, 0.80, 0.54) * halo + vec3(0.95, 0.62, 0.36) * rays) * edge;
        gl_FragColor = vec4(c, 0.0);
      }`, {}, -1);
    this.sun.material.uniforms.uPos.value.copy(this.sunDir).multiplyScalar(170);
    this.sun.material.uniforms.uSize.value = 46;
    this.twin(this.sun, 0.8);
  }

  // Far galaxies, and what stands between them once Exposure is high.
  buildPlates(tex, entityTex) {
    const at = (dir, size, roll, u0) => {
      const g = new THREE.PlaneGeometry(size, size), m = new THREE.Matrix4(), p = V(...dir).normalize().multiplyScalar(196);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5);
      g.rotateZ(roll); m.lookAt(V(), p, V(0, 1, 0)); m.setPosition(p);
      return g.applyMatrix4(m);
    };
    const parts = [[[-.62, .46, -.75], 34, .4], [[.30, -.30, -.95], 20, 2.2], [[-.55, -.16, .90], 24, 1.2], [[.42, .62, .66], 17, 3.6], [[.70, -.55, .35], 13, 5]].map(([d, s, r]) => at(d, s, r, 0.5));
    const g = new THREE.BufferGeometry(), idx = [];
    parts.forEach((p, k) => idx.push(...[...p.index.array].map(i => i + k * 4)));
    for (const [n, k] of [['position', 3], ['uv', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(parts.flatMap(p => [...p.attributes[n].array]), k));
    g.setIndex(idx);
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
    const far = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: 0x9c93a0, ...add })); far.renderOrder = -2; far.frustumCulled = false;
    this.scene.add(far);
    this.entity = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide,
      uniforms: { uMap: { value: entityTex }, uShow: { value: 0 }, uT: { value: 0 }, uRed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D uMap; uniform float uShow, uT, uRed; ${NOISE}
        void main() {
          vec2 q = clamp(vUv + 0.004 * vec2(sin(uT * 0.21 + vUv.y * 5.0), cos(uT * 0.17 + vUv.x * 4.0)), 0.002, 0.998);
          vec3 c = texture2D(uMap, vec2(q.x * 0.5, q.y)).rgb;
          float body = texture2D(uMap, vec2(0.5 + q.x * 0.5, q.y)).r;
          // A slow light moves over the bone, so it is never lit evenly.
          float n = vnoise(vUv * 3.0 + uT * 0.07) * 0.6 + vnoise(vUv * 7.0 - uT * 0.05) * 0.4;
          float lit = mix(0.35, 1.0, smoothstep(0.25, 0.75, n));
          c *= mix(vec3(0.80, 0.86, 1.0), vec3(1.15, 0.62, 0.52), uRed);
          // The eye wakes as it comes closer.
          float eye = smoothstep(0.088, 0.02, distance(q, vec2(0.497, 0.572)));
          vec3 g = c * lit + eye * smoothstep(0.55, 0.9, uShow) * (dot(c, vec3(0.7)) + 0.05) * vec3(3.0, 1.35, 0.42) * (0.85 + 0.15 * sin(uT * 0.9));
          gl_FragColor = vec4(g * uShow * 1.15, body * uShow * 0.94); // it stands in front of the stars
        }` }));
    this.entity.renderOrder = -1.5; this.entity.frustumCulled = false; this.entity.visible = false; this.scene.add(this.entity);
    this.look = 0; this.lookAt = 0; this.placeEntity(V(-.75, -.28, -.6));
  }
  placeEntity(dir) { this.entity.position.copy(dir).normalize().multiplyScalar(185); this.entity.scale.setScalar(47); this.entity.lookAt(0, 0, 0); }

  // Ice thrown from the southern fractures: fans of streaks that turn to face the lens.
  buildGeysers() {
    const N = 13, r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), pos = [], at = [], dir = [], sz = [], idx = [];
    for (let i = 0; i < N; i++) {
      const x = ((i % 4) - 1.5) * .15 + .05 * (r() - .5), z = ((i * 5 % N) / N - .5) * .55, n = V(x, -Math.sqrt(1 - x * x - z * z), z).multiplyScalar(.985);
      const d = n.clone().normalize().add(V((r() - .5) * .55, 0, (r() - .5) * .55)).normalize(), h = .42 + 1.0 * r() * r(), w = .05 + h * (.12 + .10 * r());
      for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(a, b, 0); at.push(n.x, n.y, n.z); dir.push(d.x, d.y, d.z); sz.push(h, w, i * 3.7); }
      idx.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4));
    }
    const g = new THREE.BufferGeometry();
    for (const [n, a] of [['position', pos], ['aAt', at], ['aDir', dir], ['aS', sz]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(idx);
    this.geysers = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uSun: { value: this.sunDir }, uRed: { value: 0 } },
      vertexShader: `
        attribute vec3 aAt, aDir, aS; uniform vec3 uSun; varying vec2 vUv; varying float vSeed, vK, vLit;
        void main() {
          float y = position.y; vec3 p = aAt + aDir * aS.x * y;
          vec3 side = normalize(cross(aDir, cameraPosition - p));
          p += side * position.x * mix(0.022, aS.y * 1.5, pow(y, 0.8));
          vUv = position.xy; vSeed = aS.z;
          // Ice dust shines most with the sun behind it, and hardly at all in the moon's shadow.
          float along = dot(p, uSun); vLit = along > 0.0 ? 1.0 : smoothstep(0.88, 1.10, length(p - uSun * along));
          vK = 0.55 + 1.5 * pow(max(0.0, dot(normalize(p - cameraPosition), uSun)), 3.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv; varying float vSeed, vK, vLit; uniform float uT, uRed; ${NOISE}
        void main() {
          float x = vUv.x, y = vUv.y, t = uT * 0.32;
          float n = vnoise(vec2(x * 3.2 + vSeed, y * 1.5 - t)) * 0.45 + vnoise(vec2(x * 8.0 - vSeed, y * 2.6 - t * 1.6)) * 0.35 + vnoise(vec2(x * 19.0 + vSeed, y * 4.5 - t * 2.2)) * 0.2;
          float a = exp(-x * x * 4.2) * pow(1.0 - y, 1.7) * smoothstep(0.0, 0.05, y) * smoothstep(0.18, 0.80, n + 0.32 * (1.0 - y));
          a *= smoothstep(1.0, 0.75, abs(x)) * mix(0.50, 1.45 * vK, vLit);
          vec3 c = mix(vec3(0.42, 0.62, 0.72), vec3(0.96, 0.93, 0.86), vLit); c = mix(c, vec3(0.86, 0.40, 0.34), uRed * 0.55);
          gl_FragColor = vec4(c * a, a * 0.5);
        }` }));
    this.geysers.frustumCulled = false; this.geysers.renderOrder = 3; this.scene.add(this.geysers);
  }

  // The gate the hunter comes through: a hole with a violet storm round it.
  buildGate() {
    this.gate = this.board(`
      varying vec2 vP; uniform float uT, uOpen, uRed; ${NOISE}
      void main() {
        vec2 p = vP; p.y *= 1.12; float r = length(p); if (r > 1.0 || uOpen <= 0.0) discard;
        float R = 0.40 * uOpen, a = atan(p.y, p.x);
        float swirl = a + 1.9 / (r + 0.18) - uT * 0.9;
        vec2 q = vec2(cos(swirl), sin(swirl)) * (r * 3.4 + 0.6);
        float n = vnoise(q * 1.6 + uT * 0.12) * 0.55 + vnoise(q * 3.9 - uT * 0.2) * 0.3 + vnoise(q * 9.0) * 0.15;
        float arms = smoothstep(0.36, 0.86, n);
        float fall = exp(-max(0.0, r - R) * 5.2) * smoothstep(1.0, 0.55, r);
        float hole = smoothstep(R, R * 0.90, r);
        float rim = exp(-abs(r - R) * 46.0) * (0.75 + 0.5 * vnoise(vec2(a * 5.0, uT * 2.0)));
        vec3 dusk = mix(vec3(0.42, 0.26, 0.66), vec3(0.72, 0.16, 0.18), uRed), hot = mix(vec3(0.86, 0.74, 1.0), vec3(1.0, 0.70, 0.52), uRed);
        vec3 c = (dusk * (0.25 + 1.5 * arms) * fall + hot * (arms * arms * fall * 0.55 + rim * 1.15)) * uOpen;
        float inside = hole * uOpen;
        gl_FragColor = vec4(c * (1.0 - hole), max(inside, fall * 0.45 * uOpen));
      }`, { uOpen: { value: 0 }, uRed: { value: 0 } }, -1);
    this.gate.visible = false; this.gateState = null; this.twin(this.gate, 0.75);
  }
  openGate(p, size, life, red = 0) {
    this.gateState = { t: 0, life }; const u = this.gate.material.uniforms;
    u.uPos.value.copy(p); u.uSize.value = size; u.uRed.value = red;
  }

  // Every engine on the board in one draw call.
  buildFlames() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.fA = attr('aAt', 3); this.fB = attr('aTo', 3); this.fC = attr('aC', 4); this.fW = attr('aW', 2);
    this.flames = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
      vertexShader: `
        attribute vec3 aAt, aTo; attribute vec4 aC; attribute vec2 aW; varying vec2 vUv; varying vec4 vC; varying float vS, vEnd;
        void main() {
          vec3 a = (viewMatrix * vec4(aAt, 1.0)).xyz, b = (viewMatrix * vec4(aTo, 1.0)).xyz, d = b - a; float L = max(length(d), 1e-4); d /= L;
          vec3 s = cross(d, normalize(-a)); float sl = length(s); s = sl > 1e-3 ? s / sl : vec3(1.0, 0.0, 0.0);
          vEnd = 1.0 - sl; vUv = position.xy; vC = aC; vS = aW.y;
          vec3 p = mix(a - d * aW.x * 1.3, b, position.y) + s * position.x * aW.x * 1.6;
          p.xy += (position.y - 0.5) * vEnd * aW.x * 2.0 * vec2(s.y, -s.x);
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv; varying vec4 vC; varying float vS, vEnd; uniform float uT;
        void main() {
          float x = abs(vUv.x), y = vUv.y, w = mix(0.62, 0.10, y);
          float body = exp(-pow(x / w, 2.0) * 2.4) * pow(1.0 - y, 1.5) * smoothstep(0.0, 0.12, y);
          float core = exp(-pow(x / (w * 0.38), 2.0) * 2.4) * pow(1.0 - y, 2.6) * smoothstep(0.02, 0.14, y);
          float beads = 0.78 + 0.30 * sin(y * 30.0 - uT * 26.0 + vS) * (1.0 - y);
          vec3 c = vC.rgb * body * beads + mix(vC.rgb, vec3(1.0, 0.92, 0.78), 0.75) * core * 1.2;
          gl_FragColor = vec4(c * vC.a * smoothstep(1.0, 0.7, x), 0.0);
        }` }));
    this.flames.frustumCulled = false; this.flames.renderOrder = 5; this.scene.add(this.flames); this.twin(this.flames, 0.9);
  }
  drawFlames() {
    let n = 0; const p = V(), d = V(), q = new THREE.Quaternion();
    for (const e of this.view.ships.values()) {
      const D = e.obj.userData; if (!e.obj.visible || !D.jets) continue;
      const S = D.model.scale, burn = D.burn = (D.burn ?? .5) + ((e.state.heading || e.enter ? 1 : .42) - (D.burn ?? .5)) * .12;
      const show = 1 - e.ghost * .85; if (show < .05) continue;
      q.copy(e.obj.quaternion); d.set(0, 0, -1).applyQuaternion(q);
      for (const j of D.jets) {
        if (n >= MAX_FLAMES) break;
        p.set(j.x * S.x, j.y * S.y, j.z * S.z).applyQuaternion(q).add(e.obj.position);
        const w = j.r * D.scale, L = w * (2.4 + 7.5 * burn) * (.94 + .06 * Math.sin(this.t * 31 + n * 7)), c = D.side ? HUNTER_FIRE : OUR_FIRE;
        this.fA.setXYZ(n, p.x, p.y, p.z); this.fB.setXYZ(n, p.x + d.x * L, p.y + d.y * L, p.z + d.z * L);
        this.fC.setXYZW(n, c[0], c[1], c[2], (.55 + .55 * burn) * show); this.fW.setXY(n, w, n * 2.4); n++;
      }
    }
    this.flames.geometry.instanceCount = n; this.flames.visible = n > 0;
    if (n) for (const a of [this.fA, this.fB, this.fC, this.fW]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }

  // Two big blasts can run at once: shell, light rays and burning gas in one quad.
  buildNovas() {
    this.novas = [0, 1].map(() => {
      const m = this.board(`
        varying vec2 vP; uniform float uK, uSeed; uniform vec3 uCol; ${NOISE}
        void main() {
          float r = length(vP); if (r > 1.0) discard;
          float a = atan(vP.y, vP.x), grow = 1.0 - pow(1.0 - uK, 3.0), fade = 1.0 - uK;
          float R = 0.94 * grow;
          float shell = exp(-pow((r - R) / (0.018 + 0.05 * uK), 2.0)) * fade * (0.55 + 0.6 * vnoise(vec2(a * 6.0 + uSeed, uK * 3.0)));
          float rays = pow(vnoise(vec2(a * 9.0 + uSeed, 1.0)) * 0.6 + vnoise(vec2(a * 23.0 - uSeed, 3.0)) * 0.4, 3.0) * smoothstep(0.9 * min(1.0, uK * 7.0) + 0.02, 0.0, r) * pow(fade, 6.0) * 1.7;
          float heart = exp(-r * r * (18.0 + 60.0 * uK)) * pow(fade, 4.0) * 0.8;
          vec2 q = vP * (3.4 - 1.6 * grow) + uSeed;
          float n = vnoise(q * 2.0) * 0.5 + vnoise(q * 4.6 + n0(q)) * 0.32 + vnoise(q * 10.0) * 0.18;
          float gas = smoothstep(0.42, 0.80, n) * smoothstep(0.62 * grow + 0.05, 0.10, r) * smoothstep(0.02, 0.16, uK) * fade * fade;
          vec3 hot = vec3(1.0, 0.88, 0.66);
          vec3 c = mix(uCol, hot, 0.35) * shell * 0.75 + hot * (rays + heart) + mix(vec3(0.40, 0.14, 0.24), mix(uCol, hot, 0.4), smoothstep(0.5, 0.95, n) * fade) * gas * 0.95;
          gl_FragColor = vec4(c, gas * 0.35);
        }`.replace('void main', 'float n0(vec2 q) { return vnoise(q * 1.3) * 2.0; }\n        void main'), { uK: { value: 1 }, uSeed: { value: 0 }, uCol: { value: new THREE.Color(1, .5, .2) } }, 6);
      m.visible = false; this.twin(m, 0.35); return { m, t: 1, life: 1 };
    });
  }
  nova(p, size, life, side) {
    const s = this.novas[0].t / this.novas[0].life >= this.novas[1].t / this.novas[1].life ? this.novas[0] : this.novas[1], u = s.m.material.uniforms;
    s.t = 0; s.life = life; u.uPos.value.copy(p); u.uSize.value = size; u.uSeed.value = (this.t * 7.3) % 40; u.uCol.value.setRGB(...(side ? [.95, .22, .20] : [.95, .52, .20]));
    if (p.length() < 2.4) this.wave = { t: 0, p: p.clone().normalize(), k: Math.min(1, size / 2.6) };
  }
  // A mark burnt into the ice. It glows, cools and fills in.
  scar(p, k) {
    const n = V(p.x, p.y, p.z).normalize(), old = this.scars.find(s => s.n.distanceTo(n) < .05);
    if (old) { old.k = Math.min(1.3, old.k + k * .4); old.t = Math.min(old.t, .15); return; }
    if (this.scars.length >= 6) this.scars.shift();
    this.scars.push({ n, k, t: 0 });
  }

  // ---- bloom, vignette and grain ----
  buildGlow() {
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.rt = [new THREE.WebGLRenderTarget(4, 4), rt(), rt(), rt()];
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const vs = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.blurMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uMap: { value: null }, uD: { value: new THREE.Vector2() } }, vertexShader: vs,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uD;
        void main() { vec4 c = texture2D(uMap, vUv) * 0.227; c += (texture2D(uMap, vUv + uD * 1.385) + texture2D(uMap, vUv - uD * 1.385)) * 0.316; c += (texture2D(uMap, vUv + uD * 3.231) + texture2D(uMap, vUv - uD * 3.231)) * 0.0703; gl_FragColor = c; }` });
    this.blurScene = new THREE.Scene(); this.blurScene.matrixWorldAutoUpdate = false;
    const q = new THREE.Mesh(this.quad, this.blurMat); q.frustumCulled = false; this.blurScene.add(q);
    this.over = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ ...PREMUL, depthTest: false, vertexShader: vs,
      uniforms: { uA: { value: this.rt[0].texture }, uB: { value: this.rt[2].texture }, uOn: { value: 1 }, uT: { value: 0 }, uAsp: { value: .5 }, uRed: { value: 0 } },
      fragmentShader: `varying vec2 vUv; uniform sampler2D uA, uB; uniform float uOn, uT, uAsp, uRed; ${NOISE}
        void main() {
          vec3 c = vec3(0.0);
          if (uOn > 0.5) { c = texture2D(uA, vUv).rgb * 0.42 + texture2D(uB, vUv).rgb * 0.62; c = 1.0 - exp(-c * 0.9); }
          vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.45), 1.0);
          float v = smoothstep(0.34, 0.86, length(q)) * 0.62;
          float g = h21(gl_FragCoord.xy * 0.713 + fract(uT * 7.0) * 61.0);
          gl_FragColor = vec4(c + vec3(0.030, 0.012, 0.016) * v * uRed + (g > 0.5 ? (g - 0.5) * 0.05 : 0.0), v + (g < 0.5 ? (0.5 - g) * 0.09 : 0.0));
        }` }));
    this.over.frustumCulled = false; this.over.renderOrder = 9; this.scene.add(this.over); // under the ship tags
  }
  resize(w, h) {
    const H = 260, W = Math.max(8, Math.round(H * w / h)); this.glowH = H;
    this.rt[0].setSize(W, H); this.rt[1].setSize(W, H); this.rt[2].setSize(W >> 1, H >> 1); this.rt[3].setSize(W >> 1, H >> 1);
    this.over.material.uniforms.uAsp.value = w / h;
  }
  setBloom(on) { this.on = on; this.over.material.uniforms.uOn.value = on ? 1 : 0; }

  // Fire and bolts already on screen join the bloom.
  adopt(fx) { this.fxPts = this.twin(fx.p.pts, .8); this.fxPts.material.uniforms = { ...fx.p.mat.uniforms, uScale: { value: 1 } }; this.twin(fx.b.mesh, .85); }

  update(dt, ft, dread, phase) {
    this.t += dt; const t = this.t, v = this.view, red = Math.max(0, Math.min(1, (dread - .35) / .5));
    this.sun.material.uniforms.uT.value = t; this.flames.material.uniforms.uT.value = t % 100;
    const g = this.geysers.material.uniforms; g.uT.value = t; g.uRed.value = red;
    const e = this.entity.material.uniforms, want = Math.max(this.lookAt, dread > .6 && phase !== 'title' ? .30 + (dread - .6) : 0);
    this.look += (want - this.look) * (1 - Math.exp(-dt * .55)); e.uShow.value = this.look; e.uT.value = t; e.uRed.value = red; this.entity.visible = this.look > .01;
    if (this.entity.visible) {
      // However you turn, it drifts back behind the moon.
      const c = v.camera.position, back = V(-c.x, -c.y, -c.z).normalize().addScaledVector(V(0, 1, 0).applyQuaternion(v.camera.quaternion), .27).normalize(), at = this.entity.position.clone().normalize();
      this.placeEntity(this.look < .04 ? back : at.lerp(back, 1 - Math.exp(-dt * .5)));
    }
    if (this.gateState) {
      const s = this.gateState, u = this.gate.material.uniforms; s.t += ft;
      const k = s.t / s.life, x = Math.min(1, s.t / .55), open = 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
      u.uOpen.value = Math.max(0, open) * (k > .72 ? Math.max(0, 1 - (k - .72) / .28) : 1); u.uT.value = t; this.gate.visible = k < 1;
      if (k >= 1) this.gateState = null;
    }
    for (const s of this.novas) { s.t += ft; const k = s.t / s.life; s.m.visible = k < 1; s.m.material.uniforms.uK.value = Math.min(1, k); }
    this.drawFlames();
    // Marks, the shockwave and ship shadows on the ice.
    const m = v.moonLook; this.scars = this.scars.filter(s => (s.t += ft / 14) < 1);
    m.uScar.value.forEach((x, i) => { const s = this.scars[i]; s ? x.set(s.n.x, s.n.y, s.n.z, s.k * (1 - s.t)) : x.set(0, 0, 0, 0); });
    this.wave.t += ft; const w = this.wave.t / 1.8; m.uWave.value.set(this.wave.p.x, this.wave.p.y, this.wave.p.z, w < 1 ? w : -1); m.uWaveK.value = w < 1 ? (1 - w) * this.wave.k : 0;
    let n = 0; const big = [...v.ships.values()].filter(x => x.obj.visible && x.ghost < .5 && x.obj.position.dot(this.sunDir) > .2).sort((a, b) => (b.obj.userData.span || 0) - (a.obj.userData.span || 0));
    for (const x of m.uShade.value) { const s = big[n++]; s ? x.set(s.obj.position.x, s.obj.position.y, s.obj.position.z, (s.obj.userData.span || .3) * .34) : x.set(0, 0, 0, 0); }
    m.uShades.value = Math.min(big.length, m.uShade.value.length);
    this.over.material.uniforms.uT.value = t % 10; this.over.material.uniforms.uRed.value = red;
  }
  render(renderer, camera) {
    if (!this.on) return;
    for (const [a, b] of this.twins) b.visible = a.visible;
    const bg = this.scene.background, env = this.scene.environment, mask = camera.layers.mask;
    this.scene.background = null; this.over.visible = false; camera.layers.set(GLOW_LAYER);
    if (this.fxPts) this.fxPts.material.uniforms.uScale.value = this.view.blast.p.mat.uniforms.uScale.value * this.glowH / (this.view.canvas.clientHeight * this.view.pr || 1);
    renderer.setRenderTarget(this.rt[0]); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(this.scene, camera);
    const pass = (from, to, dx, dy) => { this.blurMat.uniforms.uMap.value = from.texture; this.blurMat.uniforms.uD.value.set(dx / from.width, dy / from.height); renderer.setRenderTarget(to); renderer.render(this.blurScene, this.fsCam); };
    const [A, B, C, D] = this.rt;
    pass(A, B, 1, 0); pass(B, A, 0, 1); pass(A, D, 2, 0); pass(D, C, 0, 1); pass(C, D, 2.4, 0); pass(D, C, 0, 2.4);
    renderer.setRenderTarget(null); camera.layers.mask = mask; this.scene.background = bg; this.scene.environment = env; this.over.visible = true;
  }
}
const OUR_FIRE = [1.0, .60, .24], HUNTER_FIRE = [.95, .20, .22];

// The moon as the bloom sees it: black, with the light in its fractures.
function moonGlow(map, look) {
  return new THREE.ShaderMaterial({ uniforms: { ...look, uMap: { value: map } },
    vertexShader: 'varying vec3 vD; varying vec2 vUv; void main() { vD = normalize(position); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uSun, uTeal, uBlood; uniform float uDread; uniform vec4 uScar[6];
      void main() { vec3 c = texture2D(uMap, vUv).rgb; float k = smoothstep(0.42, 0.86, (c.b - c.r) / (c.b + c.r + 0.01)); k *= k; float day = smoothstep(-0.12, 0.30, dot(vD, uSun));
        vec3 o = mix(uTeal, uBlood, smoothstep(0.35, 0.85, uDread)) * k * (1.0 - day) * (0.55 + 0.5 * uDread);
        for (int i = 0; i < 6; i++) { float d = distance(vD, uScar[i].xyz); o += vec3(1.0, 0.42, 0.14) * uScar[i].w * exp(-d * d * 900.0) * step(0.001, uScar[i].w); }
        gl_FragColor = vec4(o, 1.0); }` });
}
