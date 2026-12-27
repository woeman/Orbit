// The ship that comes back, on screen: its name over its hull, and a line to
// the ship it is hunting. Reads the fight and never changes it.
import { AGAIN, markOf } from './again.js';
import { INK } from './fx.js';

let tag = null, of = null, said = 0, t = 0;
export function clear() { if (tag) tag.remove(); tag = of = null; said = t = 0; }
// h: { view, host, feed, posOf }
export function frame(dt, b, h) {
  const u = b && b.units.find(x => x.again);
  if (!u) { if (tag) clear(); return; }
  if (of !== u) { clear(); of = u; tag = document.createElement('div'); tag.className = 'ptag again'; tag.textContent = AGAIN.name; h.host.appendChild(tag); }
  const seen = u.alive && !b.over && b.seen[0].has(u.uid), at = h.posOf(u), p = seen ? h.view.projectPos(at) : null, on = !!p && p.visible, mark = markOf(b, u);
  tag.style.opacity = on ? '1' : '0';
  if (on) { const half = tag.offsetWidth / 2 + 8; tag.style.transform = `translate3d(${Math.max(half, Math.min(window.innerWidth - half, p.x)).toFixed(1)}px,${Math.max(96, p.y - 24).toFixed(1)}px,0) translate(-50%,-100%)`; }
  if (!seen || !mark) return;
  if (!said) { said = 1; h.feed(`${AGAIN.name} is hunting ${mark.name}`, '#e06a5c'); }
  if (!dt || (t += dt) < 0.45) return;
  t = 0;
  h.view.blast.beam(h.view.blastVec(at), () => h.view.blastVec(h.posOf(mark)), { col: INK.crimson, life: 0.7, w: 0.014 });
}
