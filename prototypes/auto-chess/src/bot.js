// Bots that play a run through the same commands as the page. The smart bot
// drives watch mode and explains each choice in a caption.
import { BOARD, LOW, HIGH, BEARINGS, dot } from './geo.js';
import { HULLS, ROLES, REFITS, REFIT_ORDER, VAULT, DERELICTS, RULES, DEFENCES, COLONY } from './data.js';
import { norm, add, scale } from './geo.js';
import * as G from './game.js';
import { rng, hashStr } from './sim.js';

const PREF = ['margin', 'escrow', 'ledger', 'bylaw', 'audit', 'amort', 'under', 'hush', 'clause', 'tally', 'hands', 'sovereign',
  'lien', 'stamp', 'diligence', 'opening', 'silent', 'copy', 'bid', 'petty',
  'receiver', 'contingency', 'hold', 'float', 'paper', 'bearer', 'session', 'sale', 'lost', 'standing', 'blind',
  'bond', 'minute', 'sealed', 'consol', 'notice'];
const prefRank = id => { const i = PREF.indexOf(id); return i < 0 ? PREF.length : i; };
const FIT_PREF = { picket: ['plate', 'coil', 'flak'], lance: ['spine', 'coil', 'mast'], shade: ['veil', 'coil', 'drive'], harrier: ['drive', 'coil', 'flak'] };
const CAREFUL_BANS = [
  ['destroyer', 'titan'],
  ['corvette', 'cruiser'],
  ['destroyer', 'battleship'],
];
const carefulBans = s => CAREFUL_BANS[s.seed % 3];

const POWER_VALUE = {
  margin: 16, lien: 19, escrow: 17, diligence: 17, ledger: 18, copy: 17, tally: 15, petty: 16,
  under: 18, receiver: 18, clause: 18, lost: 19, amort: 18, float: 18, hush: 17, bearer: 18,
  opening: 18, stamp: 16, silent: 17, bid: 17, audit: 16, bylaw: 16, hold: 16, standing: 16,
  paper: 18, blind: 19, session: 16, contingency: 17, sale: 19, hands: 17, minute: 16, bond: 17,
  sovereign: 19, consol: 19, sealed: 16, notice: 19, freight: 16, lantern: 15, widow: 16, ash: 17,
};
function shipValue(v) { return (POWER_VALUE[v.power] || 10) + v.roles.length * 2 - HULLS[v.hull].cost; }
// How well a ship fits the fleet already pulled: a missing role, its power, and a cheap hull.
function fleetFit(s, v) {
  const have = { picket: 0, lance: 0, shade: 0, harrier: 0 };
  for (const f of s.fleet) for (const r of f.roles) have[r]++;
  let score = v.roles.filter(r => have[r] === 0).length * 22;
  score += POWER_VALUE[v.power] || 10;
  score += HULLS[v.hull].points;
  const cheap = s.fleet.filter(f => HULLS[f.hull].cost <= 3).length;
  const heavy = s.fleet.filter(f => HULLS[f.hull].cost >= 4).length;
  if (HULLS[v.hull].cost <= 3 && cheap < 2) score += 12;
  if (HULLS[v.hull].cost >= 4 && heavy < 2) score += 10;
  if (!s.fleet.some(f => f.id === v.id)) score += 6;
  if (v.roles.length > 1) score += 5;
  if (v.power === 'escrow' && have.picket) score += 8;
  if (v.power === 'tally' && have.harrier) score += 8;
  if (v.power === 'minute' && have.shade) score += 8;
  if (v.power === 'widow' && have.harrier) score += 8;
  if (v.power === 'standing' && (have.lance < 2 || have.picket < 2)) score += 6;
  return score;
}

