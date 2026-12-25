// Player strategies for the hunter tournament. Each is a set of numbers, so
// they can be bred against the hunter the way the hunter is bred against them.
import { BOARD, LOW, HIGH, BEARINGS, dot, norm, add, scale } from '../src/geo.js';
import { HULLS, ROLE_ORDER, REFITS, RULES, DEFENCES, COLONY } from '../src/data.js';
import { rng, hashStr } from '../src/sim.js';
import { SIGNATURES } from '../src/ships.js';

const FIT = { picket: ['plate', 'mend', 'aegis', 'coil'], lance: ['spine', 'coil', 'relay'], shade: ['baffle', 'coil', 'veil'], harrier: ['drive', 'coil', 'aegis'] };
const DEF = ['flak', 'rail', 'shield', 'spire'];
// role: taste for each role. size: taste for big hulls. at: how far round from
// the facing side each role stands (1 facing, -1 far side), and in which orbit.
// ice: 1 faces the colony, 0 faces the wave. scan, dodge (leaves ranged cells),
// restless (moves for the sake of it), guard (Flux into defences), post (keeps one ship on the empty side).
const P = (role, size, at, high, x) => ({ role, size, at, high, ice: 0.8, scan: 0.3, dodge: 0.5, restless: 0, guard: 0.4, fit: 0.6, post: 0, ...x });
export const STYLES = {
  parker:  P([3, 1.5, 0.2, 0.2], 1.5, [0.98, 0.9, -0.5, 0.6], [0, 1, 0, 1], { ice: 1, scan: 0, dodge: 0, guard: 0.7 }),
  fortress: P([2, 2, 0.4, 0.3], 0.8, [0.95, 0.8, 0, 0.6], [0, 1, 0, 1], { ice: 1, scan: 0, dodge: 0.6, guard: 1 }),
  ghost:   P([0.7, 0.5, 3, 0.4], 0.5, [0.95, 0.7, -0.6, 0.2], [0, 1, 0, 1], { ice: 0.4, scan: 1, dodge: 0.5 }),
  sniper:  P([0.8, 3, 0.4, 0.3], 0.8, [0.95, 0.6, -0.5, 0.2], [0, 1, 0, 1], { ice: 0.7, scan: 0.5 }),
  swarm:   P([1, 1, 1, 2], -1.5, [0.9, 0.7, -0.4, 0.3], [0, 1, 0, 1], { ice: 0.7, scan: 0.4 }),
  diver:   P([1, 0.7, 0.5, 3], 0.6, [0.95, 0.7, -0.5, 0.1], [0, 1, 0, 1], { ice: 0.6, scan: 0.5 }),
  allround: P([1.5, 1.5, 1.2, 1], 0.7, [0.95, 0.7, -0.5, 0.2], [0, 1, 0, 1], { ice: 0.8, scan: 0.6, dodge: 1, post: 0.5 }),
  dancer:  P([1.5, 1.2, 0.8, 1.2], 0.4, [0.9, 0.7, -0.3, 0.3], [0, 1, 0, 1], { ice: 0.5, scan: 0.8, dodge: 1, restless: 0.8 }),
};
export const STYLE_IDS = Object.keys(STYLES);

export function mutate(p, r, k = 0.25) {
  const q = structuredClone(p), n = () => (r() + r() + r() - 1.5) * 1.6 * k;
  q.role = q.role.map(x => Math.max(0.05, x * Math.exp(n())));
  q.at = q.at.map(x => Math.max(-1, Math.min(1, x + n())));
  q.high = q.high.map(x => (r() < 0.08 ? 1 - x : x));
  q.size += n() * 1.5;
  for (const key of ['ice', 'scan', 'dodge', 'restless', 'guard', 'fit', 'post']) q[key] = Math.max(0, Math.min(1, q[key] + n()));
  return q;
}

