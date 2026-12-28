// The hunter ships in sight, as a row of names under the clock. Tap one, or the
// ship itself, and the whole fleet goes for it. mark.js holds the rules.
import { closed, mark, advise } from './mark.js';

let h = null, el = null, sig = ''; // h: { app, toast, feed, play, buzz }
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function connect(host) {
  h = host;
  el = document.createElement('div'); el.id = 'marks'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Mark a hunter ship');
  document.getElementById('fightTop').after(el);
  el.addEventListener('click', e => { const c = e.target.closest('[data-mark]'); if (c) tap(+c.dataset.mark); });
}
export const on = () => { const b = h.app.battle; return !!(b && b.marks && !b.over && h.app.s && h.app.s.phase === 'fight' && h.app.mode === 'play'); };
const aim = b => (b.marks.next !== undefined ? b.marks.next : b.marks.uid);
export const isMarked = uid => { const b = h.app.battle; return !!(b && b.marks && aim(b) === uid); };
// Mark a ship, or take the mark off if it already has it.
export function tap(uid) {
  if (!on()) return false;
  const b = h.app.battle, r = mark(b, isMarked(uid) ? null : uid);
  if (!r.ok || h.app.paused || isMarked(uid) === false) h.toast(r.msg + (r.ok && h.app.paused ? ' It takes effect when you resume.' : '')); // otherwise the feed says it
  h.play(r.ok ? 'scan' : 'deny'); if (r.ok) h.buzz(15);
  frame(); return true;
}
// Every frame: cheap unless something changed. A name keeps its place once shown.
export function frame() {
  if (!el) return;
  const b = h.app.battle, open = on() && h.app.intro <= 0;
  const list = open ? b.units.filter(u => u.side === 1 && !u.fixed && u.alive && (u.firstSeenAt >= 0 || u.listens)) : [];
  const now = list.map(u => u.uid + (closed(b, u.uid) ? '-' : '+') + Math.ceil(20 * u.hp / u.maxHp)).join() + '|' + (open ? aim(b) : '') + (open ? 1 : 0);
  if (now === sig) return;
  sig = now; document.body.classList.toggle('has-marks', list.length > 0);
  const same = el.dataset.ids === list.map(u => u.uid).join();
  if (!same) {
    const all = open ? b.units.filter(u => u.side === 1 && !u.fixed) : [], n = u => { const k = all.filter(x => x.name === u.name); return k.length > 1 ? ' ' + (k.indexOf(u) + 1) : ''; };
    el.innerHTML = (list.length ? '<span>Mark</span>' : '') + list.map(u => `<button type="button" data-mark="${u.uid}"><b>${esc(u.name + n(u))}</b><i></i></button>`).join('');
    el.dataset.ids = list.map(u => u.uid).join();
  }
  for (const u of list) {
    const c = el.querySelector(`[data-mark="${u.uid}"]`), sel = isMarked(u.uid);
    c.classList.toggle('on', sel); c.classList.toggle('lost', !!closed(b, u.uid)); c.setAttribute('aria-pressed', sel);
    c.lastChild.style.transform = `scaleX(${Math.max(0, u.hp / u.maxHp).toFixed(2)})`;
  }
}
// The planner marks for itself in watch mode.
export function planner(b) { if (h.app.mode !== 'watch') return; const k = advise(b); if (k != null) mark(b, k); }
export function show(e, b) {
  const u = b.units.find(x => x.uid === e.uid);
  h.feed(e.down ? 'Mark destroyed: ' + esc(u.name) : 'All ships: ' + esc(u.name), '#eeb366');
}
export const report = e => (e.marks ? `<p style="color:var(--fog)">Marked ${e.marks.n} ship${e.marks.n === 1 ? '' : 's'}, ${e.marks.down === e.marks.n ? (e.marks.n === 1 ? 'and destroyed it' : 'and destroyed them all') : e.marks.down ? 'and destroyed ' + e.marks.down : (e.marks.n === 1 ? 'and it got away' : 'and none was destroyed')}.</p>` : '');
