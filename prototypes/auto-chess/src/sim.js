// Deterministic battle sim for one auto-chess fight on the hex sphere.
// 10 ticks a second. No DOM, no Math.random: same input, same fight.
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, lineOfSight, dist, dot, norm, add, scale } from './geo.js';
import { HULLS, ROLES, RULES, DEFENCES, COLONY, REINFORCE, POWER_PACE, POWER_HULL, HUNTER, PACK, packBonus, STRIPE } from './data.js';
import { signatureOf } from './ships.js';
import * as SIG from './signatures.js';
import * as STR from './replay/battle.js';
import * as FIELD from './fields/battle.js';
import * as MOON from './campaign/rules.js';
import * as ORD from './orders.js';
import * as MARK from './mark.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const TICK = 1 / RULES.tickHz;
const S = s => Math.round(s * RULES.tickHz);

export const packSize = ships => ships.filter(s => PACK.hulls.includes(s.hull)).length;
export function roleCounts(units) {
  const c = { picket: 0, lance: 0, shade: 0, harrier: 0 };
  for (const u of units) for (const r of u.roles || []) c[r]++;
  // Holding Action counts as a Picket and a Lance for doctrine on its own.
  if (units.some(u => u.power === 'hold')) {
    c.picket = Math.max(c.picket, 2);
    c.lance = Math.max(c.lance, 2);
  }
  return c;
}
export const tierOf = n => (n >= 3 ? 2 : n >= 2 ? 1 : 0);

// Stats for one ship given its side's role counts. Shared with the UI so the
// card shows exactly what the sim uses.
export function shipStats(spec, counts) {
  const hull = HULLS[spec.hull];
  const main = ROLES[spec.roles[0]];
  const second = spec.roles[1];
  const has = r => spec.roles.includes(r);
  const fit = k => (spec.refits || []).includes(k);
  const t = r => tierOf(counts ? counts[r] : 0);
  let hp = hull.hp * (main.hpMul || 1);
  if (second === 'picket') hp *= 1.2;
  if (fit('plate')) hp *= 1.3;
  if (has('picket')) hp *= [1, 1.15, 1.3][t('picket')];
  const pack = counts && counts.pack && PACK.hulls.includes(spec.hull) ? 1 + packBonus(counts.pack) : 1;
  const stripes = 1 + STRIPE * (spec.rank || 0); // earned in the campaign, kept for the war
  hp *= pack * stripes;
  let range = main.gun.range;
  if (second === 'lance') range += 0.3;
  if (fit('spine')) range += 0.5;
  if (has('lance')) range *= [1, 1.15, 1.15][t('lance')];
  let dmg = main.gun.dmg * hull.dmgMul * pack * stripes;
  if (fit('coil')) dmg *= 1.25;
  if (fit('spine')) dmg *= 1.15;
  if (fit('grapnel')) dmg *= 1.1;
  const sig = signatureOf(spec);
  if (sig) dmg *= sig.mul;
  let moveS = hull.moveS / (main.speedMul || 1);
  if (second === 'harrier') moveS /= 1.2;
  if (fit('drive')) moveS /= 1.35;
  if (has('harrier')) moveS /= [1, 1.2, 1.2][t('harrier')];
  let cloakS = main.cloakS || 0;
  if (second === 'shade') cloakS += 4;
  if (fit('veil')) cloakS += 5;
  if (has('shade') && cloakS > 0) cloakS += [0, 3, 6][t('shade')];
  let evasion = hull.evasion + (fit('drive') ? 0.12 : 0) + (fit('baffle') ? 0.06 : 0);
  return {
    hp: Math.round(hp), range: +range.toFixed(2), dmg: +dmg.toFixed(1), everyS: main.gun.everyS,
    moveS: +moveS.toFixed(2), cloakS, evasion: +evasion.toFixed(2),
    sight: 3.1 + (fit('mast') ? 0.6 : 0), reveal: fit('mast') ? 2.0 : 0,
    accuracy: 0.92 + (fit('mast') ? 0.08 : 0), flak: fit('flak'),
    ambush: RULES.ambush.shots + (fit('baffle') ? 2 : 0), pin: fit('grapnel') ? 1 : 0, veil: fit('veil'), aegis: fit('aegis') ? 80 : 0,
    mend: fit('mend') ? 4 : 0, relay: fit('relay') ? 0.25 : 0,
    taunt: has('picket') && t('picket') === 2,
    pierce: has('lance') && t('lance') === 2,
    shadeStrike: has('shade') && t('shade') === 2,
    harrierStrike: has('harrier') && t('harrier') === 2,
  };
}

// The colony and its defences sit on the surface and never move.
export const SURFACE_R = 1.06;
export function staticStats(spec) {
  if (spec.kind === 'colony') return { hp: spec.maxHp || COLONY.hp, range: 0, dmg: 0, everyS: 99, moveS: 0, cloakS: 0, evasion: 0, sight: 3.6, reveal: 0, accuracy: 0, flak: false };
  const d = DEFENCES[spec.type], R = spec.reinforced ? REINFORCE : { hp: 1, gun: 1, shield: 1, reach: 1 };
  return { hp: d.hp * R.hp, range: d.gun ? d.gun.range : 0, dmg: d.gun ? +(d.gun.dmg * R.gun).toFixed(1) : 0, everyS: d.gun ? d.gun.everyS : 99, moveS: 0, cloakS: 0,
    evasion: 0, sight: (d.sight || 3.1) * (d.reveal ? R.reach : 1), reveal: (d.reveal || 0) * R.reach, accuracy: 0.9, flak: !!d.flak, shield: Math.round((d.shield || 0) * R.shield) };
}

// The same stats with a slowing power counted in.
export function paced(st, power) {
  const p = POWER_PACE[power], hull = POWER_HULL[power];
  if (hull) return { ...st, hp: st.hp + hull };
  return p ? { ...st, moveS: +(st.moveS * (p.move || 1)).toFixed(2), everyS: +(st.everyS * p.every).toFixed(2) } : st;
}

