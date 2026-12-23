// Deterministic battle sim for one auto-chess fight on the hex sphere.
// 10 ticks a second. No DOM, no Math.random: same input, same fight.
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, lineOfSight, dist, dot, norm, add, scale } from './geo.js';
import { HULLS, ROLES, RULES, DEFENCES, COLONY } from './data.js';

export function explainFight(b) {
  const fleet = b.units.filter(u => u.side === 0 && !u.fixed);
  const hunters = b.units.filter(u => u.side === 1 && !u.fixed);
  const byDealt = (a, c) => (c.dealt || 0) - (a.dealt || 0);
  const topHunter = hunters.slice().sort(byDealt)[0];
  const topAlly = fleet.slice().sort(byDealt)[0];
  const fallen = fleet.filter(u => !u.alive);
  const colonyDir = b.colony ? b.colony.pos : [0, 1, 0];
  const overColony = fleet.filter(u => u.alive && u.shell === LOW && dot(BOARD[u.cell].dir, colonyDir) > 0.35);
  const lances = fleet.filter(u => (u.roles || [])[0] === 'lance');
  const heavy = hunters.filter(u => u.hull === 'cruiser' || u.hull === 'battleship' || u.hull === 'titan');
  const lanceDealt = lances.reduce((t, u) => t + (u.dealt || 0), 0);
  const pick = (sentence, uid) => ({ sentence, uid: uid ?? null });
  if (b.colonyFell || (b.colonyDamage || 0) >= 180) {
    const away = fleet.find(u => u.shell !== LOW) || fleet.find(u => dot(BOARD[u.cell].dir, colonyDir) <= 0.35) || fallen[0] || fleet[0];
    const gun = topHunter;
    if (away && gun) return pick(`${away.name} never covered the colony. ${gun.name} shelled the ice.`, away.uid);
    return pick(`${gun ? gun.name : 'The hunter'} shelled the colony.`, gun ? gun.uid : null);
  }
  if (lances.length && heavy.length && lanceDealt < 36 && b.result !== 'win') {
    const gun = lances.slice().sort(byDealt)[0];
    const foe = heavy.slice().sort(byDealt)[0];
    return pick(`Your Lances never reached the hunter's ${HULLS[foe.hull].name}.`, gun.uid);
  }
  if (b.result === 'win') {
    const who = topAlly || fleet[0];
    if (who && (b.colonyDamage || 0) === 0) return pick(`${who.name} broke the wave and the colony held.`, who.uid);
    if (who) return pick(`${who.name} broke the wave.`, who.uid);
    return pick('The wave is destroyed.', null);
  }
  const lost = fallen[0] || fleet.find(u => u.hp < u.maxHp * 0.5) || fleet[0];
  const foe = topHunter || hunters.find(u => u.alive);
  if (!overColony.length && (b.colonyDamage || 0) > 0) {
    const ship = fleet.find(u => u.shell !== LOW) || fleet[0];
    return pick('No ship stood over the colony, and the ice took the fire.', ship ? ship.uid : null);
  }
  if (lost && foe) return pick(`${lost.name} never stopped ${foe.name}.`, lost.uid);
  return pick(b.why || 'The wave held the sky.', foe ? foe.uid : null);
}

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
  let range = main.gun.range;
  if (second === 'lance') range += 0.3;
  if (fit('spine')) range += 0.5;
  if (has('lance')) range *= [1, 1.15, 1.15][t('lance')];
  let dmg = main.gun.dmg * hull.dmgMul;
  if (fit('coil')) dmg *= 1.25;
  if (fit('spine')) dmg *= 1.15;
  let moveS = hull.moveS / (main.speedMul || 1);
  if (second === 'harrier') moveS /= 1.2;
  if (fit('drive')) moveS /= 1.35;
  if (has('harrier')) moveS /= [1, 1.2, 1.2][t('harrier')];
  let cloakS = main.cloakS || 0;
  if (second === 'shade') cloakS += 4;
  if (fit('veil')) cloakS += 5;
  if (has('shade') && cloakS > 0) cloakS += [0, 3, 6][t('shade')];
  let evasion = hull.evasion + (fit('drive') ? 0.08 : 0);
  return {
    hp: Math.round(hp), range: +range.toFixed(2), dmg: +dmg.toFixed(1), everyS: main.gun.everyS,
    moveS: +moveS.toFixed(2), cloakS, evasion: +evasion.toFixed(2),
    sight: 3.1 + (fit('mast') ? 0.6 : 0), reveal: fit('mast') ? 2.0 : 0,
    accuracy: 0.92 + (fit('mast') ? 0.08 : 0), flak: fit('flak'),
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
  const d = DEFENCES[spec.type];
  return { hp: d.hp, range: d.gun ? d.gun.range : 0, dmg: d.gun ? d.gun.dmg : 0, everyS: d.gun ? d.gun.everyS : 99, moveS: 0, cloakS: 0,
    evasion: 0, sight: d.sight || 3.1, reveal: d.reveal || 0, accuracy: 0.9, flak: !!d.flak, shield: d.shield || 0 };
}

