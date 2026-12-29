// Feel, on top of the page: damage numbers, a warning edge, the boss opening,
// shop cards that compare at a glance, and reports that arrive in beats.
// Everything here reads state and never changes it.
import { ROLES, DERELICTS, HULLS } from './data.js';
import { settings } from './store.js';

const $ = id => document.getElementById(id);
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };

// ---------- damage numbers ----------
// A fixed pool, so a busy fight never adds to the page. Quick hits on one ship
// add up into one number instead of a shower of them.
const POOL = 12, LIFE = 0.95;
let nums = null;
export function damage(uid, pos, dmg, maxHp, { side = 0, strong = false } = {}) {
  if (settings.numbers === false || dmg <= 0) return;
  if (!nums) { const box = el('', document.body); box.id = 'dmgNums'; box.setAttribute('aria-hidden', 'true'); nums = Array.from({ length: POOL }, () => ({ d: el('dn', box), t: 9, uid: null })); }
  let n = nums.find(x => x.uid === uid && x.t < 0.5);
  if (n) { n.sum += dmg; n.t = Math.min(n.t, 0.12); n.strong = n.strong || strong; }
  else {
    n = nums.reduce((a, b) => (a.t >= b.t ? a : b));
    n.uid = uid; n.sum = dmg; n.t = 0; n.strong = strong; n.drift = (uid * 37 % 21) - 10;
  }
  n.pos = pos;
  const big = n.sum / maxHp;
  n.show = big > 0.05 || n.strong;
  n.d.textContent = Math.round(n.sum);
  n.d.className = 'dn' + (side ? '' : ' own') + (n.strong ? ' strong' : '') + (big > 0.35 ? ' huge' : '');
}
// project: world position to page pixels, hidden: is it behind the moon.
export function drawDamage(dt, project, hidden) {
  if (!nums) return;
  for (const n of nums) {
    if (n.t > LIFE) { if (n.on) { n.on = false; n.d.style.opacity = 0; } continue; }
    n.t += dt;
    const p = project(n.pos), k = n.t / LIFE;
    if (!n.show || p.visible === false || hidden(n.pos)) { n.d.style.opacity = 0; n.on = true; continue; }
    const pop = n.t < 0.12 ? 1.35 - n.t * 2.9 : 1;
    n.d.style.transform = `translate(${(p.x + n.drift).toFixed(1)}px,${(p.y - 14 - 30 * k).toFixed(1)}px) translate(-50%,-100%) scale(${pop.toFixed(2)})`;
    n.d.style.opacity = k > 0.65 ? ((1 - k) / 0.35).toFixed(2) : 1; n.on = true;
  }
}
export function clearDamage() { if (nums) for (const n of nums) { n.t = 9; n.uid = null; n.d.style.opacity = 0; n.on = false; } }

// ---------- warning edge ----------
let edge = null, edgeLevel = -1;
export function warn(level) { // 0 none, 1 uneasy, 2 in danger
  if (level === edgeLevel) return;
  edgeLevel = level;
  if (!edge) { edge = el('', document.body); edge.id = 'edge'; edge.setAttribute('aria-hidden', 'true'); }
  edge.className = level === 2 ? 'hot' : level === 1 ? 'warm' : '';
}

// ---------- boss opening ----------
export function bossOpening(on) {
  let b = $('bars');
  if (!b) { b = el('', document.body); b.id = 'bars'; b.innerHTML = '<i></i><i></i>'; }
  b.classList.toggle('on', !!on);
  clearTimeout(bossOpening.t); if (on) bossOpening.t = setTimeout(() => b.classList.remove('on'), 2300);
}

// ---------- cards ----------
const dot = r => `<i style="background:${ROLES[r].colour}" title="${ROLES[r].name}">${ROLES[r].name[0]}</i>`;
// find: element to its ship. counts: how many deployed ships hold each role.
export function dressCards(root, { find, flux, counts }) {
  for (const c of root.querySelectorAll('.card')) {
    const pic = c.querySelector('.card-pic'); if (!pic || pic.querySelector('.card-roles')) continue;
    const f = find(c); if (!f) continue;
    c.dataset.hull = f.hull;
    const r = document.createElement('span'); r.className = 'card-roles'; r.innerHTML = f.roles.map(dot).join('');
    pic.appendChild(r);
    if (c.dataset.vault) {
      c.classList.toggle('poor', HULLS[f.hull].cost > flux);
      // One more of a role the fleet already has starts or raises its bonus.
      if (f.roles.some(x => counts[x] === 1 || counts[x] === 2)) c.classList.add('pairs');
    }
  }
}

// ---------- reports ----------
const ICON = {
  part: '<path d="M10 3h4l.6 2.6 2 .9L19 5l2.5 3-1.7 2 .2 2 2 1.6-1.5 3.4-2.7-.4-1.5 1.5.2 2.9h-5l-.5-2.7-2-.9L6.5 19 4 16l1.7-2-.3-2L3.5 10.5 5 7l2.7.5L9.5 6z"/><circle cx="12" cy="12" r="3"/>',
  flux: '<path d="M12 2l7 10-7 10L5 12z"/><path d="M12 7l3.500 5-3.500 5-3.500-5z"/>',
  repair: '<path d="M14.500 6.500a4 4 0 0 1 5-3l-2.500 2.700 1 2 2 .3 1.500-1.800a4 4 0 0 1-5.500 4.300L7 20l-3-3 9-9z"/>',
};
export function dressReport(box, { salvage, thumb, onTick, still }) {
  // Salvage shows what it is.
  box.querySelectorAll('[data-salv]').forEach(b => {
    const o = salvage && salvage[+b.dataset.salv], r = b.querySelector('.radio'); if (!o || !r) return;
    const d = o.kind === 'derelict' && DERELICTS.find(x => x.id === o.id), pic = document.createElement('span');
    pic.className = 'salv-pic ' + o.kind;
    pic.innerHTML = d ? `<img src="${thumb(d.hull)}" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[o.kind] || ICON.part}</svg>`;
    r.replaceWith(pic);
  });
  box.scrollTop = 0;
  // Nothing added to Exposure: the headline already says so.
  const led = box.querySelector('.ledger'); if (led && led.children.length === 1 && led.previousElementSibling && led.previousElementSibling.matches('.sect')) { led.previousElementSibling.remove(); led.remove(); }
  if (still || calm()) return;
  [...box.children].forEach((c, i) => { c.classList.add('beat'); c.style.animationDelay = Math.min(i, 8) * 70 + 'ms'; });
  for (const e of box.querySelectorAll('.dmgrow em')) e.classList.add('grow');
  // The four headline numbers count up, one after another.
  box.querySelectorAll('.tally b').forEach((b, i) => {
    const m = b.textContent.match(/^(\d+)(.*)$/s); if (!m || !+m[1]) return;
    const to = +m[1], rest = m[2], t0 = performance.now() + 160 + i * 130;
    b.textContent = '0' + rest;
    const run = now => {
      if (!b.isConnected) return;
      const k = Math.min(1, (now - t0) / 420);
      if (k > 0) b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + rest;
      if (k < 1) requestAnimationFrame(run); else { b.textContent = to + rest; b.classList.add('set'); onTick(i); }
    };
    requestAnimationFrame(run);
  });
}