// Cells for a role, best first, around a guessed approach direction.
export function formationCells(roleName, approachDir) {
  const want = { picket: [LOW, 0.95], lance: [HIGH, 0.7], shade: [LOW, -0.35], harrier: [HIGH, 0.2] }[roleName];
  const [shell, target] = want;
  const cells = BOARD.map(c => c.id).sort((a, b) =>
    Math.abs(dot(BOARD[a].dir, approachDir) - target) - Math.abs(dot(BOARD[b].dir, approachDir) - target));
  return { shell, cells };
}

// Place the fleet round a facing direction without overspending Energy.
// New ships place free; ships that have fought move only if Energy allows,
// biggest hulls first, and only when they are badly out of place.
export function autoPlace(s, approachDir, captions) {
  const want = f => formationCells(f.roles[0], approachDir);
  const target = f => ({ picket: 0.95, lance: 0.7, shade: -0.35, harrier: 0.2 }[f.roles[0]]);
  const misfit = f => !f.placed ? 9 : Math.abs(dot(BOARD[f.placed.cell].dir, approachDir) - target(f)) + (f.placed.shell !== want(f).shell ? 0.5 : 0);
  const order = s.fleet.slice().sort((a, b) => (a.damaged - b.damaged) || HULLS[b.hull].points - HULLS[a.hull].points);
  const chosen = order.slice(0, G.cap(s));
  // Bench anyone not chosen (free).
  for (const f of s.fleet) if (!chosen.includes(f) && f.placed) G.unplace(s, f.uid);
  // Decide who moves: fresh ships always; veterans if out of place and affordable.
  let budget = G.energyLeft(s);
  const movers = [];
  for (const f of chosen) {
    if (f.fresh) { movers.push(f); continue; }
    if (f.placed && misfit(f) < 0.45) continue;
    const c = G.moveQuote(s, f, -1, -1);
    if (!f.placed || c <= budget) { if (f.placed) budget -= c; movers.push(f); }
  }
  for (const f of movers) if (f.placed) G.unplace(s, f.uid);
  let n = G.deployed(s).length;
  for (const f of movers) {
    if (n >= G.cap(s)) break;
    const { shell, cells } = want(f);
    for (const c of cells) {
      if (!G.occupant(s, shell, c) && G.place(s, f.uid, shell, c).ok) { n++; break; }
    }
  }
  if (captions) captions.push('Pickets go low and in front, Lances high behind them, Shades low on the far side, Harriers high on the flank.');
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
  if (!s.colony.known || veterans <= 1 || s.round === 7) act(G.scan(s), 'Spend ' + RULES.scanEnergy + ' Energy on a scan to see the approach and the wave.');
  else cap.push('No scan: the hunter knows where the colony is, so keep the Energy for moving ships.');
  if (s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= COLONY.repairCost + 2) act(G.repairColony(s), 'Patch the colony (' + COLONY.repairCost + ' Flux).');
  // Three careful fleets. Each leaves hulls out, so no hull is in every win.
  const bannedHulls = carefulBans(s);
  for (const f of s.fleet.slice()) if (bannedHulls.includes(f.hull)) act(G.sendBack(s, f.uid), 'Send ' + f.name + ' back. This fleet is not built round that hull.');
  // Grow the fleet up to the cap, best value first.
  const room = () => s.fleet.length < G.cap(s);
  let guard = 10;
  while (room() && guard-- > 0) {
    let open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux);
    if (!open.length && s.flux >= 3) { G.rerollOffers(s); open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux); }
    if (!open.length) break;
    const bannedHulls = carefulBans(s);
    const allowed = open.filter(v => !bannedHulls.includes(v.hull));
    if (allowed.length) open = allowed;
    open.sort((a, b) => fleetFit(s, b) - fleetFit(s, a) || shipValue(b) - shipValue(a) || (hashStr(s.seed + ':' + s.round + ':' + a.id) % 97) - (hashStr(s.seed + ':' + s.round + ':' + b.id) % 97) || prefRank(a.id) - prefRank(b.id));
    if (bannedHulls.includes('destroyer')) {
      const heavy = open.filter(v => HULLS[v.hull].cost >= 4).sort((a, b) => HULLS[b.hull].cost - HULLS[a.hull].cost || fleetFit(s, b) - fleetFit(s, a));
      if (heavy.length && s.fleet.filter(f => HULLS[f.hull].cost >= 4).length < 3) open = heavy.concat(open.filter(v => !heavy.includes(v)));
      else if (!heavy.length && s.fleet.filter(f => f.hull === 'corvette').length >= 2 && s.flux < 9 && s.round >= 3) break;
    }
    if (bannedHulls.includes('battleship') && s.round >= 5 && !s.fleet.some(f => f.hull === 'titan')) {
      let titan = open.find(v => v.hull === 'titan' && HULLS.titan.cost <= s.flux);
      let rolls = 3;
      while (!titan && s.flux >= 10 && rolls-- > 0) {
        G.rerollOffers(s);
        titan = G.offeredShips(s).find(v => v.hull === 'titan');
      }
      if (titan && HULLS.titan.cost <= s.flux) open = [titan];
      else if (s.flux < 9) break;
    }
    const v = open[0];
    if (!v) break;
    act(G.pull(s, v.id), 'Pull ' + v.name + ' through the gate: a ' + HULLS[v.hull].name + ', ' + v.roles.map(r => ROLES[r].name).join(' and ') + ', for ' + HULLS[v.hull].cost + ' Flux.');
  }
  // Upgrade: once the fleet is full and Flux is high, trade a smaller ship for one that fits better.
  if (!room() && s.flux >= 2) {
    const shortHeavy = carefulBans(s).includes('destroyer') && s.fleet.filter(f => HULLS[f.hull].cost >= 4).length < 2;
    const drop = s.fleet.filter(f => shortHeavy ? f.hull === 'corvette' : !f.refits.length)
      .sort((a, b) => fleetFit(s, a) - fleetFit(s, b) || a.uid - b.uid)[0];
    const refund = drop ? Math.floor(HULLS[drop.hull].cost / 2) : 0;
    const heavy = s.fleet.filter(f => HULLS[f.hull].cost >= 4).length;
    const bannedHulls = carefulBans(s);
    const take = G.offeredShips(s).filter(v => drop && !bannedHulls.includes(v.hull) && !s.fleet.some(f => f.id === v.id) && HULLS[v.hull].cost <= s.flux + refund && (heavy >= 2 || HULLS[v.hull].cost >= 4 || HULLS[drop.hull].cost <= 3))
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
    if (part === ['spine', 'coil', 'mast'][s.seed % 3]) continue;
    const f = s.fleet.filter(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part))
      .sort((a, b) => FIT_PREF[a.roles[0]].indexOf(part) - FIT_PREF[b.roles[0]].indexOf(part))[0];
    if (f) act(G.refit(s, f.uid, part, { free: true }), 'Fit the spare ' + REFITS[part].name.toLowerCase() + ' to ' + f.name + '.');
  }
  guard = 10;
  while (guard-- > 0 && s.flux >= 4) {
    let done = false;
    for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
      if (f.refits.length >= HULLS[f.hull].slots) continue;
      const owned = k => s.fleet.some(x => x.refits.includes(k));
      const skip = ['spine', 'coil', 'mast'][s.seed % 3];
      const pref = REFIT_ORDER.filter(k => k !== skip)
        .sort((a, b) => FIT_PREF[f.roles[0]].indexOf(a) - FIT_PREF[f.roles[0]].indexOf(b));
      const fit = pref.find(k => !f.refits.includes(k) && REFITS[k].cost <= s.flux - 2);
      if (fit) { done = act(G.refit(s, f.uid, fit), 'Refit ' + f.name + ' with a ' + REFITS[fit].name.toLowerCase() + '.'); break; }
    }
    if (!done) break;
  }
  // Face the wave if scanned, else stand over the colony.
  const dir = s.scanned ? norm(add(BEARINGS[s.wave.approach].dir, scale(G.colonyDir(), 0.6))) : G.colonyDir();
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
  if (s.phase === 'event') {
    const side = smartEventSide(s);
    if (!G.pickEvent(s, side).ok) G.pickEvent(s, 1 - side);
  }
  return 'Salvage: take ' + title + '.';
}
export function smartEventSide(s) {
  const e = s.event;
  if (!e) return 0;
  if (e.costA && e.costA.flux > 0 && s.flux < e.costA.flux + 2) return 1;
  if (e.costA && (e.costA.damage || e.costA.colony || (e.costA.energyDebt || 0) >= 3)) return 1;
  if (e.costB && e.costB.exposure) return 0;
  if (e.costA && e.costA.exposure) return 1;
  return 0;
}

