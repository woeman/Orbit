// Run state for the auto-chess slice: vault, Flux, refits, placement, the
// hunter and its memory, Exposure, salvage and the eight rounds. Pure logic;
// the page and the bots drive it through the same commands.
import { BOARD, CELL_COUNT, LOW, HIGH, APPROACH, BEARINGS, dot, scale, norm, add, zoneOf } from './geo.js';
import { HULLS, ROLES, ROLE_ORDER, REFITS, REFIT_ORDER, VAULT, DERELICTS, HUNTER_PATTERNS, RULES, HUNTER, VAULT_LEVEL_ROUND,
  MOVE_ENERGY, COLONY, DEFENCES, LEVELS, REINFORCE, fleetCapAt, repairCost, sendBackRefund, lastRound } from './data.js';
import { deskOf } from './ships.js';
import { rng, hashStr, createBattle, roleCounts, packSize, tierOf, shipStats, paced, SURFACE_R } from './sim.js';
import { addMods } from './replay/mods.js';
import { dailyFor } from './replay/daily.js';
import { charterOf } from './replay/charters.js';
import { bossDef, bellTolls } from './replay/bosses.js';
import { offerSectors, settleSector, sectorOf } from './replay/sectors.js';
import { DOOR, GUEST_UID } from './replay/battle.js';
import { openField } from './fields/fields.js';
import * as Hunter from './hunter.js';
import { ORDER } from './orders.js';
import * as Chase from './chase.js';
import * as Duel from './rivals/draft.js'; // only used when s.duel is set
import * as Camp from './campaign/run.js';

// The colony sits on a hex cell in the northern mid-latitudes, facing Saturn.
export const COLONY_CELL = BOARD.filter(c => !c.pentagon && c.lat > 15 && c.lat < 45)
  .sort((a, b) => Math.abs(a.lon - 20) - Math.abs(b.lon - 20))[0].id;
// Six defence sites ring the colony, part-way to each neighbouring cell.
export const DEFENCE_SITES = BOARD[COLONY_CELL].neighbours.map(n => norm(add(scale(BOARD[COLONY_CELL].dir, 0.62), scale(BOARD[n].dir, 0.38))));
export const colonyDir = () => BOARD[COLONY_CELL].dir;

const clone = o => JSON.parse(JSON.stringify(o));
const sub = (seed, ...tags) => hashStr(seed + ':' + tags.join(':'));

// x: which replay extras this run plays with, or null for a plain run.
// { b: rare bosses, s: strange sectors, f: battlefield hazards, fields: { round: hazard } to set them by hand, charter: id, moon: campaign moon, daily: 'YYYY-MM-DD' }
export function newRun(seed, level = 'standard', x = null) {
  const s = {
    seed: seed >>> 0, round: 1, phase: 'prep', level: LEVELS[level] ? level : 'standard', plans: {}, planLog: [], flux: RULES.startFlux + LEVELS[LEVELS[level] ? level : 'standard'].flux, exposure: 0, lastWon: false,
    vault: VAULT.map(v => ({ ...clone(v), refits: [] })),
    fleet: [], parts: [], nextUid: 1, scanned: false, wave: null, memory: [],
    history: [], salvage: null, over: null, derelictsLeft: DERELICTS.map(d => d.id),
    colony: { hp: COLONY.hp, known: false }, defences: [], roundStart: {},
    log: [], hunterSaid: [], hunterSubject: null, hunterSubjects: [], lastScanned: false, colonyPatched: false, formations: [],
    offers: [], held: null, offerRoll: 0,
  };
  if (x) applyExtras(s, x);
  refreshOffers(s);
  buildWave(s);
  openField(s, colonyDir());
  return s;
}
function applyExtras(s, x) {
  s.x = { ...x };
  const m = s.mods = addMods(x.charter && charterOf(x.charter).mods, x.daily && dailyFor(x.daily).twist.mods, ...(x.moon ? Camp.startMods(x) : []));
  if (x.o) m.wave = (m.wave || 1) * ORDER.wave; // a fleet that can be commanded meets a bigger wave
  s.flux += m.flux || 0;
  s.exposure += m.exposure || 0;
  s.colony.hp += m.colony || 0;
  if (m.known) s.colony.known = true;
  (m.build || []).forEach(type => s.defences.push({ site: s.defences.length, type }));
  if (x.moon) Camp.open(s, x);
  const r = rng(sub(s.seed, 'gift'));
  if (m.gift === 'derelict' && s.derelictsLeft.length) addDerelict(s, s.derelictsLeft[Math.floor(r() * s.derelictsLeft.length)]);
  if (m.gift === 'cruiser') {
    const pool = s.vault.filter(v => v.hull === 'cruiser' && v.level <= 2), v = pool[Math.floor(r() * pool.length)];
    s.vault = s.vault.filter(y => y !== v);
    s.fleet.push(shipFrom(s, v));
  }
}
const mod = (s, k) => (s.mods && s.mods[k]) || 0;

