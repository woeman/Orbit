// Battle rules for each ship's own attack, the desk bonuses and the statuses
// they share (held, marked, jammed, leaking). sim.js calls these hooks; only
// the armada has signatures, so the hunter's ships pass straight through. In a
// duel both sides are armada ships, so everything here is kept for each side.
// Same rule as sim.js: no DOM and no Math.random.
import { RULES, HULLS } from './data.js';
import { dist, dot, sub, norm, lineOfSight } from './geo.js';
import { signatureOf, attackValue, deskCounts, deskTier, burstShare, MARK_S, LEAK_S } from './ships.js';
import { fire, side, applyDamage, adjacentCells } from './sim.js';

const S = s => Math.round(s * RULES.tickHz);
const tell = (b, kind, u, e, extra) => b.events.push({ type: 'sig', kind, uid: u.uid, to: e.uid, ...extra });
const beside = (a, c) => a.shell === c.shell && adjacentCells(a.cell, c.cell);
const foes = (b, u, not) => b.units.filter(o => o.alive && o.side !== u.side && !o.fixed && o !== not);
const friends = (b, u) => b.units.filter(o => o.alive && o.side === u.side && !o.fixed && o !== u);
const NEAR = 1.15;

export function setup(b) {
  const ours = b.units.filter(u => (u.side === 0 || b.duel) && !u.fixed);
  b.desks = [0, 1].map(sd => Object.fromEntries(Object.entries(deskCounts(ours.filter(u => u.side === sd))).map(([k, n]) => [k, deskTier(n)])));
  b.desk = b.desks[0];
  b.fleetKills = [0, 0]; b.fleetHits = [0, 0]; b.rush = [false, false]; b.letters = 0;
  for (const u of ours) { u.sig = signatureOf(u); u.sigV = attackValue(u); }
}

// ---------- statuses ----------
export function hold(b, u, e, s) {
  if (e.fixed || e.hull === 'titan') return;
  e.rootedUntil = Math.max(e.rootedUntil || 0, b.tick + S(s + (b.desks[u.side].collections === 2 ? 1 : 0)));
  tell(b, 'hold', u, e);
}
export function mark(b, u, e, more) {
  if (e.fixed) return;
  const fresh = !(e.markedUntil > b.tick);
  e.markBonus = fresh ? more : Math.max(e.markBonus, more);
  e.markedUntil = b.tick + S(MARK_S * (b.desks[u.side].records ? 2 : 1));
  if (fresh) tell(b, 'mark', u, e);
}
export function jam(b, u, e, s) {
  if (e.fixed) return;
  e.cooldown += S(s); e.jammed = true;
  tell(b, 'jam', u, e);
}
function leak(b, u, e, dps) {
  if (e.fixed) return;
  const fresh = !(e.leakUntil > b.tick);
  if (fresh || dps >= e.leakDps) { e.leakDps = dps; e.leakBy = u.uid; }
  e.leakUntil = b.tick + S(LEAK_S);
  if (fresh) tell(b, 'leak', u, e);
}

