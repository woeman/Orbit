// What a campaign moon does inside a fight. sim.js calls these hooks; with no
// moon set, every one of them does nothing. Same rule as sim.js: no DOM and no
// Math.random.
import { RULES } from '../data.js';
import { BOARD, APPROACH, dot } from '../geo.js';

const S = s => Math.round(s * RULES.tickHz);
const tell = (b, kind, uid, to) => b.events.push({ type: 'strange', kind, uid, to: to ?? null });

// Iapetus: one half black as soot, the other white. tools/gen_iapetus.py paints
// the moon from this same direction, so the picture is the rule.
const RAD = 126 * Math.PI / 180;
export const SOOT_DIR = [Math.cos(RAD), 0, Math.sin(RAD)];
export const isSoot = dir => dot(dir, SOOT_DIR) > 0.02;
export const SOOT = { dodge: 0.15 }, SNOW = { haste: 1.15 };
// The Lamplighter's lamp.
export const LAMP = { everyS: 7, forS: 3 };

export function setup(b, moon) {
  b.moon = moon || null;
  b.litUntil = 0; b.dark = false;
}
const overSoot = (b, u) => b.dark || isSoot(BOARD[u.cell].dir);
export const isLit = (b, u) => b.moon === 'iapetus' && !u.fixed && !b.dark && u.side === 0 && b.tick < b.litUntil && overSoot(b, u);

// The target's dodge, before anything that makes a shot undodgeable.
export function dodge(b, e, evasion) {
  if (b.moon !== 'iapetus' || e.fixed || !overSoot(b, e)) return evasion;
  return isLit(b, e) ? 0 : +(evasion + SOOT.dodge).toFixed(2);
}
// How much faster this ship's guns come round.
export const haste = (b, u) => (b.moon === 'iapetus' && !u.fixed && !overSoot(b, u) ? SNOW.haste : 1);

// Once a tick, after ships have moved.
export function tick(b) {
  if (b.moon !== 'iapetus') return;
  const u = b.units.find(x => x.alive && x.pattern === 'lamp_boss');
  if (!u || u.shell === APPROACH) return;
  if (!u.act && u.hp <= u.maxHp / 2) { u.act = 2; b.dark = true; b.litUntil = 0; tell(b, 'act', u.uid); return; }
  if (b.dark) return;
  if (!u.lampAt) u.lampAt = b.tick + S(LAMP.everyS / 2);
  if (b.tick >= u.lampAt) { u.lampAt = b.tick + S(LAMP.everyS); b.litUntil = b.tick + S(LAMP.forS); tell(b, 'lamp', u.uid); }
}
