// Run state for the auto-chess slice: vault, Flux, refits, placement, the
// hunter and its memory, Exposure, salvage and the eight rounds. Pure logic;
// the page and the bots drive it through the same commands.
import { BOARD, CELL_COUNT, LOW, HIGH, APPROACH, BEARINGS, dot, scale, norm, add, zoneOf } from './geo.js';
import { HULLS, ROLES, ROLE_ORDER, REFITS, REFIT_ORDER, VAULT, DERELICTS, HUNTER_PATTERNS, RULES, VAULT_LEVEL_ROUND,
  MOVE_ENERGY, COLONY, DEFENCES, PLANS, LEVELS, REINFORCE, patternPoints, fleetCapAt, repairCost, sendBackRefund } from './data.js';
import { deskOf } from './ships.js';
import { rng, hashStr, createBattle, roleCounts, tierOf, SURFACE_R } from './sim.js';
import { addMods } from './replay/mods.js';
import { dailyFor } from './replay/daily.js';
import { charterOf } from './replay/charters.js';
import { BOSSES, rareFor, dressBoss, bossText } from './replay/bosses.js';
import { offerSectors, settleSector, sectorOf } from './replay/sectors.js';
import { DOOR, GUEST_UID } from './replay/battle.js';
import HUNTER_LINES from '../../../docs/lore/grok/auto-chess/hunter-lines.json' with { type: 'json' };

// The colony sits on a hex cell in the northern mid-latitudes, facing Saturn.
export const COLONY_CELL = BOARD.filter(c => !c.pentagon && c.lat > 15 && c.lat < 45)
  .sort((a, b) => Math.abs(a.lon - 20) - Math.abs(b.lon - 20))[0].id;
// Six defence sites ring the colony, part-way to each neighbouring cell.
export const DEFENCE_SITES = BOARD[COLONY_CELL].neighbours.map(n => norm(add(scale(BOARD[COLONY_CELL].dir, 0.62), scale(BOARD[n].dir, 0.38))));
export const colonyDir = () => BOARD[COLONY_CELL].dir;

const clone = o => JSON.parse(JSON.stringify(o));
const sub = (seed, ...tags) => hashStr(seed + ':' + tags.join(':'));