// side 0 = the armada (player), side 1 = the hunter.
// Ships: { uid, side, name, hull, roles, refits, shell, cell, hpFrac }.
// Surface: { uid, side: 0, kind: 'colony' | 'defence', type, name, pos, hp, maxHp }.
// spec: { uid, side, name, hull, roles, refits, shell, cell, hpFrac }
export function createBattle(specs, seed, opts = {}) {
  const ships = specs.filter(sp => !sp.kind);
  const counts = [roleCounts(ships.filter(s => s.side === 0)), roleCounts(ships.filter(s => s.side === 1))];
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
      blindUsed: false, rootedUntil: 0, undodge: false, seenBy: new Set(),
    };
  });
  units.sort((a, b) => a.uid - b.uid);
  const b = {
    seed, tick: 0, capTicks: S(RULES.fightCapS), units, rand: rng(seed), events: [], over: false, result: null,
    occ: new Map(), seen: [new Set(), new Set()], lastSeen: [new Map(), new Map()], approachDir: opts.approachDir || [1, 0, 0],
    colonyKnown: !!opts.colonyKnown, colonyDamage: 0, colonyFell: false, colonyFrac: 0, round: opts.round || 0,
    shieldLeft: units.filter(u => u.kind === 'defence' && u.st.shield).reduce((t, u) => t + u.st.shield, 0),
    log: [],
  };
  b.colony = units.find(u => u.kind === 'colony') || null;
  applyOpeningPowers(b);
  for (const u of units) if (!u.fixed) b.occ.set(key(u.shell, u.cell), u.uid);
  // The Underline: armada ships that start on the far side from the wave lie
  // in ambush. Their first three shots hit harder (Shades twice as hard).
  for (const u of units) {
    u.ambushShots = u.side === 0 && !u.fixed && dot(BOARD[u.cell].dir, b.approachDir) < -0.35 ? 3 : 0;
    u.underline = u.ambushShots > 0;
  }
  updateVisibility(b);
  updateVisibility(b); // twice, so 'seen a moment ago' starts from the opening picture
  // What the hunter saw at the start: used for its memory of this fight.
  b.openingSeen = units.filter(u => u.side === 0).map(u => ({ uid: u.uid, seen: b.seen[1].has(u.uid) }));
  return b;
}

const key = (shell, cell) => shell * 64 + cell;
const neighbours = (cell) => BOARD[cell].neighbours;
function adjacentCells(a, c) { return a === c || neighbours(a).includes(c); }
function cellGap(a, c) {
  if (a === c) return 0;
  if (neighbours(a).includes(c)) return 1;
  if (neighbours(a).some(n => neighbours(n).includes(c))) return 2;
  if (neighbours(a).some(n => neighbours(n).some(m => neighbours(m).includes(c)))) return 3;
  return 9;
}
function colonyDirOf(b) { return b.colony ? b.colony.pos : [0, 1, 0]; }

