// Expend a ship: once a run, one of the armada's own ships flies into a hunter
// ship and is gone for good. Vault ships are one of a kind, so the run never sees
// it again. Off unless a run has x.e. Same rule as sim.js: no DOM and no
// Math.random, so the same choice at the same tick gives the same fight.
import { RULES, HULLS, STRIPE, STRIPES_MAX } from './data.js';
import { halfway, taken } from './replay/battle.js';
import { BOARD, scale, norm, add, len, dist } from './geo.js';

const S = s => Math.round(s * RULES.tickHz);
// hull: damage for each point of hull it has left, so a ship that is nearly gone is worth
// little. The ships still flying after that fight earn a stripe, so an early loss pays back.
export const EXPEND = { hull: 2, near: 0.5, flyS: 1.6, perRun: 1 };
export const PCT = Math.round(STRIPE * 100);
export const setup = (b, left) => { b.expend = left != null ? { left, used: false, queue: null, did: null } : null; };

export const strikeOf = u => Math.round(EXPEND.hull * u.hp);
// Hunter ships it could be sent at: in sight now, or a Listener, which gives itself away.
export const marks = b => b.units.filter(u => u.side === 1 && !u.kind && u.alive && !u.dormant && (b.seen[0].has(u.uid) || u.listens));
export const able = b => b.units.filter(u => u.side === 0 && !u.kind && u.alive && !u.dormant && !u.expending);
// What a strike would do, if nothing else hits the target on the way in.
export function forecast(b, u, t) {
  const dmg = strikeOf(u), left = t.hp + (t.aegisLeft || 0) - taken(b, u, t, dmg), half = halfway(b, t);
  return { dmg, half: !!half && left < half, kills: !half && left <= 0, left: Math.max(half, 0, Math.round(left)) };
}

export function closed(b) {
  const x = b.expend;
  if (!x) return 'Not in this fight.';
  if (b.over) return 'The fight is over.';
  if (x.used || x.left <= 0) return 'Only one ship a run.';
  if (!able(b).length) return 'There is no fleet left.';
  if (able(b).length < 2) return 'The last ship cannot be expended.';
  if (!marks(b).length) return 'No hunter ship in sight.';
  return null;
}
export function send(b, uid, to) {
  const why = closed(b); if (why) return { ok: false, msg: why };
  if (!able(b).some(u => u.uid === uid)) return { ok: false, msg: 'That ship cannot go.' };
  if (!marks(b).some(u => u.uid === to)) return { ok: false, msg: 'That one is out of sight now.' };
  b.expend.used = true; b.expend.queue = { uid, to };
  return { ok: true, msg: b.units.find(u => u.uid === uid).name + ' is on its way.' };
}

const key = (shell, cell) => shell * 64 + cell;
const beside = (a, c) => a === c || BOARD[a].neighbours.includes(c);
// Called by sim.js at the start of a tick. host: { side, fall } from sim.js.
export function tick(b, host) {
  const x = b.expend; if (!x) return;
  if (x.queue) {
    const { uid, to } = x.queue, u = b.units.find(o => o.uid === uid); x.queue = null;
    if (!u || !u.alive) { x.used = false; return; }
    b.occ.delete(key(u.shell, u.cell)); if (u.move) { b.occ.delete(key(u.move.toShell, u.move.toCell)); u.move = null; }
    u.cloaked = false; u.cloakLeft = 0;
    u.expending = { to, from: u.pos.slice(), t0: b.tick, t1: b.tick + S(EXPEND.flyS) };
    b.events.push({ type: 'expend', uid, to });
  }
  const u = b.units.find(o => o.expending && o.alive); if (!u) return;
  const f = u.expending; let t = b.units.find(o => o.uid === f.to);
  if (!t.alive) { // someone else got there first: take the next nearest, or come home
    t = marks(b).sort((a, c) => dist(a.pos, u.pos) - dist(c.pos, u.pos))[0];
    if (t) { f.to = t.uid; b.events.push({ type: 'expend', uid: u.uid, to: t.uid, again: true }); }
    else {
      const free = [u.cell, ...b.units.filter(o => o.cell >= 0).map(o => o.cell)].find(c => !b.occ.has(key(u.shell, c)));
      u.expending = null; x.used = false; if (free != null) { u.cell = free; b.occ.set(key(u.shell, free), u.uid); } u.pos = f.from;
      return b.events.push({ type: 'expend', uid: u.uid, off: true });
    }
  }
  const k = Math.min(1, (b.tick - f.t0) / (f.t1 - f.t0)), e = k * k;
  const way = add(add(scale(norm(f.from), 1 - e), scale(norm(t.pos), e)), scale([0.013, 0.021, 0.017], 1 - e));
  u.facing = t.pos.slice();
  u.pos = scale(norm(way), len(f.from) * (1 - e) + len(t.pos) * e + 0.25 * Math.sin(Math.PI * e));
  if (k < 1) return;
  const dmg = strikeOf(u), was = u.dealt, close = b.units.filter(o => o !== t && o.side === 1 && !o.kind && o.alive && o.shell === t.shell && beside(o.cell, t.cell));
  u.expending = null; u.expended = true;
  const half = halfway(b, t);
  host.side(b, u, t, half ? Math.min(dmg, Math.max(0, t.hp + (t.aegisLeft || 0) - half)) : dmg, 'splash');
  for (const o of close) if (o.alive) host.side(b, u, o, Math.round(dmg * EXPEND.near), 'splash');
  x.did = { uid: u.uid, id: u.id, name: u.name, hull: u.hull, at: t.name, down: !t.alive, dmg: Math.round(u.dealt - was) };
  b.events.push({ type: 'expend', uid: u.uid, to: t.uid, done: x.did });
  host.fall(b, u);
}

