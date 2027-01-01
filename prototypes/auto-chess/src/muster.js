// Already under way: an optional start at round 3. The first two waves are
// really fought, by the planner, with three different fleets, and the player
// takes over the one they like. So everything on the card happened: the ships,
// the Flux left, the damage, and what the hunter learned. No DOM, no Math.random.
import { HULLS, REFITS, DEFENCES, DERELICTS, COLONY, lastRound } from './data.js';
import { rng, hashStr, step } from './sim.js';
import { SIGNATURES } from './ships.js';
import { advise, give } from './orders.js';
import { scan, pull, refit, buildDefence, repair, startFight, resolveFight, pickSalvage, ordersOn, offeredShips, cap, repairCostOf, vaultOpen } from './game.js';
import { autoPlace, faceDir, smartSalvageIndex } from './bot.js';

export const FROM = 3; // the round the player takes over
const small = v => HULLS[v.hull].cost <= 3, is = (v, ...r) => v.roles.some(x => r.includes(x));
// want: how much this fleet likes a ship; lead: what its first ship must be. ships: how many to buy by round.
// fit: refits it may buy. build: what goes on the ice, in order. keep: Flux it will not spend. flux: a little more or less, so the fleets are about as good as each other.
// early: the vault opens its next levels this many rounds sooner for this fleet's purchases.
// good, bad: what to expect. They must be true of every fleet of the kind, and come from rules the game has.
const big = v => HULLS[v.hull].cost >= 4;
export const FLEETS = {
  pack:  { name: 'The pack', good: 'Small hulls: three or more make each other stronger.', bad: 'Each one is thin.', want: v => (small(v) ? 9 : -99) + (is(v, 'harrier') ? 2 : 0), lead: small, ships: [3, 4], fit: 2, build: [], keep: 0, flux: -2 },
  big:   { name: 'Heavy hulls', good: 'Big ships that can take a beating.', bad: 'Only a few of them.', want: v => (big(v) ? 20 : 0) - HULLS[v.hull].points, lead: big, early: 2, ships: [2, 2], fit: 2, build: [], keep: 0, flux: 0 },
  ghost: { name: 'Nobody home', good: 'Shades, hidden behind the moon.', bad: 'Little stands in front of the colony.', want: v => (is(v, 'shade') ? 20 : is(v, 'harrier') ? 4 : 0), lead: v => is(v, 'shade'), ships: [2, 3], fit: 2, build: [], keep: 0, flux: 0 },
  guns:  { name: 'The long guns', good: 'Lances, which fire from far away.', bad: 'Weak against anything that gets close.', want: v => (is(v, 'lance') ? 20 : is(v, 'picket') ? 4 : 0), lead: v => is(v, 'lance'), ships: [2, 3], fit: 2, build: [], keep: 0, flux: 2 },
  ice:   { name: 'Dug in', good: 'Guns on the ice, round the colony.', bad: 'A small fleet.', want: v => (is(v, 'picket') ? 6 : 0) + (small(v) ? 3 : 0), lead: () => true, ships: [2, 2], fit: 0, build: ['flak', 'rail'], keep: 0, flux: 0 },
  purse: { name: 'The unspent budget', good: 'Money saved for bigger ships.', bad: 'Small, plain ships until you spend it.', want: v => (small(v) ? 9 : 0) + (is(v, 'picket') ? 2 : 0) - HULLS[v.hull].cost, lead: small, ships: [2, 3], fit: 0, build: [], keep: 99, flux: -2 },
};
export const FLEET_IDS = Object.keys(FLEETS);