export function offeredShips(s) {
  const ids = new Set(s.offers || []);
  if (s.held) ids.add(s.held);
  return s.vault.filter(v => ids.has(v.id));
}

export function refreshOffers(s) {
  const pool = s.vault.filter(v => vaultOpen(s, v) && v.id !== s.held);
  const r = rng(sub(s.seed, s.round, 'offer', s.offerRoll || 0));
  const bag = pool.slice();
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  const picked = [];
  const take = v => { if (v && !picked.includes(v) && picked.length < 6) picked.push(v); };
  for (const role of ROLE_ORDER) {
    if (picked.some(v => v.roles.includes(role))) continue;
    take(bag.find(v => v.roles.includes(role)));
  }
  // One ship from a desk already in the fleet, so a set can be finished.
  const desks = new Set(s.fleet.map(deskOf));
  take(bag.find(v => !picked.includes(v) && desks.has(deskOf(v)) && HULLS[v.hull].cost <= s.flux));
  const affordable = () => picked.filter(v => HULLS[v.hull].cost <= s.flux).length;
  for (const v of bag) {
    if (picked.length >= 6 && affordable() >= 2) break;
    if (picked.includes(v)) continue;
    if (affordable() < 2 && HULLS[v.hull].cost <= s.flux) take(v);
    else if (picked.length < 6) take(v);
  }
  while (picked.length > 6) picked.pop();
  s.offers = picked.map(v => v.id);
}

export function holdOffer(s, vaultId) {
  if (s.phase !== 'prep') return fail('Not now.');
  if (!(s.offers || []).includes(vaultId) && s.held !== vaultId) return fail('That ship is not on offer.');
  s.held = vaultId;
  say(s, 'Held for next round.');
  return ok('Held for next round.');
}

export function rerollOffers(s) {
  if (s.phase !== 'prep') return fail('Not now.');
  if (s.flux < 1) return fail('A new offer needs 1 Flux.');
  s.flux -= 1;
  s.offerRoll = (s.offerRoll || 0) + 1;
  refreshOffers(s);
  say(s, 'The vault shows a new six.');
  return ok('New offer.');
}

// ---------- queries ----------
export const cap = s => (s.camp ? Camp.fleetCap(s) : fleetCapAt(s.round)) + mod(s, 'cap');
export const repairCostOf = f => repairCost(f.hull);
export const deployed = s => s.fleet.filter(f => f.placed);
export const fleetRoom = s => (s.duel ? Duel.room(s) : s.fleet.length < cap(s) + RULES.reserveMax);
export const levelRound = (s, level) => Math.max(1, VAULT_LEVEL_ROUND[level] - mod(s, 'early'));
export const vaultOpen = (s, v) => s.round >= levelRound(s, v.level);
export const occupant = (s, shell, cell) => s.fleet.find(f => f.placed && f.placed.shell === shell && f.placed.cell === cell);
export function playerRoleCounts(s) { return { ...roleCounts(deployed(s)), pack: packSize(deployed(s)) }; }
// What a ship's card shows: its own power and a Sovereign Debt beside it included.
export function cardStats(s, f) {
  const st = paced(shipStats(f, playerRoleCounts(s)), f.power, f), lifted = f.placed && deployed(s).some(o => o !== f && o.power === 'sovereign');
  return lifted ? { ...st, hp: st.hp + 60 } : st;
}
export function doctrineTiers(s) {
  const c = playerRoleCounts(s), out = {};
  for (const r of ROLE_ORDER) out[r] = { count: c[r], tier: tierOf(c[r]) };
  return out;
}
export function incomePreview(s) {
  const interest = Math.min(RULES.interestMax, Math.floor(s.flux / RULES.interestPer));
  return { base: RULES.income + mod(s, 'income'), win: s.lastWon ? RULES.winBonus + mod(s, 'winFlux') : 0, interest };
}

