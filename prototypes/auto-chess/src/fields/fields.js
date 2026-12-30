// Living battlefields. In some rounds the place itself takes part: vents blow,
// a storm crosses, a wreck counts down. Where a hazard sits and when it strikes
// are fixed as the round opens and shown in full while the fleet is being
// placed, so it is something to plan with and never a surprise.
// battle.js holds what each one does; this file holds the words, the numbers
// and where each hazard goes. Pure, like sim.js.
import { rng, hashStr } from '../sim.js';
import { BOARD, LOW, HIGH, dot, cross, norm, add, scale } from '../geo.js';

export const FIELD_ROUNDS = [2, 4, 6]; // strange sectors have 3, 5 and 7; the last wave stands alone
export const N = {
  geysers: { vents: 7, firstS: 5, everyS: 6, warnS: 2, dmg: 80 },
  storm:   { lapS: 40, reach: 0.66, slow: 3 },
  debris:  { half: 0.26, dodge: 0.3, dmg: 30 },
  station: { blowS: 18, warnS: 5, haste: 1 / 3, dmg: 120 },
};
const pc = x => Math.round(x * 100) + '%';
export const FIELDS = {
  geysers: { name: 'Open vents', tint: '#a9d6e6', short: 'Vents',
    text: 'The ice has split under the fleet. It breathes out on a schedule, and nobody set the schedule.',
    rule: `The marked vents blow ${N.geysers.firstS} seconds in, then every ${N.geysers.everyS}. A ship in low orbit over one loses ${N.geysers.dmg} hull and is thrown up to high orbit.`,
    plan: 'Keep off the marked cells in low orbit. The hunter does not know where they are.' },
  storm: { name: 'Ice storm', tint: '#c4dbe2', short: 'Storm',
    text: 'It has crossed this moon every day since the moon was ice. It has never been seen to arrive.',
    rule: 'The storm crosses the moon along the marked track. While it is over a ship, its guns take three times as long to reload.',
    plan: 'Stand clear of the track and fire into it. Its times are marked along the way.' },
  debris: { name: 'Debris ring', tint: '#d9b27a', short: 'Debris',
    text: 'Somebody else held this moon once. This is what is left of how they held it.',
    rule: `Ships in the marked cells of high orbit dodge ${pc(N.debris.dodge)} more. A ship that flies into them during the fight loses ${N.debris.dmg} hull.`,
    plan: 'Place long guns inside it. Your ships start there unharmed, and the hunter has to fly in.' },
  station: { name: 'Dying station', tint: '#c78ad6', short: 'Station',
    text: 'Its lights are on and its reactor is failing. It has offered every ship in range the use of its targeting. It has not said why.',
    rule: `Ships beside it fire a third faster, on both sides. ${N.station.blowS} seconds in, its reactor goes, and every ship beside it loses ${N.station.dmg} hull.`,
    plan: 'Use the guns while they last. A ship with something to shoot at will not leave by itself, so start only ships here that can take the blast.' },
};
export const FIELD_IDS = Object.keys(FIELDS);