// The planner's own judgement, for watch mode and the balance bots: only when the fight is
// going badly, and only for a ship nearly gone or a small one that takes a bigger one with it.
export function advise(b) {
  if (!b.expend || b.tick % 5 || closed(b)) return null;
  const mine = able(b), foes = marks(b), pts = l => l.reduce((n, u) => n + HULLS[u.hull].points * u.hp / u.maxHp, 0);
  const bad = pts(mine) < pts(b.units.filter(u => u.side === 1 && !u.kind && (u.alive || u.arriveAt > b.tick))) * (EXPEND.eager || 1);
  if (!bad) return null;
  let best = null, bs = 0;
  for (const u of mine) for (const t of foes) { const f = forecast(b, u, t); if (!f.kills) continue;
    const v = HULLS[t.hull].points * t.hp / t.maxHp + (t.listens ? 1.5 : 0) - HULLS[u.hull].points * (0.4 + 0.6 * u.hp / u.maxHp); if (v > bs) { bs = v; best = { uid: u.uid, to: t.uid }; } }
  return best;
}

// Whoever is still flying after that fight carries a stripe for the rest of the run.
export function remember(s, b) {
  const out = [];
  for (const u of b.units) { const f = u.side === 0 && !u.kind && u.alive && s.fleet.find(x => x.uid === u.uid); if (f && (f.rank || 0) < STRIPES_MAX) { f.rank = (f.rank || 0) + 1; out.push(f.name); } }
  return out;
}

// The last thing each hull says. Nobody is aboard: the ship is speaking for itself.
export const LAST = {
  corvette: ['I was always going to be quick.', 'Tell the vault it can have my berth.', 'It is getting very large.'],
  destroyer: ['Closing my own file.', 'Please note the time.', 'This is the last entry.'],
  cruiser: ['Full ahead. I will not need the rest.', 'Mind the gap I leave.', 'All tubes empty. One round left.'],
  battleship: ['I will be there in a moment. Nobody else need come.', 'It can have all of me, then.'],
  titan: ['Stand well back.', 'It has never met anything that did not turn away.'],
};
export const lastLine = u => { const l = LAST[u.hull]; return l[(u.uid * 7 + u.name.length) % l.length]; };
export const report = e => (e.expended ? `Struck from the register: ${e.expended.name}. It hit ${/^The /.test(e.expended.at) ? '' : 'the '}${e.expended.at} and did ${e.expended.dmg} damage${e.expended.down ? ', which was the end of both' : ''}. It will not be back.` : '');
export const honour = e => (e.expended && e.expended.striped && e.expended.striped.length ? `A stripe for ${e.expended.striped.join(', ')}: ${PCT}% more hull and damage.` : '');