// Energy refills every round and cannot be banked. Scans and moving ships
// that have already fought cost Energy; a new ship's first placement is free.
export const moveCost = f => (f.fresh || f.power === 'moving' ? 0 : MOVE_ENERGY[f.hull]);
export function energyUsed(s) {
  let used = s.scanned ? RULES.scanEnergy : 0;
  for (const f of s.fleet) {
    if (f.fresh || !f.placed) continue;
    const st = s.roundStart[f.uid];
    if (!st || st.shell !== f.placed.shell || st.cell !== f.placed.cell) used += moveCost(f);
  }
  return used;
}
export const energyMax = s => RULES.energy + mod(s, 'energy') + (s.burned || 0);
export const energyLeft = s => energyMax(s) - energyUsed(s);
// What a move of this ship to here would cost now (0 if it is new, or going back where it started).
export function moveQuote(s, f, shell, cell) {
  if (f.fresh) return 0;
  const st = s.roundStart[f.uid];
  return st && st.shell === shell && st.cell === cell ? 0 : moveCost(f);
}

// With no ships and no way to get one, the colony may still face the wave alone,
// so a player can never be stuck in a round that cannot start.
export function stranded(s) {
  return s.phase === 'prep' && !s.fleet.length && !offeredShips(s).some(v => HULLS[v.hull].cost <= s.flux) && s.flux < 1 + HULLS.corvette.cost;
}

function say(s, text) { s.log.push({ round: s.round, text }); }
const fail = msg => ({ ok: false, msg });
const ok = (msg = '') => ({ ok: true, msg });

// ---------- commands ----------
function shipFrom(s, v) {
  return { uid: s.nextUid++, id: v.id, power: v.power || v.id, name: v.name, hull: v.hull, roles: v.roles.slice(), refits: v.refits.slice(),
    damaged: false, placed: null, note: v.note, arrived: s.round, fresh: true, survived: 0, deployRounds: 0, lastCell: null };
}
function addDerelict(s, id) {
  const d = DERELICTS.find(x => x.id === id);
  s.derelictsLeft = s.derelictsLeft.filter(x => x !== id);
  s.fleet.push({ uid: s.nextUid++, id: d.id, power: d.power || d.id, name: d.name, hull: d.hull, roles: d.roles.slice(), refits: [], damaged: d.power !== 'freight',
    placed: null, derelict: true, note: 'Salvaged. Its last owner is not in any record.', arrived: s.round, fresh: true, survived: 0, deployRounds: 0, lastCell: null });
}
export function pull(s, vaultId) {
  if (s.phase !== 'prep') return fail('Not now.');
  const v = s.vault.find(x => x.id === vaultId);
  if (!v) return fail('That ship is not in the vault.');
  if (!vaultOpen(s, v)) return fail('That vault level opens at round ' + levelRound(s, v.level) + '.');
  if (!(s.offers || []).includes(vaultId) && s.held !== vaultId) return fail('That ship is not on offer this round.');
  const cost = HULLS[v.hull].cost;
  if (s.flux < cost) return fail('Not enough Flux.');
  if (!fleetRoom(s)) return fail('You have ' + s.fleet.length + ' ships, counting the reserve. That is the most you can keep, so send one back first.');
  s.flux -= cost;
  s.vault = s.vault.filter(x => x !== v);
  s.offers = (s.offers || []).filter(id => id !== vaultId);
  if (s.held === vaultId) s.held = null;
  const ship = shipFrom(s, v);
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
  if (s.duel && Duel.barred(cell)) return fail(Duel.barred(cell));
  const other = occupant(s, shell, cell);
  if (other === f) return ok();
  if (!f.placed && !other && deployed(s).length >= cap(s)) return fail('Fleet cap is ' + cap(s) + ' this round.');
  const before = { f: f.placed, o: other && other.placed };
  if (other) other.placed = f.placed ? { ...f.placed } : null; // swap, or bench the other ship
  f.placed = { shell, cell };
  if (energyUsed(s) > energyMax(s)) {
    const need = energyUsed(s);
    f.placed = before.f; if (other) other.placed = before.o;
    return fail('Not enough Energy: ' + (other && before.f ? 'that swap' : 'that move') + ' costs ' + (need - energyUsed(s)) + ' and you have ' + energyLeft(s) + '.');
  }
  if (other) return ok(before.f ? f.name + ' and ' + other.name + ' swap places.' : f.name + ' takes over. ' + other.name + ' moves to reserve.');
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
  if (f.power === 'freight') return fail('Unclaimed Freight cannot be repaired.');
  const c = repairCost(f.hull);
  if (s.flux < c) return fail('Not enough Flux.');
  s.flux -= c; f.damaged = false;
  return ok(f.name + ' repaired.');
}

