// Up to four hunter ships worth a mark, and why, in fixed places under the
// clock. Tap one, or any hunter ship, to mark it. mark.js holds the rules.
import { closed, mark, advise, threat } from './mark.js';

const SLOTS = 4;
let h = null, el = null, sig = '', slots = [], fight = null; // h: { app, toast, feed, play, buzz }
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function connect(host) {
  h = host;
  el = document.createElement('div'); el.id = 'marks'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Hunter ships worth a mark');
  document.getElementById('fightTop').after(el);
  el.addEventListener('click', e => { const c = e.target.closest('[data-mark]'); if (c) tap(+c.dataset.mark); });
}
export const on = () => { const b = h.app.battle; return !!(b && b.marks && !b.over && h.app.s && h.app.s.phase === 'fight' && h.app.mode === 'play'); };
const aim = b => (b.marks.next !== undefined ? b.marks.next : b.marks.uid);
export const isMarked = uid => { const b = h.app.battle; return !!(b && b.marks && aim(b) === uid); };
// Mark a ship, or take the mark off if it already has it.
export function tap(uid) {
  if (!on()) return false;
  const b = h.app.battle, off = isMarked(uid), r = mark(b, off ? null : uid);
  if (!r.ok || off || h.app.paused) h.toast(r.msg + (r.ok && h.app.paused ? ' It takes effect when you resume.' : '')); // otherwise the feed says it
  h.play(r.ok ? 'scan' : 'deny'); if (r.ok) h.buzz(15);
  frame(); return true;
}
// A ship keeps its place until it is gone and another needs the room.
function seat(b) {
  if (fight !== b) { fight = b; slots = []; }
  const seen = b.units.filter(u => u.side === 1 && !u.fixed && u.alive && (u.firstSeenAt >= 0 || u.listens));
  const want = seen.filter(u => !slots.some(x => x.uid === u.uid) && (isMarked(u.uid) || threat(b, u))).sort((x, y) => isMarked(y.uid) - isMarked(x.uid) || !!y.listens - !!x.listens || x.uid - y.uid);
  for (const u of want) {
    const s = { uid: u.uid, why: threat(b, u) || 'Your mark' };
    if (slots.length < SLOTS) { slots.push(s); continue; }
    let i = slots.findIndex(x => !b.units.find(y => y.uid === x.uid).alive);
    if (i < 0 && isMarked(u.uid)) i = slots.findLastIndex(x => !b.units.find(y => y.uid === x.uid).listens);
    if (i >= 0) slots[i] = s;
  }
}
// Every frame: cheap unless something changed.
export function frame() {
  if (!el) return;
  const b = h.app.battle, open = on() && h.app.intro <= 0;
  if (open) seat(b);
  const list = open ? slots.map(s => ({ ...s, u: b.units.find(x => x.uid === s.uid) })) : [];
  const now = list.map(({ u, why }) => u.uid + why + (closed(b, u.uid) ? '-' : '+') + Math.ceil(20 * u.hp / u.maxHp)).join() + '|' + (open ? aim(b) + '/' + b.marks.reach + '/' + b.marks.hunter : '');
  if (now === sig) return;
  sig = now; document.body.classList.toggle('has-marks', list.length > 0);
  el.innerHTML = list.map(({ u, why }) => {
    const sel = isMarked(u.uid), live = sel && b.marks.uid === u.uid;
    const note = !u.alive ? 'Destroyed' : live ? (b.marks.reach ? b.marks.reach + ' in reach' : 'Being hunted') : closed(b, u.uid) ? 'Out of sight' : why;
    return `<button type="button" data-mark="${u.uid}" class="${sel ? 'on' : ''}${!u.alive ? ' gone' : closed(b, u.uid) ? ' lost' : ''}" aria-pressed="${sel}"><b>${esc(u.name)}</b><small>${note}</small><i style="transform:scaleX(${Math.max(0, u.hp / u.maxHp).toFixed(2)})"></i></button>`;
  }).join('');
}
// The planner marks for itself in watch mode.
export function planner(b) { if (h.app.mode !== 'watch') return; const k = advise(b); if (k != null) mark(b, k); }
export function show(e, b) {
  const name = uid => esc(b.units.find(x => x.uid === uid).name);
  h.feed(e.down ? 'Mark destroyed: ' + name(e.uid) : e.reach || e.hunter == null ? name(e.uid) + ': ' + e.reach + ' of ' + e.of + ' ships in reach' : name(e.hunter) + ' breaks off to hunt ' + name(e.uid), '#eeb366');
}
export const report = e => (e.marks ? `<p style="color:var(--fog)">Marked ${e.marks.n} ship${e.marks.n === 1 ? '' : 's'}, ${e.marks.down === e.marks.n ? (e.marks.n === 1 ? 'and destroyed it' : 'and destroyed them all') : e.marks.down ? 'and destroyed ' + e.marks.down : (e.marks.n === 1 ? 'and it got away' : 'and none was destroyed')}.</p>` : '');
