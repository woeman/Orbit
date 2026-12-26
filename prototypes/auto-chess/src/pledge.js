// Pledges: before a launch the player can stake Flux on one placed ship doing
// one named deed. If it does, the stake comes back and the ship keeps a mark
// for the rest of the run. If not, the stake is gone. Off unless a run has x.p.
// Rules only: no DOM and no Math.random, the deed on offer comes from the seed.
import { HULLS, MARK, MARKS_MAX } from './data.js';
import { hashStr } from './sim.js';

export const PLEDGE = { stake: { corvette: 2, destroyer: 2, cruiser: 2, battleship: 3, titan: 3 }, kills: { corvette: 1, destroyer: 1, cruiser: 1, battleship: 2, titan: 2 } };
const need = f => PLEDGE.kills[f.hull];
const ships = n => n + ' hunter ship' + (n === 1 ? '' : 's');
// done(u, b): has this ship done it so far? The wave must be stopped as well.
export const DEEDS = {
  hunt: { name: 'The hunt', text: f => `destroy ${ships(need(f))}`, done: (u, b, f) => u.kills >= need(f), so: (u, b, f) => `${Math.min(u.kills, need(f))} of ${need(f)}` },
  first: { name: 'First blood', text: () => 'make the first kill of the fight', done: (u, b) => b.firstKill === u.uid, so: (u, b) => (b.firstKill == null ? 'no kill yet' : b.firstKill === u.uid ? 'done' : 'beaten to it') },
  steady: { name: 'Steady', text: () => 'hit something and finish above half hull', done: u => u.dealt > 0 && u.hp > u.maxHp / 2, so: u => `${u.dealt > 0 ? '' : 'no hit yet, '}${Math.max(0, Math.round(100 * u.hp / u.maxHp))}% hull` },
};
const LIST = Object.keys(DEEDS);
export const pledgesOn = s => !!(s.x && s.x.p) && !s.camp && !s.duel;
// The deed on offer turns over every round and never repeats back to back.
export const deedOf = s => LIST[(hashStr(s.seed + ':deeds') + s.round) % LIST.length];
export const stakeOf = f => PLEDGE.stake[f.hull];
export const terms = (s, f) => { const t = DEEDS[deedOf(s)].text(f); return t[0].toUpperCase() + t.slice(1) + '. The wave must be stopped too.'; };
export const PRIZE = `+${Math.round(MARK * 100)}% hull and damage for the rest of the run`;

// Why this ship cannot be backed now, or null if it can.
export function closed(s, f) {
  if (!pledgesOn(s) || s.phase !== 'prep') return 'Not now.';
  if (s.wave.boss) return 'Nobody takes a pledge on the last wave.';
  if (s.pledge && s.pledge.uid === f.uid) return 'Already pledged.';
  if (!f.placed) return 'Place it first.';
  if ((f.marks || 0) >= MARKS_MAX) return 'It has every mark there is.';
  if (s.flux + (s.pledge ? s.pledge.stake : 0) < stakeOf(f)) return 'Not enough Flux.';
  return null;
}
export function back(s, uid) {
  const f = s.fleet.find(x => x.uid === uid), why = f ? closed(s, f) : 'No such ship.';
  if (why) return { ok: false, msg: why };
  drop(s); // only one a round: the old stake comes back first
  s.pledge = { uid, deed: deedOf(s), stake: stakeOf(f) }; s.flux -= s.pledge.stake;
  return { ok: true, msg: `${s.pledge.stake} Flux pledged on ${f.name}.` };
}
export function drop(s) {
  if (!s.pledge || s.phase !== 'prep') return { ok: false, msg: 'Nothing is pledged.' };
  s.flux += s.pledge.stake; s.pledge = null;
  return { ok: true, msg: 'Pledge withdrawn. The stake comes back.' };
}
// At launch: a pledge on a ship that is not in the fight is handed back.
export function check(s) { if (s.pledge && !s.fleet.some(f => f.uid === s.pledge.uid && f.placed)) drop(s); }

// Where the pledge stands in a fight: { f, so, met }.
export function standing(s, b) {
  const p = s.pledge, u = p && b.units.find(x => x.uid === p.uid && x.side === 0); if (!u) return null;
  return { u, so: DEEDS[p.deed].so(u, b, u), met: DEEDS[p.deed].done(u, b, u) };
}
// After the fight. Returns what the debrief says, or null.
export function settle(s, b) {
  const p = s.pledge; s.pledge = null; if (!p) return null;
  const f = s.fleet.find(x => x.uid === p.uid), at = standing({ pledge: p }, b); if (!f || !at) return null;
  const kept = b.result === 'win' && at.met;
  if (kept) { s.flux += p.stake; f.marks = Math.min(MARKS_MAX, (f.marks || 0) + 1); }
  return { name: f.name, deed: p.deed, stake: p.stake, kept, marks: f.marks || 0, so: at.so, ...(at.met && b.result !== 'win' ? { through: true } : {}) };
}

// The planner's choice, for watch mode and the balance bots: the ship that did
// best last time, if there is Flux to spare.
export function advise(s, spare = 2, sure = 1.5) {
  if (!pledgesOn(s) || s.pledge || s.round < 2 || deedOf(s) === 'first') return null; // a race is a poor bet for a planner
  const last = s.history[s.history.length - 1], score = f => { const x = last && last.fleet.find(y => y.uid === f.uid); return x ? x.kills / need(f) + x.dealt / 400 - (x.alive ? 0 : 0.8) : 0; };
  const f = s.fleet.filter(x => !closed(s, x) && !x.damaged && s.flux >= stakeOf(x) + spare).sort((a, b) => score(b) - score(a) || HULLS[b.hull].points - HULLS[a.hull].points || a.uid - b.uid)[0];
  return f && score(f) >= sure ? f.uid : null;
}
