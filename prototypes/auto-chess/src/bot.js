// Bots that play a run through the same commands as the page. The smart bot
// drives watch mode and explains each choice in a caption.
import { BOARD, LOW, HIGH, BEARINGS, dot } from './geo.js';
import { HULLS, ROLES, REFITS, VAULT, RULES } from './data.js';
import * as G from './game.js';
import { rng, hashStr } from './sim.js';

const PREF = ['margin', 'escrow', 'ledger', 'bylaw', 'audit', 'amort', 'under', 'hush', 'clause', 'tally', 'hands', 'sovereign'];
const FIT_PREF = { picket: ['plate', 'coil', 'flak'], lance: ['spine', 'coil', 'mast'], shade: ['veil', 'coil', 'drive'], harrier: ['drive', 'coil', 'flak'] };

function shipValue(v) { return HULLS[v.hull].points * 10 - HULLS[v.hull].cost + v.roles.length * 2; }

// Cells for a role, best first, around a guessed approach direction.
export function formationCells(roleName, approachDir) {
  const want = { picket: [LOW, 0.95], lance: [HIGH, 0.7], shade: [LOW, -0.35], harrier: [HIGH, 0.2] }[roleName];
  const [shell, target] = want;
  const cells = BOARD.map(c => c.id).sort((a, b) =>
    Math.abs(dot(BOARD[a].dir, approachDir) - target) - Math.abs(dot(BOARD[b].dir, approachDir) - target));
  return { shell, cells };
}

export function autoPlace(s, approachDir, captions) {
  // Bench everyone, then place by role, biggest hulls first.
  for (const f of s.fleet) f.placed = null;
  const order = s.fleet.slice().sort((a, b) => (a.damaged - b.damaged) || HULLS[b.hull].points - HULLS[a.hull].points);
  let n = 0;
  for (const f of order) {
    if (n >= G.cap(s)) break;
    const { shell, cells } = formationCells(f.roles[0], approachDir);
    for (const c of cells) {
      if (!G.occupant(s, shell, c)) { G.place(s, f.uid, shell, c); n++; break; }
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
  // Scan from round 2 if there is spare Flux: knowing the side is worth more than a refit.
  if (s.round === 1) act(G.scan(s), 'The first scan is free: it shows where the wave comes from.');
  else if (s.flux >= RULES.scanCost + 2) act(G.scan(s), 'Spend 2 Flux on a scan to see the approach and the wave.');
  // Grow the fleet up to the cap, best value first.
  const room = () => s.fleet.length < G.cap(s);
  let guard = 10;
  while (room() && guard-- > 0) {
    const open = s.vault.filter(v => G.vaultOpen(s, v) && HULLS[v.hull].cost <= s.flux);
    if (!open.length) break;
    open.sort((a, b) => PREF.indexOf(a.id) - PREF.indexOf(b.id));
    const v = open[0];
    act(G.pull(s, v.id), 'Pull ' + v.name + ' through the gate: a ' + HULLS[v.hull].name + ', ' + v.roles.map(r => ROLES[r].name).join(' and ') + ', for ' + HULLS[v.hull].cost + ' Flux.');
  }
  // Upgrade: once the fleet is full and Flux is high, trade a Corvette for something bigger.
  if (!room() && s.flux >= 5) {
    const small = s.fleet.filter(f => f.hull === 'corvette' && !f.refits.length).sort((a, b) => a.uid - b.uid)[0];
    const big = s.vault.filter(v => G.vaultOpen(s, v) && HULLS[v.hull].points >= 3).sort((a, b) => shipValue(b) - shipValue(a))
      .find(v => HULLS[v.hull].cost <= s.flux + 1);
    if (small && big) {
      act(G.sendBack(s, small.uid), 'Send ' + small.name + ' back to the vault for 1 Flux to make room.');
      act(G.pull(s, big.id), 'Pull ' + big.name + ', a ' + HULLS[big.hull].name + '.');
    }
  }
  // Fit spare parts, then buy refits but keep 2 Flux toward interest.
  for (const part of s.parts.slice()) {
    const f = s.fleet.filter(x => x.refits.length < HULLS[x.hull].slots && !x.refits.includes(part))
      .sort((a, b) => FIT_PREF[a.roles[0]].indexOf(part) - FIT_PREF[b.roles[0]].indexOf(part))[0];
    if (f) act(G.refit(s, f.uid, part, { free: true }), 'Fit the spare ' + REFITS[part].name.toLowerCase() + ' to ' + f.name + '.');
  }
  guard = 10;
  while (guard-- > 0 && s.flux >= 4) {
    let done = false;
    for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) {
      if (f.refits.length >= HULLS[f.hull].slots) continue;
      const fit = FIT_PREF[f.roles[0]].find(k => !f.refits.includes(k) && REFITS[k].cost <= s.flux - 2);
      if (fit) { done = act(G.refit(s, f.uid, fit), 'Refit ' + f.name + ' with a ' + REFITS[fit].name.toLowerCase() + '.'); break; }
    }
    if (!done) break;
  }
  const dir = s.scanned ? BEARINGS[s.wave.approach].dir : guessApproach(s);
  autoPlace(s, dir, cap);
  if (!s.scanned) cap.push('No scan this round, so it guesses the hunter will hit the side it left thinnest last time.');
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
    const v = s.vault.filter(x => G.vaultOpen(s, x) && HULLS[x.hull].cost <= s.flux).sort((a, b) => PREF.indexOf(a.id) - PREF.indexOf(b.id))[0];
    if (!v) break; G.pull(s, v.id);
  }
  autoPlace(s, BEARINGS[variant].dir);
}
// Varied: same fleet, but the formation faces a random side each round.
export function variedPrep(s) {
  const r = rng(hashStr('varied:' + s.seed + ':' + s.round));
  repeatPrep(s, Math.floor(r() * BEARINGS.length));
}
// Random: buys and places at random.
export function randomPrep(s) {
  const r = rng(hashStr('random:' + s.seed + ':' + s.round));
  let guard = 10;
  while (guard-- > 0 && s.fleet.length < G.cap(s)) {
    const open = s.vault.filter(x => G.vaultOpen(s, x) && HULLS[x.hull].cost <= s.flux);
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