export function sendBack(s, uid) {
  const f = s.fleet.find(x => x.uid === uid);
  if (!f || s.phase !== 'prep') return fail('Not now.');
  if (s.duel) { Duel.giveBack(s, f); return ok(f.name + ' goes back to the vault.'); }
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
  if (energyLeft(s) < RULES.scanEnergy) return fail('A scan needs ' + RULES.scanEnergy + ' Energy.');
  s.scanned = true;
  return ok('Scan: the wave comes from ' + BEARINGS[s.wave.approach].name + '.');
}

// Spend Flux on Energy, for a round when the wave comes from the wrong side.
export function burnFlux(s) {
  if (s.phase !== 'prep') return fail('Not now.');
  if ((s.burned || 0) >= RULES.burnMax) return fail('The reactors can only take ' + RULES.burnMax + ' burns a round.');
  if (s.flux < RULES.burnFlux) return fail('Not enough Flux.');
  s.flux -= RULES.burnFlux;
  s.burned = (s.burned || 0) + 1;
  return ok('1 more Energy this round.');
}
// Reinforce a defence once: more hull and a stronger gun, shield or sensor.
export function reinforceDefence(s, site) {
  if (s.phase !== 'prep') return fail('Not now.');
  const d = s.defences.find(x => x.site === site);
  if (!d) return fail('Nothing there.');
  if (d.reinforced) return fail('Already reinforced.');
  if (s.flux < REINFORCE.cost) return fail('Not enough Flux.');
  s.flux -= REINFORCE.cost;
  d.reinforced = true;
  return ok(DEFENCES[d.type].name + ' reinforced.');
}
export function buildDefence(s, site, type) {
  if (s.phase !== 'prep') return fail('Not now.');
  const d = DEFENCES[type];
  if (!d || site < 0 || site >= DEFENCE_SITES.length) return fail('No such site.');
  if (s.defences.some(x => x.site === site)) return fail('That site is taken.');
  if (s.flux < d.cost) return fail('Not enough Flux.');
  s.flux -= d.cost;
  s.defences.push({ site, type });
  return ok(d.name + ' built.');
}
export const scrapRefund = d => Math.floor((DEFENCES[d.type].cost + (d.reinforced ? REINFORCE.cost : 0)) / 2);
export function scrapDefence(s, site) {
  if (s.phase !== 'prep') return fail('Not now.');
  const d = s.defences.find(x => x.site === site);
  if (!d) return fail('Nothing there.');
  s.defences = s.defences.filter(x => x !== d);
  s.flux += scrapRefund(d);
  return ok(DEFENCES[d.type].name + ' scrapped.');
}
// Each patch costs more than the one before it, so damage adds up over a run.
export const patchCost = s => COLONY.repairCost + COLONY.repairRise * (s.patches || 0);
export function repairColony(s) {
  if (s.phase !== 'prep' || s.colony.hp >= COLONY.hp) return fail('The colony is whole.');
  if (s.flux < patchCost(s)) return fail('Not enough Flux.');
  s.flux -= patchCost(s);
  s.patches = (s.patches || 0) + 1;
  s.colony.hp = Math.min(COLONY.hp, s.colony.hp + COLONY.repairPer);
  s.colonyPatched = true;
  return ok('Colony patched.');
}

