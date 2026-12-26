// Pledges on the page. pledge.js holds the rules.
import * as P from './pledge.js';
import { MARK } from './data.js';
import { deployed } from './game.js';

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
const button = (s, f, named) => {
  if (s.pledge && s.pledge.uid === f.uid) return `<button data-unpledge="1"><b>Withdraw the pledge${named ? ' on ' + esc(f.name) : ''} <span class="c">+${s.pledge.stake} Flux</span></b><small>${esc(P.terms(s, f))}</small></button>`;
  const why = P.closed(s, f);
  return `<button data-back="${f.uid}" ${why ? 'disabled' : ''}><b>${named ? esc(f.name) : 'Pledge on this ship'} <span class="c">${P.stakeOf(f)} Flux</span></b><small>${esc(why || P.terms(s, f))}</small></button>`;
};
// On a placed ship's own sheet.
export const row = (s, f) => (open(s) && f.placed ? `<div class="sect">Pledge · ${P.DEEDS[P.deedOf(s)].name}</div><div class="row">${button(s, f)}</div><div class="hl">If it does, the stake comes back and it gets ${P.PRIZE}. If not, the Flux is gone.</div>` : '');
export function sheet(s) {
  return `<div class="eyebrow">Pledge · this round</div><h2>${P.DEEDS[P.deedOf(s)].name}</h2>
    <div class="roleline" style="font-size:14px">Stake Flux on one ship doing one deed in the next fight. If it does and the wave is stopped, the stake comes back and the ship gets ${P.PRIZE}. If not, the Flux is gone. A new deed each round, and you never have to pledge.</div>
    <div class="row" style="margin-top:8px">${deployed(s).map(f => button(s, f, true)).join('') || '<div class="hl">Place a ship first.</div>'}</div>`;
}
// During the fight: a line under the instruments, and one message when it is done.
let el = null, was = '', told = false;
export function frame(app, feed, play) {
  const s = app.s, b = app.battle, on = !!(s && b && s.pledge && s.phase === 'fight');
  if (!on) { if (was) { was = ''; told = false; el.style.display = 'none'; } return; }
  if (!el) { el = document.createElement('div'); el.id = 'pledge'; (document.getElementById('fieldBar') || document.getElementById('fightTop')).after(el); }
  const at = P.standing(s, b), t = `<b>◆ ${esc(at.u.name)}</b> ${P.DEEDS[s.pledge.deed].name}: ${esc(at.so)}`;
  if (t !== was) { was = t; el.innerHTML = t; el.style.display = 'block'; el.classList.toggle('met', at.met); }
  // Steady is only settled at the end; the others are done the moment they happen.
  if (at.met && !told && s.pledge.deed !== 'steady') { told = true; feed(esc(at.u.name) + ' has done what was pledged', '#eeb366'); play('buy'); }
}
export const report = e => { const p = e.pledge; if (!p) return '';
  const n = `<b>${esc(p.name)}</b>`, d = P.DEEDS[p.deed].name;
  return p.kept ? `<p style="color:var(--amber)">Pledge kept: ${n}, ${d}. The ${p.stake} Flux comes back, and it gets ${P.PRIZE}.</p>`
    : `<p style="color:var(--fog)">Pledge lost: ${n}, ${d} (${p.through ? 'done, but the wave got through' : esc(p.so)}). The ${p.stake} Flux is gone.</p>`; };
export const HELP = `<li><b>Pledges.</b> Before a launch you can stake Flux on one placed ship doing one deed. If it does and the wave is stopped, the stake comes back and the ship gets ${P.PRIZE}, up to twice. If not, the stake is gone. There is a new deed each round, and none in the last.</li>`;
