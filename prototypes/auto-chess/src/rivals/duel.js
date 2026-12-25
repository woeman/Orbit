// Fleet against fleet: the rules of a duel on the reserve list. Both fleets are
// armada ships bought with the same Flux, and each holds half the moon. A half
// turn about one cell of the board swaps the two halves exactly, so neither side
// has better ground. Pure logic: no DOM and no Math.random.
//
// A fleet is a list of { id, refits, shell, cell }, always written as if it held
// our half. The half turn moves it to the other side when it is the enemy.
import { BOARD, LOW, HIGH, BEARINGS, dot, scale, sub, norm } from '../geo.js';
import { HULLS, REFITS, VAULT } from '../data.js';
import { createBattle, runToEnd } from '../sim.js';

export const BUDGET = 36, SHIPS = 6;
const AXIS = BOARD.filter(c => !c.pentagon && Math.abs(c.lat) < 1).sort((a, b) => Math.abs(a.lon - 54) - Math.abs(b.lon - 54))[0].dir;
const turn = p => sub(scale(AXIS, 2 * dot(AXIS, p)), p);
export const HOME = BEARINGS[0].dir;   // the middle of our half
export const ENEMY = turn(HOME);       // the middle of theirs, and where they come from
const split = norm(sub(HOME, ENEMY));
export const turned = BOARD.map(c => { const q = turn(c.dir); return BOARD.reduce((a, x) => (dot(x.dir, q) > dot(a.dir, q) ? x : a)).id; });
export const isOurs = cell => dot(BOARD[cell].dir, split) > 0.1;
export const OUR_CELLS = BOARD.filter(c => isOurs(c.id)).map(c => c.id);

export const SHIP = Object.fromEntries(VAULT.map(v => [v.id, v]));
export const shipCost = x => HULLS[SHIP[x.id].hull].cost + x.refits.reduce((t, k) => t + REFITS[k].cost, 0);
export const fleetCost = f => f.reduce((t, x) => t + shipCost(x), 0);

// What is wrong with a fleet, or null. Codes come from strangers, so check everything.
export function fault(f) {
  if (!Array.isArray(f) || !f.length) return 'There are no ships in it.';
  if (f.length > SHIPS) return 'It has more than ' + SHIPS + ' ships.';
  const ids = new Set(), at = new Set();
  for (const x of f) {
    if (!x || !Object.hasOwn(SHIP, x.id) || !Array.isArray(x.refits)) return 'It names a ship that is not in the vault.';
    if (ids.has(x.id)) return 'It has the same ship twice.';
    if (x.refits.some(k => !Object.hasOwn(REFITS, k)) || new Set(x.refits).size !== x.refits.length || x.refits.length > HULLS[SHIP[x.id].hull].slots) return 'It has refits that do not fit.';
    if ((x.shell !== LOW && x.shell !== HIGH) || !Number.isInteger(x.cell) || !BOARD[x.cell] || !isOurs(x.cell)) return 'It has a ship outside its own half.';
    const k = x.shell + ':' + x.cell;
    if (at.has(k)) return 'It has two ships in one cell.';
    ids.add(x.id); at.add(k);
  }
  return fleetCost(f) > BUDGET ? 'It costs more than ' + BUDGET + ' Flux.' : null;
}

export const THEIRS = 100; // enemy ships are numbered from here, as the hunter's are
export function specs(f, side) {
  return f.map((x, i) => {
    const v = SHIP[x.id], cell = side ? turned[x.cell] : x.cell;
    // Every ship has stood its post before, so Standing Order works from the start.
    return { uid: (side ? THEIRS : 0) + (x.uid ?? i + 1), side, id: v.id, power: v.power, name: v.name, hull: v.hull, roles: v.roles, refits: x.refits,
      shell: x.shell, cell, hpFrac: 1, survived: 0, lastCell: { shell: x.shell, cell }, rival: !!side };
  });
}
export const duel = (ours, theirs, seed) => createBattle([...specs(ours, 0), ...specs(theirs, 1)], seed >>> 0, { approachDir: ENEMY, duel: { dir: HOME } });

// How a duel went for the first fleet, from 0 (wiped out) to 1 (untouched). Above
// 0.5 is a win.
export function outcome(ours, theirs, seed) {
  const b = runToEnd(duel(ours, theirs, seed)), won = b.result === 'win';
  const left = sd => { const l = b.units.filter(u => u.side === sd); return l.reduce((t, u) => t + (u.alive ? HULLS[u.hull].points * u.hp / u.maxHp : 0), 0) / l.reduce((t, u) => t + HULLS[u.hull].points, 0); };
  return won ? 0.75 + 0.25 * Math.max(0, left(0) - left(1)) : 0.25 - 0.25 * Math.max(0, left(1) - left(0));
}