function applyOpeningPowers(b) {
  const approach = b.approachDir;
  for (const u of b.units) {
    if (!u.alive || u.fixed || u.side !== 0) continue;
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
      const foes = b.units.filter(o => o.alive && o.side === 1 && !o.fixed);
      let prey = null, pd = Infinity;
      for (const o of foes) {
        const d = dist(u.pos, o.pos);
        if (d < pd) { pd = d; prey = o; }
      }
      if (prey) {
        const spots = [prey.cell, ...neighbours(prey.cell)];
        const free = spots.find(c => c === u.cell || !b.units.some(o => o !== u && o.alive && !o.fixed && o.shell === prey.shell && o.cell === c));
        if (free != null) {
          u.shell = prey.shell; u.cell = free;
          u.pos = scale(BOARD[u.cell].dir, SHELL_R[u.shell]);
        }
        for (const o of foes) {
          if (o.shell === u.shell && adjacentCells(o.cell, u.cell)) o.rootedUntil = S(3);
        }
      }
      u.startCell = u.cell;
    }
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
    if (u.power === 'receiver') { u.maxHp += 60; u.hp += 60; }
    if (u.power === 'under') {
      for (const o of b.units) {
        if (!o.alive || o.fixed || o.side !== 0 || o === u) continue;
        if (o.shell === u.shell && adjacentCells(o.cell, u.cell)) { o.maxHp += 20; o.hp += 20; }
      }
    }
    if (u.power === 'consol') u.st = { ...u.st, everyS: +(u.st.everyS * 3).toFixed(2) };
    if (u.power === 'sovereign') {
      u.st = { ...u.st, moveS: +(u.st.moveS * 2).toFixed(2), everyS: +(u.st.everyS * 1.8).toFixed(2) };
      for (const o of b.units) {
        if (!o.alive || o.fixed || o.side !== 0 || o === u) continue;
        o.maxHp += 80; o.hp += 80;
      }
    }
    if (u.power === 'notice') u.st = { ...u.st, everyS: +(u.st.everyS * 2).toFixed(2) };
    if (u.power === 'session') u.undodge = true;
    if (u.power === 'bylaw') { u.maxHp += 40; u.hp += 40; }
    if (u.power === 'ledger' && dot(BOARD[u.cell].dir, approach) < -0.35) {
      u.st = { ...u.st, cloakS: 99 }; u.cloakLeft = S(99); u.cloaked = true;
    }
    if (u.power === 'minute') {
      const nearShade = b.units.some(o => o !== u && o.alive && o.side === 0 && !o.fixed && o.roles.includes('shade') && o.shell === u.shell && adjacentCells(o.cell, u.cell));
      if (nearShade) {
        u.st = { ...u.st, cloakS: u.st.cloakS + 2, evasion: +(u.st.evasion + 0.08).toFixed(2) };
        u.cloakLeft = S(u.st.cloakS); u.cloaked = true;
      }
    }
    if (u.power === 'standing' && u.lastCell && u.lastCell.shell === u.shell && u.lastCell.cell === u.cell) {
      u.st = { ...u.st, evasion: +(u.st.evasion + 0.10).toFixed(2) };
    }
    if (u.power === 'sealed') u.hunterRoles = ['shade'];
  }
}

function visibleTo(b, side, e, ignoreCloak = false) {
  if (side === 1 && e.power === 'lost') {
    const close = b.units.some(u => u.alive && u.side === 1 && !u.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell));
    if (!close) return false;
  }
  if (side === 0 && e.side === 1 && !e.fixed) {
    const lantern = b.units.find(u => u.alive && u.power === 'lantern' && cellGap(u.cell, e.cell) <= 3);
    if (lantern) return true;
  }
  for (const u of b.units) {
    if (!u.alive || u.side !== side) continue;
    const d = dist(u.pos, e.pos);
    const cloakSight = (!ignoreCloak && e.cloaked);
    const powerReveal = side === 0 && e.cloaked && (
      (u.power === 'diligence' && u.shell === HIGH && d <= u.st.range) ||
      (u.power === 'opening' && u.shell === HIGH && d <= u.st.range)
    );
    if (d > u.st.sight && !powerReveal) continue;
    if (cloakSight && !(u.st.reveal && d <= u.st.reveal) && !powerReveal) continue;
    if (lineOfSight(u.pos, e.pos) || powerReveal) return true;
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
  }
}