// side 0 = the armada (player), side 1 = the hunter.
// Ships: { uid, side, name, hull, roles, refits, shell, cell, hpFrac }.
// Surface: { uid, side: 0, kind: 'colony' | 'defence', type, name, pos, hp, maxHp }.
// spec: { uid, side, name, hull, roles, refits, shell, cell, hpFrac }
export function createBattle(specs, seed, opts = {}) {
  const ships = specs.filter(sp => !sp.kind);
  const counts = [roleCounts(ships.filter(s => s.side === 0)), roleCounts(ships.filter(s => s.side === 1))];
  counts[0].pack = packSize(ships.filter(s => s.side === 0)); // the hunter's swarms get no such help
  if (opts.duel) counts[1].pack = packSize(ships.filter(s => s.side === 1));
  const units = specs.map(spec => {
    if (spec.kind) {
      const st = staticStats(spec);
      return { ...spec, roles: [], refits: [], hull: null, st, maxHp: spec.maxHp || st.hp, hp: spec.hp ?? st.hp, alive: true, pos: spec.pos.slice(),
        shell: -1, cell: -1, move: null, cooldown: S(0.6 + (spec.uid % 5) * 0.1), cloakLeft: 0, cloaked: false, revealUntil: 0,
        facing: null, target: null, kills: 0, dealt: 0, firstSeenAt: -1, lastCombat: 0, fixed: true };
    }
    const st = shipStats(spec, counts[spec.side]);
    const pos = scale(BOARD[spec.cell].dir, SHELL_R[spec.shell]);
    const hpFrac = spec.power === 'freight' ? 1 : (spec.hpFrac ?? 1);
    return {
      ...spec, st, maxHp: st.hp, hp: Math.max(1, Math.round(st.hp * hpFrac)),
      alive: true, pos, shell: spec.shell, cell: spec.cell, move: null, cooldown: S(0.4 + (spec.uid % 5) * 0.12),
      cloakLeft: S(st.cloakS), cloaked: st.cloakS > 0, revealUntil: 0, firedFromCloak: false,
      facing: null, target: null, kills: 0, dealt: 0, firstSeenAt: -1, lastCombat: 0,
      startShell: spec.shell, startCell: spec.cell, powerFired: false, stampUsed: false, lienUsed: false,
      blindUsed: false, aegisLeft: st.aegis, dormant: !!(spec.hatchOf || spec.arriveS || spec.guestOf), arriveAt: spec.arriveS ? S(spec.arriveS) : 0, rootedUntil: 0, undodge: false, seenBy: new Set(),
    };
  });
  units.sort((a, b) => a.uid - b.uid);
  const b = {
    seed, tick: 0, capTicks: S(RULES.fightCapS), units, rand: rng(seed), events: [], over: false, result: null,
    occ: new Map(), seen: [new Set(), new Set()], lastSeen: [new Map(), new Map()], approachDir: opts.approachDir || [1, 0, 0],
    colonyKnown: !!opts.colonyKnown, colonyDamage: 0, colonyFell: false,
    shieldLeft: units.filter(u => u.kind === 'defence' && u.st.shield).reduce((t, u) => t + u.st.shield, 0),
    perFight: opts.perFight || COLONY.perFight, log: [], loot: 0, burst: 0, focus: +opts.focus || 0, grudge: opts.grudge ?? null, listen: opts.listen || HUNTER.standard, heard: 0,
    duel: opts.duel || null, // { dir }: fleet against fleet, see rivals/duel.js. dir is where side 1's enemy stands
  };
  // Ships still to come (a second wave, or a Brood's young) wait outside the fight.
  for (const u of units) if (u.dormant) u.alive = false;
  b.colony = units.find(u => u.kind === 'colony') || null;
  SIG.setup(b);
  applyOpeningPowers(b);
  b.bell = !!opts.bell;
  STR.setup(b, opts.sector);
  FIELD.setup(b, opts.field);
  MOON.setup(b, opts.moon);
  ORD.setup(b, opts.orders);
  MARK.setup(b, opts.marks);
  for (const u of units) if (!u.fixed && u.alive) b.occ.set(key(u.shell, u.cell), u.uid);
  // The Underline: armada ships that start on the far side from the wave lie
  // in ambush. Their first three shots hit harder (Shades twice as hard).
  for (const u of units) {
    u.ambushShots = (u.side === 0 || b.duel) && !u.fixed && dot(BOARD[u.cell].dir, foeDir(b, u.side)) < -0.35 ? u.st.ambush + (u.power === 'sunk' ? 3 : 0) : 0;
    u.underline = u.ambushShots > 0;
  }
  updateVisibility(b);
  updateVisibility(b); // twice, so 'seen a moment ago' starts from the opening picture
  // What the hunter saw at the start: used for its memory of this fight.
  b.openingSeen = units.filter(u => u.side === 0).map(u => ({ uid: u.uid, seen: b.seen[1].has(u.uid) }));
  return b;
}

const key = (shell, cell) => shell * 64 + cell;
// Which side of the moon a fleet's enemy comes from.
const foeDir = (b, side) => (b.duel && side === 1 ? b.duel.dir : b.approachDir);
const neighbours = (cell) => BOARD[cell].neighbours;
export function adjacentCells(a, c) { return a === c || neighbours(a).includes(c); }
function cellGap(a, c) {
  if (a === c) return 0;
  if (neighbours(a).includes(c)) return 1;
  if (neighbours(a).some(n => neighbours(n).includes(c))) return 2;
  if (neighbours(a).some(n => neighbours(n).some(m => neighbours(m).includes(c)))) return 3;
  return 9;
}
function colonyDirOf(b) { return b.colony ? b.colony.pos : [0, 1, 0]; }