export function smartSalvageIndex(s) {
  const o = s.salvage;
  const damaged = s.fleet.filter(f => f.damaged).length;
  let i = o.findIndex(x => x.kind === 'repair' && damaged >= 2);
  if (i < 0 && (hashStr(s.seed + ':salv:' + s.round) % 3) !== 0) i = o.findIndex(x => x.kind === 'derelict' && s.round <= 4);
  const bannedHulls = carefulBans(s);
  if (i < 0) i = o.findIndex(x => x.kind === 'part' && x.refit !== REFIT_ORDER[s.seed % REFIT_ORDER.length]);
  if (i < 0) i = o.findIndex(x => x.kind === 'derelict' && !bannedHulls.includes((DERELICTS.find(d => d.id === x.id) || {}).hull));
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
// Beginner: reads the screen, scans when the wave is still a guess, buys what
// is cheap, and stands over the colony. No refits, no defences, no plan past that.
function shelfSafeRepair(s) {
  // A fleet that left Corvettes on the shelf patches only when the ice is already thin.
  return ['destroyer', 'cruiser', 'corvette'][s.seed % 3] !== 'corvette' || s.colony.hp <= 420;
}
export function beginnerPrep(s) {
  // A beginner who reads the cards: scan, pull what fits, stand over the colony, and patch.
  // One hull stays on the shelf. Fleets that left Destroyers or Cruisers fit parts.
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
  // A beginner who reads the cards still leaves one hull on the shelf.
  // The shelf changes with the seed, so no hull is in almost every beginner win.
  const shelf = ['destroyer', 'cruiser', 'corvette'][s.seed % 3];
  if (!s.colony.known || s.fleet.filter(f => !f.fresh).length <= 1 || s.round === 7) G.scan(s);
  if (shelfSafeRepair(s) && s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= COLONY.repairCost + 2) G.repairColony(s);
  for (const f of s.fleet.slice()) if (f.hull === shelf) G.sendBack(s, f.uid);
  let guard = 10;
  while (s.fleet.length < G.cap(s) && guard-- > 0) {
    let open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux && v.hull !== shelf);
    // A fleet that already has Cruisers leaves Battleships until the late rounds.
    if (shelf === 'destroyer' && s.round < 6) open = open.filter(v => v.hull !== 'battleship' && v.hull !== 'titan');
    if (shelf === 'cruiser' && s.fleet.filter(f => f.hull === 'corvette').length >= 2) {
      const stout = open.filter(v => v.hull !== 'corvette');
      if (stout.length) open = stout;
    }
    if (!open.length) break;
    const owned = new Set(s.fleet.map(f => f.power));
    const hasPicket = s.fleet.some(f => f.roles.includes('picket'));
    open.sort((a, b) => ((hasPicket ? 0 : b.roles.includes('picket') - a.roles.includes('picket'))
      || (owned.has(a.power) - owned.has(b.power))
      || fleetFit(s, b) - fleetFit(s, a)
      || shipValue(b) - shipValue(a)));
    G.pull(s, open[0].id);
  }
  // A fleet that left Destroyers or Cruisers on the shelf fits free parts and takes a heavy hull.
  if (shelf !== 'corvette') {
    for (const part of s.parts.slice()) {
      const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part));
      if (f) G.refit(s, f.uid, part, { free: true });
    }
  }
  for (const type of shelf === 'corvette' ? [] : ['flak', 'shield']) {
    if (s.round < (type === 'flak' ? 2 : 4)) continue;
    if (s.defences.some(d => d.type === type)) continue;
    if (s.flux < DEFENCES[type].cost + 1) continue;
    const site = [0, 1, 2, 3, 4, 5].find(i => !s.defences.some(d => d.site === i));
    if (site != null) G.buildDefence(s, site, type);
  }
  // Fleets that left Destroyers or Cruisers on the shelf buy cheap refits.
  if (shelf !== 'corvette' && s.round >= (shelf === 'cruiser' ? 2 : 3)) {
    let bought = shelf === 'cruiser' ? 4 : 3;
    while (bought-- > 0) {
      let did = false;
      for (const f of s.fleet) {
        if (f.refits.length >= HULLS[f.hull].slots) continue;
        const fit = ['coil', 'plate', 'drive', 'mast'].find(k => !f.refits.includes(k) && REFITS[k].cost <= s.flux - 1);
        if (fit) { G.refit(s, f.uid, fit); did = true; break; }
      }
      if (!did) break;
    }
  }
  const dir = s.scanned ? norm(add(BEARINGS[s.wave.approach].dir, scale(G.colonyDir(), 0.6))) : G.colonyDir();
  autoPlace(s, dir);
}

