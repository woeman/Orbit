// Already under way: an optional start at round 3. The first two waves are
// really fought, by the planner, with three different fleets, and the player
// takes over the one they like. So everything on the card happened: the ships,
// the Flux left, the damage, and what the hunter learned. No DOM, no Math.random.
import { HULLS, REFITS, DEFENCES, lastRound } from './data.js';
import { rng, hashStr, step } from './sim.js';
import { SIGNATURES } from './ships.js';
import { advise, give } from './orders.js';
import { scan, pull, refit, buildDefence, repair, startFight, resolveFight, pickSalvage, ordersOn, offeredShips, cap, repairCostOf, vaultOpen } from './game.js';
import { autoPlace, faceDir, smartSalvageIndex } from './bot.js';

export const FROM = 3; // the round the player takes over
const small = v => HULLS[v.hull].cost <= 3, is = (v, ...r) => v.roles.some(x => r.includes(x));
// want: how much this fleet likes a ship. ships: how many to buy by round. fit: refits it may buy.
// build: what goes on the ice, in order. keep: Flux it will not spend. flux: a little extra, to keep the fleets about as good as each other.
export const FLEETS = {
  pack:  { name: 'The pack', note: 'Small hulls, close together.', want: v => (small(v) ? 9 : -9) + (is(v, 'harrier') ? 2 : 0), ships: [3, 3], fit: 2, build: [], keep: 0, flux: -2 },
  big:   { name: 'One strong ship', note: 'The best hull the vault would open, and its escorts.', want: v => HULLS[v.hull].points * 4, ships: [2, 3], fit: 2, build: [], keep: 0, flux: 0 },
  ghost: { name: 'Nobody home', note: 'Dark hulls waiting behind the moon.', want: v => (is(v, 'shade') ? 12 : is(v, 'harrier') ? 5 : 0) + HULLS[v.hull].points, ships: [2, 3], fit: 2, build: [], keep: 0, flux: -2 },
  guns:  { name: 'The long guns', note: 'High orbit, at a distance.', want: v => (is(v, 'lance') ? 12 : is(v, 'picket') ? 4 : 0) + HULLS[v.hull].points, ships: [2, 3], fit: 2, build: [], keep: 0, flux: 2 },
  ice:   { name: 'Dug in', note: 'The ice does most of the shooting.', want: v => (is(v, 'picket') ? 6 : 0) + (small(v) ? 3 : 0), ships: [2, 2], fit: 0, build: ['flak', 'rail'], keep: 0, flux: -2 },
  purse: { name: 'The unspent budget', note: 'Cheap ships, and the money for better ones.', want: v => (small(v) ? 5 : 0) + (is(v, 'picket') ? 3 : 0), ships: [2, 3], fit: 0, build: [], keep: 99, flux: 3 },
};
export const FLEET_IDS = Object.keys(FLEETS);

function prep(s, id) {
  const T = FLEETS[id], r = rng(hashStr(s.seed + ':muster:' + id + ':' + s.round)), luck = new Map(s.vault.map(v => [v.id, r() * 5]));
  for (const f of s.fleet) if (f.damaged && s.flux >= repairCostOf(f)) repair(s, f.uid);
  // The whole open vault, not the six on offer: these fleets were chosen on purpose.
  const real = s.offers, n = Math.min(T.ships[s.round - 1], cap(s));
  s.offers = s.vault.filter(v => vaultOpen(s, v)).map(v => v.id);
  while (s.fleet.length < n) {
    const left = n - s.fleet.length - 1, v = offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux - 2 * left).sort((a, b) => T.want(b) + luck.get(b.id) - T.want(a) - luck.get(a.id))[0];
    if (!v || !pull(s, v.id).ok) break;
  }
  s.offers = real.filter(x => s.vault.some(v => v.id === x));
  for (const k of T.build) if (s.flux >= DEFENCES[k].cost && !s.defences.some(d => d.type === k)) buildDefence(s, [0, 1, 2, 3, 4, 5].find(i => !s.defences.some(d => d.site === i)), k);
  for (const p of s.parts.slice()) { const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(p)); if (f) refit(s, f.uid, p, { free: true }); }
  let fits = T.fit;
  for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
    const k = (SIGNATURES[f.power] || {}).match;
    if (fits && k && !f.refits.includes(k) && f.refits.length < HULLS[f.hull].slots && s.flux - REFITS[k].cost >= T.keep) { refit(s, f.uid, k); fits--; }
  }
  scan(s);
  autoPlace(s, faceDir(s));
}
// The run as it stands at round 3 if this fleet had held the ice. The run given is not touched.
export function musterAs(run, id) {
  const s = JSON.parse(JSON.stringify(run));
  while (s.round < FROM && s.phase !== 'over') {
    prep(s, id);
    const f = startFight(s);
    if (!f.ok) return null;
    const b = f.battle;
    while (!b.over) { const o = ordersOn(s) && advise(b); if (o) give(b, o); step(b); }
    resolveFight(s, b);
    if (s.phase === 'salvage') pickSalvage(s, smartSalvageIndex(s));
  }
  if (s.phase !== 'prep') return null;
  s.flux += FLEETS[id].flux;
  s.x = { ...(s.x || {}), m: id };
  return s;
}
// Three fleets for this run, the same three for the same seed.
export function musterChoice(run) {
  const r = rng(hashStr(run.seed + ':muster')), bag = FLEET_IDS.slice(), out = [];
  while (bag.length && out.length < 3) { const id = bag.splice(Math.floor(r() * bag.length), 1)[0], s = musterAs(run, id); if (s) out.push({ id, s }); }
  return out;
}
export const canMuster = s => !s.camp && !s.duel && !(s.x && s.x.daily) && s.round === 1 && s.phase === 'prep' && !s.history.length && lastRound(s) > FROM;
