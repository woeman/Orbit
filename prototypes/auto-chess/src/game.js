// Run state for the auto-chess slice: vault, Flux, refits, placement, the
// hunter and its memory, Exposure, salvage and the eight rounds. Pure logic;
// the page and the bots drive it through the same commands.
import { BOARD, CELL_COUNT, LOW, HIGH, APPROACH, BEARINGS, dot, scale, zoneOf } from './geo.js';
import { HULLS, ROLES, REFITS, REFIT_ORDER, VAULT, DERELICTS, HUNTER_PATTERNS, RULES, VAULT_LEVEL_ROUND,
  fleetCapAt, repairCost, sendBackRefund } from './data.js';
import { rng, hashStr, createBattle, roleCounts, tierOf } from './sim.js';

const clone = o => JSON.parse(JSON.stringify(o));
const sub = (seed, ...tags) => hashStr(seed + ':' + tags.join(':'));

export function newRun(seed) {
  const s = {
    seed: seed >>> 0, round: 1, phase: 'prep', flux: RULES.startFlux, exposure: 0, lastWon: false,
    vault: VAULT.map(v => ({ ...clone(v), refits: [] })),
    fleet: [], parts: [], nextUid: 1, scanned: false, wave: null, memory: [],
    history: [], salvage: null, over: null, derelictsLeft: DERELICTS.map(d => d.id),
    log: [],
  };
  buildWave(s);
  return s;
}

// ---------- queries ----------
export const cap = s => fleetCapAt(s.round);
export const repairCostOf = f => repairCost(f.hull);
export const deployed = s => s.fleet.filter(f => f.placed);
export const fleetRoom = s => s.fleet.length < cap(s) + RULES.reserveMax;
export const vaultOpen = (s, v) => s.round >= VAULT_LEVEL_ROUND[v.level];
export const occupant = (s, shell, cell) => s.fleet.find(f => f.placed && f.placed.shell === shell && f.placed.cell === cell);
export function playerRoleCounts(s) { return roleCounts(deployed(s)); }
export function doctrineTiers(s) {
  const c = playerRoleCounts(s), out = {};
  for (const r in c) out[r] = { count: c[r], tier: tierOf(c[r]) };
  return out;
}
export function incomePreview(s) {
  const interest = Math.min(RULES.interestMax, Math.floor(s.flux / RULES.interestPer));
  return { base: RULES.income, win: s.lastWon ? RULES.winBonus : 0, interest };
}

function say(s, text) { s.log.push({ round: s.round, text }); }
const fail = msg => ({ ok: false, msg });
const ok = (msg = '') => ({ ok: true, msg });

// ---------- commands ----------
export function pull(s, vaultId) {
  if (s.phase !== 'prep') return fail('Not now.');
  const v = s.vault.find(x => x.id === vaultId);
  if (!v) return fail('That ship is not in the vault.');
  if (!vaultOpen(s, v)) return fail('That vault level opens at round ' + VAULT_LEVEL_ROUND[v.level] + '.');
  const cost = HULLS[v.hull].cost;
  if (s.flux < cost) return fail('Not enough Flux.');
  if (!fleetRoom(s)) return fail('The fleet is full. Send a ship back first.');
  s.flux -= cost;
  s.vault = s.vault.filter(x => x !== v);
  const ship = { uid: s.nextUid++, id: v.id, name: v.name, hull: v.hull, roles: v.roles.slice(), refits: v.refits.slice(),
    damaged: false, placed: null, note: v.note, arrived: s.round };
  s.fleet.push(ship);
  say(s, ship.name + ' comes through the gate.');
  return { ok: true, msg: ship.name + ' is through.', uid: ship.uid };
}

export function place(s, uid, shell, cell) {
  if (s.phase !== 'prep') return fail('Not now.');
  const f = s.fleet.find(x => x.uid === uid);
  if (!f) return fail('No such ship.');
  if (shell !== LOW && shell !== HIGH) return fail('The armada holds low or high orbit.');
  if (cell < 0 || cell >= CELL_COUNT) return fail('Off the board.');
  const other = occupant(s, shell, cell);
  if (other === f) return ok();
  if (!f.placed && !other && deployed(s).length >= cap(s)) return fail('Fleet cap is ' + cap(s) + ' this round.');
  if (other) other.placed = f.placed ? { ...f.placed } : null; // swap, or bench the other ship
  f.placed = { shell, cell };
  return ok();
}