// ---------- the hunter ----------
// How it thinks is in hunter.js. The wave is fixed at the start of the round.
export function buildWave(s) { Hunter.buildWave(s, colonyDir()); }
export const { habits, bearingWeakness, learnedLines } = Hunter;
// Give the hunter its notes from an earlier run, before the first round starts.
export function meetAgain(s, dossier) {
  if (!dossier || (s.x && s.x.daily) || s.round !== 1 || s.phase !== 'prep' || s.memory.length) return;
  s.dossier = clone(dossier); s.hunterSaid = []; s.hunterSubjects = []; s.hunterSubject = null;
  buildWave(s);
}
// Is this ship still standing in a cell the hunter has the range of?
export const isRanged = (s, f) => !!f.placed && ((s.wave && s.wave.ranged) || []).some(c => c.shell === f.placed.shell && c.cell === f.placed.cell);

function formationKey(s) {
  return deployed(s).map(f => f.placed ? f.uid + ':' + f.placed.shell + ':' + f.placed.cell : f.uid + ':none').sort().join('|');
}

// ---------- fights ----------
export function battleSpecs(s) {
  const specs = [];
  for (const f of deployed(s)) {
    specs.push({ uid: f.uid, side: 0, id: f.id, power: f.power || f.id, name: f.name, hull: f.hull, roles: f.roles, refits: f.refits,
      shell: f.placed.shell, cell: f.placed.cell, hpFrac: f.power === 'freight' ? 1 : (f.damaged ? RULES.damagedHp : 1),
      survived: f.survived || 0, deployRounds: f.deployRounds || 0, lastCell: f.lastCell || null, ranged: isRanged(s, f), ...(f.rank ? { rank: f.rank } : {}) });
  }
  s.wave.ships.forEach((w, i) => {
    specs.push({ uid: 100 + i, side: 1, name: w.name, hull: w.hull, roles: w.roles, refits: w.refits,
      shell: w.shell, cell: w.cell, hpFrac: 1, group: w.group, pattern: w.pattern, siege: !!w.siege, listens: !!w.listens, arriveS: w.arriveS || 0, ...(w.copyOf != null ? { copyOf: w.copyOf } : {}) });
    if (w.pattern === 'door') for (let k = 0; k < DOOR.guests; k++) {
      const p = HUNTER_PATTERNS.splinter;
      specs.push({ uid: GUEST_UID + k, side: 1, name: p.name, hull: p.hull, roles: p.roles, refits: [], shell: HIGH, cell: w.cell, hpFrac: 1, group: 'main', pattern: 'splinter', guestOf: 100 + i });
    }
    if (w.pattern === 'door') { // and something bigger, once, when it is half broken
      const p = HUNTER_PATTERNS[DOOR.big];
      specs.push({ uid: GUEST_UID + DOOR.guests, side: 1, name: p.name, hull: p.hull, roles: p.roles, refits: [], shell: HIGH, cell: w.cell, hpFrac: 1, group: 'main', pattern: DOOR.big, guestOf: 100 + i, big: true });
    }
    for (let k = 0; k < (w.hatch || 0); k++) {
      const p = HUNTER_PATTERNS.splinter;
      specs.push({ uid: 150 + i * 2 + k, side: 1, name: p.name, hull: p.hull, roles: p.roles, refits: [], shell: HIGH, cell: w.cell, hpFrac: 1, group: 'main', pattern: 'splinter', hatchOf: 100 + i });
    }
  });
  specs.push({ uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: scale(colonyDir(), SURFACE_R), hp: s.colony.hp, maxHp: COLONY.hp });
  s.defences.forEach((d, i) => {
    specs.push({ uid: 201 + d.site, side: 0, kind: 'defence', type: d.type, reinforced: !!d.reinforced, name: DEFENCES[d.type].name, site: d.site, pos: scale(DEFENCE_SITES[d.site], SURFACE_R) });
  });
  return specs;
}