function applyOpeningPowers(b) {
  for (const u of b.units) {
    if (!u.alive || u.fixed || (u.side !== 0 && !b.duel)) continue;
    const approach = foeDir(b, u.side);
    if (u.power === 'float') {
      let best = null, bs = dot(BOARD[u.cell].dir, approach);
      for (const n of neighbours(u.cell)) {
        const taken = b.units.some(o => o !== u && o.alive && !o.fixed && o.shell === u.shell && o.cell === n);
        const d = dot(BOARD[n].dir, approach);
        if (!taken && d > bs) { bs = d; best = n; }
      }
      if (best != null) {
        u.cell = best;
        u.pos = scale(BOARD[u.cell].dir, SHELL_R[u.shell]);
      }
      u.startCell = u.cell;
      u.undodge = true;
    }
    if (u.power === 'notice') {
      const foes = b.units.filter(o => o.alive && o.side !== u.side && !o.fixed);
      let prey = null, pd = Infinity;
      for (const o of foes) {
        const d = dist(u.pos, o.pos);
        if (d < pd) { pd = d; prey = o; }
      }
      if (prey) {
        // The wave is still on the approach shell and cannot shoot from there.
        const under = prey.shell === APPROACH ? HIGH : prey.shell;
        const spots = [prey.cell, ...neighbours(prey.cell)];
        const free = spots.find(c => !b.units.some(o => o !== u && o.alive && !o.fixed && o.shell === under && o.cell === c));
        if (free != null) {
          u.shell = under; u.cell = free;
          u.pos = scale(BOARD[u.cell].dir, SHELL_R[u.shell]);
        }
        for (const o of foes) if (adjacentCells(o.cell, u.cell)) o.rootedUntil = S(3);
      }
      u.startCell = u.cell;
    }
    if (u.power === 'leader') u.st = { ...u.st, evasion: +(u.st.evasion + 0.15).toFixed(2) };
    if (u.power === 'stamp') u.st = { ...u.st, evasion: +(u.st.evasion + 0.10).toFixed(2) };
    if (u.power === 'copy') u.undodge = true;
    if (u.power === 'escrow' && u.shell === HIGH) u.st = { ...u.st, evasion: +(u.st.evasion + 0.10).toFixed(2) };
    if (u.power === 'ash') u.st = { ...u.st, cloakS: u.st.cloakS + 3 };
    if (u.power === 'sale') {
      const n = u.survived || 0;
      u.st = { ...u.st, moveS: +(u.st.moveS / (1 + 0.15 * n)).toFixed(2), evasion: +(u.st.evasion + 0.05 * n).toFixed(2) };
    }
    if (u.power === 'ash') {
      u.st = { ...u.st, evasion: Math.min(0.9, u.st.evasion * 2) };
      u.cloakLeft = S(u.st.cloakS); u.cloaked = u.st.cloakS > 0;
    }
    if (u.power === 'hold') u.st = { ...u.st, evasion: +(u.st.evasion + 0.10).toFixed(2) };
    if (u.power === 'margin' && u.shell === LOW) u.st = { ...u.st, evasion: +(u.st.evasion + 0.12).toFixed(2) };
    if (u.power === 'under') {
      for (const o of b.units) {
        if (!o.alive || o.fixed || o.side !== u.side || o === u) continue;
        if (o.shell === u.shell && adjacentCells(o.cell, u.cell)) { o.maxHp += 20; o.hp += 20; }
      }
    }
    if (POWER_PACE[u.power]) u.st = paced(u.st, u.power);
    if (u.power === 'sovereign') {
      for (const o of b.units) {
        if (!o.alive || o.fixed || o.side !== u.side || o === u) continue;
        o.maxHp += 60; o.hp += 60;
      }
    }
    if (u.power === 'notice') u.st = { ...u.st, everyS: 0.8 };
    if (u.power === 'session') u.undodge = true;
    if (POWER_HULL[u.power]) { u.maxHp += POWER_HULL[u.power]; u.hp += POWER_HULL[u.power]; }
    if (u.power === 'ledger' && dot(BOARD[u.cell].dir, approach) < -0.35) {
      u.st = { ...u.st, cloakS: 99 }; u.cloakLeft = S(99); u.cloaked = true;
    }
    if (u.power === 'hush') {
      for (const o of b.units) {
        if (!o.alive || o.fixed || o.side !== u.side || o === u || o.shell !== u.shell || !adjacentCells(o.cell, u.cell)) continue;
        o.cloakLeft = Math.max(o.cloakLeft, S(4)); o.cloaked = true;
      }
    }
    if (u.power === 'standing' && u.lastCell && u.lastCell.shell === u.shell && u.lastCell.cell === u.cell) {
      u.st = { ...u.st, evasion: +(u.st.evasion + 0.10).toFixed(2) };
    }
    if (u.power === 'sealed') u.hunterRoles = ['shade'];
  }
}

function visibleTo(b, side, e, ignoreCloak = false) {
  if (e.power === 'lost' && e.side !== side) {
    const close = b.units.some(u => u.alive && u.side === side && !u.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell));
    if (!close) return false;
  }
  if (e.side !== side && !e.fixed) {
    const lantern = b.units.find(u => u.alive && u.side === side && u.power === 'lantern' && cellGap(u.cell, e.cell) <= 3);
    if (lantern) return true;
  }
  for (const u of b.units) {
    if (!u.alive || u.side !== side) continue;
    const d = dist(u.pos, e.pos);
    const cloakSight = (!ignoreCloak && e.cloaked);
    const powerReveal = e.cloaked && (
      (u.power === 'diligence' && u.shell === HIGH && d <= u.st.range) ||
      (u.power === 'opening' && u.shell === HIGH && d <= u.st.range)
    );
    if (d > u.st.sight && !powerReveal) continue;
    if (cloakSight && !(u.st.reveal && d <= u.st.reveal) && !powerReveal) continue;
    if (b.glass || lineOfSight(u.pos, e.pos) || powerReveal) return true;
  }
  return false;
}

function updateVisibility(b) {
  for (const side of [0, 1]) {
    const seen = new Set();
    for (const e of b.units) {
      if (!e.alive || e.side === side) continue;
      if (visibleTo(b, side, e)) {
        seen.add(e.uid);
        b.lastSeen[side].set(e.uid, { pos: e.pos.slice(), tick: b.tick });
        if (side === 1 && e.kind === 'colony' && !b.colonyKnown) { b.colonyKnown = true; b.colonySeenNow = true; b.events.push({ type: 'colonyFound' }); }
        if (side === 0 && e.firstSeenAt < 0) { e.firstSeenAt = b.tick; b.events.push({ type: 'spot', uid: e.uid }); }
      }
    }
    b.prevSeen = b.prevSeen || [new Set(), new Set()];
    b.prevSeen[side] = b.seen[side];
    b.seen[side] = seen;
    // A Listener transmits, so the armada always knows where it is.
    if (side === 0) for (const e of b.units) if (e.alive && e.listens) b.lastSeen[0].set(e.uid, { pos: e.pos.slice(), tick: b.tick });
  }
}