// x: which replay extras this run plays with, or null for a plain run.
// { b: rare bosses, s: strange sectors, charter: id, daily: 'YYYY-MM-DD' }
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
  return s;
}
function applyExtras(s, x) {
  s.x = { ...x };
  const m = s.mods = addMods(x.charter && charterOf(x.charter).mods, x.daily && dailyFor(x.daily).twist.mods);
  s.flux += m.flux || 0;
  s.exposure += m.exposure || 0;
  s.colony.hp += m.colony || 0;
  if (m.known) s.colony.known = true;
  (m.build || []).forEach(type => s.defences.push({ site: s.defences.length, type }));
  const r = rng(sub(s.seed, 'gift'));
  if (m.gift === 'derelict') addDerelict(s, s.derelictsLeft[Math.floor(r() * s.derelictsLeft.length)]);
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
export const cap = s => fleetCapAt(s.round) + mod(s, 'cap');
export const repairCostOf = f => repairCost(f.hull);
export const deployed = s => s.fleet.filter(f => f.placed);
export const fleetRoom = s => s.fleet.length < cap(s) + RULES.reserveMax;
export const levelRound = (s, level) => Math.max(1, VAULT_LEVEL_ROUND[level] - mod(s, 'early'));
export const vaultOpen = (s, v) => s.round >= levelRound(s, v.level);
export const occupant = (s, shell, cell) => s.fleet.find(f => f.placed && f.placed.shell === shell && f.placed.cell === cell);
export function playerRoleCounts(s) { return roleCounts(deployed(s)); }
export function doctrineTiers(s) {
  const c = playerRoleCounts(s), out = {};
  for (const r in c) out[r] = { count: c[r], tier: tierOf(c[r]) };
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
export function repairColony(s) {
  if (s.phase !== 'prep' || s.colony.hp >= COLONY.hp) return fail('The colony is whole.');
  if (s.flux < COLONY.repairCost) return fail('Not enough Flux.');
  s.flux -= COLONY.repairCost;
  s.colony.hp = Math.min(COLONY.hp, s.colony.hp + COLONY.repairPer);
  s.colonyPatched = true;
  return ok('Colony patched.');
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
// What it has learned about its own plans, in plain words.
function planLine(s) {
  const best = Object.entries(s.plans).filter(([, p]) => p.score / p.n >= 0.4).sort((a, b) => b[1].score / b[1].n - a[1].score / a[1].n)[0];
  if (!best) return null;
  return { mass: 'Coming in all at once has hurt you.', reserve: 'Its second wave has hurt you.', pincer: 'Its pincer round the far side has hurt you.',
    feint: 'Its feint has worked on you.', siege: 'Its siege of the colony has hurt you.' }[best[0]] + ' Expect it again.';
}
// Pick how to bring the wave in: what has worked before, what suits the habits
// it has seen, and enough noise that it stays worth scanning for.
function pickPlan(s, h, r) {
  if (s.round === 1) return 'mass';
  let best = 'mass', bs = -1;
  for (const [k, p] of Object.entries(PLANS)) {
    const roll = r();
    if (s.round < p.from || (k === 'siege' && !s.colony.known)) continue;
    const t = s.plans[k];
    let v = (t ? (t.score + 0.35) / (t.n + 1) : 0.35) + roll * 0.4;
    if (k === 'pincer' && h.hidden >= 0.34) v += 0.3;
    if (k === 'feint' && h.hidden >= 0.34) v += 0.1;
    if (k === 'reserve' && h.shade >= 1.5) v += 0.12; // let the cloaks burn down first
    if (k === 'siege' && s.sawDefences === 0) v += 0.12;
    if (s.planLog[s.planLog.length - 1] === k) v -= 0.12;
    if (v > bs) { bs = v; best = k; }
  }
  return best;
}
function colonyLine(s) {
  return s.colony.known ? 'It knows where the colony is. It is coming for it.' : null;
}

function formationKey(s) {
  return deployed(s).map(f => f.placed ? f.uid + ':' + f.placed.shell + ':' + f.placed.cell : f.uid + ':none').sort().join('|');
}
function repeatedFormation(s) {
  const f = s.formations || [];
  return f.length >= 2 && f[f.length - 1] === f[f.length - 2];
}
function colonyWasHit(s) {
  return (s.history || []).some(e => e.colonyDamage > 0);
}
// One voice line a round, from every habit that is true. Prefer a subject the
// hunter has not used yet, and never the same subject two rounds running.
function pickHunterLine(s, h) {
  const said = new Set(s.hunterSaid || []);
  const repeated = repeatedFormation(s);
  const subjects = [];
  const add = (name, lines) => { if (lines.length) subjects.push({ name, lines }); };
  if (s.colony.known) {
    add('colony', HUNTER_LINES.colony.filter(line => {
      if (line.includes('scar') || line.includes('Damage on the ice') || line.includes('page I keep')) return colonyWasHit(s);
      if (line.includes('patched')) return !!s.colonyPatched;
      return true;
    }));
  }
  if (h.hidden >= 0.34 || h.shade >= 1.5) add('shade', HUNTER_LINES.shade);
  if (h.lance >= 1.6 || h.high >= 0.6) add('lance', HUNTER_LINES.lance);
  if (h.picket >= 1.6) add('picket', HUNTER_LINES.picket);
  if (h.harrier >= 1.6) add('harrier', HUNTER_LINES.harrier);
  if (s.lastScanned) add('scans', HUNTER_LINES.scans);
  if (h.fights) {
    add('positions', HUNTER_LINES.positions.filter(line => {
      if (/Same fleet|returned every ship|Repetition|does not change|spent no Energy|arrangement twice|Unmoved hulls/.test(line)) return repeated;
      return true;
    }));
  }
  if (s.round >= 6 && h.fights) {
    add('late', HUNTER_LINES.late.filter(line => {
      if (line.includes('Grave Bell') || line.includes('main fleet')) return s.round === RULES.boss;
      return true;
    }));
  }
  if (!subjects.length) return null;
  const fresh = subjects.filter(x => x.name !== s.hunterSubject);
  const pool = fresh.length ? fresh : subjects;
  const seen = new Set(s.hunterSubjects || []);
  const unused = pool.filter(x => !seen.has(x.name));
  const choice = (unused.length ? unused : pool)[0];
  const line = choice.lines.find(x => !said.has(x)) || choice.lines[0];
  s.hunterSaid = (s.hunterSaid || []).concat(line);
  s.hunterSubject = choice.name;
  s.hunterSubjects = (s.hunterSubjects || []).concat(choice.name);
  return line;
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
    // Once it knows where the colony is, it comes in on that side of the moon.
    const cd = colonyDir();
    weak.forEach((w, i) => { const sc = w + r() * 1.2 + (s.colony.known ? 10 * (1 - dot(BEARINGS[i].dir, cd)) : 0); if (sc < bs) { bs = sc; best = i; } });
    approach = best;
  }
  const plan = pickPlan(s, h, rng(sub(s.seed, s.round, 'plan')));
  const weights = { seeker: 2, needle: 2, lamp: 0.8, spear: 1.4, warden: 1.2, veiled: 0.7, bulwark: s.round >= 4 ? 0.9 : 0,
    rasp: s.round >= 3 && s.colony.known ? 0.5 : 0, cantor: s.round >= 3 ? 0.7 : 0, brood: s.round >= 4 ? 0.8 : 0, hollow: s.round >= 5 ? 0.6 : 0 };
  if (plan === 'siege') { weights.rasp += 2.4; weights.spear *= 1.4; }
  if (plan === 'feint') weights.seeker *= 1.6;
  const fits = [];
  if (h.shade >= 1.5 || h.hidden >= 0.34) { weights.lamp += 2.5; fits.push('mast'); }
  if (h.lance >= 1.6 || h.high >= 0.6) { weights.seeker *= 2.5; fits.push('drive'); }
  if (h.picket >= 1.6) { weights.needle *= 2; weights.spear *= 2; fits.push('spine'); }
  if (h.big >= 1) { weights.needle *= 1.6; weights.spear *= 1.6; fits.push('coil'); }
  if (h.small >= 2.5) fits.push('flak');
  if (h.seen && h.shade < 0.5 && weights.hollow) weights.hollow *= 1.6; // no Shades means nobody is watching for them
  if (h.harrier >= 1.6) { weights.warden *= 2.2; fits.push('plate'); }
  let budget = Math.max(2, Math.round(RULES.waveBudget[s.round - 1] * LEVELS[s.level || 'standard'].wave * (mod(s, 'wave') || 1)));
  const units = [];
  const rare = boss ? rareFor(s) : null;
  if (rare) { units.push(BOSSES[rare].pattern, ...BOSSES[rare].escort); budget -= BOSSES[rare].cost; }
  else if (boss) { units.push('bell'); budget -= HULLS.titan.points; }
  if (weights.lamp >= 2.5 && budget >= 2) { units.push('lamp'); budget -= 2; }
  let guard = 50;
  while (budget > 0 && guard-- > 0) {
    // Early waves are several small ships rather than one big one.
    const maxPts = s.round <= 2 ? 2 : budget;
    const opts = Object.entries(weights).filter(([k, w]) => w > 0 && patternPoints(k) <= Math.min(budget, maxPts));
    if (!opts.length) break;
    const tot = opts.reduce((t, [, w]) => t + w, 0);
    let x = r() * tot, pick = opts[0][0];
    for (const [k, w] of opts) { x -= w; if (x <= 0) { pick = k; break; } }
    units.push(pick);
    budget -= patternPoints(pick);
  }
  // Refits: more as the run goes on, aimed at what it learned.
  const refitCount = Math.floor((s.round - 1) / 2) + (boss ? 2 : 0);
  const ships = units.map((k, i) => {
    const p = HUNTER_PATTERNS[k];
    return { pattern: k, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: (p.refits || []).slice(), ...(p.siege ? { siege: true } : {}), ...(p.hatch ? { hatch: p.hatch } : {}) };
  });
  const copied = rare ? dressBoss(s, rare, ships[0]) : null;
  for (let i = 0; i < refitCount; i++) {
    const ship = ships[Math.floor(r() * ships.length)];
    const pool = fits.length && r() < 0.75 ? fits : ['coil', 'plate', 'drive', 'mast'];
    const fit = pool[Math.floor(r() * pool.length)];
    if (!ship.refits.includes(fit) && ship.refits.length < HULLS[ship.hull].slots) ship.refits.push(fit);
  }
  // A plan needs enough ships to split.
  const how = ships.length >= 3 ? plan : plan === 'siege' ? 'siege' : 'mass';
  let pincer = null;
  if (how === 'pincer') pincer = antipode(approach);
  else if (how === 'feint') {
    // The decoys show on a side well away from the real one.
    const away = BEARINGS.map((_, i) => i).filter(i => dot(BEARINGS[i].dir, BEARINGS[approach].dir) < 0.6 && i !== approach);
    pincer = away[Math.floor(r() * away.length)];
  }
  // Place on the approach shell, nearest cells first.
  const used = new Set();
  const cellsNear = dir => BOARD.map(c => c.id).sort((a, b) => dot(BOARD[b].dir, dir) - dot(BOARD[a].dir, dir));
  const order = ships.map((sh, i) => i).sort((a, b) => (ships[a].roles[0] === 'picket' ? 0 : 1) - (ships[b].roles[0] === 'picket' ? 0 : 1));
  let split = [];
  if (how === 'pincer') split = order.filter((_, j) => j % 3 === 2);
  else if (how === 'feint') split = order.slice().sort((a, b) => HULLS[ships[a].hull].points - HULLS[ships[b].hull].points || a - b).slice(0, Math.max(1, Math.floor(ships.length / 3)));
  const pincerSet = new Set(split);
  if (how === 'feint') for (const i of order) if (!pincerSet.has(i)) ships[i].arriveS = 6;
  if (how === 'reserve') order.filter((_, j) => j % 3 === 2).forEach(i => { ships[i].arriveS = 9; });
  if (rare) { pincerSet.delete(0); delete ships[0].arriveS; } // a rare boss leads its wave
  for (const i of order) {
    const dir = BEARINGS[pincerSet.has(i) ? pincer : approach].dir;
    const list = cellsNear(dir);
    const skip = Math.floor(r() * 2);
    let n = 0;
    for (const c of list) { if (!used.has(c)) { if (n++ >= skip) { used.add(c); ships[i].cell = c; break; } } }
    ships[i].shell = APPROACH;
    ships[i].group = pincerSet.has(i) ? (how === 'feint' ? 'feint' : 'pincer') : ships[i].arriveS && how === 'reserve' ? 'reserve' : 'main';
  }
  const lines = learnedLines(s.memory);
  const cl = colonyLine(s); if (cl) lines.unshift(cl);
  const pl = planLine(s); if (pl) lines.push(pl);
  const voice = pickHunterLine(s, h);
  s.wave = { approach, pincer, ships, lines, voice, boss, plan: how };
  if (rare) { s.wave.rare = rare; s.wave.copied = copied; s.wave.voice = bossText(rare, copied).hunterLine; }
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
    specs.push({ uid: f.uid, side: 0, id: f.id, power: f.power || f.id, name: f.name, hull: f.hull, roles: f.roles, refits: f.refits,
      shell: f.placed.shell, cell: f.placed.cell, hpFrac: f.power === 'freight' ? 1 : (f.damaged ? RULES.damagedHp : 1),
      survived: f.survived || 0, deployRounds: f.deployRounds || 0, lastCell: f.lastCell || null });
  }
  s.wave.ships.forEach((w, i) => {
    specs.push({ uid: 100 + i, side: 1, name: w.name, hull: w.hull, roles: w.roles, refits: w.refits,
      shell: w.shell, cell: w.cell, hpFrac: 1, group: w.group, pattern: w.pattern, siege: !!w.siege, arriveS: w.arriveS || 0, ...(w.copyOf != null ? { copyOf: w.copyOf } : {}) });
    if (w.pattern === 'door') for (let k = 0; k < DOOR.guests; k++) {
      const p = HUNTER_PATTERNS.splinter;
      specs.push({ uid: GUEST_UID + k, side: 1, name: p.name, hull: p.hull, roles: p.roles, refits: [], shell: HIGH, cell: w.cell, hpFrac: 1, group: 'main', pattern: 'splinter', guestOf: 100 + i });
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

export const approachDirOf = s => BEARINGS[s.wave.approach].dir;
export function startFight(s) {
  if (s.phase !== 'prep') return fail('Not now.');
  if (!deployed(s).length && !stranded(s)) return fail('Place at least one ship.');
  s.phase = 'fight';
  const battle = createBattle(battleSpecs(s), sub(s.seed, s.round, 'fight'), { approachDir: BEARINGS[s.wave.approach].dir, colonyKnown: s.colony.known, perFight: s.wave.boss ? LEVELS[s.level || 'standard'].lastFight : COLONY.perFight, focus: s.round >= 4, sector: sectorOf(s) });
  return { ok: true, battle };
}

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
    approach: s.wave.approach };
}

// Who did the damage to the colony, worst first: [{ name, n, dmg }].
function raiders(b) {
  const m = new Map();
  for (const u of b.units) if (u.onColony) { const r = m.get(u.name) || { name: u.name, n: 0, dmg: 0 }; r.n++; r.dmg += Math.round(u.onColony); m.set(u.name, r); }
  return [...m.values()].sort((x, y) => y.dmg - x.dmg);
}

export function resolveFight(s, b) {
  if (s.phase !== 'fight' || !b.over) return fail('Fight not over.');
  const won = b.result === 'win';
  const E = RULES.exposure;
  const survivorPts = Math.round(b.survivors.reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0));
  let delta = 0;
  if (!won) delta = (s.wave.boss ? E.bossLossBase : E.lossBase) + E.perSurvivorPoint * survivorPts;
  else delta = E.escapePoint * survivorPts;
  // Every hit on the colony tells the hunter something about where we came from.
  const colonyExp = Math.floor(b.colonyDamage / COLONY.exposurePerDamage);
  delta += colonyExp;
  s.exposure = Math.min(E.max, s.exposure + delta);
  s.colony.hp = Math.max(0, b.colonyHp);
  const lost = [], razed = [];
  for (const u of b.units) {
    if (u.side !== 0) continue;
    if (u.kind === 'defence') { if (!u.alive) { s.defences = s.defences.filter(d => d.site !== u.site); razed.push(u.name); } continue; }
    if (u.kind) continue;
    const f = s.fleet.find(x => x.uid === u.uid);
    f.fresh = false;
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
  p.n++; p.score += Math.min(1, (delta + 5 * lost.length) / 40);
  s.planLog.push(s.wave.plan);
  s.formations = (s.formations || []).concat(formationKey(s));
  const entry = { round: s.round, result: b.result, why: b.why, exposureDelta: delta, exposure: s.exposure, lost,
    kills: b.units.filter(u => u.side === 1 && !u.alive && !u.dormant).length, waveSize: b.units.filter(u => u.side === 1 && !u.dormant).length, survivorPts,
    loot: b.loot, plan: s.wave.plan,
    fleet: b.units.filter(u => u.side === 0 && !u.fixed).map(u => ({ uid: u.uid, name: u.name, hull: u.hull, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })).sort((x, y) => y.dealt - x.dealt),
    raiders: raiders(b), guns: b.units.filter(u => u.kind === 'defence' && u.dealt > 0).map(u => ({ name: u.name, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })),
    approach: s.wave.approach, seconds: Math.round(b.tick / RULES.tickHz), colonyDamage: b.colonyDamage, colonyExp,
    shielded: b.units.filter(u => u.kind === 'defence' && u.st.shield).reduce((t, u) => t + u.st.shield, 0) - b.shieldLeft, razed,
    colonyFound: !!b.colonySeenNow };
  const sector = settleSector(s, won);
  if (sector) entry.sector = sector;
  if (s.wave.rare) entry.boss = { id: s.wave.rare, down: b.units.some(u => u.pattern === BOSSES[s.wave.rare].pattern && !u.alive) };
  s.history.push(entry);
  s.lastWon = won;
  if (s.colony.hp <= 0) { s.phase = 'over'; s.exposure = E.max; s.over = { won: false, why: 'The colony has fallen. Its records lead the hunter to Earth.' }; return { ok: true, entry }; }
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
      offers.push({ kind: 'part', refit: id, title: REFITS[id].name, text: REFITS[id].blurb + ' Fits free on any ship with a slot.' });
    } else if (k === 'flux') {
      const n = 3 + Math.floor(s.round / 3);
      offers.push({ kind: 'flux', amount: n, title: '+' + n + ' Flux', text: 'Stripped from the wrecks.' });
    } else if (k === 'derelict') {
      const id = s.derelictsLeft[Math.floor(r() * s.derelictsLeft.length)];
      const d = DERELICTS.find(x => x.id === id);
      offers.push({ kind: 'derelict', id, title: d.name, text: 'A damaged ' + HULLS[d.hull].name + ' (' + d.roles.map(x => ROLES[x].name).join(', ') + ') drifting in the debris. ' + (d.power === 'freight' ? 'Free and ready to fight.' : 'Free, but it needs repair.') });
    } else {
      offers.push({ kind: 'repair', title: 'Repair drones', text: 'Repairs every damaged ship.' });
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
  else if (o.kind === 'derelict' && fleetRoom(s)) addDerelict(s, o.id);
  nextRound(s);
  return ok(o.title);
}

function nextRound(s) {
  const inc = incomePreview(s);
  s.round++;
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
}

export function snapshot(s) { return JSON.stringify(s); }
export function restore(json) { return JSON.parse(json); }

export { zoneOf };
