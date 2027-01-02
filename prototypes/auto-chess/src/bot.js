// Bots that play a run through the same commands as the page. The smart bot
// drives watch mode and explains each choice in a caption.
import { BOARD, LOW, HIGH, BEARINGS, dot } from './geo.js';
import { HULLS, ROLES, REFITS, VAULT, RULES, DEFENCES, COLONY, REINFORCE } from './data.js';
import { norm, add, scale } from './geo.js';
import { SIGNATURES, deskOf, deskCounts } from './ships.js';
import * as G from './game.js';
import { rng, hashStr } from './sim.js';
import { grade } from './fields/fields.js';

const PREF = ['margin', 'escrow', 'ledger', 'bylaw', 'audit', 'amort', 'under', 'hush', 'clause', 'tally', 'hands', 'sovereign',
  'lien', 'stamp', 'diligence', 'opening', 'silent', 'copy', 'bid', 'petty',
  'receiver', 'contingency', 'hold', 'float', 'paper', 'bearer', 'session', 'sale', 'lost', 'standing', 'blind',
  'bond', 'minute', 'sealed', 'consol', 'notice'];
const prefRank = id => { const i = PREF.indexOf(id); return i < 0 ? PREF.length : i; };
const FIT_PREF = { picket: ['plate', 'mend', 'coil', 'aegis', 'flak'], lance: ['spine', 'coil', 'relay', 'mast'], shade: ['baffle', 'coil', 'veil', 'drive'], harrier: ['drive', 'coil', 'aegis', 'flak'] };

const POWER_VALUE = {
  margin: 16, lien: 19, escrow: 17, diligence: 17, ledger: 18, copy: 17, tally: 15, petty: 16,
  under: 18, receiver: 18, clause: 18, lost: 19, amort: 18, float: 18, hush: 17, bearer: 18,
  opening: 18, stamp: 16, silent: 17, bid: 17, audit: 16, bylaw: 16, hold: 16, standing: 16,
  paper: 18, blind: 19, session: 16, contingency: 17, sale: 19, hands: 17, minute: 16, bond: 17,
  handshake: 17, letter: 17, leader: 17, arrears: 17, grace: 18, moving: 17, writeoff: 17, compound: 18, sunk: 18,
  sovereign: 19, consol: 19, sealed: 16, notice: 19, freight: 16, lantern: 15, widow: 16, ash: 17,
};
function shipValue(v) { return (POWER_VALUE[v.power] || 10) + v.roles.length * 2 - HULLS[v.hull].cost; }
// How well a ship fits the fleet already pulled: a missing role, its power, and a cheap hull.
function fleetFit(s, v) {
  const have = { picket: 0, lance: 0, shade: 0, harrier: 0 };
  for (const f of s.fleet) for (const r of f.roles) have[r]++;
  let score = v.roles.filter(r => have[r] === 0).length * 22;
  score += POWER_VALUE[v.power] || 10;
  score += HULLS[v.hull].points * 2;
  const cheap = s.fleet.filter(f => HULLS[f.hull].cost <= 3).length;
  const heavy = s.fleet.filter(f => HULLS[f.hull].cost >= 4).length;
  if (HULLS[v.hull].cost <= 3 && cheap < 2) score += 12;
  if (HULLS[v.hull].cost >= 4 && heavy < 2) score += 10;
  if (!s.fleet.some(f => f.id === v.id)) score += 6;
  if (v.roles.length > 1) score += 5;
  // Two or three from one desk give the fleet a bonus.
  score += [0, 10, 14, 2, 0, 0, 0][deskCounts(s.fleet.filter(f => f.id !== v.id))[deskOf(v)]] || 0;
  if (v.power === 'escrow' && have.picket) score += 8;
  if (v.power === 'widow' && have.harrier) score += 8;
  if (v.power === 'standing' && (have.lance < 2 || have.picket < 2)) score += 6;
  return score;
}

// Cells for a role, best first, around a guessed approach direction.
// field: the round's hazard. Bad cells go to the back; a good one wins among cells about as well placed.
// crowd: how many ships already stand beside a cell, or nothing.
export function formationCells(roleName, approachDir, field, ship, crowd) {
  const want = { picket: [LOW, 0.95], lance: [HIGH, 0.7], shade: [LOW, -0.5], harrier: [HIGH, 0.2] }[roleName];
  const [shell, target] = want;
  const off = c => Math.abs(dot(BOARD[c].dir, approachDir) - target) - (g => (g < 0 ? g : 0.3 * g))(field ? grade(field, shell, c, ship) : 0) + (crowd ? GAP * crowd(shell, c) : 0);
  const cells = BOARD.map(c => c.id).sort((a, b) => off(a) - off(b));
  return { shell, cells };
}