function allowedShells(b, u) {
  if (u.side === 0 || b.duel) return [LOW, HIGH];
  return [LOW, HIGH, APPROACH];
}
function moveOptions(b, u) {
  const out = [];
  const shells = allowedShells(b, u);
  for (const n of BOARD[u.cell].neighbours) out.push([u.shell, n]);
  for (const s of shells) if (Math.abs(s - u.shell) === 1 && !(u.side === 1 && s === APPROACH)) out.push([s, u.cell]);
  if (u.shell === APPROACH) { out.length = 0; out.push([HIGH, u.cell]); for (const n of BOARD[u.cell].neighbours) out.push([HIGH, n]); }
  return out.filter(([s, c]) => shells.includes(s) && !b.occ.has(key(s, c)));
}

// Extra shot reach is counted in cells past the farthest cell the gun already covers.
function extraCells(u) {
  if (u.power === 'amort' && u.shell === u.startShell && u.cell === u.startCell) return 2;
  if (u.power === 'diligence' && u.shell === HIGH) return 1;
  if (u.power === 'escrow' && u.shell === HIGH) return 1;
  if (u.power === 'opening' && u.shell === HIGH) return 1;
  if (u.power === 'stamp') return 1;
  if (u.power === 'standing' && u.lastCell && u.lastCell.shell === u.shell && u.lastCell.cell === u.cell) return 1;
  return 0;
}
function gunCellReach(u) {
  let best = 0;
  for (let cell = 0; cell < BOARD.length; cell++) {
    const gap = cellGap(u.cell, cell);
    if (gap <= best) continue;
    for (const shell of [LOW, HIGH, APPROACH]) {
      if (dist(u.pos, scale(BOARD[cell].dir, SHELL_R[shell])) <= u.st.range) { best = gap; break; }
    }
  }
  return best;
}

function candidates(b, u, only) { // only: ask about one enemy, whatever is screening it
  const out = [];
  const range = u.st.range;
  const extra = extraCells(u);
  const cellReach = extra ? gunCellReach(u) + extra : 0;
  const throughMoon = u.power === 'bond';
  for (const e of b.units) {
    if (only && e !== only) continue;
    if (!e.alive || e.side === u.side || !b.seen[u.side].has(e.uid)) continue;
    if (e.power === 'paper' && !e.powerFired) continue;
    const d = dist(u.pos, e.pos);
    const los = b.glass || lineOfSight(u.pos, e.pos) || throughMoon;
    const inRange = d <= range || (extra && !e.fixed && cellGap(u.cell, e.cell) <= cellReach);
    if (inRange && los) out.push({ e, d });
  }
  if (!out.length || only) return out;
  // The player's mark comes before every other habit, screens and taunts included.
  const marked = MARK.markOf(b, u), it = marked != null && out.find(c => c.e.uid === marked);
  if (it) return [it];
  const bylaw = out.filter(c => c.e.power === 'bylaw' && u.shell === LOW);
  if (bylaw.length) return bylaw;
  const taunting = out.filter(c => c.e.st.taunt && c.e.roles.includes('picket'));
  if (taunting.length) return taunting;
  // Low orbit screens high orbit: ships in low orbit are shot first.
  // Harriers ignore the screen and dive on the backline.
  // Escrow ignores that screen when any allied Picket is in low orbit.
  const escrowScreen = u.power === 'escrow' && u.shell === HIGH && b.units.some(o => o.alive && o.side === u.side && !o.fixed && o.roles.includes('picket') && o.shell === LOW);
  if (u.roles[0] === 'harrier' || escrowScreen) return out;
  // Siege ships look past the fleet to the ice.
  if (u.siege) { const ground = out.filter(c => c.e.fixed); if (ground.length) return ground; }
  const low = out.filter(c => !c.e.fixed && c.e.shell === LOW && !c.e.move);
  return low.length ? low : out;
}