export const approachDirOf = s => s.wave.dir || BEARINGS[s.wave.approach].dir;
// Fleet orders run on the Energy left at launch. See orders.js.
export const ordersOn = s => !!(s.x && s.x.o);
export function startFight(s) {
  if (s.phase !== 'prep') return fail('Not now.');
  if (!deployed(s).length && !stranded(s)) return fail('Place at least one ship.');
  const saved = Math.max(0, energyLeft(s));
  s.phase = 'fight';
  const battle = createBattle(battleSpecs(s), sub(s.seed, s.round, 'fight'), { approachDir: BEARINGS[s.wave.approach].dir, colonyKnown: s.colony.known, perFight: s.wave.boss ? LEVELS[s.level || 'standard'].lastFight : COLONY.perFight, focus: s.wave.focus ?? (s.round >= 4 ? 0.3 : 0), grudge: s.wave.grudge ? s.wave.grudge.uid : null, listen: HUNTER[s.level || 'standard'], sector: sectorOf(s), field: s.field || null, bell: bellTolls(s), moon: s.moon, orders: ordersOn(s) ? saved : null });
  return { ok: true, battle };
}

// Press on after the wave that was just stopped. See chase.js.
export const startChase = s => Chase.start(s, battleSpecs(s));
export const settleChase = (s, b) => (s.phase === 'fight' && s.chasing && b.over ? Chase.settle(s, b) : fail('Fight not over.'));

// What the hunter takes home from a fight: only ships it saw.
function observe(s, b) {
  const approachDir = BEARINGS[s.wave.approach].dir;
  const seenUids = new Set(b.lastSeenEver ? b.lastSeenEver : [...b.lastSeen[1].keys()]);
  const opening = new Map(b.openingSeen.map(o => [o.uid, o.seen]));
  const starts = new Map(battleSpecs(s).filter(x => x.side === 0).map(x => [x.uid, x]));
  const seen = deployed(s).filter(f => seenUids.has(f.uid));
  if (b.colonyKnown) s.colony.known = true;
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
    const pts = HULLS[f.hull].points * (f.power === 'copy' ? 2 : 1);
    BEARINGS.forEach((bb, bi) => { if (dot(BOARD[st.cell].dir, bb.dir) > 0.35) sideStrength[bi] += pts; });
  }
  const n = Math.max(1, seen.length);
  return { round: s.round, seen: seen.length, roles, highFrac: high / n, hiddenFrac: hidden / n, big, small, sideStrength,
    approach: s.wave.approach, ...Hunter.notes(s, b, seen, starts, colonyDir()) };
}

// Who did the damage to the colony, worst first: [{ name, n, dmg }].
function raiders(b) {
  const m = new Map();
  for (const u of b.units) if (u.onColony) { const r = m.get(u.name) || { name: u.name, n: 0, dmg: 0 }; r.n++; r.dmg += Math.round(u.onColony); m.set(u.name, r); }
  return [...m.values()].sort((x, y) => y.dmg - x.dmg);
}

