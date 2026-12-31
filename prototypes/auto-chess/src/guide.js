// The guided first run. Each tip points at the thing it is about, waits for the
// player to do it, and never blocks anything else on the page.
import { isTaught, teach, unteach } from './store.js';

const $ = id => document.getElementById(id);
const shown = el => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;

// Is it scrolled out of its sheet, or under the sheet's title?
function buried(el) {
  const sheet = el.closest('#sheet'); if (!sheet) return false;
  const r = el.getBoundingClientRect(), s = sheet.getBoundingClientRect(), head = sheet.querySelector('.sh-top');
  return r.top < (head ? head.getBoundingClientRect().bottom : s.top) - 6 || r.top > s.bottom - 20;
}

// A step: id, at (what to point at), text, when (ready to show), done (move on
// by itself), ok (label of a button that moves on by hand).
export class Guide {
  constructor(steps, onMove) { this.steps = steps; this.onMove = onMove || (() => {}); this.on = false; this.cur = null; this.sig = ''; }
  start() { this.on = !isTaught('done') ; this.cur = null; this.sig = ''; this.tick(); }
  stop() { this.on = false; this.hide(); }
  replay() { unteach(); }
  skip() { teach('done'); this.stop(); }
  hide() { $('coach').classList.remove('open'); $('coachRing').style.display = 'none'; this.sig = ''; }
  next() { if (this.cur) { teach(this.cur.id); this.cur = null; } this.tick(); }
  // Called a few times a second. Cheap when nothing changes.
  tick() {
    if (!this.on) return;
    if (this.cur && this.cur.done && this.cur.done()) { teach(this.cur.id); this.cur = null; }
    const c = this.cur && !(this.cur.when && !this.cur.when()) ? this.cur : this.steps.find(s => !isTaught(s.id) && !(s.done && s.done() && (teach(s.id), true)) && (!s.when || s.when()));
    if (!c) { this.cur = null; this.hide(); if (this.steps.every(s => isTaught(s.id))) { teach('done'); this.on = false; } return; }
    this.cur = c;
    this.draw(c);
  }
  draw(c) {
    const el = c.at ? c.at() : null, target = shown(el) ? el : null;
    if (target && buried(target)) return this.hide(); // scrolled out of sight: no ring round something else
    const r = target ? target.getBoundingClientRect() : null, W = window.innerWidth, H = window.innerHeight;
    const sig = c.id + (r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : '-' + ($('hint').textContent ? 1 : 0)) + W + H;
    if (sig === this.sig) return;
    const box = $('coach'), ring = $('coachRing');
    if (!this.sig.startsWith(c.id)) {
      box.innerHTML = `<div class="ct"></div><div class="cb"><button class="skip" id="coachSkip">Skip tips</button>${c.ok ? `<button class="ok" id="coachOk">${c.ok}</button>` : ''}</div>`;
      box.firstChild.innerHTML = c.text;
      $('coachSkip').onclick = () => this.skip();
      if (c.ok) $('coachOk').onclick = () => this.next();
    }
    this.sig = sig;
    box.classList.add('open');
    const bw = box.offsetWidth, bh = box.offsetHeight;
    if (r) {
      // Clip the ring to the screen: a card row can run off the side.
      const x0 = Math.max(3, r.left - 4), x1 = Math.min(W - 3, r.right + 4), y0 = Math.max(3, r.top - 4), y1 = Math.min(H - 3, r.bottom + 4);
      Object.assign(ring.style, { display: 'block', left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
      // On a sheet or the console, sit above the whole of it rather than on its cards.
      const sheet = target.closest('#sheet, #tray') || (target.closest('#fightBar, #orders') && shown($('expendBtn')) ? $('expendBtn') : null) || (target.closest('#fightBar') && shown($('orders')) ? $('orders') : null), top = sheet ? Math.min(y0, sheet.getBoundingClientRect().top) : y0;
      const above = top - bh - 12 > 60 || y0 > H - y1;
      const mid = Math.max(8 + 14, Math.min(W - 22, (x0 + x1) / 2)), left = Math.max(8, Math.min(W - bw - 8, mid - bw / 2));
      box.style.left = left + 'px'; box.style.top = Math.max(8, Math.min(H - bh - 8, above ? Math.max(top - bh - 12, sheet ? 60 : 0) : y1 + 12)) + 'px';
      box.style.setProperty('--tip', mid - left + 'px');
      box.dataset.dir = above ? 'down' : 'up';
    } else {
      ring.style.display = 'none';
      box.style.left = (W - bw) / 2 + 'px'; box.style.top = Math.max(8, Math.round(H * 0.16), shown($('lines')) ? $('lines').getBoundingClientRect().bottom + 8 : 0, $('hint').textContent ? $('hint').getBoundingClientRect().bottom + 8 : 0) + 'px'; box.dataset.dir = 'none';
    }
    this.onMove();
  }
}