export function unplace(s, uid) {
  const f = s.fleet.find(x => x.uid === uid);
  if (!f || s.phase !== 'prep') return fail('Not now.');
  f.placed = null;
  return ok();
}

export function refit(s, uid, refitId, { free = false } = {}) {
  if (s.phase !== 'prep') return fail('Not now.');
  const f = s.fleet.find(x => x.uid === uid);
  const r = REFITS[refitId];
  if (!f || !r) return fail('No such refit.');
  if (f.refits.includes(refitId)) return fail('Already fitted.');
  if (f.refits.length >= HULLS[f.hull].slots) return fail('No free slot on a ' + HULLS[f.hull].name + '.');
  if (free) {
    const i = s.parts.indexOf(refitId);
    if (i < 0) return fail('No spare part.');
    s.parts.splice(i, 1);
  } else {
    if (s.flux < r.cost) return fail('Not enough Flux.');
    s.flux -= r.cost;
  }
  f.refits.push(refitId);
  say(s, f.name + ' fitted with ' + r.name.toLowerCase() + '.');
  return ok(r.name + ' fitted.');
}

export function repair(s, uid) {
  const f = s.fleet.find(x => x.uid === uid);
  if (!f || !f.damaged || s.phase !== 'prep') return fail('Nothing to repair.');
  const c = repairCost(f.hull);
  if (s.flux < c) return fail('Not enough Flux.');
  s.flux -= c; f.damaged = false;
  return ok(f.name + ' repaired.');
}

export function sendBack(s, uid) {
  const f = s.fleet.find(x => x.uid === uid);
  if (!f || s.phase !== 'prep') return fail('Not now.');
  s.fleet = s.fleet.filter(x => x !== f);
  s.flux += sendBackRefund(f.hull);
  if (!f.derelict) {
    const base = VAULT.find(v => v.id === f.id);
    s.vault.push({ ...clone(base), refits: f.refits.slice() });
    s.vault.sort((a, b) => VAULT.findIndex(v => v.id === a.id) - VAULT.findIndex(v => v.id === b.id));
  }
  return ok(f.name + (f.derelict ? ' is scuttled.' : ' goes back to the vault with its refits.'));
}

export function scan(s) {
  if (s.phase !== 'prep' || s.scanned) return fail('Already scanned.');
  const cost = s.round === 1 ? 0 : RULES.scanCost;
  if (s.flux < cost) return fail('Not enough Flux.');
  s.flux -= cost; s.scanned = true;
  return ok('Scan: the wave comes from ' + BEARINGS[s.wave.approach].name + '.');
}

// ---------- the hunter ----------
// The hunter only learns from what it saw in past fights. It builds the wave
// at the start of the round, before the player does anything, so it can never
// read the current setup.
export function habits(memory) {
  const recent = memory.slice(-3);
  const h = { fights: memory.length, shade: 0, lance: 0, picket: 0, harrier: 0, high: 0, hidden: 0, big: 0, small: 0, seen: 0 };
  if (!recent.length) return h;
  let w = 0;
  recent.forEach((m, i) => {
    const k = i + 1; w += k;
    h.shade += k * m.roles.shade; h.lance += k * m.roles.lance; h.picket += k * m.roles.picket; h.harrier += k * m.roles.harrier;
    h.high += k * m.highFrac; h.hidden += k * m.hiddenFrac; h.big += k * m.big; h.small += k * m.small; h.seen += k * m.seen;
  });
  for (const key of ['shade', 'lance', 'picket', 'harrier', 'high', 'hidden', 'big', 'small', 'seen']) h[key] /= w;
  return h;
}

export function bearingWeakness(memory) {
  // Lower is thinner. Recent fights count more.
  const recent = memory.slice(-3);
  return BEARINGS.map((b, bi) => recent.reduce((t, m, i) => t + (i + 1) * m.sideStrength[bi], 0));
}