// ---------- hooks, in the order a shot meets them ----------
// Dodge, before the roll.
export function dodge(b, u, e, evasion) {
  if ((u.side !== 0 && !b.duel) || e.fixed) return evasion;
  if (e.markedUntil > b.tick && b.desks[u.side].records) return 0;
  return Math.max(0, evasion - (e.cracked || 0));
}
// Counsel's third tier: the first shot at each ship of ours goes wide.
export function objection(b, u, e) {
  if (u.side === e.side || e.fixed || b.desks[e.side].counsel !== 2 || e.objected) return false;
  e.objected = true; tell(b, 'object', e, u);
  return true;
}
// Damage, before it lands.
export function before(b, u, e, dmg) {
  const law = b.desks[1 - u.side].counsel, cash = b.desks[u.side].treasury;
  if (u.jammed) { u.jammed = false; if (law) dmg *= law === 2 ? 0.5 : 0.67; }
  if ((u.side === 1 && !b.duel) || u.fixed) return dmg;
  if (cash) dmg *= 1 + Math.min(cash === 2 ? 0.36 : 0.15, b.fleetKills[u.side] * (cash === 2 ? 0.06 : 0.03));
  const g = u.sig, v = u.sigV;
  if (!g || e.fixed) return g && g.kind === 'burst' ? dmg * burstShare(g.v) : dmg;
  const pts = HULLS[e.hull].points;
  switch (g.kind) {
    case 'burst': return dmg * burstShare(g.v);
    case 'heavy': return (u.shots || 0) % 3 === 2 ? dmg * (1 + v) : dmg;
    case 'finish': return e.hp < e.maxHp / 2 ? dmg * (1 + v) : dmg;
    case 'opener': return e.hp >= e.maxHp ? dmg * (1 + v) : dmg;
    case 'far': return dmg * (1 + v * Math.min(1, dist(u.pos, e.pos) / u.st.range));
    case 'close': return beside(u, e) ? dmg * (1 + v) : dmg;
    case 'big': return pts >= 3 ? dmg * (1 + v) : dmg;
    case 'small': return pts <= 2 ? dmg * (1 + v) : dmg;
    case 'crack': return dmg * (1 + (e.cracked || 0));
    default: return dmg;
  }
}
// Every source of damage to a hunter ship passes here, so statuses help the whole fleet.
export function taken(b, u, e, dmg) {
  // Bearer Bond, alone.
  if (e.power === 'bearer' && !friends(b, e).some(o => beside(o, e))) dmg = Math.round(dmg * 0.67);
  if (e.side === 0 && !b.duel) return dmg;
  const held = b.desks[1 - e.side].collections;
  let k = 1;
  if (e.markedUntil > b.tick) k += e.markBonus;
  if (held && e.rootedUntil > b.tick) k += held === 2 ? 0.3 : 0.15;
  return k === 1 ? dmg : Math.round(dmg * k);
}
// The wait before the next shot. A burst fires again almost at once.
export function reload(b, u, wait) {
  if (!u.sig || u.sig.kind !== 'burst') return b.rush[u.side] ? Math.max(1, Math.round(wait / 1.15)) : wait;
  if (u.freeShot) return wait;
  u.burst = (u.burst || 0) + 1;
  if (u.burst < u.sigV) return 2;
  u.burst = 0;
  return Math.max(2, Math.round(2 * wait / (b.rush[u.side] ? 1.15 : 1)) - 2 * (u.sigV - 1));
}
// After a hit by an armada ship.
export function after(b, u, e, dmg) {
  if (u.side !== 0 && !b.duel) return;
  const g = u.sig, v = u.sigV;
  if (!u.fixed && !e.fixed) {
    if (b.desks[u.side].records === 2 && !u.firstMark) { u.firstMark = true; if (e.alive) mark(b, u, e, 0.15); }
    if (g) land(b, u, e, dmg, g.kind, v);
  }
  if (!u.fixed && u.power !== 'tally') ninth(b, u, e);
}
function land(b, u, e, dmg, kind, v) {
  const near = r => foes(b, u, e).map(o => ({ o, d: dist(o.pos, e.pos) })).filter(x => x.d < r).sort((x, y) => x.d - y.d || x.o.uid - y.o.uid);
  switch (kind) {
    case 'hold': if (e.alive) hold(b, u, e, v); break;
    case 'mark': if (e.alive) mark(b, u, e, v); break;
    case 'jam': if (e.alive) jam(b, u, e, v); break;
    case 'leak': if (e.alive) leak(b, u, e, v); break;
    case 'crack': if (e.alive) e.cracked = Math.min(0.5, (e.cracked || 0) + v); break;
    case 'chain': { const n = near(NEAR * 1.3)[0]; if (n) { tell(b, 'chain', e, n.o); side(b, u, n.o, Math.round(dmg * v), 'splash'); } break; }
    case 'splash': { const l = near(NEAR); tell(b, 'burst', u, e); for (const { o } of l) if (o.alive) side(b, u, o, Math.round(dmg * v), 'splash'); break; }
    case 'line': {
      const way = norm(sub(e.pos, u.pos)), d0 = dist(u.pos, e.pos);
      let ran = false;
      for (const o of foes(b, u, e)) {
        const r = sub(o.pos, u.pos), along = dot(r, way);
        if (along < d0 || along > d0 + 1.8 || Math.sqrt(Math.max(0, dot(r, r) - along * along)) > 0.6) continue;
        ran = true; tell(b, 'chain', e, o); side(b, u, o, Math.round(dmg * v), 'splash');
      }
      if (!ran) return;
      break;
    }
    case 'fan': {
      const l = foes(b, u, e).filter(o => b.seen[u.side].has(o.uid) && dist(u.pos, o.pos) <= u.st.range && (b.glass || lineOfSight(u.pos, o.pos))).slice(0, 2);
      for (const o of l) { tell(b, 'chain', u, o); side(b, u, o, Math.round(dmg * v), 'splash'); }
      break;
    }
    case 'drain': if (u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + Math.round(dmg * v)); tell(b, 'mend', e, u); } break;
    case 'mend': {
      const hurt = [u, ...friends(b, u)].filter(o => o.hp < o.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp || x.uid - y.uid)[0];
      if (hurt) { hurt.hp = Math.min(hurt.maxHp, hurt.hp + Math.round(v)); tell(b, 'mend', u, hurt); }
      break;
    }
    case 'guard': {
      const top = Math.round(v) * 5;
      u.guardLeft = Math.min(top, (u.guardLeft || 0) + Math.round(v)); break;
    }
    case 'rally': for (const o of friends(b, u)) if (beside(o, u)) { o.cooldown = Math.max(0, o.cooldown - S(v)); tell(b, 'rally', u, o); } break;
  }
}
// Tally Nine keeps count of the whole fleet's hits.
function ninth(b, u, e) {
  const sd = u.side, t = b.units.find(o => o.alive && o.side === sd && o.power === 'tally');
  if (!t) return;
  b.fleetHits[sd]++;
  if (b.fleetHits[sd] < 9 || !e.alive || e.fixed || !(b.glass || lineOfSight(t.pos, e.pos))) return;
  b.fleetHits[sd] = 0;
  const wait = t.cooldown;
  t.freeShot = true;
  b.events.push({ type: 'power', uid: t.uid, to: e.uid });
  fire(b, t, e);
  t.freeShot = false; t.cooldown = wait;
}