// Exposure for a wave that gets through, before its survivors are counted.
export const lossBase = (s, last) => (!last ? RULES.exposure.lossBase : s.camp ? Camp.LAST_LOSS : RULES.exposure.bossLossBase);
export function resolveFight(s, b) {
  if (s.phase !== 'fight' || s.chasing || !b.over) return fail('Fight not over.');
  const won = b.result === 'win';
  const E = RULES.exposure;
  const survivorPts = Math.round(b.survivors.reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0));
  let delta = 0;
  if (!won) delta = lossBase(s, s.wave.boss) + E.perSurvivorPoint * survivorPts;
  else delta = E.escapePoint * survivorPts;
  // Every hit on the colony tells the hunter something about where we came from.
  const colonyExp = Math.floor(b.colonyDamage / COLONY.exposurePerDamage);
  delta += colonyExp + b.heard;
  const was = s.exposure;
  s.exposure = Math.min(E.max, s.exposure + delta);
  s.colony.hp = Math.max(0, b.colonyHp);
  const lost = [], razed = [], gone = [];
  for (const u of b.units) {
    if (u.side !== 0) continue;
    if (u.kind === 'defence') { if (!u.alive) { s.defences = s.defences.filter(d => d.site !== u.site); razed.push(u.name); } continue; }
    if (u.kind) continue;
    const f = s.fleet.find(x => x.uid === u.uid);
    f.fresh = false;
    if (!u.alive && Camp.atRisk(s, f)) gone.push(f);
    if (!u.alive) { f.damaged = f.power !== 'freight'; lost.push(f.name); } // Unclaimed Freight is always whole
    else if (f.power === 'sale') f.survived = (f.survived || 0) + 1;
    if (f.placed) {
      f.lastCell = { shell: f.placed.shell, cell: f.placed.cell };
      f.deployRounds = (f.deployRounds || 0) + 1;
    }
  }
  s.flux += b.loot;
  s.memory.push(observe(s, b));
  if (b.colonyKnown) s.sawDefences = b.units.filter(u => u.kind === 'defence').length;
  // Score the plan by how much it hurt, for the next time it chooses.
  const p = s.plans[s.wave.plan] || (s.plans[s.wave.plan] = { n: 0, score: 0 });
  const harm = Math.min(1, (delta + 5 * lost.length) / 40);
  p.n++; p.score += harm;
  Hunter.scoreMind(s, harm);
  s.lastMind = s.wave.mind; s.lastRanged = s.wave.ranged || [];
  s.planLog.push(s.wave.plan);
  s.formations = (s.formations || []).concat(formationKey(s));
  const entry = { round: s.round, result: b.result, why: b.why, exposureDelta: delta, gained: s.exposure - was, exposure: s.exposure, lost,
    kills: b.units.filter(u => u.side === 1 && !u.alive && !u.dormant).length, waveSize: b.units.filter(u => u.side === 1 && !u.dormant).length, survivorPts,
    loot: b.loot, plan: s.wave.plan,
    fleet: b.units.filter(u => u.side === 0 && !u.fixed).map(u => ({ uid: u.uid, name: u.name, hull: u.hull, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })).sort((x, y) => y.dealt - x.dealt),
    raiders: raiders(b), guns: b.units.filter(u => u.kind === 'defence' && u.dealt > 0).map(u => ({ name: u.name, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })),
    approach: s.wave.approach, seconds: Math.round(b.tick / RULES.tickHz), colonyDamage: b.colonyDamage, colonyExp, heard: b.heard, burst: Math.round(b.burst),
    shielded: b.units.filter(u => u.kind === 'defence' && u.st.shield).reduce((t, u) => t + u.st.shield, 0) - b.shieldLeft, razed,
    colonyFound: !!b.colonySeenNow };
  if (b.orders && b.orders.used.length) entry.orders = b.orders.used.map(id => ({ id, n: Math.round(b.orders.did[id] || 0) }));
  if (s.field) entry.field = { id: s.field.id, hurt: b.fieldHurt.map(Math.round), kills: b.fieldKills, ...(s.field.id === 'storm' ? { caught: b.fieldMet.map(x => x.size) } : {}) };
  const sector = settleSector(s, won);
  if (sector) entry.sector = sector;
  if (s.wave.rare) entry.boss = { id: s.wave.rare, down: b.units.some(u => u.pattern === bossDef(s.wave.rare).pattern && !u.alive) };
  s.history.push(entry);
  s.lastWon = won;
  if (s.camp) {
    for (const f of gone) Camp.loseForGood(s, f);
    if (gone.length) entry.gone = gone.map(f => f.name);
    entry.site = Camp.settle(s, won, entry, { derelict: () => giveDerelict(s), cruiser: () => giveCruiser(s) });
    if (s.colony.hp <= 0) s.exposure = Math.min(E.max, s.exposure + Camp.FALL_EXPOSURE);
    if (s.colony.hp <= 0 && s.exposure < E.max) { s.phase = 'over'; s.over = { won: false, fell: true, why: Camp.colonyName(s) + ' has fallen. The hunter reads what is left of it.' }; return { ok: true, entry }; }
  }
  if (s.colony.hp <= 0) { s.phase = 'over'; s.exposure = E.max; s.over = { won: false, why: 'The colony has fallen. Its records lead the hunter to Earth.' }; return { ok: true, entry }; }
  if (s.exposure >= E.max) { s.phase = 'over'; s.over = { won: false, why: 'Exposure reached 100. The hunter has found Earth.' }; return { ok: true, entry }; }
  if (s.round >= lastRound(s)) {
    s.phase = 'over';
    s.over = { won: true, why: won ? 'The last wave is broken. The hunter loses the trail.' : 'The last wave got through, but the hunter still has not found Earth.' };
    return { ok: true, entry };
  }
  s.phase = 'salvage';
  s.salvage = salvageOffers(s);
  Chase.offer(s, b);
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
      offers.push({ kind: 'part', refit: id, title: REFITS[id].name, text: REFITS[id].blurb + ' Fits free on any ship with a slot.' });
    } else if (k === 'flux') {
      const n = 3 + Math.floor(s.round / 3);
      offers.push({ kind: 'flux', amount: n, title: '+' + n + ' Flux', text: 'Stripped from the wrecks.' });
    } else if (k === 'derelict') {
      const id = s.derelictsLeft[Math.floor(r() * s.derelictsLeft.length)];
      const d = DERELICTS.find(x => x.id === id);
      offers.push({ kind: 'derelict', id, title: d.name, text: (d.power === 'freight' ? 'A ' : 'A damaged ') + HULLS[d.hull].name + ' (' + d.roles.map(x => ROLES[x].name).join(', ') + ') drifting in the debris. ' + (d.power === 'freight' ? 'Free and ready to fight.' : 'Free, but it needs repair.') });
    } else {
      offers.push({ kind: 'repair', title: 'Repair drones', text: 'Repairs every damaged ship.' });
    }
  }
  return offers;
}

