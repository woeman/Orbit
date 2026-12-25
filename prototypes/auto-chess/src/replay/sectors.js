// Strange sectors. Before rounds 3, 5 and 7 Enceladus can cross one of two
// strange stretches of sky, or stay in ordinary space. A sector changes one
// rule for both sides for one fight, and pays out if the wave is stopped.
// battle.js holds what each one does.
import { rng, hashStr } from '../sim.js';
import { REFITS, REFIT_ORDER, HUNTER_PATTERNS } from '../data.js';
import { BOARD, BEARINGS, APPROACH, dot } from '../geo.js';

export const SECTOR_ROUNDS = [3, 5, 7];
export const SECTORS = {
  rain:   { name: 'Ring rain', tint: '#d9b27a', flux: 2,
    text: 'The moon passes under a fall of ice that has been coming down since before there were rings.',
    rule: 'Every 4 seconds, every ship in high orbit loses 14 hull. The ice never finishes a ship off.' },
  dim:    { name: 'The Dim', tint: '#5b4a86', part: true,
    text: 'The Sun is the right size and in the right place. It is not lighting anything.',
    rule: 'Every ship sees half as far.' },
  plumes: { name: 'Plume season', tint: '#a9d6e6', flux: 3,
    text: 'All the southern vents open at once. The spray hangs over the moon and does not fall.',
    rule: 'Every ship starts the fight cloaked for 5 seconds.' },
  slow:   { name: 'The long second', tint: '#8f9c7a', flux: 3,
    text: 'Clocks on the near side and the far side disagree. Both have been checked.',
    rule: 'Every ship moves at half speed. Guns fire as normal.' },
  loud:   { name: 'Loud sky', tint: '#e07a5c', flux: 3,
    text: 'Every channel carries the same steady tone. It gets louder when nobody is listening.',
    rule: 'Nothing can cloak.' },
  echo:   { name: 'Second chances', tint: '#b08acb', part: true,
    text: 'The buoys here report each contact twice, a moment apart. The second report is always the one that is right.',
    rule: 'The first ship each side loses is still there a moment later, with 40% of its hull.' },
  glass:  { name: 'Glass moon', tint: '#74bdb4', flux: 3,
    text: 'For six hours the moon is there to touch and not there to look at.',
    rule: 'Every ship sees and shoots straight through the moon.' },
  red:    { name: 'Red hour', tint: '#c23b32', flux: 2,
    text: 'Saturn has turned the wrong colour. The ships have stopped mentioning it.',
    rule: 'Every hit on a ship does 35% more damage.' },
};
const roll = (s, tag) => rng(hashStr(s.seed + ':' + s.round + ':sector:' + tag));

// A sector is never empty: one more hunter ship joins the wave.
export const STRAYS = { 3: 'seeker', 5: 'needle', 7: 'spear' };

// Called as each round opens. s.sector is { round, options, pick }, where pick
// is null until the player answers and 'none' for ordinary space.
export function offerSectors(s) {
  if (!s.x || !s.x.s) return;
  s.sector = null;
  if (!SECTOR_ROUNDS.includes(s.round)) return;
  const met = s.metSectors || (s.metSectors = []);
  const bag = Object.keys(SECTORS).filter(k => !met.includes(k)), r = roll(s, 'offer'), options = [];
  while (options.length < 2) options.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  met.push(...options);
  s.sector = { round: s.round, options, pick: null };
}
export function chooseSector(s, id) {
  if (s.phase !== 'prep' || !s.sector || s.sector.pick || (id !== 'none' && !s.sector.options.includes(id))) return { ok: false, msg: 'Not now.' };
  s.sector.pick = id;
  if (id !== 'none') addStray(s, STRAYS[s.round]);
  return { ok: true, msg: id === 'none' ? 'Holding in ordinary space.' : 'Crossing: ' + SECTORS[id].name + '.' };
}
function addStray(s, k) {
  const p = HUNTER_PATTERNS[k], w = s.wave, dir = BEARINGS[w.approach].dir, used = new Set(w.ships.map(x => x.cell));
  const cell = BOARD.filter(c => !used.has(c.id)).sort((a, b) => dot(b.dir, dir) - dot(a.dir, dir) || a.id - b.id)[0].id;
  w.ships.push({ pattern: k, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: [], ...(p.hatch ? { hatch: p.hatch } : {}), cell, shell: APPROACH, group: 'main' });
}
export const sectorOf = s => (s.sector && SECTORS[s.sector.pick] ? s.sector.pick : null);
export const partFor = s => REFIT_ORDER[Math.floor(roll(s, 'part')() * REFIT_ORDER.length)];
export const prizeText = (s, id) => (SECTORS[id].flux ? '+' + SECTORS[id].flux + ' Flux' : 'Spare ' + REFITS[partFor(s)].name.toLowerCase());
// Pays for a wave stopped in a strange sector. Returns what the report shows.
export function settleSector(s, won) {
  const id = sectorOf(s);
  if (!id) return null;
  const prize = prizeText(s, id);
  if (won) { if (SECTORS[id].flux) s.flux += SECTORS[id].flux; else s.parts.push(partFor(s)); }
  return { id, prize: won ? prize : null };
}