function repairFleet(s) {
  for (const f of s.fleet) if (f.damaged && s.flux >= G.repairCostOf(f)) G.repair(s, f.uid);
}
function pullMatching(s, pred, fill = true) {
  let guard = 12;
  while (s.fleet.length < G.cap(s) && guard-- > 0) {
    let open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux && pred(v));
    if (!open.length && s.flux >= 2) {
      G.rerollOffers(s);
      open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux && pred(v));
    }
    // fill stays inside the plan: a shade fleet does not quietly become destroyers.
    if (!open.length && fill) open = G.offeredShips(s).filter(v => HULLS[v.hull].cost <= s.flux && pred(v));
    if (!open.length) break;
    open.sort((a, b) => (pred(b) - pred(a)) || HULLS[b.hull].cost - HULLS[a.hull].cost);
    G.pull(s, open[0].id);
  }
}

function placeByRole(s, roleShell) {
  for (const f of s.fleet) if (f.placed) G.unplace(s, f.uid);
  let n = 0;
  for (const f of s.fleet) {
    if (n >= G.cap(s)) break;
    const role = f.roles[0];
    const shell = roleShell[role] ?? LOW;
    const dir = role === 'shade' ? G.colonyDir().map(x => -x) : G.colonyDir();
    const cells = BOARD.map(c => c.id).sort((a, b) => dot(BOARD[b].dir, dir) - dot(BOARD[a].dir, dir));
    for (const c of cells) if (G.place(s, f.uid, shell, c).ok) { n++; break; }
  }
}