// From round 3 the hunter's big guns burst, and a shell on one ship hurts the
// ships beside it, so the planner leaves gaps. Ships that help their neighbours stay close.
export const GAP = 0.35;
export const helps = f => f.refits.includes('relay') || f.power === 'hush' || f.power === 'receiver' || (SIGNATURES[f.power] || {}).kind === 'rally';
const crowding = (s, f) => (s.round < 3 || s.duel || helps(f) ? null
  : (shell, c) => BOARD[c].neighbours.filter(n => { const o = G.occupant(s, shell, n); return o && o !== f && !helps(o); }).length);
// Cells the hunter has the range of this round.
const rangedCells = s => new Set(((s.wave && s.wave.ranged) || []).map(c => c.shell + ':' + c.cell));

// Place the fleet round a facing direction without overspending Energy.
// New ships place free; ships that have fought move only if Energy allows,
// biggest hulls first, and only when they are badly out of place.
export function autoPlace(s, approachDir, captions, { keep = false } = {}) {
  // Shades hide from the wave itself, so they take the true approach when it is known.
  // Underwriter's power only works over the colony.
  const from = f => f.power === 'under' ? G.colonyDir() : (f.roles[0] === 'shade' && s.scanned ? G.approachDirOf(s) : approachDir);
  const field = s.unwarned ? null : s.field; // tests set unwarned to see what planning is worth
  const want = f => formationCells(f.roles[0], from(f), field, f);
  const target = f => ({ picket: 0.95, lance: 0.7, shade: -0.5, harrier: 0.2 }[f.roles[0]]);
  const misfit = f => !f.placed ? 9 : Math.abs(dot(BOARD[f.placed.cell].dir, from(f)) - target(f)) + (f.placed.shell !== want(f).shell ? 0.5 : 0) - 0.5 * Math.min(0, grade(field, f.placed.shell, f.placed.cell, f));
  // keep: leave the choice of who fights to the player, and only move those placed.
  const order = (keep ? s.fleet.filter(f => f.placed) : s.fleet.slice()).sort((a, b) => (a.damaged - b.damaged) || HULLS[b.hull].points - HULLS[a.hull].points);
  const chosen = order.slice(0, G.cap(s));
  // Bench anyone not chosen (free).
  for (const f of s.fleet) if (!chosen.includes(f) && f.placed) G.unplace(s, f.uid);
  // Decide who moves: fresh ships always; veterans if out of place and affordable.
  let budget = G.energyLeft(s);
  const movers = [];
  // Whoever stands where the hunter is aiming moves first, while there is Energy.
  const aimed = f => (G.isRanged(s, f) ? 1 : 0);
  chosen.sort((a, b) => aimed(b) - aimed(a));
  for (const f of chosen) {
    if (f.fresh) { movers.push(f); continue; }
    if (f.placed && misfit(f) < 0.45 && !G.isRanged(s, f)) continue;
    const c = G.moveQuote(s, f, -1, -1);
    if (!f.placed || c <= budget) { if (f.placed) budget -= c; movers.push(f); }
  }
  // A ship the hunter has the range of must not land back in the same cell.
  const barred = rangedCells(s);
  for (const f of movers) if (f.placed) G.unplace(s, f.uid);
  let n = G.deployed(s).length;
  for (const f of movers) {
    if (n >= G.cap(s)) break;
    const { shell, cells } = formationCells(f.roles[0], from(f), field, f, crowding(s, f));
    for (const c of cells) {
      if (!barred.has(shell + ':' + c) && !G.occupant(s, shell, c) && G.place(s, f.uid, shell, c).ok) { n++; break; }
    }
  }
  if (captions) captions.push('Pickets go low and in front, Lances high behind them, Shades low on the far side, Harriers high on the flank.');
}

// Which way to face: the wave if it was scanned, leaning over the colony; else the colony.
export const faceDir = s => (s.duel ? G.approachDirOf(s) : s.scanned ? norm(add(G.approachDirOf(s), scale(G.colonyDir(), 0.6))) : G.colonyDir());