export function learnedLines(memory) {
  const h = habits(memory);
  const lines = [];
  if (!h.fights) return ['It has never seen your fleet. It will come in blind.'];
  if (h.hidden >= 0.34) lines.push('It has been ambushed from the far side. It is sending a group round the moon.');
  if (h.shade >= 1.5) lines.push('It has seen your Shades. It is fitting sensor masts.');
  if (h.lance >= 1.6 || h.high >= 0.6) lines.push('Your fleet hangs back in high orbit. It is building fast Seekers.');
  if (h.picket >= 1.6) lines.push('It knows your Pickets hold the front. It is bringing long guns.');
  if (h.big >= 1) lines.push('It has seen your big hulls. It is massing Lances to crack them.');
  if (h.small >= 2.5) lines.push('It has seen a swarm of small hulls. It is fitting flak.');
  if (h.harrier >= 1.6) lines.push('Your Harriers dive its backline. It is bringing Wardens.');
  lines.push('It remembers which side you left thin.');
  return lines;
}

export function buildWave(s) {
  const r = rng(sub(s.seed, s.round, 'wave'));
  const h = habits(s.memory);
  const boss = s.round === RULES.boss;
  // Approach: the side it found thinnest, with a little noise.
  let approach;
  if (!s.memory.length) approach = Math.floor(r() * BEARINGS.length);
  else {
    const weak = bearingWeakness(s.memory);
    let best = 0, bs = Infinity;
    weak.forEach((w, i) => { const sc = w + r() * 1.2; if (sc < bs) { bs = sc; best = i; } });
    approach = best;
  }
  const weights = { seeker: 2, needle: 2, lamp: 0.8, spear: 1.4, warden: 1.2, veiled: 0.7, bulwark: s.round >= 4 ? 0.9 : 0 };
  const fits = [];
  if (h.shade >= 1.5 || h.hidden >= 0.34) { weights.lamp += 2.5; fits.push('mast'); }
  if (h.lance >= 1.6 || h.high >= 0.6) { weights.seeker *= 2.5; fits.push('drive'); }
  if (h.picket >= 1.6) { weights.needle *= 2; weights.spear *= 2; fits.push('spine'); }
  if (h.big >= 1) { weights.needle *= 1.6; weights.spear *= 1.6; fits.push('coil'); }
  if (h.small >= 2.5) fits.push('flak');
  if (h.harrier >= 1.6) { weights.warden *= 2.2; fits.push('plate'); }
  let budget = RULES.waveBudget[s.round - 1];
  const units = [];
  if (boss) { units.push('bell'); budget -= HULLS.titan.points; }
  if (weights.lamp >= 2.5 && budget >= 2) { units.push('lamp'); budget -= 2; }
  let guard = 50;
  while (budget > 0 && guard-- > 0) {
    // Early waves are several small ships rather than one big one.
    const maxPts = s.round <= 2 ? 2 : budget;
    const opts = Object.entries(weights).filter(([k, w]) => w > 0 && HULLS[HUNTER_PATTERNS[k].hull].points <= Math.min(budget, maxPts));
    if (!opts.length) break;
    const tot = opts.reduce((t, [, w]) => t + w, 0);
    let x = r() * tot, pick = opts[0][0];
    for (const [k, w] of opts) { x -= w; if (x <= 0) { pick = k; break; } }
    units.push(pick);
    budget -= HULLS[HUNTER_PATTERNS[pick].hull].points;
  }
  // Refits: more as the run goes on, aimed at what it learned.
  const refitCount = Math.floor((s.round - 1) / 2) + (boss ? 2 : 0);
  const ships = units.map((k, i) => {
    const p = HUNTER_PATTERNS[k];
    return { pattern: k, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: (p.refits || []).slice() };
  });
  for (let i = 0; i < refitCount; i++) {
    const ship = ships[Math.floor(r() * ships.length)];
    const pool = fits.length && r() < 0.75 ? fits : ['coil', 'plate', 'drive', 'mast'];
    const fit = pool[Math.floor(r() * pool.length)];
    if (!ship.refits.includes(fit) && ship.refits.length < HULLS[ship.hull].slots) ship.refits.push(fit);
  }
  // Pincer: if it has been ambushed from the far side, a third goes round.
  let pincer = null;
  if (h.hidden >= 0.34 && ships.length >= 3) pincer = antipode(approach);
  // Place on the approach shell, nearest cells first.
  const used = new Set();
  const cellsNear = dir => BOARD.map(c => c.id).sort((a, b) => dot(BOARD[b].dir, dir) - dot(BOARD[a].dir, dir));
  const order = ships.map((sh, i) => i).sort((a, b) => (ships[a].roles[0] === 'picket' ? 0 : 1) - (ships[b].roles[0] === 'picket' ? 0 : 1));
  const pincerSet = new Set(pincer != null ? order.filter((_, j) => j % 3 === 2) : []);
  for (const i of order) {
    const dir = BEARINGS[pincerSet.has(i) ? pincer : approach].dir;
    const list = cellsNear(dir);
    const skip = Math.floor(r() * 2);
    let n = 0;
    for (const c of list) { if (!used.has(c)) { if (n++ >= skip) { used.add(c); ships[i].cell = c; break; } } }
    ships[i].shell = APPROACH;
    ships[i].group = pincerSet.has(i) ? 'pincer' : 'main';
  }
  s.wave = { approach, pincer, ships, lines: learnedLines(s.memory), boss };
  s.scanned = false;
}