function defendLight(s) {
  for (const type of ['flak', 'rail', 'shield']) {
    if (s.round < (type === 'flak' ? 2 : type === 'rail' ? 3 : 5)) continue;
    if (s.defences.some(d => d.type === type)) continue;
    if (s.flux < DEFENCES[type].cost + 1) continue;
    const site = [0, 1, 2, 3, 4, 5].find(i => !s.defences.some(d => d.site === i));
    if (site != null) G.buildDefence(s, site, type);
  }
  if (s.colony.hp <= 450 && s.flux >= 3) G.repairColony(s);
  for (const part of s.parts.slice()) {
    const f = s.fleet.find(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part));
    if (f) G.refit(s, f.uid, part, { free: true });
  }
  let guard = 8;
  while (guard-- > 0 && s.flux >= 4) {
    let done = false;
    for (const f of s.fleet) {
      if (f.refits.length >= HULLS[f.hull].slots) continue;
      const owned = k => s.fleet.some(x => x.refits.includes(k));
      const order = REFIT_ORDER.slice().sort((a, b) => (hashStr(s.seed + ':' + f.uid + ':' + a) % 97) - (hashStr(s.seed + ':' + f.uid + ':' + b) % 97));
      const fit = order.find(k => !f.refits.includes(k) && !owned(k) && REFITS[k].cost <= s.flux - 1);
      if (fit) { G.refit(s, f.uid, fit); done = true; break; }
    }
    if (!done) break;
  }
}

