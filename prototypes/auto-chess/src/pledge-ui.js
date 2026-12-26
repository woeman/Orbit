// Pledges on the page. pledge.js holds the rules.
import * as P from './pledge.js';
import { MARK } from './data.js';
import { deployed, approachDirOf } from './game.js';

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const open = s => P.pledgesOn(s) && s.phase === 'prep' && !s.wave.boss;
export const marks = f => (f.marks ? `<span class="marks" title="${f.marks} pledge${f.marks === 1 ? '' : 's'} kept">${'◆'.repeat(f.marks)}</span>` : '');
export const marksLine = f => (f.marks ? `<div class="roleline"><b style="color:var(--amber)">${f.marks === 1 ? 'A pledge kept.' : 'Two pledges kept.'}</b> +${Math.round(MARK * f.marks * 100)}% hull and damage for the rest of the run.</div>` : '');
export const pledged = (s, f) => !!s.pledge && s.pledge.uid === f.uid;
// The chip in the strip above the tabs.
export function strip(s) {
  if (!open(s) || !s.fleet.length) return '';
  const f = s.pledge && s.fleet.find(x => x.uid === s.pledge.uid);
  return `<div class="doc ${f ? 't2' : ''}" data-pledge="1"><i style="background:var(--amber)"></i>${f ? 'Pledged · ' + esc(f.name) : 'Pledge'}</div>`;
}
const text = (s, f, deed) => esc(P.terms(deed, f) + ' ' + P.placedFor(s, f, deed, approachDirOf(s))).trim();
const button = (s, f, deed, title) => {
  const p = s.pledge, mine = p && p.uid === f.uid, other = p && !mine && s.fleet.find(x => x.uid === p.uid);
  if (mine && p.deed === deed) return `<button class="on" data-unpledge="1"><b>◆ ${esc(title)} <span class="c">Take back ${p.stake} Flux</span></b><small>${text(s, f, deed)}</small></button>`;
  const why = P.closed(s, f, deed);
  return `<button data-back="${f.uid}" data-deed="${deed}" ${why ? 'disabled' : ''}><b>${esc(title)} <span class="c">${P.stakeOf(s, f)} Flux</span></b><small>${why ? esc(why) : text(s, f, deed)}${!why && other ? ' Replaces the pledge on ' + esc(other.name) + '.' : ''}</small></button>`;
};
// On a placed ship's own sheet.
export const row = (s, f) => (!P.pledgesOn(s) || !f.placed || s.phase !== 'prep' ? '' : s.wave.boss ? '<div class="hl">No pledges on the last wave.</div>'
  : `<div class="sect">Pledge Flux on this ship</div><div class="row">${P.deedsOf(s).map(d => button(s, f, d, P.DEEDS[d].name)).join('')}</div><div class="hl">If it does, the stake comes back and it gets ${P.PRIZE}. If not, the Flux is gone.</div>`);
export function sheet(s) {
  return `<div class="eyebrow">This round</div><h2>Pledge</h2>
    <div class="hl">Stake Flux on one ship doing one deed in the next fight. If it does and the wave is stopped, the stake comes back and the ship gets ${P.PRIZE}. If not, the Flux is gone. You never have to pledge.</div>
    ${deployed(s).length ? P.deedsOf(s).map(d => `<div class="sect">${P.DEEDS[d].name}</div><div class="row">${deployed(s).map(f => button(s, f, d, f.name)).join('')}</div>`).join('') : '<div class="hl">Place a ship first.</div>'}`;
}
// During the fight: a line under the instruments, and one message when it is done.
let el = null, was = '', told = false;
export function frame(app, feed, play) {
  const s = app.s, b = app.battle, on = !!(s && b && s.pledge && s.phase === 'fight');
  if (!on) { if (was) { was = ''; told = false; el.style.display = 'none'; } return; }
  if (!el) { el = document.createElement('div'); el.id = 'pledge'; (document.getElementById('fieldBar') || document.getElementById('fightTop')).after(el); }
  const at = P.standing(s, b), t = `<b>◆ ${esc(at.u.name)}</b> ${P.DEEDS[s.pledge.deed].name}: ${esc(at.so)}`;
  if (t !== was) { was = t; el.innerHTML = t; el.style.display = 'block'; el.classList.toggle('met', at.met); }
  // Steady and Vanguard are only settled at the end; the others are done the moment they happen.
  if (at.met && !told && !['steady', 'van'].includes(s.pledge.deed)) { told = true; feed(esc(at.u.name) + ' has done what was pledged', '#eeb366'); play('buy'); }
}
export const report = e => { const p = e.pledge; if (!p) return '';
  const n = `<b>${esc(p.name)}</b>`, d = P.DEEDS[p.deed].name;
  return p.kept ? `<p style="color:var(--amber)">Pledge kept: ${n}, ${d}. The ${p.stake} Flux comes back, and it gets ${P.PRIZE}.</p>`
    : `<p style="color:var(--fog)">Pledge lost: ${n}, ${d} (${p.through ? 'done, but the wave got through' : esc(p.so)}). The ${p.stake} Flux is gone.</p>`; };
export const HELP = `<li><b>Pledges.</b> Before a launch you can stake Flux on one placed ship doing one of two deeds. If it does and the wave is stopped, the stake comes back and the ship gets ${P.PRIZE}, up to twice. If not, the stake is gone. The deeds change each round, stakes grow as the run goes on, and there are none in the last round.</li>`;
