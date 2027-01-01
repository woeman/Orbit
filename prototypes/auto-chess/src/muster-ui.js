// The screen for a run that is already under way. The rules are in muster.js.
import { musterChoice, FLEETS } from './muster.js';
import { HULLS, ROLES, DEFENCES, REFITS } from './data.js';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const tally = s => { const won = s.history.filter(h => h.result === 'win').length; return won === s.history.length ? 'Both waves stopped' : won ? 'One wave got through' : 'Both waves got through'; };
const shipRow = f => `<span class="ms-ship"><b>${esc(f.name)}</b> ${HULLS[f.hull].name}, ${f.roles.map(r => ROLES[r].name).join(' + ')}${f.refits.length ? ', ' + f.refits.map(r => REFITS[r].name.toLowerCase()).join(', ') : ''}${f.damaged ? ', damaged' : ''}${f.placed ? '' : ', in reserve'}</span>`;
// One thing the hunter learned from this fleet that it did not learn from the others.
export function learned(list) {
  const said = new Set();
  return list.map(({ s }) => { const l = s.wave.lines.find(x => /Shade|Lance|Picket|Harrier|big hulls|small hulls|behind the moon|high orbit/.test(x) && !said.has(x)); if (l) said.add(l); return l || ''; });
}
function card({ id, s }, thumb, note) {
  const have = [tally(s), s.flux + ' Flux', 'Colony ' + s.colony.hp, 'Exposure ' + s.exposure, ...s.defences.map(d => DEFENCES[d.type].name), ...s.parts.map(p => 'Spare ' + REFITS[p].name.toLowerCase())];
  return `<button class="choice muster" data-muster="${id}"><span class="opt-txt"><b>${esc(FLEETS[id].name)}</b><span class="ms-ship">${esc(FLEETS[id].good)}</span><small>${esc(FLEETS[id].bad)}</small>
    <span class="ms-pics">${s.fleet.map(f => `<img src="${thumb(f.hull)}" alt="">`).join('')}</span>${s.fleet.map(shipRow).join('')}
    <span class="opt-pwr">${have.map(esc).join(' · ')}</span>${note ? `<span class="ms-said">Hunter: ${esc(note)}</span>` : ''}</span></button>`;
}
// host: { showModal, closeModal, thumb }. then(s) gets the run to play: a fleet's, or null to play from the first wave.
export function choose(run, host, then) {
  const list = musterChoice(run);
  if (!list.length) return then(null);
  const notes = learned(list);
  host.showModal(`<div class="eyebrow">Already under way</div><h1>Who held the ice?</h1>
    <p>Two waves have come and gone. Take over one of these fleets at round 3. Each has really fought them, and the hunter remembers what it saw.</p>
    <div class="opts">${list.map((x, i) => card(x, host.thumb, notes[i])).join('')}
      <button data-muster="none"><span class="opt-txt"><b>Start from the first wave</b><small>An empty berth and a full vault, as usual</small></span></button></div>`);
  for (const b of document.querySelectorAll('[data-muster]')) b.onclick = () => { host.closeModal(); const x = list.find(y => y.id === b.dataset.muster); then(x ? x.s : null); };
}
