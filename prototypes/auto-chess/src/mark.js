// The mark: one hunter ship the player points the fleet at, at any time in a
// fight, for free. Every ship that can reach it fires on it. If none can, the
// one best placed breaks off to hunt it and the rest hold where they are.
// Off unless a run has x.m. Same rule as sim.js: no DOM and no Math.random, so
// the same marks at the same ticks give the same fight.

export function setup(b, on) { b.marks = on ? { uid: null, next: undefined, list: [], hunter: null, reach: 0 } : null; }
const foe = (b, uid) => b.units.find(u => u.uid === uid && u.side === 1 && !u.fixed);
const crew = b => b.units.filter(u => u.side === 0 && u.alive && !u.fixed);
const gap = (a, u) => Math.hypot(a.pos[0] - u.pos[0], a.pos[1] - u.pos[1], a.pos[2] - u.pos[2]);
// Ships the player may point at: alive, and in sight now. A Listener always gives itself away.
export const markable = b => (b.marks ? b.units.filter(u => u.side === 1 && u.alive && !u.fixed && (b.seen[0].has(u.uid) || u.listens)) : []);
export function closed(b, uid) {
  const u = b.marks && foe(b, uid);
  if (!u) return 'Only a hunter ship can be marked.';
  if (b.over) return 'The fight is over.';
  if (!u.alive) return u.name + ' is gone.';
  if (!b.seen[0].has(uid) && !u.listens) return u.name + ' is out of sight.';
  return null;
}
// Mark a ship, or pass null to let every ship choose for itself. Takes effect on the next tick.
export function mark(b, uid) {
  if (!b.marks) return { ok: false, msg: 'No marks in this fight.' };
  if (uid == null) { b.marks.next = null; return { ok: true, msg: 'Every ship picks its own target.' }; }
  const why = closed(b, uid);
  if (why) return { ok: false, msg: why };
  b.marks.next = uid;
  return { ok: true, msg: foe(b, uid).name + ' marked.' };
}
// Called by sim.js once a tick, after every ship has moved and looked. canHit(u, e): could u fire on e from here?
export function tick(b, canHit) {
  const m = b.marks;
  if (!m) return;
  if (m.uid != null && !foe(b, m.uid).alive) { b.events.push({ type: 'marked', uid: m.uid, down: true }); m.uid = m.hunter = null; }
  let fresh = false;
  if (m.next !== undefined) {
    if (m.next !== m.uid && (m.next == null || foe(b, m.next).alive)) {
      m.uid = m.next; m.hunter = null; fresh = m.uid != null;
      if (fresh && !m.list.includes(m.uid)) m.list.push(m.uid);
    }
    m.next = undefined;
  }
  if (m.uid == null) return;
  const e = foe(b, m.uid), mine = crew(b);
  m.reach = mine.filter(u => canHit(u, e)).length;
  if (m.hunter != null && !mine.some(u => u.uid === m.hunter)) m.hunter = null;
  // Whoever would get there first, counting how fast it moves.
  const was = m.hunter;
  if (!m.reach && m.hunter == null && mine.length) m.hunter = mine.slice().sort((x, y) => gap(x, e) * x.st.moveS - gap(y, e) * y.st.moveS || x.uid - y.uid)[0].uid;
  if (fresh || m.hunter !== was) b.events.push({ type: 'marked', uid: m.uid, reach: m.reach, of: mine.length, hunter: m.hunter });
}
export const markOf = (b, u) => (b.marks && b.marks.uid != null && u.side === 0 && !u.fixed ? b.marks.uid : null);
export const hunting = (b, u) => !!b.marks && b.marks.uid != null && b.marks.hunter === u.uid;

// Why a ship is worth a mark, in a word or two, or null when it is only one more gun.
export function threat(b, u) {
  if (u.listens) return 'Adds Exposure';
  if (u.siege) return 'Colony raider';
  if (u.pattern === 'cantor') return 'Speeds others';
  if (u.hull === 'titan') return 'Leads the wave';
  const t = u.target != null && b.tick - u.lastCombat < 30 ? b.units.find(x => x.uid === u.target) : null;
  return t && t.kind === 'colony' ? 'Hits colony' : null;
}
// The planner's own choice, for watch mode and the balance bots.
export function advise(b) {
  if (!b.marks || b.over || b.marks.uid != null) return undefined;
  const can = markable(b).filter(u => (u.shell !== 2 || u.listens) && (u.listens || u.siege || u.pattern === 'cantor')), mine = crew(b);
  if (!can.length || !mine.length) return undefined;
  const near = u => Math.min(...mine.map(a => gap(a, u)));
  return can.sort((x, y) => near(x) - near(y) || x.uid - y.uid)[0].uid;
}