// The Form up button. First press: fill the open slots from the reserve and
// leave the rest alone. It never sends a placed ship to the reserve. With no
// slot to fill, shift veterans that are badly
// out of place, as far as Energy allows.
export function formUp(s) {
  const dir = faceDir(s), had = G.energyLeft(s), before = JSON.stringify(s.fleet.map(f => f.placed));
  const waiting = s.fleet.filter(f => !f.placed).sort((a, b) => (a.damaged - b.damaged) || HULLS[b.hull].points - HULLS[a.hull].points || b.uid - a.uid);
  const open = G.cap(s) - G.deployed(s).length;
  const placed = [];
  if (waiting.length && open > 0) {
    const barred = rangedCells(s);
    for (const f of waiting.slice(0, open)) {
      const { shell, cells } = formationCells(f.roles[0], f.power === 'under' ? G.colonyDir() : f.roles[0] === 'shade' && s.scanned ? G.approachDirOf(s) : dir, s.field, f, crowding(s, f));
      for (const c of cells) if (!barred.has(shell + ':' + c) && !G.occupant(s, shell, c) && G.place(s, f.uid, shell, c).ok) { placed.push(f); break; }
    }
    const short = placed.length ? null : waiting.slice(0, open).find(f => G.moveCost(f) > G.energyLeft(s)); // a free berth, but no Energy to fill it
    // Filling a berth leaves the others alone, so say if one of them still stands in a ranged cell.
    return { placed, moved: 0, spent: had - G.energyLeft(s), short, again: G.deployed(s).find(f => G.isRanged(s, f)) };
  }
  const was = new Map(s.fleet.map(f => [f.uid, f.placed && { ...f.placed }]));
  autoPlace(s, dir, null, { keep: true });
  const size = f => HULLS[f.hull].points, least = G.deployed(s).sort((a, b) => size(a) - size(b))[0];
  const idle = waiting.find(f => !f.damaged && least && f.uid !== least.uid && (f.fresh || size(f) > size(least)));
  const moved = s.fleet.filter(f => f.placed && JSON.stringify(f.placed) !== JSON.stringify(was.get(f.uid)));
  return { placed: moved, moved: JSON.stringify(s.fleet.map(f => f.placed)) === before ? 0 : moved.length, spent: had - G.energyLeft(s),
    aimed: G.deployed(s).filter(f => G.isRanged(s, f)), idle, least };
}

// Why a ship is still where the hunter is aiming, and what to do about it.
export const aimedText = (s, f) => f.name + ' is still in a ranged cell' + (G.moveCost(f) > G.energyLeft(s) ? ': moving it costs ' + G.moveCost(f) + ' Energy, and you have ' + G.energyLeft(s) + '.' : '.');
export const againText = (s, f) => (G.moveCost(f) > G.energyLeft(s) ? aimedText(s, f) : f.name + ' is in a ranged cell. Press Form up again to move it.');

// What Form up would cost right now, for its button. Works on a copy.
export function formCost(s) {
  if (s.phase !== 'prep' || s.duel) return 0;
  return formUp({ ...s, fleet: s.fleet.map(f => ({ ...f, placed: f.placed && { ...f.placed } })) }).spent;
}

