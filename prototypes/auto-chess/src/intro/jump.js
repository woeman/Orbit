// How a ship of yours leaves and arrives. Leaving: light pinches the hull into a
// line, a point and a dark ripple. Arriving: space puckers, a hairline opens
// along its flight, then a tall wound tears open across it and throws it out.
// Every wound on the board is one instanced quad (and one more for the bloom).
// They run on effect time, so they stop on pause.
import * as THREE from 'three';
import { HULLS } from '../data.js';
import { INK } from '../fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MAX = 16, FOLD = 0.35;
const clamp = x => Math.max(0, Math.min(1, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const rnd = (a, b) => a + Math.random() * (b - a);
// Per hull. tall: half the height of the wound. wide: its half width as a share
// of that. lead: anticipation. from, out: when the bow shows, and how long the hull
// takes to clear it. last: how long the wound lives after it opens. pull: stretch.
const SHOW = {
  corvette:   { tall: 0.44, wide: 0.13, lead: 0.35, from: 0, out: 0.17, last: 0.42, pull: 3.4, small: 0.3, kick: 0, light: 0.7, sparks: 7, sound: 'jumpCorvette' },
  destroyer:  { tall: 0.62, wide: 0.15, lead: 0.38, from: 0, out: 0.21, last: 0.52, pull: 2.8, small: 0.3, kick: 0.05, light: 1.0, sparks: 11, sound: 'jumpDestroyer' },
  cruiser:    { tall: 0.84, wide: 0.17, lead: 0.42, from: 0, out: 0.28, last: 0.7, pull: 2.2, small: 0.35, kick: 0.14, light: 1.7, sparks: 18, sound: 'jumpCruiser' },
  battleship: { tall: 1.2, wide: 0.19, lead: 0.48, from: -0.03, out: 0.46, last: 1.05, pull: 1.4, small: 0.42, kick: 0.42, light: 1.3, sparks: 34, sound: 'jumpBattleship' },
  titan:      { tall: 1.95, wide: 0.17, lead: 0.62, from: -0.2, out: 0.98, last: 1.7, pull: 0.7, small: 0.5, kick: 0.75, light: 0.9, sparks: 60, sound: 'jumpTitan' },
};
const RANK = { corvette: 0, destroyer: 1, cruiser: 2, battleship: 3, titan: 4 };

export class Jump {
  constructor(view, play) {
    this.view = view; this.play = play; this.live = []; this.t = 0; this.novas = []; this.cine = null;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1].flatMap(x => [x, -1, 0, x, 1, 0]), 3)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7]);
    g.setAttribute('aSide', new THREE.Float32BufferAttribute([-1, -1, -1, -1, 1, 1, 1, 1], 1));
    const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = [attr('aAt', 4), attr('aDir', 4), attr('aUp', 4), attr('aK', 4)]; // place + size, flight + half width, axis + seed, pucker line open flash
    this.b = attr('aM', 2); // cloaked, how far the near half of the wound stands behind the hull
    this.a.push(this.b);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: { value: 0 } },
      vertexShader: `
        attribute vec4 aAt, aDir, aUp, aK; attribute vec2 aM; attribute float aSide;
        varying vec2 vP, vM; varying vec4 vK; varying vec3 vR; varying float vW, vSeed, vS;
        void main() {
          vS = max(1.0, aAt.w * 1.25); vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); vec3 f = mat3(viewMatrix) * aDir.xyz, u = mat3(viewMatrix) * aUp.xyz, eye = normalize(-mv.xyz);
          // It stands across the flight, yet its face is always turned to the lens.
          vec2 Y = normalize(u.xy + vec2(0.0, 1e-4)), X = vec2(Y.y, -Y.x); if (dot(X, f.xy) < 0.0) X = -X;
          float head = dot(f, eye);
          vP = position.xy * 1.35; vK = aK; vM = aM; vSeed = aUp.w;
          vW = aDir.w * (1.0 + 0.9 * abs(head));
          mv.xy += (X * vP.x + Y * vP.y) * aAt.w;
          vR = mv.xyz - (viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          // The hull goes through it: the half behind the wound stands before the hull, the other half after it.
          float near = aSide < 0.0 ? mix(0.42, -aM.y, smoothstep(0.35, 0.8, abs(head))) : -aM.y; mv.xyz *= 1.0 - near / max(0.5, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec2 vP, vM; varying vec4 vK; varying vec3 vR; varying float vW, vSeed, vS; uniform float uT;
        float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = vP; float r = length(p); if (r > 1.35) discard;
          float pucker = vK.x, line = vK.y, open = vK.z, flash = vK.w, ax = abs(p.x), ay = abs(p.y);
          vec3 ivory = vec3(1.0, 0.93, 0.78), amber = vec3(0.98, 0.60, 0.24), teal = vec3(0.30, 0.66, 0.66);
          vec3 c = vec3(0.0); float a = 0.0;
          // Space draws in before it gives: a dark dimple with light sliding down it.
          if (pucker > 0.0) {
            float ang = atan(p.y, p.x), rr = r / (0.75 - 0.35 * pucker), folds = vnoise(vec2(ang * 5.0 + vSeed, log(r + 0.03) * 3.0 + pucker * 5.0));
            a += pucker * 0.62 * exp(-rr * rr * 2.2);
            c += mix(teal, amber, folds) * pow(folds, 3.0) * pucker * exp(-pow((rr - 0.75) * 3.2, 2.0)) * 0.55;
          }
          // The hairline along the flight.
          if (line > 0.0) {
            float len = 0.95 * line, on = smoothstep(len, len * 0.15, ax);
            c += (ivory * exp(-ay * 150.0) * 1.5 + amber * exp(-ay * 34.0) * 0.45) * on * min(1.0, line * 1.6);
            c += ivory * exp(-r * r * 420.0) * line * 1.3;
          }
          if (open > 0.0) {
            float tall = pow(open, 0.28), y = p.y / tall, side = p.x < 0.0 ? 3.7 : 0.0;
            float taper = pow(max(0.0, 1.0 - y * y), 1.35);
            float jag = (vnoise(vec2(p.y * 6.0 + vSeed + side, uT * 1.3)) - 0.5) * 0.62 + (vnoise(vec2(p.y * 15.0 - vSeed + side, uT * 2.6)) - 0.5) * 0.30 + (vnoise(vec2(p.y * 52.0 + side, vSeed)) - 0.5) * 0.22;
            float w = vW * open * taper * (1.0 + jag), d = ax - w, live = smoothstep(1.02, 0.86, abs(y));
            float hole = smoothstep(0.010, -0.010, d) * step(abs(y), 1.0);
            // Somewhere else: dust and stars of another sky, a pale world, all rushing past.
            vec2 q = vec2(p.x * 1.3, p.y) + vec2(uT * 0.16, vSeed);
            float n = vnoise(q * 3.1) * 0.6 + vnoise(q * 8.0 + 4.0) * 0.4, band = smoothstep(0.35, 0.8, n);
            vec3 far = mix(vec3(0.030, 0.075, 0.095), vec3(0.42, 0.27, 0.19), band * band) + vec3(0.10, 0.22, 0.23) * smoothstep(0.65, 0.2, n) * 0.6;
            vec2 sg = q * 21.0, si = floor(sg); far += ivory * step(0.86, h21(si)) * smoothstep(0.04 + 0.18 * h21(si + 9.0), 0.0, length(fract(sg) - 0.25 - 0.5 * vec2(h21(si + 3.0), h21(si + 7.0)))) * 0.9; // scattered, not in rows
            vec2 wp = p - vec2(vW * 0.12, 0.24); float wr = length(wp) / (vW * 0.52);
            float lit = smoothstep(-0.1, 0.9, dot(wp / (vW * 0.52), vec2(-0.72, 0.62)) - 0.45 * (1.0 - wr));
            far = mix(far, mix(vec3(0.02, 0.035, 0.05), vec3(0.93, 0.80, 0.60), lit), smoothstep(1.0, 0.94, wr) * step(1.01, vS));
            c = mix(c, far * (0.55 + 0.45 * open), hole); a = max(a, hole * 0.97);
            // The torn edge: ivory, burning to amber, with cold light round the outside.
            float glow = 0.55 + 0.75 * flash;
            c += ivory * exp(-abs(d) * 75.0 * vS) * live * (0.80 + 0.5 * flash);
            c += amber * (exp(-max(d, 0.0) * 17.0 * vS) * (1.0 - hole) * 0.62 + exp(min(d, 0.0) * 20.0 * vS) * hole * 0.55) * live * glow;
            c += teal * exp(-pow((d * vS - 0.10) / 0.035, 2.0)) * live * (0.12 + 0.30 * vnoise(vec2(p.y * 9.0, uT * 2.0 + side)));
            // The cracks run on past both ends of it.
            c += ivory * exp(-ax * 110.0 * vS) * smoothstep(1.32, 0.45, ay) * (1.0 - hole) * open * 0.9;
            // What comes through it lights the dust on the near side.
            float ang = atan(p.y * 0.55, p.x);
            c += mix(amber, ivory, 0.4) * pow(vnoise(vec2(ang * 9.0 + vSeed, 1.0)) * 0.6 + vnoise(vec2(ang * 21.0, 5.0)) * 0.4, 2.6) * exp(-max(d, 0.0) * 3.4) * (1.0 - hole) * flash * 1.25;
          }
          c += ivory * exp(-r * r * 26.0) * flash * flash * 0.30;
          float k = smoothstep(1.33, 0.95, r) * smoothstep(0.99, 1.10, length(vR)); // it never cuts a hard edge into the moon
          // A veiled ship slips in: grey violet, and hardly there.
          c = mix(c, vec3(0.62, 0.55, 0.74) * dot(c, vec3(0.3, 0.5, 0.2)) * 0.42, vM.x);
          gl_FragColor = vec4(c * k, min(1.0, a) * k * (1.0 - 0.35 * vM.x));
        }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; view.scene.add(this.mesh);
    view.epic.twin(this.mesh, 0.4);
    g.instanceCount = 1; // one of no size, so the warm up has something to draw
  }

  // e: the ship's entry in view.ships. n: { kind, t, life, delay, fold, rang }; t runs from -delay and reaches 0 when the ship arrives.
  pose(e, n, show) {
    const hull = e.state.spec.hull, S = SHOW[hull] || SHOW.corvette, span = e.obj.userData.span || 0.3, jump = n.kind === 'jump';
    const gone = { show: false, grow: 1, stretch: 1, gone: 1 };
    if (!show) return gone;
    const since = n.t + n.delay - n.fold;
    if (jump && since < FOLD && n.t < 0) {
      if (since < 0) return { show, grow: 1, stretch: 1, gone: 0 };
      if (!n.folded) { n.folded = true; this.open(e, n, 'fold', span * 1.5); this.sound(e, 'fold', 0.5 + 0.1 * RANK[hull]); }
      // Thin first, then short: a hull, a needle, a point.
      const k = since / FOLD, thin = smooth(k / 0.55), pinch = smooth((k - 0.5) / 0.32);
      return { show: k < 0.84, grow: (1 - 0.72 * thin) * (1 - 0.96 * pinch), stretch: 1 + 5 * thin, gone: thin };
    }
    // A set-down ship has no time to announce itself, but a giant still takes its time.
    const lead = jump ? Math.min(S.lead, n.delay - n.fold - FOLD) : 0, shift = jump ? 0 : 0.08 - Math.min(0, S.from) * 0.4;
    if (jump && !n.led && n.t > -0.6) this.gather();
    if (n.t < -lead) return gone;
    if (!n.rift) { n.rift = true; this.open(e, n, 'rift', S.tall * (jump ? 1 : 0.86), lead); if (jump && hull === 'titan') this.lean(e.state.pos, 1.7, 5.4); }
    const at = n.t - shift - (jump ? S.from : S.from * 0.4);
    if (!n.rang && at >= 0) { n.rang = true; this.burst(e, n, S, hull, jump); }
    if (at < 0) return gone;
    const k = clamp(at / Math.min(S.out, n.life - n.t + at)), x = hull === 'titan' ? 1 - (1 - k) * (1 - k) : 1 - Math.pow(1 - k, 3);
    const grow = S.small + (1 - S.small) * x, stretch = 1 + S.pull * (1 - x);
    // The nose starts at the wound and the stern ends just clear of it.
    e.kick.copy(n.dir).multiplyScalar(-(1 - x) * span * (0.42 + 0.5 * S.small * (1 + S.pull)));
    if (k >= 1) { e.kick.set(0, 0, 0); if (!n.set) { n.set = true; this.settle(e, n, S, hull); } }
    return { show, grow, stretch, gone: clamp(1 - k * 2.2) };
  }

  // Where it faces, worked out the way the view does it.
  heading(e, out) {
    const s = e.state, up = V(...s.pos).normalize(), to = s.heading || s.face;
    if (to) out.set(...to).sub(V(...s.pos)); else if (e.face) out.copy(e.face); else out.set(0, 1, 0).cross(up);
    out.addScaledVector(up, -out.dot(up)); if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
    return out.normalize();
  }
  open(e, n, kind, size, lead = 0) {
    const hull = e.state.spec.hull, S = SHOW[hull] || SHOW.corvette, span = e.obj.userData.span || 0.3, p = V(...e.state.pos), up = p.clone().normalize(), dir = this.heading(e, V());
    // Across the flight and up from the moon; where up points at the lens, across the screen instead.
    const eye = this.view.camera.position.clone().sub(p).normalize(), over = V().crossVectors(dir, eye); if (over.dot(up) < 0) over.negate();
    const axis = up.clone().multiplyScalar(0.35 + 0.65 * Math.abs(dir.dot(eye))).add(over).normalize();
    n.dir = dir;
    if (kind === 'rift') p.addScaledVector(dir, -0.42 * span).addScaledVector(up, size * (hull === 'titan' ? 0.42 : 0.12));
    if (this.live.length >= MAX) this.live.shift();
    this.live.push({ e, n, kind, p, dir, axis, size, S, lead, t: 0, on: 0, cloak: e.state.cloaked ? 1 : 0, seed: Math.random() * 40, acc: 0, back: span * 0.2 });
  }
  sound(e, name, vol) { const x = V(...e.state.pos).project(this.view.camera).x; this.play(name, { vol: vol * (e.state.cloaked ? 0.4 : 1), pan: Math.max(-0.7, Math.min(0.7, x * 0.7)) }); }
  // The camera turns to see it, unless someone else has it or the player does.
  lean(p, life, dist) { const D = this.view.dir; if (D.cine && D.cine !== this.cine) return; this.view.closeUp(p, life, dist, 0.12); this.cine = D.cine; }
  // The first ship back turns the camera to where most of the fleet will be.
  gather() {
    const to = V(); let last = 0;
    for (const e of this.view.ships.values()) if (e.enter && e.enter.kind === 'jump') { e.enter.led = true; last = Math.max(last, -e.enter.t); to.addScaledVector(V(...e.state.pos).normalize(), 1 + RANK[e.state.spec.hull]); }
    if (to.length() > 0.3) this.lean(to.toArray(), last + 0.5, 5.5);
  }

  // The moment it tears.
  burst(e, n, S, hull, jump) {
    const v = this.view, B = v.blast, rank = RANK[hull], r = this.live.find(x => x.n === n && x.kind === 'rift'), p = r ? r.p : V(...e.state.pos), k = jump ? 1 : 0.7;
    if (r) r.on = n.t;
    if (jump) this.sound(e, S.sound, 0.55 + 0.11 * rank); else if (rank >= 3) this.sound(e, S.sound, 0.6);
    if (e.state.cloaked) return B.ring(p, INK.violet, S.tall * 0.8, 0.5, 0.18);
    const at = V(...e.state.pos);
    B.light(at.clone().addScaledVector(at.clone().normalize(), 0.12 + rank * 0.12), 0xffb468, S.light * k, 0.35 + rank * 0.16);
    B.sparks(p, n.dir, Math.round(S.sparks * k), 1.1 + rank * 0.35, INK.hot, { spread: 0.55, life: 0.5 + rank * 0.12, size: 0.017 + rank * 0.002 });
    if (S.kick) v.kick(S.kick * k, n.dir);
    if (rank >= 3) { const q = p.clone().addScaledVector(n.dir, -0.1); v.epic.nova(q, (rank === 4 ? 2.6 : 1.4) * k, rank === 4 ? 1.5 : 0.95, 0); this.novas.push(q); if (this.novas.length > 4) this.novas.shift(); }
    if (rank === 4) for (const s of [-0.35, 0, 0.35]) B.frost(at.clone().addScaledVector(n.dir, s).normalize().multiplyScalar(1.01), 1.5);
  }
  // The hull is out and stops dead: the shock it was riding goes on without it.
  settle(e, n, S, hull) {
    if (e.state.cloaked) return;
    const B = this.view.blast, span = e.obj.userData.span || 0.3, rank = RANK[hull], p = V(...e.state.pos), tail = p.clone().addScaledVector(n.dir, -span * 0.45);
    B.ring(p, INK.hot, span * 2.6 + 0.2, 0.3 + rank * 0.07, 0.5);
    if (rank >= 2) B.ring(p, INK.teal, span * 3.8 + 0.2, 0.5 + rank * 0.1, 0.3);
    B.glow(tail, INK.amber, span * 0.9, 0.3 + rank * 0.05, 0.7);
    B.sparks(tail, n.dir.clone().negate(), Math.round(S.sparks * 0.6), 0.5 + rank * 0.1, INK.amber, { spread: 0.7, life: 0.8 + rank * 0.15, size: 0.016 });
    if (rank === 4) this.view.kick(0.3);
  }

  // dt: effect seconds, so it stops on pause.
  update(dt) {
    this.t = (this.t + dt) % 200;
    if (!this.live.length) { if (this.mesh.visible) this.wipe(); return; }
    const v = this.view, [A, D, U, K, M] = this.a; let i = 0;
    this.live = this.live.filter(r => {
      const { e, n, S } = r, mine = e.enter === n;
      // Nothing outlives its ship, or an arrival that was called off.
      if (e.dead || v.ships.get(e.state.key) !== e || !(mine || (!e.enter && n.t >= n.life))) return false;
      r.t = r.kind === 'fold' ? (mine ? n.t + n.delay - n.fold : r.t + dt) : mine ? n.t : r.t + dt;
      let pucker = 0, line = 0, open = 0, flash = 0;
      if (r.kind === 'fold') {
        const k = r.t / (FOLD + 0.12); if (k >= 1) return false;
        line = smooth(k / 0.35) * smooth((0.86 - k) / 0.34); pucker = smooth((k - 0.35) / 0.35) * smooth((1 - k) / 0.35) * 0.75; flash = 0.8 * Math.exp(-Math.pow((k - 0.72) / 0.07, 2));
      } else if (!n.rang) {
        const k = r.lead ? clamp(1 + (r.t - S.from) / (r.lead + S.from)) : clamp(r.t / 0.08);
        pucker = smooth(k * 1.25) * (r.lead ? 1 : 0.5); line = k * k * (0.8 + 0.2 * Math.sin(this.t * 60));
        // Sparks fall in towards it.
        r.acc += dt * (26 + 60 * r.size) * k * (r.cloak ? 0.25 : 1);
        while (r.acc > 1) {
          r.acc--; const a = Math.random() * 6.283, d = rnd(0.35, 0.8) * r.size, L = rnd(0.16, 0.26), eye = v.camera.position, s = V().crossVectors(r.axis, eye).normalize();
          s.multiplyScalar(Math.cos(a) * d).addScaledVector(r.axis, Math.sin(a) * d);
          v.blast.p.add(v.blast.now, r.p.x + s.x, r.p.y + s.y, r.p.z + s.z, -s.x / L, -s.y / L, -s.z / L, r.cloak ? INK.violet : Math.random() < 0.3 ? INK.teal : INK.hot, 0.85, L, 0.012 + r.size * 0.006, 0.006, 1, 1);
        }
      } else {
        const s = r.t - r.on, k = s / S.last; if (k >= 1) return false;
        const x = clamp(s / (0.06 + S.last * 0.05)), shut = smooth((1 - k) / 0.55);
        open = (1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2)) * shut; flash = Math.exp(-s / (0.05 + S.last * 0.11));
        line = Math.exp(-s / (0.04 + S.last * 0.12)); pucker = 0.35 * shut * Math.exp(-s * 5);
      }
      A.setXYZW(i, r.p.x, r.p.y, r.p.z, r.size); D.setXYZW(i, r.dir.x, r.dir.y, r.dir.z, S.wide); U.setXYZW(i, r.axis.x, r.axis.y, r.axis.z, r.seed);
      K.setXYZW(i, pucker, line, Math.max(0, open), flash); M.setXY(i, r.cloak, r.back); i++;
      return true;
    });
    if (!i) return this.wipe();
    this.mesh.visible = true; this.geo.instanceCount = i; this.mesh.material.uniforms.uT.value = this.t;
    for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true; }
  }
  wipe() { this.live.length = 0; this.mesh.visible = false; }
  // Everything goes at once: the player skipped, or left.
  clear() {
    this.wipe();
    for (const s of this.view.epic.novas) if (this.novas.some(p => p.equals(s.m.material.uniforms.uPos.value))) { s.t = s.life; s.m.visible = false; }
    this.novas.length = 0;
    if (this.cine && this.view.dir.cine === this.cine) this.view.dir.cine = null;
    this.cine = null;
  }
}
