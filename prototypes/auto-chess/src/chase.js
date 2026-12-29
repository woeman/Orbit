// Press on: after a wave is stopped, its rearguard (the tail) is still leaving orbit.
// The player can send the fleet after it at once, with every ship as the fight
// left it. Win, and each ship still flying earns a stripe and the salvage
// pays twice. Lose, and there is none. Off unless a run has x.c. No DOM and no Math.random.
import { BOARD, LOW, HIGH, APPROACH, BEARINGS, dot } from './geo.js';
import { HULLS, HUNTER_PATTERNS, RULES, HUNTER, LEVELS, STRIPE, STRIPES_MAX, patternPoints, lastRound } from './data.js';
import { rng, hashStr, createBattle } from './sim.js';
import { ORDER, ORDER_LIST } from './orders.js';
import { sectorOf } from './replay/sectors.js';

// The tail is matched to what is left of the fleet, somewhat over or under, but
// never bigger than its share of the wave. worth: an armada hull with its power
// beats a hunter hull of its class by about this much, so equal bars are
// one the player should take (measured with tools/chase.mjs: about 70% are won). A fleet with too little left gets no offer.
export const CHASE = { from: 3, size: 1.1, match: [0.7, 1.15], least: 4, breach: 3, worth: 1.3 };
export const PCT = Math.round(STRIPE * 100);
// What may be found in the tail. Nothing that needs a colony, and no Listener.
const POOL = { seeker: 1, needle: 1, spear: 1.3, warden: 1.1, veiled: 0.8, cantor: 1, brood: 1, bulwark: 1.2, hollow: 0.8 };
const FROM = { cantor: 4, brood: 4, bulwark: 5, hollow: 6 };
const strength = list => CHASE.worth * list.reduce((t, u) => t + HULLS[u.hull].points * u.frac * (1 + 2 * STRIPE * (u.rank || 0)), 0);

// Called when a round is settled. b is the fight just won.
export function offer(s, b) {
  s.chase = null;
  if (!(s.x && s.x.c) || s.camp || s.duel || b.result !== 'win' || s.round < CHASE.from || s.round >= lastRound(s)) return;
  const fit = b.units.filter(u => u.side === 0 && !u.fixed && u.alive).map(u => ({ uid: u.uid, hull: u.hull, frac: u.power === 'freight' ? 1 : +Math.max(0.05, Math.min(1, u.hp / u.maxHp)).toFixed(3), rank: u.rank || 0 }));
  if (fit.length < 2 || strength(fit) < CHASE.least) return;
  const r = rng(hashStr(s.seed + ':' + s.round + ':chase'));
  const [lo, hi] = CHASE.match, most = RULES.waveBudget[s.round - 1] * (s.round === CHASE.from ? 1 : CHASE.size);
  let budget = Math.max(CHASE.least, Math.round(Math.min(most, strength(fit) * (lo + (hi - lo) * r())) * LEVELS[s.level || 'standard'].wave)), guard = 30;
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
// Both sides in hull points, the same measure the waves are built with.
export const ours = c => Math.max(1, Math.round(strength(c.fit)));
export const theirs = c => c.ships.reduce((t, k) => t + patternPoints(k), 0);
export const ordersLeft = c => (c.energy == null ? null : Math.min(ORDER_LIST.length - c.used.length, Math.floor(c.energy / ORDER.cost)));
export const hullLeft = c => Math.round(100 * c.fit.reduce((t, f) => t + f.frac, 0) / c.fit.length);

export function start(s, specs) {
  const c = s.chase;
  if (s.phase !== 'salvage' || !c) return { ok: false, msg: 'There is nothing left to follow.' };
  const frac = new Map(c.fit.map(f => [f.uid, f.frac]));
  const mine = specs.filter(u => u.side === 0 && !u.kind && frac.has(u.uid)).map(u => ({ ...u, hpFrac: frac.get(u.uid), ranged: false }));
  const dir = BEARINGS[s.wave.approach].dir, cells = BOARD.map(x => x.id).sort((p, q) => dot(BOARD[q].dir, dir) - dot(BOARD[p].dir, dir));
  const foes = [];
  c.ships.forEach((k, i) => {
    const p = HUNTER_PATTERNS[k], base = { side: 1, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: (p.refits || []).slice(), cell: cells[i], hpFrac: 1, group: 'main', pattern: k };
    foes.push({ ...base, uid: 100 + i, shell: APPROACH });
    const y = HUNTER_PATTERNS.splinter;
    for (let j = 0; j < (p.hatch || 0); j++) foes.push({ ...base, uid: 150 + i * 2 + j, name: y.name, hull: y.hull, roles: y.roles.slice(), refits: [], shell: HIGH, pattern: 'splinter', hatchOf: 100 + i });
  });
  const b = createBattle([...mine, ...foes], hashStr(s.seed + ':' + s.round + ':chase-fight'), { approachDir: dir, listen: HUNTER[s.level || 'standard'], moon: s.moon, sector: sectorOf(s), orders: c.energy });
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
  if (won) s.salvageTwice = true; else s.salvage = []; // double or nothing
  s.chase = null; s.chasing = false; s.phase = 'salvage';
  if (s.exposure >= E.max) { s.phase = 'over'; s.over = { won: false, why: 'Exposure reached 100. The hunter has found Earth.' }; }
  return { ok: true, entry };
}

// The planner's judgement, for watch mode and the balance bots.
export function worthIt(s) {
  const c = s.chase; if (!c) return false;
  return s.exposure < 80 && c.fit.length >= 2 && strength(c.fit) >= theirs(c) * 1.1;
}
