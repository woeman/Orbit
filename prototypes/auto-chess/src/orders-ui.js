// The three order buttons above the fight controls. orders.js holds the rules.
import { ORDERS, ORDER, ORDER_LIST, closed, give, advise, bracing } from './orders.js';

const SHORT = { guns: `Fire now, +${Math.round((ORDER.gunsMul - 1) * 100)}%`, brace: `−${Math.round((1 - ORDER.braceCut) * 100)}% damage, ${ORDER.braceS} s`, dark: `Cloak, ${ORDER.darkS} s` };
const LOOK = { guns: ['shock', 0xeeb366, '#eeb366'], brace: ['shock', 0x74bdb4, '#74bdb4'], dark: ['veil', 0xb08acb, '#b08acb'] };
let h = null, el = null, sig = ''; // h: { app, view, toast, banner, feed, play, buzz }
export function connect(host) {
  h = host;
  el = document.createElement('div'); el.id = 'orders'; el.className = 'hud';
  el.innerHTML = '<span></span>' + ORDER_LIST.map(k => `<button type="button" data-order="${k}" aria-label="${ORDERS[k].name}. ${ORDERS[k].text}"><b>${ORDERS[k].name}</b><small>${SHORT[k]}</small></button>`).join('');
  document.getElementById('fightBar').before(el);
  for (const b of el.querySelectorAll('[data-order]')) b.onclick = () => {
    if (!h.app.battle || h.app.mode === 'watch') return;
    const r = give(h.app.battle, b.dataset.order);
    if (!r.ok) { h.play('deny'); return h.toast(r.msg); }
    h.play('scan'); h.buzz(20); if (h.app.paused) h.toast(r.msg + ' It takes effect when you resume.'); frame();
  };
}
export const height = () => (document.body.classList.contains('has-orders') ? el.offsetHeight : 0);
// Every frame: cheap unless something changed.
export function frame() {
  const b = h.app.battle, o = b && b.orders, on = !!o && h.app.s && h.app.s.phase === 'fight' && !b.over;
  const now = on ? o.energy + o.used.join() + bracing(b) + ORDER_LIST.map(k => (closed(b, k) ? 0 : 1)).join('') : '';
  if (now === sig) return;
  sig = now; document.body.classList.toggle('has-orders', on);
  if (!on) return;
  el.firstChild.innerHTML = `<b>${o.energy}</b>Energy<small>${ORDER.cost} each</small>`;
  for (const x of el.querySelectorAll('[data-order]')) {
    const k = x.dataset.order, spent = o.used.includes(k);
    x.classList.toggle('no', !!closed(b, k)); x.classList.toggle('live', k === 'brace' && bracing(b));
    x.setAttribute('aria-disabled', !!closed(b, k)); x.lastChild.textContent = spent ? (k === 'brace' && bracing(b) ? 'Holding' : 'Given') : SHORT[k];
  }
}
// The planner gives its own orders in watch mode.
export function planner(b) { if (h.app.mode !== 'watch') return; const k = advise(b); if (k) give(b, k); }
// What an order looks like, from the fight's own event.
export function show(e, b) {
  const [style, hex, css] = LOOK[e.id];
  if (e.done != null) return h.feed('Brace kept off ' + e.done + ' damage', css);
  h.feed(ORDERS[e.id].name, css);
  for (const u of b.units) if (u.side === 0 && u.alive && !u.fixed) h.view.powerEffect(style, u.pos, { color: hex, hull: u.hull });
}
export const note = `What you do not spend is still there in the fight: each fleet order costs ${ORDER.cost}.`;
// What each order came to, for the debrief.
const DID = { guns: n => (n ? `did ${n} damage` : 'found nothing to hit'), brace: n => (n ? `kept off ${n} damage` : 'nothing hit while it held'), dark: n => (n ? `hid ${n} ship${n === 1 ? '' : 's'} the hunter could see` : 'the hunter had no ship in sight to lose') };
export const report = e => (e.orders ? `<p style="color:var(--fog)">Orders: ${e.orders.map(o => `<b>${ORDERS[o.id].name}</b> ${DID[o.id](o.n)}`).join('; ')}.</p>` : '');
