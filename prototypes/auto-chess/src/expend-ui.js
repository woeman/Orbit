// The Expend button above the orders, and the panel that asks which ship and at what. expend.js holds the rules.
import { EXPEND, PCT, closed, send, marks, able, forecast, advise, lastLine, honour, report as line } from './expend.js';
import { HULLS, lastRound } from './data.js';

let h = null, btn = null, box = null, sig = '', open = false, pick = {}, wasPaused = false; // h: { app, view, toast, banner, feed, play, buzz, setPaused, say, thumb }
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function connect(host) {
  h = host;
  btn = document.createElement('button'); btn.id = 'expendBtn'; btn.type = 'button'; btn.className = 'hud';
  box = document.createElement('div'); box.id = 'expendBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Expend a ship');
  document.getElementById('fightBar').before(btn, box);
  btn.onclick = () => {
    const b = h.app.battle; if (!b || h.app.mode === 'watch') return;
    const why = closed(b); if (why) { h.play('deny'); return h.toast(why); }
    h.closeSheet(); wasPaused = h.app.paused; h.setPaused(true); open = true; h.play('tap');
    // The biggest thing in sight, unless something is listening.
    const t = marks(b).sort((x, y) => (y.listens ? 9 : HULLS[y.hull].points) - (x.listens ? 9 : HULLS[x.hull].points))[0];
    pick = { to: t.uid, uid: null }; draw(); aim();
  };
}
export const isOpen = () => open;
// The ship it is being aimed at, ringed on the moon, and how much of the screen the panel covers.
export const target = () => (open ? pick.to : null);
export const height = () => (open ? box.offsetHeight + 8 : 0);
function aim() { const t = h.app.battle.units.find(u => u.uid === pick.to), on = box.querySelector('.xt .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); if (t) { const r = Math.hypot(...t.pos); h.view.lookAtDir(t.pos.map(v => v / r), 0.1, 0.3); }; }
export function close(resume = true) { if (!open) return; open = false; box.classList.remove('open'); if (resume && !wasPaused && h.app.battle) h.setPaused(false); }
function draw() {
  const b = h.app.battle, t = marks(b).find(u => u.uid === pick.to), ships = able(b).sort((x, y) => x.hp - y.hp), u = ships.find(x => x.uid === pick.uid);
  const says = x => { const f = forecast(b, x, t); return f.kills ? '<b class="cool">Destroys it</b>' : f.half ? 'Takes it to half' : `Leaves it ${f.left}`; };
  const all = marks(b), named = m => { const twins = all.filter(o => o.name === m.name); return esc(m.name) + (twins.length > 1 ? ' ' + (twins.indexOf(m) + 1) : ''); };
  box.innerHTML = `<div class="xh"><div><b>Expend a ship</b><small>It does twice the hull it has left, and half that to ships beside the one it hits. It is gone for good. ${h.app.s.round < lastRound(h.app.s) ? `Every ship still flying after the fight earns a stripe: ${PCT}% more hull and damage. ` : ''}${b.expend.left} of ${EXPEND.perRun} left this run.</small></div><button type="button" data-x="no" aria-label="Close">✕</button></div>
    <div class="xs">At</div><div class="xt">${all.map(m => `<button type="button" data-to="${m.uid}" class="${m.uid === pick.to ? 'on' : ''}"><b>${named(m)}</b><small>${m.listens ? 'Transmitting' : HULLS[m.hull].name} · ${Math.round(m.hp)}</small></button>`).join('')}</div>
    <div class="xs">Send</div><div class="xl">${ships.map(x => `<button type="button" data-ship="${x.uid}" class="${x.uid === pick.uid ? 'on' : ''}"><img src="${h.thumb(x.hull)}" alt=""><span><b>${esc(x.name)}</b><small>${HULLS[x.hull].name} · ${Math.round(x.hp)}/${x.maxHp} hull</small></span><span class="xr"><b>${forecast(b, x, t).dmg}</b><small>${says(x)}</small></span></button>`).join('')}</div>
    <button type="button" class="xgo" data-x="go" ${u ? '' : 'disabled'}>${u ? 'Expend ' + esc(u.name) : 'Choose a ship'}</button>`;
  box.classList.add('open');
  for (const x of box.querySelectorAll('[data-to]')) x.onclick = () => { pick.to = +x.dataset.to; h.play('tap'); redraw(); aim(); };
  for (const x of box.querySelectorAll('[data-ship]')) x.onclick = () => { pick.uid = +x.dataset.ship; h.play('tap'); redraw(); };
  box.querySelector('[data-x=no]').onclick = () => close();
  box.querySelector('[data-x=go]').onclick = () => {
    const r = send(b, pick.uid, pick.to); if (!r.ok) { h.play('deny'); return h.toast(r.msg); }
    h.play('alarm'); h.buzz(60); wasPaused = false; close();
  };
}
// The lists keep their place when something in them is tapped.
function redraw() { const at = q => box.querySelector(q), a = at('.xt').scrollLeft, c = at('.xl').scrollTop; draw(); at('.xt').scrollLeft = a; at('.xl').scrollTop = c; }

export function frame() {
  const b = h.app.battle, on = !!b && !!b.expend && !!h.app.s && h.app.s.phase === 'fight' && !b.over && h.app.mode !== 'watch';
  if (!on && open) close(false);
  if (open && !h.app.paused) close(false); // Resume was pressed behind it
  if (on && open && !marks(b).some(u => u.uid === pick.to)) close();
  const why = on ? closed(b) : '', now = on ? (why || 'y') + b.expend.left : '';
  if (now === sig) return; sig = now;
  document.body.classList.toggle('has-expend', on); if (!on) return;
  btn.classList.toggle('no', !!why); btn.setAttribute('aria-disabled', !!why);
  btn.innerHTML = `<b>Expend a ship</b><small>${b.expend.used ? 'Used this fight' : b.expend.left + ' left this run'}</small>`;
}
export function planner(b) { if (h.app.mode !== 'watch') return; const go = advise(b); if (go) send(b, go.uid, go.to); }
export function show(e, by) {
  const u = by.get(e.uid), t = e.to != null ? by.get(e.to) : null;
  if (e.off) return h.feed(esc(u.name) + ' turns back: nothing left to hit', '#eeb366');
  if (e.done) { h.banner('Struck from the register', u.name, 'loss', 1900); return h.feed(esc(u.name) + ' did ' + e.done.dmg + ' damage', '#eeb366'); }
  if (e.again) return h.feed('That one is gone. ' + esc(u.name) + ' turns on the ' + esc(t.name).replace(/^The /, ''), '#eeb366');
  h.say(u, lastLine(u)); h.feed(esc(u.name) + ' is going in', '#e06a5c'); h.view.interest(t.pos, 2);
}
export const report = e => (e.expended ? `<p style="color:var(--warn)">${esc(line(e))}</p>${honour(e) ? `<p>${esc(honour(e))}</p>` : ''}` : '');
export const register = s => (s.register && s.register.length ? `<div class="sect">Struck from the register</div>${s.register.map(x => `<p class="news"><b>${esc(x.name)}</b>, ${HULLS[x.hull].name}. Round ${x.round}, into ${/^The /.test(x.at) ? '' : 'the '}${esc(x.at)}.</p>`).join('')}` : '');