function antipode(bi) {
  const d = scale(BEARINGS[bi].dir, -1);
  let best = 0, bs = -2;
  BEARINGS.forEach((b, i) => { const c = dot(b.dir, d); if (c > bs) { bs = c; best = i; } });
  return best;
}

// ---------- fights ----------
export function battleSpecs(s) {
  const specs = [];
  for (const f of deployed(s)) {
    specs.push({ uid: f.uid, side: 0, name: f.name, hull: f.hull, roles: f.roles, refits: f.refits,
      shell: f.placed.shell, cell: f.placed.cell, hpFrac: f.damaged ? RULES.damagedHp : 1 });
  }
  s.wave.ships.forEach((w, i) => {
    specs.push({ uid: 100 + i, side: 1, name: w.name, hull: w.hull, roles: w.roles, refits: w.refits,
      shell: w.shell, cell: w.cell, hpFrac: 1, group: w.group });
  });
  return specs;
}

export function startFight(s) {
  if (s.phase !== 'prep') return fail('Not now.');
  if (!deployed(s).length) return fail('Place at least one ship.');
  s.phase = 'fight';
  const battle = createBattle(battleSpecs(s), sub(s.seed, s.round, 'fight'), { approachDir: BEARINGS[s.wave.approach].dir });
  return { ok: true, battle };
}

// What the hunter takes home from a fight: only ships it saw.
function observe(s, b) {
  const approachDir = BEARINGS[s.wave.approach].dir;
  const seenUids = new Set(b.lastSeenEver ? b.lastSeenEver : [...b.lastSeen[1].keys()]);
  const opening = new Map(b.openingSeen.map(o => [o.uid, o.seen]));
  const starts = new Map(battleSpecs(s).filter(x => x.side === 0).map(x => [x.uid, x]));
  const seen = deployed(s).filter(f => seenUids.has(f.uid));
  const roles = { picket: 0, lance: 0, shade: 0, harrier: 0 };
  let high = 0, hidden = 0, big = 0, small = 0;
  const sideStrength = BEARINGS.map(() => 0);
  for (const f of seen) {
    for (const r of f.roles) roles[r]++;
    if (f.refits.includes('veil')) roles.shade += 0.5;
    const st = starts.get(f.uid);
    if (st.shell === HIGH) high++;
    if (!opening.get(f.uid)) hidden++;
    if (f.hull === 'battleship' || f.hull === 'titan') big++;
    if (f.hull === 'corvette') small++;
    BEARINGS.forEach((bb, bi) => { if (dot(BOARD[st.cell].dir, bb.dir) > 0.35) sideStrength[bi] += HULLS[f.hull].points; });
  }
  const n = Math.max(1, seen.length);
  return { round: s.round, seen: seen.length, roles, highFrac: high / n, hiddenFrac: hidden / n, big, small, sideStrength,
    approach: s.wave.approach };
}