function allowedShells(u) {
  if (u.side === 0) return [LOW, HIGH];
  return [LOW, HIGH, APPROACH];
}
function moveOptions(b, u) {
  const out = [];
  const shells = allowedShells(u);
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

function candidates(b, u) {
  const out = [];
  const range = u.st.range;
  const extra = extraCells(u);
  const cellReach = extra ? gunCellReach(u) + extra : 0;
  const throughMoon = u.power === 'bond' && b.tick >= S(30);
  for (const e of b.units) {
    if (!e.alive || e.side === u.side || !b.seen[u.side].has(e.uid)) continue;
    if (u.side === 1 && e.power === 'paper' && !e.powerFired) continue;
    if (e.power === 'bearer' && !e.powerFired) {
      const crowded = b.units.some(o => o !== e && o.alive && o.side === e.side && !o.fixed && o.shell === e.shell && adjacentCells(o.cell, e.cell));
      if (!crowded) continue;
    }
    const d = dist(u.pos, e.pos);
    const los = lineOfSight(u.pos, e.pos) || (throughMoon && e.shell === LOW);
    const inRange = d <= range || (extra && !e.fixed && cellGap(u.cell, e.cell) <= cellReach);
    if (inRange && los) out.push({ e, d });
  }
  if (!out.length) return out;
  const bylaw = out.filter(c => c.e.power === 'bylaw' && u.shell === LOW);
  if (bylaw.length) return bylaw;
  const taunting = out.filter(c => c.e.st.taunt && c.e.roles.includes('picket'));
  if (taunting.length) return taunting;
  // Low orbit screens high orbit: ships in low orbit are shot first.
  // Harriers ignore the screen and dive on the backline.
  // Escrow ignores that screen when any allied Picket is in low orbit.
  // A low-orbit ship over the colony also screens the ice.
  const escrowScreen = u.power === 'escrow' && u.shell === HIGH && b.units.some(o => o.alive && o.side === 0 && o.roles.includes('picket') && o.shell === LOW);
  if (u.roles[0] === 'harrier' || escrowScreen) return out;
  const low = out.filter(c => !c.e.fixed && c.e.shell === LOW && !c.e.move);
  if (low.length) return low;
  const colonyDir = b.colony ? b.colony.pos : null;
  if (u.side === 1 && colonyDir && out.some(c => c.e.kind === 'colony')) {
    const guards = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && o.shell === LOW && !o.move && dot(BOARD[o.cell].dir, colonyDir) > 0.35);
    if (guards.length) return out.filter(c => c.e.kind !== 'colony');
  }
  return out;
}