export function pickSalvage(s, i) {
  if (s.phase !== 'salvage') return fail('Not now.');
  const o = s.salvage[i] || (s.salvage.length ? null : { kind: 'none', title: '' }); // staked and lost by pressing on
  if (!o) return fail('No such offer.');
  if (o.kind === 'part') s.parts.push(o.refit);
  else if (o.kind === 'flux') s.flux += o.amount;
  else if (o.kind === 'repair') s.fleet.forEach(f => { f.damaged = false; });
  else if (o.kind === 'derelict' && fleetRoom(s)) addDerelict(s, o.id);
  if (s.salvageTwice && s.salvage.length > 1) { s.salvageTwice = false; s.salvage.splice(i, 1); return ok(o.title); } // earned by pressing on
  if (s.camp) { s.salvage = null; s.phase = 'route'; } // on a moon, the map comes next
  else nextRound(s);
  return ok(o.title);
}

// ---------- campaign moons ----------
// The way on across the moon. A rest site passes a round without a fight.
export function takeRoute(s, siteId) {
  if (s.phase !== 'route' || !Camp.enter(s, siteId)) return fail('You cannot reach that from here.');
  nextRound(s);
  if (Camp.siteOf(s).rest) { Camp.rest(s); s.phase = 'route'; }
  return ok(Camp.siteOf(s).name);
}
// Ships a site hands over. Each returns the ship's name, or null if there is no room.
function giveDerelict(s) {
  if (!s.derelictsLeft.length || !fleetRoom(s)) return null;
  addDerelict(s, s.derelictsLeft[Math.floor(rng(sub(s.seed, s.round, 'site'))() * s.derelictsLeft.length)]);
  return s.fleet.at(-1).name;
}
function giveCruiser(s) {
  const pool = s.vault.filter(v => v.hull === 'cruiser');
  if (!pool.length || !fleetRoom(s)) return null;
  const v = pool[Math.floor(rng(sub(s.seed, s.round, 'site'))() * pool.length)];
  s.vault = s.vault.filter(y => y !== v);
  s.fleet.push(shipFrom(s, v));
  return v.name;
}

function nextRound(s) {
  const inc = incomePreview(s);
  s.round++;
  s.chase = null; s.salvageTwice = false;
  s.flux += inc.base + inc.win + inc.interest;
  s.salvage = null;
  s.phase = 'prep';
  s.lastScanned = !!s.scanned;
  s.scanned = false;
  s.offerRoll = 0;
  s.burned = 0;
  s.roundStart = {};
  for (const f of s.fleet) if (f.placed) s.roundStart[f.uid] = { ...f.placed };
  // Destroyed ships stay placed but start damaged; nothing moves on its own.
  // The domes seal their own small leaks between fights.
  s.colony.hp = Math.min(COLONY.hp, s.colony.hp + LEVELS[s.level || 'standard'].mend);
  refreshOffers(s);
  buildWave(s);
  offerSectors(s);
  openField(s, colonyDir());
}

export function snapshot(s) { return JSON.stringify(s); }
export function restore(json) { return JSON.parse(json); }

export { zoneOf };
