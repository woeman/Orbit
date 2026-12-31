// Small changes to a run's rules, shared by the daily challenge's twists and by
// the charters. Each one is a few numbers, so its description is written from
// the same numbers the rules use and the two can never disagree.
//   flux, exposure, colony   added once, at the start
//   income, winFlux, energy, cap   added every round
//   early   vault levels open this many rounds sooner
//   wave    multiplies the size of the wave
//   known   the hunter starts out knowing where the colony is
//   gift    'derelict' or 'cruiser': a ship already in the fleet
//   build   defences already standing
import { DEFENCES } from '../data.js';

const sign = n => (n > 0 ? '+' : '−') + Math.abs(n);
export function modText(m) {
  const t = [];
  if (m.gift) t.push(m.gift === 'derelict' ? 'Start with a salvaged derelict' : 'Start with a Cruiser');
  if (m.build) t.push('Start with a ' + m.build.map(d => DEFENCES[d].name.toLowerCase()).join(' and a '));
  if (m.flux) t.push(sign(m.flux) + ' Flux at the start');
  if (m.income) t.push(sign(m.income) + ' Flux every round after the first');
  if (m.winFlux) t.push(sign(m.winFlux) + ' Flux for each wave stopped');
  if (m.energy) t.push(sign(m.energy) + ' Energy every round');
  if (m.cap) t.push(sign(m.cap) + ' to the fleet cap');
  if (m.early) t.push('Bigger ships arrive ' + (m.early === 1 ? 'a round' : m.early + ' rounds') + ' sooner');
  if (m.colony) t.push(sign(m.colony) + ' colony hull at the start');
  if (m.exposure) t.push(sign(m.exposure) + ' Exposure at the start');
  if (m.wave) t.push('Waves ' + Math.round(Math.abs(m.wave - 1) * 100) + '% ' + (m.wave > 1 ? 'bigger' : 'smaller'));
  if (m.known) t.push('The hunter already knows where the colony is');
  return t;
}
const NUM = ['flux', 'exposure', 'colony', 'income', 'winFlux', 'energy', 'cap', 'early'];
export function addMods(...list) {
  const out = {};
  for (const m of list) {
    if (!m) continue;
    for (const k of NUM) if (m[k]) out[k] = (out[k] || 0) + m[k];
    if (m.wave) out.wave = (out.wave || 1) * m.wave;
    if (m.known) out.known = true;
    if (m.gift) out.gift = m.gift;
    if (m.build) out.build = [...(out.build || []), ...m.build];
  }
  return out;
}
