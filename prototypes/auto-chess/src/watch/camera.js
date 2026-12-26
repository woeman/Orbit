// The show's camera. It films the board the game is already drawing: beside a
// ship, over a shoulder, skimming the ice. The game's own camera keeps running
// underneath and takes over whenever no shot is set.
import * as THREE from 'three';
import { MOON_R } from '../geo.js';
import { HULLS } from '../data.js';
import { SHIP_SCALE } from '../render.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const SATURN = V(95, 11, 18).normalize(), SUN = V(-0.91, 0.34, 0.24).normalize();
const SAFE = MOON_R + 0.1;

export class Camera {
  constructor(view) {
    this.view = view; this.shot = null; this.t = 0;
    this.pos = V(0, 0, 6); this.look = V(); this.up = V(0, 1, 0); this.fov = 40; this.clean = false; this.bars = true;
    const own = view.updateCamera.bind(view), ships = view.updateShips.bind(view);
    view.updateCamera = dt => { own(dt); if (this.shot && !view.film) this.apply(dt); };
    const board = view.updateBoard.bind(view), col = view.updateColony.bind(view);
    view.updateBoard = ph => { board(ph); if (this.shot || ph === 'fight') { for (const l of view.gridLines) l.visible = false; for (const k of [0, 1]) for (let i = 0; i < view.cellMeshes[k].length; i++) view.cellMeshes[k][i].visible = view.cellOutlines[k][i].visible = false; view.boardQuiet = false; } if (this.shot) view.approach.visible = view.pincer.visible = false; };
    view.updateColony = ph => { col(ph); if (this.shot && this.clean) for (const b of [view.colony && view.colony.bars, ...(view.sites || []).map(d => d.bars)]) if (b) for (const o of Object.values(b)) if (o && o.isObject3D) o.visible = false; };
    const place = view.fields.onFrame && view.fields.onFrame.bind(view.fields);
    if (place) view.fields.onFrame = (...a) => { place(...a); if (this.shot) for (const k of ['marks', 'track']) for (const o of view.fields.parts[k] || []) o.visible = false; };
    // A little light that travels with the lens, so no hull is ever only a shape.
    this.fill = new THREE.DirectionalLight(0xbcd3e6, 0.55); view.scene.add(this.fill, this.fill.target);
    // Badges are for players. Hull bars stay in the wider shots, small.
    view.updateShips = dt => {
      const was = view.cam.dist; if (this.shot) view.cam.dist = Math.min(5, this.pos.length() * 0.8);
      ships(dt); view.cam.dist = was;
      for (const e of view.ships.values()) { e.badge.visible = false; e.echo.visible = false; if (!e.state.boss || this.clean) e.sel.visible = false; if (!e.state.fight || (this.shot && this.clean)) e.bg.visible = e.fill.visible = false; }
    };
  }
  // fn(t, out) fills out.pos, out.look, out.up and out.fov. cut: start there at
  // once. Otherwise the picture glides over from the last shot.
  set(fn, { cut = true, clean = false, soft = 3.2 } = {}) { this.shot = fn; this.t = 0; this.cut = cut; this.clean = clean; this.soft = soft; this.lift = cut ? 1 : 0; }
  free() { this.shot = null; }
  apply(dt) {
    const o = { pos: this.pos.clone(), look: this.look.clone(), up: V(0, 1, 0), fov: 40 };
    const ok = this.shot(this.t, o, dt) !== false; this.t += dt;
    if (!ok) { this.lost = (this.lost || 0) + dt; } else this.lost = 0;
    // Never inside the moon, and never with the moon between the lens and its subject.
    if (o.pos.length() < SAFE) o.pos.setLength(SAFE);
    if (this.cut) { this.pos.copy(o.pos); this.look.copy(o.look); this.up.copy(o.up); this.fov = o.fov; this.cut = false; }
    else {
      const k = 1 - Math.exp(-dt * this.soft), j = 1 - Math.exp(-dt * this.soft * 1.5);
      this.pos.lerp(o.pos, k); this.look.lerp(o.look, j); this.up.lerp(o.up, k).normalize(); this.fov += (o.fov - this.fov) * k;
      if (this.pos.length() < SAFE) this.pos.setLength(SAFE);
    }
    // Nor inside anybody's hull: it steers round them, and comes back slowly.
    let want = V();
    for (const e of this.view.ships.values()) if (e.obj.visible && !e.dead) { const r = HULLS[e.state.spec.hull].size * SHIP_SCALE * 0.95 + 0.06, d = this.pos.clone().sub(e.obj.position), n = d.length(); if (n < r) want.addScaledVector(d.divideScalar(n || 1), r - n); }
    this.dodge = this.t <= dt ? want : (this.dodge || V()).lerp(want, 1 - Math.exp(-dt * (want.lengthSq() > this.dodge.lengthSq() ? 9 : 1.5)));
    const at = this.pos.clone().add(this.dodge), c = this.view.camera; if (at.length() < SAFE) at.setLength(SAFE);
    c.position.copy(at); c.up.copy(this.up); c.lookAt(this.look); c.up.set(0, 1, 0);
    const tr = this.view.trauma ** 2 * this.view.shakeMul;
    if (tr > 0.0004) { const t = this.view.time * 27; c.rotateX(tr * 0.012 * Math.sin(t)); c.rotateY(tr * 0.012 * Math.sin(t * 1.3 + 2)); c.rotateZ(tr * 0.014 * Math.sin(t * 0.8 + 4)); }
    c.fov = this.fov * (c.aspect < 1 ? 1.35 : 1); c.clearViewOffset(); c.updateProjectionMatrix();
    this.fill.position.copy(this.pos).addScaledVector(this.up, 1.2); this.fill.target.position.copy(this.look);
    const h = this.view.canvas.clientHeight || 1;
    this.view.blast.setScale(h * this.view.pr / (2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2))));
  }
}