function pickTarget(b, u, cands) {
  const role = u.roles[0];
  // A hunter that has learned to focus piles onto whatever its other ships are shooting.
  const onIt = u.side === 1 && b.focus ? uid => b.units.reduce((n, o) => n + (o !== u && o.alive && o.side === 1 && o.target === uid ? 1 : 0), 0) : null;
  let best = null, bs = Infinity;
  for (const { e, d } of cands) {
    let s = d;
    if (u.fixed) { if (s < bs) { bs = s; best = e; } continue; }
    if (e.fixed) {
      // The hunter's heavy guns go for the colony; its fast ships hunt the fleet.
      const heavy = role === 'lance' || role === 'picket';
      if (u.siege) { s = d - 4 + (e.kind === 'colony' ? 0 : 0.3); if (s < bs) { bs = s; best = e; } continue; }
      s = d + (e.kind === 'colony' ? (heavy ? -2 : 1) : (heavy ? -0.5 : 0.8));
      if (s < bs) { bs = s; best = e; }
      continue;
    }
    const seenRoles = e.hunterRoles || e.roles;
    if (role === 'harrier') s = e.hp / 60 + (e.shell === HIGH ? -1 : 0) + d * 0.3 + (seenRoles[0] === 'shade' ? 0.4 : 0);
    else if (role === 'lance') s = -HULLS[e.hull].points + e.hp / e.maxHp + d * 0.2 + (u.side === 1 ? 2 : 0);
    else if (role === 'shade') s = e.hp / e.maxHp * 2 + d * 0.5;
    if (e.power === 'leader') s -= 1.5;
    if (u.side === 1 && e.uid === b.grudge) s -= 1.2;
    if (onIt) { s -= b.focus * Math.min(3, onIt(e.uid)); if (e.hp <= u.st.dmg) s -= 0.5; }
    if (u.target === e.uid) s -= 0.4; // stick to a target
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}

function goalFor(b, u) {
  // Known foes: seen now, or seen in the last 12 s.
  const known = [];
  for (const e of b.units) {
    if (!e.alive || e.side === u.side) continue;
    if (b.seen[u.side].has(e.uid)) known.push({ e, pos: e.pos });
    else {
      const ls = b.lastSeen[u.side].get(e.uid);
      if (ls && b.tick - ls.tick < S(12)) known.push({ e, pos: ls.pos });
    }
  }
  const role = u.roles[0];
  if (u.side === 1 && b.colonyKnown && b.colony && b.colony.alive && (u.siege || role === 'lance' || role === 'picket' || !known.some(k => !k.e.fixed))) {
    return { pos: scale(norm(b.colony.pos), SHELL_R[LOW]), direct: false };
  }
  const it = MARK.hunting(b, u) && known.find(k => k.e.uid === b.marks.uid);
  if (it) return { pos: it.pos, direct: false };
  if (known.length) {
    let best = null, bs = Infinity;
    for (const k of known) {
      let s = dist(u.pos, k.pos);
      if (role === 'harrier') s += (k.e.shell === HIGH ? -0.8 : 0) + (k.e.roles[0] === 'lance' ? -0.6 : 0);
      if (k.e.fixed) s += 0.5;
      if (s < bs) { bs = s; best = k; }
    }
    return { pos: best.pos, direct: false };
  }
  if (u.side === 1 && !b.duel) {
    // Nothing in sight: the main wave drops to low orbit over its approach and
    // surveys; a pincer group goes round to the far side.
    // Searching: drop in over the approach, then sweep round toward the far side.
    const sweep = Math.min(1, Math.max(0, (b.tick - S(6)) / S(18)));
    const a = u.group === 'pincer' ? scale(b.approachDir, -1) : b.approachDir;
    let perp = norm([a[2] - a[1], a[0] - a[2], a[1] - a[0]]);
    const ang = sweep * Math.PI;
    const d = norm(add(scale(a, Math.cos(ang)), scale(perp, Math.sin(ang))));
    return { pos: scale(d, SHELL_R[u.roles[0] === 'lance' ? HIGH : LOW]), direct: true };
  }
  // The armada knows which side the wave came in on. Shades and Harriers go to
  // meet it at once; Pickets and Lances hold for 6 s, then close in too.
  const role2 = u.roles[0];
  if (role2 === 'shade' || role2 === 'harrier' || b.tick > S(6)) return { pos: scale(foeDir(b, u.side), SHELL_R[HIGH]), direct: true };
  return null;
}

function cellScore(b, u, shell, cell, goalObj) {
  const goal = goalObj.pos;
  const p = scale(BOARD[cell].dir, SHELL_R[shell]);
  const d = dist(p, goal);
  const role = u.roles[0];
  const wary = FIELD.wary(b, u, shell, cell);
  if (goalObj.direct) return d + wary + (shell === APPROACH ? 0.6 : 0);
  const want = role === 'lance' ? u.st.range * 0.85 : role === 'shade' ? u.st.range * 0.6 : u.st.range * 0.7;
  let s = Math.abs(d - want) + wary;
  if (d > u.st.range || !(b.glass || lineOfSight(p, goal))) s += 1.2;
  if (role === 'picket' && shell === HIGH) s += 0.4;
  if (role === 'lance' && shell === LOW) s += 0.4;
  if (shell === APPROACH) s += 0.6; // the hunter wants to close in
  return s;
}

function planMove(b, u) {
  if (u.listens) return; // it came to hear, not to fight
  const goal = goalFor(b, u);
  if (!goal) return;
  const stay = cellScore(b, u, u.shell, u.cell, goal);
  let best = null, bs = stay - 0.05;
  for (const [s, c] of moveOptions(b, u)) {
    const sc = cellScore(b, u, s, c, goal);
    if (sc < bs) { bs = sc; best = [s, c]; }
  }
  if (!best) return;
  if (best[0] === HIGH && u.shell === LOW && b.units.some(m => m.alive && m.side !== u.side && m.power === 'margin' && m.shell === LOW && adjacentCells(m.cell, u.cell))) return;
  if (u.rootedUntil && b.tick < u.rootedUntil) return;
  const [s, c] = best;
  const vertical = s !== u.shell;
  const dur = Math.max(2, S(u.st.moveS * (vertical ? 0.7 : 1) * (u.shell === APPROACH ? 0.8 : 1)));
  b.occ.set(key(s, c), u.uid);
  u.move = { fromShell: u.shell, fromCell: u.cell, toShell: s, toCell: c, t0: b.tick, t1: b.tick + dur };
  b.events.push({ type: 'move', uid: u.uid });
}

function stepMove(b, u) {
  const m = u.move;
  const k = Math.min(1, (b.tick - m.t0) / (m.t1 - m.t0));
  const e = k * k * (3 - 2 * k);
  const d = norm(add(scale(BOARD[m.fromCell].dir, 1 - e), scale(BOARD[m.toCell].dir, e)));
  const r = SHELL_R[m.fromShell] * (1 - e) + SHELL_R[m.toShell] * e;
  u.pos = scale(d, r);
  if (k >= 1) {
    b.occ.delete(key(m.fromShell, m.fromCell));
    u.shell = m.toShell; u.cell = m.toCell; u.move = null;
  }
}

export function fire(b, u, e) {
  if (u.power === 'session' && !u.powerFired) u.sessionArmed = true;
  const opener = u.power === 'sealed' && !u.powerFired;
  if (opener) u.undodge = true;
  if (u.freeShot) u.undodge = true; // Tally Nine's ninth stroke
  const stamp = b.units.find(o => o.alive && o.power === 'stamp' && !o.stampUsed && o.side === e.side && o !== e && o.shell === e.shell);
  if (stamp && u.side !== e.side) {
    stamp.stampUsed = true;
    u.cooldown = S(u.st.everyS);
    b.events.push({ type: 'fire', from: u.uid, to: e.uid, hit: false, dmg: 0, killed: false, tags: ['stamp'], role: u.roles[0] });
    return;
  }
  let slipped = false;
  if (e.power === 'silent' && b.tick >= (e.slipAt || 0)) {
    const free = neighbours(e.cell).find(n => !b.occ.has(key(e.shell, n)));
    if (free != null) {
      b.occ.delete(key(e.shell, e.cell));
      e.cell = free; e.pos = scale(BOARD[e.cell].dir, SHELL_R[e.shell]);
      b.occ.set(key(e.shell, e.cell), e.uid);
      slipped = true; e.slipAt = b.tick + S(3); if (e.move) { b.occ.delete(key(e.move.toShell, e.move.toCell)); e.move = null; }
    }
  }
  const bidGuard = e.power === 'bid' && (e.bids || 0) < 4 && u.shell === e.shell && adjacentCells(u.cell, e.cell);
  const st = u.st;
  let dmg = st.dmg;
  const tags = [];
  const small = e.hull === 'corvette' || e.hull === 'destroyer';
  let evasion = MOON.dodge(b, e, e.st.evasion);
  if (e.power === 'amort' && e.shell === e.startShell && e.cell === e.startCell) evasion = +(evasion + 0.08).toFixed(2);
  if (u.volley) { u.volley = false; evasion = 0; dmg *= ORD.ORDER.gunsMul; tags.push('order'); }
  if (u.undodge) { evasion = 0; u.undodge = false; tags.push('undodge'); }
  if (u.power === 'amort' && u.shell === u.startShell && u.cell === u.startCell) { evasion = 0; tags.push('undodge'); }
  if (u.power === 'clause' && !e.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell)) evasion = 0;
  evasion = SIG.dodge(b, u, e, FIELD.dodge(b, e, evasion));
  // It has the range of a ship that has stood in one cell for two fights.
  if (u.side === 1 && holdsRanged(e)) { evasion = 0; dmg *= HUNTER.rangedMul; tags.push('ranged'); }
  if (st.flak && small) { dmg *= 1.5; evasion *= 0.5; }
  // Ambush: the target's side could not see the shooter a moment ago.
  if (u.ambushShots > 0) { dmg *= u.roles[0] === 'shade' ? RULES.ambush.shadeMul : RULES.ambush.mul; if (!u.burst) u.ambushShots--; // a burst is one ambush shot
    tags.push('ambush'); }
  else if (!u.fixed && !b.prevSeen[e.side].has(u.uid)) { dmg *= 1.25; tags.push('unseen'); }
  if (u.cloaked && st.shadeStrike && !u.firedFromCloak) { dmg *= 1.5; tags.push('cloak strike'); }
  if (st.veil && u.cloaked && !(u.shots > 0)) { dmg *= 3; tags.push('cloak strike'); }
  if (opener || u.freeShot) dmg *= 3;
  if (u.power === 'bond' && b.tick >= S(10)) dmg *= 1.3;
  dmg = SIG.before(b, u, e, dmg);
  if (u.power === 'moving' && (u.shots || 0) < 3) dmg *= 1.3;
  if (u.power === 'arrears') { u.streak = u.target === e.uid ? Math.min(5, (u.streak || 0) + 1) : 0; dmg *= 1 + 0.12 * u.streak; }
  if (u.siege && e.fixed) dmg *= 2;
  u.shots = (u.shots || 0) + 1;
  if (st.harrierStrike && e.shell === HIGH) dmg *= 1.25;
  if (u.cloaked) { u.firedFromCloak = true; }
  // Firing gives a cloaked ship away for 2.5 s.
  if (u.cloakLeft > 0 && u.power !== 'hush') { u.cloaked = false; u.revealUntil = b.tick + S(2.5); }
  u.powerFired = true;
  if (u.power === 'sealed') u.hunterRoles = null;
  // A command relay beside it, and Compound Interest, shorten the wait between shots.
  const haste = 1 + Math.max(relayFor(b, u), u.st.relay ? 0.1 : 0) + (u.power === 'compound' ? 0.05 * Math.min(20, u.shots) : 0);
  u.cooldown = SIG.reload(b, u, Math.max(1, S(st.everyS / (haste * MOON.haste(b, u)))));
  u.lastCombat = b.tick; e.lastCombat = b.tick;
  u.target = e.uid;
  u.facing = e.pos.slice();
  const hit = !slipped && !bidGuard && !SIG.objection(b, u, e) && b.rand() < Math.max(0.15, st.accuracy - evasion);
  const ev = { type: 'fire', from: u.uid, to: e.uid, hit, dmg: 0, killed: false, tags, role: u.roles[0] };
  if (!hit && e.power === 'hands') {
    side(b, e, u, Math.max(1, Math.round(st.dmg)), 'reflect');
  }
  if (hit) {
    dmg = Math.round(dmg);
    applyDamage(b, u, e, dmg, ev);
    if (tags.includes('order')) b.orders.did.guns += ev.dmg;
    if (!e.fixed && e.alive) {
      if (st.pin) {
        SIG.hold(b, u, e, st.pin);
        e.cooldown += Math.round(S(st.everyS) * 0.2); // slow guns hold on longer
      }
      if (tags.includes('ambush')) e.cooldown += S(RULES.ambush.staggerS);
    }
    if (u.power === 'letter' && tags.includes('ambush') && b.letters < 2) { b.letters++; b.loot++; power(b, u, e); }
    if (u.power === 'session' && u.sessionArmed) {
      u.sessionArmed = false;
      const near = b.units.find(o => o.alive && o.side === e.side && o !== e && !o.fixed && o.shell === e.shell && adjacentCells(o.cell, e.cell));
      if (near) side(b, u, near, dmg, 'splash');
    }
    if (u.power === 'consol') {
      for (const o of b.units) {
        if (!o.alive || o.side === u.side || o === e) continue;
        if (b.seen[u.side].has(o.uid) && (b.glass || lineOfSight(u.pos, o.pos))) side(b, u, o, Math.round(dmg), 'volley');
      }
    }
    if (u.side === 1 && !b.duel && !e.fixed && HUNTER.burstHulls.includes(u.hull)) {
      for (const o of b.units) if (o.alive && !o.fixed && o !== e && o.side === e.side && o.shell === e.shell && adjacentCells(o.cell, e.cell)) { const was = o.hp; side(b, u, o, Math.round(dmg * HUNTER.burst), 'splash'); b.burst += was - o.hp; }
    }
    if (st.pierce) {
      let near = null, nd = 0.9;
      for (const o of b.units) {
        if (!o.alive || o.side !== e.side || o === e) continue;
        const d = dist(o.pos, e.pos);
        if (d < nd) { nd = d; near = o; }
      }
      if (near) {
        const pe = { type: 'pierce', from: u.uid, to: near.uid, hit: true, dmg: 0, killed: false, tags: ['pierce'] };
        applyDamage(b, u, near, Math.round(dmg * 0.4), pe);
        b.events.push(pe);
      }
    }
  }
  b.events.push(ev);
  if (hit) SIG.after(b, u, e, dmg);
  if (u.power === 'clause' && !e.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell)) e.rootedUntil = b.tick + S(2);
  if (u.power === 'diligence' && u.shell === HIGH && !u.diligenceRoot && hit && !e.fixed) { e.rootedUntil = b.tick + S(3); u.diligenceRoot = true; }
  if (bidGuard) { e.bids = (e.bids || 0) + 1; u.rootedUntil = b.tick + S(3); }
}

