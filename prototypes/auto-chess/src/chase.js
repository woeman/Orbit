// Press on: after a wave is stopped, the hunter's tail is still leaving orbit.
// The player can send the fleet after it at once, with every ship as the fight
// left it. Win, and each ship still flying earns a stripe. Lose, and the hunter
// takes something home. Off unless a run has x.c. No DOM and no Math.random.
import { BOARD, LOW, HIGH, APPROACH, BEARINGS, dot } from './geo.js';
import { HULLS, HUNTER_PATTERNS, RULES, HUNTER, LEVELS, STRIPE, STRIPES_MAX, patternPoints, lastRound } from './data.js';
import { rng, hashStr, createBattle } from './sim.js';
import { sectorOf } from './replay/sectors.js';

export const CHASE = { from: 3, size: 0.6, first: 1, breach: 3 }; // first: the round 3 tail is as big as its wave was, because fleets are still whole then
export const PCT = Math.round(STRIPE * 100);
// What may be found in the tail. Nothing that needs a colony, and no Listener.
const POOL = { seeker: 1, needle: 1, spear: 1.3, warden: 1.1, veiled: 0.8, cantor: 1, brood: 1, bulwark: 1.2, hollow: 0.8 };
const FROM = { cantor: 4, brood: 4, bulwark: 5, hollow: 6 };
const strength = list => list.reduce((t, u) => t + HULLS[u.hull].points * u.frac, 0);

// Called when a round is settled. b is the fight just won.
export function offer(s, b) {
  s.chase = null;
  if (!(s.x && s.x.c) || s.camp || s.duel || b.result !== 'win' || s.round < CHASE.from || s.round >= lastRound(s)) return;
  const fit = b.units.filter(u => u.side === 0 && !u.fixed && u.alive).map(u => ({ uid: u.uid, hull: u.hull, frac: u.power === 'freight' ? 1 : +Math.max(0.05, Math.min(1, u.hp / u.maxHp)).toFixed(3) }));
  if (!fit.length) return;
  const r = rng(hashStr(s.seed + ':' + s.round + ':chase'));
  let budget = Math.max(3, Math.round(RULES.waveBudget[s.round - 1] * LEVELS[s.level || 'standard'].wave * (s.round === CHASE.from ? CHASE.first : CHASE.size))), guard = 30;
  const picked = [];
  while (budget > 0 && guard-- > 0) {
    const can = Object.entries(POOL).filter(([k]) => s.round >= (FROM[k] || 1) && patternPoints(k) <= budget && picked.filter(x => x === k).length < 2);
    if (!can.length) break;
    let x = r() * can.reduce((t, [, w]) => t + w, 0), pick = can[0][0];
    for (const [k, w] of can) { x -= w; if (x <= 0) { pick = k; break; } }
    picked.push(pick); budget -= patternPoints(pick);
  }
  picked.sort((a, c) => patternPoints(c) - patternPoints(a));
  s.chase = { ships: picked, fit, energy: b.orders ? b.orders.energy : null, used: b.orders ? b.orders.used.slice() : [] };
}

// 'a Spear and 2 Seekers'
export function namesOf(c) {
  const n = new Map(); for (const k of c.ships) n.set(k, (n.get(k) || 0) + 1);
  const parts = [...n].map(([k, m]) => (m > 1 ? m + ' ' + HUNTER_PATTERNS[k].name + 's' : 'a ' + HUNTER_PATTERNS[k].name));
  return parts.length < 2 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1);
}
export const hullLeft = c => Math.round(100 * c.fit.reduce((t, f) => t + f.frac, 0) / c.fit.length);

export function start(s, specs) {
  const c = s.chase;
  if (s.phase !== 'salvage' || !c) return { ok: false, msg: 'There is nothing left to follow.' };
  const frac = new Map(c.fit.map(f => [f.uid, f.frac]));
  const ours = specs.filter(u => u.side === 0 && !u.kind && frac.has(u.uid)).map(u => ({ ...u, hpFrac: frac.get(u.uid), ranged: false }));
  const dir = BEARINGS[s.wave.approach].dir, cells = BOARD.map(x => x.id).sort((p, q) => dot(BOARD[q].dir, dir) - dot(BOARD[p].dir, dir));
  const theirs = [];
  c.ships.forEach((k, i) => {
    const p = HUNTER_PATTERNS[k], base = { side: 1, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: (p.refits || []).slice(), cell: cells[i], hpFrac: 1, group: 'main', pattern: k };
    theirs.push({ ...base, uid: 100 + i, shell: APPROACH });
    const y = HUNTER_PATTERNS.splinter;
    for (let j = 0; j < (p.hatch || 0); j++) theirs.push({ ...base, uid: 150 + i * 2 + j, name: y.name, hull: y.hull, roles: y.roles.slice(), refits: [], shell: HIGH, pattern: 'splinter', hatchOf: 100 + i });
  });
  const b = createBattle([...ours, ...theirs], hashStr(s.seed + ':' + s.round + ':chase-fight'), { approachDir: dir, listen: HUNTER[s.level || 'standard'], moon: s.moon, sector: sectorOf(s), orders: c.energy });
  if (b.orders) b.orders.used = c.used.slice(); // an order given in the first fight is spent
  for (const u of b.units) if (u.side === 0) u.hp = Math.max(1, Math.round(u.maxHp * frac.get(u.uid))); // hull a power adds does not heal old damage
  b.chase = true;
  s.phase = 'fight'; s.chasing = true;
  return { ok: true, battle: b };
}

// Settles the chase and goes back to the salvage. Freight comes back whole.
export function settle(s, b) {
  const won = b.result === 'win', E = RULES.exposure, entry = s.history.at(-1), was = s.exposure;
  const pts = Math.round(b.survivors.reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0));
  const delta = won ? E.escapePoint * pts : CHASE.breach + E.perSurvivorPoint * pts;
  s.exposure = Math.min(E.max, s.exposure + delta);
  const lost = [], striped = [];
  for (const u of b.units) {
    if (u.side !== 0) continue;
    const f = s.fleet.find(x => x.uid === u.uid);
    if (!u.alive) { f.damaged = f.power !== 'freight'; lost.push(f.name); }
    else if (won && (f.rank || 0) < STRIPES_MAX) { f.rank = (f.rank || 0) + 1; striped.push(f.name); }
  }
  s.flux += b.loot;
  const foes = b.units.filter(u => u.side === 1 && !u.dormant);
  entry.chase = { won, lost, striped, gained: s.exposure - was, loot: b.loot, kills: foes.filter(u => !u.alive).length, size: foes.length, seconds: Math.round(b.tick / RULES.tickHz),
    fleet: b.units.filter(u => u.side === 0).map(u => ({ name: u.name, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })).sort((p, q) => q.dealt - p.dealt) };
  entry.exposure = s.exposure;
  s.chase = null; s.chasing = false; s.phase = 'salvage';
  if (s.exposure >= E.max) { s.phase = 'over'; s.over = { won: false, why: 'Exposure reached 100. The hunter has found Earth.' }; }
  return { ok: true, entry };
}

// The planner's judgement, for watch mode and the balance bots.
export function worthIt(s) {
  const c = s.chase; if (!c) return false;
  return s.exposure < 80 && c.fit.length >= 2 && strength(c.fit) >= 0.9 * c.ships.reduce((t, k) => t + patternPoints(k), 0);
}