function pickTarget(u, cands) {
  const role = u.roles[0];
  let best = null, bs = Infinity;
  for (const { e, d } of cands) {
    let s = d;
    if (u.fixed) { if (s < bs) { bs = s; best = e; } continue; }
    if (e.fixed) {
      // The hunter's heavy guns go for the colony; its fast ships hunt the fleet.
      const heavy = role === 'lance' || role === 'picket';
      s = d + (e.kind === 'colony' ? (heavy ? -2 : 1) : (heavy ? -0.5 : 0.8));
      if (s < bs) { bs = s; best = e; }
      continue;
    }
    const seenRoles = e.hunterRoles || e.roles;
    if (role === 'harrier') s = e.hp / 60 + (e.shell === HIGH ? -1 : 0) + d * 0.3 + (seenRoles[0] === 'shade' ? 0.4 : 0);
    else if (role === 'lance') s = -HULLS[e.hull].points + e.hp / e.maxHp + d * 0.2 + (u.side === 1 ? 2 : 0);
    else if (role === 'shade') s = e.hp / e.maxHp * 2 + d * 0.5;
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
  if (u.side === 1 && b.colonyKnown && b.colony && b.colony.alive && (role === 'lance' || role === 'picket' || !known.some(k => !k.e.fixed))) {
    return { pos: scale(norm(b.colony.pos), SHELL_R[LOW]), direct: false };
  }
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
  if (u.side === 1) {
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
  if (role2 === 'shade' || role2 === 'harrier' || b.tick > S(6)) return { pos: scale(b.approachDir, SHELL_R[HIGH]), direct: true };
  return null;
}

function cellScore(b, u, shell, cell, goalObj) {
  const goal = goalObj.pos;
  const p = scale(BOARD[cell].dir, SHELL_R[shell]);
  const d = dist(p, goal);
  const role = u.roles[0];
  if (goalObj.direct) return d + (shell === APPROACH ? 0.6 : 0);
  const want = role === 'lance' ? u.st.range * 0.85 : role === 'shade' ? u.st.range * 0.6 : u.st.range * 0.7;
  let s = Math.abs(d - want);
  if (d > u.st.range || !lineOfSight(p, goal)) s += 1.2;
  if (role === 'picket' && shell === HIGH) s += 0.4;
  if (role === 'lance' && shell === LOW) s += 0.4;
  if (shell === APPROACH) s += 0.6; // the hunter wants to close in
  return s;
}

function planMove(b, u) {
  const goal = goalFor(b, u);
  if (!goal) return;
  const stay = cellScore(b, u, u.shell, u.cell, goal);
  let best = null, bs = stay - 0.05;
  for (const [s, c] of moveOptions(b, u)) {
    const sc = cellScore(b, u, s, c, goal);
    if (sc < bs) { bs = sc; best = [s, c]; }
  }
  if (!best) return;
  if (u.side === 1 && best[0] === HIGH && u.shell === LOW && b.units.some(m => m.alive && m.power === 'margin' && m.shell === LOW && adjacentCells(m.cell, u.cell))) return;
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
    if (u.power === 'petty') u.undodge = true;
  }
}

function fire(b, u, e) {
  if (u.power === 'session' && !u.powerFired) u.sessionArmed = true;
  if (u.power === 'sealed' && !u.powerFired) u.undodge = true;
  if (u.power === 'tally') {
    const mate = b.units.find(o => o !== u && o.alive && o.side === u.side && o.roles.includes('harrier') && o.target);
    const mateTarget = mate && b.units.find(o => o.uid === mate.target && o.alive);
    if (mateTarget) e = mateTarget;
  }
  const stamp = b.units.find(o => o.alive && o.power === 'stamp' && !o.stampUsed && o.side === e.side && o !== e && o.shell === e.shell);
  if (stamp && u.side !== e.side) {
    stamp.stampUsed = true;
    u.cooldown = S(u.st.everyS);
    b.events.push({ type: 'fire', from: u.uid, to: e.uid, hit: false, dmg: 0, killed: false, tags: ['stamp'], role: u.roles[0] });
    return;
  }
  let slipped = false;
  if (e.power === 'silent') {
    const free = neighbours(e.cell).find(n => !b.occ.has(key(e.shell, n)));
    if (free != null) {
      b.occ.delete(key(e.shell, e.cell));
      e.cell = free; e.pos = scale(BOARD[e.cell].dir, SHELL_R[e.shell]);
      b.occ.set(key(e.shell, e.cell), e.uid);
      slipped = true;
    }
  }
  const bidGuard = e.power === 'bid' && !e.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell);
  const st = u.st;
  let dmg = st.dmg;
  const tags = [];
  const small = e.hull === 'corvette' || e.hull === 'destroyer';
  let evasion = e.st.evasion;
  if (e.power === 'amort' && e.shell === e.startShell && e.cell === e.startCell) evasion = +(evasion + 0.08).toFixed(2);
  if (u.undodge) { evasion = 0; u.undodge = false; tags.push('undodge'); }
  if (u.power === 'amort' && u.shell === u.startShell && u.cell === u.startCell) { evasion = 0; tags.push('undodge'); }
  if (u.power === 'clause' && !e.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell)) evasion = 0;
  if (st.flak && small) { dmg *= 1.5; evasion *= 0.5; }
  // Ambush: the target's side could not see the shooter a moment ago.
  if (u.ambushShots > 0) { dmg *= u.roles[0] === 'shade' ? 2 : 1.3; u.ambushShots--; tags.push('ambush'); }
  else if (!u.fixed && !b.prevSeen[e.side].has(u.uid)) { dmg *= 1.25; tags.push('unseen'); }
  if (u.cloaked && st.shadeStrike && !u.firedFromCloak) { dmg *= 1.5; tags.push('cloak strike'); }
  if (st.harrierStrike && e.shell === HIGH) dmg *= 1.25;
  if (u.cloaked) { u.firedFromCloak = true; }
  // Firing gives a cloaked ship away for 2.5 s.
  if (u.cloakLeft > 0 && !(u.power === 'hush' && u.underline)) { u.cloaked = false; u.revealUntil = b.tick + S(2.5); }
  u.powerFired = true;
  if (u.power === 'sealed') u.hunterRoles = null;
  u.cooldown = S(st.everyS);
  u.lastCombat = b.tick; e.lastCombat = b.tick;
  u.target = e.uid;
  u.facing = e.pos.slice();
  const hit = !slipped && !bidGuard && b.rand() < Math.max(0.15, st.accuracy - evasion);
  const ev = { type: 'fire', from: u.uid, to: e.uid, hit, dmg: 0, killed: false, tags, role: u.roles[0] };
  if (!hit && e.power === 'hands' && e.cloaked) {
    applyDamage(b, e, u, Math.max(1, Math.round(st.dmg)), { type: 'reflect', dmg: 0, killed: false });
  }
  if (hit) {
    dmg = Math.round(dmg);
    applyDamage(b, u, e, dmg, ev);
    if (u.power === 'session' && u.sessionArmed) {
      u.sessionArmed = false;
      const near = b.units.find(o => o.alive && o.side === e.side && o !== e && !o.fixed && o.shell === e.shell && adjacentCells(o.cell, e.cell));
      if (near) applyDamage(b, u, near, dmg, { type: 'splash', dmg: 0, killed: false });
    }
    if (u.power === 'consol') {
      for (const o of b.units) {
        if (!o.alive || o.side === u.side || o === e) continue;
        if (b.seen[u.side].has(o.uid) && lineOfSight(u.pos, o.pos)) applyDamage(b, u, o, Math.round(dmg), { type: 'volley', dmg: 0, killed: false });
      }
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
  if (u.power === 'clause' && !e.fixed && u.shell === e.shell && adjacentCells(u.cell, e.cell)) e.rootedUntil = b.tick + S(2);
  if (u.power === 'petty' && tags.includes('undodge') && !e.fixed) e.rootedUntil = b.tick + S(2);
  if (u.power === 'diligence' && u.shell === HIGH && !u.diligenceRoot && hit && !e.fixed) { e.rootedUntil = b.tick + S(3); u.diligenceRoot = true; }
  if (bidGuard) u.rootedUntil = b.tick + S(3);
}

function applyDamage(b, u, e, dmg, ev) {
  if (e.kind === 'colony') {
    const scale = b.round && b.round <= (COLONY.earlyUntil || 0) ? (COLONY.earlyDamageTaken || COLONY.damageTaken) : COLONY.damageTaken;
    // Small guns must not round every chip up to 1, or the scale cannot slow a long shelling.
    b.colonyFrac = (b.colonyFrac || 0) + dmg * (scale || 1);
    dmg = Math.floor(b.colonyFrac);
    b.colonyFrac -= dmg;
    if (dmg <= 0) { ev.dmg = 0; return; }
    const guard = b.units.find(o => o.alive && o.power === 'under' && o.shell === LOW && dot(BOARD[o.cell].dir, colonyDirOf(b)) > 0.7);
    if (guard) dmg = Math.round(dmg * 0.85);
  }
  if (!e.fixed && e.side === 0) {
    const ward = b.units.find(o => o.alive && o.power === 'receiver' && o !== e && o.shell === e.shell && adjacentCells(o.cell, e.cell));
    if (ward) dmg = Math.round(dmg * 0.85);
    if (e.shell === LOW && b.colony && dot(norm(BOARD[e.cell].dir), norm(colonyDirOf(b))) > 0.35) dmg = Math.max(1, Math.round(dmg * 0.88));
  }
  if (e.kind === 'colony' && b.shieldLeft > 0) {
    const soak = Math.min(b.shieldLeft, dmg);
    b.shieldLeft -= soak; dmg -= soak; ev.shielded = soak;
    if (dmg <= 0) { ev.dmg = 0; return; }
  }
  const real = Math.min(e.hp, dmg);
  if (e.kind === 'colony') b.colonyDamage += real;
  e.hp -= real; ev.dmg = real; u.dealt += real;
  if (e.hp <= 0) {
    e.alive = false; e.hp = 0; ev.killed = true; u.kills++;
    if (!e.fixed) b.occ.delete(key(e.shell, e.cell));
    if (e.move) b.occ.delete(key(e.move.toShell, e.move.toCell));
    if (e.kind === 'colony') b.colonyFell = true;
    b.events.push({ type: 'destroyed', uid: e.uid, by: u.uid });
    if (e.side === 0 && !e.fixed && e.shell === LOW) {
      const spare = b.units.find(o => o.alive && o.power === 'contingency' && !o.move);
      if (spare && !b.occ.has(key(LOW, e.cell))) {
        b.occ.delete(key(spare.shell, spare.cell));
        spare.shell = LOW; spare.cell = e.cell; spare.pos = scale(BOARD[e.cell].dir, SHELL_R[LOW]);
        spare.hp = spare.maxHp;
        b.occ.set(key(LOW, e.cell), spare.uid);
      }
    }
    if (e.side === 0 && e.roles && e.roles.includes('harrier')) {
      const widow = b.units.find(o => o.alive && o.power === 'widow');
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
  for (const u of b.units) if (u.alive && u.move) stepMove(b, u);
  updateVisibility(b);
  for (const u of b.units) {
    if (!u.alive || u.power !== 'blind' || u.blindUsed) continue;
    const seer = b.units.find(o => o.alive && o.side === 1 && !o.fixed && b.seen[1].has(u.uid));
    if (seer) { seer.cooldown = Math.max(seer.cooldown, S(3)); u.blindUsed = true; }
  }
  for (const u of b.units) {
    if (!u.alive || u.power !== 'lien' || u.lienUsed) continue;
    const foe = b.units.find(o => o.alive && o.side !== u.side && !o.fixed && o.hull === u.hull && o.shell === u.shell && adjacentCells(o.cell, u.cell));
    if (foe) { foe.cooldown = Math.max(foe.cooldown, S(6)); foe.rootedUntil = b.tick + S(6); u.lienUsed = true; }
  }
  for (const u of b.units) {
    if (!u.alive) continue;
    if (u.cooldown > 0) u.cooldown--;
    if (u.move) continue;
    // Ships still on the approach shell are dropping out of transfer orbit:
    // they cannot fire until they reach high orbit.
    const c = u.shell === APPROACH ? [] : candidates(b, u);
    if (c.length) {
      if (u.cooldown <= 0) fire(b, u, pickTarget(u, c));
    } else if (u.cooldown <= S(0.3) && !u.fixed) {
      planMove(b, u);
    }
  }
  const alive = [0, 1].map(s => b.units.filter(u => u.alive && u.side === s && !u.fixed));
  if (!alive[1].length) end(b, 'win', 'The wave is destroyed.');
  else if (b.colonyFell) end(b, 'loss', 'The colony has fallen.');
  else if (!alive[0].length && !b.units.some(u => u.alive && u.kind === 'defence' && u.st.dmg > 0) && !b.colony) end(b, 'loss', 'The armada is wiped out.');
  else if (b.tick >= b.capTicks) {
    // Time is up. The armada holds if it out-masses what is left of the wave two to one.
    const pts = s => alive[s].reduce((t, u) => t + HULLS[u.hull].points * (u.hp / u.maxHp), 0);
    if (pts(0) >= pts(1) * 2) end(b, 'win', 'The wave breaks off.');
    else end(b, 'loss', 'The wave holds the sky.');
  }
}

function end(b, result, why) {
  b.over = true; b.result = result; b.why = why;
  b.survivors = b.units.filter(u => u.alive && u.side === 1);
  b.colonyHp = b.colony ? b.colony.hp : null;
  const story = explainFight(b);
  b.story = story.sentence;
  b.focusUid = story.uid;
  b.events.push({ type: 'end', result });
}

export function runToEnd(b) { while (!b.over) step(b); return b; }

export function battleHash(b) {
  return hashStr(b.result + '|' + b.tick + '|' + b.colonyDamage + '|' + b.units.map(u => u.uid + ':' + u.hp + ':' + u.shell + ':' + u.cell).join(','));
}
