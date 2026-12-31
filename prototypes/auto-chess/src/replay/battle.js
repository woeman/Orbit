// What strange sectors and rare bosses do inside a fight. sim.js calls these
// hooks; with neither switched on, every one of them does nothing. Same rule
// as sim.js: no DOM and no Math.random.
import { RULES } from '../data.js';
import { BOARD, SHELL_R, HIGH, APPROACH, dist, scale } from '../geo.js';
import { jam } from '../signatures.js';
import { wake } from '../sim.js';

const S = s => Math.round(s * RULES.tickHz);
const tell = (b, kind, uid, to) => b.events.push({ type: 'strange', kind, uid, to: to ?? null });
export const RAIN = { everyS: 4, dmg: 14 }, ECHO_HULL = 0.4, RED = 1.35, VOICE_WARD = 0.25;
export const DOOR = { everyS: 5, guests: 8, hull: 1, big: 'spear' }, QUIET = { everyS: 7, forS: 4, hideS: 6 };
export const BELL = { everyS: 8, fastS: 5 }, SOLO = { haste: 1.5 };
export const GUEST_UID = 300; // clear of every other unit's number

export function setup(b, sector) {
  b.sector = sector || null;
  b.glass = sector === 'glass';
  b.echoed = [false, false];
  for (const u of b.units) {
    if (u.pattern === 'door') { u.maxHp = Math.round(u.maxHp * DOOR.hull); u.hp = u.maxHp; u.unarmed = true; u.cooldown = Infinity; }
    if (sector === 'dim') u.st = { ...u.st, sight: +(u.st.sight * 0.5).toFixed(2) };
    if (u.fixed) continue;
    if (sector === 'slow') u.st = { ...u.st, moveS: +(u.st.moveS * 2).toFixed(2) };
    if (sector === 'plumes') { u.cloakLeft = Math.max(u.cloakLeft, S(5)); u.cloaked = true; }
  }
  if (sector === 'loud') hush(b);
}
function hush(b) { for (const u of b.units) { u.cloakLeft = 0; u.cloaked = false; } }

// ---------- a boss's second act ----------
// Every boss changes once: at half hull, or for the Choir when its last Voice
// falls. The Grave Bell only does any of this when b.bell is set.
const acts = (b, u) => (u.pattern === 'bell' ? !!b.bell : ['choir', 'door', 'returned', 'quiet'].includes(u.pattern));
const ready = (b, u) => (u.pattern === 'choir' ? !b.units.some(o => (o.alive || o.dormant) && o.pattern === 'voice') : u.hp <= u.maxHp / 2);
// A boss that has not changed yet cannot be broken past half by one of our own ships flying into it.
export const halfway = (b, u) => (acts(b, u) && !u.act && u.pattern !== 'choir' ? Math.ceil(u.maxHp / 2) : 0);
const at = (shell, cell) => shell * 64 + cell; // how sim.js numbers a cell
// Out of one cell and into the free one nearest another ship, in no time at all.
function appear(b, u, by) {
  const shell = by.shell === APPROACH ? HIGH : by.shell, near = BOARD[by.cell].neighbours;
  const cell = [...near, ...near.flatMap(n => BOARD[n].neighbours)].find(c => !b.occ.has(at(shell, c)));
  if (cell == null) return false;
  b.occ.delete(at(u.shell, u.cell));
  if (u.move) { b.occ.delete(at(u.move.toShell, u.move.toCell)); u.move = null; }
  u.shell = shell; u.cell = cell; u.pos = scale(BOARD[cell].dir, SHELL_R[shell]);
  b.occ.set(at(shell, cell), u.uid);
  return true;
}
function secondAct(b, u) {
  u.act = 2;
  let to = null;
  if (u.pattern === 'choir') u.st = { ...u.st, everyS: +(u.st.everyS / SOLO.haste).toFixed(2) };
  if (u.pattern === 'door') { const g = b.units.find(o => o.dormant && o.guestOf === u.uid && o.big); if (g && wake(b, g, HIGH, u.cell, 'arrive')) to = g.uid; }
  if (u.pattern === 'returned') {
    const own = b.units.find(o => o.alive && o.uid === u.copyOf) || b.units.filter(o => o.alive && o.side === 0 && !o.fixed).sort((x, y) => dist(x.pos, u.pos) - dist(y.pos, u.pos) || x.uid - y.uid)[0];
    if (own && appear(b, u, own)) { to = own.uid; u.cooldown = 0; }
  }
  if (u.pattern === 'quiet') { u.cloakLeft = S(QUIET.hideS); u.cloaked = true; }
  tell(b, 'act', u.uid, to);
}

// Damage to a ship, before any shield.
export function taken(b, u, e, dmg) {
  if (b.sector === 'red') dmg = Math.round(dmg * RED);
  if (e.pattern === 'choir') dmg = Math.round(dmg * (1 - VOICE_WARD * b.units.filter(o => o.alive && o.pattern === 'voice').length));
  if (e.copyOf != null && u.uid === e.copyOf) dmg = Math.round(dmg * 0.5);
  return dmg;
}
// A killing blow. Returns true if the ship is still there after all.
export function spared(b, e) {
  if (b.sector !== 'echo' || e.fixed || b.echoed[e.side]) return false;
  b.echoed[e.side] = true;
  e.hp = Math.max(1, Math.round(e.maxHp * ECHO_HULL));
  tell(b, 'echo', e.uid);
  return true;
}
// Once a tick, after ships have moved.
export function tick(b) {
  if (b.sector === 'loud') hush(b);
  if (b.sector === 'rain' && b.tick % S(RAIN.everyS) === 0) {
    for (const u of b.units) if (u.alive && !u.fixed && u.shell === HIGH && u.hp > 1) { u.hp = Math.max(1, u.hp - RAIN.dmg); tell(b, 'rain', u.uid); }
  }
  for (const u of b.units) {
    if (!u.alive || !u.pattern) continue;
    if (!u.act && acts(b, u) && ready(b, u)) secondAct(b, u);
    // The toll: every other hunter ship is ready to fire on the same stroke.
    if (u.pattern === 'bell' && b.bell && u.shell !== APPROACH && b.tick >= (u.tollAt || 0)) {
      if (u.tollAt) { for (const o of b.units) if (o.alive && o.side === 1 && o !== u && !o.unarmed) o.cooldown = 0; tell(b, 'toll', u.uid); }
      u.tollAt = b.tick + S(u.act ? BELL.fastS : BELL.everyS);
    }
    if (u.pattern === 'door' && b.tick % S(DOOR.everyS) === 0) {
      const g = b.units.find(o => o.dormant && o.guestOf === u.uid && !o.big);
      if (g && wake(b, g, HIGH, u.cell, 'arrive')) tell(b, 'door', u.uid, g.uid);
    }
    if (u.pattern === 'quiet' && b.tick % S(QUIET.everyS) === 0) {
      const near = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && b.seen[1].has(o.uid)).sort((x, y) => dist(x.pos, u.pos) - dist(y.pos, u.pos) || x.uid - y.uid);
      for (const o of near.slice(0, u.act ? 2 : 1)) { jam(b, u, o, QUIET.forS); tell(b, 'quiet', u.uid, o.uid); }
    }
  }
}