// One prep phase through the same commands a person uses. G is the game module,
// so an older build can be played for comparison.
export function prep(G, s, p) {
  const r = rng(hashStr('player:' + s.seed + ':' + s.round)), cost = v => HULLS[v.hull].cost;
  const have = role => s.fleet.filter(f => f.roles[0] === role).length;
  const worth = v => { const i = ROLE_ORDER.indexOf(v.roles[0]); return p.role[i] / (1 + 0.6 * have(v.roles[0])) * 4 + p.size * HULLS[v.hull].points + (hashStr(s.seed + v.id) % 10) / 10; };
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
  if (s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= COLONY.repairCost + 2) G.repairColony(s);
  if (r() < p.scan) G.scan(s);
  let guard = 12;
  while (s.fleet.length < G.cap(s) && guard-- > 0) {
    let o = G.offeredShips(s).filter(v => cost(v) <= s.flux);
    if (!o.length && s.flux >= 3) { G.rerollOffers(s); o = G.offeredShips(s).filter(v => cost(v) <= s.flux); }
    if (!o.length) break;
    G.pull(s, o.sort((a, b) => worth(b) - worth(a))[0].id);
  }
  // Trade up once the fleet is full.
  if (s.fleet.length >= G.cap(s)) {
    const drop = s.fleet.filter(f => !f.refits.length).sort((a, b) => worth(a) - worth(b))[0];
    const take = drop && G.offeredShips(s).filter(v => cost(v) <= s.flux + Math.floor(cost(drop) / 2)).sort((a, b) => worth(b) - worth(a))[0];
    if (take && worth(take) > worth(drop) + 1) { G.sendBack(s, drop.uid); G.pull(s, take.id); }
  }
  if (s.round >= 2) for (let i = 0; i < 6; i++) {
    const t = DEF[s.defences.length % DEF.length];
    if (s.defences.length >= p.guard * 5 || s.flux < DEFENCES[t].cost + 2) break;
    const site = [0, 1, 2, 3, 4, 5].find(k => !s.defences.some(d => d.site === k));
    if (site == null || !G.buildDefence(s, site, t).ok) break;
  }
  if (G.reinforceDefence) for (const d of s.defences) if (!d.reinforced && s.flux >= 3 + 2 + (1 - p.guard) * 6) G.reinforceDefence(s, d.site);
  for (const part of s.parts.slice()) { const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part)); if (f) G.refit(s, f.uid, part, { free: true }); }
  const spare = Math.round((1 - p.fit) * 8) + 1;
  for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
    const own = SIGNATURES[f.power];
    for (const k of [own && own.match, ...FIT[f.roles[0]]]) if (k && !f.refits.includes(k) && f.refits.length < HULLS[f.hull].slots && s.flux - REFITS[k].cost >= spare) G.refit(s, f.uid, k);
  }
  arrange(G, s, p, r);
}

function arrange(G, s, p, r) {
  const home = G.colonyDir();
  let wave = home;
  if (s.scanned) wave = BEARINGS[s.wave.approach].dir;
  else if (!s.colony.known && s.memory.length) wave = BEARINGS[s.memory.at(-1).approach].dir;
  const face = norm(add(scale(home, p.ice + 0.01), scale(wave, 1 - p.ice)));
  // Whoever watches the empty side: the fastest ship left.
  const byPts = s.fleet.slice().sort((a, b) => (a.damaged - b.damaged) || HULLS[b.hull].points - HULLS[a.hull].points).slice(0, G.cap(s));
  const post = s.round >= 3 && r() < p.post ? byPts.slice().sort((a, b) => HULLS[a.hull].moveS - HULLS[b.hull].moveS)[0] : null;
  const spot = f => {
    if (f === post) return [HIGH, scale(home, -1), 0.95];
    const i = ROLE_ORDER.indexOf(f.roles[0]);
    return [p.high[i] ? HIGH : LOW, f.roles[0] === 'shade' && s.scanned ? wave : face, p.at[i]];
  };
  const off = (f, sh, c) => { const [w, d, t] = spot(f); return Math.abs(dot(BOARD[c].dir, d) - t) + (sh !== w ? 0.5 : 0); };
  for (const f of s.fleet) if (f.placed && !byPts.includes(f)) G.unplace(s, f.uid);
  const cells = f => BOARD.map(c => c.id).sort((a, b) => off(f, spot(f)[0], a) - off(f, spot(f)[0], b));
  const marked = f => (G.isRanged ? G.isRanged(s, f) : false);
  for (const f of byPts) {
    const [shell] = spot(f);
    if (f.placed) {
      const step = marked(f) && r() < p.dodge, itch = r() < p.restless;
      if (!step && !itch && off(f, f.placed.shell, f.placed.cell) < 0.45) continue;
      if (step && G.burnFlux && G.energyLeft(s) < G.moveCost(f) && s.flux >= RULES.burnFlux + 2) G.burnFlux(s);
      for (const c of cells(f).slice(0, 8)) if (c !== f.placed.cell && !G.occupant(s, shell, c)) { G.place(s, f.uid, shell, c); break; }
    } else for (const c of cells(f)) if (!G.occupant(s, shell, c) && G.place(s, f.uid, shell, c).ok) break;
  }
}

// Plays a whole run and returns how much it hurt, 0 to 1 a round, with any
// round the player never reached counted as a full loss.
export function playStyle({ G, B, runToEnd }, seed, p, level = 'standard', mind = null, buildWave = null, know = null) {
  const s = G.newRun(seed, level), harm = [];
  const hulls = {}, feats = []; // what the hunter sent, and what it knew each round
  while (s.phase !== 'over') {
    if (mind) buildWave(s, G.colonyDir(), mind);
    prep(G, s, p);
    for (const w of s.wave.ships) hulls[w.pattern] = (hulls[w.pattern] || 0) + 1;
    if (know && s.round >= 3) feats.push(know(s));
    const was = s.colony.hp, f = G.startFight(s);
    if (!f.ok) break;
    runToEnd(f.battle);
    G.resolveFight(s, f.battle);
    const e = s.history.at(-1);
    harm.push(Math.min(1, (e.exposureDelta + 3 * e.lost.length + (was - s.colony.hp) / 12) / 40));
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  while (harm.length < RULES.rounds) harm.push(1);
  return { s, hulls, feats, harm: harm.reduce((a, b) => a + b, 0) / RULES.rounds, won: !!(s.over && s.over.won) };
}