// Shielding built up by 'guard' attacks. Returns what is left of the hit.
export function soak(e, dmg) {
  if (!e.guardLeft) return dmg;
  const s = Math.min(e.guardLeft, dmg);
  e.guardLeft -= s;
  return dmg - s;
}

export function fell(b, e) {
  if (e.fixed) return;
  const by = 1 - e.side, claims = b.desks[e.side].claims;
  if (e.side === 1 || b.duel) {
    b.fleetKills[by]++;
    if (b.desks[by].dispatch === 2 && e.leakUntil > b.tick) {
      const n = b.units.filter(o => o.alive && o.side === e.side && !o.fixed && dist(o.pos, e.pos) < NEAR * 1.3).sort((x, y) => dist(x.pos, e.pos) - dist(y.pos, e.pos) || x.uid - y.uid)[0];
      const src = b.units.find(o => o.uid === e.leakBy);
      if (n && src) leak(b, src, n, e.leakDps);
    }
  }
  if (claims) {
    const n = claims === 2 ? 30 : 15;
    if (claims === 2) b.rush[e.side] = true;
    for (const o of friends(b, e)) { o.hp = Math.min(o.maxHp, o.hp + n); tell(b, 'mend', e, o); }
  }
}

export function tick(b) {
  if (b.tick % RULES.tickHz === 0) for (const e of b.units) {
    if (!e.alive || !(e.leakUntil >= b.tick)) continue;
    const by = b.units.find(o => o.uid === e.leakBy);
    side(b, by, e, Math.round(e.leakDps * (b.desks[by.side].dispatch ? 2 : 1)), 'leak');
  }
  // Board Minute calls a meeting every 10 seconds.
  if (b.tick % S(10) === 0) {
    for (const chair of b.units.filter(o => o.alive && o.power === 'minute')) {
      const called = foes(b, chair).filter(o => b.seen[chair.side].has(o.uid));
      if (called.length) b.events.push({ type: 'power', uid: chair.uid, to: null, targets: called.map(o => o.uid) });
      for (const o of called) jam(b, chair, o, 2);
    }
  }
}

// Flux carried home, once the fight is over.
export function payday(b) {
  const petty = b.units.find(o => o.alive && o.side === 0 && o.power === 'petty');
  if (petty) { b.loot++; b.events.push({ type: 'power', uid: petty.uid, to: null }); }
  if (b.result === 'win' && b.desk.treasury === 2) b.loot++;
}
