// Who is playing in the show. The planner from bot.js, and three with a taste of
// their own. Each one uses the same commands as a player and pays for everything.
import * as G from '../game.js';
import * as Bot from '../bot.js';
import { HULLS, REFITS, DEFENCES, COLONY } from '../data.js';
import { SIGNATURES } from '../ships.js';
import { chooseSector } from '../replay/sectors.js';
import { runToEnd, step } from '../sim.js';
import { advise, give } from '../orders.js';

const cost = v => HULLS[v.hull].cost;
const TASTE = {
  // Ships that hide. Cheap ones first, so there are always several.
  shade: v => (v.roles.includes('shade') ? 40 : v.roles.includes('harrier') ? 14 : 0) + cost(v),
  // The biggest hull money can buy, and nothing for show.
  heavy: v => cost(v) * 10 + (v.roles.includes('lance') ? 3 : 0),
  // A swarm.
  pack: v => (cost(v) <= 3 ? 40 : 0) - cost(v) * 4,
};
const FITS = { shade: ['veil', 'baffle', 'coil', 'drive'], heavy: ['coil', 'spine', 'plate', 'aegis'], pack: ['coil', 'drive', 'plate'] };

function tastePrep(s, who) {
  const like = TASTE[who], buy = v => G.pull(s, v.id).ok;
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
  if (s.fleet.filter(f => !f.fresh).length <= 1 || !s.colony.known) G.scan(s);
  if (s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= G.patchCost(s) + 2) G.repairColony(s);
  for (let n = 0; n < 10 && s.fleet.length < G.cap(s); n++) {
    const can = G.offeredShips(s).filter(v => cost(v) <= s.flux).sort((a, b) => like(b) - like(a) || (a.id < b.id ? -1 : 1))[0];
    if (!can) break;
    // One more look at the vault before settling for a ship it has no taste for.
    if (n < 2 && like(can) < 30 && s.flux > cost(can) + 1) { G.rerollOffers(s); continue; }
    if (!buy(can)) break;
  }
  // A full fleet trades its plainest ship for a better one.
  if (s.fleet.length >= G.cap(s)) {
    const drop = s.fleet.filter(f => !f.refits.length).sort((a, b) => like(a) - like(b))[0];
    const want = drop && G.offeredShips(s).filter(v => cost(v) <= s.flux + Math.floor(cost(drop) / 2)).sort((a, b) => like(b) - like(a))[0];
    if (want && like(want) > like(drop) + 4 && G.sendBack(s, drop.uid).ok) buy(want);
  }
  if (s.round >= 3) for (const t of ['flak', 'rail', 'shield']) if (!s.defences.some(d => d.type === t) && s.flux >= DEFENCES[t].cost + 3) { G.buildDefence(s, s.defences.length, t); break; }
  const open = f => f.refits.length < HULLS[f.hull].slots;
  for (const p of s.parts.slice()) { const f = s.fleet.find(x => open(x) && !x.refits.includes(p)); if (f) G.refit(s, f.uid, p, { free: true }); }
  for (const f of s.fleet.slice().sort((a, b) => cost(b) - cost(a))) for (const k of [SIGNATURES[f.power] && SIGNATURES[f.power].match, ...FITS[who]]) {
    if (k && open(f) && !f.refits.includes(k) && REFITS[k].cost <= s.flux - 2) G.refit(s, f.uid, k);
  }
  Bot.autoPlace(s, Bot.faceDir(s));
}
export function prep(s, who, sector) {
  if (s.sector && !s.sector.pick) chooseSector(s, sector && s.sector.options.includes(sector) ? sector : s.sector.options[0]);
  if (who === 'smart') Bot.smartPrep(s); else if (who === 'casual') Bot.casualPrep(s); else tastePrep(s, who);
}
// Plays on with nobody watching until the wanted round is about to open.
export function skipTo(s, who, round, opt = {}, seen = null) {
  while (s.phase !== 'over' && !(s.phase === 'prep' && s.round >= round)) {
    if (s.phase === 'route') { G.takeRoute(s, opt.route[s.round]); continue; }
    if (s.phase === 'salvage') { Bot.smartSalvage(s); continue; }
    prep(s, who, opt.sector);
    const f = G.startFight(s);
    if (!f.ok) return null;
    if (G.ordersOn(s)) while (!f.battle.over) { const k = advise(f.battle); if (k) give(f.battle, k); step(f.battle); } else runToEnd(f.battle);
    const sec = s.sector && s.sector.pick, field = s.field && s.field.id;
    G.resolveFight(s, f.battle);
    if (seen) seen(s, f.battle, sec, field);
  }
  return s.phase === 'over' ? null : s;
}