// One whole prep phase for the smart bot. Returns captions for watch mode.
export function smartPrep(s) {
  const cap = [];
  const act = (res, text) => { if (res.ok && text) cap.push(text); return res.ok; };
  // Repair what is worth repairing.
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) act(G.repair(s, f.uid), 'Repair ' + f.name + ' (' + G.repairCostOf(f) + ' Flux).');
  // Scan when the fleet is mostly new (placing new ships is free, so the
  // Energy is spare) or the hunter has not found the colony yet. Once it knows
  // where the colony is, it will come at it: skip the scan and keep the Energy
  // to move veterans over the colony.
  const veterans = s.fleet.filter(f => !f.fresh).length;
  if (!s.colony.known || veterans <= 1) act(G.scan(s), 'Spend ' + RULES.scanEnergy + ' Energy on a scan to see the approach and the wave.');
  else cap.push('No scan: the hunter knows where the colony is, so keep the Energy for moving ships.');
  if (s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= G.patchCost(s) + 2) act(G.repairColony(s), 'Patch the colony.');
  // Grow the fleet up to the cap, best value first.
  const room = () => s.fleet.length < G.cap(s);
  let guard = 10;
  while (room() && guard-- > 0) {
    let open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux);
    if (!open.length && s.flux >= 3) { G.rerollOffers(s); open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux); }
    if (!open.length) break;
    open.sort((a, b) => fleetFit(s, b) - fleetFit(s, a) || shipValue(b) - shipValue(a) || (hashStr(s.seed + ':' + s.round + ':' + a.id) % 97) - (hashStr(s.seed + ':' + s.round + ':' + b.id) % 97) || prefRank(a.id) - prefRank(b.id));
    const v = open[0];
    act(G.pull(s, v.id), 'Pull ' + v.name + ' through the gate: a ' + HULLS[v.hull].name + ', ' + v.roles.map(r => ROLES[r].name).join(' and ') + ', for ' + HULLS[v.hull].cost + ' Flux.');
  }
  // Upgrade: once the fleet is full and Flux is high, trade a smaller ship for one that fits better.
  if (!room() && s.flux >= 2) {
    const drop = s.fleet.filter(f => !f.refits.length)
      .sort((a, b) => fleetFit(s, a) - fleetFit(s, b) || a.uid - b.uid)[0];
    const refund = drop ? Math.floor(HULLS[drop.hull].cost / 2) : 0;
    const heavy = s.fleet.filter(f => HULLS[f.hull].cost >= 4).length;
    const take = G.offeredShips(s).filter(v => drop && !s.fleet.some(f => f.id === v.id) && HULLS[v.hull].cost <= s.flux + refund && (heavy >= 2 || HULLS[v.hull].cost >= 4 || HULLS[drop.hull].cost <= 3))
      .sort((a, b) => fleetFit(s, b) - fleetFit(s, a) || HULLS[b.hull].cost - HULLS[a.hull].cost)[0];
    if (drop && take && fleetFit(s, take) > fleetFit(s, drop)) {
      act(G.sendBack(s, drop.uid), 'Send ' + drop.name + ' back to the vault for ' + refund + ' Flux to make room.');
      act(G.pull(s, take.id), 'Pull ' + take.name + ', a ' + HULLS[take.hull].name + '.');
    }
  }
  // Defences: a flak battery first, then a rail tower and a shield dome.
  for (const type of ['flak', 'rail', 'shield']) {
    if (s.round < (type === 'flak' ? 2 : type === 'rail' ? 3 : 5)) continue;
    if (s.defences.some(d => d.type === type)) continue;
    if (s.flux < DEFENCES[type].cost + 2) continue;
    const site = [0, 1, 2, 3, 4, 5].find(i => !s.defences.some(d => d.site === i));
    if (site != null) act(G.buildDefence(s, site, type), 'Build a ' + DEFENCES[type].name.toLowerCase() + ' by the colony for ' + DEFENCES[type].cost + ' Flux.');
  }
  // Fit spare parts, then buy refits but keep 2 Flux toward interest.
  for (const part of s.parts.slice()) {
    const f = s.fleet.filter(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part))
      .sort((a, b) => (FIT_PREF[a.roles[0]].indexOf(part) + 9) % 9 - (FIT_PREF[b.roles[0]].indexOf(part) + 9) % 9)[0];
    if (f) act(G.refit(s, f.uid, part, { free: true }), 'Fit the spare ' + REFITS[part].name.toLowerCase() + ' to ' + f.name + '.');
  }
  guard = 10;
  while (guard-- > 0 && s.flux >= 4) {
    let done = false;
    for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
      if (f.refits.length >= HULLS[f.hull].slots) continue;
      const own = SIGNATURES[f.power]; // the matched refit first
      const fit = [own && own.match, ...FIT_PREF[f.roles[0]]].find(k => k && !f.refits.includes(k) && REFITS[k].cost <= s.flux - 2);
      if (fit) { done = act(G.refit(s, f.uid, fit), 'Refit ' + f.name + ' with a ' + REFITS[fit].name.toLowerCase() + '.'); break; }
    }
    if (!done) break;
  }
  // Face the wave if scanned, else stand over the colony.
  const dir = faceDir(s);
  // Late Flux: reinforce the colony's defences.
  for (const d of s.defences) if (!d.reinforced && s.flux >= REINFORCE.cost + 4) act(G.reinforceDefence(s, d.site), 'Reinforce the ' + DEFENCES[d.type].name.toLowerCase() + '.');
  autoPlace(s, dir, cap);
  if (!s.scanned) cap.push('Without a scan, the fleet forms up over the colony.');
  return cap;
}