// Four fleets that should be able to win without sharing one shape.
function styleReady(s) {
  repairFleet(s);
  if (!s.colony.known || s.fleet.filter(f => !f.fresh).length <= 1 || s.round === 7) G.scan(s);
  if (s.colony.hp <= COLONY.hp - COLONY.repairPer && s.flux >= COLONY.repairCost + 2) G.repairColony(s);
}
export function screenPrep(s) {
  styleReady(s);
  if (s.fleet.filter(f => f.roles.includes('picket')).length < 2) pullMatching(s, v => v.roles.includes('picket'), false);
  pullMatching(s, v => v.roles.includes('picket') || v.roles.includes('lance'));
  defendLight(s);
  autoPlace(s, s.scanned ? BEARINGS[s.wave.approach].dir : G.colonyDir());
}
export function ambushPrep(s) {
  styleReady(s);
  if (s.fleet.filter(f => f.roles.includes('picket')).length < 2) pullMatching(s, v => v.roles.includes('picket'), false);
  if (!s.fleet.some(f => f.roles.includes('lance'))) pullMatching(s, v => v.roles.includes('lance'), false);
  pullMatching(s, v => v.roles.includes('shade') || (v.roles.includes('picket') && s.fleet.filter(f => f.roles.includes('picket')).length < 2));
  defendLight(s);
  // Shades take the far side in autoPlace; the picket still stands over the colony.
  autoPlace(s, s.scanned ? BEARINGS[s.wave.approach].dir : G.colonyDir());
}
export function divePrep(s) {
  styleReady(s);
  if (s.fleet.filter(f => f.roles.includes('picket')).length < 2) pullMatching(s, v => v.roles.includes('picket'), false);
  pullMatching(s, v => v.roles.includes('harrier') || v.roles.includes('lance') || v.roles.includes('picket'));
  defendLight(s);
  autoPlace(s, s.scanned ? BEARINGS[s.wave.approach].dir : G.colonyDir());
}
export function heavyPrep(s) {
  styleReady(s);
  if (s.round < 3) pullMatching(s, v => v.hull === 'destroyer' || v.hull === 'cruiser' || v.roles.includes('picket'));
  else pullMatching(s, v => v.hull === 'battleship' || v.hull === 'cruiser' || v.hull === 'titan');
  defendLight(s);
  autoPlace(s, s.scanned ? BEARINGS[s.wave.approach].dir : G.colonyDir());
}
export function titanPrep(s) {
  repairFleet(s);
  if ((!s.colony.known || s.round === 7) && G.energyLeft(s) >= G.scanCost(s)) G.scan(s);
  if (s.fleet.filter(f => f.roles.includes('picket')).length < 2) pullMatching(s, v => v.roles.includes('picket') && HULLS[v.hull].cost <= 3, false);
  if (s.flux >= 9) pullMatching(s, v => v.hull === 'titan', false);
  if (s.fleet.length < G.cap(s)) pullMatching(s, v => v.hull !== 'titan');
  defendLight(s);
  autoPlace(s, s.scanned ? BEARINGS[s.wave.approach].dir : G.colonyDir());
}
export function mixedPrep(s) { return smartPrep(s); }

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
