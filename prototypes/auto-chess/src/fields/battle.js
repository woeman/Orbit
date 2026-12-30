// What a hazard does inside a fight. sim.js calls these hooks; with no hazard
// every one of them does nothing. No DOM and no Math.random.
import { RULES } from '../data.js';
import { BOARD, LOW, HIGH, APPROACH, dot, norm } from '../geo.js';
import { applyDamage } from '../sim.js';
import { N, spotAt, beside } from './fields.js';

const S = s => Math.round(s * RULES.tickHz);
const at = (shell, cell) => shell * 64 + cell; // how sim.js numbers a cell
// Stands in for the shooter when the place itself does the damage.
export const PLACE_UID = -7;
const place = () => ({ uid: PLACE_UID, side: 2, name: 'The field', roles: [], alive: false, dealt: 0, kills: 0, pos: [0, 1, 0], st: {} });

export function setup(b, field) {
  b.field = field || null;
  if (!field) return;
  b.place = place(); b.fieldHurt = [0, 0]; b.fieldKills = [0, 0]; b.fieldMet = [new Set(), new Set()];
  for (const u of b.units) u.inField = inside(b, u);
}
const tell = (b, kind, more) => b.events.push({ type: 'field', kind, ...more });
function hurt(b, u, dmg) {
  const ev = { dmg: 0 }, was = u.hp;
  applyDamage(b, b.place, u, dmg, ev);
  b.fieldHurt[u.side] += was - u.hp; if (!u.alive) b.fieldKills[u.side]++;
  return ev.dmg;
}
const afloat = b => b.units.filter(u => u.alive && !u.fixed && u.shell !== APPROACH);
// A ship on its way between two cells counts as being where it is nearest.
function where(u) {
  if (!u.move) return u;
  const r = u.move, d = norm(u.pos);
  return dot(d, BOARD[r.toCell].dir) > dot(d, BOARD[r.fromCell].dir) ? { shell: r.toShell, cell: r.toCell } : { shell: r.fromShell, cell: r.fromCell };
}
export function inside(b, u) {
  const f = b.field, n = N[f.id];
  if (u.fixed) return false;
  if (f.id === 'storm') return dot(norm(u.pos), spotAt(f, b.tick / RULES.tickHz)) > Math.cos(n.reach);
  if (f.id === 'debris') return u.shell === HIGH && f.cells.includes(u.cell);
  if (f.id === 'station') return u.shell !== APPROACH && beside(f.cells[0], u.cell);
  return false;
}
// Thrown to the orbit above, if there is room.
function lift(b, u) {
  if (u.shell !== LOW || !u.alive || b.occ.has(at(HIGH, u.cell))) return;
  if (u.move) b.occ.delete(at(u.move.toShell, u.move.toCell));
  b.occ.set(at(HIGH, u.cell), u.uid);
  u.move = { fromShell: LOW, fromCell: u.cell, toShell: HIGH, toCell: u.cell, t0: b.tick, t1: b.tick + 6 };
}
// The seconds until the next strike, for hazards that strike. Shared with the page.
export function nextStrike(f, tick) {
  const n = N[f.id], t = tick / RULES.tickHz;
  if (f.id === 'station') return t < n.blowS ? n.blowS - t : null;
  if (!n.everyS) return null;
  return t < n.firstS ? n.firstS - t : n.everyS - ((t - n.firstS) % n.everyS);
}
const strikes = (n, tick) => tick >= S(n.firstS) && (tick - S(n.firstS)) % S(n.everyS) === 0;

// Once a tick, after ships have moved.
export function tick(b) {
  const f = b.field; if (!f) return;
  const n = N[f.id];
  if (f.id === 'geysers') {
    if (strikes(n, b.tick + S(n.warnS))) tell(b, 'warn');
    if (strikes(n, b.tick)) {
      const hit = afloat(b).filter(u => u.shell === LOW && f.cells.includes(where(u).cell));
      tell(b, 'vent');
      for (const u of hit) { tell(b, 'hit', { uid: u.uid, dmg: hurt(b, u, n.dmg) }); lift(b, u); }
    }
  }
  if (f.id === 'station') {
    if (b.tick === S(n.blowS - n.warnS)) tell(b, 'warn');
    if (b.tick === S(n.blowS)) {
      tell(b, 'blow');
      for (const u of afloat(b).filter(x => inside(b, x))) tell(b, 'hit', { uid: u.uid, dmg: hurt(b, u, n.dmg) });
    }
    if (b.tick < S(n.blowS) && b.tick % Math.round(1 / n.haste) === 0) for (const u of b.units) if (u.alive && u.cooldown > 0 && inside(b, u)) u.cooldown--;
  }
  if (f.id === 'storm' && b.tick % n.slow) for (const u of b.units) if (u.alive && u.cooldown > 0 && inside(b, u)) { u.cooldown++; if (!u.fixed) b.fieldMet[u.side].add(u.uid); }
  if (f.id === 'debris') for (const u of b.units) {
    if (!u.alive || u.fixed) continue;
    const now = inside(b, u);
    if (now && !u.inField) tell(b, 'hit', { uid: u.uid, dmg: hurt(b, u, n.dmg) });
    u.inField = now;
  }
}
// Extra dodge from cover.
export function dodge(b, e, evasion) {
  return b.field && b.field.id === 'debris' && !e.fixed && inside(b, e) ? evasion + N.debris.dodge : evasion;
}
// Our ships have the chart, so they steer round what is on it. The hunter does not.
export function wary(b, u, shell, cell) {
  const f = b.field; if (!f || u.side !== 0) return 0;
  const n = N[f.id], bad = u.hp <= n.dmg ? 3 : 0.8; // a hit it would not survive is worth a long way round
  if (f.id === 'geysers') return shell === LOW && f.cells.includes(cell) ? bad : 0;
  if (f.id === 'debris') return shell === HIGH && f.cells.includes(cell) && !(u.shell === HIGH && f.cells.includes(u.cell)) ? 0.4 : 0;
  if (f.id === 'station') { const t = b.tick / RULES.tickHz; return t < n.blowS && t > n.blowS - 8 && beside(f.cells[0], cell) ? bad : 0; }
  return 0;
}