const holdsRanged = e => !!e.ranged && !e.move && e.shell === e.startShell && e.cell === e.startCell;
const beside = (a, c) => a.shell === c.shell && adjacentCells(a.cell, c.cell);
function relayFor(b, u) {
  if (u.fixed) return 0;
  let best = 0;
  for (const o of b.units) if (o !== u && o.alive && o.side === u.side && !o.fixed && o.st.relay > best && beside(o, u)) best = o.st.relay;
  return best;
}
// Tells the page that a signature power went off.
function power(b, u, target) { b.events.push({ type: 'power', uid: u.uid, to: target ? target.uid : null }); }
// A waiting ship joins the fight at the nearest free cell to where it should be.
export function wake(b, u, shell, cell, type) {
  const near = [cell, ...neighbours(cell), ...neighbours(cell).flatMap(neighbours)];
  const free = near.find(c => !b.occ.has(key(shell, c)));
  if (free == null) return false;
  u.dormant = false; u.alive = true; u.shell = shell; u.cell = free; u.pos = scale(BOARD[free].dir, SHELL_R[shell]);
  u.cooldown = u.unarmed ? Infinity : S(0.6);
  b.occ.set(key(shell, free), u.uid);
  b.events.push({ type, uid: u.uid });
  return true;
}

// Damage beyond the main shot. Recorded as an event so the page can show it.
export function side(b, u, e, dmg, type) {
  const ev = { type, from: u.uid, to: e.uid, hit: true, dmg: 0, killed: false, tags: [] };
  applyDamage(b, u, e, dmg, ev);
  b.events.push(ev);
}