// Without a scan: assume the hunter goes for the side we left thinnest last time.
function guessApproach(s) {
  const last = s.memory[s.memory.length - 1];
  if (!last) return BEARINGS[0].dir;
  let best = 0, bs = Infinity;
  last.sideStrength.forEach((v, i) => { if (v < bs) { bs = v; best = i; } });
  return BEARINGS[best].dir;
}

export function smartSalvage(s) {
  const i = smartSalvageIndex(s);
  const title = s.salvage[i].title;
  G.pickSalvage(s, i);
  return 'Salvage: take ' + title + '.';
}

export function smartSalvageIndex(s) {
  const o = s.salvage;
  const damaged = s.fleet.filter(f => f.damaged).length;
  let i = o.findIndex(x => x.kind === 'repair' && damaged >= 2);
  if (i < 0) i = o.findIndex(x => x.kind === 'derelict' && s.round <= 4);
  if (i < 0) i = o.findIndex(x => x.kind === 'part' && ['coil', 'plate', 'spine', 'veil'].includes(x.refit));
  if (i < 0) i = o.findIndex(x => x.kind === 'flux');
  if (i < 0) i = 0;
  return i;
}

// ---- test bots ----
// Repeat: the same fleet in the same cells every round, no scans.
export function repeatPrep(s, variant = 0) {
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
  let guard = 10;
  while (s.fleet.length < G.cap(s) && guard-- > 0) {
    let offered = G.offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux);
    if (!offered.length && s.flux >= 3) { G.rerollOffers(s); offered = G.offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux); }
    const v = offered.sort((a, b) => prefRank(a.id) - prefRank(b.id))[0];
    if (!v) break; G.pull(s, v.id);
  }
  autoPlace(s, BEARINGS[variant].dir);
}
// Varied: same fleet, but the formation faces a random side each round.
export function variedPrep(s) {
  const r = rng(hashStr('varied:' + s.seed + ':' + s.round));
  repeatPrep(s, Math.floor(r() * BEARINGS.length));
}
// Casual: a new player who gets the idea. Buys the biggest ship on offer, lines
// up over the colony, patches it when it looks bad and builds a defence or two.
// Never scans, never swaps, never plans ahead.
export function casualPrep(s) {
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
  if (s.colony.hp < COLONY.hp * 0.55) G.repairColony(s);
  let guard = 10;
  while (s.fleet.length < G.cap(s) && guard-- > 0) {
    const v = G.offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux).sort((a, b) => HULLS[b.hull].cost - HULLS[a.hull].cost || (hashStr(s.seed + a.id) - hashStr(s.seed + b.id)))[0];
    if (!v) break;
    G.pull(s, v.id);
  }
  const type = s.round === 3 ? 'flak' : s.round === 5 ? 'shield' : null;
  if (type && s.flux >= DEFENCES[type].cost) G.buildDefence(s, s.defences.length, type);
  for (const part of s.parts.slice()) { const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part)); if (f) G.refit(s, f.uid, part, { free: true }); }
  for (const f of s.fleet) { if (s.flux < 4 || f.refits.length) continue; const k = FIT_PREF[f.roles[0]][0]; if (REFITS[k].cost <= s.flux) G.refit(s, f.uid, k); }
  autoPlace(s, G.colonyDir());
}
// Random: buys and places at random.
export function randomPrep(s) {
  const r = rng(hashStr('random:' + s.seed + ':' + s.round));
  let guard = 10;
  while (guard-- > 0 && s.fleet.length < G.cap(s)) {
    const open = G.offeredShips(s).filter(x => HULLS[x.hull].cost <= s.flux);
    if (!open.length) break;
    G.pull(s, open[Math.floor(r() * open.length)].id);
  }
  for (const f of s.fleet) {
    if (f.placed) continue;
    for (let k = 0; k < 20; k++) {
      if (G.place(s, f.uid, r() < 0.5 ? LOW : HIGH, Math.floor(r() * BOARD.length)).ok) break;
    }
  }
}