export function resolveFight(s, b) {
  if (s.phase !== 'fight' || !b.over) return fail('Fight not over.');
  const won = b.result === 'win';
  const E = RULES.exposure;
  const survivorPts = Math.round(b.survivors.reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0));
  let delta = 0;
  if (!won) delta = (s.wave.boss ? E.bossLossBase : E.lossBase) + E.perSurvivorPoint * survivorPts;
  else delta = E.escapePoint * survivorPts;
  const surveyed = Math.min(E.surveyMax, Math.floor(b.survey / E.surveyPerPoint));
  delta += surveyed;
  s.exposure = Math.min(E.max, s.exposure + delta);
  const lost = [];
  for (const u of b.units) {
    if (u.side !== 0) continue;
    const f = s.fleet.find(x => x.uid === u.uid);
    if (!u.alive) { f.damaged = true; lost.push(f.name); }
  }
  s.memory.push(observe(s, b));
  const entry = { round: s.round, result: b.result, why: b.why, exposureDelta: delta, exposure: s.exposure, lost,
    kills: b.units.filter(u => u.side === 1 && !u.alive).length, waveSize: s.wave.ships.length, survivorPts,
    approach: s.wave.approach, seconds: Math.round(b.tick / RULES.tickHz), surveyS: Math.round(b.survey), surveyed };
  s.history.push(entry);
  s.lastWon = won;
  if (s.exposure >= E.max) { s.phase = 'over'; s.over = { won: false, why: 'Exposure reached 100. The hunter has found Earth.' }; return { ok: true, entry }; }
  if (s.round >= RULES.rounds) {
    s.phase = 'over';
    s.over = { won: true, why: won ? 'The last wave is broken. The hunter loses the trail.' : 'The last wave got through, but the hunter still has not found Earth.' };
    return { ok: true, entry };
  }
  s.phase = 'salvage';
  s.salvage = salvageOffers(s);
  return { ok: true, entry };
}

// The only random part of the economy: three offers after each fight.
function salvageOffers(s) {
  const r = rng(sub(s.seed, s.round, 'salvage'));
  const offers = [];
  const kinds = ['part', 'flux', 'part'];
  if (s.derelictsLeft.length && fleetRoom(s)) kinds.push('derelict', 'derelict');
  if (s.fleet.some(f => f.damaged)) kinds.push('repair', 'repair');
  const pickKinds = [];
  while (pickKinds.length < 3) {
    const k = kinds[Math.floor(r() * kinds.length)];
    if (k === 'flux' && pickKinds.includes('flux')) continue;
    if ((k === 'derelict' || k === 'repair') && pickKinds.includes(k)) continue;
    if (k === 'part' && pickKinds.filter(x => x === 'part').length >= 2) continue;
    pickKinds.push(k);
  }
  for (const k of pickKinds) {
    if (k === 'part') {
      let id; do { id = REFIT_ORDER[Math.floor(r() * REFIT_ORDER.length)]; } while (offers.some(o => o.refit === id));
      offers.push({ kind: 'part', refit: id, title: REFITS[id].name, text: 'A spare part. Fit it free to any ship with a slot.' });
    } else if (k === 'flux') {
      const n = 3 + Math.floor(s.round / 3);
      offers.push({ kind: 'flux', amount: n, title: '+' + n + ' Flux', text: 'Stripped from the wrecks.' });
    } else if (k === 'derelict') {
      const id = s.derelictsLeft[Math.floor(r() * s.derelictsLeft.length)];
      const d = DERELICTS.find(x => x.id === id);
      offers.push({ kind: 'derelict', id, title: d.name, text: 'A damaged ' + HULLS[d.hull].name + ' (' + d.roles.map(x => ROLES[x].name).join(', ') + ') drifting in the debris. Free, but it needs repair.' });
    } else {
      offers.push({ kind: 'repair', title: 'Repair crew', text: 'Repairs every damaged ship.' });
    }
  }
  return offers;
}

export function pickSalvage(s, i) {
  if (s.phase !== 'salvage') return fail('Not now.');
  const o = s.salvage[i];
  if (!o) return fail('No such offer.');
  if (o.kind === 'part') s.parts.push(o.refit);
  else if (o.kind === 'flux') s.flux += o.amount;
  else if (o.kind === 'repair') s.fleet.forEach(f => { f.damaged = false; });
  else if (o.kind === 'derelict' && fleetRoom(s)) {
    const d = DERELICTS.find(x => x.id === o.id);
    s.derelictsLeft = s.derelictsLeft.filter(x => x !== o.id);
    s.fleet.push({ uid: s.nextUid++, id: d.id, name: d.name, hull: d.hull, roles: d.roles.slice(), refits: [], damaged: true,
      placed: null, derelict: true, note: 'Salvaged. Its last owner is not in any record.', arrived: s.round });
  }
  nextRound(s);
  return ok(o.title);
}

function nextRound(s) {
  const inc = incomePreview(s);
  s.round++;
  s.flux += inc.base + inc.win + inc.interest;
  s.salvage = null;
  s.phase = 'prep';
  // Destroyed ships stay placed but start damaged; nothing moves on its own.
  buildWave(s);
}

export function snapshot(s) { return JSON.stringify(s); }
export function restore(json) { return JSON.parse(json); }

export { zoneOf };