// ---------- where it goes ----------
const roll = (s, tag) => rng(hashStr(s.seed + ':' + s.round + ':field:' + tag));
// A hazard that the fight never reaches is only scenery, so each one is laid
// near the colony, where every wave ends up. Nothing here looks at the wave:
// the hazard must not give away where it comes from.
export function layField(s, id, colony) {
  if (!Object.hasOwn(FIELDS, id)) return null;
  const r = roll(s, id), f = { id, round: s.round }, n = N[id];
  const near = BOARD.map(c => ({ id: c.id, d: dot(c.dir, colony) })).sort((a, b) => b.d - a.d || a.id - b.id);
  const pick = (bag, k) => { const out = []; while (out.length < k && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0].id); return out; };
  // A unit vector at a right angle to the colony, at a random turn round it.
  const u = norm(cross(colony, Math.abs(colony[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(colony, u), a = r() * Math.PI * 2;
  const side = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
  if (id === 'geysers') f.cells = [...pick(near.slice(0, 7), 4), ...pick(near.slice(7, 19), n.vents - 4)].sort((x, y) => x - y);
  if (id === 'station') f.cells = pick(near.slice(1, 7), 1);
  // A track is a circle round the moon: it starts at `from` and heads for `to`.
  // It passes over the colony, or close to it, part-way through the fight.
  if (n.lapS) {
    const at = (0.28 + 0.14 * r()) * Math.PI * 2, over = norm(add(colony, scale(cross(colony, side), (r() - 0.5) * 0.5))), way = norm(add(side, scale(over, -dot(side, over))));
    f.from = norm(add(scale(over, Math.cos(at)), scale(way, -Math.sin(at))));
    f.to = norm(add(scale(over, Math.sin(at)), scale(way, Math.cos(at))));
  }
  if (id === 'debris') { // a tilted ring that passes near the colony
    const axis = norm(add(side, scale(colony, (r() - 0.5) * 0.5)));
    f.axis = axis; f.cells = BOARD.filter(c => Math.abs(dot(c.dir, axis)) < n.half).map(c => c.id);
  }
  return f;
}

// Called as each round opens. s.x.fields = { round: id } sets them by hand (the
// campaign does, and may write one just before its round opens); s.x.f alone rolls them.
export function openField(s, colony) {
  if (!s.x || !(s.x.f || s.x.fields)) return;
  delete s.field;
  const id = s.x.fields ? s.x.fields[s.round] : rolled(s);
  const f = id && layField(s, id, colony);
  if (f) s.field = f;
}
function rolled(s) {
  if (!FIELD_ROUNDS.includes(s.round) || (s.level === 'calm' && s.round === 2)) return null;
  const bag = FIELD_IDS.slice(), r = rng(hashStr(s.seed + ':fields'));
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  return bag[FIELD_ROUNDS.indexOf(s.round) % bag.length];
}

// ---------- what the planner and the page ask ----------
export const spotAt = (f, sec) => { const a = sec / N[f.id].lapS * Math.PI * 2; return add(scale(f.from, Math.cos(a)), scale(f.to, Math.sin(a))); };
export const beside = (cell, c) => cell === c || BOARD[cell].neighbours.includes(c);
// When a moving hazard is over a cell in the first lap: [from, to] in seconds, or null.
export function passes(f, cell) {
  let a = null, b = null;
  for (let t = 0; t <= N[f.id].lapS; t += 0.5) if (dot(BOARD[cell].dir, spotAt(f, t)) > Math.cos(N[f.id].reach)) { a ??= t; b = t; } else if (a != null && t < 30) break;
  return a == null ? null : [a, b];
}
// Is this a good place (1), a bad one (-1) or neither (0) for a ship of ours to start?
export function grade(f, shell, cell, ship) {
  if (!f) return 0;
  if (f.id === 'geysers') return shell === LOW && f.cells.includes(cell) ? -1 : 0;
  if (f.id === 'debris') return shell === HIGH && f.cells.includes(cell) ? 1 : 0;
  if (f.id === 'station') return beside(f.cells[0], cell) ? (ship && ['battleship', 'titan'].includes(ship.hull) ? 1 : 0) : 0;
  if (f.id === 'storm') { const p = passes(f, cell); return p && p[0] < 20 && p[1] > 5 ? -1 : 0; }
  return 0;
}
// One line for a cell, or null when nothing happens there.
export function cellNote(f, shell, cell) {
  if (!f) return null;
  const on = f.cells && f.cells.includes(cell), n = N[f.id];
  if (f.id === 'geysers') return on ? (shell === LOW ? `Vent: ${n.dmg} hull at ${n.firstS} s, then every ${n.everyS} s` : 'Above a vent') : null;
  if (f.id === 'debris') return on && shell === HIGH ? `Debris: dodge +${pc(n.dodge)}` : null;
  if (f.id === 'station') return beside(f.cells[0], cell) ? `Beside the station: fires a third faster, then ${n.dmg} damage at ${n.blowS} s` : null;
  if (f.id === 'storm') { const p = passes(f, cell); return p ? `${FIELDS[f.id].short} overhead ${Math.floor(p[0])} to ${Math.ceil(p[1] + 0.5)} s` : null; }
  return null;
}