export function applyDamage(b, u, e, dmg, ev) {
  dmg = ORD.taken(b, e, dmg);
  if (!e.fixed) dmg = SIG.soak(e, SIG.taken(b, u, e, STR.taken(b, u, e, dmg)));
  if (e.kind === 'colony') {
    const guard = b.units.find(o => o.alive && o.power === 'under' && o.shell === LOW && dot(BOARD[o.cell].dir, colonyDirOf(b)) > 0.7);
    if (guard) dmg = Math.round(dmg * 0.85);
  }
  if (!e.fixed) {
    const ward = b.units.find(o => o.alive && o.side === e.side && o.power === 'receiver' && o !== e && o.shell === e.shell && adjacentCells(o.cell, e.cell));
    if (ward) dmg = Math.round(dmg * 0.85);
  }
  if (e.kind === 'colony' && b.shieldLeft > 0) {
    const soak = Math.min(b.shieldLeft, dmg);
    b.shieldLeft -= soak; dmg -= soak; ev.shielded = soak;
    if (dmg <= 0) { ev.dmg = 0; return; }
  }
  if (e.kind === 'colony' && b.colonyDamage + dmg >= b.perFight) {
    dmg = Math.max(0, b.perFight - b.colonyDamage);
    if (!b.sealed && e.hp > dmg) { b.sealed = true; b.events.push({ type: 'sealed' }); }
    if (dmg <= 0) { ev.dmg = 0; return; }
  }
  if (e.aegisLeft > 0) {
    const soak = Math.min(e.aegisLeft, dmg);
    e.aegisLeft -= soak; dmg -= soak; ev.shielded = soak;
    if (dmg <= 0) { ev.dmg = 0; return; }
  }
  if (e.power === 'grace') {
    if (e.graceUntil && b.tick < e.graceUntil) { ev.dmg = 0; return; }
    if (!e.graceUntil && dmg >= e.hp) { dmg = Math.max(0, e.hp - 1); e.graceUntil = b.tick + S(3); power(b, e); }
  }
  const real = Math.min(e.hp, dmg);
  if (e.kind === 'colony') { b.colonyDamage += real; u.onColony = (u.onColony || 0) + real; }
  e.hp -= real; ev.dmg = real; u.dealt += real;
  if (e.hp <= 0 && !STR.spared(b, e)) {
    e.alive = false; e.hp = 0; ev.killed = true; u.kills++;
    if (!e.fixed) b.occ.delete(key(e.shell, e.cell));
    if (e.move) b.occ.delete(key(e.move.toShell, e.move.toCell));
    if (e.kind === 'colony') b.colonyFell = true;
    b.events.push({ type: 'destroyed', uid: e.uid, by: u.uid });
    SIG.fell(b, e);
    for (const o of b.units) if (o.dormant && o.hatchOf === e.uid) wake(b, o, e.shell === APPROACH ? HIGH : e.shell, e.cell, 'hatch');
    if (e.power === 'handshake') {
      power(b, e);
      for (const o of b.units) if (o.alive && o.side === e.side && !o.fixed) { o.maxHp += 15; o.hp += 15; o.cooldown = 0; }
    }
    if (e.power === 'writeoff') {
      power(b, e);
      for (const o of b.units.filter(x => x.alive && x.side !== e.side && !x.fixed && dist(x.pos, e.pos) < 1.15)) side(b, e, o, 120, 'splash');
    }
    if (!e.fixed && e.shell === LOW) {
      const spare = b.units.find(o => o.alive && o.side === e.side && o.power === 'contingency' && !o.move);
      if (spare && !b.occ.has(key(LOW, e.cell))) {
        b.occ.delete(key(spare.shell, spare.cell));
        spare.shell = LOW; spare.cell = e.cell; spare.pos = scale(BOARD[e.cell].dir, SHELL_R[LOW]);
        spare.hp = spare.maxHp;
        b.occ.set(key(LOW, e.cell), spare.uid);
      }
    }
    if (e.roles && e.roles.includes('harrier')) {
      const widow = b.units.find(o => o.alive && o.side === e.side && o.power === 'widow');
      if (widow && u.alive && !b.widowFiring) {
        b.widowFiring = true;
        fire(b, widow, u); if (u.alive) fire(b, widow, u);
        b.widowFiring = false;
      }
    }
  }
}