// ---------- shots ----------
// A frame of reference for a ship: where it is, which way it points, its size.
function rig(view, key) {
  const e = view.ships.get(key); if (!e || e.dead) return null;
  const p = e.obj.position.lengthSq() ? e.obj.position : e.pos, up = p.clone().normalize(), f = e.face ? e.face.clone() : V(0, 1, 0).cross(up).normalize();
  return { e, p: p.clone(), up, f, r: f.clone().cross(up).normalize(), s: HULLS[e.state.spec.hull].size * SHIP_SCALE };
}
const hides = (from, to) => { // does the moon stand between two points?
  const d = to.clone().sub(from), n = d.length(); d.normalize(); const t = -from.dot(d);
  return t > 0 && t < n && from.clone().addScaledVector(d, t).length() < MOON_R * 1.01;
};
export const canSee = (view, a, b) => { const A = rig(view, a), B = rig(view, b); return !!A && !!B && !hides(A.p, B.p); };

// Round the moon at a distance. side puts it off the middle of the picture.
export const wide = ({ yaw = 0.6, pitch = 0.3, dist = 6, turn = 0.05, side = 0, rise = 0, fov = 42, push = 0, roll = 0, aim = null }) => (t, o) => {
  const y = yaw + turn * t, d = dist + push * t, cp = Math.cos(pitch);
  o.pos.set(Math.sin(y) * cp * d, Math.sin(pitch) * d, Math.cos(y) * cp * d);
  const back = o.pos.clone().normalize(), right = V(0, 1, 0).cross(back).normalize();
  o.look.copy(right).multiplyScalar(side).add(V(0, rise, 0)); if (aim) o.look.add(V(...aim)); o.up.set(0, 1, 0).applyAxisAngle(back, roll); o.fov = fov;
};
// The moon small against Saturn, through a long lens.
export const saturn = ({ dist = 8, fov = 30, slide = 0.012, off = 0.16, high = 0.1, from = 0 }) => (t, o) => {
  const back = SATURN.clone().negate(), right = V(0, 1, 0).cross(back).normalize();
  o.pos.copy(back).multiplyScalar(dist).addScaledVector(right, dist * (off - slide * t + from)).add(V(0, dist * high, 0));
  o.look.copy(o.pos).addScaledVector(SATURN, 10).add(V(0, -high * 6, 0)).addScaledVector(right, -0.6); o.fov = fov;
};
// Low over the ice, with the horizon ahead.
export const skim = ({ from, to, h = 0.13, speed = 0.09, lookUp = 0.1, fov = 52, roll = 0 }) => (t, o) => {
  const a = V(...from).normalize(), b = V(...to), axis = a.clone().cross(b).normalize(), p = a.clone().applyAxisAngle(axis, speed * t), ahead = p.clone().applyAxisAngle(axis, 0.55);
  o.pos.copy(p).multiplyScalar(MOON_R + h); o.look.copy(ahead).multiplyScalar(MOON_R + h * (0.6 + lookUp)); o.up.copy(p).applyAxisAngle(ahead.clone().sub(p).normalize(), roll); o.fov = fov;
};
// Which of two sides of a thing the sun is on.
const lit = (dir, sign) => (dir.dot(SUN) * sign < -0.15 ? -sign : sign);
// Slowly round one ship. a: where to start, 0 ahead of the bow, 1.57 off its side.
export const beauty = (view, key, { a = 2.2, turn = 0.16, r = 1.9, h = 0.35, fov = 34, side = 0 } = {}) => { let flip = 0; return (t, o) => {
  const q = rig(view, key); if (!q) return false;
  flip ||= lit(q.r, Math.sin(a) < 0 ? -1 : 1) * (Math.sin(a) < 0 ? -1 : 1); // the sunny side of the ship
  const k = flip * (a + turn * t), R = q.s * r;
  o.pos.copy(q.p).addScaledVector(q.f, Math.cos(k) * R).addScaledVector(q.r, Math.sin(k) * R).addScaledVector(q.up, q.s * h);
  const back = o.pos.clone().sub(q.p).normalize(), right = q.up.clone().cross(back).normalize();
  o.look.copy(q.p).addScaledVector(right, q.s * side); o.up.copy(q.up).lerp(V(0, 1, 0), 0.25).normalize(); o.fov = fov;
}; };
// Behind and above a ship, looking where it looks.
export const chase = (view, key, { back = 1.9, side = 0.35, h = 0.5, fov = 48 } = {}) => (t, o) => {
  const q = rig(view, key); if (!q) return false;
  o.pos.copy(q.p).addScaledVector(q.f, -q.s * back).addScaledVector(q.r, q.s * side).addScaledVector(q.up, q.s * h + 0.04);
  o.look.copy(q.p).addScaledVector(q.f, q.s * 1.6).addScaledVector(q.up, -0.02); o.up.copy(q.up); o.fov = fov;
};
// Over the shoulder of one at the other.
export const duel = (view, a, b, { back = 2.1, side = 0.8, h = 0.45, fov = 40, lean = 0.45, sign = 1 } = {}) => {
  let last = null, side0 = 0;
  return (t, o) => {
    const A = rig(view, a); if (!A) return false;
    const B = rig(view, b); const to = B ? B.p : last; if (!to) return false; last = to.clone();
    const d = A.p.clone().sub(to), n = d.length(); d.normalize(); const right = d.clone().cross(A.up).normalize(); side0 ||= lit(right, sign); const far = Math.min(1.5, 0.75 + n * 0.22);
    o.pos.copy(A.p).addScaledVector(d, A.s * back * far + 0.05).addScaledVector(right, side0 * A.s * side).addScaledVector(A.up, A.s * h + 0.05);
    if (hides(o.pos, to)) o.pos.addScaledVector(A.up, 0.25);
    o.look.copy(A.p).lerp(to, lean); o.up.copy(A.up).lerp(V(0, 1, 0), 0.3).normalize(); o.fov = fov;
    return !!B;
  };
};
// Both fleets from the side, with the ice below: fire crosses the picture.
export const across = (view, a, b, { d = 1.5, h = 0.35, fov = 40, sign = 1, turn = 0.05 } = {}) => {
  let A0 = null, B0 = null, side0 = 0;
  return (t, o, dt = 0) => {
    const A = rig(view, a), B = rig(view, b); if (!A && !A0) return false;
    const k = A0 ? 1 - Math.exp(-dt * 2) : 1; if (A) A0 = A0 ? A0.lerp(A.p, k) : A.p; if (B) B0 = B0 ? B0.lerp(B.p, k) : B.p; if (!B0) return false;
    const mid = A0.clone().add(B0).multiplyScalar(0.5), up = mid.clone().normalize(), l = B0.clone().sub(A0), n = l.length(); l.normalize();
    const out = l.clone().cross(up).normalize(); side0 ||= lit(out, sign); out.multiplyScalar(side0); const R = Math.max(0.8, n * d + 0.35);
    out.applyAxisAngle(up, turn * t);
    o.pos.copy(mid).addScaledVector(out, R).addScaledVector(up, R * h); if (o.pos.length() < 1.25) o.pos.setLength(1.25);
    o.look.copy(mid); o.up.copy(up).lerp(V(0, 1, 0), 0.4).normalize(); o.fov = fov;
    return !!(A && B);
  };
};
// From beside the colony, up at the sky.
export const ground = (view, dir, toward, { h = 0.14, back = 0.66, fov = 44, turn = 0.02 } = {}) => (t, o) => {
  const c = V(...dir).normalize(), d = V(...toward).addScaledVector(c, -V(...toward).dot(c)).normalize().applyAxisAngle(c, turn * t - 0.2);
  o.pos.copy(c).addScaledVector(d, -back).setLength(MOON_R + h); o.look.copy(c).multiplyScalar(MOON_R + 0.16).addScaledVector(d, 0.35).addScaledVector(c, 0.12); o.up.copy(c); o.fov = fov;
};
export { ease, V, rig };
