// How fleets vary. tools/breed-rivals.mjs uses this to breed the rivals, and the
// game uses it when a beaten rival studies the fleet that beat it. r is always a
// seeded random function, so the same call gives the same fleet.
import { BOARD, LOW, HIGH, dot } from '../geo.js';
import { HULLS, REFITS, REFIT_ORDER, VAULT } from '../data.js';
import { SIGNATURES, deskOf } from '../ships.js';
import { BUDGET, SHIPS, ENEMY, OUR_CELLS, SHIP, fleetCost } from './duel.js';

const hullCost = id => HULLS[SHIP[id].hull].cost, slots = id => HULLS[SHIP[id].hull].slots;
// Each rival keeps to one way of fighting. of: ships that belong to it. least: how
// many of the fleet must. only: nothing else is allowed in.
const role = k => v => v.roles[0] === k, desk = k => v => deskOf(v) === k;
export const STYLES = {
  pack:     { of: v => HULLS[v.hull].points <= 2, only: true, least: 6 },
  giants:   { of: v => HULLS[v.hull].points >= 5, least: 3 },
  wall:     { of: role('picket'), least: 4 },
  guns:     { of: role('lance'), least: 4 },
  unseen:   { of: v => v.roles.includes('shade'), least: 4 },
  raiders:  { of: role('harrier'), least: 4 },
  collections: { of: desk('collections'), least: 3 },
  treasury: { of: desk('treasury'), least: 3 },
  records:  { of: desk('records'), least: 3 },
  counsel:  { of: desk('counsel'), least: 3 },
  claims:   { of: desk('claims'), least: 3 },
  dispatch: { of: desk('dispatch'), least: 3 },
  free:     { of: () => true, least: 0 },
};
export const inStyle = (f, style) => { const s = STYLES[style], n = f.filter(x => s.of(SHIP[x.id])).length; return n >= s.least && (!s.only || n === f.length); };

const pick = (r, l) => l[Math.floor(r() * l.length)];
// A sensible post for a ship: Pickets low in front, Lances high behind them,
// Shades low on the far side, Harriers high on the flank. loose adds noise.
const POST = { picket: [LOW, 0.6], lance: [HIGH, 0.35], shade: [LOW, -0.5], harrier: [HIGH, 0.2] };
export function post(x, f, r, loose = 0.4) {
  const [shell, want] = POST[SHIP[x.id].roles[0]], free = OUR_CELLS.filter(c => !f.some(o => o !== x && o.shell === shell && o.cell === c));
  x.shell = shell;
  x.cell = free.map(c => [Math.abs(dot(BOARD[c].dir, ENEMY) - want) + r() * loose, c]).sort((a, b) => a[0] - b[0])[0][1];
  return x;
}
// Spend what is left on refits, the matched one first.
function fitOut(f, r) {
  for (let i = 0; i < 12; i++) {
    const left = BUDGET - fleetCost(f), open = f.filter(x => x.refits.length < slots(x.id));
    if (left < 2 || !open.length) return f;
    const x = pick(r, open), own = SIGNATURES[x.id].match;
    const k = !x.refits.includes(own) && REFITS[own].cost <= left && r() < 0.7 ? own : pick(r, REFIT_ORDER.filter(k => !x.refits.includes(k) && REFITS[k].cost <= left));
    if (k) x.refits.push(k);
  }
  return f;
}
export function randomFleet(style, r) {
  const s = STYLES[style];
  for (;;) {
    const f = [], n = s.only ? SHIPS : 4 + Math.floor(r() * 3);
    let left = BUDGET;
    while (f.length < n) {
      const mine = f.length < s.least || s.only, pool = VAULT.filter(v => hullCost(v.id) <= left - 2 * (n - f.length - 1) && !f.some(x => x.id === v.id) && (!mine || s.of(v)));
      if (!pool.length) break;
      const x = { id: pick(r, pool).id, refits: [] };
      f.push(x); left -= hullCost(x.id); post(x, f, r);
    }
    if (f.length >= 3 && inStyle(f, style)) return fitOut(f, r);
  }
}
const copy = f => f.map(x => ({ ...x, refits: x.refits.slice() }));
export function vary(f0, style, r, much = 1) {
  for (let tries = 0; tries < 30; tries++) {
    const f = copy(f0), n = 1 + Math.floor(r() * 2 * much + 0.3);
    for (let i = 0; i < n; i++) {
      const k = r(), x = pick(r, f);
      if (k < 0.32) { // stand somewhere else
        const shell = r() < 0.2 ? (x.shell === LOW ? HIGH : LOW) : x.shell, near = r() < 0.6 ? BOARD[x.cell].neighbours.filter(c => OUR_CELLS.includes(c)) : OUR_CELLS;
        const cell = pick(r, near.length ? near : OUR_CELLS), other = f.find(o => o !== x && o.shell === shell && o.cell === cell);
        if (other) { other.shell = x.shell; other.cell = x.cell; }
        x.shell = shell; x.cell = cell;
      } else if (k < 0.6) { // another ship
        const v = pick(r, VAULT.filter(v => !f.some(o => o.id === v.id)));
        x.id = v.id; x.refits = x.refits.slice(0, slots(v.id)); if (r() < 0.6) post(x, f, r);
      } else if (k < 0.85) { // another refit
        if (x.refits.length && r() < 0.7) x.refits.splice(Math.floor(r() * x.refits.length), 1);
        const l = REFIT_ORDER.filter(q => !x.refits.includes(q));
        if (x.refits.length < slots(x.id)) x.refits.push(pick(r, l));
      } else if (k < 0.93 && f.length < SHIPS) { const y = { id: pick(r, VAULT.filter(v => !f.some(o => o.id === v.id))).id, refits: [] }; f.push(y); post(y, f, r); }
      else if (f.length > 3) f.splice(f.indexOf(x), 1);
    }
    // Over budget: strip refits first, and give up if that is not enough.
    while (fleetCost(f) > BUDGET && f.some(x => x.refits.length)) { const x = pick(r, f.filter(o => o.refits.length)); x.refits.pop(); }
    if (fleetCost(f) <= BUDGET && inStyle(f, style)) return fitOut(f, r);
  }
  return copy(f0);
}
export function cross(a, b, style, r) {
  const f = [], pool = [...copy(a), ...copy(b)].map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  for (const x of pool) {
    if (f.length >= SHIPS || f.some(o => o.id === x.id) || fleetCost([...f, x]) > BUDGET) continue;
    f.push(x); if (f.some(o => o !== x && o.shell === x.shell && o.cell === x.cell)) post(x, f, r);
  }
  return inStyle(f, style) ? fitOut(f, r) : copy(a);
}
