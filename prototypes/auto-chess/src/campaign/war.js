// The war as a whole: which moons are held, lost or given up, which ships came
// through, and what every moon left behind. Pure logic; ui.js saves and shows it.
import { MOONS, STEPS } from './moons.js';
import { addMods } from '../replay/mods.js';
import { outcome } from './run.js';

export const WAR_VERSION = 1, CARRY = 3;
export const newWar = (seed, level) => ({ v: WAR_VERSION, seed: seed >>> 0, level, step: 1, now: 'iapetus', moons: {}, exposure: 0, fleet: [], guard: {}, gone: [], marks: [], flags: {}, costs: [], tries: 0, over: null });

export const stateOf = (w, id) => (MOONS[id].lost ? 'lost' : (w && w.moons[id] && w.moons[id].state) || (w && w.now === id ? 'now' : 'ahead'));
// A moon's run seed: the same war always deals the same moons.
export const seedFor = (w, id) => (w.seed * 31 + Object.keys(MOONS).indexOf(id) * 7919 + (w.tries || 0) * 104729) >>> 0;
// What a run needs to know about the war it belongs to.
export function runExtras(w, id) {
  return { moon: id, war: { mods: w.marks.map(m => m.mods), fleet: w.fleet, exposure: w.exposure, flags: { ...w.flags },
    out: [...w.gone.map(g => g.id), ...Object.values(w.guard).flat().map(g => g.id)] } };
}
export const warMods = w => addMods(...w.marks.map(m => m.mods));

// Ships that could sail on, best first: by stripes, then damage done here.
export function survivors(s) {
  const dealt = new Map();
  for (const h of s.history) for (const f of h.fleet || []) dealt.set(f.uid, (dealt.get(f.uid) || 0) + f.dealt);
  return s.fleet.map(f => ({ ...f, dealt: dealt.get(f.uid) || 0 })).sort((a, b) => (b.rank || 0) - (a.rank || 0) || b.dealt - a.dealt || a.uid - b.uid);
}
const packed = f => ({ id: f.id, power: f.power, name: f.name, hull: f.hull, roles: f.roles, refits: f.refits, rank: f.rank || 0, derelict: !!f.derelict, note: f.note });

// Closes a moon and writes down what it leaves. uids: the ships that sail on.
export function finishMoon(w, s, uids) {
  const id = s.moon, M = MOONS[id], how = outcome(s), out = JSON.parse(JSON.stringify(w));
  const go = s.fleet.filter(f => uids.includes(f.uid)).slice(0, CARRY), stay = s.fleet.filter(f => !go.includes(f));
  out.moons[id] = { state: how === 'found' ? 'lost' : how, colony: s.colony.hp, exposure: s.exposure, stopped: s.history.filter(h => h.result === 'win').length, fights: s.history.length, path: s.camp.path.slice() };
  out.gone.push(...s.camp.gone.map(g => ({ ...g, moon: id })));
  out.costs.push(...((s.story && s.story.costs) || []));
  Object.assign(out.flags, (s.story && s.story.flags) || {});
  if (how === 'found') { out.over = { won: false, moon: id }; out.now = null; return out; }
  out.exposure = Math.floor(s.exposure / 2); // the trail cools between moons
  // If a moon falls, whoever stayed on it falls with it.
  if (how === 'fell') out.gone.push(...stay.map(f => ({ id: f.id, name: f.name, hull: f.hull, moon: id, left: true })));
  else out.guard[id] = stay.map(packed);
  out.fleet = go.map(packed);
  const mark = M[how];
  if (mark) out.marks.push({ moon: id, name: mark.name, text: mark.text, mods: mark.mods, good: how !== 'fell' });
  out.step = M.step + 1; out.now = null;
  if (out.step > STEPS.length) out.over = { won: true, moon: id };
  return out;
}
export const choices = w => (w.over || w.now ? [] : STEPS[w.step - 1] || []);
// Sail for one moon of a fork. The other is given up, and that lasts too.
export function sail(w, id) {
  if (!choices(w).includes(id)) return w;
  const out = JSON.parse(JSON.stringify(w)), other = MOONS[id].fork;
  if (other) { out.moons[other] = { state: 'left' }; const l = MOONS[other].left; out.marks.push({ moon: other, name: l.name, text: l.text, mods: l.mods, good: false }); }
  out.now = id;
  return out;
}
