// Expend a ship: once a fight, one of the armada's own ships flies into a hunter
// ship and is gone for good. Vault ships are one of a kind, so the run never sees
// it again. Off unless a run has x.e. Same rule as sim.js: no DOM and no
// Math.random, so the same choice at the same tick gives the same fight.
import { RULES, HULLS } from './data.js';
import { BOARD, scale, norm, add, len, dist } from './geo.js';

const S = s => Math.round(s * RULES.tickHz);
// drive: what any reactor is worth. hull: damage for each point of hull it has left.
export const EXPEND = { drive: 60, hull: 1.2, near: 0.5, flyS: 1.6, perRun: 3 };
export const setup = (b, left) => { b.expend = left != null ? { left, used: false, queue: null, did: null } : null; };

export const strikeOf = u => Math.round(EXPEND.drive + EXPEND.hull * u.hp);
// Hunter ships it could be sent at: in sight now, or a Listener, which gives itself away.
export const marks = b => b.units.filter(u => u.side === 1 && !u.kind && u.alive && !u.dormant && (b.seen[0].has(u.uid) || u.listens));
export const able = b => b.units.filter(u => u.side === 0 && !u.kind && u.alive && !u.dormant && !u.expending);
// What a strike would do, by the numbers on screen. Boss rules and shields can still change it.
export function forecast(u, t) { const dmg = strikeOf(u), left = t.hp + (t.aegisLeft || 0) - dmg; return { dmg, kills: left <= 0, left: Math.max(0, Math.round(left)) }; }

export function closed(b) {
  const x = b.expend;
  if (!x) return 'Not in this fight.';
  if (b.over) return 'The fight is over.';
  if (x.used) return 'One ship a fight.';
  if (x.left <= 0) return `That is all ${EXPEND.perRun} for this run.`;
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
    if (t) f.to = t.uid;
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
  host.side(b, u, t, dmg, 'splash');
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
  for (const u of mine) for (const t of foes) { const f = forecast(u, t); if (!f.kills) continue;
    const v = HULLS[t.hull].points * t.hp / t.maxHp + (t.listens ? 1.5 : 0) - HULLS[u.hull].points * (0.4 + 0.6 * u.hp / u.maxHp); if (v > bs) { bs = v; best = { uid: u.uid, to: t.uid }; } }
  return best;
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
