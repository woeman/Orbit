// The mark: one hunter ship the player points the whole fleet at, at any time in
// a fight, for free. Off unless a run has x.m. Same rule as sim.js: no DOM and no
// Math.random, so the same marks at the same ticks give the same fight.

export function setup(b, on) { b.marks = on ? { uid: null, next: undefined, list: [] } : null; }
const foe = (b, uid) => b.units.find(u => u.uid === uid && u.side === 1 && !u.fixed);
// Ships the player may point at: alive, and in sight now.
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
  return { ok: true, msg: 'All ships: ' + foe(b, uid).name + '.' };
}
// Called by sim.js at the start of a tick.
export function tick(b) {
  const m = b.marks;
  if (!m) return;
  if (m.uid != null && !foe(b, m.uid).alive) { b.events.push({ type: 'marked', uid: m.uid, down: true }); m.uid = null; }
  if (m.next === undefined) return;
  if (m.next !== m.uid && (m.next == null || foe(b, m.next).alive)) {
    m.uid = m.next;
    if (m.uid != null) { if (!m.list.includes(m.uid)) m.list.push(m.uid); b.events.push({ type: 'marked', uid: m.uid }); }
  }
  m.next = undefined;
}
export const markOf = (b, u) => (b.marks && b.marks.uid != null && u.side === 0 && !u.fixed ? b.marks.uid : null);

// The planner's own choice, for watch mode and the balance bots.
export function advise(b) {
  if (!b.marks || b.over || b.marks.uid != null) return undefined;
  const can = markable(b).filter(u => u.shell !== 2 || u.listens);
  if (!can.length) return undefined;
  const near = u => Math.min(...b.units.filter(a => a.side === 0 && a.alive && !a.fixed).map(a => Math.hypot(...a.pos.map((x, i) => x - u.pos[i]))));
  // It only points at ships worth breaking off for. Marking the biggest hull every time loses more runs than it wins.
  const key = can.filter(u => u.pattern === 'cantor' || u.siege || u.listens).sort((x, y) => near(x) - near(y) || x.uid - y.uid)[0];
  return key ? key.uid : undefined;
}