function prep(s, id, go) {
  const T = FLEETS[id], r = rng(hashStr(s.seed + ':muster:' + id + ':' + s.round + ':' + go)), luck = new Map(s.vault.map(v => [v.id, r() * 5]));
  for (const f of s.fleet) if (f.damaged && s.flux >= repairCostOf(f)) repair(s, f.uid);
  // The whole open vault, not the six on offer: these fleets were chosen on purpose.
  const mods = s.mods; if (T.early) s.mods = { ...(mods || {}), early: ((mods || {}).early || 0) + T.early };
  const real = s.offers, n = Math.min(T.ships[s.round - 1], cap(s));
  s.offers = s.vault.filter(v => vaultOpen(s, v)).map(v => v.id);
  while (s.fleet.length < n) {
    const left = n - s.fleet.length - 1, v = offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux - 2 * left && (s.fleet.length || T.lead(x))).sort((a, b) => T.want(b) + luck.get(b.id) - T.want(a) - luck.get(a.id))[0];
    if (!v || !pull(s, v.id).ok) break;
  }
  s.mods = mods;
  s.offers = real.filter(x => s.vault.some(v => v.id === x));
  for (const k of T.build) if (s.flux >= DEFENCES[k].cost && !s.defences.some(d => d.type === k)) buildDefence(s, [0, 1, 2, 3, 4, 5].find(i => !s.defences.some(d => d.site === i)), k);
  for (const p of s.parts.slice()) { const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(p)); if (f) refit(s, f.uid, p, { free: true }); }
  let buy = T.fit;
  for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
    const k = (SIGNATURES[f.power] || {}).match;
    if (buy && k && !f.refits.includes(k) && f.refits.length < HULLS[f.hull].slots && s.flux - REFITS[k].cost >= T.keep) { refit(s, f.uid, k); buy--; }
  }
  scan(s);
  autoPlace(s, faceDir(s));
}
// Salvage that suits the fleet: a wreck only if it is the right kind of ship.
function salvage(s, id) {
  const T = FLEETS[id], i = smartSalvageIndex(s), o = s.salvage[i];
  if (o.kind !== 'derelict' || fits(T, DERELICTS.find(d => d.id === o.id))) return i;
  return Math.max(0, s.salvage.findIndex(x => x.kind !== 'derelict'));
}
const fits = (T, v) => T.want(v) >= 6 && T.lead(v);
function play(run, id, go) {
  const s = JSON.parse(JSON.stringify(run));
  while (s.round < FROM && s.phase !== 'over') {
    prep(s, id, go);
    const f = startFight(s);
    if (!f.ok) return null;
    const b = f.battle;
    while (!b.over) { const o = ordersOn(s) && advise(b); if (o) give(b, o); step(b); }
    resolveFight(s, b);
    if (s.round === 1) delete s.memory[0].cells; // no ship is handed over in a cell the hunter has the range of
    if (s.phase === 'salvage') pickSalvage(s, salvage(s, id));
  }
  return s.phase === 'prep' ? s : null;
}
// The run as it stands at round 3 if this fleet had held the ice. The run given
// is not touched. It tries a few fleets of the kind and keeps the first that came through well.
const harm = s => s.exposure + (COLONY.hp - s.colony.hp) / 8 + 30 * s.history.filter(h => h.result !== 'win').length + 4 * s.fleet.filter(f => f.damaged).length;
export function musterAs(run, id) {
  let best = null;
  for (let go = 0; go < 6 && !(best && harm(best) <= 6); go++) { const s = play(run, id, go); if (s && (!best || harm(s) < harm(best))) best = s; }
  if (!best) return null;
  best.flux = Math.max(0, best.flux + FLEETS[id].flux);
  best.x = { ...(best.x || {}), m: id };
  return best;
}
// Three fleets for this run, the same three for the same seed.
export function musterChoice(run) {
  const r = rng(hashStr(run.seed + ':muster')), bag = FLEET_IDS.slice(), out = [];
  while (bag.length && out.length < 3) { const id = bag.splice(Math.floor(r() * bag.length), 1)[0], s = musterAs(run, id); if (s) out.push({ id, s }); }
  return out;
}
export const canMuster = s => !s.camp && !s.duel && !(s.x && s.x.daily) && s.round === 1 && s.phase === 'prep' && !s.history.length && lastRound(s) > FROM;
