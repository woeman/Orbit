// What strange sectors and rare bosses do inside a fight. sim.js calls these
// hooks; with neither switched on, every one of them does nothing. Same rule
// as sim.js: no DOM and no Math.random.
import { RULES } from '../data.js';
import { HIGH, dist } from '../geo.js';
import { jam } from '../signatures.js';
import { wake } from '../sim.js';

const S = s => Math.round(s * RULES.tickHz);
const tell = (b, kind, uid, to) => b.events.push({ type: 'strange', kind, uid, to: to ?? null });
export const RAIN = { everyS: 4, dmg: 14 }, ECHO_HULL = 0.4, RED = 1.35, VOICE_WARD = 0.25;
export const DOOR = { everyS: 5, guests: 8, hull: 1 }, QUIET = { everyS: 7, forS: 4 };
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
    if (u.pattern === 'door' && b.tick % S(DOOR.everyS) === 0) {
      const g = b.units.find(o => o.dormant && o.guestOf === u.uid);
      if (g && wake(b, g, HIGH, u.cell, 'arrive')) tell(b, 'door', u.uid, g.uid);
    }
    if (u.pattern === 'quiet' && b.tick % S(QUIET.everyS) === 0) {
      const near = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && b.seen[1].has(o.uid)).sort((x, y) => dist(x.pos, u.pos) - dist(y.pos, u.pos) || x.uid - y.uid)[0];
      if (near) { jam(b, u, near, QUIET.forS); tell(b, 'quiet', u.uid, near.uid); }
    }
  }
}