export function step(b) {
  if (b.over) return;
  b.events = [];
  b.tick++;
  ORD.tick(b);
  for (const u of b.units) {
    if (!u.alive) continue;
    if (u.power === 'audit' && b.tick === S(10) && !u.cloaked) { u.cloakLeft = Math.max(u.cloakLeft, S(4)); u.cloaked = true; }
    if (u.cloakLeft > 0) {
      if (!u.cloaked && b.tick >= u.revealUntil) { u.cloaked = true; b.events.push({ type: 'cloak', uid: u.uid }); }
      // The cloak only burns while an enemy has a sightline: behind the moon it keeps.
      const holdCloak = u.power === 'ledger' && u.underline && !u.powerFired;
      if (!holdCloak && u.cloaked && visibleTo(b, 1 - u.side, u, true)) {
        u.cloakLeft--;
        if (u.cloakLeft <= 0) { u.cloaked = false; b.events.push({ type: 'decloak', uid: u.uid }); }
      }
    }
  }
  for (const u of b.units) {
    if (u.dormant && u.arriveAt && b.tick >= u.arriveAt) wake(b, u, APPROACH, u.cell, 'arrive');
    if (u.alive && u.st.mend && b.tick % 10 === 0 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.st.mend);
  }
  for (const u of b.units) if (u.alive && u.move) stepMove(b, u);
  STR.tick(b);
  FIELD.tick(b);
  MOON.tick(b);
  updateVisibility(b);
  MARK.tick(b, (u, e) => u.shell !== APPROACH && candidates(b, u, e).length > 0);
  SIG.tick(b);
  const lr = b.listen, ear = b.units.find(u => u.alive && u.listens);
  if (ear && b.heard < lr.listenMax && b.tick > S(HUNTER.listenAfterS) && (b.tick - S(HUNTER.listenAfterS)) % S(lr.listenS) === 0) { b.heard++; b.events.push({ type: 'listen', uid: ear.uid, n: b.heard }); }
  for (const u of b.units) {
    if (!u.alive || u.power !== 'blind' || u.blindUsed) continue;
    const seer = b.units.find(o => o.alive && o.side !== u.side && !o.fixed && b.seen[1 - u.side].has(u.uid));
    if (seer) { seer.cooldown = Math.max(seer.cooldown, S(3)); u.blindUsed = true; }
  }
  for (const u of b.units) {
    if (!u.alive || u.power !== 'lien' || u.lienUsed) continue;
    const foe = b.units.find(o => o.alive && o.side !== u.side && !o.fixed && o.shell === u.shell && adjacentCells(o.cell, u.cell));
    if (foe) { foe.cooldown = Math.max(foe.cooldown, S(6)); foe.rootedUntil = b.tick + S(6); u.lienUsed = true; }
  }
  // In a duel, a coin decides which fleet acts first each tick, so neither has the edge.
  for (const u of b.duel && hashStr(b.seed + ':' + b.tick) & 64 ? b.units.slice().reverse() : b.units) {
    if (!u.alive) continue;
    if (u.cooldown > 0) u.cooldown--;
    if (u.move) continue;
    // Ships still on the approach shell are dropping out of transfer orbit:
    // they cannot fire until they reach high orbit.
    const c = u.shell === APPROACH ? [] : candidates(b, u);
    // A ship sent after the mark fires on the way, but does not stop to fight.
    const away = MARK.hunting(b, u) && !c.some(x => x.e.uid === b.marks.uid);
    if (away && u.cooldown > 0) planMove(b, u);
    else if (c.length) {
      if (u.cooldown <= 0) fire(b, u, pickTarget(b, u, c));
    } else if (u.cooldown <= S(0.3) && !u.fixed) {
      planMove(b, u);
    }
  }
  const alive = [0, 1].map(s => b.units.filter(u => u.alive && u.side === s && !u.fixed));
  if (b.duel) return endDuel(b, alive);
  const toCome = b.units.filter(u => u.dormant && u.arriveAt);
  if (!alive[1].length && toCome.length) {
    // Nothing left to screen the second wave, so it comes in now.
    for (const u of toCome) u.arriveAt = Math.min(u.arriveAt, b.tick + S(1));
  } else if (!alive[1].length) end(b, 'win', 'The wave is destroyed');
  else if (b.colonyFell) end(b, 'loss', 'The domes are dark');
  else if (!alive[0].length && !b.goneAt) { b.goneAt = b.tick; b.events.push({ type: 'lastPass' }); }
  if (b.over) return;
  // With the armada gone the wave makes one pass at the colony, then leaves
  // before anything else can find it.
  if (b.goneAt && b.tick >= b.goneAt + S(RULES.lastPassS)) end(b, 'loss', b.colonyDamage > 0 ? 'Your fleet is lost. The wave makes its pass and leaves' : 'Your fleet is lost, but the colony was not touched');
  else if (b.tick >= b.capTicks) {
    // Time is up. The armada holds if it out-masses what is left of the wave two to one.
    const pts = s => alive[s].reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0);
    if (pts(0) >= pts(1) * 2) end(b, 'win', 'The wave breaks off');
    else end(b, 'loss', 'The wave holds the sky');
  }
}

// Fleet against fleet: the last one flying wins. When time is up, the fleet with
// more hull left wins, counted in hull points. b.share is our part of what is left.
function endDuel(b, alive) {
  const left = alive.map(l => l.reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0));
  if (alive[0].length && alive[1].length && b.tick < b.capTicks) return;
  b.share = left[0] + left[1] ? left[0] / (left[0] + left[1]) : 0.5;
  const won = left[0] > left[1];
  end(b, won ? 'win' : 'loss', b.tick >= b.capTicks ? (won ? 'Time. You have more hull left' : 'Time. They have more hull left') : won ? 'Their last ship is gone' : 'Your last ship is gone');
}

function end(b, result, why) {
  b.over = true; b.result = result; b.why = why;
  SIG.payday(b);
  b.survivors = b.units.filter(u => u.alive && u.side === 1);
  b.colonyHp = b.colony ? b.colony.hp : null;
  b.events.push({ type: 'end', result });
}

export function runToEnd(b) { while (!b.over) step(b); return b; }

export function battleHash(b) {
  return hashStr(b.result + '|' + b.tick + '|' + b.colonyDamage + '|' + b.units.map(u => u.uid + ':' + u.hp + ':' + u.shell + ':' + u.cell).join(','));
}
